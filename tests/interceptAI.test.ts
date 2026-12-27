/** 5.126: 「막기」 목표에서 AI 아군이 기지 앞에 서 있지 않고 길목·제자리 표적으로 간다 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { createBattle, step } from '../src/engine/simulation';
import { allyUnits } from '../src/engine/allyAI';
import { interceptSpot } from '../src/engine/interceptAI';
import { spawnUnit } from '../src/engine/spawn';

function setup(id: string, objective: string, squad = 8) {
  const mission = missions.find((m) => m.id === id)!;
  const a = createBattle({
    mission, loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana', allyId: 'logan' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 5, allyLevel: 5, seed: 7,
  });
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  a.state.units = a.state.units.filter((u) => u.side === 'player');
  for (let i = 0; i < squad; i++) spawnUnit(a.state, a.state.ally!.buildable[0], 'player', 'allyAI', { x: base.pos.x + 120 + i * 10, y: base.pos.y });
  a.state.objectiveIndex = mission.objectives.findIndex((o) => o.id === objective);
  a.state.ally!.thinkTimer = 0;
  return { ...a, mission, base, at: (pid: string) => mission.map.points.find((p) => p.id === pid)!.pos };
}
type A = ReturnType<typeof setup>;
const foe = (a: A, unitId: string, waveId: string, pos: { x: number; y: number }, order?: { type: 'followPath'; pathId: string; index: number }) => {
  const u = spawnUnit(a.state, unitId, 'enemy', 'enemyAI', { ...pos }, order)!;
  u.waveId = waveId;
  return u;
};

describe('막기 목표에서 설 자리 (5.126)', () => {
  it('적이 오기 전에는 길목에서 기다린다', () => {
    const a = setup('kshirHunger', 'hunt');
    expect(interceptSpot(a.state, a.ctx, a.base.pos)).toEqual({ pos: a.at('gate'), kind: 'choke' });
  });

  it('길목을 지나친 적이 있으면 그 적을 쫓는다', () => {
    const a = setup('kshirHunger', 'hunt');
    foe(a, 'cd_jaw', 'pack1', a.at('midHall'), { type: 'followPath', pathId: 'huntC', index: 1 });
    expect(interceptSpot(a.state, a.ctx, a.base.pos)?.kind).toBe('choke');
    const run = foe(a, 'cd_jaw', 'pack1', { x: 400, y: 640 }, { type: 'followPath', pathId: 'huntC', index: 3 });
    expect(interceptSpot(a.state, a.ctx, a.base.pos)).toEqual({ pos: run.pos, kind: 'runner' });
  });

  it('제자리에 선 표적은 가까운 것부터 찾아간다', () => {
    const a = setup('firstTunnel', 'roots');
    foe(a, 'cd_rootNode', 'n3', a.at('node3'));
    foe(a, 'cd_rootNode', 'n1', a.at('node1'));
    expect(interceptSpot(a.state, a.ctx, a.at('mouthA'))).toMatchObject({ pos: { x: a.at('node1').x }, kind: 'still' });
  });

  it('기지로 걸어오는 보스는 하던 대로 기지 앞에서 맞는다', () => {
    const a = setup('hiveHeart', 'boss');
    expect(interceptSpot(a.state, a.ctx, a.base.pos)).toBeNull();
  });

  it('덩치 큰 무리가 길의 꺾이는 점에서 맴돌지 않고 끝까지 간다', () => {
    const a = setup('kshirHunger', 'hunt', 0);
    a.state.units = [];
    // 실제로 멈춰 있던 자리: 꺾이는 점(1550, 1450)을 사이에 두고 서로 밀친다
    const big = [{ x: 1535, y: 1458 }, { x: 1565, y: 1442 }].map((p) => foe(a, 'cd_maw', 'pack3', p, { type: 'followPath', pathId: 'huntS', index: 1 }));
    for (let i = 0; i < 30 * 20; i++) step(a.state, a.ctx);
    expect(big.map((u) => (u.order.type === 'followPath' ? u.order.index : 0)).every((k) => k >= 2)).toBe(true);
  });

  it('선로에서 밀려난 화물차들도 꺾이는 점을 지나 계속 달린다', () => {
    const a = setup('supplyInterdict', 'convoys', 0);
    a.state.units = [];
    const cars = [[1879, 364], [1932, 350], [1874, 333], [1902, 343], [1905, 372]].map(([x, y]) => foe(a, 'en_cargoCar', 'c5', { x, y }, { type: 'followPath', pathId: 'railMain', index: 1 }));
    for (let i = 0; i < 30 * 15; i++) step(a.state, a.ctx);
    expect(cars.map((u) => (u.order.type === 'followPath' ? u.order.index : 0)).every((k) => k >= 2)).toBe(true);
  });

  it('AI 아군 부대가 뿌리 마디로 공격 이동한다', () => {
    const a = setup('firstTunnel', 'roots');
    foe(a, 'cd_rootNode', 'n1', a.at('node1'));
    // 5.168 빈 자원 거점이 있으면 둘을 떼어 보내므로, 모두 차지한 상태에서 본다
    for (const p of a.ctx.mission.map.points) if (p.kind === 'etherNode' || p.kind === 'alloyNode') a.state.points[p.id].owner = 'player';
    for (let i = 0; i < 6; i++) step(a.state, a.ctx);
    const orders = allyUnits(a.state).map((u) => u.order);
    expect(orders.length).toBeGreaterThan(5);
    expect(orders.every((o) => o.type === 'attackMove' && Math.hypot(o.pos.x - a.at('node1').x, o.pos.y - a.at('node1').y) < 260)).toBe(true);
  });
});
