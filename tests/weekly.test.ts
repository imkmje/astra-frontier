import { describe, expect, it } from 'vitest';
import { combineRules, mutatorById, mutators, rulesBonus, weekKey, weeklyOperation, WEEKLY_RULES } from '../src/data/weekly';
import { commanders, missions } from '../src/data/registry';
import { createBattle, step, waveStartTime } from '../src/engine/simulation';

describe('작전 변수', () => {
  it('주 열쇠는 그 주 월요일', () => {
    expect(weekKey(new Date(2026, 11, 10))).toBe('2026-12-07'); // 목요일
    expect(weekKey(new Date(2026, 11, 7))).toBe('2026-12-07');  // 월요일
    expect(weekKey(new Date(2026, 11, 13))).toBe('2026-12-07'); // 일요일
    expect(weekKey(new Date(2026, 11, 14))).toBe('2026-12-14');
  });
  it('같은 주면 같은 작전, 규칙은 서로 다른 3개', () => {
    for (const wk of ['2026-12-07', '2026-12-14', '2027-01-04', '2027-03-01']) {
      const a = weeklyOperation(wk, missions, 5)!, b = weeklyOperation(wk, missions, 5)!;
      expect(a.mission.id).toBe(b.mission.id);
      expect(a.rules.map((r) => r.id)).toEqual(b.rules.map((r) => r.id));
      expect(new Set(a.rules.map((r) => r.id)).size).toBe(WEEKLY_RULES);
      expect(a.mission.mode).not.toBe('endless');
    }
  });
  it('규칙 보상은 합산 + 개수 덤(2개 +10%, 3개 +25%), 공세 배율은 곱', () => {
    const c = combineRules([mutatorById.get('mu_swarm')!, mutatorById.get('mu_rush')!, mutatorById.get('mu_regen')!]);
    expect(c.rewardMul).toBeCloseTo(1.8);
    expect(rulesBonus([mutatorById.get('mu_swarm')!])).toBeCloseTo(0.25);
    expect(rulesBonus([mutatorById.get('mu_swarm')!, mutatorById.get('mu_rush')!])).toBeCloseTo(0.5);
    expect(rulesBonus([])).toBe(0);
    expect(c.waveMods).toEqual({ count: 1.3, time: 0.8 });
    expect(combineRules([mutatorById.get('mu_regen')!]).waveMods).toBeUndefined();
    for (const m of mutators) expect(m.bonus).toBeGreaterThan(0);
  });
  it('전투에 실제로 걸린다: 공세가 앞당겨지고 적이 더 많이 온다', () => {
    const mission = missions.find((m) => m.mode !== 'endless' && m.waves.some((w) => w.trigger.type === 'time'))!;
    const setup = { mission, loadout: { mainCommanderId: commanders[0].id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, seed: 3 };
    const base = createBattle(setup);
    const mod = createBattle({ ...setup, ...combineRules([mutatorById.get('mu_swarm')!, mutatorById.get('mu_rush')!, mutatorById.get('mu_plated')!]) });
    const w = mission.waves.find((x) => x.trigger.type === 'time')!;
    expect(waveStartTime(mod.state, w)!).toBeCloseTo(waveStartTime(base.state, w)! * 0.8);
    const total = w.groups.reduce((a, g) => a + g.count, 0);
    const until = waveStartTime(base.state, w)! + total * 2 + 5;
    for (const r of [base, mod]) while (r.state.time < until && r.state.outcome === 'running') step(r.state, r.ctx);
    expect(mod.state.waveSpawned[w.id]).toBeGreaterThan(base.state.waveSpawned[w.id]);
    expect(mod.state.modifiers.enemyAI).toContainEqual({ stat: 'armor', op: 'add', value: 3 });
    expect(base.state.modifiers.enemyAI).not.toContainEqual({ stat: 'armor', op: 'add', value: 3 });
  });
});
