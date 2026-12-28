/* 포르낙스 교리 — 대물림 · 마지막 불꽃 · 두루 벼리기. 교리가 없으면 유산(벼린 병력이 쓰러지면 조각 절반을 돌려받음)과 평범한 벼리기 그대로 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { mstate } from '../src/engine/mechanics';
import { keyedBuff } from '../src/engine/fear';
import { forgeCostOf, forgeMech, forgeUnit, forging, shardsOf, tierCost } from '../src/engine/forge';
import { ARMY_COST, ARMY_HP, INHERIT_LOSS, LAST_PER, fxDoctrine } from '../src/engine/fornaxDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'fornax', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#ffc85a', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const still = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'fx_apprentice') => still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number, hp = 5000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'armor', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
/** 조각을 주고 n 단계까지 벼린다 */
function forgeTo(s: BattleState, ctx: Ctx, u: UnitState, n: number) {
  for (let i = 0; i < n; i++) { mstate(s).forgeShards = 1e4; expect(forgeUnit(s, u).ok).toBe(true); run(s, ctx, 2.1); }
}

describe('포르낙스 교리', () => {
  it('교리 없음: 벼린 병력이 쓰러지면 조각 절반을 돌려받고, 다른 병력은 단계를 이어받지 않는다', () => {
    const { s, ctx, at } = setup();
    expect(fxDoctrine(s)).toBeNull();
    const a = mine(s, at.x, at.y), b = mine(s, at.x + 40, at.y, 'fx_anvil');
    forgeTo(s, ctx, a, 3);
    mstate(s).forgeShards = 0;
    damageUnit(s, ctx, a, 1e6, null, 99);
    expect(shardsOf(s)).toBeCloseTo((10 + 20 + 30) * 0.5, 3);
    expect(b.forgeTier ?? 0).toBe(0);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(fxDoctrine(setup('fx_docFurnace', 14).s)).toBeNull();
    expect(fxDoctrine(setup('fx_docFurnace', 15).s)).toBe('army');
  });

  it('대물림: 쓰러진 병력의 단계(하나 덜)를 곁의 가장 값진 병력이 이어받고, 조각은 돌려받지 않는다', () => {
    const { s, ctx, at } = setup('fx_docSpark');
    const a = mine(s, at.x, at.y), cheap = mine(s, at.x + 40, at.y), rich = mine(s, at.x - 220, at.y, 'fx_anvil'); // 모루가 대신 맞아 함께 쓰러지지 않게 120 밖
    const far = mine(s, at.x + 900, at.y, 'fx_anvil');
    forgeTo(s, ctx, a, 4);
    mstate(s).forgeShards = 0;
    damageUnit(s, ctx, a, 1e6, null, 99);
    expect(shardsOf(s)).toBe(0);
    expect(rich.forgeTier).toBe(4 - INHERIT_LOSS);
    expect(cheap.forgeTier ?? 0).toBe(0);
    expect(far.forgeTier ?? 0).toBe(0);
    run(s, ctx, 0.2);
    expect(rich.forgeEff).toBe(4 - INHERIT_LOSS);
  });

  it('마지막 불꽃: 벼리기는 곧바로 끝나고(멈추지 않음), 벼린 병력이 쓰러지면 둘레의 적이 단계 × 60 피해를 받는다', () => {
    const { s, ctx, at } = setup('fx_docAnvil');
    const a = mine(s, at.x, at.y);
    mstate(s).forgeShards = 1e4;
    expect(forgeUnit(s, a).ok).toBe(true);
    expect(forging(s, a)).toBe(false);
    step(s, ctx);
    expect(a.forgeTier).toBe(1);
    for (let i = 0; i < 2; i++) { expect(forgeUnit(s, a).ok).toBe(true); step(s, ctx); }
    expect(a.forgeTier).toBe(3);
    const e = foe(s, at.x + 60, at.y), out = foe(s, at.x + 500, at.y);
    const hp0 = e.hp;
    damageUnit(s, ctx, a, 1e6, null, 99);
    expect(hp0 - e.hp).toBeCloseTo(3 * LAST_PER, 0);
    expect(out.hp).toBe(out.stats.maxHp);
  });

  it('5.172 두루 벼리기에서도 불씨 나누기를 쓸 수 있다: 군 단계의 절반을 곁에 나눠 준다', () => {
    const { s, ctx, at } = setup('fx_docFurnace');
    const a = mine(s, at.x, at.y), b = mine(s, at.x + 120, at.y);
    const slot = s.skills.findIndex((k) => k.skillId === 'fx_share');
    const cast = () => { s.resources.ether = 500; s.skills[slot].cooldownLeft = 0; return castSkill(s, ctx, slot, a.pos, 0); };
    const no = cast(); expect(no.ok ? '' : no.why).toContain('벼린 병력');
    mstate(s).forgeShards = 1e4;
    forgeUnit(s, a); forgeUnit(s, a);
    expect(cast().ok).toBe(true);
    run(s, ctx, 0.1);
    expect(b.forgeShare?.tiers).toBe(1);
  });

  it('두루 벼리기: 벼리면 군 단계가 올라 모든 병력(나중에 나온 병력도)이 강해진다. 값은 3배, 한 병력의 단계는 오르지 않는다', () => {
    const { s, ctx, at } = setup('fx_docFurnace');
    const a = mine(s, at.x, at.y), b = mine(s, at.x + 300, at.y);
    const m = forgeMech(s, 'player')!;
    expect(forgeCostOf(s, 'player', m, a)).toBe(tierCost(s, 'player', m, 1) * ARMY_COST);
    const hp0 = b.stats.maxHp;
    mstate(s).forgeShards = 1e4;
    expect(forgeUnit(s, a).ok).toBe(true);
    expect(forging(s, a)).toBe(false);
    expect(forgeUnit(s, a).ok).toBe(true);
    step(s, ctx);
    expect(a.forgeTier ?? 0).toBe(0);
    expect(mstate(s).forgeArmy).toBe(2);
    expect(b.stats.maxHp / hp0).toBeCloseTo(1 + ARMY_HP * 2, 3);
    const late = mine(s, at.x, at.y + 80);
    step(s, ctx);
    expect(late.forgeArmyEff).toBe(2);
    expect(forgeCostOf(s, 'player', m, a)).toBe(tierCost(s, 'player', m, 3) * ARMY_COST);
  });
});
