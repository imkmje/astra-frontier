import { describe, expect, it } from 'vitest';
import { RANDOM_CMDR_MUL, pickRandomCommander, randomCmdrActive } from '../src/data/randomCommander';
import { RANDOM_REWARD_MUL } from '../src/data/randomOp';

describe('무작위 사령관', () => {
  it('지금 주력은 피해서 뽑는다', () => {
    const ids = ['a', 'b', 'c'];
    for (let i = 0; i < 20; i++) expect(pickRandomCommander(ids, i / 20, 'b')).not.toBe('b');
    expect(pickRandomCommander(['a'], 0.5, 'a')).toBe('a');
    expect(pickRandomCommander([], 0.5)).toBe('');
  });
  it('뽑힌 사령관이 주력일 때만 보너스', () => {
    expect(randomCmdrActive('a', 'a')).toBe(true);
    expect(randomCmdrActive('a', 'b')).toBe(false);
    expect(randomCmdrActive('', '')).toBe(false);
  });
  it('무작위 전장과 겹치면 1.75배', () => {
    expect(RANDOM_CMDR_MUL * RANDOM_REWARD_MUL).toBeCloseTo(1.75);
  });
});
