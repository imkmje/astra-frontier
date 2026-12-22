/* 토니카 교리 — 자장가 · 점점 빠르게 · 박수갈채. 교리가 없으면 앙코르와 박자·악장·포르티시모 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit, killUnit } from '../src/engine/combat';
import { mstate } from '../src/engine/mechanics';
import { keyedBuff } from '../src/engine/fear';
import { fortissimoReady, movementOf, switchMovement } from '../src/engine/tempo';
import { CLAP_BEATS, CLAP_KILL, LULL_HEAL, PACE_MAX, lulled, paceOf, tnDoctrine } from '../src/engine/tonicaDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'tonica', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#8fdccf', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const pin = (s: BattleState, u: UnitState, noHit = true) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, ...(noHit ? [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }] : [])]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'tn_string', noHit = true) => pin(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!, noHit);
const foe = (s: BattleState, x: number, y: number, hp = 50000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
/** 다음 강박이 막 지난 때까지 돌린다 */
const toStrong = (s: BattleState, ctx: Ctx) => {
  for (let i = 0; i < 200; i++) { step(s, ctx); if (mstate(s).tempoLast?.strong && s.time - mstate(s).tempoLast!.at < 0.02) return; }
};

describe('토니카 교리', () => {
  it('교리 없음: 강박이 공격을 세게 하고, 아다지오로 바꿀 수 있고, 포르티시모는 시간으로 차며 병력이 쓰러지면 더 찬다', () => {
    const { s, ctx, at } = setup();
    expect(tnDoctrine(s)).toBeNull();
    const u = mine(s, at.x, at.y);
    toStrong(s, ctx);
    expect(u.accent).toBeCloseTo(1.35, 2);
    s.mechanic.charge = 1;
    expect(switchMovement(s, 'adagio').ok).toBe(true);
    const f0 = mstate(s).tempoFf ?? 0;
    run(s, ctx, 4);
    expect(mstate(s).tempoFf ?? 0).toBeGreaterThan(f0);
    const f1 = mstate(s).tempoFf ?? 0;
    killUnit(s, ctx, mine(s, at.x + 20, at.y));
    expect((mstate(s).tempoFf ?? 0) - f1).toBeGreaterThan(0.04); // 앙코르
    const e = foe(s, at.x + 60, at.y);
    toStrong(s, ctx);
    expect(lulled(s, e)).toBe(false);
    expect(paceOf(s)).toBe(0);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    const { s } = setup('tn_docForte', 14);
    expect(tnDoctrine(s)).toBeNull();
  });

  it('자장가: 강박이 세지지 않는 대신 곁의 적이 느려지고 내 병력이 회복한다', () => {
    const { s, ctx, at } = setup('tn_docChorus');
    expect(tnDoctrine(s)).toBe('lull');
    const u = mine(s, at.x, at.y);
    const e = foe(s, at.x + 120, at.y);
    const far = foe(s, at.x + 900, at.y);
    u.hp = u.stats.maxHp * 0.5;
    toStrong(s, ctx);
    expect(u.accent ?? 1).toBeLessThan(1.01);
    expect(lulled(s, e)).toBe(true);
    expect(lulled(s, far)).toBe(false);
    expect(e.stats.moveSpeed).toBe(0); // 묶어 둔 적이라 0 그대로, 공격 속도로 본다
    expect(e.buffs.find((b) => b.key === 'tnLull')!.modifiers.some((m) => m.stat === 'attackCooldown' && m.value > 0)).toBe(true);
    expect(u.hp).toBeGreaterThan(u.stats.maxHp * (0.5 + LULL_HEAL * 0.9));
    // 앙코르는 꺼짐
    const f1 = mstate(s).tempoFf ?? 0;
    killUnit(s, ctx, mine(s, at.x + 20, at.y));
    expect((mstate(s).tempoFf ?? 0) - f1).toBeLessThan(0.01);
  });

  it('점점 빠르게: 아다지오를 못 쓰고, 싸우는 동안 강박마다 겹이 쌓여 빨라지며, 한 마디 쉬면 풀린다', () => {
    const { s, ctx, at } = setup('tn_docAccent');
    expect(tnDoctrine(s)).toBe('pace');
    s.mechanic.charge = 1;
    expect(switchMovement(s, 'adagio').ok).toBe(false);
    expect(movementOf(s)).toBe('allegro');
    const u = mine(s, at.x, at.y, 'tn_choir', false);
    run(s, ctx, 1); // 알레그로가 걸린 뒤
    const cd0 = u.stats.attackCooldown;
    const e = foe(s, at.x + 150, at.y, 1e7);
    for (let i = 0; i < 9; i++) toStrong(s, ctx);
    expect(paceOf(s)).toBe(PACE_MAX);
    expect(u.stats.attackCooldown).toBeLessThan(cd0 * 0.86);
    e.hp = 0; // 적이 사라지면 공격하지 않는다
    run(s, ctx, 0.1);
    toStrong(s, ctx); toStrong(s, ctx);
    expect(paceOf(s)).toBe(0);
    run(s, ctx, 1);
    expect(u.stats.attackCooldown).toBeGreaterThan(cd0 * 0.95);
  });

  it('박수갈채: 막대가 시간으로 차지 않고 처치로 차며, 다 차면 저절로 16박 울린다', () => {
    const { s, ctx, at } = setup('tn_docForte');
    expect(tnDoctrine(s)).toBe('clap');
    mine(s, at.x, at.y);
    run(s, ctx, 5);
    expect(mstate(s).tempoFf ?? 0).toBe(0);
    const e = foe(s, at.x + 100, at.y, 50);
    damageUnit(s, ctx, e, 1e6, null, 99);
    expect(mstate(s).tempoFf ?? 0).toBeCloseTo(CLAP_KILL, 5);
    mstate(s).tempoFf = 0.999;
    damageUnit(s, ctx, foe(s, at.x + 100, at.y, 50), 1e6, null, 99);
    expect(fortissimoReady(s) || (mstate(s).tempoFfLeft ?? 0) > 0).toBe(true);
    step(s, ctx);
    expect(mstate(s).tempoFfLeft ?? 0).toBe(0); // 곁에 적이 없으면 울려 버리지 않는다
    foe(s, at.x + 100, at.y, 1e7);
    step(s, ctx);
    expect(mstate(s).tempoFfLeft).toBeGreaterThanOrEqual(CLAP_BEATS - 1);
  });
});
