/* 5.23: 실라 (공생 · 신경 직조자) — 신경 실 · 번개 그물 · 전 군체 동기화 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { LINK_MAX, linkNodes, netOn, releaseNet, segDist2 } from '../src/engine/nerve';
import { startEffect } from '../src/engine/effects';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, main = 'silla', deputyId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at, base };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
/** 움직이지도 때리지도 않는 유닛 */
const pin = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'sl_spinner') => pin(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 5000 - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};

describe('실라 (5.23)', () => {
  it('데이터: 공생 기원, 사령관형, 생체 병력 넷, 번개 그물, 전 군체 동기화, 순서 40', () => {
    const c = commanderById.get('silla')!;
    expect(c.name).toBe('실라');
    expect(c.title).toBe('신경 직조자');
    expect(c.origin).toBe('공생');
    expect(c.order).toBe(40);
    expect(c.hero).toBeUndefined();
    expect(c.units.map((u) => u.id)).toEqual(['sl_spinner', 'sl_webber', 'sl_cocoon', 'sl_weaver']);
    for (const u of c.units) expect(u.tags, u.id).toContain('bio');
    expect(c.units.find((u) => u.id === 'sl_cocoon')!.cost.alloy).toBeLessThanOrEqual(140);
    expect(c.mechanic?.type).toBe('lightningNet');
    expect(c.ultimate?.effects[0]?.kind).toBe('hiveSync');
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) expect(d.modifiers.some((m) => m.stat === 'nerveLink'), d.id).toBe(true);
  });

  it('신경 실: 160 안의 병력끼리 이어지고, 가닥마다 받는 피해 -4%, 4가닥까지 (최대 -16%)', () => {
    const { s, ctx, at } = setup();
    const hub = mine(s, at.x, at.y);
    const around = [0, 1, 2, 3, 4].map((i) => mine(s, at.x + Math.cos(i * 1.25) * 120, at.y + Math.sin(i * 1.25) * 120));
    const pair = [mine(s, at.x, at.y + 900), mine(s, at.x + 150, at.y + 900)];
    const lone = mine(s, at.x + 900, at.y + 400);
    run(s, ctx, 0.5);
    expect(hub.nerveLinks).toBe(LINK_MAX);
    expect(hub.nerveGuard).toBeCloseTo(0.16, 5);
    expect(pair[0].nerveLinks).toBe(1);
    expect(pair[0].nerveGuard).toBeCloseTo(0.04, 5);
    expect(lone.nerveLinks).toBeUndefined();
    expect(around.every((u) => (u.nerveLinks ?? 0) >= 1)).toBe(true);
    // 같은 피해를 받으면 4가닥 이어진 쪽이 16% 덜 아프다
    const h0 = hub.hp, l0 = lone.hp;
    damageUnit(s, ctx, hub, 100, null, 99);
    damageUnit(s, ctx, lone, 100, null, 99);
    expect((h0 - hub.hp) / (l0 - lone.hp)).toBeCloseTo(0.84, 2);
    // 실 가닥(그림·번개)은 병력 수에 비례해 묶인다
    expect(s.nerve!.player!.edges.length / 2).toBeLessThanOrEqual(3 * 8);
  });

  it('거대 직조충 곁의 실은 260까지 닿는다', () => {
    const { s, ctx, at } = setup();
    const w = mine(s, at.x, at.y, 'sl_weaver');
    const near = mine(s, at.x + 230, at.y);
    const a = mine(s, at.x, at.y + 800), b = mine(s, at.x + 230, at.y + 800);
    run(s, ctx, 0.5);
    expect(w.nerveLinks).toBe(1);
    expect(near.nerveLinks).toBe(1);
    expect(a.nerveLinks).toBeUndefined();
    expect(b.nerveLinks).toBeUndefined();
  });

  it('linkNodes: 동기화면 거리와 상관없이 모두 4가닥, 실은 저마다 가장 가까운 둘에게만', () => {
    const { s, at } = setup();
    const us = [0, 1, 2, 3, 4, 5].map((i) => mine(s, at.x + i * 700, at.y));
    const r = linkNodes(us, true);
    for (const u of us) expect(r.links.get(u.uid)).toBe(LINK_MAX);
    expect(r.edges.length / 2).toBeLessThanOrEqual(us.length * 2);
    expect(r.edges.length / 2).toBeGreaterThanOrEqual(us.length - 1);
    expect(segDist2(5, 3, 0, 0, 10, 0)).toBeCloseTo(9, 5);
    expect(segDist2(-4, 3, 0, 0, 10, 0)).toBeCloseTo(25, 5);
  });

  it('번개 그물: 6초 동안 실 위의 적만 초당 40 피해, 켜진 동안 충전하지 않는다, 실이 없으면 충전을 아낀다', () => {
    const { s, ctx, at } = setup();
    // 실이 없으면 누르지 못한다
    mstate(s).charge = 1;
    expect(releaseNet(s).ok).toBe(false);
    expect(mstate(s).charge).toBe(1);
    mine(s, at.x, at.y); mine(s, at.x + 140, at.y);
    const on = foe(s, at.x + 70, at.y + 4);
    const off = foe(s, at.x + 70, at.y + 90);
    run(s, ctx, 0.5);
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(mstate(s).charge).toBe(0);
    expect(netOn(s, 'player')).toBe(true);
    const h0 = on.hp, o0 = off.hp;
    run(s, ctx, 2);
    const two = h0 - on.hp;
    expect(two).toBeGreaterThan(55);
    expect(two).toBeLessThan(100);
    expect(off.hp).toBe(o0);
    expect(mstate(s).charge).toBe(0);
    run(s, ctx, 4.5);
    expect(netOn(s, 'player')).toBe(false);
    const h1 = on.hp;
    run(s, ctx, 2);
    expect(on.hp).toBe(h1);
    expect(mstate(s).charge).toBeGreaterThan(0);
  });

  it('궁극기: 15초 동안 멀리 떨어진 병력도 모두 이어지고(감소 최대), 번개 그물이 두 배로 켜진다', () => {
    // 비교용: 장치 번개 2초 피해
    const base = (() => {
      const { s, ctx, at } = setup();
      mine(s, at.x, at.y); mine(s, at.x + 140, at.y);
      const f = foe(s, at.x + 70, at.y);
      run(s, ctx, 0.5); mstate(s).charge = 1; releaseNet(s);
      const h = f.hp; run(s, ctx, 2); return h - f.hp;
    })();
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const a = mine(s, at.x, at.y), b = mine(s, at.x + 600, at.y);
    const f = foe(s, at.x + 300, at.y);
    run(s, ctx, 0.5);
    expect(a.nerveLinks).toBeUndefined();
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
    run(s, ctx, 0.5);
    expect(a.nerveLinks).toBe(LINK_MAX);
    expect(b.nerveGuard).toBeCloseTo(0.16, 5);
    const h = f.hp;
    run(s, ctx, 2);
    const dmg = h - f.hp;
    expect(dmg).toBeGreaterThan(base * 1.7);
    run(s, ctx, 14);
    expect(netOn(s, 'player')).toBe(false);
    expect(a.nerveLinks).toBeUndefined();
  });

  it('스킬: 거미줄 투척은 묶고(보스 0.4배), 신경 자극은 이어진 병력만 +25%, 고치 감싸기는 가장 약한 다섯에게 보호막', () => {
    const { s, ctx, at } = setup();
    const c = commanderById.get('silla')!;
    const sk = (id: string) => c.skills.find((k) => k.id === id)!;
    const e = foe(s, at.x + 900, at.y);
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x + 920, y: at.y + 60 }, { type: 'idle' })!;
    startEffect(s, sk('sl_webThrow').effects[0], 'player', e.pos, 0, 1, 'sl_webThrow');
    run(s, ctx, 0.1);
    expect(e.slowFactor).toBe(0);
    expect(e.slowUntil - s.time).toBeGreaterThan(1.7);
    expect(boss.slowUntil - s.time).toBeLessThan(0.9);

    const linked = [mine(s, at.x, at.y - 600), mine(s, at.x + 100, at.y - 600)];
    const alone = mine(s, at.x + 800, at.y - 900);
    run(s, ctx, 0.5);
    const cd0 = linked[0].stats.attackCooldown, cdA = alone.stats.attackCooldown;
    startEffect(s, sk('sl_spur').effects[0], 'player', at, 0, 1, 'sl_spur');
    run(s, ctx, 0.1);
    expect(linked[0].stats.attackCooldown).toBeCloseTo(cd0 * 0.75, 3);
    expect(alone.stats.attackCooldown).toBeCloseTo(cdA, 3);

    const hurt = [0, 1, 2, 3, 4, 5].map((i) => { const u = mine(s, at.x - 300 + i * 30, at.y + 700); u.hp = u.stats.maxHp * (0.1 + i * 0.1); return u; });
    for (const u of [...linked, alone]) u.hp = u.stats.maxHp;
    startEffect(s, sk('sl_cocoonWrap').effects[0], 'player', at, 0, 1, 'sl_cocoonWrap');
    run(s, ctx, 0.1);
    for (const u of hurt.slice(0, 5)) expect(u.shield).toBeGreaterThan(u.stats.maxHp * 0.35);
    expect(hurt[5].shield).toBe(0);
  });

  it('봇: 실 위에 적이 다섯 넘게 있으면 번개 그물을 켠다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 4; i++) mine(s, at.x + i * 140, at.y);
    run(s, ctx, 0.5);
    mstate(s).charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    for (let i = 0; i < 5; i++) foe(s, at.x + 50 + i * 90, at.y + 6);
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(netOn(s, 'player')).toBe(true);
  });

  it('부관: 가는 신경 실(가닥마다 -3%, 최대 -12%)과 약한 거미줄 투척', () => {
    const { s, ctx, at } = setup(5, 'logan', 'silla');
    expect(s.modifiers.player.some((m) => m.stat === 'nerveLink' && m.value === 0.03)).toBe(true);
    expect(s.skills.some((k) => k.skillId === 'sl_deputyWeb')).toBe(true);
    const hub = pin(s, spawnUnit(s, 'lgn_trooper', 'player', 'player', { ...at }, { type: 'idle' }) ?? spawnUnit(s, 'sl_spinner', 'player', 'player', { ...at }, { type: 'idle' })!);
    for (let i = 0; i < 5; i++) mine(s, at.x + Math.cos(i) * 100, at.y + Math.sin(i) * 100);
    run(s, ctx, 0.5);
    expect(hub.nerveGuard).toBeCloseTo(0.12, 5);
    const c = commanderById.get('silla')!;
    const dep = c.deputy!.skill.effects[0], main = c.skills[0].effects[0];
    if (dep.kind !== 'web' || main.kind !== 'web') throw new Error('effect');
    expect(dep.seconds).toBeLessThan(main.seconds);
    expect(dep.radius).toBeLessThan(main.radius);
  });

  it('조합: 아르케(전우)·에반(숙적)', () => {
    expect(pairOf('silla', 'arche')?.kind).toBe('전우');
    expect(pairOf('evan', 'silla')?.kind).toBe('숙적');
  });
});
