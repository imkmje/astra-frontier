import { describe, expect, it } from 'vitest';
import { commanders, missions, progression, researchNodes } from '../src/data/registry';
import type { Difficulty, SaveData } from '../src/engine/types';
import { mergeSaves } from '../src/store/mergeSave';
import { applyMissionResult, createDefaultSave, sanitizeSave } from '../src/store/saveManager';

const m = missions.find((x) => x.mode !== 'endless')!;
const fresh = () => createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: commanders[0].id, deputyId: 'dp_hana' });
const play = (s: SaveData, difficulty: Difficulty, victory = true) => applyMissionResult(s, {
  missionId: m.id, commanderIds: [commanders[0].id], rewards: m.rewards, clearTimeSec: 300, victory, difficulty, progression }).save;

describe('작전별 최고 난이도 (5.163)', () => {
  it('성공한 난이도 가운데 가장 높은 것을 남기고, 낮은 난이도로 다시 깨도 내려가지 않는다', () => {
    let s = play(fresh(), 'normal');
    expect(s.missions[m.id].bestDifficulty).toBe('normal');
    s = play(s, 'extreme'); s = play(s, 'easy');
    expect(s.missions[m.id]).toMatchObject({ bestDifficulty: 'extreme', clears: 3 });
  });
  it('지면 남기지 않는다', () => {
    expect(play(fresh(), 'extreme', false).missions[m.id]?.bestDifficulty).toBeUndefined();
    expect(play(play(fresh(), 'hard'), 'extreme', false).missions[m.id].bestDifficulty).toBe('hard');
  });
  it('세이브를 정리하거나 다른 기기와 합쳐도 남고, 엉뚱한 값은 버린다', () => {
    const a = play(fresh(), 'hard'), b = play(fresh(), 'veryHard');
    expect(sanitizeSave(JSON.parse(JSON.stringify(a))).missions[m.id].bestDifficulty).toBe('hard');
    expect(mergeSaves(a, b, researchNodes).missions[m.id].bestDifficulty).toBe('veryHard');
    expect(mergeSaves(b, a, researchNodes).missions[m.id].bestDifficulty).toBe('veryHard');
    const bad = JSON.parse(JSON.stringify(a)); bad.missions[m.id].bestDifficulty = 'god';
    expect(sanitizeSave(bad).missions[m.id].bestDifficulty).toBeUndefined();
  });
  it('예전에 깬 작전은 남아 있는 플레이 기록의 승리에서 채운다', () => {
    const s = JSON.parse(JSON.stringify(play(fresh(), 'normal')));
    delete s.missions[m.id].bestDifficulty;
    const log = (d: Difficulty, o: string) => ({ at: '2026-12-01T00:00:00Z', m: m.id, c: commanders[0].id, d, o, t: 1, b: 1, k: 1, u: 0 });
    s.records = { ...(s.records ?? {}), history: [log('hard', 'victory'), log('veryHard', 'defeat')] };
    expect(sanitizeSave(s).missions[m.id].bestDifficulty).toBe('hard');
  });
});
