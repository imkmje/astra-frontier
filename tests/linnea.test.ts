/* 4.23: 서리족 셋째 사령관 린네아 · 얼음 성소 · 서리 숨결 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { activeSanctum, mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanders } from '../src/data/registry';
import { kitFor } from '../src/render3d/originKits';

function setup() {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'linnea', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };

describe('서리족 린네아 (4.23)', () => {
  it('사령관 자료와 서리족 외형이 있다', () => {
    const c = commanders.find((x) => x.id === 'linnea')!;
    expect(c.origin).toBe('서리');
    expect(c.mechanic?.type).toBe('frostSanctum');
    expect(c.units).toHaveLength(4);
    expect(kitFor('linnea')?.id).toBe('frost');
  });

  it('서리 숨결: 아군 병력이 스스로 회복하고, 서리족 냉기가 붙는다', () => {
    const { s, ctx, at } = setup();
    const me = spawnUnit(s, 'lin_warden', 'player', 'player', { ...at }, { type: 'idle' })!;
    expect(me.stats.regen ?? 0).toBeGreaterThan(0);
    expect(me.stats.chill ?? 0).toBeGreaterThan(0);
    me.hp = me.stats.maxHp * 0.5;
    run(s, ctx, 5);
    expect(me.hp).toBeGreaterThan(me.stats.maxHp * 0.5);
  });

  it('얼음 성소: 안의 내 병력은 덜 다치고 빨리 회복하며, 닫힐 때 안의 적은 얼어붙고 다시 충전된다', () => {
    const { s, ctx, at } = setup();
    const me = spawnUnit(s, 'lin_warden', 'player', 'player', { ...at }, { type: 'idle' })!;
    const taken0 = me.stats.damageTaken ?? 1;
    const regen0 = me.stats.regen ?? 0;
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 60, y: at.y }, { type: 'idle' })!;
    e.hp = e.stats.maxHp = 1e6;
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, 1);
    expect(activeSanctum(s)).not.toBeNull();
    expect(me.stats.damageTaken ?? 1).toBeLessThan(taken0 * 0.8);
    expect(me.stats.regen ?? 0).toBeGreaterThan(regen0 + 0.02);
    expect(e.chilledUntil ?? 0).toBeGreaterThan(s.time);
    const m = mechanicOf(s)!;
    if (m.type !== 'frostSanctum') throw new Error('mech');
    for (let i = 0; i < m.duration * 30; i++) { me.cooldown = 99; e.hp = e.stats.maxHp; e.pos = { x: at.x + 60, y: at.y }; step(s, ctx); }
    expect(activeSanctum(s)).toBeNull();
    expect(me.stats.damageTaken ?? 1).toBeCloseTo(taken0, 5);
    expect(e.slowFactor).toBe(0);
    expect(e.slowUntil).toBeGreaterThan(s.time + 0.5);
    run(s, ctx, m.recharge + 1);
    expect(s.mechanic.charge).toBe(1);
  });

  it('AI 판단: 다친 병력이 셋 이상 맞붙어 있으면 스스로 성소를 세운다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 3; i++) { const u = spawnUnit(s, 'lin_warden', 'player', 'player', { x: at.x, y: at.y + i * 20 }, { type: 'idle' })!; u.hp = u.stats.maxHp * 0.5; }
    spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 150, y: at.y }, { type: 'idle' });
    s.mechanic.charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(activeSanctum(s)).not.toBeNull();
  });

  it('안내 문구가 있다', () => {
    const { s } = setup();
    expect(mechanicHint(s)?.title).toContain('얼음 성소');
  });
});
