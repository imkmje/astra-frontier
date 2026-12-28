/* 5.34: 야누 (위상 · 평행 분대장) — 쌍둥이 짝 · 층 바꾸기(자리·체력 유지) · 숨은 몸 회복 · 한쪽 쓰러짐 · 위상 파열 · 부분 전환 · 피신 · 겹침 · 두 세계의 행군 · AI */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { mstate } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { startEffect } from '../src/engine/effects';
import { layerOf, mainLayer, restRate, shiftMech, shiftWanted, useShift, worldsOf } from '../src/engine/janu';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById, unitById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, main = 'janu') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#7fe9ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at, base };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const still = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
/** 내 쌍둥이 병력 (한 틱 돌려 짝을 붙인다) */
const mine = (s: BattleState, ctx: Ctx, x: number, y: number, id = 'jn_spear') => { const u = still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!); step(s, ctx); return u; };
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const charge = (s: BattleState) => { mstate(s, 'player').charge = 1; };

describe('야누 (5.34)', () => {
  it('데이터: 위상 기원, 순서 45, 병력 셋(짝 셋), 층 바꾸기, 두 세계의 행군, 교리 6·10·15, 부관', () => {
    const c = commanderById.get('janu')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['야누', '평행 분대장', '위상', 45]);
    expect(c.units.map((u) => u.id)).toEqual(['jn_spear', 'jn_shield', 'jn_titan']);
    expect(c.units.map((u) => u.phasePair?.twin)).toEqual(['jn_archer', 'jn_gunner', 'jn_umbra']);
    for (const u of c.units) expect(unitById.get(u.phasePair!.twin)?.phasePair?.twin).toBe(u.id);
    expect(c.units.map((u) => [u.stats.maxHp, u.stats.attackDamage])).toEqual([[400, 18], [850, 16], [1700, 52]]);
    expect(['jn_archer', 'jn_gunner', 'jn_umbra'].map((id) => [unitById.get(id)!.stats.maxHp, unitById.get(id)!.stats.attackDamage, unitById.get(id)!.stats.attackRange]))
      .toEqual([[260, 17, 220], [545, 38, 260], [1160, 26, 200]]);
    const m = c.mechanic!;
    if (m.type !== 'phaseShift') throw new Error('mech');
    expect([m.recharge, m.firstUse, m.hiddenRegen, m.burstRadius, m.burstDamage, m.burstMax]).toEqual([20, 10, 0.03, 80, 20, 3]);
    expect(c.ultimate?.special?.kind).toBe('twoWorlds');
    expect(c.skills.map((k) => k.id)).toEqual(['jn_partial', 'jn_refuge', 'jn_overlap']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(c.deputy?.skill.id).toBe('jn_deputyRefuge');
    expect(pairOf('janu', 'miro')).toBeTruthy();
  });

  it('짝 만들기: 나온 병력마다 숨은 몸(짝 병종, 가득 찬 체력)이 붙는다', () => {
    const { s, ctx, at } = setup();
    const u = mine(s, ctx, at.x, at.y);
    expect(u.twin?.defId).toBe('jn_archer');
    expect(u.twin!.hp).toBe(u.twin!.maxHp);
    expect(u.twin!.maxHp).toBeGreaterThan(150);
    expect(layerOf(u)).toBe('light');
  });

  it('첫 충전은 시작 10초 뒤, 그다음은 20초', () => {
    const { s, ctx } = setup();
    expect(mstate(s, 'player').charge).toBeGreaterThan(0.45);
    run(s, ctx, 9);
    expect(mstate(s, 'player').charge).toBeLessThan(1);
    run(s, ctx, 1.2);
    expect(mstate(s, 'player').charge).toBeGreaterThanOrEqual(1);
    // 쓰고 나면 20초
    charge(s); mstate(s, 'player').charge = 0;
    run(s, ctx, 19);
    expect(mstate(s, 'player').charge).toBeLessThan(1);
  });

  it('층 바꾸기: 자리·방향 그대로, 각자 체력 그대로 (방패병 → 포격수 → 방패병)', () => {
    const { s, ctx, at } = setup();
    const u = mine(s, ctx, at.x, at.y, 'jn_shield');
    u.facing = 1.2;
    u.hp = 300; // 방패병 300/600
    const pos = { ...u.pos };
    charge(s);
    expect(useShift(s, ctx).ok).toBe(true);
    expect(u.defId).toBe('jn_gunner');
    expect(u.pos).toEqual(pos);
    expect(u.facing).toBeCloseTo(1.2);
    expect(u.hp).toBeCloseTo(u.stats.maxHp, 0);
    expect(u.twin).toMatchObject({ defId: 'jn_shield', hp: 300 });
    expect(mainLayer(s)).toBe('shade');
    u.hp = 100;
    charge(s);
    useShift(s, ctx);
    expect(u.defId).toBe('jn_shield');
    expect(u.hp).toBeGreaterThan(299);
    expect(u.twin).toMatchObject({ defId: 'jn_gunner', hp: 100 });
    // 충전이 없으면 못 쓴다
    expect(useShift(s, ctx)).toEqual({ ok: false, reason: 'charge' });
  });

  it('방패병은 받는 피해 -20%, 포격수는 아니다', () => {
    const { s, ctx, at } = setup();
    const u = mine(s, ctx, at.x, at.y, 'jn_shield');
    expect(u.stats.damageTaken ?? 1).toBeLessThan(1);
    charge(s); useShift(s, ctx);
    expect(u.stats.damageTaken ?? 1).toBeCloseTo(1, 2);
  });

  it('숨은 몸은 초당 3% 회복, 전장에 선 몸은 그대로', () => {
    const { s, ctx, at } = setup();
    expect(shiftMech(s, 'player')!.hiddenRegen).toBe(0.03);
    const rate = restRate(s, 'player', shiftMech(s, 'player')!);
    expect(rate).toBeCloseTo(0.03, 3);
    const u = mine(s, ctx, at.x, at.y);
    u.twin!.hp = u.twin!.maxHp * 0.2;
    u.hp = u.stats.maxHp * 0.5;
    run(s, ctx, 5);
    expect(u.twin!.hp / u.twin!.maxHp).toBeCloseTo(0.2 + rate * 5, 1);
    expect(u.hp / u.stats.maxHp).toBeCloseTo(0.5, 2);
  });

  it('한쪽 쓰러짐: 숨은 몸이 그 자리에 나와 계속 싸운다. 둘 다 쓰러져야 끝', () => {
    const { s, ctx, at } = setup();
    const u = mine(s, ctx, at.x, at.y);
    const pos = { ...u.pos };
    u.phaseReadyAt = 1e9; // 위상 회피 (기원 특성) 를 빼고 본다
    damageUnit(s, ctx, u, 9999, null);
    expect(u.hp).toBeGreaterThan(0);
    expect(u.defId).toBe('jn_archer');
    expect(u.pos).toEqual(pos);
    expect(u.twin?.dead).toBe(true);
    // 바꿀 짝이 없다
    charge(s);
    expect(useShift(s, ctx)).toEqual({ ok: false, reason: 'noTarget' });
    run(s, ctx, 0.5);
    u.phaseReadyAt = 1e9;
    damageUnit(s, ctx, u, 9999, null);
    expect(u.hp).toBeLessThanOrEqual(0);
  });

  it('위상 파열: 바꾸는 병력 곁(80) 적에게 20, 같은 적은 한 번에 3번까지', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 5; i++) mine(s, ctx, at.x + i * 4, at.y);
    const near = foe(s, at.x + 40, at.y);
    const far = foe(s, at.x + 200, at.y);
    charge(s);
    expect(useShift(s, ctx)).toEqual({ ok: true, n: 5 });
    // 20 × 3번 (방어력만큼 덜). 다섯 번 다 맞았다면 100 가까이
    const got = near.stats.maxHp - near.hp;
    expect(got).toBeGreaterThan(20 * 3 - 3 * (near.stats.armor + 1));
    expect(got).toBeLessThanOrEqual(60);
    expect(far.hp).toBe(far.stats.maxHp);
  });

  it('부분 전환: 반지름 220 안만 바꾸고 장치 충전은 그대로', () => {
    const { s, ctx, at } = setup();
    const a = mine(s, ctx, at.x, at.y);
    const b = mine(s, ctx, at.x + 150, at.y);
    const c = mine(s, ctx, at.x + 400, at.y);
    mstate(s, 'player').charge = 0.3;
    startEffect(s, { kind: 'layerSwap', radius: 220 }, 'player', { x: at.x, y: at.y }, 0, 1, 'jn_partial');
    step(s, ctx);
    expect([a.defId, b.defId, c.defId]).toEqual(['jn_archer', 'jn_archer', 'jn_spear']);
    expect(mstate(s, 'player').charge).toBeLessThan(0.4);
  });

  it('피신: 체력 40% 아래만 6초 사라져(맞지 않음) 초당 5% 회복, 같은 자리로 돌아온다', () => {
    const { s, ctx, at } = setup();
    const free = (x: number) => { const u = spawnUnit(s, 'jn_shield', 'player', 'player', { x, y: at.y }, { type: 'idle' })!; step(s, ctx); return u; };
    const hurt = free(at.x), fine = free(at.x + 30);
    hurt.hp = hurt.stats.maxHp * 0.2;
    const pos = { ...hurt.pos };
    startEffect(s, { kind: 'refuge', radius: 200, hpBelow: 0.4, duration: 6, regen: 0.05 }, 'player', { x: at.x, y: at.y }, 0, 1, 'jn_refuge');
    step(s, ctx);
    expect(hurt.riftHeld).toBeTruthy();
    expect(fine.riftHeld).toBeFalsy();
    const before = hurt.hp;
    damageUnit(s, ctx, hurt, 50, null);
    expect(hurt.hp).toBeGreaterThanOrEqual(before);
    run(s, ctx, 6.5);
    expect(hurt.riftHeld).toBeFalsy();
    expect(hurt.jnRefuge).toBeUndefined();
    expect(hurt.pos.x).toBeCloseTo(pos.x, 0);
    expect(hurt.pos.y).toBeCloseTo(pos.y, 0);
    expect(hurt.hp / hurt.stats.maxHp).toBeGreaterThan(0.45);
  });

  it('겹침: 반지름 안 쌍둥이가 맞지 않는 그림자로 나온다 (공격력 절반, 최대 12기, 6초)', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 15; i++) mine(s, ctx, at.x + (i % 5) * 20, at.y + Math.floor(i / 5) * 20);
    startEffect(s, { kind: 'overlap', radius: 200, duration: 6, max: 12, damageMul: 0.5 }, 'player', { x: at.x + 40, y: at.y + 20 }, 0, 1, 'jn_overlap');
    step(s, ctx);
    const shadows = s.units.filter((u) => u.echo && u.defId === 'jn_archer' && u.hp > 0);
    expect(shadows.length).toBe(12);
    const ref = unitById.get('jn_archer')!.stats.attackDamage;
    expect(shadows[0].stats.attackDamage).toBeLessThan(ref * 0.6);
    expect(shadows[0].invulnUntil!).toBeGreaterThan(s.time + 5);
    run(s, ctx, 6.5);
    expect(s.units.filter((u) => u.echo && u.defId === 'jn_archer' && u.hp > 0).length).toBe(0);
  });

  it('두 세계의 행군: 쌍둥이가 진짜 병력으로 나온다(최대 40, 맞는다), 공격력 +15%, 끝나면 그때 체력으로 돌아간다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const list: UnitState[] = [];
    for (let i = 0; i < 45; i++) list.push(mine(s, ctx, at.x + (i % 9) * 20, at.y + Math.floor(i / 9) * 20));
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at, 0).ok).toBe(true);
    const r = worldsOf(s, 'player')!;
    expect(r.out.length).toBe(40);
    const twins = s.units.filter((u) => u.jnOutOf !== undefined && u.hp > 0);
    expect(twins.length).toBe(40);
    // 맞는다
    const t0 = twins[0];
    t0.phaseReadyAt = 1e9;
    damageUnit(s, ctx, t0, 50, null);
    expect(t0.hp).toBeLessThan(t0.stats.maxHp);
    const hpLeft = t0.hp;
    const parent = list.find((u) => u.uid === t0.jnOutOf)!;
    // 하나는 쓰러뜨린다
    const t1 = twins[1];
    const p1 = list.find((u) => u.uid === t1.jnOutOf)!;
    t1.phaseReadyAt = 1e9;
    damageUnit(s, ctx, t1, 99999, null);
    run(s, ctx, 0.5);
    expect(list[0].buffs.some((b) => b.key === 'jnWorlds')).toBe(true);
    run(s, ctx, 20);
    expect(s.units.filter((u) => u.jnOutOf !== undefined && u.hp > 0).length).toBe(0);
    expect(parent.twin!.out).toBeUndefined();
    expect(parent.twin!.hp).toBeGreaterThanOrEqual(hpLeft - 1);
    expect(p1.twin!.dead).toBe(true);
  });

  it('AI: 평균 체력이 절반 아래면 바꾸고, 근접 적 앞에서 그늘에 서 있으면 바꾼다', () => {
    const { s, ctx, at } = setup();
    const us = [0, 1, 2].map((i) => mine(s, ctx, at.x + i * 20, at.y));
    expect(shiftWanted(s, 'player')).toBe(false);
    for (const u of us) u.hp = u.stats.maxHp * 0.3;
    expect(shiftWanted(s, 'player')).toBe(true);
    charge(s);
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(us.every((u) => u.defId === 'jn_archer')).toBe(true);
    // 3초 뒤 · 그늘에 서 있는데 근접 적 셋 → 빛으로
    run(s, ctx, 3.2);
    for (const u of us) { u.hp = u.stats.maxHp; u.twin!.hp = u.twin!.maxHp; }
    for (let i = 0; i < 3; i++) foe(s, at.x + 200, at.y + i * 20, 5000, 'en_rammer');
    expect(shiftWanted(s, 'player')).toBe(true);
    expect(shiftMech(s, 'player')).toBeTruthy();
  });

  it('힌트: 충전 중 / 준비', () => {
    const { s, ctx, at } = setup();
    mine(s, ctx, at.x, at.y);
    mstate(s, 'player').charge = 0.5;
    const a = mechanicHint(s)?.key;
    charge(s);
    const b = mechanicHint(s)?.key;
    expect(a).toBeTruthy();
    expect(b).toBeTruthy();
    expect(a).not.toBe(b);
  });
});
