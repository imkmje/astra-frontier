/* 벨로 교리 — 방패 서약 · 연속 결투 · 사냥 선포. 교리가 없으면 기사의 맹세(벨로 받는 피해 -8%, 병력 장갑 +1)와 평범한 결투 그대로 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { heroUnit } from '../src/engine/hero';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { duelOf, mstate, useDuel } from '../src/engine/mechanics';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { CHAIN_DUR, CHAIN_REST, GUARD_CD, GUARD_REDUCE, HUNT_MUL, vloDoctrine } from '../src/engine/veloDoc';
import type { BattleState, UnitState } from '../src/engine/types';

function battle(doctrineId?: string, level = 20) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'velo', deputyId: 'dp_hana', doctrineId } as never, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  s.wave = { ...s.wave, next: 1e9 } as never;
  return { s, ctx };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const near = (h: UnitState, dx: number, dy = 0) => ({ x: h.pos.x + dx, y: h.pos.y + dy });
/** 움직이지도 때리지도 않는 적 */
const dummy = (s: BattleState, id: string, at: { x: number; y: number }) => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', at, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.99 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  return u;
};

describe('벨로 교리', () => {
  it('교리 없음: 벨로 받는 피해 -8%, 결투는 12초, 이기면 체력 30% 회복', () => {
    const { s } = battle();
    expect(vloDoctrine(s)).toBeNull();
    const h = heroUnit(s)!;
    expect(h.stats.damageTaken).toBeCloseTo(0.92, 3);
    dummy(s, 'en_carapace', near(h, 100));
    expect(useDuel(s).ok).toBe(true);
    expect(duelOf(s).active).toBeGreaterThan(11);
    expect(h.duel?.otherMul).toBe(0.5);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(vloDoctrine(battle('vlo_docOrder', 14).s)).toBeNull();
    expect(vloDoctrine(battle('vlo_docOrder', 15).s)).toBe('hunt');
  });

  it('방패 서약: 곁의 적을 모두 도발하고, 벨로는 덜 맞는다. 결투는 열리지 않는다', () => {
    const { s, ctx } = battle('vlo_docRetinue');
    const h = heroUnit(s)!;
    expect(useDuel(s)).toEqual({ ok: false, reason: 'noTarget' });
    const a = dummy(s, 'en_mite', near(h, 80)), b = dummy(s, 'en_mite', near(h, -120)), far = dummy(s, 'en_mite', near(h, 600));
    expect(useDuel(s).ok).toBe(true);
    expect(a.tauntUid).toBe(h.uid);
    expect(b.tauntUid).toBe(h.uid);
    expect(far.tauntUid).toBeUndefined();
    expect(mstate(s).duel).toBeFalsy();
    expect(h.stats.damageTaken).toBeCloseTo(1 - GUARD_REDUCE, 3);
    expect(duelOf(s).wait).toBeCloseTo(GUARD_CD, 0);
    run(s, ctx, 7);
    expect(h.stats.damageTaken).toBeCloseTo(1, 3);
  });

  it('연속 결투: 결투가 짧고, 상대를 쓰러뜨리면 곧바로 다음 적과 결투한다', () => {
    const { s, ctx } = battle('vlo_docBlade');
    const h = heroUnit(s)!;
    const a = dummy(s, 'en_carapace', near(h, 60)), b = dummy(s, 'en_hullguard', near(h, -100));
    expect(useDuel(s).ok).toBe(true);
    expect(duelOf(s).target?.uid).toBe(a.uid);
    expect(duelOf(s).active).toBeLessThanOrEqual(CHAIN_DUR);
    damageUnit(s, ctx, a, 1e6, null, 99);
    step(s, ctx);
    expect(duelOf(s).target?.uid).toBe(b.uid);
    expect(duelOf(s).wait).toBeGreaterThan(CHAIN_REST);
    // 다음 상대가 없으면 사슬이 끊긴다
    damageUnit(s, ctx, b, 1e6, null, 99);
    step(s, ctx);
    expect(duelOf(s).active).toBe(0);
  });

  it('사냥 선포: 낙인 찍힌 적은 모든 병력에게 더 맞고, 곁의 병력이 그 적을 노린다. 쓰러지면 곁의 아군이 회복한다', () => {
    const { s, ctx } = battle('vlo_docOrder');
    const h = heroUnit(s)!;
    const foe = dummy(s, 'en_carapace', near(h, 150));
    dummy(s, 'en_mite', near(h, 60));
    const sq = spawnUnit(s, 'vlo_squire', 'player', 'player', near(h, 0, 120), { type: 'idle' })!;
    expect(useDuel(s).ok).toBe(true);
    expect(foe.duel?.otherMul).toBe(HUNT_MUL);
    expect(h.duel).toBeUndefined();
    step(s, ctx);
    expect(sq.tauntUid).toBe(foe.uid);
    sq.hp = sq.stats.maxHp * 0.5;
    damageUnit(s, ctx, foe, 1e6, null, 99);
    step(s, ctx);
    expect(mstate(s).duel).toBeNull();
    expect(sq.hp).toBeGreaterThan(sq.stats.maxHp * 0.6);
  });
});
