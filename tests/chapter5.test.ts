import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { CHAPTERS, chapterOf } from '../src/data/chapters';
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
});
