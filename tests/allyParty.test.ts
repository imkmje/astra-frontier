/** 5.168: AI 아군(자율)이 병력 둘을 떼어 빈 에테르 거점·광맥을 차지한다 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { allyUnits, openNode, PARTY_SIZE } from '../src/engine/allyAI';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';

const mission = missions.find((m) => m.id === 'firstTunnel')!;
const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
const node = (id: string) => mission.map.points.find((p) => p.id === id)!;
function setup(n = 7) {
  const b = createBattle({
    mission: { ...mission, waves: [] },
    loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana', allyId: 'logan' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 5, allyLevel: 5, seed: 7,
  });
  for (let i = 0; i < n; i++) spawnUnit(b.state, b.state.ally!.buildable[0], 'player', 'allyAI', { x: base.pos.x + 120 + i * 10, y: base.pos.y });
  return b;
}
const run = (b: ReturnType<typeof setup>, sec: number) => { for (let i = 0; i < sec * 30; i++) step(b.state, b.ctx); };
const going = (b: ReturnType<typeof setup>, id: string) => allyUnits(b.state).filter((u) => u.order.type === 'attackMove' && Math.hypot(u.order.pos.x - node(id).pos.x, u.order.pos.y - node(id).pos.y) < 160).length;

describe('AI 아군 자원 거점 (5.168)', () => {
  it('에테르 거점이 없으면 가까운 에테르부터, 둘만 떼어 보낸다', () => {
    const b = setup(); b.state.ally!.thinkTimer = 0; run(b, 0.2);
    expect(openNode(b.state, b.ctx)?.id).toBe('etherW');
    expect(going(b, 'etherW')).toBe(PARTY_SIZE);
  });
  it('차지하면 플레이어 것이 되고 다음 거점으로 넘어간다', () => {
    const b = setup(); run(b, 60);
    expect(b.state.points.etherW.owner).toBe('player');
    expect(openNode(b.state, b.ctx)?.id).not.toBe('etherW');
  });
  it('병력이 적거나, 기지 방어·합류를 시켰으면 보내지 않는다', () => {
    const few = setup(4); few.state.ally!.thinkTimer = 0; run(few, 0.2); expect(going(few, 'etherW')).toBe(0);
    const def = setup(); def.state.ally!.mode = 'defend'; def.state.ally!.thinkTimer = 0; run(def, 0.2); expect(going(def, 'etherW')).toBe(0);
  });
  it('적이 있거나 내 병력이 이미 간 거점은 고르지 않는다', () => {
    const b = setup(); const at = node('etherW').pos;
    const foe = spawnUnit(b.state, mission.waves.find((w) => w.id === 'f01')!.groups[0].unitId, 'enemy', 'enemyAI', at)!;
    expect(openNode(b.state, b.ctx)?.id).not.toBe('etherW');
    foe.hp = 0; expect(openNode(b.state, b.ctx)?.id).toBe('etherW');
    spawnUnit(b.state, b.state.ally!.buildable[0], 'player', 'player', at);
    expect(openNode(b.state, b.ctx)?.id).not.toBe('etherW');
  });
  it('오래 차지하지 못한 거점은 미뤄 두고 다른 곳을 본다', () => {
    const b = setup(); b.state.ally!.party = { id: 'etherW', since: b.state.time - 80 }; b.state.ally!.thinkTimer = 0; run(b, 0.2);
    expect(b.state.ally!.partySkip?.etherW).toBeGreaterThan(b.state.time);
    expect(openNode(b.state, b.ctx)?.id).not.toBe('etherW');
  });
});
