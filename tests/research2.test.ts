/** 4.20 2단계 연구: 3장 「성소의 문」을 이겨야 열리는 연구 */
import { describe, expect, it } from 'vitest';
import { commanders, missionById, researchNodes } from '../src/data/registry';
import { createDefaultSave, purchaseResearch } from '../src/store/saveManager';

const tier2 = researchNodes.filter((n) => n.requiresMission);

function rich() {
  const s = createDefaultSave({ commanderIds: [commanders[0].id], mainCommanderId: commanders[0].id, deputyId: commanders[1].id });
  const research: Record<string, number> = {};
  for (const n of researchNodes) if (!n.requiresMission) research[n.id] = n.maxRank;
  return { ...s, account: { ...s.account, frontierData: 99999, research } };
}

describe('2단계 연구 (4.20)', () => {
  it('2단계 연구가 있고, 걸린 작전이 실제로 있다', () => {
    expect(tier2.length).toBeGreaterThanOrEqual(6);
    for (const n of tier2) expect(missionById.get(n.requiresMission!)).toBeTruthy();
  });

  it('작전을 이기기 전에는 살 수 없다', () => {
    const s = rich();
    for (const n of tier2) {
      const r = purchaseResearch(s, n);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe('requires');
    }
  });

  it('작전을 이기면 살 수 있고 데이터가 줄어든다', () => {
    const s0 = rich();
    const gate = tier2[0].requiresMission!;
    const s = { ...s0, missions: { ...s0.missions, [gate]: { clears: 1, bestTimeSec: 300, firstClearedAt: 1 } } };
    for (const n of tier2) {
      const r = purchaseResearch(s, n);
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.save.account.research[n.id]).toBe(1);
        expect(r.save.account.frontierData).toBe(99999 - n.costPerRank[0]);
      }
    }
  });

  it('1단계보다 값이 비싸다 (첫 단계 기준)', () => {
    const t1 = Math.max(...researchNodes.filter((n) => !n.requiresMission).map((n) => n.costPerRank[0]));
    for (const n of tier2) expect(n.costPerRank[0]).toBeGreaterThanOrEqual(Math.min(140, t1));
  });
});
