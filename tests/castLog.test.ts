import { describe, expect, it } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { missions } from '../src/data/registry';

describe('5.99 즉시 끝나는 스킬도 그림이 읽을 틈이 있다', () => {
  it('광란: 강화에 스킬 이름표가 붙고, 끝난 기록은 0.5초 뒤 지워진다', () => {
    const { state: s, ctx } = createBattle({ mission: missions[0], loadout: { mainCommanderId: 'selin', deputyId: 'dp_hana' }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 20, allyLevel: 5 } as Parameters<typeof createBattle>[0]);
    const base = s.units.find((u) => u.side === 'player')!;
    const u = spawnUnit(s, 'sel_behemoth', 'player', 'player', { x: base.pos.x + 120, y: base.pos.y });
    if (u && !s.units.includes(u)) s.units.push(u);
    const i = s.skills.findIndex((k) => k.skillId === 'sel_frenzy');
    expect(i).toBeGreaterThanOrEqual(0);
    s.resources.ether = 999; s.skills[i].cooldownLeft = 0;
    expect(castSkill(s, ctx, i, base.pos, 0).ok).toBe(true);
    step(s, ctx);
    expect(s.effects.some((e) => e.sourceSkillId === 'sel_frenzy')).toBe(false);
    expect(s.casts?.filter((c) => c.e.sourceSkillId === 'sel_frenzy')).toHaveLength(1);
    expect(s.units.some((k) => k.buffs.some((b) => b.from === 'sel_frenzy'))).toBe(true);
    const t = s.time; while (s.time < t + 0.7) step(s, ctx);
    expect(s.casts?.some((c) => c.e.sourceSkillId === 'sel_frenzy')).toBe(false);
  });
});
