/* 5.106: 나디르 (위상 · 거꾸로 걷는 이) — 들어 올리기 · 던지기 · 남은 무게 · 교리 셋 · 스킬 셋 · 거꾸로 선 탑 · 궁극기 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { castIdle } from '../src/engine/castReady';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import { BOSS, DROP, FLIGHT, HEAVY, canLoft, gravCharges, heldOf, impactOf, massOf, planGravity, useGravity } from '../src/engine/weight';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, doctrineId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'nadir', deputyId: undefined, allyId: undefined, doctrineId } as never,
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
// 거의 멈춰 세운다 (이동 속도 0 은 시설로 쳐서 잠들지 않는다)
const still = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.98 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'nd_plumb') => still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }]);
  u.hp = u.stats.maxHp;
  return u;
};
const lost = (u: UnitState) => u.stats.maxHp - u.hp;
const charge = (s: BattleState, n = 2) => { s.mechanic.gravCharges = n; };

describe('나디르 (5.106)', () => {
  it('데이터: 위상 기원, 순서 56, 병력 셋, 들어 올리기, 세 번 뒤집히는 하늘', () => {
    const c = commanderById.get('nadir')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['나디르', '거꾸로 걷는 이', '위상', 56]);
    expect(c.units.map((u) => u.id)).toEqual(['nd_plumb', 'nd_slinger', 'nd_spire']);
    expect(c.mechanic?.type).toBe('gravity');
    expect(c.ultimate?.special?.kind).toBe('threeFalls');
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(pairOf('nadir', 'velken')?.kind).toBe('숙적');
  });

  it('15초마다 한 번. 적이 있는 자리를 누르면 뜨고, 뜬 적은 움직이지도 쏘지도 못한다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y);
    const p = { x: at.x + 200, y: at.y };
    expect(useGravity(s, ctx, p)).toEqual({ ok: false, reason: 'charge' });
    run(s, ctx, 15.2); expect(gravCharges(s)).toBe(1);
    expect(useGravity(s, ctx, p)).toEqual({ ok: false, reason: 'noTarget' });
    const a = foe(s, p.x, p.y), b = foe(s, p.x + 40, p.y), far = foe(s, p.x, p.y + 300);
    expect(useGravity(s, ctx, p)).toEqual({ ok: true });
    expect([!!a.lofted, !!b.lofted, !!far.lofted]).toEqual([true, true, false]);
    const x = a.pos.x; run(s, ctx, 1);
    expect(Math.abs(a.pos.x - x)).toBeLessThan(2);
    expect(heldOf(s)?.uids.length).toBe(2);
  });

  it('다시 눌러 던지면 그 자리로 옮겨지고, 무게만큼 다치며, 맞은 쪽도 다친다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y); charge(s);
    const p = { x: at.x + 200, y: at.y - 100 }, to = { x: p.x, y: p.y + 260 };
    const a = foe(s, p.x, p.y), b = foe(s, p.x + 30, p.y), hit = still(s, foe(s, to.x, to.y)), far = still(s, foe(s, p.x + 330, p.y));
    useGravity(s, ctx, p);
    expect(useGravity(s, ctx, { x: p.x, y: p.y + 900 })).toEqual({ ok: false, reason: 'noTarget' });
    expect(useGravity(s, ctx, to)).toEqual({ ok: true });
    run(s, ctx, FLIGHT + 0.1);
    const m = commanderById.get('nadir')!.mechanic as never, want = impactOf(m, massOf(a) + massOf(b));
    expect(Math.hypot(a.pos.x - to.x, a.pos.y - to.y)).toBeLessThan(60);
    for (const u of [a, b, hit]) expect(lost(u)).toBeGreaterThanOrEqual(want * 0.95);
    expect(lost(far)).toBe(0);
    expect(a.lofted).toBeUndefined();
    // 남은 무게: 느려지고 더 아프게 맞는다
    expect(hit.slowFactor).toBeCloseTo(HEAVY.slow, 2);
    const h0 = hit.hp; damageUnit(s, ctx, hit, 100, null, 99);
    expect(h0 - hit.hp).toBeCloseTo(100 * (1 + HEAVY.taken), 0);
  });

  it('던지지 않으면 제자리에 떨어지고 피해는 60%', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y); charge(s);
    const p = { x: at.x + 200, y: at.y - 200 }, a = foe(s, p.x, p.y);
    useGravity(s, ctx, p); run(s, ctx, 4.2);
    expect(heldOf(s)).toBeNull(); expect(a.lofted).toBeUndefined();
    const m = commanderById.get('nadir')!.mechanic as never;
    expect(lost(a)).toBeGreaterThan(impactOf(m, 1) * DROP * 0.9); expect(lost(a)).toBeLessThan(impactOf(m, 1) * 0.95);
  });

  it('보스는 뜨지 않고 느려진다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y); charge(s);
    const b = foe(s, at.x + 200, at.y - 200, 9000, 'en_agwi');
    expect(canLoft(b)).toBe(false);
    expect(useGravity(s, ctx, b.pos).ok).toBe(true);
    expect(b.lofted).toBeUndefined(); expect(b.slowFactor).toBeCloseTo(BOSS.slow, 2);
  });

  it('깊은 우물: 떨어진 자리로 둘레의 적이 끌려온다 (남은 무게는 없다)', () => {
    const { s, ctx, at } = setup(10, 'nd_docWell'); mine(s, at.x, at.y); charge(s);
    const p = { x: at.x + 200, y: at.y - 200 }, a = foe(s, p.x, p.y), near = still(s, foe(s, p.x + 230, p.y));
    useGravity(s, ctx, p); const d0 = near.pos.x - p.x; run(s, ctx, 5.4);
    expect(near.pos.x - p.x).toBeLessThan(d0 - 80);
    expect(a.takenBuffs?.some?.((b: { key?: string }) => b.key === 'ndHeavy') ?? false).toBe(false);
  });

  it('가벼운 발: 띄울 때 곁의 아군이 빨라진다', () => {
    const { s, ctx, at } = setup(10, 'nd_docLight'); const u = spawnUnit(s, 'nd_slinger', 'player', 'player', at, { type: 'idle' })!; charge(s);
    const v = u.stats.moveSpeed, c = u.stats.attackCooldown;
    foe(s, at.x + 200, at.y); useGravity(s, ctx, { x: at.x + 200, y: at.y }); step(s, ctx);
    expect(u.stats.moveSpeed / v).toBeGreaterThan(1.15); expect(u.stats.attackCooldown / c).toBeLessThan(0.9);
  });

  it('물수제비: 던진 쪽으로 한 번 더 튀어 두 번째 무리도 맞는다', () => {
    const go = (doc?: string) => {
      const { s, ctx, at } = setup(15, doc); mine(s, at.x, at.y); charge(s);
      const p = { x: at.x + 150, y: at.y - 200 }; foe(s, p.x, p.y);
      const second = still(s, foe(s, p.x + 370, p.y));
      useGravity(s, ctx, p); useGravity(s, ctx, { x: p.x + 180, y: p.y }); run(s, ctx, 1.4);
      return lost(second);
    };
    expect(go()).toBe(0); expect(go('nd_docSkip')).toBeGreaterThan(30);
  });

  it('스킬: 짓누르기는 뜬 적에게 더 아프고, 한데 모으기는 끌어당기고, 가벼운 몸은 아군을 빠르게 한다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y); s.resources.ether = 999; charge(s);
    const p = { x: at.x + 200, y: at.y - 250 }, a = foe(s, p.x, p.y);
    useGravity(s, ctx, p);
    expect(castSkill(s, ctx, 0, p)).toEqual({ ok: true }); run(s, ctx, 0.4);
    const up = lost(a);
    expect(up).toBeGreaterThan(150);
    const g = still(s, foe(s, p.x + 180, p.y)); const x = g.pos.x;
    expect(castSkill(s, ctx, 1, p).ok).toBe(true); run(s, ctx, 1.4);
    expect(g.pos.x).toBeLessThan(x - 80);
    const v = u.stats.moveSpeed;
    expect(castSkill(s, ctx, 2, { ...u.pos }).ok).toBe(true); step(s, ctx);
    expect(u.stats.moveSpeed).toBeGreaterThan(v);
  });

  it('거꾸로 선 탑: 둘레의 적이 늘 20% 느리다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y - 200, 'nd_spire');
    const a = still(s, foe(s, at.x + 80, at.y - 200)), b = still(s, foe(s, at.x + 260, at.y - 200));
    run(s, ctx, 0.5);
    expect(a.slowUntil > s.time && a.slowFactor).toBeCloseTo(0.8, 2); expect(b.slowUntil > s.time).toBe(false);
  });

  it('궁극기: 세 번 떨어지고 마지막이 가장 아프다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK); mine(s, at.x, at.y); s.ult!.player!.charge = 1;
    const p = { x: at.x + 200, y: at.y - 250 }, a = foe(s, p.x, p.y), hits: number[] = [];
    expect(castUlt(s, ctx, 'player', p).ok).toBe(true);
    let h = a.hp; for (let i = 0; i < 190; i++) { step(s, ctx); if (h - a.hp > 100) hits.push(h - a.hp); h = a.hp; }
    expect(hits.length).toBe(3); expect(hits[2]).toBeGreaterThan(hits[0]); expect(a.lofted).toBeUndefined();
  });

  it('컴퓨터: 뭉친 적을 띄운 뒤 던진다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y); mine(s, at.x, at.y + 30); charge(s, 1);
    for (let i = 0; i < 5; i++) still(s, foe(s, at.x + 220 + i * 12, at.y - 60));
    expect(planGravity(s, ctx, 'player')).toBe(true); expect(heldOf(s)).not.toBeNull();
    run(s, ctx, 0.6); expect(planGravity(s, ctx, 'player')).toBe(true); expect(s.gravThrows?.length).toBe(1);
  });

  it('안내와 유휴 이유', () => {
    const { s, ctx } = setup(); void ctx; void castIdle;
    expect(mechanicHint(s)?.key).toBe('grav-charge');
    charge(s, 1); expect(mechanicHint(s)?.key).toBe('grav-ready');
  });
});
