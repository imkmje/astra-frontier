import { describe, expect, it } from 'vitest';
import { bonusProgress } from '../src/engine/objectives';
import type { BattleState, BonusObjectiveDef } from '../src/engine/types';

describe('보너스 목표 시간 표기 (4.4)', () => {
  it('제한 시간 보너스는 남은 시간임을 밝힌다', () => {
    const s = { time: 6 } as unknown as BattleState;
    const b = { id: 'b', label: '12분 안에 승리', type: 'finishWithin', seconds: 720 } as unknown as BonusObjectiveDef;
    expect(bonusProgress(s, b)).toBe('11:54 남음');
  });
  it('시간이 다 지나면 0:00 남음', () => {
    const s = { time: 900 } as unknown as BattleState;
    const b = { id: 'b', label: 'x', type: 'finishWithin', seconds: 720 } as unknown as BonusObjectiveDef;
    expect(bonusProgress(s, b)).toBe('0:00 남음');
  });
});
