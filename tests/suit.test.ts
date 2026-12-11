/** 4.43/4.45: 강화복 사령관 (레녹스) — 과부하 폭주 · 가슴 광선 · 추진 강하는 지형을 넘지 못한다 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { heroLeap, heroUnit } from '../src/engine/hero';
import { overdriveOf, useOverdrive } from '../src/engine/mechanics';
import { castSkill } from '../src/engine/simulation';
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

  it('출력이 차야 폭주할 수 있고, 폭주 중엔 강해지고 탄이 광선으로 바뀌며, 끝나면 과열된다', () => {
    const { s, ctx } = battle();
    const h = heroUnit(s)!;
    const cd0 = h.stats.attackCooldown, sp0 = h.stats.moveSpeed;
    expect(useOverdrive(s)).toEqual({ ok: false, reason: 'charge' });
    s.mechanic.charge = 1;
    expect(useOverdrive(s).ok).toBe(true);
    expect(s.mechanic.charge).toBe(0);
    expect(h.stats.attackCooldown).toBeLessThan(cd0);
    expect(h.buffs.some((b) => b.projectile?.color === '#e6fffb')).toBe(true);
    while (overdriveOf(s).active > 0) step(s, ctx);
    step(s, ctx);
    expect(overdriveOf(s).heat).toBeGreaterThan(0);
    expect(h.stats.moveSpeed).toBeLessThan(sp0);
    expect(h.buffs.some((b) => b.projectile)).toBe(false);
    // 과열 중엔 출력이 차지 않는다
    for (let i = 0; i < 30; i++) step(s, ctx);
    expect(s.mechanic.charge).toBe(0);
  });

  it('폭주 중엔 곁의 적에게 가슴 광선을 저절로 쏜다 (강화복 몸에서 나감)', () => {
    const { s, ctx } = battle();
    const h = heroUnit(s)!;
    spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: h.pos.x + 150, y: h.pos.y });
    s.mechanic.charge = 1;
    useOverdrive(s);
    for (let i = 0; i < 40; i++) step(s, ctx);
    const beam = s.effects.find((e) => e.fromUid === h.uid) ?? null;
    // 이미 끝났을 수도 있으니, 한 번이라도 쏘았는지 다음 광선 시각으로 본다
    expect(beam !== null || (s.mechanic.overdrive!.beamAt > s.time - 1.5)).toBe(true);
  });

  it('가슴 광선 스킬은 누른 곳이 아니라 강화복 자리에서 시작한다', () => {
    const { s, ctx } = battle();
    const h = heroUnit(s)!;
    s.resources.ether = 999;
    const slot = s.skills.findIndex((k) => k.skillId === 'lnx_unibeam');
    expect(slot).toBeGreaterThanOrEqual(0);
    const r = castSkill(s, ctx, slot, { x: h.pos.x + 200, y: h.pos.y + 100 }, 0);
    expect(r.ok).toBe(true);
    const e = s.effects.find((x) => x.sourceSkillId === 'lnx_unibeam')!;
    expect(e.pos).toEqual(h.pos);
    expect(e.fromUid).toBe(h.uid);
    expect(e.dir).toBeCloseTo(Math.atan2(100, 200), 3);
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

  it('AI 는 출력이 차 있고 적이 몰려오면 폭주한다', () => {
    const { s, ctx } = battle();
    const h = heroUnit(s)!;
    s.mechanic.charge = 1;
    for (let i = 0; i < 6; i++) spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: h.pos.x + 80 + i * 5, y: h.pos.y });
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(overdriveOf(s).active).toBeGreaterThan(0);
  });
});
