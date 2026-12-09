/* 3.33: 오르 · 되감기 지대, 정지·감속 탄, 분열 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicTargetValid, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { damageUnit } from '../src/engine/combat';
import { missions, commanders } from '../src/data/registry';

function setup() {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'orr', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: Parameters<typeof step>[0], ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };

describe('오르 (3.33)', () => {
  it('사령관 자료가 등록되어 있다', () => {
    const c = commanders.find((x) => x.id === 'orr')!;
    expect(c.origin).toBe('위상');
    expect(c.mechanic?.type).toBe('rewind');
    expect(c.units).toHaveLength(4);
  });

  it('되감기: 다친 병력은 5초 전 체력·자리로, 쓰러진 병력은 되살아난다', () => {
    const { s, ctx, at } = setup();
    const a = spawnUnit(s, 'orr_anchor', 'player', 'player', { ...at })!;
    const b = spawnUnit(s, 'orr_snare', 'player', 'player', { x: at.x + 40, y: at.y })!;
    run(s, ctx, 6);
    const hpA = a.hp;
    a.hp = 50; a.pos = { x: at.x + 90, y: at.y + 30 };
    b.hp = 0; s.units = s.units.filter((u) => u.uid !== b.uid);
    run(s, ctx, 1);
    expect(mechanicTargetValid(s, ctx, at)).toBe(false); // 충전 전
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(a.hp).toBeGreaterThan(hpA * 0.9);
    expect(Math.hypot(a.pos.x - at.x, a.pos.y - at.y)).toBeLessThan(10);
    expect(s.units.filter((u) => u.defId === 'orr_snare' && u.hp > 0)).toHaveLength(1);
    expect(s.mechanic.hist).toEqual([]);
  });

  it('되감을 것이 없으면 쓸 수 없다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'orr_shard', 'player', 'player', { ...at });
    run(s, ctx, 6);
    s.mechanic.charge = 1;
    expect(mechanicTargetValid(s, ctx, at)).toBe(false);
  });

  it('포획기의 탄은 적을 멈춰 세우고, 차원 닻은 둘레 적을 느리게 한다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'orr_snare', 'player', 'player', { ...at });
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 200, y: at.y }, { type: 'idle' })!;
    e.hp = e.stats.maxHp = 5000;
    let stunned = false;
    for (let i = 0; i < 30 * 3; i++) { step(s, ctx); if (s.time < e.slowUntil && e.slowFactor === 0) stunned = true; }
    expect(stunned).toBe(true);
    const { s: s2, ctx: c2, at: at2 } = setup();
    spawnUnit(s2, 'orr_anchor', 'player', 'player', { ...at2 });
    const e2 = spawnUnit(s2, 'en_infantry', 'enemy', 'enemyAI', { x: at2.x + 150, y: at2.y }, { type: 'idle' })!;
    e2.hp = e2.stats.maxHp = 5000;
    let slowed = false;
    for (let i = 0; i < 30 * 4; i++) { step(s2, c2); if (s2.time < e2.slowUntil && e2.slowFactor > 0 && e2.slowFactor < 1) slowed = true; }
    expect(slowed).toBe(true);
  });

  it('분열 결정은 깨지면 파편 2개로 갈라진다', () => {
    const { s, ctx, at } = setup();
    const u = spawnUnit(s, 'orr_shard', 'player', 'player', { ...at })!;
    damageUnit(s, ctx, u, 99999, null, 99); // 위상 회피로 첫 공격은 흘릴 수 있다
    damageUnit(s, ctx, u, 99999, null, 99);
    expect(s.units.filter((x) => x.defId === 'orr_shardling' && x.hp > 0)).toHaveLength(2);
  });

  it('AI 규칙: 크게 다치거나 쓰러진 병력이 많은 싸움에서 되감는다', () => {
    const { s, ctx, at } = setup();
    const us = [0, 1, 2, 3, 4].map((k) => spawnUnit(s, 'orr_anchor', 'player', 'player', { x: at.x, y: at.y + k * 25 })!);
    run(s, ctx, 6);
    spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 120, y: at.y }, { type: 'idle' });
    for (const u of us) u.hp = u.stats.maxHp * 0.3;
    s.mechanic.charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
  });
});
