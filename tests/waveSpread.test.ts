/** 5.184 공세로 온 적이 한 줄로 늘어서지 않고 무리로 걸어온다 */
import { describe, expect, it } from 'vitest';
import { laneOf, step } from '../src/engine/simulation';
import { startBot } from './bot';

const march = (missionId: string, sec: number) => {
  const { s, ctx } = startBot({ missionId, main: 'velken', deputy: 'dp_hana', level: 10, difficulty: 'normal', seed: 7 });
  for (let i = 0; i < sec * 30; i++) step(s, ctx);
  return { s, ctx };
};

describe('5.184 공세가 무리로 온다', () => {
  it('첫 공세의 적은 길 옆으로도 벌어져 걷고, 지도 밖이나 바위 속에 서지 않는다', () => {
    const { s, ctx } = march('hiveHeart', 50);
    const foes = s.units.filter((u) => u.side === 'enemy' && u.waveId && u.hp > 0);
    expect(foes.length).toBeGreaterThan(5);
    const ys = foes.map((u) => u.pos.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(60);
    for (const u of foes) {
      expect(u.pos.x).toBeGreaterThanOrEqual(0); expect(u.pos.y).toBeGreaterThanOrEqual(0);
      expect(u.pos.x).toBeLessThanOrEqual(ctx.mission.map.width); expect(u.pos.y).toBeLessThanOrEqual(ctx.mission.map.height);
    }
  });
  it('옆으로 비키는 거리는 공세로 온 적에게만 있고 양쪽으로 고르게 갈린다', () => {
    const { s } = march('hiveHeart', 50);
    const foe = s.units.find((u) => u.side === 'enemy' && u.waveId)!;
    expect(laneOf({ ...foe, side: 'player' })).toBe(0);
    expect(laneOf({ ...foe, waveId: null })).toBe(0);
    const l = Array.from({ length: 40 }, (_, i) => laneOf({ ...foe, uid: 100 + i }));
    expect(Math.abs(l.reduce((a, b) => a + b, 0) / 40)).toBeLessThan(8);
    expect(l.filter((x) => x > 0).length).toBeGreaterThan(15);
    expect(l.filter((x) => x < 0).length).toBeGreaterThan(15);
  });
});
