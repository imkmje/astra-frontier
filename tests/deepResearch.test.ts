/** 심화 연구: 궤도 연구 갈래를 끝까지 올린 뒤 끝없이 올리는 단계 연구 */
import { describe, expect, it } from 'vitest';
import { commanders, missions, researchNodes } from '../src/data/registry';
import { DEEP_MAX_LEVEL, DEEP_RESEARCH, deepById, deepCost, deepEffect, deepModifiers, deepSpent } from '../src/data/deepResearch';
import { researchModifiers, researchRewardMul } from '../src/engine/perks';
import { resolveGlobal } from '../src/engine/stats';
import { createBattle } from '../src/engine/simulation';
import { createDefaultSave, purchaseDeepResearch, reconcileSave, sanitizeSave } from '../src/store/saveManager';
import { mergeSaves } from '../src/store/mergeSave';

const main = commanders[0];
const baseSave = () => createDefaultSave({ commanderIds: [main.id], mainCommanderId: main.id, deputyId: commanders[1].id });
const maxed = () => Object.fromEntries(researchNodes.map((n) => [n.id, n.maxRank]));

describe('심화 연구', () => {
  it('목록: id 가 궤도 연구와 겹치지 않고, 필요한 궤도 연구가 실제로 있고 그 단계가 최대 단계다', () => {
    const ids = new Set(researchNodes.map((n) => n.id));
    expect(DEEP_RESEARCH.length).toBeGreaterThanOrEqual(4);
    expect(DEEP_RESEARCH.length).toBeLessThanOrEqual(6);
    for (const d of DEEP_RESEARCH) {
      expect(ids.has(d.id)).toBe(false);
      const need = researchNodes.find((n) => n.id === d.requires.nodeId);
      expect(need, d.id).toBeTruthy();
      expect(d.requires.rank).toBe(need!.maxRank);
    }
  });

  it('값 곡선: 단계마다 오르고, 첫 단계는 150', () => {
    expect(deepCost(0)).toBe(150);
    for (let l = 0; l < 60; l++) expect(deepCost(l + 1)).toBeGreaterThanOrEqual(deepCost(l));
    expect(deepCost(50)).toBeGreaterThan(2000);
  });

  it('효과 곡선: 늘기만 하고, 오르는 폭은 줄며, 상한을 넘지 않는다 (50단계·최대 단계에서도)', () => {
    for (const d of DEEP_RESEARCH) {
      let prev = 0, prevGain = Infinity;
      for (let l = 1; l <= DEEP_MAX_LEVEL; l++) {
        const v = deepEffect(d, l);
        expect(v).toBeGreaterThanOrEqual(prev);
        if (d.unit === '%') { expect(v - prev).toBeLessThanOrEqual(prevGain + 1e-12); prevGain = v - prev; }
        prev = v;
      }
      expect(deepEffect(d, 50)).toBeLessThan(d.cap);
      expect(deepEffect(d, 50)).toBeGreaterThan(d.cap * 0.8);
      expect(deepEffect(d, 10_000)).toBeLessThanOrEqual(d.cap);
    }
    const hull = deepById('dr_hull')!;
    expect(deepEffect(hull, 1)).toBeCloseTo(0.12 * 0.04, 6);
  });

  it('전투 수정자: 갈래마다 하나, 방향이 맞다', () => {
    const r = { dr_hull: 10, dr_relay: 10, dr_stock: 5 };
    const mods = deepModifiers(r);
    expect(mods.length).toBe(3);
    expect(mods.find((m) => m.stat === 'maxHp')!.value).toBeCloseTo(deepEffect(deepById('dr_hull')!, 10), 8);
    expect(mods.find((m) => m.stat === 'skillCooldown')!.value).toBeLessThan(0);
    // 궤도 연구 수정자 목록에 함께 들어간다
    expect(researchModifiers(r).length).toBe(3);
  });

  it('전투에 들어간다: 시작 자재·스킬 재사용이 바뀐다', () => {
    const mission = missions.find((m) => m.id === 'relayCapture')!;
    const mk = (research: Record<string, number>) => createBattle({ mission, loadout: { mainCommanderId: main.id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, research });
    const plain = mk({}), deep = mk({ dr_stock: 20, dr_relay: 20 });
    expect(deep.state.resources.alloy).toBe(plain.state.resources.alloy + deepEffect(deepById('dr_stock')!, 20));
    expect(resolveGlobal('skillCooldown', 1, deep.state.modifiers.player)).toBeLessThan(resolveGlobal('skillCooldown', 1, plain.state.modifiers.player));
  });

  it('데이터 수집 심화는 작전 보상 배율에 들어간다', () => {
    expect(researchRewardMul({ dr_data: 30 }).data).toBeCloseTo(1 + deepEffect(deepById('dr_data')!, 30), 6);
  });

  it('구매: 갈래를 끝까지 올려야 열리고, 데이터를 쓰고, 단계가 오른다', () => {
    const def = deepById('dr_fire')!;
    const s = baseSave();
    s.account = { ...s.account, frontierData: 10_000 };
    expect(purchaseDeepResearch(s, def).ok).toBe(false);
    s.account = { ...s.account, research: maxed() };
    const r = purchaseDeepResearch(s, def);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.save.account.research.dr_fire).toBe(1);
    expect(r.save.account.frontierData).toBe(10_000 - deepCost(0));
    const r2 = purchaseDeepResearch(r.save, def);
    expect(r2.ok && r2.save.account.research.dr_fire).toBe(2);
    const poor = { ...r.save, account: { ...r.save.account, frontierData: 10 } };
    expect(purchaseDeepResearch(poor, def).ok).toBe(false);
  });

  it('옛 저장: 심화 연구 칸이 없어도 그대로 불러오고, 새 저장의 심화 단계는 지워지지 않는다', () => {
    const old = { ...baseSave(), account: { frontierData: 500, research: { rs_firepower: 2 } } };
    const loaded = sanitizeSave(JSON.parse(JSON.stringify(old)));
    expect(loaded.account.research).toEqual({ rs_firepower: 2 });
    expect(deepSpent(loaded.account.research)).toBe(0);
    const withDeep = sanitizeSave(JSON.parse(JSON.stringify({ ...old, account: { frontierData: 0, research: { ...maxed(), dr_hull: 7 } } })));
    const ids = [...researchNodes.map((n) => n.id), ...DEEP_RESEARCH.map((d) => d.id)];
    const rec = reconcileSave(withDeep, { commanderIds: commanders.map((c) => c.id), researchNodeIds: ids });
    expect(rec.account.research.dr_hull).toBe(7);
  });

  it('기기 합치기: 한쪽에서 산 심화 연구가 공짜가 되지 않는다', () => {
    const a = baseSave(), b = baseSave();
    a.account = { frontierData: 1000, research: maxed() };
    b.account = { frontierData: 1000 - deepCost(0) - deepCost(1), research: { ...maxed(), dr_hull: 2 } };
    b.updatedAt = '2099-01-01T00:00:00.000Z';
    const m = mergeSaves(a, b, researchNodes);
    expect(m.account.research.dr_hull).toBe(2);
    expect(m.account.frontierData).toBe(1000 - deepCost(0) - deepCost(1));
  });
});
