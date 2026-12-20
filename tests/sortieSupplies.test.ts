/** 4.19 출격 보급품: 한 판에만 쓰는 물품을 개척 데이터로 산다 */
import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { createBattle, priciestBuildable } from '../src/engine/simulation';
import { killUnit } from '../src/engine/combat';
import { cleanSupplies, supplyRewardMul, SORTIE_SUPPLIES, SUPPLY_GROUPS, SORTIE_SUPPLY_MAX, suppliesPrice } from '../src/data/sortieSupplies';
import { createDefaultSave, spendFrontierData } from '../src/store/saveManager';
import { resolveGlobal } from '../src/engine/stats';

const mission = missions.find((m) => m.id === 'relayCapture')!;
const main = commanders[0];
const make = (supplies?: string[]) => createBattle({
  mission, loadout: { mainCommanderId: main.id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, supplies,
});
const mine = (a: ReturnType<typeof make>) => a.state.units.filter((u) => u.controller === 'player').length;

describe('출격 보급품 (4.19)', () => {
  it('5.28.1 보급품마다 고르기 화면의 갈래가 꼭 하나 있다', () => {
    const all = SUPPLY_GROUPS.flatMap((g) => g.ids);
    expect(new Set(all).size).toBe(all.length);
    expect(all.slice().sort()).toEqual(SORTIE_SUPPLIES.map((x) => x.id).sort());
    for (const g of SUPPLY_GROUPS) for (const id of g.ids) {
      const x = SORTIE_SUPPLIES.find((d) => d.id === id)!;
      expect(!!x.special, id).toBe(g.id === 'special');
      expect(!!x.reward, id).toBe(g.id === 'reward');
    }
  });

  it('목록: id 가 겹치지 않고 값이 양수, 효과가 하나 이상', () => {
    expect(new Set(SORTIE_SUPPLIES.map((x) => x.id)).size).toBe(SORTIE_SUPPLIES.length);
    for (const x of SORTIE_SUPPLIES) {
      expect(x.price).toBeGreaterThan(0);
      expect((x.mods?.length ?? 0) + (x.extraUnits ?? 0) + (x.eliteUnits ?? 0) + (x.reward ? 1 : 0)).toBeGreaterThan(0);
    }
  });

  it('겹친 것·없는 것을 빼고 최대 개수까지만 센다', () => {
    expect(cleanSupplies(['ss_stock', 'ss_stock', 'nope', 'ss_stim', 'ss_plating', 'ss_fuel'])).toEqual(['ss_stock', 'ss_stim', 'ss_plating'].slice(0, SORTIE_SUPPLY_MAX));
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

  it('5.12: 15종 · 3개까지 · 보상형은 하나만, 배율이 곱해진다', () => {
    expect(SORTIE_SUPPLIES.filter((x) => !x.special).length).toBe(28);
    expect(SORTIE_SUPPLIES.filter((x) => x.special).length).toBe(3);
    expect(SORTIE_SUPPLY_MAX).toBe(3);
    expect(cleanSupplies(['ss_lootDeal', 'ss_recorder', 'ss_stim'])).toEqual(['ss_lootDeal', 'ss_stim']);
    expect(supplyRewardMul(['ss_lootDeal'])).toEqual({ data: 1.3, exp: 1 });
    expect(supplyRewardMul(['ss_recorder', 'ss_stim'])).toEqual({ data: 1, exp: 1.25 });
  });
  it('5.12: 새 전투 보급품이 전투 수정자로 들어간다', () => {
    const sup = make(['ss_baseBrace']);
    expect(resolveGlobal('baseDamageTaken', 1, sup.state.modifiers.player)).toBeCloseTo(0.75);
    expect(resolveGlobal('baseDamageTaken', 1, make().state.modifiers.player)).toBe(1);
  });

  it('새 보급품 8종: 저마다 내 편 수정자로 들어간다', () => {
    const plain = make().state.modifiers.player;
    const p = (ids: string[]) => make(ids).state.modifiers.player;
    const P = { side: 'player' as const };
    expect(resolveGlobal('etherIncome', 1, p(['ss_etherTap']))).toBeCloseTo(resolveGlobal('etherIncome', 1, plain) + 0.2, 5);
    expect(make(['ss_etherTap']).state.resources.ether).toBe(make().state.resources.ether + 20);
    expect(resolveGlobal('unitCost', 1, p(['ss_bargain']))).toBeCloseTo(resolveGlobal('unitCost', 1, plain) - 0.08, 5);
    expect(resolveGlobal('ultCharge', 1, p(['ss_ultCell']))).toBeCloseTo(resolveGlobal('ultCharge', 1, plain) + 0.2, 5);
    expect(resolveGlobal('defenseCost', 1, p(['ss_fortKit']))).toBeCloseTo(resolveGlobal('defenseCost', 1, plain) - 0.25, 5);
    for (const [id, stat] of [['ss_vital', 'maxHp'], ['ss_trigger', 'attackCooldown'], ['ss_breach', 'siegeDamage'], ['ss_veil', 'maxShield']] as const) {
      const m = p([id]).filter((x) => x.stat === stat && x.filter?.side === P.side).length;
      expect(m, id).toBe(plain.filter((x) => x.stat === stat && x.filter?.side === P.side).length + 1);
      expect(make([id]).state.modifiers.enemyAI.length).toBe(make().state.modifiers.enemyAI.length);
    }
  });

  it('특수 보급품: 한 번에 하나만, 일반과 함께 최대 개수 안에서 센다', () => {
    expect(cleanSupplies(['ss_pUltCore', 'ss_pRevive', 'ss_stim'])).toEqual(['ss_pUltCore', 'ss_stim']);
    expect(cleanSupplies(['ss_pProto', 'ss_stim', 'ss_plating', 'ss_fuel'])).toEqual(['ss_pProto', 'ss_stim', 'ss_plating']);
    expect(suppliesPrice(['ss_pUltCore', 'ss_pRevive'])).toBe(300);
    // 값: 일반은 한 판 보상(약 300)의 15~35%, 고급은 60~120% 범위
    for (const x of SORTIE_SUPPLIES) {
      if (x.special) { expect(x.price).toBeGreaterThanOrEqual(180); expect(x.price).toBeLessThanOrEqual(400); }
      else expect(x.price).toBeLessThanOrEqual(100);
    }
  });

  it('시제 기체 투입: 뽑을 수 있는 가장 비싼 병종 2기를 더 데리고 시작한다', () => {
    const plain = make(), sup = make(['ss_pProto']);
    expect(mine(sup)).toBe(mine(plain) + 2);
    const top = priciestBuildable(plain.state.buildable)!;
    expect(top).toBeTruthy();
    const cost = (id: string) => { const d = main.units.find((u) => u.id === id)!; return d.cost.alloy + d.cost.ether * 2; };
    for (const id of plain.state.buildable) expect(cost(top)).toBeGreaterThanOrEqual(cost(id));
    const count = (a: ReturnType<typeof make>) => a.state.units.filter((u) => u.controller === 'player' && u.defId === top).length;
    expect(count(sup)).toBe(count(plain) + 2);
  });

  it('부활 규약: 내 병력이 처음 쓰러질 때 30%로 일어선다', () => {
    const sup = make(['ss_pRevive']);
    const u = sup.state.units.find((x) => x.controller === 'player')!;
    expect(u.stats.revive).toBeCloseTo(0.3, 5);
    expect(make().state.units.find((x) => x.controller === 'player')!.stats.revive ?? 0).toBe(0);
  });

  it('이중 축전 코어: 궁극기가 열린 사령관은 게이지가 가득 찬 채 시작한다', () => {
    const c = commanders.find((x) => x.ultimate) ?? null;
    if (!c) return;
    const b = createBattle({ mission, loadout: { mainCommanderId: c.id, deputyId: commanders.find((x) => x.id !== c.id)!.id }, theme: { player: '#fff', enemy: '#f00' }, unlockAll: true, supplies: ['ss_pUltCore'] });
    expect(b.state.ult?.player?.charge).toBe(1);
  });

  it('현상금 계약: 처치 보상 배율이 전역 수정자로 들어간다', () => {
    expect(resolveGlobal('killBounty', 1, make(['ss_bounty']).state.modifiers.player)).toBeCloseTo(1.25, 6);
    expect(resolveGlobal('killBounty', 1, make().state.modifiers.player)).toBe(1);
  });

  it('현상금 계약: 적을 쓰러뜨리면 잔해 자재가 더 떨어진다', () => {
    const drop = (ids?: string[]) => {
      const b = make(ids);
      const foe = b.state.units.find((u) => u.side === 'enemy')!;
      b.state.salvage = [];
      const before = b.state.resources.alloy;
      killUnit(b.state, b.ctx, foe);
      return b.state.salvage.reduce((t, x) => t + x.amount, 0) + (b.state.resources.alloy - before);
    };
    const a = drop(), c = drop(['ss_bounty']);
    expect(a).toBeGreaterThan(0);
    expect(c).toBe(Math.round(a * 1.25));
  });
});
