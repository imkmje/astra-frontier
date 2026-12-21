/* 5.31: 카논 (천인 · 율법 서기관) — 판결 기입 · 기록 보존 · 판결문 낭독 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit, killUnit } from '../src/engine/combat';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { addEvidence, evidenceStacks, markOf, verdictCharges } from '../src/engine/verdict';
import { startEffect } from '../src/engine/effects';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, main = 'canon', deputyId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId, allyId: undefined } as never,
    theme: { player: '#e8d39a', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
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
const mine = (s: BattleState, x: number, y: number, id = 'cn_warden') => still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const boss = (s: BattleState, x: number, y: number) => still(s, spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!);
/** 판결 하나를 모아 두고 그 적에게 기입한다 */
const mark = (s: BattleState, ctx: Ctx, u: UnitState) => {
  mstate(s).verdictCharges = Math.max(1, verdictCharges(s));
  const r = useMechanicAt(s, ctx, u.pos);
  expect(r.ok).toBe(true);
  expect(markOf(s, u)).toBeTruthy();
};

describe('카논 (5.31)', () => {
  it('데이터: 천인 기원, 순서 42, 병력 셋, 판결 기입, 판결문 낭독', () => {
    const c = commanderById.get('canon')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['카논', '율법 서기관', '천인', 42]);
    expect(c.units.map((u) => [u.id, u.cost.alloy, u.cost.ether, u.unlockLevel])).toEqual([
      ['cn_scribe', 90, 0, 1], ['cn_warden', 150, 10, 1], ['cn_reader', 180, 60, 3]]);
    const m = c.mechanic!;
    if (m.type !== 'verdict') throw new Error('mech');
    expect([m.recharge, m.maxCharges, m.duration, m.vuln, m.pct, m.bossPct, m.evidencePer, m.evidenceMax, m.transferRadius]).toEqual([20, 2, 10, 0.2, 0.25, 0.12, 0.02, 5, 300]);
    expect(c.ultimate?.special?.kind).toBe('verdictReading');
    expect(c.skills.map((k) => [k.id, k.cooldown, k.etherCost, k.unlockLevel])).toEqual([
      ['cn_evidence', 18, 15, 1], ['cn_noTolerance', 26, 25, 3], ['cn_sign', 35, 30, 4]]);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(c.levels.slice(0, 10).map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('기입된 적은 받는 피해 +20%', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    const a = foe(s, at.x + 200, at.y), b = foe(s, at.x + 200, at.y + 300);
    mark(s, ctx, a);
    damageUnit(s, ctx, a, 100, null, 999);
    damageUnit(s, ctx, b, 100, null, 999);
    const da = a.stats.maxHp - a.hp, db = b.stats.maxHp - b.hp;
    expect(db).toBeGreaterThan(0);
    expect(da / db).toBeCloseTo(1.2, 3);
  });

  it('10초 뒤 판결: 최대 체력 25% (보스 12%), 보호막 무시', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    const a = foe(s, at.x + 200, at.y);
    keyedBuff(s, a, 'sh', 1e6, [{ stat: 'maxShield', op: 'add', value: 800 }]);
    a.shield = 800;
    const B = boss(s, at.x + 250, at.y + 250);
    const bossHp = B.hp;
    mark(s, ctx, a);
    mark(s, ctx, B);
    run(s, ctx, 9.5);
    expect(a.hp).toBe(a.stats.maxHp);
    run(s, ctx, 0.7);
    expect(markOf(s, a)).toBeUndefined();
    expect(a.stats.maxHp - a.hp).toBeCloseTo(a.stats.maxHp * 0.25, 0);
    expect(a.shield).toBe(800);
    expect(bossHp - B.hp).toBeCloseTo(B.stats.maxHp * 0.12, -1);
    expect(s.verdictHits?.length).toBe(2);
  });

  it('증거: 겹마다 +2%p, 5겹까지, 보스는 절반, 판결이 내려지면 다 쓴다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    const a = foe(s, at.x + 200, at.y), b = foe(s, at.x + 200, at.y + 200);
    const B = boss(s, at.x + 300, at.y - 250);
    const bossHp = B.hp;
    mark(s, ctx, a); mark(s, ctx, b); mark(s, ctx, B);
    // 증거는 8초면 사라지니 판결 5초 전에 쌓는다
    run(s, ctx, 5);
    addEvidence(s, a, 3);
    addEvidence(s, b, 4); addEvidence(s, b, 5);
    addEvidence(s, B, 4);
    expect(evidenceStacks(s, b)).toBe(5);
    run(s, ctx, 5.2);
    expect(a.stats.maxHp - a.hp).toBeCloseTo(a.stats.maxHp * 0.31, 0);
    expect(b.stats.maxHp - b.hp).toBeCloseTo(b.stats.maxHp * 0.35, 0);
    expect(bossHp - B.hp).toBeCloseTo(B.stats.maxHp * 0.16, -1);
    expect(evidenceStacks(s, a)).toBe(0);
  });

  it('봉인 서기 탄이 증거를 쌓는다', () => {
    const { s, ctx, at } = setup();
    const sc = spawnUnit(s, 'cn_scribe', 'player', 'player', { x: at.x, y: at.y }, { type: 'idle' })!;
    keyedBuff(s, sc, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }]);
    const e = foe(s, at.x + 150, at.y);
    run(s, ctx, 3);
    expect(evidenceStacks(s, e)).toBeGreaterThanOrEqual(1);
  });

  it('판결이 내려지기 전에 쓰러지면 곁(300)의 가장 가까운 다른 적에게 남은 시간째 옮겨 간다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    const a = foe(s, at.x + 200, at.y);
    const near = foe(s, at.x + 400, at.y);
    const far = foe(s, at.x + 200, at.y + 420);
    mark(s, ctx, a);
    const until = markOf(s, a)!.until;
    run(s, ctx, 3);
    killUnit(s, ctx, a);
    const mk = markOf(s, near);
    expect(mk).toBeTruthy();
    expect(mk!.until).toBeCloseTo(until, 5);
    expect(mk!.moved).toBeTruthy();
    expect(markOf(s, far)).toBeUndefined();
    run(s, ctx, 7.3);
    expect(near.stats.maxHp - near.hp).toBeCloseTo(near.stats.maxHp * 0.25, 0);
  });

  it('충전: 20초에 하나, 둘까지 모아 둔다. 적마다 판결은 하나', () => {
    const { s, ctx, at } = setup(1);
    mine(s, at.x, at.y);
    const a = foe(s, at.x + 200, at.y), b = foe(s, at.x + 200, at.y + 200);
    mstate(s).verdictCharges = 0; mstate(s).charge = 0;
    run(s, ctx, 19.5);
    expect(verdictCharges(s)).toBe(0);
    run(s, ctx, 1);
    expect(verdictCharges(s)).toBe(1);
    run(s, ctx, 20);
    expect(verdictCharges(s)).toBe(2);
    run(s, ctx, 30);
    expect(verdictCharges(s)).toBe(2);
    expect(useMechanicAt(s, ctx, a.pos).ok).toBe(true);
    expect(verdictCharges(s)).toBe(1);
    // 같은 적에게 다시는 안 된다 (곁에 다른 적이 없으면)
    expect(useMechanicAt(s, ctx, a.pos).ok).toBe(false);
    expect(useMechanicAt(s, ctx, b.pos).ok).toBe(true);
    expect(verdictCharges(s)).toBe(0);
    expect(useMechanicAt(s, ctx, { x: at.x + 200, y: at.y - 200 }).ok).toBe(false);
    // 아군 곁 650 밖은 안 된다
    mstate(s).verdictCharges = 1;
    const out = foe(s, at.x + 1400, at.y + 900);
    expect(useMechanicAt(s, ctx, out.pos).ok).toBe(false);
  });

  it('기록 보존: 판결이 내려진 뒤 5초 안에 쓰러지면 충전 30%를 돌려받는다 (6초 뒤면 없음)', () => {
    const { s, ctx, at } = setup(5);
    mine(s, at.x, at.y);
    const a = foe(s, at.x + 200, at.y), b = foe(s, at.x + 200, at.y + 250);
    mstate(s).verdictCharges = 2;
    expect(useMechanicAt(s, ctx, a.pos).ok).toBe(true);
    expect(useMechanicAt(s, ctx, b.pos).ok).toBe(true);
    run(s, ctx, 10.2);
    expect(a.verdictAt).toBeDefined();
    run(s, ctx, 2);
    const c0 = mstate(s).charge;
    killUnit(s, ctx, a);
    expect(mstate(s).charge - c0).toBeCloseTo(0.3, 5);
    run(s, ctx, 4);
    const c1 = mstate(s).charge;
    killUnit(s, ctx, b);
    expect(mstate(s).charge).toBeCloseTo(c1, 5);
    expect(mstate(s).verdictKills).toBe(1);
  });

  it('궁극기 판결문 낭독: 8초 뒤 30%(보스 12%), 체력 30% 아래로 남으면 쓰러진다 (보스·정예 제외)', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    mine(s, at.x - 200, at.y);
    const full = foe(s, at.x + 200, at.y);
    const low = foe(s, at.x + 300, at.y + 100);
    const elite = foe(s, at.x + 300, at.y - 100);
    elite.elite = true;
    low.hp = low.stats.maxHp * 0.45; elite.hp = elite.stats.maxHp * 0.45;
    const B = boss(s, at.x + 500, at.y);
    const bossHp = B.hp;
    const outside = foe(s, at.x + 1200, at.y);
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at, 0).ok).toBe(true);
    expect(markOf(s, full)?.ult).toBe(true);
    expect(markOf(s, B)).toBeTruthy();
    expect(markOf(s, outside)).toBeUndefined();
    expect(s.verdictReading).toBeTruthy();
    run(s, ctx, 7.6);
    expect(full.hp).toBe(full.stats.maxHp);
    run(s, ctx, 0.7);
    expect(full.stats.maxHp - full.hp).toBeCloseTo(full.stats.maxHp * 0.3, 0);
    expect(low.hp).toBeLessThanOrEqual(0);
    expect(elite.hp).toBeGreaterThan(0);
    expect(elite.hp).toBeCloseTo(elite.stats.maxHp * 0.15, 0);
    expect(bossHp - B.hp).toBeCloseTo(B.stats.maxHp * 0.12, -1);
    expect(B.hp).toBeGreaterThan(0);
    // 낭독 판결은 기록 보존을 돌려주지 않는다
    expect(mstate(s).verdictKills ?? 0).toBe(0);
  });

  it('인장 수호자는 기입된 적이 곁에 있으면 덜 맞고, 낭독 사제는 둘레 공격력을 올린다', () => {
    const { s, ctx, at } = setup();
    const w = mine(s, at.x, at.y);
    const r = mine(s, at.x - 60, at.y, 'cn_reader');
    const sc = spawnUnit(s, 'cn_scribe', 'player', 'player', { x: at.x - 120, y: at.y }, { type: 'idle' })!;
    keyedBuff(s, sc, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }]);
    const e = foe(s, at.x + 200, at.y);
    run(s, ctx, 0.5);
    const dt0 = w.stats.damageTaken, atk0 = sc.stats.attackDamage;
    mark(s, ctx, e);
    run(s, ctx, 0.5);
    expect(w.stats.damageTaken).toBeCloseTo(dt0 * 0.85, 3);
    expect(sc.stats.attackDamage).toBeGreaterThan(atk0 * 1.1);
    void r;
  });

  it('스킬: 증거 제출은 3겹, 묵인 불가는 보호막을 걷는다, 서명은 받는 피해 -30%', () => {
    const { s, ctx, at } = setup();
    const c = commanderById.get('canon')!;
    const sk = (id: string) => c.skills.find((k) => k.id === id)!;
    const e = foe(s, at.x + 900, at.y);
    for (const fx of sk('cn_evidence').effects) startEffect(s, fx, 'player', e.pos, 0, 1, 'cn_evidence');
    run(s, ctx, 0.2);
    expect(evidenceStacks(s, e)).toBe(3);
    expect(e.hp).toBeLessThan(e.stats.maxHp);
    const f = foe(s, at.x + 100, at.y - 700);
    f.shield = 300;
    for (const fx of sk('cn_noTolerance').effects) startEffect(s, fx, 'player', f.pos, 0, 1, 'cn_noTolerance');
    run(s, ctx, 0.3);
    expect(f.shield ?? 0).toBe(0);
    const u = mine(s, at.x, at.y + 600);
    const dt0 = u.stats.damageTaken;
    startEffect(s, sk('cn_sign').effects[0], 'player', u.pos, 0, 1, 'cn_sign');
    run(s, ctx, 0.2);
    expect(u.stats.damageTaken).toBeCloseTo(dt0 * 0.7, 3);
  });

  it('봇: 판결이 있으면 가장 단단한(최대 체력 큰) 보스 아닌 적에게 쓴다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    const small = foe(s, at.x + 200, at.y, 3000);
    const big = foe(s, at.x + 250, at.y + 150, 9000);
    const B = boss(s, at.x + 300, at.y - 200);
    mstate(s).verdictCharges = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(markOf(s, big)).toBeTruthy();
    expect(markOf(s, small)).toBeUndefined();
    expect(markOf(s, B)).toBeUndefined();
    // 판결이 없으면 쓰지 않는다
    expect(planMechanic(s, ctx, 'player')).toBe(false);
  });

  it('봇: 곁에 보스뿐이면 보스에게 쓴다', () => {
    const { s: s2, ctx: c2, at: a2 } = setup();
    mine(s2, a2.x, a2.y);
    const B = boss(s2, a2.x + 300, a2.y);
    mstate(s2).verdictCharges = 1;
    expect(planMechanic(s2, c2, 'player')).toBe(true);
    expect(markOf(s2, B)).toBeTruthy();
  });

  it('봇 (5.31.1): 내 기지(700 안)를 치는 적이 있으면 더 단단한 먼 적보다 그쪽을 먼저', () => {
    const { s, ctx, base } = setup();
    const b = base.pos;
    mine(s, b.x + 900, b.y);
    const raider = foe(s, b.x + 500, b.y, 2000);
    const big = foe(s, b.x + 1250, b.y, 9000);
    mstate(s).verdictCharges = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(markOf(s, raider)).toBeTruthy();
    expect(markOf(s, big)).toBeUndefined();
  });

  it('부관: 사본 보관(공격력 +3%)과 약한 증거 제출', () => {
    const { s } = setup(5, 'logan', 'canon');
    expect(s.modifiers.player.some((m) => m.stat === 'attackDamage' && m.value === 0.03)).toBe(true);
    expect(s.skills.some((k) => k.skillId === 'cn_deputyEvidence')).toBe(true);
    const c = commanderById.get('canon')!;
    const dep = c.deputy!.skill.effects.find((x) => x.kind === 'evidence'), main = c.skills[0].effects.find((x) => x.kind === 'evidence');
    if (dep?.kind !== 'evidence' || main?.kind !== 'evidence') throw new Error('effect');
    expect(dep.stacks).toBeLessThan(main.stacks);
    expect(dep.radius).toBeLessThan(main.radius);
  });

  it('조합: 아우레아·엑스마키나(전우), 미로(숙적)', () => {
    expect(pairOf('canon', 'aurea')?.kind).toBe('전우');
    expect(pairOf('exmachina', 'canon')?.kind).toBe('전우');
    expect(pairOf('miro', 'canon')?.kind).toBe('숙적');
  });
});
