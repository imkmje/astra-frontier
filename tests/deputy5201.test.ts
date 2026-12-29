/* 5.20.1 부관 밸런스: 부관 40명 × 주력 3명 모의 전투(5,967판) 근거 */
import { describe, it, expect } from 'vitest';
import { commanders } from '../src/data/registry';

const dep = (id: string) => commanders.find((c) => c.id === id)!.deputy!;

describe('5.20.1 부관 조정', () => {
  it('발키리-07(+11%p): 보급 강하 재사용 90초', () => {
    expect(dep('valkyrie07').skill.cooldown).toBe(90);
  });
  it('오드라(-6%p): 땅속 길잡이 공격력 (5.193.1 에서 +5%), 땅울림 피해 46·기절 0.8초', () => {
    const d = dep('odra');
    expect(d.passive.modifiers).toContainEqual({ stat: 'attackDamage', op: 'mul', value: 0.05 });
    expect(d.skill.effects).toContainEqual(expect.objectContaining({ kind: 'damageArea', damage: 46 }));
    expect(d.skill.effects).toContainEqual(expect.objectContaining({ kind: 'shove', stun: 0.8 }));
  });
});
