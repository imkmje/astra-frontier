import { describe, expect, it } from 'vitest';
import { foeArt } from '../src/arena/FoePic';

describe('받은 피해를 나눠 보일 때의 그림', () => {
  it('병사에게는 그림이 있고, 그림이 없는 것은 도형으로 남는다', () => {
    expect(foeArt('병사')).toMatch(/soldier/);
    expect(foeArt('균열')).toBeUndefined();
  });
});
