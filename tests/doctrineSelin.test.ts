/* 셀린 교리 — 고치 재생 · 급성 변이 · 포식 재생 (교리가 없으면 재생 조직 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit, findNearestEnemy, gainBiomass } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { COCOON_AT, COCOON_HEAL, FEAST_HEAL, FEAST_KEY, SEL_COCOON_AGAIN, SEL_COCOON_SEC, SURGE_MUL } from '../src/engine/selinDoc';
import { inCocoon, regenCocoonOf } from '../src/engine/types';
import { regenPose } from '../src/engine/morph';
import { missions, commanderById } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doc?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'selin', doctrineId: doc } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
/** 레벨 20 셀린 생체 병력의 기본 재생: 재생 조직 1% + 공생 기원 0.3% + 극의 0.5% */
const BASE_REGEN = 0.018;
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const still = [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }, { stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }];
const foe = (s: BattleState, x: number, y: number, hp = 5000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, ...still]);
  u.hp = u.stats.maxHp; return u;
};
const stalker = (s: BattleState, x: number, y: number, mute = true): UnitState => {
  const u = spawnUnit(s, 'sel_stalker', 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'armor', op: 'add', value: -u.stats.armor }, ...(mute ? still : [])]);
  u.hp = u.stats.maxHp; return u;
};

describe('셀린 교리', () => {
  it('데이터: id·레벨은 그대로, 셋 다 재생 조직 대신이고 수정자가 없다', () => {
    const c = commanderById.get('selin')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['sel_docPredation', 'sel_docSwarm', 'sel_docSymbiosis']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['고치 재생 교리', '급성 변이 교리', '포식 재생 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) {
      expect(d.description.startsWith('재생 조직 대신:'), d.id).toBe(true);
      expect(d.modifiers).toEqual([]);
    }
  });

  it('교리 없음: 재생 조직(초당 1%) 그대로, 고치·포식 없음', () => {
    const { s, ctx, at } = setup();
    expect(s.selDoc).toBeUndefined();
    const u = stalker(s, at.x, at.y);
    expect(u.stats.regen).toBeCloseTo(BASE_REGEN, 5);
    damageUnit(s, ctx, u, u.stats.maxHp * 0.9, null);
    expect(regenCocoonOf(u, s.time)).toBe(-1);
    const h = u.hp;
    run(s, ctx, 2);
    expect(u.hp - h).toBeCloseTo(u.stats.maxHp * BASE_REGEN * 2, 0);
    // 쓰러질 한 방이면 그대로 쓰러진다
    damageUnit(s, ctx, u, u.stats.maxHp, null);
    expect(u.hp).toBeLessThanOrEqual(0);
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('sel_docSymbiosis', 10);
    expect(s.selDoc).toBeUndefined();
  });

  it('고치 재생: 25% 아래로 떨어지면(쓰러질 한 방이어도) 3초 고치, 맞지 않고 50%를 되찾으며 움직이거나 쏘지 못한다', () => {
    const { s, ctx, at } = setup('sel_docPredation');
    expect(s.selDoc).toBe('cocoon');
    const u = stalker(s, at.x, at.y, false);
    expect(u.stats.regen).toBeCloseTo(BASE_REGEN - 0.01, 5); // 재생 조직(1%) 꺼짐, 기원·레벨 보상 재생만 남는다
    damageUnit(s, ctx, u, u.stats.maxHp * 0.5, null);
    expect(regenCocoonOf(u, s.time)).toBe(-1); // 50% 남음: 아직
    damageUnit(s, ctx, u, u.stats.maxHp * 5, null); // 쓰러질 한 방
    expect(u.hp).toBeGreaterThanOrEqual(1);
    expect(inCocoon(u, s.time)).toBe(true);
    const h0 = u.hp;
    damageUnit(s, ctx, u, 9999, null);
    expect(u.hp).toBe(h0); // 고치 속에서는 맞지 않는다
    const e = foe(s, at.x + 40, at.y);
    u.order = { type: 'move', pos: { x: at.x + 300, y: at.y } };
    run(s, ctx, SEL_COCOON_SEC - 0.2);
    expect(e.hp).toBe(e.stats.maxHp); // 쏘지 못한다
    expect(Math.abs(u.pos.x - at.x)).toBeLessThan(1); // 움직이지 못한다
    run(s, ctx, 0.4);
    expect(inCocoon(u, s.time)).toBe(false);
    expect(u.hp).toBeCloseTo(h0 + u.stats.maxHp * (COCOON_HEAL + (BASE_REGEN - 0.01) * (SEL_COCOON_SEC + 0.2)), -1); // 기원·레벨 재생은 따로
    // 40초 안에는 다시 고치가 되지 않는다
    damageUnit(s, ctx, u, u.hp - u.stats.maxHp * COCOON_AT * 0.5, null);
    expect(regenCocoonOf(u, s.time)).toBe(-1);
    u.selCocoonAt = s.time - SEL_COCOON_AGAIN;
    damageUnit(s, ctx, u, u.stats.maxHp, null);
    expect(regenCocoonOf(u, s.time)).toBeGreaterThanOrEqual(0);
    expect(s.selStats?.cocoons).toBe(2);
  });

  it('고치 재생: 생체 병력만, 적·잠깐 사는 소환물에게는 걸리지 않는다', () => {
    const { s, ctx, at } = setup('sel_docPredation');
    const e = foe(s, at.x, at.y, 400);
    damageUnit(s, ctx, e, 9999, null);
    expect(e.hp).toBeLessThanOrEqual(0);
    const brood = spawnUnit(s, 'sel_broodling', 'player', 'player', { x: at.x, y: at.y + 80 }, { type: 'idle' })!;
    damageUnit(s, ctx, brood, 9999, null);
    expect(brood.hp).toBeLessThanOrEqual(0);
  });

  it('고치 재생: 적은 고치를 노리지 않고 다른 표적을 찾는다', () => {
    const { s, ctx, at } = setup('sel_docPredation');
    const a = stalker(s, at.x, at.y), b = stalker(s, at.x - 150, at.y);
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 60, y: at.y }, { type: 'idle' })!;
    expect(findNearestEnemy(s, e, 400)).toBe(a);
    e.targetUid = a.uid;
    damageUnit(s, ctx, a, a.hp, null);
    expect(inCocoon(a, s.time)).toBe(true);
    expect(e.targetUid).toBeNull();
    expect(findNearestEnemy(s, e, 400)).toBe(b);
    run(s, ctx, SEL_COCOON_SEC + 0.1);
    expect(findNearestEnemy(s, e, 400)).toBe(a);
  });

  it('고치 그림: 감싸고 맥박 치다가 원래 크기로 나온다 (변이체면 변이체 크기)', () => {
    expect(regenPose(0.5, false).cocoon?.grow).toBe(1);
    expect(regenPose(0.999, false).body).toBeCloseTo(1, 1);
    expect(regenPose(0.999, true).body).toBeCloseTo(1.2, 1);
  });

  it('급성 변이: 회복이 없고 생체량이 2배 빨리 쌓인다', () => {
    const base = setup();
    const doc = setup('sel_docSwarm');
    expect(doc.s.selDoc).toBe('surge');
    for (const k of [base, doc]) {
      const u = stalker(k.s, k.at.x, k.at.y);
      if (k === doc) expect(u.stats.regen).toBeCloseTo(BASE_REGEN - 0.01, 5);
      const e = foe(k.s, k.at.x + 50, k.at.y);
      k.s.mechanic.charge = 0;
      gainBiomass(k.s, e, 300);
    }
    expect(base.s.mechanic.charge).toBeGreaterThan(0);
    expect(doc.s.mechanic.charge).toBeCloseTo(base.s.mechanic.charge * SURGE_MUL, 6);
  });

  it('포식 재생: 재생 조직 몫이 없고, 적을 쓰러뜨린 생체 병력이 45%를 되찾고 잠깐 빨라진다', () => {
    const { s, ctx, at } = setup('sel_docSymbiosis');
    expect(s.selDoc).toBe('feast');
    const u = stalker(s, at.x, at.y, false);
    const other = stalker(s, at.x, at.y + 60);
    expect(u.stats.regen).toBeCloseTo(BASE_REGEN - 0.01, 5);
    u.hp = other.hp = u.stats.maxHp * 0.3;
    const sp = u.stats.moveSpeed;
    run(s, ctx, 1);
    expect(u.hp).toBeCloseTo(u.stats.maxHp * (0.3 + BASE_REGEN - 0.01), 1); // 재생 조직 몫 없음
    u.hp = other.hp = u.stats.maxHp * 0.3;
    const e = foe(s, at.x + 50, at.y, 100);
    damageUnit(s, ctx, e, 9999, u.uid);
    expect(e.hp).toBeLessThanOrEqual(0);
    expect(u.hp).toBeCloseTo(u.stats.maxHp * (0.3 + FEAST_HEAL), 3);
    expect(other.hp).toBeCloseTo(other.stats.maxHp * 0.3, 3); // 친 병력만
    expect(u.buffs.some((b) => b.key === FEAST_KEY)).toBe(true);
    expect(u.stats.moveSpeed).toBeCloseTo(sp * 1.3, 3);
    expect(s.selStats?.feasts).toBe(1);
    // 내 병력이 아닌 것이 쓰러뜨리면 아무 일 없다
    const e2 = foe(s, at.x + 50, at.y, 100);
    damageUnit(s, ctx, e2, 9999, null);
    expect(s.selStats?.feasts).toBe(1);
  });
});
