/** 4.19 출격 보급품: 한 판에만 쓰는 물품을 개척 데이터로 산다 */
import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';
import { cleanSupplies, SORTIE_SUPPLIES, SORTIE_SUPPLY_MAX, suppliesPrice } from '../src/data/sortieSupplies';
import { createDefaultSave, spendFrontierData } from '../src/store/saveManager';
import { resolveGlobal } from '../src/engine/stats';

const mission = missions.find((m) => m.id === 'relayCapture')!;
const main = commanders[0];
const make = (supplies?: string[]) => createBattle({
  mission, loadout: { mainCommanderId: main.id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, supplies,
});
const mine = (a: ReturnType<typeof make>) => a.state.units.filter((u) => u.controller === 'player').length;

describe('출격 보급품 (4.19)', () => {
  it('목록: id 가 겹치지 않고 값이 양수, 효과가 하나 이상', () => {
    expect(new Set(SORTIE_SUPPLIES.map((x) => x.id)).size).toBe(SORTIE_SUPPLIES.length);
    for (const x of SORTIE_SUPPLIES) {
      expect(x.price).toBeGreaterThan(0);
      expect((x.mods?.length ?? 0) + (x.extraUnits ?? 0)).toBeGreaterThan(0);
    }
  });

  it('겹친 것·없는 것을 빼고 최대 개수까지만 센다', () => {
    expect(cleanSupplies(['ss_stock', 'ss_stock', 'nope', 'ss_stim', 'ss_plating'])).toEqual(['ss_stock', 'ss_stim'].slice(0, SORTIE_SUPPLY_MAX));
    expect(suppliesPrice(['ss_stock', 'ss_stock'])).toBe(50);
  });

  it('비축 물자: 시작 자재·에테르가 늘어난다', () => {
    const plain = make(), sup = make(['ss_stock']);
    expect(sup.state.resources.alloy).toBe(plain.state.resources.alloy + 200);
    expect(sup.state.resources.ether).toBe(plain.state.resources.ether + 40);
  });

  it('증원 분대: 주력의 첫 병종 3기를 더 데리고 시작한다', () => {
    const plain = make(), sup = make(['ss_reinforce']);
    expect(mine(sup)).toBe(mine(plain) + 3);
    const first = main.units[0].id;
    const count = (a: ReturnType<typeof make>) => a.state.units.filter((u) => u.controller === 'player' && u.defId === first).length;
    expect(count(sup)).toBe(count(plain) + 3);
  });

  it('자극제·장갑판·축전기는 내 편 수정자로 들어간다', () => {
    const sup = make(['ss_stim', 'ss_capacitor']);
    expect(resolveGlobal('skillCooldown', 1, sup.state.modifiers.player)).toBeCloseTo(0.85, 5);
    expect(sup.state.modifiers.player.some((m) => m.stat === 'attackDamage' && m.value === 0.08)).toBe(true);
    // 적에게는 들어가지 않는다
    expect(sup.state.modifiers.enemyAI.some((m) => m.value === 0.08)).toBe(false);
  });

  it('데이터를 쓴다: 모자라면 거절하고, 쓴 만큼 spent 에 적는다', () => {
    const save = { ...createDefaultSave({ commanderIds: [main.id], mainCommanderId: main.id, deputyId: commanders[1].id }) };
    save.account = { ...save.account, frontierData: 100 };
    expect(spendFrontierData(save, 130).ok).toBe(false);
    const r = spendFrontierData(save, 70);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.save.account.frontierData).toBe(30);
      expect(r.save.account.spent).toBe(70);
    }
  });
});
