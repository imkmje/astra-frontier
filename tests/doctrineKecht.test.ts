/* 케흐트 교리 — 껍질 두르기 · 허물 진격 · 허물 분신. 교리가 없으면 새 살(재생)과 기본 허물(미끼·60% 회복) 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { damageUnit } from '../src/engine/combat';
import { liveHusks, placeHusk, useShed } from '../src/engine/shed';
import { CLONE_AFTER, CLONE_ATK, CLONE_HEAL_TO, CLONE_HP, CLONE_LIFE, CLONE_MAX, SHELL_SEC, ktDoctrine } from '../src/engine/kechtDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'kecht', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#b8e86a', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  s.mechanic.shedCharges = 2;
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const mine = (s: BattleState, x: number, y: number, id = 'kt_crab', hp = 1) => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp * hp;
  return u;
};
const foe = (s: BattleState, x: number, y: number, hp = 50000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const clones = (s: BattleState): UnitState[] => s.units.filter((u) => u.ktClone && u.hp > 0);

describe('케흐트 교리', () => {
  it('교리 없음: 재생이 있고, 탈피하면 60%까지 차오르고 허물이 남는다', () => {
    const { s, at } = setup();
    expect(ktDoctrine(s)).toBeNull();
    const u = mine(s, at.x, at.y, 'kt_crab', 0.3);
    expect(u.stats.regen ?? 0).toBeGreaterThan(0);
    expect(useShed(s, u.pos).ok).toBe(true);
    expect(u.hp / u.stats.maxHp).toBeCloseTo(0.6, 3);
    expect(u.shield).toBe(0);
    expect(liveHusks(s)).toHaveLength(1);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    const { s } = setup('kt_docLayers', 14);
    expect(ktDoctrine(s)).toBeNull();
  });

  it('껍질 두르기: 허물 대신 보호막(최대 체력 30%), 시간이 다 되면 거둔다', () => {
    const { s, ctx, at } = setup('kt_docCarapace');
    expect(ktDoctrine(s)).toBe('shell');
    const u = mine(s, at.x, at.y, 'kt_crab', 0.3);
    expect(u.stats.regen ?? 0).toBe(0);
    expect(useShed(s, u.pos).ok).toBe(true);
    expect(liveHusks(s)).toHaveLength(0);
    expect(u.hp / u.stats.maxHp).toBeCloseTo(0.6, 3);
    expect(u.shield).toBeCloseTo(u.stats.maxHp * 0.3, 3);
    run(s, ctx, SHELL_SEC + 0.2);
    expect(u.shield).toBeCloseTo(0, 3);
    expect(u.ktShell).toBeUndefined();
    expect(s.poisonClouds ?? []).toHaveLength(0);
  });

  it('껍질 두르기: 보호막이 깨지면 그 자리에 독 가루', () => {
    const { s, ctx, at } = setup('kt_docCarapace');
    const u = mine(s, at.x, at.y, 'kt_crab', 0.3);
    useShed(s, u.pos);
    const e = foe(s, at.x + 40, at.y);
    damageUnit(s, ctx, u, u.shield + 30, e.uid);
    run(s, ctx, 0.1);
    expect(s.poisonClouds).toHaveLength(1);
    const hp0 = e.hp;
    run(s, ctx, 2);
    expect(e.hp).toBeLessThan(hp0);
    expect(s.ktDoc?.broken).toBe(1);
  });

  it('껍질 두르기: 겹껍질 거구의 껍질도 보호막이 된다', () => {
    const { s, ctx, at } = setup('kt_docCarapace');
    const g = mine(s, at.x, at.y, 'kt_giant');
    g.hp = g.stats.maxHp * 0.6;
    run(s, ctx, 0.1);
    expect(g.ktLayers).toBe(1);
    expect(liveHusks(s)).toHaveLength(0);
    expect(g.shield).toBeGreaterThan(0);
  });

  it('허물 진격: 허물이 적을 끌지 않고 굴러가 닿으면 터진다', () => {
    const { s, ctx, at } = setup('kt_docThrow');
    expect(ktDoctrine(s)).toBe('march');
    mine(s, at.x - 300, at.y);
    const h = placeHusk(s, 'player', at, 200, 20, 'crab', 10)!;
    const e = foe(s, at.x + 200, at.y);
    run(s, ctx, 1);
    expect(e.tauntUid).toBeUndefined();
    expect(h.pos.x).toBeGreaterThan(at.x + 30);
    run(s, ctx, 4);
    expect(h.hp).toBe(0);
    expect(liveHusks(s)).toHaveLength(0);
    const c = s.poisonClouds![0];
    expect(c.dps).toBeCloseTo(20, 5);
    expect(Math.hypot(c.x - e.pos.x, c.y - e.pos.y)).toBeLessThan(40);
  });

  it('교리 없음: 허물은 그 자리에서 적을 끈다', () => {
    const { s, ctx, at } = setup();
    const h = placeHusk(s, 'player', at, 200, 20, 'crab', 10)!;
    const e = foe(s, at.x + 100, at.y);
    run(s, ctx, 1);
    expect(h.pos.x).toBe(at.x);
    expect(e.tauntUid).toBe(h.uid);
  });

  it('허물 분신: 탈피하면 50%까지만 차오르고, 허물이 5초 버티면 분신이 된다 (체력 절반·공격력 -40%·20초)', () => {
    const { s, ctx, at } = setup('kt_docLayers');
    expect(ktDoctrine(s)).toBe('clone');
    const u = mine(s, at.x, at.y, 'kt_crab', 0.3);
    useShed(s, u.pos);
    expect(u.hp / u.stats.maxHp).toBeCloseTo(CLONE_HEAL_TO, 3);
    expect(liveHusks(s)).toHaveLength(1);
    run(s, ctx, CLONE_AFTER - 0.3);
    expect(clones(s)).toHaveLength(0);
    run(s, ctx, 0.5);
    const c = clones(s);
    expect(c).toHaveLength(1);
    expect(c[0].defId).toBe('kt_crab');
    expect(c[0].controller).toBe('player');
    expect(c[0].echo).toBe(true);
    expect(c[0].hp / c[0].stats.maxHp).toBeCloseTo(CLONE_HP, 2);
    const plain = spawnUnit(s, 'kt_crab', 'player', 'player', { x: at.x + 600, y: at.y })!;
    expect(c[0].stats.attackDamage / plain.stats.attackDamage).toBeCloseTo(1 - CLONE_ATK, 2);
    expect(liveHusks(s)).toHaveLength(0);
    expect(s.poisonClouds ?? []).toHaveLength(0);
    run(s, ctx, CLONE_LIFE + 0.5);
    expect(clones(s)).toHaveLength(0);
  });

  it('허물 분신: 동시에 6기까지', () => {
    const { s, ctx, at } = setup('kt_docLayers');
    for (let i = 0; i < 9; i++) mine(s, at.x + (i % 3) * 40, at.y + Math.floor(i / 3) * 40, 'kt_crab', 0.3);
    useShed(s, { x: at.x + 40, y: at.y + 40 });
    expect(liveHusks(s)).toHaveLength(9);
    run(s, ctx, CLONE_AFTER + 0.5);
    expect(clones(s)).toHaveLength(CLONE_MAX);
    expect(liveHusks(s)).toHaveLength(3);
  });
});
