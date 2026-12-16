import { describe, expect, it } from 'vitest';
import { tapIsAttack } from '../src/ui/movePrefs';

describe('5.11 땅 누르기 기본 동작', () => {
  it('기본이 그냥 이동이면 패드 버튼을 켰을 때만 공격 이동', () => {
    expect(tapIsAttack(false, false)).toBe(false);
    expect(tapIsAttack(false, true)).toBe(true);
  });
  it('기본이 공격 이동이면 패드 버튼([그냥 이동])을 켰을 때만 그냥 이동', () => {
    expect(tapIsAttack(true, false)).toBe(true);
    expect(tapIsAttack(true, true)).toBe(false);
  });
});
