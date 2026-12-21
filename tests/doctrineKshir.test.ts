/* 크쉬르 교리 — 숨 고르기 · 연이은 사냥 · 사냥터 (교리가 없으면 덮침 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { useMechanicAt } from '../src/engine/mechanics';
import { damageUnit } from '../src/engine/combat';
import { ambushStrike } from '../src/engine/deep';
import { GROUND_R, GROUND_SEC, REST_REGEN, kshDoctrine } from '../src/engine/kshirDoc';
import { missions, commanderById } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doc?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'kshir', doctrineId: doc } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 500, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const jaw = (s: BattleState, x: number, y: number) => spawnUnit(s, 'ksh_jaw', 'player', 'player', { x, y }, { type: 'idle' })!;
const foe = (s: BattleState, x: number, y: number, hp = 5000): UnitState => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp; return u;
};
/** 숨은 송곳턱의 첫 공격 배율 */
function firstMul(doc?: string): number {
  const { s, ctx, at } = setup(doc);
  const u = jaw(s, at.x, at.y);
  run(s, ctx, 2.6);
  expect(u.burrowed).toBe(true);
  return ambushStrike(s, u)!.mul;
}
/** 멈춘 송곳턱이 숨기까지 걸린 시간 */
function hideTime(doc?: string): number {
  const { s, ctx, at } = setup(doc);
  const u = jaw(s, at.x, at.y);
  for (let i = 0; i < 120; i++) { step(s, ctx); if (u.burrowed) return i / 30; }
  return 99;
}

describe('크쉬르 교리', () => {
  it('데이터: id·레벨은 그대로, 셋 다 덮침 대신이고 덮침(잠복 +30% 더)이 없다', () => {
    const c = commanderById.get('kshir')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['ksh_docRush', 'ksh_docHunger', 'ksh_docDeep']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['숨 고르기 교리', '연이은 사냥 교리', '사냥터 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) {
      expect(d.description.startsWith('덮침 대신:'), d.id).toBe(true);
      expect(d.modifiers.some((m) => m.stat === 'burrow'), d.id).toBe(false);
    }
  });

  it('교리 없음: 첫 공격 +60% 이상, 2초 멈춰야 숨고, 숨어도 아물지 않으며, 잡아도 다시 숨지 않는다', () => {
    const base = firstMul();
    expect(base).toBeGreaterThanOrEqual(1.6);
    for (const d of ['ksh_docRush', 'ksh_docHunger', 'ksh_docDeep']) expect(firstMul(d)).toBeCloseTo(base - 0.3, 5);
    expect(hideTime()).toBeGreaterThan(1.9);
    const { s, ctx, at } = setup();
    expect(kshDoctrine(s)).toBeNull();
    const u = jaw(s, at.x, at.y);
    run(s, ctx, 2.6);
    u.hp = u.stats.maxHp * 0.5;
    run(s, ctx, 3);
    expect(u.hp).toBeCloseTo(u.stats.maxHp * 0.5, 0);
    const e = foe(s, at.x + 300, at.y, 50);
    u.burrowed = false;
    damageUnit(s, ctx, e, 1e5, u.uid, 99);
    expect(u.burrowed).toBeFalsy();
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('ksh_docDeep', 10);
    expect(kshDoctrine(s)).toBeNull();
  });

  it('숨 고르기: 1초 만에 숨고, 숨어 있는 동안 초당 3%씩 아문다', () => {
    expect(hideTime('ksh_docRush')).toBeLessThan(1.2);
    const { s, ctx, at } = setup('ksh_docRush');
    const u = jaw(s, at.x, at.y);
    run(s, ctx, 1.5);
    expect(u.burrowed).toBe(true);
    u.hp = u.stats.maxHp * 0.5;
    run(s, ctx, 5);
    expect(u.hp).toBeCloseTo(u.stats.maxHp * (0.5 + REST_REGEN * 5), 1);
  });

  it('연이은 사냥: 적을 쓰러뜨린 크쉬르 병력은 곧바로 다시 숨는다', () => {
    const { s, ctx, at } = setup('ksh_docHunger');
    const u = jaw(s, at.x, at.y);
    const e = foe(s, at.x + 300, at.y, 50);
    u.burrowed = false;
    damageUnit(s, ctx, e, 1e5, u.uid, 99);
    expect(e.hp).toBeLessThanOrEqual(0);
    expect(u.burrowed).toBe(true);
    // 실제 싸움: 둘을 연달아 잡는 동안 두 번째도 매복 일격으로 친다
    const { s: s2, ctx: c2, at: a2 } = setup('ksh_docHunger');
    const v = jaw(s2, a2.x, a2.y);
    keyedBuff(s2, v, 'big', 1e6, [{ stat: 'attackDamage', op: 'add', value: 400 }]);
    const e1 = foe(s2, a2.x + 60, a2.y, 100), e2 = foe(s2, a2.x + 70, a2.y + 30, 3000);
    let hidAgain = false;
    for (let i = 0; i < 90; i++) { step(s2, c2); if (e1.hp <= 0 && v.burrowed) hidAgain = true; }
    expect(e1.hp).toBeLessThanOrEqual(0);
    expect(hidAgain).toBe(true);
    expect(e2.hp).toBeLessThan(3000);
  });

  it('사냥터: 매복 표식 자리가 20초 남고, 그 안에서는 0.6초 만에 숨으며, 밖에서는 2초', () => {
    const { s, ctx, at } = setup('ksh_docDeep');
    const a = jaw(s, at.x, at.y);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(s.kshGrounds?.length).toBe(1);
    expect(s.kshGrounds![0].r).toBe(GROUND_R);
    const inside = jaw(s, at.x + 80, at.y);
    const outside = jaw(s, at.x + GROUND_R + 200, at.y);
    let tIn = -1, tOut = -1;
    for (let i = 0; i < 90; i++) { step(s, ctx); if (tIn < 0 && inside.burrowed) tIn = i / 30; if (tOut < 0 && outside.burrowed) tOut = i / 30; }
    expect(tIn).toBeGreaterThan(0);
    expect(tIn).toBeLessThan(0.8);
    expect(tOut).toBeGreaterThan(1.9);
    expect(a.burrowed).toBe(true);
    // 싸우는 동안에도 거듭 숨어 매복 일격을 한다
    const e = foe(s, at.x + 40, at.y + 40, 20000);
    let hides = 0, was = false;
    for (let i = 0; i < 300; i++) { step(s, ctx); const h = !!inside.burrowed; if (h && !was) hides++; was = h; }
    expect(e.hp).toBeLessThan(20000);
    expect(hides).toBeGreaterThanOrEqual(3);
    run(s, ctx, GROUND_SEC);
    expect(s.kshGrounds?.length ?? 0).toBe(0);
  });
});
