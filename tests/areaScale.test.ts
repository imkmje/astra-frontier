/* 3.45: 레벨·숙련에 따른 범위 성장 */
import { describe, it, expect } from 'vitest';
import { createBattle, castSkill } from '../src/engine/simulation';
import { mechanicOf } from '../src/engine/mechanics';
import { areaMul, scaleEffect } from '../src/engine/areaScale';
import { missions, commanders, skillById } from '../src/data/registry';

const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
const battle = (level: number, mastery?: { troops: number; command: number; signature: number }) => createBattle({
  mission, loadout: { mainCommanderId: 'helia', deputyId: undefined } as never,
  theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, mastery: mastery ? { main: mastery } : undefined,
});

describe('범위 성장 (3.45)', () => {
  it('레벨마다 2.5%, 숙련 1점마다 1%', () => {
    expect(areaMul(1)).toBe(1);
    expect(areaMul(10)).toBeCloseTo(1.225);
    expect(areaMul(10, { troops: 10, command: 10, signature: 10 })).toBeCloseTo(1.525);
    expect(areaMul(20)).toBeCloseTo(1.325); // 4.25: 11~20레벨은 1%씩
    expect(areaMul(99)).toBeCloseTo(1.325); // 레벨은 20까지만
  });
  it('반경만 키우고 피해는 그대로', () => {
    const e = scaleEffect({ kind: 'damageArea', radius: 100, damage: 50 }, 1.5);
    expect(e).toEqual({ kind: 'damageArea', radius: 150, damage: 50 });
  });
  it('전투에서 스킬 효과와 고유 장치 반경이 넓어진다', () => {
    const lo = battle(1).state, hi = battle(10, { troops: 0, command: 0, signature: 10 }).state;
    expect(hi.areaMul?.player).toBeCloseTo(1.325);
    const r = (m: ReturnType<typeof mechanicOf>) => (m && 'radius' in m ? m.radius : 0);
    expect(r(mechanicOf(hi))).toBeGreaterThan(r(mechanicOf(lo)) * 1.3);
    // 범위 스킬 하나를 써 본다
    const { state: s, ctx } = battle(10);
    s.resources.ether = 9999;
    const i = s.skills.findIndex((sl) => (skillById.get(sl.skillId)?.effects ?? []).some((e) => e.kind === 'damageArea'));
    expect(i).toBeGreaterThanOrEqual(0);
    s.skills[i].cooldownLeft = 0;
    const base = mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
    const res = castSkill(s, ctx, i, { x: base.x + 200, y: base.y }, 0);
    expect(res.ok).toBe(true);
    const def = skillById.get(s.skills[i].skillId)!.effects.find((e) => e.kind === 'damageArea') as { radius: number };
    const fx = s.effects.find((f) => f.effect.kind === 'damageArea')!;
    expect((fx.effect as { radius: number }).radius).toBeCloseTo(def.radius * 1.225);
    expect(commanders.find((c) => c.id === 'helia')).toBeTruthy();
  });
});
