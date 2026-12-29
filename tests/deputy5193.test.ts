/* 5.193.1 부관 편성 효과: 누구를 데려가도 모든 병력에게 드는 몫이 있고, 카드에 빠짐없이 적힌다 */
import { describe, it, expect } from 'vitest';
import { deputyOptions } from '../src/data/registry';
import { passiveSummary } from '../src/ui/effectSummary';
import type { StatModifier } from '../src/engine/types';

/** 모의전으로 잰 값: 최대 체력 1% 를 1 로 놓았을 때 효과 한 단위의 무게 */
const WORTH: Record<string, number> = {
  maxHp: 100, damageTaken: 120, unitCost: 130, attackCooldown: 75, attackRange: 70, attackDamage: 65, moveSpeed: 35, armor: 4, regen: 1100, maxShield: 0.3,
  startAlloy: 0.05, lifesteal: 15, chill: 50, shatter: 25, dread: 8, siegeDamage: 5, nerveLink: 250, skillEtherCost: 20, skillCooldown: 5, buildTime: 15, etherIncome: 5, startEther: 0.05,
};
const worth = (m: StatModifier) => Math.abs(m.value) * (WORTH[m.stat] ?? 0) * (m.whenHolding ? 0.4 : 1);

describe('5.193.1 부관 편성 효과', () => {
  it('일부 병력에게만 드는 효과만 가진 부관은 없다', () => {
    for (const d of deputyOptions) expect((d.passive.modifiers ?? []).some((m) => !m.filter), d.id).toBe(true);
  });
  it('모든 병력이 받는 몫이 너무 크거나 작지 않다', () => {
    for (const d of deputyOptions) {
      const all = (d.passive.modifiers ?? []).filter((m) => !m.filter).reduce((a, m) => a + worth(m), 0);
      const some = (d.passive.modifiers ?? []).filter((m) => m.filter && m.filter.tagsAny?.[0] !== 'dropTroop' && m.filter.tagsAny?.[0] !== 'structure').reduce((a, m) => a + worth(m), 0);
      expect(all, `${d.id} 모든 병력`).toBeGreaterThanOrEqual(2);
      expect(all + some, `${d.id} 가장 잘 맞을 때`).toBeGreaterThanOrEqual(2.5);
      expect(all + some, `${d.id} 가장 잘 맞을 때`).toBeLessThanOrEqual(9.1);
    }
  });
  it('카드 요약에 효과가 빠지지 않는다', () => {
    for (const d of deputyOptions) {
      const n = (d.passive.modifiers ?? []).filter((m) => m.stat !== 'shieldRegen').length;
      expect(passiveSummary(d.passive).split(' · ').length, d.id).toBeGreaterThanOrEqual(n);
      expect(passiveSummary(d.passive), d.id).not.toMatch(/undefined|[a-zA-Z]{3,}/);
    }
  });
  it('카드는 모두에게 드는 효과를 먼저, 얹어 주는 효과에는 「더」를 붙인다', () => {
    const of = (id: string) => passiveSummary(deputyOptions.find((d) => d.id === id)!.passive);
    expect(of('lennox')).toBe('공격 속도 +3% · 기계·드론 공격 속도 +8% 더');
    expect(of('morgan')).toBe('받는 피해 -3% · 방어 시설 체력 +30% · 공격력 +15%');
    expect(of('kshir')).toBe('체력 +3% · 멈춰 있을 때 공격력 +10%');
  });
});
