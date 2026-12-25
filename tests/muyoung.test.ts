/** 5.113 무영 (망령 · 탈춤꾼): 탈 바꾸기 · 신명 · 교리 셋 · 맴돌기 · 탈 던지기 · 추임새 · 탈놀이 한마당 · 부관 */
import { describe, expect, it } from 'vitest';
import { commanderById, missions, skillById, unitById } from '../src/data/registry';
import { startEffect } from '../src/engine/effects';
import { keyedBuff } from '../src/engine/fear';
import { heroUnit } from '../src/engine/hero';
import { BLACK, DOUBLE, MU_HERO, ONE, RED, WHITE, changeMask, maskOf, wornMul } from '../src/engine/masks';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, canUlt, castUlt } from '../src/engine/ultimate';
import type { BattleCtx, BattleState } from '../src/engine/types';

function battle(doctrineId?: string, main = 'muyoung', level = 20) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: main, deputyId: 'dp_hana', doctrineId }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy' && u.defId === MU_HERO);
  s.auto.produceSet = []; s.auto.skillSet = [];
  const h = heroUnit(s)!; if (h) { h.order = { type: 'idle' }; keyedBuff(s, h, 'quiet', 1e6, [{ stat: 'attackRange', op: 'mul', value: -0.99 }]); }
  return { s, ctx, h };
}
const foe = (s: BattleState, x: number, y: number, hp = 5000) => {
  const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, e, 'still', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'maxHp', op: 'add', value: hp - e.stats.maxHp }]);
  e.hp = e.stats.maxHp; return e;
};
const mate = (s: BattleState, x: number, y: number) => { const u = spawnUnit(s, 'mu_drum', 'player', 'player', { x, y }, { type: 'idle' })!; keyedBuff(s, u, 'quiet', 1e6, [{ stat: 'attackRange', op: 'mul', value: -0.99 }]); return u; };
const run = (s: BattleState, ctx: BattleCtx, sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
const turn = (s: BattleState, ctx: BattleCtx) => { mstate(s, 'player').charge = 1; return changeMask(s, ctx); };

describe('무영 자료', () => {
  it('망령의 영웅형이고 스킬 셋·교리 셋·궁극기를 갖췄다', () => {
    const c = commanderById.get('muyoung')!;
    expect(c.origin).toBe('잔향'); expect(c.hero!.unit.id).toBe(MU_HERO);
    expect(c.skills).toHaveLength(3); expect(c.doctrines!.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const u of c.units) expect(unitById.get(u.id)).toBeTruthy();
  });
});

describe('탈 바꾸기', () => {
  it('붉은 탈 → 검은 탈 → 흰 탈 → 붉은 탈로 돌고, 덜 찼으면 못 바꾼다', () => {
    const { s, ctx } = battle();
    expect(maskOf(s).face).toBe(RED);
    mstate(s, 'player').charge = 1;
    expect(useMechanicAt(s, ctx, { x: 0, y: 0 })).toMatchObject({ ok: true });
    expect(maskOf(s).face).toBe(BLACK);
    expect(changeMask(s, ctx)).toMatchObject({ ok: false, reason: 'charge' });
    turn(s, ctx); expect(maskOf(s).face).toBe(WHITE);
    turn(s, ctx); expect(maskOf(s).face).toBe(RED);
  });
  it('8초에 한 번 찬다', () => {
    const { s, ctx } = battle(); turn(s, ctx);
    run(s, ctx, 7.5); expect(mstate(s, 'player').charge).toBeLessThan(1);
    run(s, ctx, 0.8); expect(mstate(s, 'player').charge).toBe(1);
  });
  it('쓴 탈에 따라 곁의 아군이 공격력·방어·회복을 받고, 멀면 못 받는다', () => {
    const { s, ctx, h } = battle();
    const near = mate(s, h.pos.x + 60, h.pos.y), far = mate(s, h.pos.x + 700, h.pos.y); near.hp = far.hp = 300;
    run(s, ctx, 0.5);
    expect(near.stats.attackDamage / far.stats.attackDamage).toBeCloseTo(1.16, 2);
    turn(s, ctx); run(s, ctx, 0.6);
    expect(near.stats.attackDamage).toBeCloseTo(far.stats.attackDamage, 3);
    expect(near.stats.damageTaken / far.stats.damageTaken).toBeCloseTo(0.84, 2);
    turn(s, ctx); const hp = near.hp; run(s, ctx, 2);
    expect(near.hp).toBeGreaterThan(hp + near.stats.maxHp * 0.015);
    expect(near.stats.damageTaken).toBeCloseTo(far.stats.damageTaken, 3);
  });
  it('바꾸는 순간 새 탈이 울린다: 검은 탈은 멈칫, 흰 탈은 회복, 붉은 탈은 피해', () => {
    const { s, ctx, h } = battle(), e = foe(s, h.pos.x + 80, h.pos.y), u = mate(s, h.pos.x - 60, h.pos.y); u.hp = 200;
    turn(s, ctx); expect(e.slowFactor).toBe(0); expect(e.slowUntil - s.time).toBeCloseTo(1.3, 1); expect(e.hp).toBe(e.stats.maxHp);
    turn(s, ctx); expect(u.hp).toBeGreaterThan(200 + u.stats.maxHp * 0.05);
    turn(s, ctx); expect(e.stats.maxHp - e.hp).toBeGreaterThan(80);
  });
});

describe('신명', () => {
  it('바꿀 때마다 올라 빨라지고, 14초 동안 안 바꾸면 식는다', () => {
    const { s, ctx, h } = battle(), slow = h.stats.attackCooldown;
    for (let i = 0; i < 8; i++) turn(s, ctx);
    expect(maskOf(s).spirit).toBe(6); expect(h.stats.attackCooldown).toBeLessThan(slow * 0.75);
    run(s, ctx, 14.3);
    expect(maskOf(s).spirit).toBe(0); expect(h.stats.attackCooldown).toBeCloseTo(slow, 3);
  });
});

describe('교리', () => {
  it('한 탈: 오래 쓸수록 세지고 바꾸면 처음부터. 신명은 없다', () => {
    const { s, ctx, h } = battle('mu_docOne'), u = mate(s, h.pos.x + 60, h.pos.y);
    run(s, ctx, 0.5); const a = u.stats.attackDamage;
    run(s, ctx, ONE.every * 8);
    expect(wornMul(s)).toBeCloseTo(1 + ONE.max, 3); expect(u.stats.attackDamage).toBeGreaterThan(a * 1.1);
    turn(s, ctx); expect(wornMul(s)).toBe(1); expect(maskOf(s).spirit).toBe(0);
  });
  it('잦은가락: 두 배 가까이 빨리 찬다', () => {
    const { s, ctx } = battle('mu_docQuick'); turn(s, ctx);
    run(s, ctx, 4.7); expect(mstate(s, 'player').charge).toBe(1);
  });
  it('겹탈: 바로 전 탈의 기운이 남는다', () => {
    const { s, ctx, h } = battle('mu_docDouble'), u = mate(s, h.pos.x + 60, h.pos.y), far = mate(s, h.pos.x + 700, h.pos.y);
    turn(s, ctx); run(s, ctx, 0.6);
    expect(u.stats.attackDamage / far.stats.attackDamage).toBeCloseTo(1 + 0.16 * DOUBLE, 2);
    expect(u.stats.damageTaken / far.stats.damageTaken).toBeCloseTo(0.84, 1);
  });
});

describe('스킬', () => {
  it('맴돌기: 3초 동안 무영을 따라다니며 때린다', () => {
    const { s, ctx, h } = battle(), e = foe(s, h.pos.x + 90, h.pos.y);
    startEffect(s, skillById.get('mu_whirl')!.effects[0], 'player', h.pos, 0, 1, 'mu_whirl');
    run(s, ctx, 0.2); expect(mstate(s, 'player').whirl).toBeTruthy();
    h.pos.x += 60; const lost = e.stats.maxHp - e.hp; run(s, ctx, 1); expect(e.stats.maxHp - e.hp).toBeGreaterThan(lost);
    run(s, ctx, 2.2); expect(mstate(s, 'player').whirl).toBeUndefined();
    expect(e.stats.maxHp - e.hp).toBeGreaterThan(150);
  });
  it('탈 던지기: 지금 쓴 탈에 따라 달라진다', () => {
    const { s, ctx, h } = battle(), at = { x: h.pos.x + 300, y: h.pos.y }, e = foe(s, at.x, at.y), u = mate(s, at.x + 30, at.y); u.hp = 200;
    const toss = () => { startEffect(s, skillById.get('mu_toss')!.effects[0], 'player', at, 0, 1, 'mu_toss'); run(s, ctx, 0.1); };
    toss(); expect(e.hp).toBeLessThan(e.stats.maxHp - 100); expect(u.hp).toBeLessThan(250);
    const hp = e.hp; turn(s, ctx); toss(); expect(e.hp).toBe(hp); expect(e.slowFactor).toBe(0);
    turn(s, ctx); toss(); expect(u.hp).toBeGreaterThan(200 + u.stats.maxHp * 0.14);
  });
  it('추임새: 탈 바꾸기가 바로 차고 신명이 2 오른다', () => {
    const { s, ctx, h } = battle(); turn(s, ctx);
    startEffect(s, skillById.get('mu_cheer')!.effects[0], 'player', h.pos, 0, 1, 'mu_cheer'); run(s, ctx, 0.1);
    expect(mstate(s, 'player').charge).toBe(1); expect(maskOf(s).spirit).toBe(3);
  });
  it('부관 「빌려 쓴 탈」: 무영이 없어도 피해·멈칫·회복을 함께 준다', () => {
    const { s, ctx } = battle(undefined, 'kaya'), at = { x: 700, y: 400 }, e = foe(s, at.x, at.y), u = mate(s, at.x + 30, at.y); u.hp = 200;
    startEffect(s, commanderById.get('muyoung')!.deputy.skill.effects[0], 'player', at, 0, 1, 'mu_deputyToss'); run(s, ctx, 0.1);
    expect(e.hp).toBeLessThan(e.stats.maxHp); expect(e.slowFactor).toBe(0); expect(u.hp).toBeGreaterThan(200 + u.stats.maxHp * 0.09);
  });
});

describe('탈놀이 한마당', () => {
  it('9초 동안 세 기운을 함께 주고 탈이 차례로 울린다. 무영이 쓰러져도 이어진다', () => {
    const { s, ctx, h } = battle(undefined, 'muyoung', Math.max(20, ULT_UNLOCK)); s.ult!.player!.charge = 1;
    const e = foe(s, h.pos.x + 200, h.pos.y, 90000), u = mate(s, h.pos.x + 250, h.pos.y), far = mate(s, h.pos.x + 900, h.pos.y); u.hp = 200;
    expect(canUlt(s, 'player').ok).toBe(true); expect(castUlt(s, ctx, 'player', h.pos).ok).toBe(true); step(s, ctx);
    run(s, ctx, 0.5);
    expect(u.stats.attackDamage / far.stats.attackDamage).toBeGreaterThan(1.12); expect(u.stats.damageTaken).toBeLessThan(far.stats.damageTaken * 0.88);
    run(s, ctx, 2); h.hp = 0; run(s, ctx, 3);
    expect(s.ultRuns?.some((r) => r.kind === 'maskStage')).toBe(true);
    expect(e.hp).toBeLessThan(e.stats.maxHp - 200); expect(u.hp).toBeGreaterThan(330);
    run(s, ctx, 4.2); expect(s.ultRuns?.some((r) => r.kind === 'maskStage') ?? false).toBe(false);
  });
});

describe('컴퓨터', () => {
  it('적이 곁에 있으면 차는 대로 바꾼다', () => {
    const { s, ctx, h } = battle(); mstate(s, 'player').charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    foe(s, h.pos.x + 150, h.pos.y);
    expect(planMechanic(s, ctx, 'player')).toBe(true); expect(maskOf(s).face).toBe(BLACK);
  });
});
