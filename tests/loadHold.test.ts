/** 4.5.1: 3D 전장을 불러오는 동안은 게임 시간이 흐르지 않는다 */
import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { GameLoop } from '../src/engine/loop';
import { createBattle } from '../src/engine/simulation';

function makeLoop() {
  const { state, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: commanders[0].id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 1, allyLevel: 1, difficulty: 'normal',
  });
  return new GameLoop(state, ctx);
}
const tick = (l: GameLoop, dt: number) => (l as unknown as { tick: (d: number) => void }).tick(dt);

describe('불러오는 동안 시간 멈춤', () => {
  it('hold 중에는 시간이 그대로이고, 풀리면 흐른다', () => {
    const l = makeLoop();
    l.speed = 1;
    l.hold = true;
    for (let i = 0; i < 10; i++) tick(l, 0.1);
    expect(l.state.time).toBe(0);
    l.hold = false;
    for (let i = 0; i < 10; i++) tick(l, 0.1);
    expect(l.state.time).toBeGreaterThan(0.5);
  });
});
