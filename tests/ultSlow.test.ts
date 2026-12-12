/** 4.53: 내 궁극기가 나간 순간 게임이 잠깐 느려졌다가 0.9초 안에 원래 속도로 돌아온다 */
import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { GameLoop } from '../src/engine/loop';
import { createBattle } from '../src/engine/simulation';

function makeLoop() {
  const { state, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: commanders[0].id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 12, allyLevel: 1, difficulty: 'normal',
  });
  return new GameLoop(state, ctx);
}
const tick = (l: GameLoop, dt: number) => (l as unknown as { tick: (d: number) => void }).tick(dt);

describe('궁극기 느린 연출', () => {
  it('궁극기 직후 0.1초는 1/4 쯤만 흐르고, 1초 뒤엔 원래 속도', () => {
    const l = makeLoop();
    expect(l.state.ult?.player).toBeTruthy();
    l.speed = 1;
    for (let i = 0; i < 10; i++) tick(l, 0.1);
    const t0 = l.state.time;
    expect(t0).toBeGreaterThan(0.85);                 // 평소엔 제 속도
    l.state.ult!.player!.lastAt = l.state.time;      // 궁극기가 나갔다
    tick(l, 0.1);
    const slowDt = l.state.time - t0;
    expect(slowDt).toBeLessThan(0.05);
    for (let i = 0; i < 10; i++) tick(l, 0.1);
    const t1 = l.state.time;
    for (let i = 0; i < 10; i++) tick(l, 0.1);
    expect(l.state.time - t1).toBeGreaterThan(0.9);  // 다시 제 속도
  });
  it('이어하기처럼 처음부터 궁극기 기록이 있어도 느려지지 않는다', () => {
    const l = makeLoop();
    l.state.ult!.player!.lastAt = 3;
    l.speed = 1;
    for (let i = 0; i < 10; i++) tick(l, 0.1);
    expect(l.state.time).toBeGreaterThan(0.85);
  });
});
