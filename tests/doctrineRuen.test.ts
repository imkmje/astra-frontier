/* 루엔 교리 — 산울타리 · 씨 퍼뜨리기 · 깨어나는 숲. 교리가 없으면 서두르지 않는 걸음과 기본 식물 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { killUnit } from '../src/engine/combat';
import { growPlant, lifeLeft, plantSeed, plantsOf, stageOf } from '../src/engine/garden';
import { HEDGE_DPS, HEDGE_LINK, HEDGE_SLOW, WOKE_ID, WOKE_LIFE, WOKE_MAX, ruDoctrine } from '../src/engine/ruenDoc';
import { missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'ruen', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#9fd8ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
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
const mine = (s: BattleState, x: number, y: number, id = 'ru_pruner') => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  return u;
};
const foe = (s: BattleState, x: number, y: number, hp = 50000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'armor', op: 'add', value: -10 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const plant = (s: BattleState, x: number, y: number) => plantSeed(s, { x, y }, 'player')!;

describe('루엔 교리', () => {
  it('교리 없음: 멈춘 병력 받는 피해 -6%, 나무까지 자라 60초 뒤 시든다, 고목 생산 가능', () => {
    const { s, ctx, at } = setup();
    expect(ruDoctrine(s)).toBeNull();
    const p = plant(s, at.x, at.y);
    expect(lifeLeft(s, p)).toBeCloseTo(60, 3);
    run(s, ctx, 21);
    expect(stageOf(s, p)).toBe(2);
    run(s, ctx, 40);
    expect(p.hp).toBe(0);
    expect(plantsOf(s, 'player')).toHaveLength(0);
    expect(s.units.some((u) => u.defId === WOKE_ID)).toBe(false);
    expect(s.buildable).toContain('ru_ancient');
    expect(s.ruHedges ?? []).toHaveLength(0);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    const { s } = setup('ru_docAncient', 14);
    expect(ruDoctrine(s)).toBeNull();
    expect(s.buildable).toContain('ru_ancient');
  });

  it('산울타리: 나무가 되지 않고 덤불로 50초, 가까운 덤불끼리 이어진 줄 위의 적은 느려지고 가시를 맞는다', () => {
    const { s, ctx, at } = setup('ru_docPrune');
    expect(ruDoctrine(s)).toBe('hedge');
    mine(s, at.x - 200, at.y);
    const a = plant(s, at.x, at.y - 140);
    const b = plant(s, at.x, at.y + 140);
    const lone = plant(s, at.x + HEDGE_LINK + 400, at.y);
    run(s, ctx, 11);
    expect(stageOf(s, a)).toBe(1);
    expect(s.ruHedges).toHaveLength(1);
    // 울타리 줄 한가운데(덤불 가시 반경 밖)의 적
    const e = foe(s, at.x + 3, at.y);
    const far = foe(s, at.x + 250, at.y + 400);
    const hp0 = e.hp;
    run(s, ctx, 2);
    expect(e.slowFactor).toBeCloseTo(1 - HEDGE_SLOW, 5);
    expect(hp0 - e.hp).toBeGreaterThan(HEDGE_DPS * 1.5);
    expect(far.hp).toBe(far.stats.maxHp);
    run(s, ctx, 40);
    expect(stageOf(s, a)).toBe(1); // 아직 덤불
    expect(a.hp).toBeGreaterThan(0);
    run(s, ctx, 10);
    expect(a.hp).toBe(0);
    expect(lone.hp).toBe(0);
  });

  it('산울타리: 거름 주기는 덤불의 남은 시간을 늘린다', () => {
    const { s, ctx, at } = setup('ru_docPrune');
    const p = plant(s, at.x, at.y);
    run(s, ctx, 11);
    const left = lifeLeft(s, p);
    growPlant(s, p, 15);
    expect(stageOf(s, p)).toBe(1);
    expect(lifeLeft(s, p)).toBeCloseTo(left + 15, 3);
  });

  it('씨 퍼뜨리기: 2배 빨리 자라고, 나무가 시들면 씨앗이 저절로 심긴다', () => {
    const { s, ctx, at } = setup('ru_docPollen');
    expect(ruDoctrine(s)).toBe('spread');
    const p = plant(s, at.x, at.y);
    expect(lifeLeft(s, p)).toBeCloseTo(30, 3);
    run(s, ctx, 5.5);
    expect(stageOf(s, p)).toBe(1);
    run(s, ctx, 5);
    expect(stageOf(s, p)).toBe(2);
    const planted = s.mechanic.seedsPlanted ?? 0;
    run(s, ctx, 20);
    expect(p.hp).toBe(0);
    const next = plantsOf(s, 'player');
    expect(next).toHaveLength(1);
    expect(stageOf(s, next[0])).toBe(0);
    expect(s.mechanic.seedsPlanted).toBe(planted + 1);
    // 싸움이 벌어지면 전열 바로 뒤로 날아간다
    for (let i = 0; i < 3; i++) mine(s, at.x + 600, at.y + i * 30);
    for (let i = 0; i < 3; i++) foe(s, at.x + 700, at.y + i * 30);
    run(s, ctx, 30.5);
    const moved = plantsOf(s, 'player').find((x) => stageOf(s, x) === 0)!;
    expect(moved).toBeTruthy();
    expect(Math.abs(moved.pos.x - (at.x + 510))).toBeLessThan(60);
  });

  it('씨 퍼뜨리기: 적이 부순 나무는 씨앗을 남기지 않는다', () => {
    const { s, ctx, at } = setup('ru_docPollen');
    const p = plant(s, at.x, at.y);
    run(s, ctx, 12);
    killUnit(s, ctx, p);
    run(s, ctx, 1);
    expect(plantsOf(s, 'player')).toHaveLength(0);
  });

  it('깨어나는 숲: 고목은 생산 목록에서 빠지고, 수명을 다한 나무가 40초짜리 고목으로 일어선다 (싹을 남기지 않음)', () => {
    const { s, ctx, at } = setup('ru_docAncient');
    expect(ruDoctrine(s)).toBe('woods');
    expect(s.buildable).not.toContain('ru_ancient');
    const p = plant(s, at.x, at.y);
    run(s, ctx, 59);
    expect(s.units.some((u) => u.defId === WOKE_ID)).toBe(false);
    run(s, ctx, 1.5);
    expect(p.hp).toBe(0);
    const w = s.units.find((u) => u.defId === WOKE_ID && u.hp > 0)!;
    expect(w.controller).toBe('player');
    expect(w.expireAt).toBeCloseTo(s.time + WOKE_LIFE - 0.5, 0);
    expect(s.ruWoke).toBe(1);
    killUnit(s, ctx, w);
    expect(plantsOf(s, 'player')).toHaveLength(0);
  });

  it('깨어나는 숲: 새 씨앗에 밀려난 나무도 고목으로 일어선다 (싹·덤불은 그냥 시든다)', () => {
    const { s, ctx, at } = setup('ru_docAncient');
    const tree = plant(s, at.x, at.y);
    run(s, ctx, 21);
    expect(stageOf(s, tree)).toBe(2);
    for (let i = 1; i <= 4; i++) plant(s, at.x + i * 150, at.y);
    expect(tree.hp).toBe(0);
    expect(s.ruWoke).toBe(1);
    plant(s, at.x, at.y + 300); // 이번엔 싹이 밀려난다
    expect(s.ruWoke).toBe(1);
  });

  it('깨어나는 숲: 깨어 있는 고목은 둘까지', () => {
    const { s, ctx, at } = setup('ru_docAncient');
    const trees = Array.from({ length: WOKE_MAX + 1 }, (_, i) => plant(s, at.x + i * 150, at.y));
    run(s, ctx, 61);
    expect(trees.every((p) => p.hp === 0)).toBe(true);
    expect(s.units.filter((u) => u.defId === WOKE_ID && u.hp > 0)).toHaveLength(WOKE_MAX);
  });
});
