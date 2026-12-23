/* 야누 교리 — 번갈아 서기 · 파열 돌격 · 겹친 몸. 교리가 없으면 교대(공격 속도 +6%)와 평범한 층 바꾸기 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { mstate } from '../src/engine/mechanics';
import { keyedBuff } from '../src/engine/fear';
import { layerOf, useShift } from '../src/engine/janu';
import { DASH_BURST, DASH_RECHARGE, TURN_GAP, TURN_GUARD_CUT, TURN_RECHARGE, TWIN_SHARE, jnDoctrine } from '../src/engine/januDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'janu', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#7fe9ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const still = (s: BattleState, u: UnitState, noHit = true) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, ...(noHit ? [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }] : [])]); return u; };
const mine = (s: BattleState, ctx: Ctx, x: number, y: number, id = 'jn_spear', noHit = true) => { const u = still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!, noHit); step(s, ctx); return u; };
const foe = (s: BattleState, x: number, y: number, hp = 5000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'armor', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('야누 교리', () => {
  it('교리 없음: 공격 속도 +6%, 지친 몸이 혼자 바뀌지 않고, 파열 20, 숨은 몸은 쉰다', () => {
    const { s, ctx, at } = setup();
    expect(jnDoctrine(s)).toBeNull();
    const u = mine(s, ctx, at.x, at.y);
    const o = setup('jn_docBurst');
    const v = mine(o.s, o.ctx, o.at.x, o.at.y);
    expect(v.stats.attackCooldown / u.stats.attackCooldown).toBeCloseTo(1 / 0.94, 2);
    u.hp = u.stats.maxHp * 0.2;
    run(s, ctx, 1);
    expect(layerOf(u)).toBe('light');
    const e = foe(s, at.x + 30, at.y);
    mstate(s, 'player').charge = 1;
    expect(useShift(s, ctx).ok).toBe(true);
    expect(5000 - e.hp).toBeCloseTo(20, 0);
    expect(layerOf(u)).toBe('shade');
    expect(dist(u.pos, { x: at.x, y: at.y })).toBeLessThan(2);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(jnDoctrine(setup('jn_docShade', 14).s)).toBeNull();
  });

  it('번갈아 서기: 지친 몸이 혼자 짝과 바뀌고(그늘 몸은 물러서고 잠깐 덜 맞음, 12초에 한 번), 버튼 충전은 느리다', () => {
    const { s, ctx, at } = setup('jn_docBurst');
    expect(jnDoctrine(s)).toBe('turn');
    const u = mine(s, ctx, at.x, at.y);
    const e = foe(s, at.x + 30, at.y);
    u.hp = u.stats.maxHp * 0.2;
    step(s, ctx);
    expect(layerOf(u)).toBe('shade');
    expect(e.hp).toBe(5000); // 저절로 바뀔 때는 파열이 없다 (5.83)
    expect(dist(u.pos, e.pos)).toBeGreaterThan(80);
    expect(u.stats.damageTaken).toBeCloseTo(1 - TURN_GUARD_CUT, 2);
    // 바뀐 몸도 곧 지쳐도 12초 안에는 다시 바뀌지 않는다 (숨은 몸은 20% 라 어차피 안 됨) → 숨은 몸을 채워 본다
    u.twin!.hp = u.twin!.maxHp;
    u.hp = u.stats.maxHp * 0.2;
    run(s, ctx, 1);
    expect(layerOf(u)).toBe('shade');
    run(s, ctx, TURN_GAP);
    expect(layerOf(u)).toBe('light');
    const st = mstate(s, 'player');
    st.charge = 0;
    run(s, ctx, 10);
    expect(st.charge).toBeCloseTo(10 / (20 * TURN_RECHARGE), 1);
  });

  it('파열 돌격: 빛의 몸은 적 앞으로 뛰어들어 더 세게 터지고, 그늘의 몸은 물러선다. 충전이 빠르고 숨은 몸은 덜 쉰다', () => {
    const { s, ctx, at } = setup('jn_docLight');
    expect(jnDoctrine(s)).toBe('dash');
    const u = mine(s, ctx, at.x, at.y, 'jn_archer');
    expect(layerOf(u)).toBe('shade');
    const e = foe(s, at.x + 160, at.y);
    mstate(s, 'player').charge = 1;
    expect(useShift(s, ctx).ok).toBe(true);
    expect(layerOf(u)).toBe('light');
    expect(dist(u.pos, e.pos)).toBeLessThan(40);
    expect(5000 - e.hp).toBeCloseTo(20 + DASH_BURST, 0);
    // 다시 바꾸면 그늘의 몸이 물러선다
    const before = dist(u.pos, e.pos);
    mstate(s, 'player').charge = 1;
    expect(useShift(s, ctx).ok).toBe(true);
    expect(layerOf(u)).toBe('shade');
    expect(dist(u.pos, e.pos)).toBeGreaterThan(before + 50);
    const st = mstate(s, 'player');
    st.charge = 0;
    run(s, ctx, 7);
    expect(st.charge).toBeCloseTo(7 / (20 * DASH_RECHARGE), 1);
    u.twin!.hp = u.twin!.maxHp * 0.5;
    const h0 = u.twin!.hp;
    run(s, ctx, 2);
    expect((u.twin!.hp - h0) / u.twin!.maxHp).toBeCloseTo(0.02, 2);
  });

  it('겹친 몸: 숨은 몸이 표적을 함께 치고, 피해 30% 를 나눠 받으며, 쉬지 않고, 파열이 없다', () => {
    const { s, ctx, at } = setup('jn_docShade');
    expect(jnDoctrine(s)).toBe('twin');
    const u = mine(s, ctx, at.x, at.y, 'jn_spear');
    const e = foe(s, at.x + 50, at.y);
    u.targetUid = e.uid;
    run(s, ctx, 3);
    expect(s.docTally?.strike ?? 0).toBeGreaterThanOrEqual(2);
    expect(e.hp).toBeLessThan(5000);
    // 나눠 받기
    u.phaseReadyAt = 1e9; // 위상 회피 끄기
    const tw0 = u.twin!.hp, hp0 = u.hp;
    damageUnit(s, ctx, u, 100, null, 99);
    const front = hp0 - u.hp, back = tw0 - u.twin!.hp;
    expect(back / (front + back)).toBeCloseTo(TWIN_SHARE, 1);
    // 쉬지 않는다
    const t1 = u.twin!.hp;
    run(s, ctx, 2);
    expect(u.twin!.hp).toBe(t1);
    // 파열 없음
    const hpE = e.hp;
    s.units.filter((x) => x.uid !== u.uid && x.side === 'player').forEach((x) => { x.hp = 0; });
    u.targetUid = null;
    mstate(s, 'player').charge = 1;
    expect(useShift(s, ctx).ok).toBe(true);
    expect(e.hp).toBeGreaterThanOrEqual(hpE - 0.01 - 30); // 숨은 몸의 함께 치기 한 번은 있을 수 있다
    expect(s.januFx?.some((f) => f.kind === 'burst')).toBe(false);
  });
});
