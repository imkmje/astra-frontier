/** 5.8 엑스마키나 (천인): 부활의 빛 · 성광 · 후광 · 계시의 눈 · 강림 · 제네시스 · 승천 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { commanderById, missions, progression, unitById } from '../src/data/registry';
import { originModifiers } from '../src/data/origins';
import { ASC_EXP_PER, ascensionModifiers, ascensionOf, ascensionRings, ascensionTitle } from '../src/data/ascension';
import { refreshUnitStats } from '../src/engine/stats';
import { damageUnit } from '../src/engine/combat';
import { heroUnit } from '../src/engine/hero';
import { mechanicOf, mstate, useMechanicAt } from '../src/engine/mechanics';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { ultTuning } from '../src/engine/ultPower';
import { startEffect } from '../src/engine/effects';
import type { BattleState, UnitState } from '../src/engine/types';

beforeEach(() => { ultTuning.pct = false; });
afterEach(() => { ultTuning.pct = true; });

function battle(level = ULT_UNLOCK, ascension?: number) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'exmachina', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: level, ...(ascension ? { ascension: { main: ascension } } : {}),
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  const h = heroUnit(s)!;
  s.units = s.units.filter((u) => u.side !== 'player' || u === h);
  h.pos = { x: ctx.mission.map.width / 2 + 270, y: ctx.mission.map.height / 2 };
  for (const p of ctx.mission.map.points) if (p.turret && s.points[p.id]) s.points[p.id].cooldown = 1e9;
  return { s, ctx, h };
}
type Ctx = ReturnType<typeof battle>['ctx'];
const run = (s: BattleState, ctx: Ctx, sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
const dummy = (s: BattleState, x: number, y: number, hp = 1e5): UnitState => {
  const id = 'en_infantry';
  const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y })!;
  const base = unitById.get(id)!.stats;
  e.buffs.push({ key: 'testDummy', until: 1e9, modifiers: [
    { stat: 'maxHp', op: 'add', value: hp - base.maxHp }, { stat: 'armor', op: 'add', value: -base.armor },
    { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -1 },
  ] });
  refreshUnitStats(e, unitById.get(id)!, s.modifiers.enemyAI, s.time);
  e.hp = e.stats.maxHp;
  return e;
};

describe('엑스마키나 (5.8)', () => {
  it('천인 기원 영웅형, 기원 특성은 영웅에게도 붙는다', () => {
    const c = commanderById.get('exmachina')!;
    expect(c.origin).toBe('천인');
    expect(c.hero?.unit.id).toBe('exm_hero');
    expect(c.ultimate?.atHero).toBe(true);
    const mods = originModifiers(c);
    const ids = new Set(mods.flatMap((m) => m.filter?.unitIds ?? []));
    expect(ids.has('exm_hero')).toBe(true);
    const { h } = battle();
    expect(h.stats.revive).toBeGreaterThan(0);
    expect(h.stats.grace).toBeGreaterThan(0);
    expect(h.stats.halo).toBeGreaterThan(0);
  });

  it('부활의 빛: 처음 쓰러질 때 한 번만 되살아난다', () => {
    const { s, ctx, h } = battle();
    h.shield = 0;
    damageUnit(s, ctx, h, h.hp + 5000);
    expect(h.hp).toBeGreaterThan(0);
    expect(h.revived).toBe(true);
    h.invulnUntil = 0; h.shield = 0;
    damageUnit(s, ctx, h, h.hp + 5000);
    expect(h.hp).toBeLessThanOrEqual(0);
  });

  it('성광: 보호막이 있고, 4초 동안 맞지 않으면 다시 찬다', () => {
    const { s, ctx, h } = battle();
    expect(h.stats.maxShield ?? 0).toBeGreaterThan(0);
    h.shield = 0;
    damageUnit(s, ctx, h, 1);
    run(s, ctx, 2);
    expect(h.shield ?? 0).toBe(0);
    run(s, ctx, 4);
    expect(h.shield ?? 0).toBeGreaterThan(0);
  });

  it('후광: 천인 병력과 둘레 아군의 받는 피해가 준다', () => {
    const { s, ctx, h } = battle();
    const ally = spawnUnit(s, 'exm_warden', 'player', 'player', { x: h.pos.x + 60, y: h.pos.y })!;
    const far = spawnUnit(s, 'exm_warden', 'player', 'player', { x: h.pos.x + 600, y: h.pos.y })!;
    run(s, ctx, 1);
    expect(ally.buffs.some((b) => b.key.includes('originHalo'))).toBe(true);
    // 천인 병력은 모두 저마다 후광을 낸다 (겹치지는 않는다)
    expect(far.buffs.filter((b) => b.key.includes('originHalo')).length).toBe(1);
    expect(ally.stats.damageTaken ?? 1).toBeLessThan(1);
  });

  it('계시의 눈: 둘레 적이 받는 피해가 오른다', () => {
    const { s, ctx, h } = battle();
    const e = dummy(s, h.pos.x + 60, h.pos.y);
    const before = e.stats.damageTaken ?? 1;
    startEffect(s, { kind: 'mark', radius: 200, duration: 10, damageTaken: 0.25 }, 'player', { x: e.pos.x, y: e.pos.y }, 0, 1);
    run(s, ctx, 0.5);
    expect(e.buffs.some((b) => b.key === 'skillMark')).toBe(true);
    expect((e.stats.damageTaken ?? 1)).toBeGreaterThan(before);
  });

  it('강림: 솟았다가 고른 곳에 내리꽂혀 적에게 피해, 아군은 회복', () => {
    const { s, ctx, h } = battle();
    const m = mechanicOf(s)!;
    expect(m.type).toBe('descent');
    mstate(s, 'player').charge = 1;
    const to = { x: h.pos.x + 300, y: h.pos.y };
    const e = dummy(s, to.x + 20, to.y);
    h.hp = h.stats.maxHp * 0.5;
    const hp0 = h.hp;
    expect(useMechanicAt(s, ctx, to).ok).toBe(true);
    expect(mstate(s, 'player').charge).toBe(0);
    run(s, ctx, 2);
    expect(e.hp).toBeLessThan(e.stats.maxHp);
    expect(Math.hypot(h.pos.x - to.x, h.pos.y - to.y)).toBeLessThan(40);
    expect(h.hp).toBeGreaterThan(hp0);
  });

  it('강림: 너무 먼 곳은 고를 수 없다', () => {
    const { s, ctx, h } = battle();
    mstate(s, 'player').charge = 1;
    expect(useMechanicAt(s, ctx, { x: h.pos.x + 2000, y: h.pos.y }).ok).toBe(false);
  });

  it('제네시스: 빛기둥이 적을 치고, 끝나면 부활의 빛이 되살아난다', () => {
    const { s, ctx, h } = battle();
    const e = dummy(s, h.pos.x + 250, h.pos.y + 40);
    h.revived = true;
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', h.pos).ok).toBe(true);
    run(s, ctx, 7.5);
    expect(e.hp).toBeLessThan(e.stats.maxHp);
    expect(h.revived).toBe(false);
  });

  it('승천: 20레벨 뒤 1000 경험치마다 1, 단계마다 체력·공격 +2%', () => {
    expect(ascensionOf('exmachina', 0, progression)).toBe(0);
    expect(ascensionOf('zarkan', 1e9, progression)).toBe(0);
    expect(ASC_EXP_PER).toBe(1000);
    const cap = progression.expToReachLevel[progression.maxCommanderLevel];
    expect(ascensionOf('exmachina', cap + 2500, progression)).toBe(2);
    expect(ascensionRings(4)).toBe(0);
    expect(ascensionRings(10)).toBe(2);
    expect(ascensionTitle('exmachina', 0)).toBe('집행자');
    expect(ascensionTitle('exmachina', 5)).not.toBe('집행자');
    const mods = ascensionModifiers('exmachina', 5);
    expect(mods.find((m) => m.stat === 'maxHp')?.value).toBeCloseTo(0.1);
    const a = battle(20).h.stats.maxHp, b = battle(20, 5).h.stats.maxHp;
    expect(b / a).toBeCloseTo(1.1, 2);
  });
});
