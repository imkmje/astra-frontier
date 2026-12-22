/** 5.44 움직이는 전장: 이어지는 다리 · 부서지는 벽 · 거울탑의 빛길 · 빛바람 */
import { describe, expect, it } from 'vitest';
import { missionById, missions } from '../src/data/registry';
import { BEAM_KEY, BRIDGE_WAIT, BRIDGE_WARN, WIND_BOSS, WIND_DAMAGE, WIND_SWEEP, beamsOf, fieldMission, gateOpen, gatePoly, inPolygon, markWall, sheltered, wallAt } from '../src/engine/fieldWorks';
import { blockedAt, findPath, navOf } from '../src/engine/nav';
import { commandMove, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { startBot, runBot } from './bot';
import type { MissionDef, Vec2 } from '../src/engine/types';

const trial = missionById.get('mirrorTrial')!;
const at = (id: string) => trial.map.points.find((p) => p.id === id)!.pos;
/** 공세·수비대·바람 없는 전장 */
function quiet(over: Partial<MissionDef> = {}) {
  const mission: MissionDef = { ...trial, waves: [], winds: [], radioScript: [], map: { ...trial.map, points: trial.map.points.map((p) => ({ ...p, garrison: undefined })) }, ...over };
  const { state: s, ctx } = createBattle({ mission, loadout: { mainCommanderId: 'helia', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10 });
  s.units = [];
  const run = (sec: number) => { const end = s.time + sec; while (s.time < end - 1e-6) step(s, ctx); };
  const own = (id: string, side: 'player' | 'enemy') => { s.points[id].owner = side; s.points[id].captureProgress = side === 'player' ? 1 : -1; };
  const foot = (p: Vec2, side: 'player' | 'enemy' = 'player') => spawnUnit(s, side === 'player' ? 'bor_rifle' : 'en_infantry', side, side === 'player' ? 'player' : 'enemyAI', { ...p }, { type: 'idle' })!;
  return { s, ctx, run, own, foot };
}
const bridge = trial.map.terrain.gates!.find((g) => g.kind === 'bridge')!;
const mid: Vec2 = { x: 975, y: 750 };

describe('움직이는 전장이 있는 작전', () => {
  const list = missions.filter((m) => m.map.terrain.gates?.length || m.map.terrain.chasms?.length);
  it('문이 다 닫혀 있어도 모든 거점과 적 출현지가 기지로 이어지고, 문을 열면 더 가깝다', () => {
    expect(list.length).toBeGreaterThan(0);
    for (const m of list) {
      const base = m.map.points.find((p) => p.kind === 'playerBase')!.pos, gates = m.map.terrain.gates ?? [];
      const shut = navOf(fieldMission(m, {}))!, open = navOf(fieldMission(m, Object.fromEntries(gates.map((g) => [g.id, true]))))!;
      for (const p of m.map.points) if (p.kind !== 'waypoint' && p.kind !== 'playerBase') expect(findPath(shut, p.pos, base), `${m.id} ${p.id}`).not.toBeNull();
      for (const g of gates) {
        const c = gatePoly(g).reduce((a, v) => ({ x: a.x + v.x / 4, y: a.y + v.y / 4 }), { x: 0, y: 0 });
        expect(blockedAt(shut, c)).toBe(true); expect(blockedAt(open, c)).toBe(false);
        expect(m.map.points.some((p) => p.id === g.pointId)).toBe(true);
      }
    }
  });
  it('움직이는 전장이 없는 작전은 원래 작전 자료를 그대로 쓴다', () => {
    const m = missionById.get('skyGate')!;
    expect(fieldMission(m, {})).toBe(m);
    const { state, ctx } = createBattle({ mission: m, loadout: { mainCommanderId: 'helia', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5 });
    for (let i = 0; i < 60; i++) step(state, ctx);
    expect(ctx.mission).toBe(m); expect(state.fw).toBeUndefined();
  });
});

describe('이어지는 다리', () => {
  const far: Vec2 = { x: 1160, y: 750 };
  it('끊겨 있으면 돌아가고, 장치를 차지하면 곧장 건넌다', () => {
    const secs = (open: boolean) => {
      const { s, ctx, run, own, foot } = quiet();
      if (open) { own('bridgeCtl', 'player'); run(0.1); }
      expect(gateOpen(s, 'bridge')).toBe(open);
      const u = foot({ x: 800, y: 750 });
      commandMove(s, [u.uid], far, false);
      let n = 0, crossed = false;
      while (n++ < 60 * 30 && Math.hypot(u.pos.x - far.x, u.pos.y - far.y) > 40) { step(s, ctx); if (inPolygon(u.pos, gatePoly(bridge))) crossed = true; }
      expect(crossed).toBe(open);
      return n / 30;
    };
    const a = secs(true), b = secs(false);
    expect(b).toBeLessThan(59); expect(b).toBeGreaterThan(a * 2);
  });
  it('골짜기에는 걷는 병력이 들어가지 못한다', () => {
    const { s, run, foot } = quiet();
    const u = foot({ x: 980, y: 480 });
    run(2);
    for (const c of trial.map.terrain.chasms!) expect(inPolygon(u.pos, c)).toBe(false);
    expect(s.units).toContain(u);
  });
  it('적이 빼앗으면 예고 뒤 걷히고, 다리 위 병력은 둑으로 물러선다. 되찾으면 걷히지 않는다', () => {
    const { s, run, own, foot } = quiet();
    own('bridgeCtl', 'player'); run(0.1);
    own('bridgeCtl', 'enemy'); run(BRIDGE_WARN - 1);
    expect(gateOpen(s, 'bridge')).toBe(true);
    own('bridgeCtl', 'player'); run(BRIDGE_WARN + 1);
    expect(gateOpen(s, 'bridge')).toBe(true);
    const u = foot(mid);
    own('bridgeCtl', 'enemy'); run(BRIDGE_WARN + 1);
    expect(gateOpen(s, 'bridge')).toBe(true); // 위에 병력이 있으면 조금 기다린다
    run(BRIDGE_WAIT);
    expect(gateOpen(s, 'bridge')).toBe(false);
    expect(u.hp).toBeGreaterThan(0);
    expect(inPolygon(u.pos, gatePoly(bridge))).toBe(false);
  });
  it('저장했다 불러와도 다리 상태가 이어진다', () => {
    const { s, ctx, run, own } = quiet();
    own('bridgeCtl', 'player'); run(0.1);
    const re = createBattle({ mission: fieldMission(ctx.mission, {}), loadout: { mainCommanderId: 'helia', deputyId: 'dp_hana' }, theme: ctx.theme, commanderLevel: 10 });
    const s2 = JSON.parse(JSON.stringify(s)) as typeof s;
    step(s2, re.ctx);
    expect(blockedAt(navOf(re.ctx.mission)!, mid)).toBe(false);
  });
});

describe('부서지는 벽', () => {
  it('부수기로 정하기 전에는 쏘지 않고, 정하면 부수어 길이 열린다', () => {
    const { s, ctx, run, foot } = quiet();
    const p = at('wallPt'), hp = s.points.wallPt.hp!;
    const us = Array.from({ length: 8 }, (_, i) => foot({ x: p.x - 130, y: p.y - 80 + i * 22 }));
    run(4);
    expect(s.points.wallPt.hp).toBe(hp);
    expect(wallAt(s, ctx, p)?.id).toBe('wallPt');
    markWall(s, ctx, 'wallPt');
    commandMove(s, us.map((u) => u.uid), p, true);
    run(5);
    expect(s.points.wallPt.hp!).toBeLessThan(hp);
    s.points.wallPt.hp = 0; run(0.1);
    expect(gateOpen(s, 'wall')).toBe(true);
    expect(blockedAt(navOf(ctx.mission)!, p)).toBe(false);
    expect(wallAt(s, ctx, p)).toBeNull();
  });
});

describe('거울탑의 빛길', () => {
  it('이어진 두 탑을 모두 가져야 놓이고, 우리 병력은 낫고 적은 느려진다', () => {
    const { s, ctx, run, own, foot } = quiet();
    own('mirrorN', 'player');
    expect(beamsOf(s, ctx)).toHaveLength(0);
    own('mirrorS', 'player');
    expect(beamsOf(s, ctx)).toHaveLength(1);
    own('mirrorE', 'enemy');
    expect(beamsOf(s, ctx)).toHaveLength(1);
    const on = foot({ x: 1380, y: 520 }), off = foot({ x: 1100, y: 1350 }), foe = foot({ x: 1380, y: 980 }, 'enemy');
    foe.stats.attackDamage = 0; on.stats.attackDamage = 0;
    on.hp = on.stats.maxHp * 0.5; off.hp = off.stats.maxHp * 0.5;
    const spd = foe.stats.moveSpeed, h0 = on.hp, h1 = off.hp;
    run(3);
    expect(on.hp - h0).toBeGreaterThan(on.stats.maxHp * 0.045); expect(on.hp - h0).toBeLessThan(on.stats.maxHp * 0.08);
    expect(off.hp).toBeCloseTo(h1, 3);
    expect(foe.buffs.some((b) => b.key === BEAM_KEY)).toBe(true);
    expect(foe.stats.moveSpeed).toBeCloseTo(spd * 0.7, 3);
    own('mirrorS', 'enemy'); run(2);
    expect(foe.stats.moveSpeed).toBeCloseTo(spd, 3);
  });
});

describe('빛바람', () => {
  const winds = [{ from: 'north' as const, at: 2, warn: 4 }];
  it('바위 뒤는 무사하고 트인 곳은 한 번만 다친다. 적도 똑같이 다친다', () => {
    const { s, ctx, run, foot } = quiet({ winds });
    const rock = { x: 1580, y: 860 }; // 가운데 바위의 남쪽
    const safe = foot(rock), open = foot({ x: 700, y: 750 }), foe = foot({ x: 1800, y: 600 }, 'enemy');
    foe.stats.attackDamage = 0;
    expect(sheltered(s, ctx.mission, rock, { x: 0, y: 1 })).toBe(true);
    expect(sheltered(s, ctx.mission, { x: 1580, y: 560 }, { x: 0, y: 1 })).toBe(false);
    run(5.8);
    const total = (u: typeof open) => u.hp + (u.shield ?? 0);
    const a = total(safe), b = total(open), c = total(foe);
    run(WIND_SWEEP + 1);
    expect(total(safe)).toBeGreaterThanOrEqual(a);
    expect(total(open)).toBeLessThan(b); expect(b - total(open)).toBeLessThan(open.stats.maxHp * (WIND_DAMAGE + 0.02));
    expect(total(foe)).toBeLessThan(c);
    expect(s.fw!.winds).toHaveLength(0);
  });
  it('보스는 조금만 다친다', () => {
    const { s, run } = quiet({ winds });
    const boss = spawnUnit(s, 'en_archon', 'enemy', 'enemyAI', { x: 700, y: 750 }, { type: 'idle' })!;
    run(5.8); const h = boss.hp + (boss.shield ?? 0);
    run(WIND_SWEEP + 1);
    expect(h - boss.hp - (boss.shield ?? 0)).toBeLessThanOrEqual(boss.stats.maxHp * WIND_BOSS * 1.3);
  });
});

it('외전 「거울 협곡」: 봇이 목표를 차례로 이룬다', () => {
  const { s, ctx } = startBot({ missionId: 'mirrorTrial', main: 'helia', deputy: 'dp_hana', level: 10, seed: 3 });
  runBot(s, ctx, 900);
  expect(s.objectiveCompletedAt.capE, `시각 ${s.time} 목표 ${s.objectiveIndex} ${s.outcome}`).toBeDefined();
}, 60000);
