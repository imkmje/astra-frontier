import { describe, expect, it } from 'vitest';
import { applyDailyGoals, dailyGoals, todayProgress } from '../src/data/dailyGoals';
import { sanitizeSave } from '../src/store/saveManager';

const ORIGINS = [{ id: '인류', name: '인류' }, { id: '서리', name: '서리족' }, { id: '공생', name: '공생' }];
const f = (over: Record<string, unknown> = {}) => ({ victory: true, difficulty: 'normal' as const, kills: 50, mechanicUses: 3, origin: '서리', endless: false, bonusDone: 1, ...over });

describe('4.12 일일 목표', () => {
  it('같은 날은 같은 목표 3개, 겹치지 않는다', () => {
    const a = dailyGoals('2026-12-11', ORIGINS), b = dailyGoals('2026-12-11', ORIGINS);
    expect(a.map((g) => g.id)).toEqual(b.map((g) => g.id));
    expect(a).toHaveLength(3);
    expect(new Set(a.map((g) => g.id)).size).toBe(3);
    expect(a.filter((g) => g.id.startsWith('dg_kill')).length).toBeLessThanOrEqual(1);
    expect(a[0].id.startsWith('dg_origin_')).toBe(true);
  });

  it('날마다 목표가 바뀐다 (한 달 동안 여러 조합)', () => {
    const set = new Set<string>();
    for (let d = 1; d <= 30; d++) set.add(dailyGoals(`2026-11-${String(d).padStart(2, '0')}`, ORIGINS).map((g) => g.id).join());
    expect(set.size).toBeGreaterThan(10);
  });

  it('진행을 더하고, 다 채우면 한 번만 데이터를 준다', () => {
    const date = '2026-12-11';
    const goals = dailyGoals(date, ORIGINS);
    let s = sanitizeSave({ account: { frontierData: 0, research: {} } });
    for (let i = 0; i < 6; i++) s = applyDailyGoals(s, f({ kills: 300, mechanicUses: 10, bonusDone: 3, difficulty: 'hard', origin: goals[0].id.slice(10), endless: i === 5 }), date, ORIGINS).save;
    const p = todayProgress(s, date);
    const total = goals.filter((g) => p.done.includes(g.id)).reduce((a, g) => a + g.reward, 0);
    expect(s.account.frontierData).toBe(total);
    // 이미 이룬 목표는 다시 보상하지 않는다
    const again = applyDailyGoals(s, f(), date, ORIGINS);
    expect(again.completed.filter((g) => p.done.includes(g.id))).toHaveLength(0);
  });

  it('날이 바뀌면 진행이 새로 시작된다', () => {
    let s = sanitizeSave({});
    s = applyDailyGoals(s, f(), '2026-12-11', ORIGINS).save;
    expect(todayProgress(s, '2026-12-12').done).toEqual([]);
    expect(todayProgress(s, '2026-12-12').progress).toEqual({});
  });

  it('저장: 옛 저장은 그대로, 이상한 값은 버린다', () => {
    expect(sanitizeSave({}).dailyGoals).toBeUndefined();
    expect(sanitizeSave({ dailyGoals: { date: 'bad' } }).dailyGoals).toBeUndefined();
    const s = sanitizeSave({ dailyGoals: { date: '2026-12-11', progress: { a: 2, b: -1, c: 'x' }, done: ['a', 'a', 3] } });
    expect(s.dailyGoals).toEqual({ date: '2026-12-11', progress: { a: 2 }, done: ['a'] });
  });

  it('하루 보상 합은 작전 한 판 보상(약 90) 언저리를 넘지 않는다', () => {
    for (let d = 1; d <= 28; d++) {
      const sum = dailyGoals(`2027-02-${String(d).padStart(2, '0')}`, ORIGINS).reduce((a, g) => a + g.reward, 0);
      expect(sum).toBeLessThanOrEqual(105);
    }
  });
});
