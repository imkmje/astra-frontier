/** 5.121: 적의 수가 늘면 통과 허용 수도 같은 비율로 는다 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { markedWaveMods } from '../src/data/marked';
import { leakLimit, objectiveStatus, updateObjectives } from '../src/engine/objectives';
import { createBattle } from '../src/engine/simulation';

const mission = missions.find((m) => m.id === 'kshirHunger')!;
const hunt = mission.objectives[0];
const start = (marked: boolean) => createBattle({
  mission, loadout: { mainCommanderId: 'borea', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
  commanderLevel: 20, seed: 1, ...(marked ? { marked: true, waveMods: markedWaveMods() } : {}),
});

describe('통과 허용 수 (5.121)', () => {
  it('보통은 적힌 그대로, 표적 지휘관은 35% 더 (99는 그대로)', () => {
    if (hunt.type !== 'intercept') throw new Error('목표');
    expect(leakLimit(start(false).state, hunt)).toBe(11);
    expect(leakLimit(start(true).state, hunt)).toBe(15);
    expect(leakLimit(start(true).state, { ...hunt, maxLeaks: 99 })).toBe(99);
  });
  it('화면의 목표 글과 패배 판정이 같은 수를 쓴다', () => {
    const { state: s, ctx } = start(true);
    s.leaks.hunt = 15;
    updateObjectives(s, ctx);
    expect(s.outcome).toBe('running');
    const st = objectiveStatus(s, ctx)!;
    expect(st.label).toContain('15마리까지');
    expect(st.detail).toContain('통과 15/15');
    s.leaks.hunt = 16;
    updateObjectives(s, ctx);
    expect(s.outcome).toBe('defeat');
    expect(s.endReason).toContain('15마리까지');
  });
});
