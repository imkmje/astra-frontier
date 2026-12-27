import { describe, expect, it } from 'vitest';
import { suggestDifficulty } from '../src/engine/difficulty';

/** 5.131 결과 화면의 난이도 권하기 */
const ask = (o: Partial<Parameters<typeof suggestDifficulty>[0]>) => suggestDifficulty({ outcome: 'victory', difficulty: 'normal', lowestBase: 1, cleared: 10, ...o });

describe('난이도 권하기', () => {
  it('기지가 거의 다치지 않고 이기면 한 단계 위를 권한다', () => {
    expect(ask({})).toMatchObject({ up: true, to: { id: 'hard' } });
    expect(ask({ difficulty: 'easy' })).toMatchObject({ up: true, to: { id: 'normal' } });
    expect(ask({ difficulty: 'veryHard' })).toMatchObject({ up: true, to: { id: 'extreme' } });
    expect(ask({ difficulty: 'extreme' })).toBeUndefined();
  });
  it('기지가 다쳤거나 첫 작전들이면 권하지 않는다', () => {
    expect(ask({ lowestBase: 0.89 })).toBeUndefined();
    expect(ask({ cleared: 2 })).toBeUndefined();
  });
  it('지면 한 단계 아래를 권하고, 스스로 끝냈거나 이미 쉬움이면 말하지 않는다', () => {
    expect(ask({ outcome: 'defeat', difficulty: 'veryHard', lowestBase: 0, cleared: 0 })).toMatchObject({ up: false, to: { id: 'hard' } });
    expect(ask({ outcome: 'defeat', difficulty: 'easy' })).toBeUndefined();
    expect(ask({ outcome: 'retreat' })).toBeUndefined();
  });
});
