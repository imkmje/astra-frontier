/** 5.4 외전: 보급 상자·보급품 목표·시간 제한·적 수 상한·궁극기 배수·연속 처치·둥근 선로 */
import { describe, expect, it } from 'vitest';
import { missionById, missions } from '../src/data/registry';
import { isSideOp } from '../src/data/chapters';
import { randomPool } from '../src/data/randomOp';
import { dailyOperation } from '../src/data/daily';
import { killUnit } from '../src/engine/combat';
import { objectiveStatus } from '../src/engine/objectives';
import { CRATE_ALLOY_SHARE, CRATE_LIFE } from '../src/engine/sideOps';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ultOnKill } from '../src/engine/ultimate';

function battle(id: string, main = 'helia', level = 10) {
  const { state: s, ctx } = createBattle({
    mission: missionById.get(id)!, loadout: { mainCommanderId: main, deputyId: 'dp_hana' },
    theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  });
  step(s, ctx);
  return { s, ctx };
}
const far = { x: 2000, y: 700 };

describe('외전 (5.4)', () => {
  it('외전 작전은 오늘의 작전·무작위 전장 후보에 들지 않는다', () => {
    const side = missions.filter(isSideOp);
    expect(side.map((m) => m.id).sort()).toEqual(['miteFest', 'trainHeist']);
    expect(randomPool(missions, 99, () => 1, true).some(isSideOp)).toBe(false);
    for (const d of ['2026-01-01', '2026-05-05', '2026-12-14']) expect(isSideOp(dailyOperation(d, missions, 99)!.mission)).toBe(false);
  });

  it('화물칸을 부수면 상자가 떨어지고, 내 병력이 밟으면 보급품과 자재가 들어온다', () => {
    const { s, ctx } = battle('trainHeist');
    const car = spawnUnit(s, 'en_cargoCar', 'enemy', 'enemyAI', { ...far }, { type: 'idle' })!;
    killUnit(s, ctx, car);
    expect(s.crates?.length).toBe(1);
    expect(s.crates![0].amount).toBe(60);
    const alloy = s.resources.alloy;
    const me = s.units.find((u) => u.side === 'player' && u.stats.moveSpeed > 0)!;
    me.pos = { ...far };
    step(s, ctx);
    expect(s.haul).toBe(60);
    expect(s.crates!.length).toBe(0);
    expect(s.resources.alloy).toBeGreaterThanOrEqual(alloy + 60 * CRATE_ALLOY_SHARE);
  });

  it('금고 열차는 상자 여러 개로 흩어지고, 줍지 않은 상자는 시간이 지나면 사라진다', () => {
    const { s, ctx } = battle('trainHeist');
    const boss = spawnUnit(s, 'en_bossTrain', 'enemy', 'enemyAI', { ...far }, { type: 'idle' })!;
    killUnit(s, ctx, boss);
    const crates = s.crates!;
    expect(crates.length).toBeGreaterThan(1);
    expect(crates.reduce((a, c) => a + c.amount, 0)).toBeGreaterThanOrEqual(396);
    s.time += CRATE_LIFE + 1;
    step(s, ctx);
    expect(s.crates!.length).toBe(0);
    expect(s.haul ?? 0).toBe(0);
  });

  it('보급품을 다 모으면 승리, 시간이 다 되면 패배', () => {
    const a = battle('trainHeist');
    a.s.haul = 1500;
    step(a.s, a.ctx);
    expect(a.s.outcome).toBe('victory');
    const b = battle('trainHeist');
    expect(objectiveStatus(b.s, b.ctx)?.detail).toContain('챙긴 보급품 0/1500');
    b.s.time = 480;
    step(b.s, b.ctx);
    expect(b.s.outcome).toBe('defeat');
    expect(b.s.endReason).toBe('시간이 다 됐습니다');
  });

  it('열차는 둥근 선로를 몇 바퀴든 돈다 (사라지지 않는다)', () => {
    const { s, ctx } = battle('trainHeist');
    const path = ctx.mission.map.paths[0];
    expect(path.points[0]).toBe(path.points[path.points.length - 1]);
    s.time = 13;
    for (let i = 0; i < 60 * 30; i++) step(s, ctx); // 30초
    const cars = s.units.filter((u) => u.waveId === 't1');
    expect(cars.length).toBeGreaterThan(0);
    const last = cars[0];
    // 마지막 구간으로 옮겨 놓고 끝까지 달리게 한다
    const end = ctx.pointDefs.get(path.points[path.points.length - 2])!.pos;
    last.pos = { ...end };
    if (last.order.type === 'followPath') last.order = { ...last.order, index: path.points.length - 1 };
    for (let i = 0; i < 60 * 25; i++) step(s, ctx);
    expect(s.units.includes(last) || last.hp <= 0).toBe(true);
    if (last.hp > 0 && last.order.type === 'followPath') expect(last.order.index).toBeLessThan(path.points.length - 1);
  });

  it('진드기 대축제: 살아 있는 적이 80을 넘지 않는다', () => {
    const { s, ctx } = battle('miteFest');
    s.units = s.units.filter((u) => u.side !== 'player' || u.stats.moveSpeed === 0);
    for (let i = 0; i < 60 * 90; i++) {
      step(s, ctx);
      if (s.outcome !== 'running') break;
      const n = s.units.filter((u) => u.side === 'enemy' && u.hp > 0).length;
      expect(n).toBeLessThanOrEqual(80);
    }
  });

  it('진드기 대축제: 궁극기 게이지가 3배로 차고, 연속 처치를 센다', () => {
    const a = battle('miteFest', 'helia', 20);
    const b = battle('trainHeist', 'helia', 20);
    expect(a.s.ult?.player?.chargeMul).toBe(3);
    a.s.ult!.player!.charge = 0; b.s.ult!.player!.charge = 0;
    const m1 = spawnUnit(a.s, 'en_mite', 'enemy', 'enemyAI', { ...far }, { type: 'idle' })!;
    const m2 = spawnUnit(b.s, 'en_mite', 'enemy', 'enemyAI', { ...far }, { type: 'idle' })!;
    ultOnKill(a.s, m1); ultOnKill(b.s, m2);
    expect(a.s.ult!.player!.charge).toBeCloseTo(b.s.ult!.player!.charge * 3, 5);

    const { s, ctx } = battle('miteFest');
    for (let i = 0; i < 5; i++) {
      const m = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { ...far }, { type: 'idle' })!;
      killUnit(s, ctx, m);
      s.time += 1;
    }
    expect(s.combo?.n).toBe(5);
    s.time += 3.5;
    step(s, ctx);
    expect(s.combo?.n).toBe(0);
    expect(s.combo?.best).toBe(5);
  });
});
