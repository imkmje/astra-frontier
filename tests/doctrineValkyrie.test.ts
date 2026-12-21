/* 발키리 교리 — 궤도 회수 · 일제 강하 · 직격 강하. 교리가 없으면 강하 돌입·강하 신호기 그대로 */
import { describe, it, expect } from 'vitest';
import { armyCount, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { tryDropProduced } from '../src/engine/mechanics';
import { RECALL_AWAY, RECALL_KEY, STRIKE_DMG, STRIKE_SELF, WAVE_KEY, WAVE_N, WAVE_WAIT, vkDoctrine } from '../src/engine/valkyrieDoc';
import { missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'valkyrie07', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.auto.produceSet = []; s.auto.skillSet = [];
  step(s, ctx);
  s.units = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at, base: base.pos };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const still = [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }, { stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }];
const foe = (s: BattleState, x: number, y: number, hp = 50000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, still[0]]);
  u.hp = u.stats.maxHp; return u;
};
const mine = (s: BattleState, id = 'v07_shockRifleman') => s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.defId === id);

describe('발키리 교리', () => {
  it('교리 없음: 강하 돌입(투입 직후 빨라짐) 그대로, 포드는 신호기에 하나씩', () => {
    const { s, ctx, at } = setup();
    expect(vkDoctrine(s)).toBeNull();
    s.mechanic.beacon = { ...at };
    expect(tryDropProduced(s, 'v07_shockRifleman')).toBe(true);
    expect(s.drops.length).toBe(1);
    run(s, ctx, 2);
    const u = mine(s)[0];
    expect(u).toBeDefined();
    expect(u.stats.moveSpeed).toBeGreaterThan(62 * 1.2);
    // 크게 다쳐도 끌어올리지 않는다
    damageUnit(s, ctx, u, u.stats.maxHp * 0.9);
    expect(u.hp).toBeGreaterThan(0);
    expect(s.vkOrbit ?? []).toHaveLength(0);
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('vk_docSpear', 10);
    expect(vkDoctrine(s)).toBeNull();
  });

  it('궤도 회수: 크게 다치면 사라졌다가 12초 뒤 신호기에 온전히 다시 떨어지고, 그 뒤엔 한동안 다시 올라가지 않는다', () => {
    const { s, ctx, at } = setup('vk_docOrbital');
    expect(vkDoctrine(s)).toBe('recall');
    s.mechanic.beacon = { ...at };
    const u = spawnUnit(s, 'v07_heavyDropper', 'player', 'player', { ...at })!;
    expect(u.stats.moveSpeed).toBeCloseTo(48, 0); // 강하 돌입 없음
    damageUnit(s, ctx, u, u.stats.maxHp * 0.5); // 아직 30% 위
    expect(u.hp).toBeGreaterThan(0);
    damageUnit(s, ctx, u, u.stats.maxHp * 2);
    expect(u.hp).toBe(0);
    expect(s.vkOrbit).toHaveLength(1);
    expect(armyCount(s)).toBe(1); // 궤도에 있어도 병력 상한에 든다
    run(s, ctx, RECALL_AWAY - 0.5);
    expect(mine(s, 'v07_heavyDropper')).toHaveLength(0);
    run(s, ctx, 3);
    const back = mine(s, 'v07_heavyDropper');
    expect(back).toHaveLength(1);
    expect(back[0].hp).toBeCloseTo(back[0].stats.maxHp, 0);
    expect(Math.hypot(back[0].pos.x - at.x, back[0].pos.y - at.y)).toBeLessThan(80);
    expect(back[0].buffs.some((b) => b.key === RECALL_KEY)).toBe(true);
    // 대기 중에는 그냥 쓰러진다
    damageUnit(s, ctx, back[0], back[0].stats.maxHp * 2 + 9999);
    expect(s.vkOrbit).toHaveLength(0);
  });

  it('궤도 회수: 공장 병종(점프 강습병)·시간 정해진 소환물은 끌어올리지 않는다', () => {
    const { s, ctx, at } = setup('vk_docOrbital');
    const j = spawnUnit(s, 'v07_jumpAssaulter', 'player', 'player', { ...at })!;
    damageUnit(s, ctx, j, j.stats.maxHp * 0.9);
    expect(j.hp).toBeGreaterThan(0);
    const h = spawnUnit(s, 'v07_heavyDropper', 'player', 'player', { ...at })!;
    h.expireAt = s.time + 20;
    damageUnit(s, ctx, h, h.stats.maxHp * 0.9);
    expect(h.hp).toBeGreaterThan(0);
    expect(s.vkOrbit ?? []).toHaveLength(0);
  });

  it('일제 강하: 5기가 모일 때까지 내리지 않다가 한꺼번에 떨어지고, 함께 내린 병력은 빨라진다', () => {
    const { s, ctx, at } = setup('vk_docVeteran');
    s.mechanic.beacon = { ...at };
    for (let i = 0; i < WAVE_N - 1; i++) expect(tryDropProduced(s, 'v07_shockRifleman')).toBe(true);
    run(s, ctx, 3);
    expect(s.drops).toHaveLength(0);
    expect(mine(s)).toHaveLength(0);
    expect(armyCount(s)).toBe(WAVE_N - 1);
    tryDropProduced(s, 'v07_shockRifleman');
    run(s, ctx, 0.1);
    expect(s.drops).toHaveLength(WAVE_N);
    run(s, ctx, 3);
    const got = mine(s);
    expect(got).toHaveLength(WAVE_N);
    for (const u of got) {
      expect(u.buffs.some((b) => b.key === WAVE_KEY)).toBe(true);
      expect(Math.hypot(u.pos.x - at.x, u.pos.y - at.y)).toBeLessThan(120);
    }
    expect(got[0].stats.moveSpeed).toBeCloseTo(62 * 1.3, 0);
  });

  it('일제 강하: 덜 모여도 18초 기다리면 떨어진다 (신호기가 없으면 기지 앞)', () => {
    const { s, ctx, base } = setup('vk_docVeteran');
    tryDropProduced(s, 'v07_orbitalSniper');
    run(s, ctx, WAVE_WAIT - 1);
    expect(mine(s, 'v07_orbitalSniper')).toHaveLength(0);
    run(s, ctx, 4);
    const u = mine(s, 'v07_orbitalSniper')[0];
    expect(u).toBeDefined();
    expect(Math.hypot(u.pos.x - base.x, u.pos.y - base.y)).toBeLessThan(260);
  });

  it('직격 강하: 신호기 둘레의 적 무리 위로 떨어져 피해·묶음, 내린 병력은 체력을 잃은 채', () => {
    const { s, ctx, at } = setup('vk_docSpear');
    s.mechanic.beacon = { ...at };
    const group = [foe(s, at.x + 200, at.y), foe(s, at.x + 220, at.y + 20), foe(s, at.x + 190, at.y - 25)];
    foe(s, at.x - 250, at.y); // 홀로 선 적은 고르지 않는다
    expect(tryDropProduced(s, 'v07_shockRifleman')).toBe(true);
    expect(Math.hypot(s.drops[0].pos.x - (at.x + 200), s.drops[0].pos.y - at.y)).toBeLessThan(50);
    run(s, ctx, 1.7);
    const u = mine(s)[0];
    expect(u).toBeDefined();
    for (const g of group) {
      expect(g.stats.maxHp - g.hp).toBeGreaterThanOrEqual(STRIKE_DMG - 5);
      expect(g.slowUntil).toBeGreaterThan(s.time);
    }
    expect(u.hp).toBeLessThan(u.stats.maxHp * (1 - STRIKE_SELF) + 1);
    expect(s.vkStats?.strikes).toBe(1);
  });

  it('직격 강하: 둘레에 적이 없으면 신호기에 그냥 내린다', () => {
    const { s, ctx, at } = setup('vk_docSpear');
    s.mechanic.beacon = { ...at };
    tryDropProduced(s, 'v07_shockRifleman');
    run(s, ctx, 2);
    const u = mine(s)[0];
    expect(u.hp).toBeCloseTo(u.stats.maxHp, 0);
    expect(s.vkStats?.strikes ?? 0).toBe(0);
  });
});
