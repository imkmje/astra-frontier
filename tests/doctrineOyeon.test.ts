/* 오연 교리 — 파수 종 · 얼어붙는 종 · 상여 행렬. 교리가 없으면 종지기의 곡(겁먹은 적에게 +25%)과 평범한 흐느끼는 종 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { useMechanicAt } from '../src/engine/mechanics';
import { isFeared, isShaken, keyedBuff } from '../src/engine/fear';
import { liveBells, readyBells, ringBell } from '../src/engine/bell';
import { FREEZE, WALK_AREA, WALK_GAP, WALK_REST, WATCH_FEAR, WATCH_MAX, WATCH_REST, oyDoctrine } from '../src/engine/oyeonDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'oyeon', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const tough = (s: BattleState, u: UnitState, hp = 5000) => { keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }]); u.hp = u.stats.maxHp; return u; };
const foe = (s: BattleState, x: number, y: number) => tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!);
const keener = (s: BattleState, x: number, y: number) => tough(s, spawnUnit(s, 'oy_keener', 'player', 'player', { x, y }, { type: 'idle' })!);
const place = (s: BattleState, ctx: Ctx, at: { x: number; y: number }) => { s.mechanic.charge = 1; expect(useMechanicAt(s, ctx, at).ok).toBe(true); return liveBells(s).at(-1)!.unit; };

describe('오연 교리', () => {
  it('교리 없음: 겁먹은 적에게 +25%, 종 2개, 누르기 전에는 울리지 않고, 울리면 적이 달아난다', () => {
    const { s, ctx, at } = setup();
    expect(oyDoctrine(s)).toBeNull();
    const k = keener(s, at.x - 100, at.y);
    expect(k.stats.dread).toBeCloseTo(0.25, 2);
    const bell = place(s, ctx, at);
    expect(bell.stats.maxHp).toBe(600);
    const e = foe(s, at.x + 60, at.y);
    run(s, ctx, 1);
    expect(isFeared(s, e)).toBe(false);
    expect(ringBell(s, bell.uid)).toBe(true);
    expect(isFeared(s, e)).toBe(true);
    place(s, ctx, { x: at.x, y: at.y + 100 });
    place(s, ctx, { x: at.x, y: at.y - 100 });
    expect(liveBells(s)).toHaveLength(2);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(oyDoctrine(setup('oy_docKnell', 14).s)).toBeNull();
  });

  it('파수 종: 적이 오면 저절로 울리고(공포 짧게, 자주 쉼), 4개까지 세우며 체력이 두 배', () => {
    const { s, ctx, at } = setup('oy_docVigil');
    expect(oyDoctrine(s)).toBe('watch');
    const k = keener(s, at.x - 100, at.y);
    expect(k.stats.dread ?? 0).toBe(0);
    const bell = place(s, ctx, at);
    expect(bell.stats.maxHp).toBe(1200);
    run(s, ctx, 1);
    expect(readyBells(s)).toHaveLength(1); // 적이 없으면 울리지 않는다
    const e = foe(s, at.x + 60, at.y);
    run(s, ctx, 0.5);
    expect(isFeared(s, e)).toBe(true);
    expect(e.fearUntil! - s.time).toBeLessThanOrEqual(WATCH_FEAR);
    expect(liveBells(s)[0].readyAt - s.time).toBeGreaterThan(WATCH_REST - 1);
    for (let i = 0; i < 4; i++) place(s, ctx, { x: at.x - 200 + i * 60, y: at.y + 150 });
    expect(liveBells(s)).toHaveLength(WATCH_MAX);
  });

  it('얼어붙는 종: 적이 달아나지 않고 그 자리에 얼어붙어 쏘지 못하며, 곧바로 겁먹는다', () => {
    const { s, ctx, at } = setup('oy_docShroud');
    expect(oyDoctrine(s)).toBe('freeze');
    const bell = place(s, ctx, at);
    const e = foe(s, at.x + 60, at.y);
    const p = { ...e.pos };
    expect(ringBell(s, bell.uid)).toBe(true);
    expect(isFeared(s, e)).toBe(false);
    expect(isShaken(s, e)).toBe(true);
    expect(e.cooldown).toBeGreaterThanOrEqual(FREEZE - 0.01);
    run(s, ctx, FREEZE - 0.2);
    expect(Math.hypot(e.pos.x - p.x, e.pos.y - p.y)).toBeLessThan(3);
    expect(s.docTally?.frozen).toBe(1);
  });

  it('상여 행렬: 종은 하나뿐이지만(체력 두 배) 오연 병력을 따라 걸어가고, 곁의 오연 병력을 지킨다. 반경 200', () => {
    const { s, ctx, at } = setup('oy_docKnell');
    expect(oyDoctrine(s)).toBe('walk');
    const k = keener(s, at.x, at.y);
    const bell = place(s, ctx, { x: at.x + 50, y: at.y });
    place(s, ctx, { x: at.x + 50, y: at.y + 60 });
    expect(liveBells(s)).toHaveLength(1);
    const b = liveBells(s)[0].unit;
    expect(bell.uid).not.toBe(b.uid);
    k.pos = { x: at.x + 400, y: at.y + 60 };
    k.order = { type: 'idle' };
    run(s, ctx, 8);
    expect(Math.hypot(b.pos.x - k.pos.x, b.pos.y - k.pos.y)).toBeLessThan(WALK_GAP + 20);
    const e = foe(s, b.pos.x + 160 * WALK_AREA - 20, b.pos.y);
    expect(ringBell(s, b.uid)).toBe(true);
    expect(isFeared(s, e)).toBe(true);
    expect(liveBells(s)[0].readyAt - s.time).toBeCloseTo(WALK_REST, 1);
    expect(b.stats.maxHp).toBe(1200);
    // 종 곁의 오연 병력은 받는 피해가 준다
    expect(k.stats.damageTaken ?? 1).toBeLessThan(1);
  });
});
