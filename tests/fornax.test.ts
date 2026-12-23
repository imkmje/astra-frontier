/* 5.33: 포르낙스 (항성 · 별의 대장장이) — 별 조각 · 벼리기 · 단계 강화(상한 없음) · 항성 갑주 · 플레어 · 태양핵 · 유산 · 모루 수호자 · 스킬 셋 · 초신성 단조 · 봇 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit, killUnit } from '../src/engine/combat';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { startEffect } from '../src/engine/effects';
import { autoForge, autoForgeChoice, autoForgeTarget, forgeCostOf, forgeMech, forgeUnit, forging, shardsOf, tierCost } from '../src/engine/forge';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, main = 'fornax') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#ffc85a', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at, base };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const still = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'fx_apprentice') => still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const boss = (s: BattleState, x: number, y: number) => still(s, spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!);
/** 단계를 곧장 올린다 (벼리기 2초를 건너뛴다) */
const setTier = (s: BattleState, ctx: Ctx, u: UnitState, n: number) => { u.forgeTier = n; step(s, ctx); };

describe('포르낙스 (5.33)', () => {
  it('데이터: 항성 기원, 순서 44, 병력 셋, 별의 용광로, 초신성 단조, 교리 6·10·15, 부관', () => {
    const c = commanderById.get('fornax')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['포르낙스', '별의 대장장이', '항성', 44]);
    expect(c.hero).toBeFalsy();
    expect(c.units.map((u) => u.id)).toEqual(['fx_apprentice', 'fx_ember', 'fx_anvil']);
    expect(c.units.map((u) => [u.stats.maxHp, u.stats.attackDamage])).toEqual([[350, 16], [195, 18], [1150, 28]]);
    expect(c.units.find((u) => u.id === 'fx_ember')!.stats.attackRange).toBe(230);
    const m = c.mechanic!;
    if (m.type !== 'forge') throw new Error('mech');
    expect([m.shardRange, m.shards.normal, m.shards.elite, m.shards.boss, m.costPer, m.forgeTime]).toEqual([500, 1, 3, 10, 10, 2]);
    expect([m.perTier.hp, m.perTier.damage, m.armorTier, m.flareTier, m.coreTier]).toEqual([0.4, 0.25, 3, 6, 9]);
    expect(c.ultimate?.special?.kind).toBe('supernova');
    expect(c.skills.map((k) => k.id)).toEqual(['fx_quench', 'fx_hammer', 'fx_share']);
    expect(c.skills.map((k) => [k.cooldown, k.etherCost])).toEqual([[30, 20], [25, 25], [40, 25]]);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(c.deputy?.skill.id).toBe('fx_deputyHammer');
    expect(pairOf('fornax', 'velo')).toBeTruthy();
  });

  it('별 조각: 내 병력 곁(500)에서 쓰러진 적 — 보통 1, 정예 3, 보스 10. 멀면 없다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    killUnit(s, ctx, foe(s, at.x + 300, at.y));
    expect(shardsOf(s)).toBe(1);
    const e = foe(s, at.x + 200, at.y); e.elite = true;
    killUnit(s, ctx, e);
    expect(shardsOf(s)).toBe(4);
    killUnit(s, ctx, boss(s, at.x + 400, at.y));
    expect(shardsOf(s)).toBe(14);
    killUnit(s, ctx, foe(s, at.x + 560, at.y));
    expect(shardsOf(s)).toBe(14);
  });

  it('벼리기 값은 10 × n: 1단계 10, 5단계 50, 13단계 130', () => {
    const { s, at } = setup();
    const m = forgeMech(s, 'player')!;
    const u = mine(s, at.x, at.y);
    expect(forgeCostOf(s, 'player', m, u)).toBe(10);
    u.forgeTier = 4;
    expect(forgeCostOf(s, 'player', m, u)).toBe(50);
    expect(tierCost(s, 'player', m, 13)).toBe(130);
  });

  it('벼리기: 조각을 치르고 2초 동안 그 자리에서 맞지 않는다. 끝나면 1단계 (체력 ×1.4, 공격력 ×1.25)', () => {
    const { s, ctx, at } = setup();
    const u = spawnUnit(s, 'fx_apprentice', 'player', 'player', { x: at.x, y: at.y }, { type: 'idle' })!;
    const hp0 = u.stats.maxHp, dmg0 = u.stats.attackDamage;
    expect(forgeUnit(s, u).ok).toBe(false); // 조각이 없다
    mstate(s).forgeShards = 25;
    expect(forgeUnit(s, u).ok).toBe(true);
    expect(shardsOf(s)).toBe(15);
    expect(forging(s, u)).toBe(true);
    const before = u.hp;
    damageUnit(s, ctx, u, 200, null);
    expect(u.hp).toBe(before);
    run(s, ctx, 1);
    expect(u.forgeTier ?? 0).toBe(0);
    run(s, ctx, 1.1);
    expect(u.forgeTier).toBe(1);
    expect(forging(s, u)).toBe(false);
    expect(u.stats.maxHp / hp0).toBeCloseTo(1.4, 5);
    expect(u.stats.attackDamage / dmg0).toBeCloseTo(1.25, 5);
    expect(u.forgeSpent).toBe(10);
  });

  it('단계에는 끝이 없다: 12단계 병력을 13단계로 (값 130, 체력 ×(1 + 0.4 × 13))', () => {
    const { s, ctx, at } = setup();
    const u = mine(s, at.x, at.y);
    const hp0 = u.stats.maxHp;
    setTier(s, ctx, u, 12);
    expect(u.forgeEff).toBe(12);
    mstate(s).forgeShards = 130;
    expect(forgeUnit(s, u).ok).toBe(true);
    run(s, ctx, 2.1);
    expect(u.forgeTier).toBe(13);
    expect(u.stats.maxHp / hp0).toBeCloseTo(1 + 0.4 * 13, 5);
    expect(shardsOf(s)).toBe(0);
  });

  it('3단계 항성 갑주: 받는 피해 -15% (2단계는 그대로)', () => {
    const { s, ctx, at } = setup();
    const u = mine(s, at.x, at.y);
    const t0 = u.stats.damageTaken ?? 1;
    setTier(s, ctx, u, 2);
    expect(u.stats.damageTaken ?? 1).toBeCloseTo(t0, 5);
    setTier(s, ctx, u, 3);
    expect((u.stats.damageTaken ?? 1) / t0).toBeCloseTo(0.85, 5);
  });

  it('6단계 플레어: 맞힌 곳 둘레(60)의 다른 적이 그 피해의 20%를 받는다 (5단계는 없다)', () => {
    const { s, ctx, at } = setup();
    const a = mine(s, at.x, at.y);
    const t = foe(s, at.x + 200, at.y), near = foe(s, at.x + 240, at.y), far = foe(s, at.x + 330, at.y);
    setTier(s, ctx, a, 5);
    damageUnit(s, ctx, t, 100, a.uid);
    expect(near.hp).toBe(near.stats.maxHp);
    setTier(s, ctx, a, 6);
    damageUnit(s, ctx, t, 100, a.uid);
    expect(near.stats.maxHp - near.hp).toBeGreaterThan(10);
    expect(near.stats.maxHp - near.hp).toBeLessThanOrEqual(20);
    expect(far.hp).toBe(far.stats.maxHp);
  });

  it('9단계 태양핵: 쓰러질 피해에 한 번만 체력 절반으로 일어선다', () => {
    const { s, ctx, at } = setup();
    const u = mine(s, at.x, at.y);
    setTier(s, ctx, u, 9);
    damageUnit(s, ctx, u, 1e7, null, 1e9);
    expect(u.hp).toBeCloseTo(u.stats.maxHp * 0.5, 3);
    expect(u.forgeRevived).toBe(true);
    run(s, ctx, 1.2);
    damageUnit(s, ctx, u, 1e7, null, 1e9);
    expect(u.hp).toBeLessThanOrEqual(0);
    // 8단계는 일어서지 않는다
    const v = mine(s, at.x, at.y + 60);
    setTier(s, ctx, v, 8);
    damageUnit(s, ctx, v, 1e7, null, 1e9);
    expect(v.hp).toBeLessThanOrEqual(0);
  });

  it('유산: 벼린 병력이 쓰러지면 들인 조각의 절반을 돌려받는다', () => {
    const { s, ctx, at } = setup();
    const u = mine(s, at.x, at.y);
    mstate(s).forgeShards = 30;
    forgeUnit(s, u); run(s, ctx, 2.1);
    forgeUnit(s, u); run(s, ctx, 2.1);
    expect([u.forgeTier, u.forgeSpent, shardsOf(s)]).toEqual([2, 30, 0]);
    killUnit(s, ctx, u);
    expect(shardsOf(s)).toBe(15);
  });

  it('모루 수호자: 자신은 15% 덜 맞고, 곁(120)의 아군이 받는 피해의 20%를 대신 받는다', () => {
    const { s, ctx, at } = setup();
    const anv = mine(s, at.x, at.y, 'fx_anvil');
    const ally = mine(s, at.x + 80, at.y);
    const far = mine(s, at.x + 400, at.y);
    step(s, ctx);
    for (const u of [anv, ally, far]) u.shield = 0; // 처음 보호막은 빼고 잰다
    const a0 = anv.hp, h0 = ally.hp, f0 = far.hp;
    damageUnit(s, ctx, ally, 100, null, 1e9);
    damageUnit(s, ctx, far, 100, null, 1e9);
    const tk = ally.stats.damageTaken ?? 1;
    expect(h0 - ally.hp).toBeCloseTo(100 * tk * 0.8, 3);
    expect(a0 - anv.hp).toBeGreaterThan(5);
    expect(f0 - far.hp).toBeCloseTo(100 * (far.stats.damageTaken ?? 1), 3);
    const b0 = anv.hp;
    damageUnit(s, ctx, anv, 100, null, 1e9);
    expect(b0 - anv.hp).toBeCloseTo(100 * (anv.stats.damageTaken ?? 1) * 0.85, 3);
  });

  it('담금질: 구역 안 내 병력은 8초 동안 받는 피해 -25%, 끝날 때 안의 적에게 80', () => {
    const { s, ctx, at } = setup();
    const u = mine(s, at.x, at.y);
    const e = foe(s, at.x + 100, at.y);
    const t0 = u.stats.damageTaken ?? 1;
    startEffect(s, { kind: 'quench', radius: 200, duration: 8, reduce: 0.25, damage: 80 }, 'player', { x: at.x + 50, y: at.y }, 0, 1, 'fx_quench');
    run(s, ctx, 0.2);
    expect((u.stats.damageTaken ?? 1) / t0).toBeCloseTo(0.75, 5);
    expect(e.hp).toBe(e.stats.maxHp);
    run(s, ctx, 8.2);
    expect(e.stats.maxHp - e.hp).toBeGreaterThan(40);
    run(s, ctx, 0.6);
    expect((u.stats.damageTaken ?? 1) / t0).toBeCloseTo(1, 5);
  });

  it('별똥 망치: 반지름 안 적에게 180, 이것에 쓰러진 적은 조각 곱절', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    const big = foe(s, at.x + 250, at.y, 5000);
    const weak = foe(s, at.x + 260, at.y + 20, 50);
    startEffect(s, { kind: 'starHammer', radius: 150, damage: 180, delay: 0.7 }, 'player', { x: at.x + 255, y: at.y }, 0, 1, 'fx_hammer');
    run(s, ctx, 0.4);
    expect(weak.hp).toBeGreaterThan(0);
    run(s, ctx, 0.5);
    expect(weak.hp).toBeLessThanOrEqual(0);
    expect(big.stats.maxHp - big.hp).toBeGreaterThan(100);
    expect(shardsOf(s)).toBe(2);
    // 망치가 아닌 피해로 쓰러지면 보통대로
    killUnit(s, ctx, foe(s, at.x + 260, at.y));
    expect(shardsOf(s)).toBe(3);
  });

  it('불씨 나누기: 4단계 병력 곁(250)의 내 병력이 10초 동안 +2단계 (근원 자신은 그대로). 벼린 병력이 없으면 쓸 수 없다', () => {
    const { s, ctx, at } = setup(10);
    s.resources.ether = 500;
    const src = mine(s, at.x, at.y);
    const near = mine(s, at.x + 120, at.y);
    const far = mine(s, at.x + 500, at.y);
    const slot = s.skills.findIndex((k) => k.skillId === 'fx_share');
    expect(slot).toBeGreaterThanOrEqual(0);
    expect(castSkill(s, ctx, slot, src.pos, 0).ok).toBe(false);
    setTier(s, ctx, src, 4);
    expect(castSkill(s, ctx, slot, src.pos, 0).ok).toBe(true);
    run(s, ctx, 0.1);
    expect([src.forgeEff, near.forgeEff ?? 0, far.forgeEff ?? 0]).toEqual([4, 2, 0]);
    run(s, ctx, 10.2);
    expect(near.forgeEff ?? 0).toBe(0);
  });

  it('초신성 단조: 20초 동안 모두 +3단계, 끝날 때 가장 높은 병력이 터져 단계 × 60 (보스 절반), 터진 병력은 산다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const a = mine(s, at.x, at.y), b = mine(s, at.x + 40, at.y + 100);
    setTier(s, ctx, a, 4);
    const e = foe(s, at.x + 200, at.y, 20000), bs = boss(s, at.x + 150, at.y - 120), far = foe(s, at.x + 700, at.y, 20000);
    bs.hp = bs.stats.maxHp;
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at, 0).ok).toBe(true);
    run(s, ctx, 0.1);
    expect([a.forgeEff, b.forgeEff]).toEqual([7, 3]);
    expect(a.forgeRevived).toBeFalsy();
    const e0 = e.hp, b0 = bs.hp;
    run(s, ctx, 20.2);
    const run0 = s.ultRuns?.find((r) => r.kind === 'supernova');
    expect(run0 && run0.kind === 'supernova' ? run0.burst?.tier : -1).toBe(7);
    expect(e0 - e.hp).toBeGreaterThanOrEqual(7 * 60);
    expect(b0 - bs.hp).toBeGreaterThan(0);
    expect(far.hp).toBe(far.stats.maxHp);
    expect(a.hp).toBeGreaterThan(0);
    run(s, ctx, 0.2);
    expect([a.forgeEff, b.forgeEff ?? 0]).toEqual([4, 0]);
  });

  it('알아서 고르기(순수 함수): 단계가 가장 높은 병력, 없으면 가장 비싼 병력 (봇은 모루 수호자 먼저)', () => {
    const c = (uid: number, tier: number, value: number, maxHp = 300, anvil = false) => ({ uid, tier, value, maxHp, anvil });
    expect(autoForgeChoice([c(1, 0, 65), c(2, 2, 65), c(3, 5, 65), c(4, 0, 230)])?.uid).toBe(3);
    expect(autoForgeChoice([c(1, 0, 65), c(2, 0, 100), c(3, 0, 230, 900, true)])?.uid).toBe(3);
    expect(autoForgeChoice([c(1, 0, 65), c(2, 0, 100, 170), c(3, 0, 60, 900, true)])?.uid).toBe(2);
    expect(autoForgeChoice([c(1, 0, 65), c(2, 0, 100, 170), c(3, 0, 60, 900, true)], true)?.uid).toBe(3);
    expect(autoForgeChoice([c(5, 2, 65), c(4, 2, 65)])?.uid).toBe(4);
    expect(autoForgeChoice([])).toBeNull();
  });

  it('장치 누르기: 누른 곳 가까이의 내 병력을 벼린다. 빈 곳이면 고를 병력이 없다, 조각이 모자라면 충전 부족', () => {
    const { s, ctx, at } = setup();
    const a = mine(s, at.x, at.y), b = mine(s, at.x + 200, at.y);
    expect(useMechanicAt(s, ctx, { x: at.x + 190, y: at.y }).ok).toBe(false); // 조각 없음
    mstate(s).forgeShards = 10;
    expect(useMechanicAt(s, ctx, { x: at.x + 100, y: at.y + 400 }).ok).toBe(false);
    expect(useMechanicAt(s, ctx, { x: at.x + 190, y: at.y + 10 }).ok).toBe(true);
    expect([forging(s, a), forging(s, b)]).toEqual([false, true]);
  });

  it('길게 누르기: 알아서 골라 벼린다', () => {
    const { s, at } = setup();
    mine(s, at.x, at.y);
    const em = mine(s, at.x + 40, at.y, 'fx_ember');
    expect(autoForgeTarget(s, 'player')?.uid).toBe(em.uid); // 불씨 사수가 더 비싸다
    mstate(s).forgeShards = 10;
    const r = autoForge(s, 'player');
    expect(r.ok && r.uid).toBe(em.uid);
  });

  it('봇: 조각이 다음 값만큼 모이면 단계가 가장 높은 병력을, 없으면 모루 수호자를 벼린다', () => {
    const { s, ctx, at } = setup();
    const ap = mine(s, at.x, at.y);
    const anv = mine(s, at.x + 50, at.y, 'fx_anvil');
    mstate(s).forgeShards = 9;
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    mstate(s).forgeShards = 10;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(forging(s, anv)).toBe(true);
    run(s, ctx, 2.1);
    setTier(s, ctx, ap, 3);
    mstate(s).forgeShards = 30;
    expect(planMechanic(s, ctx, 'player')).toBe(false); // 4단계 값 40이 모이길 기다린다
    mstate(s).forgeShards = 40;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(forging(s, ap)).toBe(true);
  });

  it('장치 안내: 조각이 모이면 벼리기 준비 안내', () => {
    const { s } = setup();
    expect(mechanicHint(s)?.key).toBe('forge-charge');
    mstate(s).forgeShards = 12;
    expect(mechanicHint(s)?.key).toBe('forge-ready');
  });

  it('봇 한 판: 장치를 쓰고 단계가 오른다', () => {
    const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
    const { state: s, ctx } = createBattle({
      mission: m, loadout: { mainCommanderId: 'fornax', deputyId: undefined, allyId: undefined } as never,
      theme: { player: '#ffc85a', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
    });
    s.auto.produceSet = [...s.buildable];
    s.auto.mechanic = true;
    for (let i = 0; i < 30 * 240 && s.outcome === 'running'; i++) step(s, ctx);
    expect(mstate(s).forgeCount ?? 0).toBeGreaterThan(0);
    expect(mstate(s).forgeMaxTier ?? 0).toBeGreaterThan(0);
  });
});
