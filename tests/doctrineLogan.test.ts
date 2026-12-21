/* 로건 교리 — 방패 방벽 · 성채 진격 · 전진 거점. 교리가 없으면 철벽 진형 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { CITADEL_ID, FWD_MIN, MARCH_CHARGE, MARCH_KEY, MARCH_LINGER, WALLERS, WALL_STILL, lgDoctrine, wallUp } from '../src/engine/loganDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'logan', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.auto.produceSet = []; s.auto.skillSet = [];
  step(s, ctx);
  s.units = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  return { s, ctx, base: base.pos };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const mine = (s: BattleState, id: string, x: number, y: number) => spawnUnit(s, id, 'player', 'player', { x, y })!;
const barrierOf = (s: BattleState, u: UnitState) => s.effects.find((e) => !e.done && e.effect.kind === 'barrier' && Math.hypot(e.pos.x - u.pos.x, e.pos.y - u.pos.y) < 1);
/** 제자리를 오가게 한다 (움직이는 중) */
const shuttle = (s: BattleState, ctx: Ctx, u: UnitState, sec: number) => {
  const a = { ...u.pos }, b = { x: u.pos.x + 60, y: u.pos.y };
  for (let i = 0; i < sec * 30; i++) {
    if (i % 60 === 0) u.order = { type: 'move', pos: (i / 60) % 2 ? a : b };
    step(s, ctx);
  }
};

describe('로건 교리', () => {
  it('교리 없음: 멈춰 서도 방벽은 없고 철벽 진형(제자리 피해 감소)이 그대로', () => {
    const { s, ctx, base } = setup();
    expect(lgDoctrine(s)).toBeNull();
    const g = mine(s, 'lgn_bulwarkGuard', base.x + 300, base.y);
    run(s, ctx, WALL_STILL + 1);
    expect(wallUp(s, g)).toBe(false);
    expect(g.holding).toBe(true);
    expect(s.modifiers.player.some((m) => m.whenHolding && m.stat === 'damageTaken')).toBe(true);
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('lg_docVanguard', 10);
    expect(lgDoctrine(s)).toBeNull();
  });

  it('방패 방벽: 멈춰 선 수호병·성채가 방벽을 펴고, 편 동안 쏘지 못하며, 움직이면 걷힌다', () => {
    const { s, ctx, base } = setup('lg_docUnbroken');
    expect(lgDoctrine(s)).toBe('wall');
    expect(s.modifiers.player.some((m) => m.whenHolding)).toBe(false); // 철벽 진형 꺼짐
    const g = mine(s, 'lgn_bulwarkGuard', base.x + 300, base.y);
    const c = mine(s, CITADEL_ID, base.x + 300, base.y + 300);
    run(s, ctx, WALL_STILL - 0.5);
    expect(wallUp(s, g)).toBe(false);
    run(s, ctx, 1);
    expect(wallUp(s, g)).toBe(true);
    expect(wallUp(s, c)).toBe(true);
    const bg = barrierOf(s, g)!, bc = barrierOf(s, c)!;
    expect(bg.effect.kind === 'barrier' && bg.effect.radius).toBe(WALLERS.lgn_bulwarkGuard.r);
    expect(bc.effect.kind === 'barrier' && bc.effect.radius).toBe(WALLERS[CITADEL_ID].r);
    expect(g.cooldown).toBeGreaterThan(0);
    // 움직이면 걷힌다
    g.order = { type: 'move', pos: { x: g.pos.x + 200, y: g.pos.y } };
    run(s, ctx, 0.5);
    expect(wallUp(s, g)).toBe(false);
    expect(bg.done).toBe(true);
    // 깨지면 한동안 다시 못 편다
    bc.hp = 0;
    run(s, ctx, 0.2);
    expect(wallUp(s, c)).toBe(false);
    run(s, ctx, WALL_STILL + 2);
    expect(wallUp(s, c)).toBe(false);
    run(s, ctx, WALLERS[CITADEL_ID].rest);
    expect(wallUp(s, c)).toBe(true);
  });

  it('성채 진격: 움직이는 성채 곁 아군이 강해지고, 주포는 진격 중에만 (더 빨리) 찬다', () => {
    const { s, ctx, base } = setup('lg_docCounter');
    expect(lgDoctrine(s)).toBe('march');
    const c = mine(s, CITADEL_ID, base.x + 300, base.y);
    const g = mine(s, 'lgn_bulwarkGuard', base.x + 300, base.y + 120);
    const far = mine(s, 'lgn_bulwarkGuard', base.x + 300, base.y + 600);
    // 멈춰 있으면 충전·오라 없음
    s.mechanic.charge = 0;
    run(s, ctx, 1);
    expect(s.mechanic.charge).toBe(0);
    expect(g.buffs.some((b) => b.key === MARCH_KEY)).toBe(false);
    shuttle(s, ctx, c, 4);
    expect(g.buffs.some((b) => b.key === MARCH_KEY)).toBe(true);
    expect(far.buffs.some((b) => b.key === MARCH_KEY)).toBe(false);
    expect(s.mechanic.charge).toBeCloseTo((4 * MARCH_CHARGE) / 45, 1);
    // 멈추고 MARCH_LINGER 초 지나면 꺼진다
    c.order = { type: 'idle' };
    run(s, ctx, MARCH_LINGER + 1);
    const ch = s.mechanic.charge;
    run(s, ctx, 1);
    expect(s.mechanic.charge).toBe(ch);
    expect(g.buffs.some((b) => b.key === MARCH_KEY)).toBe(false);
  });

  it('전진 거점: 멀리 나간 성채 곁으로 새 병력이 내려서고, 기지가 위험하면 기지에서 나온다', () => {
    const { s, ctx, base } = setup('lg_docVanguard');
    expect(lgDoctrine(s)).toBe('forward');
    const c = mine(s, CITADEL_ID, base.x + FWD_MIN + 300, base.y);
    s.productionQueue.push({ unitId: 'lgn_bulwarkGuard', timeLeft: 0.01 });
    run(s, ctx, 0.2);
    const a = s.units.find((u) => u.defId === 'lgn_bulwarkGuard')!;
    expect(Math.hypot(a.pos.x - c.pos.x, a.pos.y - c.pos.y)).toBeLessThan(c.radius + 70);
    // 기지 곁에 적이 있으면 기지에서
    spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: base.x + 150, y: base.y + 150 });
    s.productionQueue.push({ unitId: 'lgn_bulwarkGuard', timeLeft: 0.01 });
    run(s, ctx, 0.2);
    const b = s.units.filter((u) => u.defId === 'lgn_bulwarkGuard')[1];
    expect(Math.hypot(b.pos.x - base.x, b.pos.y - base.y)).toBeLessThan(250);
  });

  it('전진 거점: 성채가 기지 곁이면 평소처럼 기지에서 나온다', () => {
    const { s, ctx, base } = setup('lg_docVanguard');
    mine(s, CITADEL_ID, base.x + 120, base.y);
    s.productionQueue.push({ unitId: 'lgn_bulwarkGuard', timeLeft: 0.01 });
    run(s, ctx, 0.2);
    const a = s.units.find((u) => u.defId === 'lgn_bulwarkGuard')!;
    expect(Math.hypot(a.pos.x - base.x, a.pos.y - base.y)).toBeLessThan(250);
  });
});
