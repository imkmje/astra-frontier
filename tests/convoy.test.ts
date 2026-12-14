/* 4.14: 호송(수송대) · 전선 돌파 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { missions } from '../src/data/registry';
import { CHAPTERS, chapterOf } from '../src/data/chapters';

function setup(id = 'convoyRun') {
  const mission = missions.find((m) => m.id === id)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'valkyrie07', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.auto.produceSet = []; s.auto.skillSet = [];
  return { s, ctx, mission };
}
const run = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30 && s.outcome === 'running'; i++) step(s, ctx); };

describe('호송·돌파 특수 작전 (4.14)', () => {
  it('특수 작전 묶음에 호송·돌파가 있다', () => {
    expect(CHAPTERS[90]).toBeTruthy();
    const ids = missions.filter((m) => chapterOf(m) === 90).map((m) => m.id);
    expect(ids).toEqual(expect.arrayContaining(['convoyRun', 'frontBreak']));
  });

  it('수송대: 호위가 없으면 기다리고, 길이 비고 호위가 곁에 있으면 나아가고, 적이 가까우면 멈춘다', () => {
    const { s, ctx } = setup();
    s.units = s.units.filter((u) => u.side !== 'enemy' && u.controller !== 'player');
    s.waveSpawned = Object.fromEntries(ctx.mission.waves.map((w) => [w.id, 999]));
    run(s, ctx, 1);
    const c = s.units.find((u) => u.uid === s.convoy!.uid)!;
    expect(c).toBeTruthy();
    const xa = c.pos.x;
    for (let i = 0; i < 60; i++) { s.units = s.units.filter((u) => u.side !== 'enemy' && u.controller !== 'player'); step(s, ctx); }
    expect(s.convoy!.alone).toBe(true);
    expect(Math.abs(c.pos.x - xa)).toBeLessThan(1);
    const guard = spawnUnit(s, 'v07_trooper', 'player', 'player', { ...c.pos }, { type: 'idle' })
      ?? spawnUnit(s, 'cv_hauler', 'player', 'player', { ...c.pos }, { type: 'idle' })!;
    const x0 = c.pos.x;
    for (let i = 0; i < 90; i++) { s.units = s.units.filter((u) => u.side !== 'enemy'); guard.pos = { x: c.pos.x, y: c.pos.y + 30 }; step(s, ctx); }
    expect(c.pos.x).toBeGreaterThan(x0 + 20);
    // 적을 곁에 두면 멈춘다
    const e = spawnUnit(s, 'en_leech', 'enemy', 'enemyAI', { x: c.pos.x + 100, y: c.pos.y }, { type: 'idle' })!;
    e.hp = e.stats.maxHp = 1e6;
    step(s, ctx);
    const x1 = c.pos.x;
    for (let i = 0; i < 30; i++) step(s, ctx);
    expect(s.convoy!.halted).toBe(true);
    expect(Math.abs(c.pos.x - x1)).toBeLessThan(1);
  });

  it('수송대가 끝에 닿으면 호송 목표 달성, 부서지면 패배', () => {
    const a = setup();
    a.s.units = a.s.units.filter((u) => u.side !== 'enemy');
    a.s.waveSpawned = Object.fromEntries(a.ctx.mission.waves.map((w) => [w.id, 999]));
    run(a.s, a.ctx, 1);
    const path = a.ctx.mission.map.paths[0];
    const end = a.ctx.pointDefs.get(path.points[path.points.length - 1])!;
    const c = a.s.units.find((u) => u.uid === a.s.convoy!.uid)!;
    a.s.convoy!.index = path.points.length - 1;
    c.pos = { x: end.pos.x - 5, y: end.pos.y };
    spawnUnit(a.s, 'cv_hauler', 'player', 'player', { x: end.pos.x, y: end.pos.y + 40 }, { type: 'idle' });
    run(a.s, a.ctx, 1);
    expect(a.s.convoy!.arrived).toBe(true);
    expect(a.s.objectiveCompletedAt.escort).toBeDefined();

    const b = setup();
    run(b.s, b.ctx, 1);
    b.s.units.find((u) => u.uid === b.s.convoy!.uid)!.hp = 0;
    run(b.s, b.ctx, 0.2);
    expect(b.s.outcome).toBe('defeat');
    expect(b.s.endReason).toContain('수송대');
  });
});
