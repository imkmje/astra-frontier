/** 출격 보급품 등급: 일반·고급·최상급은 효과 자체가 다르다 (engine/sortieFx.ts) */
import { describe, expect, it } from 'vitest';
import { commanders, missions, unitById } from '../src/data/registry';
import { createBattle, step, STEP } from '../src/engine/simulation';
import { damageUnit, killUnit } from '../src/engine/combat';
import { sortieOnKill, sortieOnSkill, sortieOnUlt, sortieOnWave } from '../src/engine/sortieFx';
import { resolveGlobal } from '../src/engine/stats';
import {
  SORTIE_SUPPLIES, affordableSupplies, cleanSupplies, parseSupplyId, sortieSupplyById, suppliesPrice, tierable,
} from '../src/data/sortieSupplies';

const mission = missions.find((m) => m.id === 'relayCapture')!;
const main = commanders[0];
const make = (supplies?: string[]) => createBattle({
  mission, loadout: { mainCommanderId: main.id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, supplies,
});
type B = ReturnType<typeof make>;
const mine = (b: B) => b.state.units.filter((u) => u.controller === 'player' && u.hp > 0);
const run = (b: B, sec: number) => { for (let i = 0; i < Math.round(sec / STEP); i++) step(b.state, b.ctx); };
const base = (b: B) => { const p = b.ctx.mission.map.points.find((x) => x.kind === 'playerBase')!; return { def: p, st: b.state.points[p.id] }; };

describe('보급품 등급: 목록', () => {
  it('등급이 있는 보급품은 고급·최상급 효과가 일반과 다르고, 값은 일반 < 고급 < 최상급', () => {
    const list = SORTIE_SUPPLIES.filter(tierable);
    expect(list.length).toBe(26);
    for (const x of list) {
      const [a, b, c] = [x.id, `${x.id}@2`, `${x.id}@3`].map((id) => sortieSupplyById(id)!);
      expect(b.price, x.id).toBeGreaterThan(a.price);
      expect(c.price, x.id).toBeGreaterThan(b.price);
      // 효과가 서로 다르다: 수정자·규칙·추가 병력을 묶은 모양이 셋 다 다르다
      const sig = (d: typeof a) => JSON.stringify({ m: d.mods ?? [], r: d.rules ?? [], e: d.extraUnits ?? 0 });
      expect(new Set([sig(a), sig(b), sig(c)]).size, x.id).toBe(3);
      // 고급·최상급은 일반 효과를 물려받지 않는다
      expect(b.short).not.toBe(a.short);
      expect(b.tierTitle && c.tierTitle).toBeTruthy();
    }
    // 보상형·특수에는 등급이 없다
    expect(sortieSupplyById('ss_lootDeal@2')).toBeUndefined();
    expect(sortieSupplyById('ss_pRevive@3')).toBeUndefined();
  });

  it('옛 저장 id 는 그대로 읽히고 새 효과로 풀린다', () => {
    expect(parseSupplyId('ss_stim@2')).toEqual({ base: 'ss_stim', tier: 2 });
    expect(parseSupplyId('ss_stim@9')).toEqual({ base: 'ss_stim', tier: 1 });
    expect(cleanSupplies(['ss_stim@2', 'ss_stim', 'ss_plating@3'])).toEqual(['ss_stim@2', 'ss_plating@3']);
    expect(sortieSupplyById('ss_stim@2')!.rules?.[0].kind).toBe('onKill');
    expect(suppliesPrice(['ss_stim@3'])).toBe(sortieSupplyById('ss_stim@3')!.price);
    expect(affordableSupplies(['ss_stim@3'], sortieSupplyById('ss_stim@3')!.price - 1)).toEqual([]);
  });
});

describe('보급품 등급: 전투에서 실제로 작동한다', () => {
  it('전투 자극제 고급: 적을 쓰러뜨린 병력만 공격 속도가 빨라진다 / 최상급: 첫 60초만 공격력 +30%', () => {
    const b = make(['ss_stim@2']);
    const [a, other] = mine(b);
    const foe = b.state.units.find((u) => u.side === 'enemy')!;
    const cd0 = a.stats.attackCooldown;
    foe.lastAttacker = a.uid;
    killUnit(b.state, b.ctx, foe);
    expect(a.stats.attackCooldown).toBeCloseTo(cd0 * 0.8, 5);
    expect(other.buffs.some((x) => x.key.startsWith('sfxKill'))).toBe(false);

    const c = make(['ss_stim@3']), p = make();
    run(c, 1); run(p, 1);
    const dmg = (x: B) => mine(x)[0].stats.attackDamage;
    expect(dmg(c) / dmg(p)).toBeCloseTo(1.3, 3);
    c.state.time = 59.99; run(c, 0.2);
    expect(dmg(c)).toBeCloseTo(dmg(p), 3);
    expect(c.state.modifiers.player.some((m) => m.tag)).toBe(false);
  });

  it('임시 장갑판 고급: 체력 절반 아래만 덜 맞는다 / 최상급: 처음 큰 피해 한 번 무효', () => {
    const b = make(['ss_plating@2']);
    const [hurt, fine] = mine(b);
    hurt.hp = hurt.stats.maxHp * 0.4;
    run(b, 0.3);
    expect(hurt.stats.damageTaken).toBeCloseTo(0.8, 5);
    expect(fine.stats.damageTaken).toBeCloseTo(1, 5);

    const c = make(['ss_plating@3']);
    const u = mine(c)[0];
    u.shield = 0;
    const hp0 = u.hp, big = u.stats.maxHp * 0.3 + u.stats.armor;
    damageUnit(c.state, c.ctx, u, big);
    expect(u.hp).toBe(hp0);
    expect(u.sortieGuard).toBe(true);
    damageUnit(c.state, c.ctx, u, big);
    expect(u.hp).toBeLessThan(hp0);
    // 작은 피해는 흡수판을 쓰지 않는다
    const v = mine(c)[1];
    v.shield = 0;
    damageUnit(c.state, c.ctx, v, 5);
    expect(v.sortieGuard).toBeUndefined();
  });

  it('증원 분대 고급: 공세마다 기본 병력 1기 / 최상급: 기지 위기 때 정예 4기 한 번만', () => {
    const b = make(['ss_reinforce@2']);
    const n0 = mine(b).length;
    sortieOnWave(b.state, b.ctx);
    sortieOnWave(b.state, b.ctx);
    expect(mine(b).length).toBe(n0 + 2);

    const c = make(['ss_reinforce@3']);
    const m0 = mine(c).length;
    const { def, st } = base(c);
    st.hp = def.hp! * 0.45;
    run(c, 0.1);
    expect(mine(c).length).toBe(m0 + 4);
    st.hp = def.hp! * 0.2;
    run(c, 0.1);
    expect(mine(c).length).toBe(m0 + 4);
  });

  it('충전 축전기 고급: 스킬을 쓰면 다른 스킬 대기가 준다 / 최상급: 스킬이 준비된 채 시작', () => {
    const b = make(['ss_capacitor@2']);
    expect(b.state.skills.length).toBeGreaterThan(1);
    b.state.skills.forEach((sk) => { sk.cooldownLeft = 10; });
    sortieOnSkill(b.state, 0);
    expect(b.state.skills[0].cooldownLeft).toBe(10);
    expect(b.state.skills[1].cooldownLeft).toBe(7);

    const plain = make(), c = make(['ss_capacitor@3']);
    expect(c.state.skills.every((sk) => sk.cooldownLeft === 0)).toBe(true);
    run(c, 0.1);
    expect(resolveGlobal('skillCooldown', 1, c.state.modifiers.player)).toBeLessThan(resolveGlobal('skillCooldown', 1, plain.state.modifiers.player));
  });

  it('야전 의무대 최상급: 40초마다 모든 병력 25% 회복', () => {
    const b = make(['ss_medic@3']);
    const u = mine(b)[0];
    run(b, 39);
    u.hp = u.stats.maxHp * 0.3;
    const before = u.hp;
    run(b, 1.2);
    expect(u.hp - before).toBeGreaterThanOrEqual(u.stats.maxHp * 0.24);
  });

  it('채굴 드릴 고급·최상급: 초반 3분만 / 3분 뒤부터 자재 수입이 는다', () => {
    const early = make(['ss_drill@2']), late = make(['ss_drill@3']);
    run(early, 0.1); run(late, 0.1);
    expect(resolveGlobal('alloyIncome', 1, early.state.modifiers.player)).toBeCloseTo(1.4, 5);
    expect(resolveGlobal('alloyIncome', 1, late.state.modifiers.player)).toBeCloseTo(1, 5);
    early.state.time = 179.99; late.state.time = 179.99;
    run(early, 0.1); run(late, 0.1);
    expect(resolveGlobal('alloyIncome', 1, early.state.modifiers.player)).toBeCloseTo(1, 5);
    expect(resolveGlobal('alloyIncome', 1, late.state.modifiers.player)).toBeCloseTo(1.45, 5);
  });

  it('현상금 계약 최상급: 25기 처치마다 자재 150·에테르 25', () => {
    const b = make(['ss_bounty@3']);
    const foe = b.state.units.find((u) => u.side === 'enemy')!;
    const a0 = b.state.resources.alloy, e0 = b.state.resources.ether;
    for (let i = 0; i < 24; i++) sortieOnKill(b.state, foe, unitById.get(foe.defId));
    expect(b.state.resources.alloy).toBe(a0);
    sortieOnKill(b.state, foe, unitById.get(foe.defId));
    expect(b.state.resources.alloy).toBe(a0 + 150);
    expect(b.state.resources.ether).toBe(e0 + 25);
  });

  it('회수 그물 최상급: 처음 쓰러진 6기는 비용 전부 환불, 7번째부터는 없음', () => {
    const b = make(['ss_scrapNet@3', 'ss_reinforce']);
    const list = mine(b).filter((u) => !unitById.get(u.defId)!.tags.includes('hero'));
    expect(list.length).toBeGreaterThanOrEqual(7);
    let got = 0;
    for (let i = 0; i < 7; i++) {
      const u = list[i];
      const before = b.state.resources.alloy;
      killUnit(b.state, b.ctx, u);
      got = b.state.resources.alloy - before;
      if (i < 6) expect(got, `#${i}`).toBe(unitById.get(u.defId)!.cost.alloy);
    }
    expect(got).toBe(0);
  });

  it('휴대 방어막 최상급: 공세마다 보호막이 늘고 가득 찬다 / 궁극기 축전지 최상급: 궁극기를 쓰면 모든 병력 버프', () => {
    const b = make(['ss_veil@3']);
    const u = mine(b)[0];
    u.shield = 0;
    sortieOnWave(b.state, b.ctx);
    expect(u.stats.maxShield).toBeGreaterThanOrEqual(40);
    expect(u.shield).toBe(u.stats.maxShield);

    const c = make(['ss_ultCell@3']);
    sortieOnUlt(c.state);
    expect(mine(c).every((x) => x.buffs.some((k) => k.key.startsWith('sfxUlt')))).toBe(true);
  });

  it('신속 조립 최상급: 공세가 오면 만들던 병력 앞 2기가 바로 완성된다', () => {
    const b = make(['ss_rapidBuild@3']);
    const id = b.state.buildable[0];
    b.state.productionQueue.push({ unitId: id, timeLeft: 20 }, { unitId: id, timeLeft: 20 }, { unitId: id, timeLeft: 20 });
    sortieOnWave(b.state, b.ctx);
    expect(b.state.productionQueue.map((q) => q.timeLeft)).toEqual([0, 0, 20]);
  });

  it('보급품이 없는 전투는 규칙 상태를 만들지 않는다', () => {
    expect(make().state.sortieFx).toBeUndefined();
    expect(make(['ss_stim']).state.sortieFx).toBeUndefined();
    expect(make(['ss_stim@2']).state.sortieFx?.rules.length).toBe(1);
  });
});
