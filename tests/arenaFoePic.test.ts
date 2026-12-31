import { describe, expect, it } from 'vitest';
import { foeArt } from '../src/arena/FoePic';

describe('받은 피해를 나눠 보일 때의 그림', () => {
  it('병사·포탑·본진·괴수에는 그림이 있고, 그림이 없는 것은 도형으로 남는다', () => {
    for (const [n, f] of [['병사', 'soldier'], ['포탑', 'tower'], ['본진', 'core'], ['괴수', 'beast']]) expect(foeArt(n)).toContain(f);
    expect(foeArt('균열')).toBeUndefined();
  });
});
