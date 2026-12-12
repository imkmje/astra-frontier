/* 4.22: 공생 셋째 사령관 베스파 · 숙주 장악 · 흡혈 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicOf, takeoverTargets, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanders, unitById } from '../src/data/registry';

function setup() {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'vespa', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };

describe('공생 베스파 (4.22)', () => {
  it('사령관 자료가 있다', () => {
    const c = commanders.find((x) => x.id === 'vespa')!;
    expect(c.origin).toBe('공생');
    expect(c.mechanic?.type).toBe('hostTakeover');
    expect(c.units).toHaveLength(4);
    for (const d of c.units) expect(d.tags).toContain('bio');
  });

  it('숙주 장악: 구역 안 적을 쓰러뜨려(처치로 셈) 같은 체력 비율의 내 꼭두각시로 되살리고, 시간이 지나면 사라진다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'ves_larva', 'player', 'player', { ...at }, { type: 'idle' });
    const p = { x: at.x + 120, y: at.y };
    const a = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', p, { type: 'idle' })!;
    a.hp = a.stats.maxHp * 0.5;
    spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: p.x + 20, y: p.y }, { type: 'idle' });
    const kills = s.kills;
    s.mechanic.charge = 1;
    const m0 = mechanicOf(s)!;
    if (m0.type !== 'hostTakeover') throw new Error('mech');
    const n = Math.min(2, m0.maxUnits);
    expect(useMechanicAt(s, ctx, p).ok).toBe(true);
    expect(s.kills).toBe(kills + n);
    expect(s.mechanic.charge).toBe(0);
    const puppets = s.units.filter((u) => u.infested && u.hp > 0);
    expect(puppets).toHaveLength(n);
    expect(puppets.every((u) => u.side === 'player' && u.controller === 'player' && u.echo)).toBe(true);
    expect(Math.min(...puppets.map((u) => u.hp / u.stats.maxHp))).toBeCloseTo(0.5, 1);
    const m = mechanicOf(s)!;
    if (m.type !== 'hostTakeover') throw new Error('mech');
    run(s, ctx, m.duration + 1);
    expect(s.units.filter((u) => u.infested && u.hp > 0)).toHaveLength(0);
  });

  it('보스·아주 큰 적은 빼앗지 못하고, 큰 것부터 maxUnits 기까지만 빼앗는다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'ves_larva', 'player', 'player', { ...at }, { type: 'idle' });
    const m = mechanicOf(s)!;
    if (m.type !== 'hostTakeover') throw new Error('mech');
    const p = { x: at.x + 120, y: at.y };
    const boss = [...unitById.values()].find((d) => d.tags.includes('boss'))!;
    const huge = [...unitById.values()].find((d) => !d.tags.includes('boss') && !d.tags.includes('structure') && d.stats.maxHp > m.hpCap)!;
    spawnUnit(s, boss.id, 'enemy', 'enemyAI', p, { type: 'idle' });
    spawnUnit(s, huge.id, 'enemy', 'enemyAI', p, { type: 'idle' });
    s.mechanic.charge = 1;
    expect(takeoverTargets(s, p, m)).toHaveLength(0);
    expect(useMechanicAt(s, ctx, p).ok).toBe(false);
    for (let i = 0; i < m.maxUnits + 2; i++) spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: p.x + i * 6, y: p.y }, { type: 'idle' });
    expect(useMechanicAt(s, ctx, p).ok).toBe(true);
    expect(s.units.filter((u) => u.infested)).toHaveLength(m.maxUnits);
    expect(s.units.some((u) => u.defId === boss.id && u.side === 'enemy' && u.hp > 0)).toBe(true);
  });

  it('AI 아군 판단: 맞붙은 적이 둘 이상 모이면 스스로 쓴다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'ves_stinger', 'player', 'player', { ...at }, { type: 'idle' });
    s.mechanic.charge = 1;
    spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 150, y: at.y }, { type: 'idle' });
    spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 170, y: at.y }, { type: 'idle' });
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    const m = mechanicOf(s)!;
    if (m.type !== 'hostTakeover') throw new Error('mech');
    expect(s.units.filter((u) => u.infested).length).toBe(Math.min(2, m.maxUnits));
  });

  it('흡혈: 때린 만큼 체력을 되찾는다', () => {
    const { s, ctx, at } = setup();
    const me = spawnUnit(s, 'ves_stinger', 'player', 'player', { ...at }, { type: 'idle' })!;
    expect(me.stats.lifesteal ?? 0).toBeGreaterThan(0);
    me.hp = me.stats.maxHp * 0.3;
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 150, y: at.y }, { type: 'idle' })!;
    e.hp = e.stats.maxHp = 1e6;
    const before = me.hp;
    for (let i = 0; i < 6 * 30; i++) { e.cooldown = 99; step(s, ctx); }
    expect(me.hp).toBeGreaterThan(before);
  });

  it('안내 문구가 있다', () => {
    const { s } = setup();
    expect(mechanicHint(s)?.title).toContain('숙주 장악');
  });
});
