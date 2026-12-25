/* 5.36: 루엔 (공생 · 정원사) — 씨앗 모으기 · 심는 자리 · 싹→덤불→나무→시듦 · 상한 넷 · 싹/나무 회복 · 덤불 가시 · 나무 열매 · 식물은 나중에 노림
 *       · 가지치기병 식물 곁 공격 속도 · 꽃가루 · 고목 뿌리·싹 · 거름 주기 · 덩굴 그물 · 옮겨 심기 · 한철 · 봇 · 부관 스킬 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicOf, mstate } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { findNearestEnemy } from '../src/engine/combat';
import { planSkill } from '../src/engine/autoplay';
import { PLANT_IDS, POLLEN_KEY, STORM_KEY, lifeLeft, plantSeed, plantsOf, rooted, seedCharges, stageOf, useSeed } from '../src/engine/garden';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById, skillById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, main = 'ruen', deputyId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId, allyId: undefined } as never,
    theme: { player: '#9fd8ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at, base };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
/** 내 병력: 움직이지 않고 치지 않는다 */
const mine = (s: BattleState, x: number, y: number, id = 'ru_pruner') => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  return u;
};
/** 적: 공격하지 않고 거의 움직이지 않는다 */
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const plant = (s: BattleState, x: number, y: number) => plantSeed(s, { x, y }, 'player')!;
const slotOf = (s: BattleState, id: string) => s.skills.findIndex((k) => k.skillId === id);

describe('루엔 (5.36)', () => {
  it('데이터: 공생 기원, 병력 셋, 씨앗 심기, 한철, 스킬 셋, 교리 6·10·15, 부관, 짝', () => {
    const c = commanderById.get('ruen')!;
    expect([c.name, c.title, c.origin]).toEqual(['루엔', '정원사', '공생']);
    expect(c.units.map((u) => u.id)).toEqual(['ru_pruner', 'ru_pollen', 'ru_ancient']);
    expect(c.units.map((u) => [u.stats.maxHp, u.stats.attackDamage])).toEqual([[400, 22], [280, 29], [2140, 54]]);
    expect(c.units.map((u) => [u.cost.alloy, u.cost.ether ?? 0])).toEqual([[75, 0], [100, 15], [240, 50]]);
    expect(c.units.every((u) => u.tags.includes('bio'))).toBe(true);
    expect(c.units.find((u) => u.id === 'ru_pollen')!.stats.attackRange).toBe(260);
    expect(c.units.find((u) => u.id === 'ru_ancient')!.maxActive).toBe(3);
    const m = c.mechanic!;
    if (m.type !== 'garden') throw new Error('mech');
    expect([m.recharge, m.maxCharges, m.maxPlants, m.sproutTime, m.bushTime, m.treeTime]).toEqual([12, 2, 4, 10, 10, 40]);
    expect([m.healRadius, m.sproutHeal, m.treeHeal, m.thornRadius, m.thornSlow, m.thornDps, m.fruitEvery, m.fruitRange, m.fruitDamage, m.fruitSplash])
      .toEqual([160, 0.015, 0.01, 180, 0.3, 10, 2, 320, 45, 60]);
    expect(c.ultimate?.special?.kind).toBe('fullSeason');
    expect(c.skills.map((k) => k.id)).toEqual(['ru_compost', 'ru_vineNet', 'ru_transplant']);
    expect(c.skills.map((k) => [k.cooldown, k.etherCost])).toEqual([[25, 20], [28, 25], [20, 15]]);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(c.deputy?.skill.id).toBe('ru_deputySeed');
    expect(pairOf('ruen', 'selin')).toBeTruthy();
    expect(PLANT_IDS.map((id) => skillById.get(id))).toEqual([undefined, undefined, undefined]);
  });

  it('씨앗: 12초마다 하나, 둘까지 모아 둔다. 내 병력 곁의 땅에만 심는다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    const k = mechanicOf(s)!;
    if (k.type !== 'garden') throw new Error('mech');
    run(s, ctx, k.recharge + 0.2);
    expect(seedCharges(s)).toBe(1);
    run(s, ctx, k.recharge * 2);
    expect(seedCharges(s)).toBe(2);
    expect(useSeed(s, ctx, { x: at.x + 2000, y: at.y }, 'player').ok).toBe(false);
    const r = useSeed(s, ctx, { x: at.x + 100, y: at.y }, 'player');
    expect(r.ok).toBe(true);
    expect(seedCharges(s)).toBe(1);
    expect(plantsOf(s, 'player').length).toBe(1);
    expect(s.mechanic.uses).toBe(1);
  });

  it('자람: 싹(150) → 10초 덤불(400) → 20초 나무(900) → 60초 시듦', () => {
    const { s, ctx, at } = setup();
    const p = plant(s, at.x, at.y);
    expect([p.defId, p.stats.maxHp]).toEqual(['ru_sprout', 150]);
    run(s, ctx, 10.2);
    expect([p.defId, p.stats.maxHp]).toEqual(['ru_bush', 400]);
    run(s, ctx, 10);
    expect([p.defId, p.stats.maxHp]).toEqual(['ru_tree', 900]);
    expect(stageOf(s, p)).toBe(2);
    run(s, ctx, 39.5);
    expect(p.hp).toBeGreaterThan(0);
    run(s, ctx, 0.6);
    expect(p.hp).toBeLessThanOrEqual(0);
    expect(plantsOf(s, 'player').length).toBe(0);
  });

  it('상한: 넷까지. 다섯째를 심으면 가장 먼저 심은 식물이 시든다', () => {
    const { s, ctx, at } = setup();
    const ps = [0, 1, 2, 3].map((i) => plant(s, at.x + i * 60, at.y));
    run(s, ctx, 0.1);
    plant(s, at.x, at.y + 100);
    run(s, ctx, 0.1);
    expect(ps[0].hp).toBeLessThanOrEqual(0);
    expect(plantsOf(s, 'player').length).toBe(4);
  });

  it('싹: 둘레 160 의 아군이 초당 최대 체력 1.5% 회복 (밖은 아니다). 겹쳐도 한 번만', () => {
    const { s, ctx, at } = setup(1);
    plant(s, at.x, at.y);
    plant(s, at.x + 20, at.y);
    const a = mine(s, at.x + 100, at.y);
    const b = mine(s, at.x + 400, at.y);
    a.hp = b.hp = 50;
    run(s, ctx, 2);
    expect(a.hp - 50).toBeCloseTo(a.stats.maxHp * (0.015 + (a.stats.regen ?? 0)) * 2, 0);
    expect(b.hp).toBeLessThan(51 + b.stats.maxHp * (b.stats.regen ?? 0) * 2);
  });

  it('덤불: 둘레 적 이동 -30%, 초당 10 가시', () => {
    const { s, ctx, at } = setup(1);
    const p = plant(s, at.x, at.y);
    p.ruPlant!.born = s.time - 10;
    const e = foe(s, at.x + 120, at.y);
    run(s, ctx, 0.2);
    expect(p.defId).toBe('ru_bush');
    expect(e.slowFactor).toBeCloseTo(0.7, 5);
    const h0 = e.hp;
    run(s, ctx, 2);
    expect(h0 - e.hp).toBeCloseTo(20, -1);
  });

  it('나무: 2초마다 320 안의 적에게 열매 45 (둘레 60), 둘레 아군 초당 1% 회복', () => {
    const { s, ctx, at } = setup(1);
    const p = plant(s, at.x, at.y);
    p.ruPlant!.born = s.time - 20;
    const e = foe(s, at.x + 250, at.y);
    const e2 = foe(s, at.x + 280, at.y + 20);
    const far = foe(s, at.x + 500, at.y);
    const a = mine(s, at.x - 80, at.y);
    a.hp = 50;
    run(s, ctx, 4.5);
    expect(p.defId).toBe('ru_tree');
    const hits = Math.round((e.stats.maxHp - e.hp) / 45);
    expect(hits).toBeGreaterThanOrEqual(2);
    expect(e2.stats.maxHp - e2.hp).toBeGreaterThan(40);
    expect(far.hp).toBe(far.stats.maxHp);
    expect(a.hp - 50).toBeGreaterThan(a.stats.maxHp * 0.01 * 4);
  });

  it('식물은 나중에 노린다: 사거리 안에 병력과 식물이 함께 있으면 병력을 먼저', () => {
    const { s, at } = setup();
    const e = foe(s, at.x, at.y);
    const p = plant(s, at.x + 30, at.y);
    const u = spawnUnit(s, 'ru_pruner', 'player', 'player', { x: at.x + 120, y: at.y }, { type: 'idle' })!;
    expect(findNearestEnemy(s, e, 300)?.uid).toBe(u.uid);
    u.hp = 0;
    expect(findNearestEnemy(s, e, 300)?.uid).toBe(p.uid);
  });

  it('가지치기병: 식물 곁(200)에서 공격 속도 +15%', () => {
    const { s, ctx, at } = setup(1);
    const a = mine(s, at.x + 100, at.y);
    const b = mine(s, at.x + 600, at.y);
    plant(s, at.x, at.y);
    run(s, ctx, 0.6);
    expect(a.stats.attackCooldown).toBeCloseTo(b.stats.attackCooldown * 0.85, 4);
  });

  it('꽃가루 사수: 맞은 적은 5초 동안 받는 피해 +8% (겹치지 않는다)', () => {
    const { s, ctx, at } = setup(1);
    const u = spawnUnit(s, 'ru_pollen', 'player', 'player', { x: at.x, y: at.y }, { type: 'idle' })!;
    const e = foe(s, at.x + 200, at.y);
    const base = e.stats.damageTaken ?? 1;
    run(s, ctx, 3);
    expect(e.buffs.filter((b) => b.key === POLLEN_KEY).length).toBe(1);
    expect(e.stats.damageTaken).toBeCloseTo(base * 1.08, 4);
    u.hp = 0;
    run(s, ctx, 5.5);
    expect(e.buffs.some((b) => b.key === POLLEN_KEY)).toBe(false);
  });

  it('걸어 다니는 고목: 3초 멈춰 있으면 장갑 +3, 움직이면 풀린다. 쓰러지면 싹 하나 (상한에 세지 않음)', () => {
    const { s, ctx, at } = setup(1);
    const g = spawnUnit(s, 'ru_ancient', 'player', 'player', { x: at.x, y: at.y }, { type: 'idle' })!;
    const a0 = g.stats.armor;
    run(s, ctx, 2);
    expect(rooted(g)).toBe(false);
    run(s, ctx, 1.6);
    expect(rooted(g)).toBe(true);
    expect(g.stats.armor).toBe(a0 + 3);
    g.order = { type: 'move', pos: { x: at.x + 300, y: at.y } };
    run(s, ctx, 0.5);
    expect(rooted(g)).toBe(false);
    expect(g.stats.armor).toBe(a0);
    for (let i = 0; i < 4; i++) plant(s, at.x - 300 + i * 50, at.y + 200);
    const e = foe(s, g.pos.x + 30, g.pos.y);
    void e;
    const pos = { ...g.pos };
    g.hp = 1;
    // 쓰러뜨린다 (피해를 통해서: 죽음 처리를 거치게)
    const enemy = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: pos.x + 20, y: pos.y }, { type: 'idle' })!;
    void enemy;
    run(s, ctx, 3);
    expect(g.hp).toBeLessThanOrEqual(0);
    const free = plantsOf(s, 'player').filter((p) => p.ruPlant!.free);
    expect(free.length).toBe(1);
    expect(plantsOf(s, 'player', false).length).toBe(4);
  });

  it('거름 주기: 가까운 식물이 한 단계 자란다 (나무면 +15초). 곁에 식물이 없으면 쓰이지 않는다', () => {
    const { s, ctx, at } = setup();
    s.resources.ether = 500;
    const slot = slotOf(s, 'ru_compost');
    expect(castSkill(s, ctx, slot, { x: at.x, y: at.y }, 0).ok).toBe(false);
    const p = plant(s, at.x, at.y);
    expect(castSkill(s, ctx, slot, { x: at.x + 50, y: at.y }, 0).ok).toBe(true);
    run(s, ctx, 0.1);
    expect(p.defId).toBe('ru_bush');
    s.skills[slot].cooldownLeft = 0;
    expect(castSkill(s, ctx, slot, at, 0).ok).toBe(true);
    run(s, ctx, 0.1);
    expect(p.defId).toBe('ru_tree');
    const left = lifeLeft(s, p);
    s.skills[slot].cooldownLeft = 0;
    expect(castSkill(s, ctx, slot, at, 0).ok).toBe(true);
    run(s, ctx, 0.1);
    expect(lifeLeft(s, p) - left).toBeGreaterThan(14);
  });

  it('덩굴 그물: 반지름 200 의 적이 2초 묶인다 (보스 제외)', () => {
    const { s, ctx, at } = setup();
    s.resources.ether = 500;
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 100, y: at.y }, { type: 'idle' })!;
    const bs = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x - 100, y: at.y }, { type: 'idle' })!;
    const far = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 600, y: at.y }, { type: 'idle' })!;
    expect(castSkill(s, ctx, slotOf(s, 'ru_vineNet'), at, 0).ok).toBe(true);
    run(s, ctx, 0.1);
    expect(e.slowFactor).toBe(0);
    expect(e.slowUntil).toBeGreaterThan(s.time + 1.7);
    expect(bs.slowFactor === 0 && bs.slowUntil > s.time).toBe(false);
    expect(far.slowFactor === 0 && far.slowUntil > s.time).toBe(false);
  });

  it('옮겨 심기: 가장 많이 자란 식물을 누른 곳으로 (단계·체력 그대로)', () => {
    const { s, ctx, at } = setup();
    s.resources.ether = 500;
    const a = plant(s, at.x, at.y);
    const b = plant(s, at.x + 50, at.y + 200);
    b.ruPlant!.born = s.time - 12;
    run(s, ctx, 0.1);
    b.hp = 300;
    const to = { x: at.x + 250, y: at.y - 100 };
    expect(castSkill(s, ctx, slotOf(s, 'ru_transplant'), to, 0).ok).toBe(true);
    run(s, ctx, 0.1);
    expect([Math.round(b.pos.x), Math.round(b.pos.y)]).toEqual([Math.round(to.x), Math.round(to.y)]);
    expect(b.defId).toBe('ru_bush');
    expect(b.hp).toBeCloseTo(300, 0);
    expect(a.pos.x).toBe(at.x);
  });

  it('한철: 식물이 모두 나무가 되고(40초), 12초 동안 적 이동 -25% · 받는 피해 +10% · 아군 초당 1% 회복', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const p = plant(s, at.x, at.y);
    const q = plant(s, at.x + 300, at.y);
    const e = foe(s, at.x + 1500, at.y + 300);
    const a = mine(s, at.x - 200, at.y + 300);
    a.hp = 50;
    const base = e.stats.damageTaken ?? 1;
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at, 0).ok).toBe(true);
    run(s, ctx, 0.5);
    expect([p.defId, q.defId]).toEqual(['ru_tree', 'ru_tree']);
    expect(lifeLeft(s, p)).toBeCloseTo(39.5, 0);
    expect(e.slowFactor).toBeCloseTo(0.75, 5);
    expect(e.buffs.some((b) => b.key === STORM_KEY)).toBe(true);
    expect(e.stats.damageTaken).toBeCloseTo(base * 1.1, 4);
    run(s, ctx, 4);
    expect(a.hp - 50).toBeGreaterThan(a.stats.maxHp * 0.01 * 4);
    run(s, ctx, 8);
    expect((s.ultRuns ?? []).some((r) => r.kind === 'fullSeason')).toBe(false);
  });

  it('봇: 싸움이 벌어지면 아군 전열 바로 뒤에 심는다. 싸움이 없으면 (가득 차지 않았을 때) 심지 않는다', () => {
    const { s, ctx, at } = setup();
    const us: UnitState[] = [0, 1, 2].map((i) => mine(s, at.x, at.y - 40 + i * 40));
    mstate(s).seedCharges = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    for (let i = 0; i < 4; i++) foe(s, at.x + 200, at.y - 30 + i * 20);
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    const [p] = plantsOf(s, 'player');
    expect(p.pos.x).toBeLessThan(us[0].pos.x);
    expect(p.pos.x).toBeGreaterThan(us[0].pos.x - 150);
    // 거름 주기 봇: 싸움 곁 싹에 준다
    const sk = skillById.get('ru_compost')!;
    expect(planSkill(sk, us, s.units.filter((u) => u.side === 'enemy'), [at], s)).toBeTruthy();
  });

  it('부관 스킬 씨앗 한 줌: 다른 사령관이 주력이어도 싹이 돋고 자란다', () => {
    const { s, ctx, at } = setup(10, 'grida', 'ruen');
    s.resources.ether = 500;
    const slot = slotOf(s, 'ru_deputySeed');
    expect(slot).toBeGreaterThanOrEqual(0);
    expect(castSkill(s, ctx, slot, at, 0).ok).toBe(true);
    run(s, ctx, 10.5);
    const [p] = plantsOf(s, 'player');
    expect(p.defId).toBe('ru_bush');
  });

  it('장치 안내: 모이는 중 · 심을 준비', () => {
    const { s } = setup();
    const k0 = mechanicHint(s)?.key;
    mstate(s).seedCharges = 1;
    const k1 = mechanicHint(s)?.key;
    expect(k0).toBeTruthy();
    expect(k1).toBeTruthy();
    expect(k0).not.toBe(k1);
  });
});
