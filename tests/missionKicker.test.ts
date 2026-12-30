import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { chapterOf, isSideOp } from '../src/data/chapters';
import { missionKicker, missionNo } from '../src/ui/MissionDetail';

describe('5.198.10 작전 번호', () => {
  it('장마다 1부터 빈틈 없이 센다', () => {
    for (const ch of new Set(missions.map(chapterOf))) {
      const nos = missions.filter((m) => chapterOf(m) === ch).map(missionNo);
      expect(nos).toEqual(nos.map((_, i) => i + 1));
    }
  });
  it('이야기 작전의 머리말은 서로 겹치지 않는다', () => {
    const ks = missions.filter((m) => m.mode !== 'endless' && !isSideOp(m)).map(missionKicker);
    expect(new Set(ks).size).toBe(ks.length);
  });
  it('외전은 「외전」을 두 번 말하지 않는다', () => {
    for (const m of missions.filter(isSideOp)) expect(`${missionKicker(m)}, ${m.name}`.match(/외전/g)).toHaveLength(1);
  });
});
