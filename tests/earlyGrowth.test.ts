import { describe, expect, it } from 'vitest';
import { commanders } from '../src/data/registry';
import { EARLY_GROWTH } from '../src/data/levelsBeyond';

/** 5.130 초반 지원: 연구 없는 낮은 레벨에서 유독 밀리던 사령관들 */
const sum = (id: string, stat: string, upTo: number) => commanders.find((c) => c.id === id)!.levels
  .filter((l) => l.level <= upTo).flatMap((l) => l.perks)
  .reduce((a, p) => a + (p.type === 'modifier' && p.modifier.stat === stat && p.modifier.op === 'mul' && /의 병력 /.test(p.label ?? '') ? p.modifier.value : 0), 0);

describe('초반 지원', () => {
  it('체력·공격력 8%를 레벨 1에 미리 받고, 뒤에서 또 받지는 않는다', () => {
    for (const id of EARLY_GROWTH) {
      const c = commanders.find((x) => x.id === id)!;
      for (const stat of ['maxHp', 'attackDamage']) {
        expect(sum(id, stat, 1), `${c.name} ${stat}`).toBeCloseTo(0.08);
        const late = c.levels.filter((l) => l.level > 10).flatMap((l) => l.perks).filter((p) => p.type === 'modifier' && p.modifier.stat === stat);
        expect(late, c.name).toHaveLength(0);
      }
      expect(c.levels.filter((l) => l.level > 10 && l.perks.length > 0)).toHaveLength(10);
    }
  });
  it('엑스마키나와 토니카는 에테르 없이도 전열이나 기본 병력을 뽑는다', () => {
    const cost = (c: string, u: string) => commanders.find((x) => x.id === c)!.units.find((x) => x.id === u)!.cost.ether;
    expect(cost('tonica', 'tn_string')).toBe(0);
    expect(cost('exmachina', 'exm_drone')).toBe(0);
  });
  it('모든 사령관은 레벨 1에 에테르를 쓰지 않는 병력이 있다', () => {
    for (const c of commanders) expect(c.units.some((u) => (u.unlockLevel ?? 1) === 1 && u.cost.ether === 0), c.name).toBe(true);
  });
});
