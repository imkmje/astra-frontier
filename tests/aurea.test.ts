/* 5.15: 아우레아 (천인 · 저울지기) — 천칭 · 무게 옮기기 · 공평한 판 · 정산 · 최후의 저울 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicOf, mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { heaviestFoes, LEVELLED_KEY, panFill, pansOf, releaseScales, SCALE_SHIELD_KEY, settleScales } from '../src/engine/aurea';
import { startEffect } from '../src/engine/effects';
import { planSkill } from '../src/engine/autoplay';
import { originModifiers } from '../src/data/origins';
import { pairOf } from '../src/data/pairs';
import { missions, commanders, commanderById, skillById } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, ally?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: ally ? 'logan' : 'aurea', deputyId: undefined, allyId: ally } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 10,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx); // 천칭 접시를 만든다
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
/** 시험 동안 쓰러지지 않게 */
const tough = (s: BattleState, u: UnitState, hp = 5000) => { keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }]); u.hp = u.stats.maxHp; u.shield = 0; return u; };
const idle = { type: 'idle' } as const;

describe('아우레아 (5.15)', () => {
  it('데이터: 천인 기원 일반형, 천칭 장치, 병력 셋, 궁극기는 최후의 저울, 엑스마키나와 전우', () => {
    const c = commanderById.get('aurea')!;
    expect(c.origin).toBe('천인');
    expect(c.hero).toBeUndefined();
    expect(c.title).toBe('저울지기');
    expect(c.order).toBe(36);
    expect(c.mechanic?.type).toBe('scales');
    expect(c.units.map((u) => u.id)).toEqual(['au_weight', 'au_scribe', 'au_lancer']);
    expect(c.units.find((u) => u.id === 'au_lancer')!.tags).toContain('air');
    expect(c.ultimate?.special?.kind).toBe('lastScales');
    expect(commanders.filter((x) => x.order === c.order)).toHaveLength(1);
    // 천인 기원 특성: 부활의 빛 · 성광 · 후광이 병력에 붙는다
    const mods = originModifiers(c);
    expect(mods.map((m) => m.stat).sort()).toEqual(['grace', 'halo', 'revive']);
    expect(pairOf('aurea', 'exmachina')?.kind).toBe('전우');
  });

  it('천칭: 내 병력이 받은 피해는 왼쪽, 내 편이 준 피해는 오른쪽 접시에 쌓이고 2600에서 멈춘다', () => {
    const { s, ctx, at } = setup();
    const me = tough(s, spawnUnit(s, 'au_weight', 'player', 'player', { ...at }, idle)!);
    const foe = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 300, y: at.y }, idle)!, 50000);
    const p = pansOf(s)!;
    expect(p.cap).toBe(2600);
    damageUnit(s, ctx, me, 500, foe.uid);
    expect(p.left).toBeGreaterThan(300);
    expect(p.right).toBe(0);
    const l0 = p.left;
    damageUnit(s, ctx, foe, 800, me.uid);
    expect(p.right).toBeGreaterThan(700);
    expect(p.left).toBe(l0);
    // 스킬처럼 때린 이가 없는 피해도 내 편 몫
    damageUnit(s, ctx, foe, 400, null);
    expect(p.right).toBeGreaterThan(1100);
    for (let i = 0; i < 20; i++) damageUnit(s, ctx, foe, 1000, me.uid);
    expect(p.right).toBe(2600);
    expect(mstate(s).charge).toBe(1);
  });

  it('왼쪽 비우기: 내 병력 모두 최대 체력 25% 회복 + 10% 보호막, 그 뒤 8초 동안 쌓이지 않는다', () => {
    const { s, ctx, at } = setup();
    const a = spawnUnit(s, 'au_weight', 'player', 'player', { ...at }, idle)!;
    const b = spawnUnit(s, 'au_scribe', 'player', 'player', { x: at.x - 400, y: at.y + 200 }, idle)!;
    a.hp = a.stats.maxHp * 0.3; b.hp = b.stats.maxHp * 0.3;
    a.shield = 0; b.shield = 0;
    const p = pansOf(s)!;
    p.left = p.cap;
    expect(releaseScales(s, ctx, 'player', 'right').ok).toBe(false); // 오른쪽은 비어 있다
    const r = releaseScales(s, ctx);
    expect(r.ok && r.left && !r.right).toBe(true);
    expect(a.hp / a.stats.maxHp).toBeCloseTo(0.55, 2);
    expect(b.hp / b.stats.maxHp).toBeCloseTo(0.55, 2);
    expect(a.buffs.some((x) => x.key === SCALE_SHIELD_KEY)).toBe(true);
    expect(a.shield).toBeGreaterThanOrEqual(a.stats.maxHp * 0.1 * 0.99);
    expect(p.left).toBe(0);
    const foe = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 300, y: at.y }, idle)!;
    damageUnit(s, ctx, a, 300, foe.uid);
    expect(p.left).toBe(0); // 흔들리는 동안
    s.time += 8.1;
    damageUnit(s, ctx, a, 100, foe.uid); // 부활의 빛이 걸리지 않을 만큼만
    expect(p.left).toBeGreaterThan(0);
  });

  it('오른쪽 비우기: 최대 체력이 가장 큰 적 셋에게 600, 보스는 70%', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'au_scribe', 'player', 'player', { ...at }, idle);
    const boss = tough(s, spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x + 600, y: at.y }, idle)!, 90000);
    const big = [0, 1].map((i) => tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 500, y: at.y + 80 * i }, idle)!, 20000 + i));
    const small = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 500, y: at.y - 120 }, idle)!, 1000);
    expect(heaviestFoes(s, 3).map((u) => u.uid).sort()).toEqual([boss.uid, ...big.map((u) => u.uid)].sort());
    const hp = (u: UnitState) => u.hp;
    const before = [boss, ...big, small].map(hp);
    pansOf(s)!.right = 2600;
    const r = releaseScales(s, ctx);
    expect(r.ok && r.right).toBe(true);
    const lost = [boss, ...big, small].map((u, i) => before[i] - u.hp);
    // 받는 피해 배율·장갑을 거친 값이라 정확히 600 은 아니다: 보스는 일반 적의 약 70%
    expect(lost[3]).toBe(0);
    expect(lost[1]).toBeGreaterThan(450);
    expect(lost[0] / lost[1]).toBeGreaterThan(0.55);
    expect(lost[0] / lost[1]).toBeLessThan(0.8);
    // 빛으로 준 피해는 다시 오른쪽 접시에 쌓이지 않는다
    expect(pansOf(s)!.right).toBe(0);
  });

  it('저울추 수호기: 곁의 다친 아군이 많을수록 덜 맞는다 (최대 30%)', () => {
    const { s, ctx, at } = setup();
    const w = tough(s, spawnUnit(s, 'au_weight', 'player', 'player', { ...at }, idle)!);
    const hurt = [0, 1, 2].map((i) => spawnUnit(s, 'au_scribe', 'player', 'player', { x: at.x - 60, y: at.y - 60 + i * 50 }, idle)!);
    for (const h of hurt) { h.hp = h.stats.maxHp * 0.3; h.stats.attackDamage = 0; }
    run(s, ctx, 0.6);
    expect(w.weightGuard).toBeCloseTo(0.18, 5);
    w.shield = 0;
    const b0 = w.hp; damageUnit(s, ctx, w, 1000, null); const withGuard = b0 - w.hp;
    for (const h of hurt) h.hp = h.stats.maxHp;
    run(s, ctx, 0.6);
    expect(w.weightGuard).toBeUndefined();
    w.shield = 0;
    const b1 = w.hp; damageUnit(s, ctx, w, 1000, null); const without = b1 - w.hp;
    expect(withGuard / without).toBeCloseTo(0.82, 1);
  });

  it('빛의 서기: 쏠 때마다 곁의 가장 다친 아군 하나를 고친다', () => {
    const { s, ctx, at } = setup();
    const sc = spawnUnit(s, 'au_scribe', 'player', 'player', { ...at }, idle)!;
    const mate = spawnUnit(s, 'au_weight', 'player', 'player', { x: at.x - 50, y: at.y }, idle)!;
    const lessHurt = spawnUnit(s, 'au_weight', 'player', 'player', { x: at.x - 50, y: at.y + 50 }, idle)!;
    mate.hp = mate.stats.maxHp * 0.3; lessHurt.hp = lessHurt.stats.maxHp * 0.6;
    mate.stats.attackDamage = 0; lessHurt.stats.attackDamage = 0;
    tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 150, y: at.y }, idle)!, 50000).stats.attackDamage = 0;
    const m0 = mate.hp, l0 = lessHurt.hp;
    run(s, ctx, 3);
    expect(mate.hp).toBeGreaterThan(m0 + 15);
    expect(lessHurt.hp - l0).toBeLessThan(mate.hp - m0);
    void sc;
  });

  it('무게 옮기기: 구역 안 내 병력의 체력 비율을 고르게 나누고 6% 더', () => {
    const { s, ctx, at } = setup(1);
    const a = spawnUnit(s, 'au_scribe', 'player', 'player', { ...at }, idle)!;
    const b = spawnUnit(s, 'au_weight', 'player', 'player', { x: at.x + 40, y: at.y }, idle)!;
    const far = spawnUnit(s, 'au_scribe', 'player', 'player', { x: at.x + 600, y: at.y }, idle)!;
    a.hp = a.stats.maxHp * 0.1; b.hp = b.stats.maxHp * 0.9; far.hp = far.stats.maxHp * 0.2;
    const f = (a.hp + b.hp) / (a.stats.maxHp + b.stats.maxHp);
    startEffect(s, skillById.get('au_shift')!.effects[0], 'player', at, 0, 1, 'au_shift');
    run(s, ctx, 0.05);
    expect(a.hp / a.stats.maxHp).toBeCloseTo(f + 0.06, 2);
    expect(b.hp / b.stats.maxHp).toBeCloseTo(f + 0.06, 2);
    expect(far.hp / far.stats.maxHp).toBeCloseTo(0.2, 2);
  });

  it('공평한 판: 적의 보호막과 이로운 강화를 걷어 내고, 8초 동안 보호막이 안 차고 12% 더 맞으며 30% 느려진다', () => {
    const { s, ctx, at } = setup(1);
    const e = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { ...at }, idle)!);
    const other = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x, y: at.y + 600 }, idle)!);
    keyedBuff(s, e, 'enrage', 30, [{ stat: 'attackDamage', op: 'mul', value: 0.5 }]);
    keyedBuff(s, e, 'mark', 30, [{ stat: 'damageTaken', op: 'mul', value: 0.1 }]); // 해로운 것은 남긴다
    keyedBuff(s, e, 'shell', 30, [{ stat: 'maxShield', op: 'add', value: 300 }, { stat: 'shieldRegen', op: 'add', value: 50 }]);
    e.shield = 300;
    const atk = e.stats.attackDamage, spd = e.stats.moveSpeed;
    startEffect(s, skillById.get('au_level')!.effects[0], 'player', at, 0, 1, 'au_level');
    run(s, ctx, 0.05);
    expect(e.shield).toBe(0);
    expect(e.buffs.some((b) => b.key === 'enrage' || b.key === 'shell')).toBe(false);
    expect(e.buffs.some((b) => b.key === 'mark')).toBe(true);
    expect(e.buffs.some((b) => b.key === LEVELLED_KEY)).toBe(true);
    expect(e.stats.attackDamage).toBeLessThan(atk);
    expect(e.stats.moveSpeed).toBeCloseTo(spd * 0.7, 1); // 5.197.11 무게에 눌려 느려진다
    expect(e.stats.maxShield ?? 0).toBe(0);
    run(s, ctx, 1);
    expect(e.shield).toBe(0);
    const h0 = e.hp, o0 = other.hp;
    damageUnit(s, ctx, e, 200, null); damageUnit(s, ctx, other, 200, null);
    expect((h0 - e.hp) / (o0 - other.hp)).toBeCloseTo(1.12 * 1.1, 1);
  });

  it('정산: 더 찬 접시를 찬 만큼의 70% 세기로 미리 비운다 (30% 아래면 아무 일 없음)', () => {
    const { s, ctx, at } = setup();
    const a = spawnUnit(s, 'au_weight', 'player', 'player', { ...at }, idle)!;
    a.hp = a.stats.maxHp * 0.2;
    const p = pansOf(s)!;
    p.left = 600; p.right = 300; // 20%
    expect(settleScales(s, ctx, 'player', 0.7, 0.3)).toBeNull();
    p.left = 1300; // 50%
    expect(settleScales(s, ctx, 'player', 0.7, 0.3)).toBe('left');
    // 회복 25% × 0.5 × 0.7 = 8.75%
    expect(a.hp / a.stats.maxHp).toBeCloseTo(0.2875, 3);
    expect(p.left).toBe(0);
    expect(p.right).toBe(300);
    // 스킬 효과로도 (owner 없으면 플레이어)
    p.right = 2400;
    const foe = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 300, y: at.y }, idle)!, 50000);
    const f0 = foe.hp;
    startEffect(s, skillById.get('au_settle')!.effects[0], 'player', at, 0, 1, 'au_settle');
    run(s, ctx, 0.05);
    expect(p.right).toBe(0);
    expect(f0 - foe.hp).toBeGreaterThan(600 * 0.8 * 0.7 * 0.8);
  });

  it('자동 스킬: 정산은 접시가 60% 넘게 찼지만 가득 차지 않았을 때만', () => {
    const { s, at } = setup();
    const mine = [0, 1, 2, 3].map((i) => { const u = spawnUnit(s, 'au_scribe', 'player', 'player', { x: at.x, y: at.y + i * 30 }, idle)!; u.hp = u.stats.maxHp * 0.4; return u; });
    const sk = skillById.get('au_settle')!;
    const p = pansOf(s)!;
    p.left = 1000;
    expect(planSkill(sk, mine, [], [at], s)).toBeNull();
    p.left = 2400;
    expect(planSkill(sk, mine, [], [at], s)).not.toBeNull();
    p.left = 3000;
    expect(planSkill(sk, mine, [], [at], s)).toBeNull();
  });

  it('최후의 저울: 6초 동안 받은 피해를 모아(그대로 맞음) 1.5배를 곁의 적에게 나눈다. 보스 70%', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const me = tough(s, spawnUnit(s, 'au_weight', 'player', 'player', { ...at }, idle)!, 50000);
    me.stats.attackDamage = 0;
    const boss = tough(s, spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x + 200, y: at.y }, idle)!, 900000);
    const grunt = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 150, y: at.y + 100 }, idle)!, 900000);
    const far = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 1500, y: at.y }, idle)!, 900000);
    for (const u of [boss, grunt, far]) { u.stats.attackDamage = 0; u.stats.moveSpeed = 0; }
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
    const run0 = s.ultRuns!.find((r) => r.kind === 'lastScales')!;
    expect(run0).toBeTruthy();
    const hp0 = me.hp;
    damageUnit(s, ctx, me, 2000, boss.uid);
    expect(hp0 - me.hp).toBeGreaterThan(1500);   // 그대로 맞는다
    const stored = run0.kind === 'lastScales' ? run0.stored : 0;
    expect(stored).toBeCloseTo(hp0 - me.hp, 0);
    const b0 = boss.hp, g0 = grunt.hp, f0 = far.hp;
    run(s, ctx, 6.5);
    expect(s.ultRuns!.some((r) => r.kind === 'lastScales')).toBe(false);
    const gl = g0 - grunt.hp, bl = b0 - boss.hp;
    expect(far.hp).toBe(f0);
    // 1.5배를 둘에게 나눔 (궁극기 체력 비례 피해가 조금 더 붙는다)
    expect(gl).toBeGreaterThan(stored * 1.5 / 2 * 0.6);
    expect(bl / gl).toBeGreaterThan(0.5);
    expect(bl / gl).toBeLessThan(0.85);
  });

  it('AI 아군 아우레아도 접시가 차면 비운다: 오른쪽은 싸움 중에, 왼쪽은 여럿이 다쳤을 때', () => {
    const { s, ctx, at } = setup(10, 'aurea');
    expect(mechanicOf(s, 'allyAI')?.type).toBe('scales');
    const p = pansOf(s, 'allyAI')!;
    expect(p).toBeTruthy();
    const mine = [0, 1, 2, 3].map((i) => spawnUnit(s, 'au_scribe', 'player', 'allyAI', { x: at.x, y: at.y + i * 30 }, idle)!);
    const foe = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 300, y: at.y }, idle)!, 50000);
    // 아군 AI 병력이 맞으면 AI 쪽 왼쪽 접시가 찬다 (플레이어 접시가 아니다)
    damageUnit(s, ctx, mine[0], 50, foe.uid);
    expect(p.left).toBeGreaterThan(0);
    p.right = p.cap;
    const f0 = foe.hp;
    expect(planMechanic(s, ctx, 'allyAI')).toBe(true);
    expect(foe.hp).toBeLessThan(f0);
    expect(p.right).toBe(0);
    // 왼쪽: 아무도 안 다쳤으면 아낀다
    for (const u of mine) u.hp = u.stats.maxHp;
    p.left = p.cap;
    expect(planMechanic(s, ctx, 'allyAI')).toBe(false);
    for (const u of mine) u.hp = u.stats.maxHp * 0.5;
    expect(planMechanic(s, ctx, 'allyAI')).toBe(true);
    expect(p.left).toBe(0);
    expect(mine[0].hp / mine[0].stats.maxHp).toBeCloseTo(0.75, 2);
  });

  it('플레이어 장치 단추(useMechanicAt)도 조준 없이 비운다, 자동 사용도 같은 판단', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'au_scribe', 'player', 'player', { ...at }, idle);
    tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 300, y: at.y }, idle)!, 50000);
    expect(useMechanicAt(s, ctx, at).ok).toBe(false);
    pansOf(s)!.right = 3000;
    expect(useMechanicAt(s, ctx, { x: 0, y: 0 }).ok).toBe(true);
    expect(mstate(s).uses).toBe(1);
    pansOf(s)!.right = 3000;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(panFill(s, 'player', 'right')).toBe(0);
  });
});
