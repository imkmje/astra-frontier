/** 4.18: AI 아군(자율)이 기지 밖의 내 지점을 지키고, 적의 '약한 쪽 노리기'를 미리 막으러 간다 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { createBattle, step } from '../src/engine/simulation';
import { allyUnits, threatenedPoint, warnedPoint } from '../src/engine/allyAI';
import { spawnUnit } from '../src/engine/spawn';

const mission = missions.find((m) => m.id === 'relayCapture')!;
const enemyUnit = mission.waves.find((w) => !w.pathId)!.groups[0].unitId;

function setup() {
  const a = createBattle({
    mission: { ...mission, waves: [] },
    loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana', allyId: 'logan' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 5, allyLevel: 5, seed: 7,
  });
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const allyUnitId = a.state.ally!.buildable[0];
  for (let i = 0; i < 8; i++) spawnUnit(a.state, allyUnitId, 'player', 'allyAI', { x: base.pos.x + 120 + i * 10, y: base.pos.y });
  a.state.points.alloy2.owner = 'player';
  a.state.units = a.state.units.filter((u) => u.side !== 'enemy'); // 수비대 치우기
  return a;
}
const near = (p: { x: number; y: number }, q: { x: number; y: number }, r: number) => Math.hypot(p.x - q.x, p.y - q.y) <= r;
const run = (a: ReturnType<typeof setup>, sec: number) => { for (let i = 0; i < sec * 30; i++) step(a.state, a.ctx); };

describe('AI 아군 지점 방어 (4.18)', () => {
  it('내 지점에 적이 3기 이상 몰리고 내 병력이 적으면 그 지점을 위험으로 본다', () => {
    const a = setup();
    const p = mission.map.points.find((x) => x.id === 'alloy2')!;
    expect(threatenedPoint(a.state, a.ctx)).toBeNull();
    for (let i = 0; i < 2; i++) spawnUnit(a.state, enemyUnit, 'enemy', 'enemyAI', { x: p.pos.x + i * 20, y: p.pos.y });
    expect(threatenedPoint(a.state, a.ctx)).toBeNull(); // 2기는 아직
    spawnUnit(a.state, enemyUnit, 'enemy', 'enemyAI', { x: p.pos.x + 40, y: p.pos.y });
    expect(threatenedPoint(a.state, a.ctx)).toEqual(p.pos);
    // 남의 지점이면 상관하지 않는다
    a.state.points.alloy2.owner = 'enemy';
    expect(threatenedPoint(a.state, a.ctx)).toBeNull();
  });

  it('자율 모드 아군 부대가 위험한 내 지점으로 간다', () => {
    const a = setup();
    const p = mission.map.points.find((x) => x.id === 'alloy2')!;
    for (let i = 0; i < 4; i++) spawnUnit(a.state, enemyUnit, 'enemy', 'enemyAI', { x: p.pos.x + i * 15, y: p.pos.y + 10 });
    a.state.ally!.thinkTimer = 0;
    run(a, 0.2);
    const orders = allyUnits(a.state).map((u) => u.order);
    expect(orders.length).toBeGreaterThan(0);
    expect(orders.every((o) => o.type === 'attackMove' && near(o.pos, p.pos, 200))).toBe(true);
  });

  it('약한 쪽 노리기 무전이 나온 웨이브가 살아 있으면 그 지점으로 미리 간다', () => {
    const a = setup();
    const p = mission.map.points.find((x) => x.id === 'alloy2')!;
    const spawnPt = mission.map.points.find((x) => x.kind === 'spawn')!;
    const foe = spawnUnit(a.state, enemyUnit, 'enemy', 'enemyAI', spawnPt.pos)!;
    foe.waveId = 'wx';
    a.state.wavePlans = { wx: { tactic: 'weakest', pointId: 'alloy2' } };
    expect(warnedPoint(a.state, a.ctx)).toEqual(p.pos);
    a.state.ally!.thinkTimer = 0;
    run(a, 0.2);
    expect(allyUnits(a.state).every((u) => u.order.type === 'attackMove' && near(u.order.pos, p.pos, 200))).toBe(true);
    // 웨이브가 다 죽으면 풀린다
    foe.hp = 0;
    expect(warnedPoint(a.state, a.ctx)).toBeNull();
  });
});
