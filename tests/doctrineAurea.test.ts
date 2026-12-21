/* 아우레아 교리 — 짐 나눠 지기 · 빚 받아 내기 · 무게 싣기. 교리가 없으면 공정한 무게(최대 체력 +6%)와 평범한 천칭 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { pansOf, releaseScales, settleScales } from '../src/engine/aurea';
import { planMechanic } from '../src/engine/mechanicAI';
import { DEBT_MUL, LOAD_ATK, LOAD_GUARD, SHARE_PART, auDoctrine } from '../src/engine/aureaDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'aurea', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const tough = (s: BattleState, u: UnitState, hp = 5000) => { keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }]); u.hp = u.stats.maxHp; u.shield = 0; return u; };
const idle = { type: 'idle' } as const;

describe('아우레아 교리', () => {
  it('교리 없음: 공정한 무게(최대 체력 +6%), 피해는 나누지 않고, 왼쪽 접시는 회복', () => {
    const { s, ctx, at } = setup();
    expect(auDoctrine(s)).toBeNull();
    const hp0 = setup('au_docMercy').s; // 교리를 끼우면 +6% 가 빠진다
    const a = spawnUnit(s, 'au_scribe', 'player', 'player', at, idle)!;
    const b = spawnUnit(hp0, 'au_scribe', 'player', 'player', at, idle)!;
    expect(a.stats.maxHp / b.stats.maxHp).toBeCloseTo(1.06, 2);
    const g = tough(s, spawnUnit(s, 'au_weight', 'player', 'player', { x: at.x + 40, y: at.y }, idle)!);
    a.shield = 0;
    const before = a.hp;
    damageUnit(s, ctx, a, 50, null);
    expect(before - a.hp).toBeGreaterThan(45);
    expect(g.hp).toBe(g.stats.maxHp);
    pansOf(s)!.left = 2600;
    a.hp = 10;
    expect(releaseScales(s, ctx, 'player', 'left').ok).toBe(true);
    expect(a.hp).toBeGreaterThan(30);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(auDoctrine(setup('au_docVerdict', 14).s)).toBeNull();
    expect(auDoctrine(setup('au_docVerdict', 15).s)).toBe('load');
  });

  it('짐 나눠 지기: 곁의 수호기가 30%를 대신 받고(수호기 체력 +25%), 그 몫은 왼쪽 접시에 한 번 더', () => {
    const { s, ctx, at } = setup('au_docLedger');
    expect(auDoctrine(s)).toBe('share');
    const a = tough(s, spawnUnit(s, 'au_scribe', 'player', 'player', at, idle)!);
    const g = tough(s, spawnUnit(s, 'au_weight', 'player', 'player', { x: at.x + 60, y: at.y }, idle)!);
    const far = tough(s, spawnUnit(s, 'au_weight', 'player', 'player', { x: at.x + 600, y: at.y }, idle)!);
    const p = pansOf(s)!;
    damageUnit(s, ctx, a, 200, null);
    // 후광(5%)·장갑이 조금 더 깎는다
    expect((a.stats.maxHp - a.hp) / 200).toBeGreaterThan((1 - SHARE_PART) * 0.85);
    expect((a.stats.maxHp - a.hp) / 200).toBeLessThan(1 - SHARE_PART + 0.01);
    expect(g.hp).toBeLessThan(g.stats.maxHp);
    expect(far.hp).toBe(far.stats.maxHp);
    // 왼쪽 접시: 서기가 받은 130 + 수호기가 받은 몫 + 대신 진 몫 한 번 더
    expect(p.left).toBeGreaterThan(200 * (1 - SHARE_PART) * 0.85 + 200 * SHARE_PART * 1.5);
    // 체력 40% 아래 수호기는 대신 받지 않는다
    g.hp = g.stats.maxHp * 0.35;
    const h = a.hp;
    damageUnit(s, ctx, a, 100, null);
    expect((h - a.hp) / 100).toBeGreaterThan(0.85);
    // 수호기 최대 체력 +25% (교리 없음과 견줌)
    const b = setup();
    const g0 = spawnUnit(b.s, 'au_weight', 'player', 'player', at, idle)!;
    const g1 = spawnUnit(s, 'au_weight', 'player', 'player', at, idle)!;
    expect(g1.stats.maxHp / g0.stats.maxHp).toBeCloseTo(1.25 / 1.06, 2);
  });

  it('빚 받아 내기: 왼쪽 접시를 비우면 회복 대신 친 적에게 친 만큼 나눠 돌려준다', () => {
    const { s, ctx, at } = setup('au_docMercy');
    expect(auDoctrine(s)).toBe('debt');
    const me = tough(s, spawnUnit(s, 'au_weight', 'player', 'player', at, idle)!);
    const big = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 200, y: at.y }, idle)!, 20000);
    const small = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 200, y: at.y + 60 }, idle)!, 20000);
    const none = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 200, y: at.y - 60 }, idle)!, 20000);
    damageUnit(s, ctx, me, 900, big.uid);
    damageUnit(s, ctx, me, 300, small.uid);
    expect(s.auDebt?.[big.uid]).toBeGreaterThan(s.auDebt?.[small.uid] ?? 0);
    const p = pansOf(s)!;
    p.left = p.cap;
    me.hp = 100;
    expect(releaseScales(s, ctx, 'player', 'left').ok).toBe(true);
    expect(me.hp).toBe(100); // 회복하지 않는다
    const lostBig = big.stats.maxHp - big.hp, lostSmall = small.stats.maxHp - small.hp;
    expect(lostBig).toBeGreaterThan(lostSmall * 2);
    expect(lostBig + lostSmall).toBeGreaterThan(p.cap * DEBT_MUL * 0.5);
    expect(none.hp).toBe(none.stats.maxHp);
    expect(s.auDebt).toEqual({});
  });

  it('빚 받아 내기: 봇은 빚진 적이 살아 있을 때만 왼쪽 접시를 비운다', () => {
    const { s, ctx, at } = setup('au_docMercy');
    tough(s, spawnUnit(s, 'au_weight', 'player', 'player', at, idle)!);
    const p = pansOf(s)!;
    p.left = p.cap;
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    const foe = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 200, y: at.y }, idle)!, 20000);
    s.auDebt = { [foe.uid]: 500 };
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(foe.hp).toBeLessThan(foe.stats.maxHp);
  });

  it('무게 싣기: 접시를 비울 수 없고, 찬 만큼 공격력·덜 맞기가 실리며 접시는 조금씩 빠진다. 정산은 된다', () => {
    const { s, ctx, at } = setup('au_docVerdict');
    expect(auDoctrine(s)).toBe('load');
    const u = spawnUnit(s, 'au_lancer', 'player', 'player', at, idle)!;
    const atk0 = u.stats.attackDamage, taken0 = u.stats.damageTaken ?? 1;
    const p = pansOf(s)!;
    p.left = p.cap; p.right = p.cap;
    expect(releaseScales(s, ctx).ok).toBe(false);
    run(s, ctx, 0.6);
    expect(u.stats.attackDamage / atk0).toBeCloseTo(1 + LOAD_ATK * 0.98, 1);
    expect((u.stats.damageTaken ?? 1) / taken0).toBeCloseTo(1 - LOAD_GUARD * 0.98, 1);
    expect(p.left).toBeLessThan(p.cap);
    run(s, ctx, 30);
    expect(p.left).toBe(0);
    expect(u.stats.attackDamage).toBeCloseTo(atk0, 3);
    // 정산은 그대로: 비우면 실린 무게도 빠진다
    p.right = p.cap;
    tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 300, y: at.y }, idle)!, 20000);
    expect(settleScales(s, ctx, 'player', 0.7, 0.3)).toBe('right');
    expect(p.right).toBe(0);
  });
});
