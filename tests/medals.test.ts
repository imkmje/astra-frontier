import { describe, expect, it } from 'vitest';
import { progression } from '../src/data/registry';
import { MEDAL_TIERS, medalOf, medalStart, medalsGained } from '../src/data/medals';
import { MASTERY_MAX_POINTS, masteryPoints } from '../src/data/mastery';

describe('훈장 등급', () => {
  const start = medalStart(progression);
  it('숙련 점수가 최대가 되는 지점에서 시작한다', () => {
    expect(masteryPoints(start, progression)).toBe(MASTERY_MAX_POINTS);
    expect(masteryPoints(start - 1, progression)).toBeLessThan(MASTERY_MAX_POINTS);
    expect(medalOf(start - 1, progression).open).toBe(false);
    expect(medalOf(start, progression)).toMatchObject({ open: true, tier: null, earned: 0 });
  });
  it('등급 경계', () => {
    expect(medalOf(start + 2999, progression).tier).toBeNull();
    expect(medalOf(start + 3000, progression).tier?.id).toBe('bronze');
    expect(medalOf(start + 3000, progression).next?.id).toBe('silver');
    expect(medalOf(start + 3000, progression).toNext).toBe(7000);
    const last = medalOf(start + 10_000_000, progression);
    expect(last.tier?.id).toBe('star');
    expect(last.next).toBeNull();
    expect(last.ratio).toBe(1);
  });
  it('등급은 오름차순이고 이름이 겹치지 않는다', () => {
    for (let i = 1; i < MEDAL_TIERS.length; i++) expect(MEDAL_TIERS[i].need).toBeGreaterThan(MEDAL_TIERS[i - 1].need);
    expect(new Set(MEDAL_TIERS.map((t) => t.name)).size).toBe(MEDAL_TIERS.length);
  });
  it('한 판에 여러 등급을 건너뛰면 모두 알려 준다', () => {
    expect(medalsGained(start, start + 12000, progression).map((t) => t.id)).toEqual(['bronze', 'silver']);
    expect(medalsGained(start + 3000, start + 3500, progression)).toEqual([]);
    expect(medalsGained(0, 100, progression)).toEqual([]);
  });
});
