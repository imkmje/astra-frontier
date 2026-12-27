/** 5.169 새로 나온 병력이 기지 앞 빈자리에 늘어선다 */
import { describe, expect, it } from 'vitest';
import { MUSTER_REACH } from '../src/engine/muster';
import { bodyRadius, commandProduce, rallyPoint, setRally, step } from '../src/engine/simulation';
import { startBot } from './bot';

function produce(main: string, n: number, rally?: { x: number; y: number }) {
  const { s, ctx } = startBot({ missionId: 'firstTunnel', main, deputy: 'dp_hana', level: 10, seed: 3 });
  s.auto.produceSet = []; s.auto.skillSet = []; s.units = s.units.filter((u) => u.side !== 'enemy');
  ctx.mission = { ...ctx.mission, waves: [] };
  if (rally) setRally(s, rally);
  for (let k = 0; k < n; k++) {
    s.resources.alloy = 5000; s.resources.ether = 5000;
    commandProduce(s, s.buildable[k % s.buildable.length]);
    for (let i = 0; i < 30 * 14; i++) step(s, ctx);
  }
  return { s, ctx, mine: s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.stats.moveSpeed > 0) };
}
describe('병력이 설 자리 (5.169)', () => {
  it('기지 건물 위에 서지 않고, 서로 포개지지 않는다', () => {
    const { ctx, mine, s } = produce('ironclad', 14);
    expect(mine.length).toBeGreaterThan(12);
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!, at = rallyPoint(s, ctx);
    const made = mine.filter((u) => u.uid > 0).slice(-12);
    for (const u of made) {
      expect(Math.hypot(u.pos.x - base.pos.x, u.pos.y - base.pos.y)).toBeGreaterThan(base.radius);
      expect(Math.hypot(u.pos.x - at.x, u.pos.y - at.y)).toBeLessThan(MUSTER_REACH + 60);
      for (const v of made) if (v !== u) expect(Math.hypot(u.pos.x - v.pos.x, u.pos.y - v.pos.y)).toBeGreaterThan((bodyRadius(u.radius) + bodyRadius(v.radius)) * 0.8);
    }
  });
  it('집결지를 정했으면 그 둘레에 선다', () => {
    const at = { x: 700, y: 1300 }, { mine } = produce('ironclad', 5, at);
    for (const u of mine.slice(-5)) expect(Math.hypot(u.pos.x - at.x, u.pos.y - at.y)).toBeLessThan(200);
  });
});
