/* 그리트 교리 — 고철 껴입기 · 고철 폭파 · 재기동. 교리가 없으면 덧댄 장갑(비용 -10%)과 평범한 재조립 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step, unitCostOf } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { killUnit } from '../src/engine/combat';
import { useMechanicAt } from '../src/engine/mechanics';
import { MINE_FUSE, RISE_DELAY, RISE_HP, RISE_RECHARGE, WEAR_HEAL, WEAR_MAX, blastDamage, grtDoctrine } from '../src/engine/gritDoc';
import { missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'grit', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const mine = (s: BattleState, id: string) => s.units.filter((u) => u.hp > 0 && u.controller === 'player' && u.defId === id);

describe('그리트 교리', () => {
  it('교리 없음: 비용 -10%, 쓰러지면 잔해, 재조립은 다시 세운다', () => {
    const { s, ctx, at } = setup();
    expect(grtDoctrine(s)).toBeNull();
    expect(unitCostOf(s, 'grt_scrapper').alloy / unitCostOf(setup('grt_docSalvage').s, 'grt_scrapper').alloy).toBeCloseTo(0.9, 1);
    const a = spawnUnit(s, 'grt_scrapper', 'player', 'player', at)!;
    spawnUnit(s, 'grt_scrapper', 'player', 'player', { x: at.x + 30, y: at.y })!;
    killUnit(s, ctx, a);
    expect(s.mechanic.wrecks).toHaveLength(1);
    expect(s.mechanic.wrecks![0].rise).toBeUndefined();
    run(s, ctx, RISE_DELAY + 1);
    expect(mine(s, 'grt_scrapper')).toHaveLength(1);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(mine(s, 'grt_scrapper')).toHaveLength(2);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(grtDoctrine(setup('grt_docRivet', 14).s)).toBeNull();
  });

  it('고철 껴입기: 곁의 가장 다친 병력이 잔해를 덧대 입는다(체력 +20%, 장갑 +1). 잔해는 남는다', () => {
    const { s, ctx, at } = setup('grt_docSalvage');
    expect(grtDoctrine(s)).toBe('wear');
    const dead = spawnUnit(s, 'grt_scrapper', 'player', 'player', at)!;
    const hurt = spawnUnit(s, 'grt_buggy', 'player', 'player', { x: at.x + 60, y: at.y })!;
    const fine = spawnUnit(s, 'grt_scrapper', 'player', 'player', { x: at.x - 60, y: at.y })!;
    hurt.hp = hurt.stats.maxHp * 0.3;
    const armor = hurt.stats.armor;
    killUnit(s, ctx, dead);
    expect(s.mechanic.wrecks).toHaveLength(1);
    expect(hurt.hp).toBeCloseTo(hurt.stats.maxHp * (0.3 + WEAR_HEAL), 3);
    expect(hurt.stats.armor).toBe(armor + 1);
    expect(fine.grtPlates).toBeUndefined();
    // 장갑은 +4 까지만 쌓인다
    for (let i = 0; i < WEAR_MAX + 2; i++) {
      hurt.hp = 10;
      killUnit(s, ctx, spawnUnit(s, 'grt_scrapper', 'player', 'player', { x: at.x + 40, y: at.y + 20 })!);
    }
    expect(hurt.grtPlates).toBe(WEAR_MAX);
    expect(hurt.stats.armor).toBe(armor + WEAR_MAX);
  });

  it('고철 껴입기: 멀리 있는 병력은 받지 않는다', () => {
    const { s, ctx, at } = setup('grt_docSalvage');
    const far = spawnUnit(s, 'grt_scrapper', 'player', 'player', { x: at.x + 400, y: at.y })!;
    far.hp = 10;
    killUnit(s, ctx, spawnUnit(s, 'grt_scrapper', 'player', 'player', at)!);
    expect(far.grtPlates).toBeUndefined();
    expect(far.hp).toBe(10);
  });

  it('고철 지뢰: 적이 다가온 잔해가 0.6초 뒤 터져 둘레 적에게 피해를 주고 사라진다', () => {
    const { s, ctx, at } = setup('grt_docOverbuilt');
    expect(grtDoctrine(s)).toBe('mine');
    killUnit(s, ctx, spawnUnit(s, 'grt_scrapper', 'player', 'player', at)!);
    killUnit(s, ctx, spawnUnit(s, 'grt_hulk', 'player', 'player', { x: at.x + 600, y: at.y })!);
    run(s, ctx, 2);
    expect(s.mechanic.wrecks).toHaveLength(2); // 적이 없으면 그대로
    const foe = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 10, y: at.y + 20 }, { type: 'idle' })!;
    foe.stats.maxHp = foe.hp = 5000; foe.stats.armor = 0; foe.stats.moveSpeed = 0;
    run(s, ctx, 0.3);
    expect(s.mechanic.wrecks![0].boom).toBeDefined();
    expect(foe.hp).toBe(5000);
    run(s, ctx, MINE_FUSE + 0.2);
    expect(s.mechanic.wrecks).toHaveLength(1);
    expect(s.mechanic.wrecks![0].defId).toBe('grt_hulk');
    expect(5000 - foe.hp).toBeGreaterThan(blastDamage('grt_scrapper') * 0.8);
    expect(s.docTally?.blast).toBe(1);
  });

  it('교리 없음: 잔해는 터지지 않는다', () => {
    const { s, ctx, at } = setup();
    killUnit(s, ctx, spawnUnit(s, 'grt_scrapper', 'player', 'player', at)!);
    const foe = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 10, y: at.y + 20 }, { type: 'idle' })!;
    foe.stats.moveSpeed = 0;
    const hp = foe.hp;
    run(s, ctx, 2);
    expect(s.mechanic.wrecks).toHaveLength(1);
    expect(foe.hp).toBe(hp);
  });

  it('재기동: 쓰러진 병력이 5초 뒤 체력 30%로 저절로 일어서고, 두 번째는 일어서지 않는다. 충전은 느리다', () => {
    const { s, ctx, at } = setup('grt_docRivet');
    expect(grtDoctrine(s)).toBe('rise');
    killUnit(s, ctx, spawnUnit(s, 'grt_buggy', 'player', 'player', at)!);
    expect(s.mechanic.wrecks).toHaveLength(1);
    run(s, ctx, RISE_DELAY - 0.5);
    expect(mine(s, 'grt_buggy')).toHaveLength(0);
    run(s, ctx, 1);
    const [u] = mine(s, 'grt_buggy');
    expect(u).toBeTruthy();
    expect(u.grtRisen).toBe(true);
    expect(u.hp / u.stats.maxHp).toBeCloseTo(RISE_HP, 2);
    expect(s.mechanic.wrecks).toHaveLength(0);
    killUnit(s, ctx, u);
    expect(s.mechanic.wrecks).toHaveLength(1);
    run(s, ctx, RISE_DELAY + 1);
    expect(mine(s, 'grt_buggy')).toHaveLength(0);
    s.mechanic.charge = 0;
    run(s, ctx, 36);
    expect(s.mechanic.charge).toBeLessThan(1);
    expect(s.mechanic.charge).toBeCloseTo(36 / (35 * RISE_RECHARGE), 1);
  });
});
