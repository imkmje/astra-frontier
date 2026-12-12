/* 3.36: 마그나 · 거대 자석 + 고물 게 합체 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { magnetBuilds, mechanicTargetValid, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { damageUnit } from '../src/engine/combat';
import { missions, commanders } from '../src/data/registry';

function setup() {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'magna', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.salvage = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const kill = (s: ReturnType<typeof setup>['s'], ctx: ReturnType<typeof setup>['ctx'], id: string, x: number, y: number) => {
  const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  damageUnit(s, ctx, e, 99999, null, 99);
};
const magnet = () => {
  const m = commanders.find((c) => c.id === 'magna')!.mechanic!;
  if (m.type !== 'magnet') throw new Error('magnet 아님');
  return m;
};

describe('마그나 (3.36)', () => {
  it('사령관 자료가 등록되어 있다', () => {
    const c = commanders.find((x) => x.id === 'magna')!;
    expect(c.origin).toBe('고철');
    expect(c.mechanic?.type).toBe('magnet');
    expect(c.units).toHaveLength(4);
  });

  it('쓰러진 적은 쇳덩이로 남고, 자석이 그 무게만큼 포탑·벽을 세운다 (구역 안 자재 잔해도 끌려온다)', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'mag_tow', 'player', 'player', { x: at.x - 60, y: at.y }, { type: 'idle' });
    // 보통 적 5기(무게 5) + 중장갑 1기(무게 3) = 8 → 기본 2 + 8/4 = 4개
    for (let k = 0; k < 5; k++) kill(s, ctx, 'en_infantry', at.x + 40, at.y + k * 15);
    kill(s, ctx, 'en_crusher', at.x + 20, at.y - 40);
    kill(s, ctx, 'en_infantry', at.x + 900, at.y); // 구역 밖
    expect((s.mechanic.scrap ?? []).reduce((a, p) => a + p.n, 0)).toBe(9);
    s.salvage = [{ pos: { x: at.x + 30, y: at.y }, amount: 50, until: s.time + 30 }];
    expect(mechanicTargetValid(s, ctx, at)).toBe(false); // 충전 전
    s.mechanic.charge = 1;
    const alloy = s.resources.alloy;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(s.resources.alloy - alloy).toBeCloseTo(50, 5);
    expect(s.mechanic.scrap).toHaveLength(1); // 구역 밖 것만 남는다
    const built = s.units.filter((u) => (u.defId === 'mag_junkTurret' || u.defId === 'mag_scrapWall') && u.hp > 0);
    expect(built.length).toBe(magnetBuilds(magnet(), 8));
    expect(built.length).toBe(3); // 4.54.1 최대 3개
    expect(built.some((u) => u.defId === 'mag_junkTurret')).toBe(true);
    expect(built.some((u) => u.defId === 'mag_scrapWall')).toBe(true);
    expect(built.every((u) => u.controller === 'defense')).toBe(true);
    expect(s.mechanic.charge).toBe(0);
    // 40초 뒤 무너지고, 남은 쇳덩이도 45초면 녹슨다
    for (let i = 0; i < 30 * 46; i++) step(s, ctx);
    expect(s.units.filter((u) => u.defId === 'mag_junkTurret' || u.defId === 'mag_scrapWall')).toHaveLength(0);
    expect(s.mechanic.scrap ?? []).toHaveLength(0);
  });

  it('쇳덩이가 없어도 포탑·벽 1개는 세운다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'mag_tow', 'player', 'player', { x: at.x - 60, y: at.y }, { type: 'idle' });
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(s.units.filter((u) => u.defId === 'mag_junkTurret' || u.defId === 'mag_scrapWall')).toHaveLength(1);
  });

  it('자석: 둘레의 적 중장갑만 끌려와 묶이고, 가벼운 적은 그대로다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'mag_tow', 'player', 'player', { x: at.x - 60, y: at.y }, { type: 'idle' });
    const heavy = spawnUnit(s, 'en_crusher', 'enemy', 'enemyAI', { x: at.x + 220, y: at.y }, { type: 'idle' })!;
    const light = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x, y: at.y + 200 }, { type: 'idle' })!;
    const lightPos = { ...light.pos };
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(heavy.pos.x).toBeLessThan(at.x + 220 - 60);
    expect(heavy.slowUntil).toBeGreaterThan(s.time + 1);
    expect(light.pos).toEqual(lightPos);
  });

  it('고물 게 5기가 모이면 고철 거인 하나로 합쳐진다', () => {
    const { s, ctx, at } = setup();
    for (let k = 0; k < 4; k++) spawnUnit(s, 'mag_crab', 'player', 'player', { x: at.x + k * 15, y: at.y }, { type: 'idle' });
    for (let i = 0; i < 30; i++) step(s, ctx);
    expect(s.units.filter((u) => u.defId === 'mag_golem')).toHaveLength(0); // 4기로는 안 된다
    const fifth = spawnUnit(s, 'mag_crab', 'player', 'player', { x: at.x + 30, y: at.y + 20 }, { type: 'idle' })!;
    fifth.hp = fifth.stats.maxHp * 0.5; // 다친 게가 섞이면 거인도 그만큼 덜 찬다
    for (let i = 0; i < 30; i++) step(s, ctx);
    expect(s.units.filter((u) => u.defId === 'mag_crab' && u.hp > 0)).toHaveLength(0);
    const golem = s.units.filter((u) => u.defId === 'mag_golem' && u.hp > 0);
    expect(golem).toHaveLength(1);
    expect(golem[0].controller).toBe('player');
    expect(golem[0].hp).toBeLessThan(golem[0].stats.maxHp * 0.95);
    expect(golem[0].hp).toBeGreaterThan(golem[0].stats.maxHp * 0.8);
  });

  it('멀리 흩어진 게는 합쳐지지 않는다', () => {
    const { s, ctx, at } = setup();
    for (let k = 0; k < 5; k++) spawnUnit(s, 'mag_crab', 'player', 'player', { x: at.x + k * 200, y: at.y }, { type: 'idle' });
    for (let i = 0; i < 30; i++) step(s, ctx);
    expect(s.units.filter((u) => u.defId === 'mag_golem')).toHaveLength(0);
  });

  it('AI 규칙: 맞붙은 병력이 3기 이상이면 자석을 내린다', () => {
    const { s, ctx, at } = setup();
    for (let k = 0; k < 3; k++) spawnUnit(s, 'mag_tow', 'player', 'player', { x: at.x, y: at.y + k * 30 }, { type: 'idle' });
    spawnUnit(s, 'en_crusher', 'enemy', 'enemyAI', { x: at.x + 200, y: at.y }, { type: 'idle' });
    s.mechanic.charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(s.units.some((u) => u.defId === 'mag_junkTurret')).toBe(true);
  });
});
