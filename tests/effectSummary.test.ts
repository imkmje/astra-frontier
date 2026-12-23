import { describe, expect, it } from 'vitest';
import { deputyOptions } from '../src/data/registry';
import { modText, passiveSummary, skillSummary } from '../src/ui/effectSummary';

describe('부관 효과 요약 (4.31)', () => {
  it('수정자를 짧게 읽는다', () => {
    expect(modText({ stat: 'attackRange', op: 'mul', value: 0.12 })).toBe('사거리 +12%');
    expect(modText({ stat: 'attackCooldown', op: 'mul', value: -0.04 })).toBe('공격 속도 +4%');
    // 대기 -20% 는 같은 시간에 1.25 번: 글도 실제 값으로
    expect(modText({ stat: 'attackCooldown', op: 'mul', value: -0.2 })).toBe('공격 속도 +25%');
    expect(modText({ stat: 'attackCooldown', op: 'mul', value: -0.3 })).toBe('공격 속도 +43%');
    expect(modText({ stat: 'armor', op: 'add', value: 1 })).toBe('장갑 +1');
  });
  it('모든 부관의 스킬·패시브 요약이 비어 있지 않고 짧다', () => {
    for (const d of deputyOptions) {
      expect(skillSummary(d.skill).length, d.id).toBeGreaterThan(0);
      expect(skillSummary(d.skill).length, d.id).toBeLessThan(30);
      expect(passiveSummary(d.passive).length, d.id).toBeGreaterThan(0);
    }
  });
});
