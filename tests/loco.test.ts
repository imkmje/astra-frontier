/* 5.24: 로코 (고철 · 궤도 기관사) — 선로 깔기 · 증기 정비 · 폭주 기관차 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { clampTrack, layTrack, railDist2, trackOf, trainOf } from '../src/engine/railway';
import { startEffect } from '../src/engine/effects';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, main = 'loco', deputyId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId, allyId: undefined } as never,
    theme: { player: '#d9733b', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at, base };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const pin = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'lc_railcar') => pin(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 5000 - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};

describe('로코 (5.24)', () => {
  it('데이터: 고철 기원, 사령관형, 병력 넷(비용·체력), 선로 깔기, 폭주 기관차, 순서 41', () => {
    const c = commanderById.get('loco')!;
    expect(c.name).toBe('로코');
    expect(c.title).toBe('궤도 기관사');
    expect(c.origin).toBe('고철');
    expect(c.order).toBe(41);
    expect(c.hero).toBeUndefined();
    expect(c.units.map((u) => [u.id, u.cost.alloy, u.cost.ether, u.stats.maxHp])).toEqual([
      ['lc_stoker', 60, 0, 375], ['lc_signal', 100, 10, 455], ['lc_railcar', 150, 20, 1230], ['lc_crane', 350, 80, 3080]]);
    const m = c.mechanic!;
    if (m.type !== 'railway') throw new Error('mech');
    expect([m.recharge, m.maxLength, m.speedBuff]).toEqual([30, 900, 0.6]);
    expect(c.ultimate?.special?.kind).toBe('runawayTrain');
    expect(c.skills.map((k) => k.id)).toEqual(['lc_coal', 'lc_whistle', 'lc_brake']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    // 교리 개편: 교리를 끼우면 증기 정비가 꺼진다. 5.82부터 「수송 열차」만은 증기 정비를 그대로 둔다 (규칙은 engine/locoDoc.ts, 시험은 doctrineLoco.test.ts)
    for (const d of c.doctrines ?? []) expect(d.modifiers.some((x) => x.stat === 'steamRepair'), d.id).toBe(d.id === 'lc_docExpress');
  });

  it('선로 깔기: 두 점을 차례로 고른다 (첫 점은 아군 곁), 충전을 다 쓴다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    // 충전 전에는 못 깐다
    mstate(s).charge = 0.5;
    expect(useMechanicAt(s, ctx, at).ok).toBe(false);
    mstate(s).charge = 1;
    // 아군에게서 먼 첫 점은 안 된다
    expect(useMechanicAt(s, ctx, { x: at.x + 1500, y: at.y + 600 }).ok).toBe(false);
    const r1 = useMechanicAt(s, ctx, { x: at.x + 40, y: at.y });
    expect(r1.ok && 'pending' in r1 && r1.pending).toBe(true);
    expect(trackOf(s)).toBeNull();
    const r2 = useMechanicAt(s, ctx, { x: at.x + 640, y: at.y });
    expect(r2.ok).toBe(true);
    const t = trackOf(s)!;
    expect(t).toBeTruthy();
    expect(Math.hypot(t.b.x - t.a.x, t.b.y - t.a.y)).toBeCloseTo(600, 0);
    expect(mstate(s).charge).toBe(0);
    expect(mstate(s).railFrom).toBeUndefined();
    expect(trainOf(s)?.defId).toBe('lc_train');
  });

  it('선로 길이는 900 에서 잘리고, 선로는 하나뿐 (새로 깔면 옛 선로와 열차가 걷힌다), 45초 뒤 걷힌다', () => {
    const c = clampTrack({ x: 100, y: 100 }, { x: 2100, y: 100 }, 900, 4000, 4000);
    expect(c.clamped).toBe(true);
    expect(c.b.x).toBeCloseTo(1000, 3);
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    mstate(s).charge = 1;
    const r = layTrack(s, ctx, at, { x: at.x + 1600, y: at.y });
    expect(r.ok && r.clamped).toBe(true);
    const t1 = trackOf(s)!;
    expect(Math.hypot(t1.b.x - t1.a.x, t1.b.y - t1.a.y)).toBeLessThanOrEqual(900.01);
    const train1 = trainOf(s)!;
    // 충전 없이는 새로 못 깐다
    expect(layTrack(s, ctx, at, { x: at.x, y: at.y + 500 }).ok).toBe(false);
    mstate(s).charge = 1;
    expect(layTrack(s, ctx, at, { x: at.x, y: at.y + 500 }).ok).toBe(true);
    const t2 = trackOf(s)!;
    expect(t2.id).not.toBe(t1.id);
    expect(train1.hp).toBe(0);
    expect(trainOf(s)).toBeTruthy();
    run(s, ctx, 45.5);
    expect(trackOf(s)).toBeNull();
    expect(s.rails?.player).toBeUndefined();
  });

  it('선로 곁 병력은 이동 속도 +60%, 선로에서 150 안의 병력은 초당 최대 체력 0.5% 수리', () => {
    const { s, ctx, at } = setup(1);
    const near = spawnUnit(s, 'lc_stoker', 'player', 'player', { x: at.x + 300, y: at.y + 20 }, { type: 'idle' })!;
    const far = spawnUnit(s, 'lc_stoker', 'player', 'player', { x: at.x + 300, y: at.y + 400 }, { type: 'idle' })!;
    const base = near.stats.moveSpeed;
    const hurt = mine(s, at.x + 400, at.y + 120);
    const hurtFar = mine(s, at.x + 400, at.y + 260);
    mstate(s).charge = 1;
    expect(layTrack(s, ctx, at, { x: at.x + 800, y: at.y }).ok).toBe(true);
    run(s, ctx, 0.5);
    expect(near.stats.moveSpeed).toBeCloseTo(base * 1.6, 3);
    expect(far.stats.moveSpeed).toBeCloseTo(base, 3);
    hurt.hp = hurt.stats.maxHp * 0.5; hurtFar.hp = hurtFar.stats.maxHp * 0.5;
    run(s, ctx, 4);
    expect((hurt.hp - hurt.stats.maxHp * 0.5) / hurt.stats.maxHp).toBeCloseTo(0.02, 2);
    expect(hurtFar.hp).toBeCloseTo(hurtFar.stats.maxHp * 0.5, 3);
  });

  it('무장 열차: 선로를 오가며 160 안의 적을 쏜다 (멀리 있는 적은 못 맞힌다)', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x - 100, at.y);
    mstate(s).charge = 1;
    expect(layTrack(s, ctx, at, { x: at.x + 600, y: at.y }).ok).toBe(true);
    const near = foe(s, at.x + 300, at.y + 130);
    const far = foe(s, at.x + 300, at.y + 330);
    const train = trainOf(s)!;
    const x0 = train.pos.x;
    run(s, ctx, 6);
    expect(Math.abs(train.pos.x - x0)).toBeGreaterThan(100);
    expect(railDist2(train.pos, trackOf(s)!.a, trackOf(s)!.b)).toBeLessThan(1);
    expect(near.hp).toBeLessThan(near.stats.maxHp - 100);
    expect(far.hp).toBe(far.stats.maxHp);
  });

  it('궁극기: 기관차가 선을 따라 달리며 들이받고 끝에서 터진다, 보스는 덜 아프다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    mine(s, at.x - 200, at.y);
    const mid = foe(s, at.x + 300, at.y + 10);
    const end = foe(s, at.x + 880, at.y + 60);
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x + 880, y: at.y - 60 }, { type: 'idle' })!;
    const bossHp = boss.hp;
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at, 0).ok).toBe(true);
    expect(s.units.some((u) => u.defId === 'lc_runaway' && u.hp > 0)).toBe(true);
    run(s, ctx, 1.2);
    // 길 위의 적은 들이받혀 밀려난다
    expect(mid.hp).toBeLessThan(mid.stats.maxHp - 150);
    expect(Math.abs(mid.pos.y - (at.y + 10))).toBeGreaterThan(20);
    run(s, ctx, 2);
    // 끝에서 폭발
    const endDmg = end.stats.maxHp - end.hp;
    expect(endDmg).toBeGreaterThan(600);
    const bossDmg = bossHp - boss.hp;
    expect(bossDmg).toBeGreaterThan(0);
    expect(bossDmg).toBeLessThan(endDmg);
    expect(s.units.some((u) => u.defId === 'lc_runaway' && u.hp > 0)).toBe(false);
  });

  it('스킬: 석탄 투척은 불(화상·불길), 기적 소리는 1초 겁먹게, 비상 제동은 6초 동안 받는 피해 -30%', () => {
    const { s, ctx, at } = setup();
    const c = commanderById.get('loco')!;
    const sk = (id: string) => c.skills.find((k) => k.id === id)!;
    const e = foe(s, at.x + 900, at.y);
    for (const fx of sk('lc_coal').effects) startEffect(s, fx, 'player', e.pos, 0, 1, 'lc_coal');
    run(s, ctx, 0.2);
    const h1 = e.hp;
    expect(h1).toBeLessThan(e.stats.maxHp - 50);
    run(s, ctx, 2);
    expect(e.hp).toBeLessThan(h1);

    const f = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 100, y: at.y - 700 }, { type: 'idle' })!;
    startEffect(s, sk('lc_whistle').effects[0], 'player', f.pos, 0, 1, 'lc_whistle');
    run(s, ctx, 0.1);
    expect((f.fearUntil ?? 0) - s.time).toBeGreaterThan(0.7);
    expect((f.fearUntil ?? 0) - s.time).toBeLessThanOrEqual(1);

    const u = mine(s, at.x, at.y + 600);
    const dt0 = u.stats.damageTaken;
    startEffect(s, sk('lc_brake').effects[0], 'player', at, 0, 1, 'lc_brake');
    run(s, ctx, 0.2);
    expect(u.stats.damageTaken).toBeCloseTo(dt0 * 0.7, 3);
    run(s, ctx, 6.2);
    expect(u.stats.damageTaken).toBeCloseTo(dt0, 3);
  });

  it('봇: 싸움이 붙으면 선로를 깐다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 4; i++) mine(s, at.x + i * 40, at.y);
    mstate(s).charge = 1;
    for (let i = 0; i < 3; i++) foe(s, at.x + 300, at.y + i * 40);
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(trackOf(s)).toBeTruthy();
    expect(trainOf(s)).toBeTruthy();
  });

  it('부관: 정시 운행(이동 속도 +5%)과 약한 석탄 투척', () => {
    const { s } = setup(5, 'logan', 'loco');
    expect(s.modifiers.player.some((m) => m.stat === 'moveSpeed' && m.value === 0.05)).toBe(true);
    expect(s.skills.some((k) => k.skillId === 'lc_deputyCoal')).toBe(true);
    const c = commanderById.get('loco')!;
    const dep = c.deputy!.skill.effects[0], main = c.skills[0].effects[0];
    if (dep.kind !== 'damageArea' || main.kind !== 'damageArea') throw new Error('effect');
    expect(dep.damage).toBeLessThan(main.damage);
    expect(dep.radius).toBeLessThan(main.radius);
  });

  it('조합: 그릿(전우)·마그나(숙적)', () => {
    expect(pairOf('loco', 'grit')?.kind).toBe('전우');
    expect(pairOf('magna', 'loco')?.kind).toBe('숙적');
  });
});
