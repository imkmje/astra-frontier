/* 5.22: 볼코바 (강철 · 군집 의식 연구자) — 흩어진 몸 · 집결 · 군집 폭풍 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicOf, mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { DRONE_HIT, droneCount, stormMul, swarmUnit } from '../src/engine/drones';
import { startEffect } from '../src/engine/effects';
import { planSkill } from '../src/engine/autoplay';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, main = 'volkova', deputyId?: string) {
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
const still = [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }, { stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }];
const tough = (s: BattleState, u: UnitState, hp = 50000) => {
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, ...still]);
  u.hp = u.stats.maxHp; return u;
};
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry') => tough(s, spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!);
/** 제 무기로는 피해를 주지 않는 내 병력 (드론 피해만 재려고) */
const mute = (s: BattleState, id: string, x: number, y: number) => { const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!; keyedBuff(s, u, 'mute', 1e6, still); return u; };

describe('볼코바 (5.22)', () => {
  it('데이터: 강철 기원, 사령관형, 기계 병력 넷, 집결, 군집 폭풍, 순서 39', () => {
    const c = commanderById.get('volkova')!;
    expect(c.name).toBe('볼코바');
    expect(c.origin).toBe('강철');
    expect(c.order).toBe(39);
    expect(c.hero).toBeUndefined();
    expect(c.units.map((u) => u.id)).toEqual(['vk_frame', 'vk_warden', 'vk_beam', 'vk_proto']);
    for (const u of c.units) expect(u.tags.some((t) => t === 'mech' || t === 'vehicle'), u.id).toBe(true);
    expect(c.mechanic?.type).toBe('droneSwarm');
    expect(c.ultimate?.effects[0]?.kind).toBe('droneStorm');
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) expect(d.modifiers.some((m) => m.stat === 'drone'), d.id).toBe(true);
    // 싼 앞줄이 있다 (자재 100 아래, 체력 500 넘게)
    const front = c.units.filter((u) => u.role === 'front' && u.cost.alloy < 100 && u.stats.maxHp > 500);
    expect(front.length).toBeGreaterThan(0);
  });

  it('흩어진 몸: 병력마다 드론 2기가 노리는 적을 1초마다 함께 쏜다', () => {
    const { s, ctx, at } = setup();
    const me = mute(s, 'vk_frame', at.x, at.y);
    expect(me.stats.drone).toBe(2);
    const e = foe(s, at.x + 150, at.y);
    run(s, ctx, 0.5);
    expect(me.targetUid).toBe(e.uid);
    const h0 = e.hp;
    run(s, ctx, 4);
    // 4초 = 네 번 (드론 2기 × 5)
    expect(h0 - e.hp).toBeGreaterThanOrEqual(DRONE_HIT * 2 * 3);
    expect(h0 - e.hp).toBeLessThanOrEqual(DRONE_HIT * 2 * 5);
    // 그림용 레이저 선이 남는다
    expect(s.droneZaps).toBeDefined();
    // 5.24 레이저마다 쏜 병력이 적혀 있어, 3D 화면이 그 병력 위 드론에서 선을 그린다
    let seen = false;
    for (let i = 0; i < 40 && !seen; i++) { run(s, ctx, 0.05); seen = (s.droneZaps ?? []).length > 0; }
    expect(seen).toBe(true);
    expect(s.droneZaps!.every((z) => z.u === me.uid)).toBe(true);
  });

  it('집결: 드론 수만큼 큰 구조체가 생기고(적어도 8기 크기), 모여 있는 동안 드론은 쏘지 않으며 충전도 멈춘다. 흩어지면 돌아온다', () => {
    const { s, ctx, at } = setup();
    const m = mechanicOf(s)!;
    if (m.type !== 'droneSwarm') throw new Error('mech');
    // 병력 하나(드론 2) → 최소 크기 8
    const one = mute(s, 'vk_frame', at.x, at.y);
    const e = foe(s, at.x + 150, at.y);
    run(s, ctx, 0.5);
    expect(droneCount(s, 'player')).toBe(2);
    mstate(s).charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x, y: at.y + 1500 }, 'player').ok).toBe(false); // 내 병력에서 멀면 안 된다
    expect(useMechanicAt(s, ctx, { x: at.x - 60, y: at.y + 80 }, 'player').ok).toBe(true);
    const small = swarmUnit(s, 'player')!;
    expect(small).toBeTruthy();
    expect(mstate(s).swarmDrones).toBe(m.minDrones);
    expect(mstate(s).charge).toBe(0);
    const smallHp = small.stats.maxHp, smallAtk = small.stats.attackDamage;
    // 모여 있는 동안: 드론 피해 없음, 충전 멈춤
    keyedBuff(s, small, 'mute', 1e6, still);
    const h0 = e.hp;
    run(s, ctx, 3);
    expect(e.hp).toBe(h0);
    expect(mstate(s).charge).toBe(0);
    // 모여 있으면 다시 모을 수 없다
    mstate(s).charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x - 60, y: at.y - 80 }, 'player').ok).toBe(false);
    mstate(s).charge = 0;
    // 흩어지면 드론이 돌아와 다시 쏜다
    run(s, ctx, m.duration);
    expect(swarmUnit(s, 'player')).toBeNull();
    const h1 = e.hp;
    run(s, ctx, 3);
    expect(e.hp).toBeLessThan(h1);
    expect(mstate(s).charge).toBeGreaterThan(0);
    expect(one.hp).toBeGreaterThan(0);

    // 병력 열둘(드론 24) → 드론 8기 크기의 세 배
    const big = setup();
    for (let i = 0; i < 12; i++) mute(big.s, 'vk_frame', big.at.x + (i % 4) * 30, big.at.y + Math.floor(i / 4) * 30);
    big.s.mechanic.charge = 1;
    expect(useMechanicAt(big.s, big.ctx, { x: big.at.x + 40, y: big.at.y - 120 }, 'player').ok).toBe(true);
    const bigU = swarmUnit(big.s, 'player')!;
    expect(big.s.mechanic.swarmDrones).toBe(24);
    expect(bigU.stats.maxHp / smallHp).toBeCloseTo(3, 1);
    expect(bigU.stats.attackDamage / smallAtk).toBeCloseTo(3, 1);
    expect(bigU.hp).toBeCloseTo(bigU.stats.maxHp, 3);
    // 구조체가 부서져도 드론은 돌아온다
    bigU.hp = 0;
    expect(swarmUnit(big.s, 'player')).toBeNull();
  });

  it('봇: 충전이 차면 내 병력 곁에서 적이 몰린 곳에 모은다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 4; i++) mute(s, 'vk_frame', at.x + i * 20, at.y);
    for (let i = 0; i < 6; i++) foe(s, at.x + 220 + (i % 3) * 25, at.y + Math.floor(i / 3) * 25);
    run(s, ctx, 0.3);
    mstate(s).charge = 0.5;
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    mstate(s).charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    const sw = swarmUnit(s, 'player')!;
    expect(Math.hypot(sw.pos.x - (at.x + 245), sw.pos.y - (at.y + 12))).toBeLessThan(120);
  });

  it('궁극기 군집 폭풍: 드론 사격 3배, 내 병력 곁에 보이는 적을 드론 떼가 쫓아가 쏜다 (먼 적은 아님)', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    mute(s, 'vk_frame', at.x, at.y);
    const near = [0, 1, 2].map((i) => foe(s, at.x + 400 + i * 60, at.y + 200));
    const far = foe(s, at.x + 2000, at.y);
    const h = near.map((e) => e.hp), hf = far.hp;
    expect(stormMul(s, 'player')).toBe(1);
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
    run(s, ctx, 2);
    expect(stormMul(s, 'player')).toBe(3);
    near.forEach((e, i) => expect(h[i] - e.hp, `near ${i}`).toBeGreaterThan(16));
    expect(far.hp).toBe(hf);
    run(s, ctx, 20);
    expect(stormMul(s, 'player')).toBe(1);
  });

  it('스킬: 과부하 파동은 피해와 둔화, 나노 수복은 곧바로·5초 동안 고침, 표적 분석은 가장 큰 적 하나만 +30%', () => {
    const { s, ctx, at } = setup();
    const c = commanderById.get('volkova')!;
    const sk = (id: string) => c.skills.find((k) => k.id === id)!;
    const e = foe(s, at.x + 900, at.y);
    const h0 = e.hp;
    for (const ef of sk('vk_overload').effects) startEffect(s, ef, 'player', e.pos, 0, 1, 'vk_overload');
    run(s, ctx, 0.6);
    expect(h0 - e.hp).toBeGreaterThan(60);
    expect(e.slowFactor).toBeLessThan(1);

    const w = mute(s, 'vk_warden', at.x, at.y + 300);
    w.hp = w.stats.maxHp * 0.3;
    const hw = w.hp;
    for (const ef of sk('vk_nanoRepair').effects) startEffect(s, ef, 'player', w.pos, 0, 1, 'vk_nanoRepair');
    run(s, ctx, 0.1);
    const after = w.hp;
    expect(after - hw).toBeGreaterThanOrEqual(59);
    run(s, ctx, 5);
    expect(w.hp - after).toBeGreaterThan(w.stats.maxHp * 0.1);

    const boss = foe(s, at.x + 1400, at.y + 600, 'en_hiveMother');
    const small = foe(s, at.x + 1430, at.y + 620);
    const db = boss.stats.damageTaken ?? 1, ds = small.stats.damageTaken ?? 1;
    startEffect(s, sk('vk_analyze').effects[0], 'player', { x: at.x + 1415, y: at.y + 610 }, 0, 1, 'vk_analyze');
    run(s, ctx, 0.1);
    expect(boss.stats.damageTaken).toBeCloseTo(db * 1.3, 3);
    expect(small.stats.damageTaken).toBeCloseTo(ds, 3);
    run(s, ctx, 11);
    expect(boss.stats.damageTaken).toBeCloseTo(db, 3);
    // 봇은 보스·큰 적에게만 쓴다
    const plan = planSkill(sk('vk_analyze'), [w], [boss, small], [boss.pos], s);
    expect(plan && Math.hypot(plan.pos.x - boss.pos.x, plan.pos.y - boss.pos.y)).toBeLessThan(1);
    const grunt = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 1500, y: at.y }, { type: 'idle' })!;
    expect(planSkill(sk('vk_analyze'), [w], [grunt], [grunt.pos], s)).toBeNull();
  });

  it('부관: 기계 병력에 드론 1기(주력보다 약함), 약한 표적 분석', () => {
    const { s, ctx, at } = setup(5, 'logan', 'volkova');
    expect(s.skills.some((k) => k.skillId === 'vk_deputyAnalyze')).toBe(true);
    const mech = spawnUnit(s, 'lgn_coverMech', 'player', 'player', { ...at }, { type: 'idle' })!;
    const inf = spawnUnit(s, 'lgn_bulwarkGuard', 'player', 'player', { x: at.x, y: at.y + 60 }, { type: 'idle' })!;
    expect(mech.stats.drone).toBe(1);
    expect(inf.stats.drone ?? 0).toBe(0);
    const c = commanderById.get('volkova')!;
    const dep = c.deputy!.skill.effects[0], main = c.skills.find((k) => k.id === 'vk_analyze')!.effects[0];
    if (dep.kind !== 'mark' || main.kind !== 'mark') throw new Error('effect');
    expect(dep.damageTaken).toBeLessThan(main.damageTaken);
    // 부관 드론도 쏜다
    keyedBuff(s, mech, 'mute', 1e6, still);
    const e = foe(s, at.x + 150, at.y);
    run(s, ctx, 0.5);
    const h0 = e.hp;
    run(s, ctx, 3);
    expect(h0 - e.hp).toBeGreaterThanOrEqual(DRONE_HIT * 2);
  });

  it('조합: 에반(전우)·레녹스(숙적)·셀린(전우)', () => {
    expect(pairOf('volkova', 'evan')?.kind).toBe('전우');
    expect(pairOf('lennox', 'volkova')?.kind).toBe('숙적');
    expect(pairOf('volkova', 'selin')?.kind).toBe('전우');
  });
});
