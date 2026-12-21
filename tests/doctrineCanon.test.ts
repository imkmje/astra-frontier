/* 카논 교리 — 접근 금지 · 공범 처벌 · 즉결 심판. 교리가 없으면 기록 보존과 평범한 판결 기입 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { killUnit } from '../src/engine/combat';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { keyedBuff } from '../src/engine/fear';
import { addEvidence, markOf, verdictCharges } from '../src/engine/verdict';
import { ACC_PART, AUTO_GAP, AUTO_MAX, AUTO_PCT, HOLD_SLOW, cnDoctrine } from '../src/engine/canonDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'canon', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#e8d39a', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const still = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'cn_warden') => still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
/** 맞아도 버티는 적. moving 이면 걷고 칠 수 있다 */
const foe = (s: BattleState, x: number, y: number, hp = 5000, moving = false) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, ...(moving ? [] : [{ stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }, { stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }])]);
  u.hp = u.stats.maxHp; u.stats.armor = 0;
  return u;
};
const mark = (s: BattleState, ctx: Ctx, u: UnitState) => {
  mstate(s).verdictCharges = Math.max(1, verdictCharges(s));
  expect(useMechanicAt(s, ctx, u.pos).ok).toBe(true);
  expect(markOf(s, u)).toBeTruthy();
};
const lost = (u: UnitState) => (u.stats.maxHp - u.hp) / u.stats.maxHp;

describe('카논 교리', () => {
  it('교리 없음: 판결 25%, 곁의 적은 다치지 않고 느려지지 않는다. 기록 보존이 충전을 돌려준다', () => {
    const { s, ctx, at } = setup();
    expect(cnDoctrine(s)).toBeNull();
    mine(s, at.x, at.y);
    const t = foe(s, at.x + 200, at.y, 5000, true);
    const n = foe(s, at.x + 240, at.y + 30);
    const sp = t.stats.moveSpeed;
    mark(s, ctx, t);
    run(s, ctx, 0.5);
    expect(t.stats.moveSpeed).toBeCloseTo(sp, 3);
    run(s, ctx, 10);
    expect(lost(t)).toBeGreaterThan(0.24);
    expect(n.hp).toBe(n.stats.maxHp);
    mstate(s).charge = 0; mstate(s).verdictCharges = 0;
    killUnit(s, ctx, t);
    expect(mstate(s).charge).toBeGreaterThan(0.25);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(cnDoctrine(setup('cn_docEvidence', 14).s)).toBeNull();
  });

  it('접근 금지: 기입된 적은 느려지고 약해진다(옮겨 가도). 내려지는 판결은 15%. 기록 보존 없음', () => {
    const { s, ctx, at } = setup('cn_docSevere');
    expect(cnDoctrine(s)).toBe('hold');
    mine(s, at.x, at.y);
    const t = foe(s, at.x + 200, at.y, 5000, true);
    const sp = t.stats.moveSpeed, atk = t.stats.attackDamage;
    mark(s, ctx, t);
    run(s, ctx, 0.5);
    expect(t.stats.moveSpeed / sp).toBeCloseTo(1 - HOLD_SLOW, 2);
    expect(t.stats.attackDamage).toBeLessThan(atk);
    run(s, ctx, 10);
    expect(lost(t)).toBeGreaterThan(0.14);
    expect(lost(t)).toBeLessThan(0.2);
    run(s, ctx, 1);
    expect(t.stats.moveSpeed).toBeCloseTo(sp, 3);
    // 옮겨 간 판결도 붙잡는다
    const a = foe(s, at.x + 200, at.y + 40, 300, true);
    const b = foe(s, at.x + 230, at.y + 40, 5000, true);
    const sb = b.stats.moveSpeed;
    mark(s, ctx, a);
    killUnit(s, ctx, a);
    expect(markOf(s, b)?.hold).toBe(true);
    run(s, ctx, 0.5);
    expect(b.stats.moveSpeed).toBeLessThan(sb);
    run(s, ctx, 10);
    mstate(s).charge = 0; mstate(s).verdictCharges = 0;
    killUnit(s, ctx, b);
    expect(mstate(s).charge).toBe(0); // 기록 보존 없음
  });

  it('공범 처벌: 판결이 내려지면 곁의 적도 절반을 받는다. 충전은 느리다', () => {
    const { s, ctx, at } = setup('cn_docSwift');
    const base = setup();
    expect(cnDoctrine(s)).toBe('accomplice');
    mine(s, at.x, at.y);
    const t = foe(s, at.x + 200, at.y);
    const n = foe(s, at.x + 260, at.y + 40);
    const far = foe(s, at.x + 600, at.y);
    mark(s, ctx, t);
    run(s, ctx, 10.2);
    expect(lost(t)).toBeGreaterThan(0.24);
    expect(lost(n)).toBeCloseTo(0.25 * ACC_PART, 2);
    expect(far.hp).toBe(far.stats.maxHp);
    expect(s.docTally?.accomplice).toBe(1);
    // 충전 20% 느림
    mstate(s).verdictCharges = 0; mstate(s).charge = 0;
    mstate(base.s).verdictCharges = 0; mstate(base.s).charge = 0;
    run(s, ctx, 5); run(base.s, base.ctx, 5);
    expect(mstate(s).charge / mstate(base.s).charge).toBeCloseTo(0.8, 1);
  });

  it('공범 처벌: 봇은 뭉친 적 쪽에 판결을 쓴다', () => {
    const { s, ctx, at } = setup('cn_docSwift');
    mine(s, at.x, at.y);
    foe(s, at.x + 150, at.y - 200, 6000); // 혼자 있는 큰 적
    const c = foe(s, at.x + 150, at.y + 200, 4000);
    for (let i = 0; i < 4; i++) foe(s, at.x + 180 + i * 20, at.y + 230, 4000);
    mstate(s).verdictCharges = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    const marked = s.units.find((u) => markOf(s, u))!;
    expect(Math.abs(marked.pos.y - c.pos.y)).toBeLessThan(60);
  });

  it('즉결 심판: 손으로 쓸 수 없고 충전이 모이지 않는다. 증거 5겹 적에게 8초마다 하나씩(둘까지) 저절로 기입되어 6초 뒤 15%', () => {
    const { s, ctx, at } = setup('cn_docEvidence');
    expect(cnDoctrine(s)).toBe('auto');
    mine(s, at.x, at.y);
    const foes = [0, 1, 2, 3].map((i) => foe(s, at.x + 200 + i * 25, at.y));
    run(s, ctx, 25);
    expect(verdictCharges(s)).toBe(0);
    mstate(s).verdictCharges = 1;
    expect(useMechanicAt(s, ctx, foes[0].pos).ok).toBe(false);
    for (const f of foes.slice(0, 3)) addEvidence(s, f, 5);
    foes[3].evidence = { n: 4, at: s.time };
    run(s, ctx, 0.5);
    expect(foes.filter((f) => markOf(s, f)?.auto)).toHaveLength(1);
    run(s, ctx, AUTO_GAP - 2);
    for (const f of foes.slice(0, 3)) if (f.hp === f.stats.maxHp) addEvidence(s, f, 5); // 증거는 8초면 사라진다
    run(s, ctx, 2);
    // 첫 판결은 6초 만에 내려졌고, 8초 뒤 둘째가 기입된다 (한 번에 AUTO_MAX 개를 넘지 않는다)
    expect(foes.filter((f) => markOf(s, f)?.auto).length).toBeLessThanOrEqual(AUTO_MAX);
    expect(markOf(s, foes[3])).toBeUndefined();
    const hit = foes.filter((f) => f.hp < f.stats.maxHp);
    expect(hit.length).toBeGreaterThanOrEqual(1);
    // 증거 몫 없이 15%
    expect(lost(hit[0])).toBeCloseTo(AUTO_PCT, 2);
    expect(s.docTally?.auto).toBe(2);
  });

});
