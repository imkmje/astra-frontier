/** 4.43: 강화복 사령관 (레녹스) — 모드 전환 · 방벽 둘레 · 추진 강하는 지형을 넘지 못한다 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { heroLeap, heroUnit } from '../src/engine/hero';
import { cycleSuitMode, suitModeOf } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { blockedAt, navOf } from '../src/engine/nav';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import type { MissionDef } from '../src/engine/types';

function battle(mission: MissionDef = missions[0]) {
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'lennox', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5,
  });
  step(s, ctx);
  return { s, ctx };
}

describe('강화복 사령관 (4.43)', () => {
  it('첫 틱에 강화복이 나오고, 지형을 피하는 땅 길찾기를 쓴다 (air 태그 없음)', () => {
    const { s } = battle();
    const h = heroUnit(s)!;
    expect(h.defId).toBe('lnx_suit');
    expect(h.tags ?? []).not.toContain('air');
  });

  it('누를 때마다 추진 → 포격 → 방벽, 바꾼 뒤 잠시는 못 바꾼다', () => {
    const { s, ctx } = battle();
    const h = heroUnit(s)!;
    const speed0 = h.stats.moveSpeed, range0 = h.stats.attackRange;
    expect(suitModeOf(s).index).toBe(0);
    expect(cycleSuitMode(s).ok).toBe(true);
    expect(suitModeOf(s).index).toBe(1);
    expect(h.stats.attackRange).toBeGreaterThan(range0);
    expect(h.stats.moveSpeed).toBeLessThan(speed0);
    expect(cycleSuitMode(s)).toEqual({ ok: false, reason: 'charge' });
    while (suitModeOf(s).readyIn > 0) step(s, ctx);
    expect(cycleSuitMode(s).ok).toBe(true);
    expect(suitModeOf(s).index).toBe(2);
  });

  it('방벽 모드는 둘레 아군에게만 받는 피해 감소를 준다', () => {
    const { s, ctx } = battle();
    const h = heroUnit(s)!;
    cycleSuitMode(s, 'player', 2);
    const near = spawnUnit(s, 'lnx_exo', 'player', 'player', { x: h.pos.x + 60, y: h.pos.y })!;
    const far = spawnUnit(s, 'lnx_exo', 'player', 'player', { x: h.pos.x + 900, y: h.pos.y })!;
    for (let i = 0; i < 20; i++) step(s, ctx);
    expect(near.buffs.some((b) => b.key === 'suitAura')).toBe(true);
    expect(far.buffs.some((b) => b.key === 'suitAura')).toBe(false);
  });

  it('추진 강하는 날아가지만 바위·절벽 앞에서 멈춘다', () => {
    // 막힌 칸이 있는 지도에서, 막힌 칸 왼쪽 빈 곳 → 오른쪽 빈 곳으로 뛰게 한다
    let found: { m: MissionDef; a: { x: number; y: number }; b: { x: number; y: number }; wall: number } | null = null;
    for (const m of missions) {
      const nav = navOf(m);
      if (!nav) continue;
      for (let y = 200; y < 1200 && !found; y += 40) for (let x = 300; x < 1800 && !found; x += 20) {
        const p = { x, y };
        if (!blockedAt(nav, p)) continue;
        const a = { x: x - 160, y }, b = { x: x + 200, y };
        if (!blockedAt(nav, a) && !blockedAt(nav, b)) found = { m, a, b, wall: x };
      }
      if (found) break;
    }
    expect(found).toBeTruthy();
    const { s, ctx } = battle(found!.m);
    const h = heroUnit(s)!;
    h.pos = { ...found!.a };
    expect(heroLeap(s, ctx, found!.b)).toBe(true);
    expect(h.pos.x).toBeLessThan(found!.wall);
    expect(h.leapFrom).toEqual(found!.a);
  });

  it('AI 는 적이 몰려오면 방벽으로 바꾼다', () => {
    const { s, ctx } = battle();
    const h = heroUnit(s)!;
    for (let i = 0; i < 6; i++) spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: h.pos.x + 80 + i * 5, y: h.pos.y });
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(suitModeOf(s).index).toBe(2);
  });
});
