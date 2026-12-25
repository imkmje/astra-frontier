/* 5.107: 하겐 (강철 · 이름을 외우는 교관) — 훈장 수여 · 계급 · 이름 · 교리 셋 · 스킬 셋 · 교관 장갑차 · 궁극기 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import { FIELD, NAMES, STAND, medalCount, planMedal, rankOf, rankSum, useMedal } from '../src/engine/medal';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, doctrineId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'hagen', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#8fb4ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const still = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.98 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'hg_recruit') => still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number, hp = 5000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }]);
  u.hp = u.stats.maxHp;
  return u;
};
const lost = (u: UnitState) => u.stats.maxHp - u.hp;
const charge = (s: BattleState, n = 3) => { s.mechanic.medals = n; };
const KILL = 1e5;

describe('하겐 (5.107)', () => {
  it('데이터: 강철 기원, 순서 57, 병력 셋, 훈장 수여, 전원 차렷', () => {
    const c = commanderById.get('hagen')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['하겐', '이름을 외우는 교관', '강철', 57]);
    expect(c.units.map((u) => u.id)).toEqual(['hg_recruit', 'hg_drill', 'hg_carrier']);
    expect(c.mechanic?.type).toBe('medals');
    expect(c.ultimate?.special?.kind).toBe('rollCall');
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(pairOf('hagen', 'logan')?.kind).toBe('전우');
    expect(new Set(NAMES).size).toBe(NAMES.length);
  });

  it('10초마다 훈장 하나, 셋까지. 병사를 누르면 이름이 붙고 체력을 되찾으며 강해진다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y);
    expect(useMedal(s, at)).toEqual({ ok: false, reason: 'charge' });
    run(s, ctx, 10.2); expect(medalCount(s)).toBe(1);
    run(s, ctx, 30); expect(medalCount(s)).toBe(3);
    expect(useMedal(s, { x: at.x + 200, y: at.y })).toEqual({ ok: false, reason: 'noTarget' });
    const hp0 = u.stats.maxHp; u.hp = hp0 * 0.3;
    expect(useMedal(s, { x: at.x + 30, y: at.y })).toEqual({ ok: true });
    expect([rankOf(u), u.rank!.name, medalCount(s)]).toEqual([1, NAMES[0], 2]);
    expect(u.stats.maxHp / hp0).toBeGreaterThan(1.1);
    expect(u.hp / u.stats.maxHp).toBeCloseTo(0.7, 1);
  });

  it('상사가 끝이고, 상사 둘레의 전우는 빨라진다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y), near = mine(s, at.x + 100, at.y), far = mine(s, at.x, at.y + 260);
    for (let i = 0; i < 3; i++) { charge(s); useMedal(s, at); }
    expect(rankOf(u)).toBe(3);
    const cd = near.stats.attackCooldown; run(s, ctx, 0.7);
    expect(near.stats.attackCooldown).toBeLessThan(cd * 0.95);
    expect(far.buffs.some((b) => b.key === 'hgSergeant')).toBe(false);
    charge(s); useMedal(s, at); expect([rankOf(u), rankOf(near)]).toEqual([3, 0]); // near 는 70 밖
    expect(medalCount(s)).toBe(3);
  });

  it('패시브: 진급한 병사가 쓰러지면 둘레가 분발하고 훈장이 찬다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y), a = mine(s, at.x + 120, at.y), far = mine(s, at.x, at.y + 300);
    charge(s, 1); useMedal(s, at); s.mechanic.charge = 0;
    damageUnit(s, ctx, u, KILL, null, 1e3);
    expect(u.hp).toBeLessThanOrEqual(0);
    expect([a, far].map((q) => q.buffs.some((b) => b.key === 'hgName'))).toEqual([true, false]);
    expect(s.mechanic.charge).toBeCloseTo(0.35, 2);
  });

  it('전우조 교리: 가까운 전우도 하사까지 함께 오른다', () => {
    const { s, at } = setup(10, 'hg_docPair'); const u = mine(s, at.x, at.y), a = mine(s, at.x + 120, at.y);
    for (let i = 0; i < 3; i++) { charge(s); useMedal(s, at); }
    expect([rankOf(u), rankOf(a)]).toEqual([3, 2]);
  });

  it('야전 진급 교리: 여섯을 쓰러뜨리면 저절로 오르고, 하사에서 멈춘다', () => {
    const { s, ctx, at } = setup(10, 'hg_docField'); const u = mine(s, at.x, at.y);
    const kills = (n: number) => { for (let i = 0; i < n; i++) damageUnit(s, ctx, foe(s, at.x + 100, at.y, 100), KILL, u.uid, 1e3); };
    kills(FIELD.kills - 1); expect(rankOf(u)).toBe(0);
    kills(1); expect(rankOf(u)).toBe(1);
    kills(FIELD.kills * 3); expect(rankOf(u)).toBe(2);
  });

  it('마지막 점호 교리: 진급한 병사는 한 번 버티고, 다음에는 쓰러진다', () => {
    const { s, ctx, at } = setup(15, 'hg_docRoll'); const u = mine(s, at.x, at.y), plain = mine(s, at.x + 200, at.y);
    charge(s); useMedal(s, at);
    damageUnit(s, ctx, u, KILL, null, 1e3); damageUnit(s, ctx, plain, KILL, null, 1e3);
    expect(u.hp / u.stats.maxHp).toBeCloseTo(STAND.hp, 2); expect(plain.hp).toBeLessThanOrEqual(0);
    run(s, ctx, STAND.sec + 0.2);
    damageUnit(s, ctx, u, KILL, null, 1e3); expect(u.hp).toBeLessThanOrEqual(0);
  });

  it('구령 · 집중 사격 · 응급 처치', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y), v = mine(s, at.x + 110, at.y);
    s.ether = 500;
    const cd = u.stats.attackCooldown;
    expect(castSkill(s, ctx, 0, at).ok).toBe(true); run(s, ctx, 0.1);
    expect(u.stats.attackCooldown).toBeLessThan(cd * 0.9);
    charge(s, 1); useMedal(s, at); u.hp = u.stats.maxHp * 0.2; v.hp = v.stats.maxHp * 0.2;
    expect(castSkill(s, ctx, 2, at).ok).toBe(true); run(s, ctx, 0.1);
    expect(u.hp / u.stats.maxHp - v.hp / v.stats.maxHp).toBeCloseTo(0.16, 1);
    const p = { x: at.x + 220, y: at.y }, f = foe(s, p.x, p.y);
    expect(rankSum(s)).toBe(1);
    expect(castSkill(s, ctx, 1, p).ok).toBe(true); run(s, ctx, 0.2);
    expect(lost(f)).toBeGreaterThan(80); expect(lost(f)).toBeLessThan(130);
  });

  it('교관 장갑차 곁의 아군은 공격이 빨라진다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y, 'hg_carrier'); const a = mine(s, at.x + 100, at.y), far = mine(s, at.x, at.y + 300);
    run(s, ctx, 0.7);
    expect([a, far].map((q) => q.buffs.some((b) => b.key === 'hgDrill'))).toEqual([true, false]);
  });

  it('전원 차렷: 모두 한 계급 오르고, 한 번 버틴다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK); const u = mine(s, at.x, at.y), a = mine(s, at.x + 200, at.y + 100);
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
    expect([rankOf(u), rankOf(a)]).toEqual([1, 1]);
    damageUnit(s, ctx, u, KILL, null, 1e3); expect(u.hp).toBeGreaterThan(0);
    run(s, ctx, 14.5); expect(s.ultRuns?.some((r) => r.kind === 'rollCall') ?? false).toBe(false);
    damageUnit(s, ctx, a, KILL, null, 1e3); expect(a.hp).toBeLessThanOrEqual(0);
  });

  it('컴퓨터는 다친 병사를 진급시키고, 안내가 훈장 수에 따라 바뀐다', () => {
    const { s, at } = setup(); const u = mine(s, at.x, at.y); mine(s, at.x + 60, at.y);
    expect(mechanicHint(s)?.key).toBe('medal-charge');
    charge(s, 1); expect(mechanicHint(s)?.key).toBe('medal-ready');
    expect(planMedal(s, 'player')).toBe(false);
    u.hp = u.stats.maxHp * 0.4; expect(planMedal(s, 'player')).toBe(true); expect(rankOf(u)).toBe(1);
  });
});
