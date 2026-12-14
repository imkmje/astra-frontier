import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { CHAPTERS, SIDE_CHAPTER, SPECIAL_CHAPTER, chapterOf } from '../src/data/chapters';
import { ACHIEVEMENTS as achievements } from '../src/data/achievements';
import { UNIT_COLORS as unitColors } from '../src/data/cosmetics';

describe('5장 하늘문 (4.17)', () => {
  const ch5 = missions.filter((m) => chapterOf(m) === 5);
  it('장 이름과 작전 셋, 작전 순서대로', () => {
    expect(CHAPTERS[5]).toBeTruthy();
    expect(ch5.map((m) => m.id)).toEqual(['ashSky', 'lavaNest', 'skyGate']);
  });
  it('적 지휘 수법을 쓰는 웨이브가 작전마다 있다', () => {
    for (const m of ch5) expect(m.waves.some((w) => w.tactic)).toBe(true);
  });
  it('마지막 작전: 여러 단계, 보급, 보스 둘을 처치해야 끝', () => {
    const g = ch5.find((m) => m.id === 'skyGate')!;
    expect(g.objectives.length).toBeGreaterThanOrEqual(5);
    expect(g.supplies?.length).toBeGreaterThanOrEqual(2);
    const boss = g.objectives.find((o) => o.type === 'intercept');
    expect(boss && boss.type === 'intercept' && boss.waveIds).toEqual(['s10', 's11']);
    const units = g.waves.filter((w) => ['s10', 's11'].includes(w.id)).flatMap((w) => w.groups.map((x) => x.unitId));
    expect(units).toEqual(expect.arrayContaining(['en_archon', 'en_juggernaut']));
  });
  it('5장 업적과 보상 색', () => {
    expect(achievements.some((a) => a.id === 'ach_ch5')).toBe(true);
    expect(unitColors.some((c) => c.achievement === 'ach_ch5')).toBe(true);
  });

  it('4.18.1: 뒤 장 보상이 앞 장보다 적지 않다 (일반 작전끼리, 마지막 작전끼리)', () => {
    const story = missions.filter((m) => m.chapter && m.chapter !== SPECIAL_CHAPTER && m.chapter !== SIDE_CHAPTER);
    const byCh = new Map<number, typeof story>();
    for (const m of story) byCh.set(m.chapter!, [...(byCh.get(m.chapter!) ?? []), m]);
    const chs = [...byCh.keys()].sort((a, b) => a - b);
    for (let i = 1; i < chs.length; i++) {
      const prev = byCh.get(chs[i - 1])!, cur = byCh.get(chs[i])!;
      const fd = (ms: typeof story) => ms.map((m) => m.rewards.frontierData);
      expect(Math.min(...fd(cur))).toBeGreaterThanOrEqual(Math.min(...fd(prev)));
      expect(Math.max(...fd(cur))).toBeGreaterThanOrEqual(Math.max(...fd(prev)));
    }
  });
});
