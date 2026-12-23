/* 이온 교리 — 호위 검 · 잇단 베기 · 베어 낸 조각. 교리가 없으면 갈라진 결(이온 공격력 +10%, 병력 공격 속도 +8%)과 평범한 위상 돌진 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step, unitCostOf } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { damageUnit } from '../src/engine/combat';
import { heroUnit } from '../src/engine/hero';
import { keyedBuff } from '../src/engine/fear';
import { CHAIN_MAX, CUT_AUTO, CUT_EVERY, CUT_LIFE, GUARD_CUT, GUARD_HASTE, GUARD_RECHARGE, ionDoctrine } from '../src/engine/ionDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'ion', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.uid === heroUnit(s)?.uid);
  s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const h = heroUnit(s)!;
  return { s, ctx, h };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const foe = (s: BattleState, x: number, y: number, hp?: number) => {
  const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, e, 'test', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'armor', op: 'mul', value: -1 }, ...(hp ? [{ stat: 'maxHp' as const, op: 'add' as const, value: hp - e.stats.maxHp }] : [])]);
  e.hp = e.stats.maxHp;
  e.phaseReadyAt = 1e9;
  return e;
};
const pin = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); u.order = { type: 'idle' }; return u; };

describe('이온 교리', () => {
  it('교리 없음: 갈라진 결, 돌진 뒤 충전은 비고 받는 피해가 준다, 칼날 조각을 뽑을 수 있다', () => {
    const { s, ctx, h } = setup();
    expect(ionDoctrine(s)).toBeNull();
    const o = setup('ion_docEdge');
    expect(h.stats.attackDamage / o.h.stats.attackDamage).toBeCloseTo(1.1, 2);
    expect(s.buildable).toContain('ion_shard');
    pin(s, h);
    const e = foe(s, h.pos.x + 150, h.pos.y, 10);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: h.pos.x + 250, y: h.pos.y }).ok).toBe(true);
    expect(e.hp).toBeLessThanOrEqual(0);
    expect(s.mechanic.charge).toBe(0);
    expect(h.stats.damageTaken ?? 1).toBeLessThan(1);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(ionDoctrine(setup('ion_docLattice', 14).s)).toBeNull();
  });

  it('호위 검: 크게 다친 병력 곁으로 저절로 건너가 둘레의 적을 베고 감싼다. 봇은 직접 돌진하지 않는다', () => {
    const { s, ctx, h } = setup('ion_docSwarm');
    expect(ionDoctrine(s)).toBe('guard');
    pin(s, h);
    const ally = pin(s, spawnUnit(s, 'ion_warden', 'player', 'player', { x: h.pos.x + 300, y: h.pos.y }, { type: 'idle' })!);
    const e = foe(s, ally.pos.x + 60, ally.pos.y, 2000);
    s.mechanic.charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    run(s, ctx, 0.5);
    expect(s.mechanic.charge).toBe(1); // 아직 아무도 다치지 않았다
    const cd = ally.stats.attackCooldown;
    ally.hp = ally.stats.maxHp * 0.3;
    run(s, ctx, 0.5);
    expect(s.mechanic.charge).toBeLessThan(0.1);
    expect(Math.hypot(h.pos.x - ally.pos.x, h.pos.y - ally.pos.y)).toBeLessThan(80);
    expect(e.hp).toBeLessThan(2000);
    expect(e.slowUntil).toBeGreaterThan(s.time);
    expect(ally.stats.damageTaken).toBeCloseTo(1 - GUARD_CUT, 2);
    expect(cd / ally.stats.attackCooldown).toBeCloseTo(1 + GUARD_HASTE, 2);
    mstate(s, 'player').charge = 0;
    run(s, ctx, 7);
    expect(s.mechanic.charge).toBeCloseTo(7 / (14 * GUARD_RECHARGE), 1);
  });

  it('잇단 베기: 돌진으로 쓰러뜨리면 충전이 곧바로 다시 찬다(3번까지). 돌진 피해 90, 받는 피해 감소 없음', () => {
    const { s, ctx, h } = setup('ion_docEdge');
    expect(ionDoctrine(s)).toBe('chain');
    pin(s, h);
    for (let i = 0; i < CHAIN_MAX; i++) {
      foe(s, h.pos.x + 150, h.pos.y, 10);
      s.mechanic.charge = i === 0 ? 1 : s.mechanic.charge;
      expect(useMechanicAt(s, ctx, { x: h.pos.x + 250, y: h.pos.y }).ok).toBe(true);
      expect(s.mechanic.charge).toBe(1);
      expect(h.stats.damageTaken ?? 1).toBe(1);
    }
    // 네 번째는 쓰러뜨려도 다시 차지 않는다
    foe(s, h.pos.x + 150, h.pos.y, 10);
    expect(useMechanicAt(s, ctx, { x: h.pos.x + 250, y: h.pos.y }).ok).toBe(true);
    expect(s.mechanic.charge).toBe(0);
    // 아무도 쓰러뜨리지 못하면 비고, 피해는 90
    const big = foe(s, h.pos.x + 150, h.pos.y, 1000);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: h.pos.x + 250, y: h.pos.y }).ok).toBe(true);
    expect(1000 - big.hp).toBeCloseTo(90, 0);
    expect(s.mechanic.charge).toBe(0);
    damageUnit(s, ctx, big, 1, null);
  });

  it('베어 낸 조각: 이온이 쓰러뜨릴 때마다, 못 쓰러뜨려도 시간마다 칼날 조각. 공장에서는 뽑을 수 없다', () => {
    const { s, ctx, h } = setup('ion_docLattice');
    expect(ionDoctrine(s)).toBe('cut');
    expect(s.buildable).not.toContain('ion_shard');
    const plain = unitCostOf(setup().s, 'ion_warden'), cut = unitCostOf(s, 'ion_warden');
    expect(cut.ether).toBeLessThan(plain.ether * 0.3);
    expect(cut.alloy).toBeGreaterThan(plain.alloy + plain.ether * 0.6);
    const shards = () => s.units.filter((u) => u.hp > 0 && u.defId === 'ion_shard' && u.controller === 'player');
    for (let i = 0; i < 4; i++) {
      const e = foe(s, h.pos.x + 40, h.pos.y, 10);
      damageUnit(s, ctx, e, 999, h.uid);
    }
    expect(shards().length).toBe(4 / CUT_EVERY);
    expect(shards()[0].ionCut).toBe(true);
    // 다른 병력이 쓰러뜨린 것은 세지 않는다
    const e = foe(s, h.pos.x + 40, h.pos.y, 10);
    damageUnit(s, ctx, e, 999, null);
    const e2 = foe(s, h.pos.x + 40, h.pos.y, 10);
    damageUnit(s, ctx, e2, 999, null);
    expect(shards().length).toBe(4 / CUT_EVERY);
    // 쓰러뜨리지 못해도 CUT_AUTO 초마다 하나씩. 처음 것들은 CUT_LIFE 초 뒤 사라진다
    const first = shards().map((u) => u.uid);
    run(s, ctx, CUT_AUTO * 2);
    expect(shards().length).toBe(4 / CUT_EVERY + 2);
    run(s, ctx, CUT_LIFE + 1 - CUT_AUTO * 2);
    expect(shards().some((u) => first.includes(u.uid))).toBe(false);
    expect(shards().length).toBeLessThanOrEqual(Math.ceil(CUT_LIFE / CUT_AUTO));
  });
});
