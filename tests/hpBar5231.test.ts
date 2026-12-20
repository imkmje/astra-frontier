import { describe, expect, it } from 'vitest';
import { showsHpBar } from '../src/engine/renderer';

const unit = (hp: number, shield = 0, maxShield?: number) => ({ hp, shield, stats: { maxHp: 100, ...(maxShield ? { maxShield } : {}) } }) as Parameters<typeof showsHpBar>[0];

describe('5.23.1 가득 찬 체력 막대 숨기기', () => {
  it('설정이 꺼져 있으면 골라 놓은 병력은 가득 차도 막대를 보인다', () => {
    expect(showsHpBar(unit(100), true, false)).toBe(true);
    expect(showsHpBar(unit(100), false, false)).toBe(false);
  });
  it('설정을 켜면 골라 놓아도 가득 찬 병력은 숨긴다', () => {
    expect(showsHpBar(unit(100), true, true)).toBe(false);
    expect(showsHpBar(unit(100, 50, 50), true, true)).toBe(false);
  });
  it('다치거나 보호막이 깎이면 설정과 상관없이 보인다', () => {
    expect(showsHpBar(unit(99), false, true)).toBe(true);
    expect(showsHpBar(unit(100, 20, 50), true, true)).toBe(true);
  });
});
