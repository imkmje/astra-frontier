/* 5.7: 브란 「고철 집게」 · 세라프 「공중 급유선」 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { airCenter, grabbable, liveTanker, useScrapGrab, useTanker } from '../src/engine/airSalvage';
import { planMechanic } from '../src/engine/mechanicAI';
import { missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

function setup(cid: string) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: cid, deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = []; s.auto.mechanic = false;
  for (const p of ctx.mission.map.points) if (p.turret && s.points[p.id]) s.points[p.id].cooldown = 1e9;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 300, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };

describe('고철 집게 (5.7, 브란)', () => {
  const giant = (s: BattleState, at: { x: number; y: number }) => spawnUnit(s, 'brn_colossus', 'player', 'player', { ...at }, { type: 'idle' })!;

  it('브란의 고유 장치다', () => {
    expect(mechanicOf(setup('bran').s)?.type).toBe('scrapGrab');
  });

  it('거신 곁에서 쓰러진 적만 고철 더미가 된다 (장갑은 무게 2)', () => {
    const { s, ctx, at } = setup('bran');
    giant(s, at);
    const near = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 150, y: at.y })!;
    const far = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 1400, y: at.y })!;
    damageUnit(s, ctx, near, 1e6); damageUnit(s, ctx, far, 1e6);
    step(s, ctx);
    expect(s.mechanic.scrap?.length).toBe(1);
    expect(s.mechanic.scrap![0].n).toBeGreaterThanOrEqual(1);
  });

  it('누르면 둘레 더미를 끌어와 보호막과 공격력을 얻고, 충전이 0 이 된다. 최대 40% 까지', () => {
    const { s, ctx, at } = setup('bran');
    const g = giant(s, at);
    step(s, ctx);
    const m = mechanicOf(s)!;
    if (m.type !== 'scrapGrab') throw new Error('m');
    const dmg0 = g.stats.attackDamage;
    s.mechanic.scrap = [{ pos: { x: at.x + 100, y: at.y }, n: 3, at: s.time }, { pos: { x: at.x + 2000, y: at.y }, n: 3, at: s.time }];
    s.mechanic.charge = 1;
    expect(grabbable(s, m).weight).toBe(3);
    expect(useMechanicAt(s, ctx, g.pos).ok).toBe(true);
    expect(s.mechanic.charge).toBe(0);
    expect(s.mechanic.scrap.length).toBe(1); // 먼 더미는 남는다
    expect(g.shield).toBeCloseTo(g.stats.maxHp * 0.12, 0);
    expect(g.stats.attackDamage).toBeCloseTo(dmg0 * 1.09, 1);
    // 다시 충전해 아주 많이 끌어와도 상한
    s.mechanic.charge = 1;
    s.mechanic.scrap = Array.from({ length: 10 }, (_, i) => ({ pos: { x: at.x + i * 5, y: at.y }, n: 3, at: s.time }));
    expect(useScrapGrab(s).ok).toBe(true);
    expect(g.shield).toBeLessThanOrEqual(g.stats.maxHp * 0.4 + 1);
    expect(g.stats.attackDamage).toBeLessThanOrEqual(dmg0 * 1.3 + 0.01);
    // 보호막은 20초 뒤 사라진다
    run(s, ctx, 21);
    expect(g.shield).toBeLessThan(1);
  });

  it('고철이 없거나 충전이 덜 되면 실패, 더미는 30초 뒤 녹슨다', () => {
    const { s, ctx, at } = setup('bran');
    giant(s, at);
    s.mechanic.charge = 1;
    expect(useScrapGrab(s)).toEqual({ ok: false, reason: 'noTarget' });
    s.mechanic.scrap = [{ pos: { x: at.x + 50, y: at.y }, n: 1, at: s.time }];
    s.mechanic.charge = 0.5;
    expect(useScrapGrab(s)).toEqual({ ok: false, reason: 'charge' });
    run(s, ctx, 31);
    expect(s.mechanic.scrap.length).toBe(0);
  });

  it('AI 는 무게 3 이상 모이면 쓴다', () => {
    const { s, ctx, at } = setup('bran');
    giant(s, at);
    step(s, ctx);
    s.mechanic.charge = 1;
    s.mechanic.scrap = [{ pos: { x: at.x + 50, y: at.y }, n: 1, at: s.time }];
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    s.mechanic.scrap.push({ pos: { x: at.x + 60, y: at.y }, n: 2, at: s.time });
    expect(planMechanic(s, ctx, 'player')).toBe(true);
  });
});

describe('공중 급유선 (5.7, 세라프)', () => {
  it('세라프의 고유 장치다', () => {
    expect(mechanicOf(setup('seraph').s)?.type).toBe('tanker');
  });

  it('비행 병력이 없으면 띄울 수 없다', () => {
    const { s } = setup('seraph');
    s.mechanic.charge = 1;
    expect(useTanker(s)).toEqual({ ok: false, reason: 'noTarget' });
  });

  it('편대 한가운데에 떠서 따라다니고, 곁의 비행 병력을 고치고 빨리 쏘게 한다. 20초 뒤 돌아간다', () => {
    const { s, ctx, at } = setup('seraph');
    const a = spawnUnit(s, 'srp_gunship', 'player', 'player', { ...at }, { type: 'idle' })!;
    const b = spawnUnit(s, 'srp_gunship', 'player', 'player', { x: at.x + 60, y: at.y }, { type: 'idle' })!;
    step(s, ctx);
    const cd0 = a.stats.attackCooldown;
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    const t = liveTanker(s)!;
    expect(t).toBeDefined();
    expect(s.mechanic.charge).toBe(0);
    a.hp = a.stats.maxHp * 0.5;
    run(s, ctx, 1);
    expect(a.hp).toBeGreaterThan(a.stats.maxHp * 0.5 + a.stats.maxHp * 0.015);
    expect(a.stats.attackCooldown).toBeLessThan(cd0 * 0.9);
    // 편대가 움직이면 따라간다
    a.pos = { x: at.x + 500, y: at.y }; b.pos = { x: at.x + 560, y: at.y };
    a.order = { type: 'idle' }; b.order = { type: 'idle' };
    run(s, ctx, 6);
    const c = airCenter(s, mechanicOf(s) as never)!;
    expect(Math.hypot(t.pos.x - c.x, t.pos.y - c.y)).toBeLessThan(120);
    // 떠 있는 동안은 충전되지 않고 다시 띄울 수 없다
    expect(s.mechanic.charge).toBe(0);
    expect(useTanker(s).ok).toBe(false);
    run(s, ctx, 14);
    expect(liveTanker(s)).toBeUndefined();
    run(s, ctx, 1);
    expect(a.stats.attackCooldown).toBeCloseTo(cd0, 5);
    expect(s.mechanic.charge).toBeGreaterThan(0);
  });

  it('급유선이 격추되면 효과가 끝나고 다시 충전된다', () => {
    const { s, ctx, at } = setup('seraph');
    spawnUnit(s, 'srp_wasp', 'player', 'player', { ...at }, { type: 'idle' });
    s.mechanic.charge = 1;
    expect(useTanker(s).ok).toBe(true);
    const t = liveTanker(s)!;
    damageUnit(s, ctx, t, 1e6);
    run(s, ctx, 1);
    expect(liveTanker(s)).toBeUndefined();
    expect(s.mechanic.charge).toBeGreaterThan(0);
  });
});
