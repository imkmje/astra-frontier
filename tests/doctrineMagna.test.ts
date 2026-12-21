/* 마그나 교리 — 고철 요새 · 끌어모으기 · 거인 조립. 교리가 없으면 고물상 장부(체력 +6%)와 평범한 자석 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { useMechanicAt } from '../src/engine/mechanics';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { FORT_MAX, GOLEM_HP, GOLEM_LIFE, GOLEM_RECHARGE, PULL_RECHARGE, golemCount, magDoctrine, pullDamage } from '../src/engine/magnaDoc';
import { missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'magna', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.salvage = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const kill = (s: BattleState, ctx: Ctx, id: string, x: number, y: number) => {
  const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  damageUnit(s, ctx, e, 99999, null, 99);
};
const foe = (s: BattleState, id: string, x: number, y: number) => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 5000 - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -0.99 }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'armor', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const mine = (s: BattleState, id: string) => s.units.filter((u) => u.hp > 0 && u.controller !== 'enemyAI' && u.side === 'player' && u.defId === id);
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('마그나 교리', () => {
  it('교리 없음: 체력 +6%, 포탑·벽은 40초 뒤 무너지고, 중장갑만 끌려오며, 게 5기는 합쳐진다', () => {
    const { s, ctx, at } = setup();
    expect(magDoctrine(s)).toBeNull();
    const tow = spawnUnit(s, 'mag_tow', 'player', 'player', { x: at.x - 60, y: at.y }, { type: 'idle' })!;
    const other = setup('mag_docHaul');
    const tow2 = spawnUnit(other.s, 'mag_tow', 'player', 'player', other.at, { type: 'idle' })!;
    expect(tow.stats.maxHp / tow2.stats.maxHp).toBeCloseTo(1.06, 2);
    const light = foe(s, 'en_infantry', at.x + 250, at.y);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(dist(light.pos, at)).toBeGreaterThan(200); // 보통 적은 끌려오지 않는다
    expect(mine(s, 'mag_junkTurret').length).toBe(1);
    run(s, ctx, 41);
    expect(mine(s, 'mag_junkTurret').length).toBe(0);
    for (let i = 0; i < 5; i++) spawnUnit(s, 'mag_crab', 'player', 'player', { x: at.x + i * 10, y: at.y + 80 }, { type: 'idle' });
    run(s, ctx, 1);
    expect(mine(s, 'mag_golem').length).toBe(1);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(magDoctrine(setup('mag_docMagnet', 14).s)).toBeNull();
  });

  it('고철 요새: 포탑·벽이 무너지지 않고 6개까지 남는다. 중장갑을 끌지 않는다. ', () => {
    const { s, ctx, at } = setup('mag_docHaul');
    expect(magDoctrine(s)).toBe('fort');
    spawnUnit(s, 'mag_tow', 'player', 'player', { x: at.x - 60, y: at.y }, { type: 'idle' });
    const heavy = foe(s, 'en_crusher', at.x + 230, at.y);
    const before = { ...heavy.pos };
    // 쇳덩이 무게 8 → 3개
    for (let k = 0; k < 8; k++) kill(s, ctx, 'en_infantry', at.x + 30, at.y + k * 10);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(dist(heavy.pos, before)).toBeLessThan(5);
    const built = () => s.units.filter((u) => u.hp > 0 && (u.defId === 'mag_junkTurret' || u.defId === 'mag_scrapWall'));
    expect(built().length).toBe(3);
    run(s, ctx, 45);
    expect(built().length).toBe(3);
    // 더 세우면 6개에서 오래된 것부터 무너진다
    for (let r = 0; r < 2; r++) {
      for (let k = 0; k < 8; k++) kill(s, ctx, 'en_infantry', at.x + 30, at.y - 100 + k * 10);
      s.mechanic.charge = 1;
      useMechanicAt(s, ctx, { x: at.x, y: at.y - 100 });
    }
    expect(built().length).toBe(FORT_MAX);
  });

  it('끌어모으기: 아무것도 세우지 않고, 둘레의 보통 적까지 끌어와 묶고 피해. 충전이 빠르다', () => {
    const { s, ctx, at } = setup('mag_docForge');
    expect(magDoctrine(s)).toBe('pull');
    spawnUnit(s, 'mag_tow', 'player', 'player', { x: at.x - 60, y: at.y }, { type: 'idle' });
    for (let k = 0; k < 5; k++) kill(s, ctx, 'en_infantry', at.x + 30, at.y + k * 10); // 무게 5
    const light = foe(s, 'en_infantry', at.x + 300, at.y);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(s.units.some((u) => u.hp > 0 && (u.defId === 'mag_junkTurret' || u.defId === 'mag_scrapWall'))).toBe(false);
    expect(dist(light.pos, at)).toBeLessThan(300 - 150);
    expect(5000 - light.hp).toBeGreaterThanOrEqual(pullDamage(5) - 1);
    expect(light.slowUntil).toBeGreaterThan(s.time + 1);
    s.mechanic.charge = 0;
    run(s, ctx, 40 * PULL_RECHARGE + 0.5);
    expect(s.mechanic.charge).toBe(1);
  });

  it('거인 조립: 포탑·벽 대신 고철 거인을 세우고(쇳덩이 12마다 하나 더, 최대 2), 체력 70%·15초. 게는 합쳐지지 않고 충전이 느리다', () => {
    const { s, ctx, at } = setup('mag_docMagnet');
    expect(magDoctrine(s)).toBe('golem');
    expect([golemCount(0), golemCount(11), golemCount(12), golemCount(40)]).toEqual([1, 1, 2, 2]);
    spawnUnit(s, 'mag_tow', 'player', 'player', { x: at.x - 60, y: at.y }, { type: 'idle' });
    for (let k = 0; k < 12; k++) kill(s, ctx, 'en_infantry', at.x + 30, at.y + (k % 6) * 10);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(s.units.some((u) => u.hp > 0 && (u.defId === 'mag_junkTurret' || u.defId === 'mag_scrapWall'))).toBe(false);
    const g = mine(s, 'mag_golem');
    expect(g.length).toBe(2);
    expect(g[0].hp / g[0].stats.maxHp).toBeCloseTo(GOLEM_HP, 2);
    for (let i = 0; i < 5; i++) spawnUnit(s, 'mag_crab', 'player', 'player', { x: at.x + i * 10, y: at.y + 200 }, { type: 'idle' });
    run(s, ctx, 2);
    expect(mine(s, 'mag_crab').length).toBe(5);
    run(s, ctx, GOLEM_LIFE);
    expect(mine(s, 'mag_golem').length).toBe(0);
    s.mechanic.charge = 0;
    run(s, ctx, 41);
    expect(s.mechanic.charge).toBeCloseTo(41 / (40 * GOLEM_RECHARGE), 1);
  });
});
