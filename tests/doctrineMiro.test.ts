/* 미로 교리 — 돌려보내기 · 떠도는 덫 · 모아 뱉기. 교리가 없으면 틈새 걸음과 평범한 덫·출구 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { keyedBuff } from '../src/engine/fear';
import { exitPos, heldFoes, isDazed, liveTraps } from '../src/engine/rift';
import { BACK_DIST, BACK_REND, HOARD_N, HOARD_WAIT, ROAM_CD, ROAM_TRAPS, hoardLoss, mrDoctrine } from '../src/engine/miroDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'miro', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#7fe9ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  step(s, ctx);
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at, base };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const foe = (s: BattleState, x: number, y: number, hp = 1000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -0.99 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const mine = (s: BattleState, id: string, x: number, y: number) => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  return u;
};
const trap = (s: BattleState, ctx: Ctx, p: { x: number; y: number }) => { mstate(s).charge = 1; return useMechanicAt(s, ctx, p).ok; };

describe('미로 교리', () => {
  it('교리 없음: 틈새 걸음, 덫 5개, 삼킨 적은 출구로 나온다', () => {
    const { s, ctx, at } = setup();
    expect(mrDoctrine(s)).toBeNull();
    const sc = mine(s, 'mr_scout', at.x - 80, at.y);
    const plain = spawnUnit(setup('mr_docLure').s, 'mr_scout', 'player', 'player', at)!;
    expect(sc.stats.moveSpeed).toBe(0); // 묶어 둠
    expect(spawnUnit(s, 'mr_scout', 'player', 'player', at)!.stats.moveSpeed / plain.stats.moveSpeed).toBeCloseTo(1.05, 3);
    for (let i = 0; i < 5; i++) expect(trap(s, ctx, { x: at.x, y: at.y + i * 50 - 100 })).toBe(true);
    expect(liveTraps(s).length).toBe(5);
    const e = foe(s, at.x, at.y - 100);
    run(s, ctx, 1);
    expect(e.riftHeld).toBeUndefined();
    expect(d(e.pos, exitPos(s, ctx))).toBeLessThan(80);
    // 떠도는 덫이 아니면 정찰기는 적을 삼키지 않는다
    const near = foe(s, sc.pos.x + 60, sc.pos.y + 200);
    const near2 = foe(s, at.x - 80 + 100, at.y + 300);
    run(s, ctx, 1);
    expect(near.riftHeld).toBeUndefined();
    expect(near2.riftHeld).toBeUndefined();
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(mrDoctrine(setup('mr_docLabyrinth', 14).s)).toBeNull();
    expect(mrDoctrine(setup('mr_docLabyrinth', 15).s)).toBe('hoard');
  });

  it('돌려보내기: 삼킨 적이 출구가 아니라 덫에서 기지 반대쪽 멀리 나와 오래 어지럽다', () => {
    const { s, ctx, at, base } = setup('mr_docLure');
    expect(mrDoctrine(s)).toBe('back');
    mine(s, 'mr_scout', at.x - 80, at.y);
    expect(trap(s, ctx, at)).toBe(true);
    const e = foe(s, at.x, at.y);
    run(s, ctx, 0.2);
    expect(e.riftHeld).toBeTruthy();
    run(s, ctx, 0.5);
    expect(e.riftHeld).toBeUndefined();
    expect(d(e.pos, at)).toBeGreaterThan(BACK_DIST * 0.45);
    expect(d(e.pos, base.pos)).toBeGreaterThan(d(at, base.pos) + 100);
    expect(d(e.pos, exitPos(s, ctx))).toBeGreaterThan(300);
    expect(e.stats.damageTaken).toBeCloseTo(1 + BACK_REND, 2); // 틈에 짓눌려 더 아프게 맞는다
    run(s, ctx, 2);
    expect(isDazed(s, e)).toBe(true);
  });

  it('떠도는 덫: 정찰기가 가까운 적을 삼켜 출구로 보내고 12초 쉰다. 땅의 덫은 2개까지', () => {
    const { s, ctx, at } = setup('mr_docMirror');
    expect(mrDoctrine(s)).toBe('roam');
    const sc = mine(s, 'mr_scout', at.x, at.y);
    const a = foe(s, at.x + 120, at.y);
    const b = foe(s, at.x + 130, at.y + 30);
    step(s, ctx);
    expect(a.riftHeld).toBeTruthy();
    expect(b.riftHeld).toBeUndefined();
    run(s, ctx, 1);
    expect(a.riftHeld).toBeUndefined();
    expect(d(a.pos, exitPos(s, ctx))).toBeLessThan(80);
    run(s, ctx, ROAM_CD - 2);
    expect(b.riftHeld).toBeUndefined();
    run(s, ctx, 2);
    expect(b.riftHeld || d(b.pos, exitPos(s, ctx)) < 80).toBeTruthy();
    expect(sc.hp).toBeGreaterThan(0);
    for (let i = 0; i < 4; i++) trap(s, ctx, { x: at.x - 60, y: at.y + i * 50 - 100 });
    expect(liveTraps(s).length).toBe(ROAM_TRAPS);
  });

  it('모아 뱉기: 6마리가 모이면 한꺼번에 나와 짓눌린다', () => {
    const { s, ctx, at } = setup('mr_docLabyrinth');
    expect(mrDoctrine(s)).toBe('hoard');
    mine(s, 'mr_scout', at.x - 80, at.y);
    expect(trap(s, ctx, at)).toBe(true);
    expect(trap(s, ctx, { x: at.x, y: at.y + 90 })).toBe(true);
    const foes: UnitState[] = [];
    for (let i = 0; i < 3; i++) foes.push(foe(s, at.x, at.y));
    run(s, ctx, 2);
    expect(heldFoes(s).length).toBe(3); // 아직 기다린다
    for (let i = 0; i < 3; i++) foes.push(foe(s, at.x, at.y + 90));
    run(s, ctx, 0.2);
    expect(heldFoes(s).length).toBe(0);
    for (const f of foes) {
      expect(d(f.pos, exitPos(s, ctx))).toBeLessThan(80);
      // 출구(집결지)가 기지 곁이라 기지 포탑에 조금 더 맞을 수 있다
      expect(f.hp).toBeLessThanOrEqual(f.stats.maxHp * (1 - hoardLoss(HOARD_N)) + 1e-6);
      expect(f.hp).toBeGreaterThan(f.stats.maxHp * (1 - hoardLoss(HOARD_N)) - 60);
    }
  });

  it('모아 뱉기: 모이지 않아도 8초 뒤에는 나온다', () => {
    const { s, ctx, at } = setup('mr_docLabyrinth');
    mine(s, 'mr_scout', at.x - 80, at.y);
    trap(s, ctx, at);
    const e = foe(s, at.x, at.y);
    run(s, ctx, HOARD_WAIT - 1);
    expect(e.riftHeld).toBeTruthy();
    run(s, ctx, 1.5);
    expect(e.riftHeld).toBeUndefined();
    expect(e.hp).toBeLessThanOrEqual(e.stats.maxHp * (1 - hoardLoss(1)) + 1e-6);
    expect(e.hp).toBeGreaterThan(e.stats.maxHp * (1 - hoardLoss(1)) - 60);
  });
});
