import { describe, expect, it } from 'vitest';
import { runBot, startBot } from './bot';
import { bodyOf, step } from '../src/engine/simulation';

/** 5.187 부술 표적 속에 병력이 파묻히지 않는다 */
describe('표적의 몸통', () => {
  it('핏빛 알집을 치는 병력은 알집 둘레에 선다', () => {
    const { s, ctx } = startBot({ missionId: 'blackMother', main: 'zarkan', deputy: 'dp_hana', level: 20, difficulty: 'normal', seed: 3, upgrade: true } as never);
    const cores = ctx.mission.map.points.filter((p) => p.kind === 'core' && !p.bare);
    expect(cores.length).toBeGreaterThan(0);
    let near = 0, deep = 0;
    const kinds = new Set<string>();
    for (let i = 0; i < 400 && s.outcome === 'running'; i++) {
      runBot(s, ctx, 1, { useUlt: true });
      for (const p of cores) {
        if ((s.points[p.id].hp ?? 0) <= 0) continue;
        for (const u of s.units) {
          if (u.hp <= 0 || u.stats.moveSpeed <= 0 || u.order.type === 'followPath') continue;
          const d = Math.hypot(u.pos.x - p.pos.x, u.pos.y - p.pos.y);
          if (d < p.radius * 1.4) { near++; kinds.add(u.side); }
          if (d < p.radius * 0.6 && !(u.stats as { tags?: string[] }).tags?.includes('air')) deep++;
        }
      }
    }
    expect(near).toBeGreaterThan(20);
    expect(deep / near).toBeLessThan(0.03);
    expect(cores.some((p) => (s.points[p.id].hp ?? 0) < (p.hp ?? 0))).toBe(true);
  }, 120000);

  it('중계탑 한가운데로 보내도 둘레에 서서 차지하고, 가만히 멈춘다', () => {
    const { s, ctx } = startBot({ missionId: 'relayCapture', main: 'kaya', deputy: 'dp_hana', level: 5, difficulty: 'normal', seed: 1 } as never);
    const p = ctx.mission.map.points.find((q) => q.kind === 'relay')!, st = s.points[p.id];
    s.units = s.units.filter((u) => u.controller === 'player' && u.stats.moveSpeed > 0).slice(0, 5);
    expect(s.units.length).toBeGreaterThan(2);
    s.units.forEach((u, i) => { u.pos = { x: p.pos.x - 220, y: p.pos.y - 40 + i * 20 }; u.order = { type: 'attackMove', pos: { ...p.pos } }; });
    const mine = [...s.units];
    for (let i = 0; i < 30 * 16; i++) { s.units = s.units.filter((u) => u.side === 'player'); step(s, ctx); }
    const body = bodyOf(s, p) * p.radius;
    expect(body).toBeGreaterThan(30);
    for (const u of mine) {
      const d = Math.hypot(u.pos.x - p.pos.x, u.pos.y - p.pos.y);
      expect(d).toBeGreaterThan(body * 0.95);
      expect(d).toBeLessThan(p.radius + u.radius + 30);
    }
    expect(mine.filter((u) => u.order.type === 'idle' && u.vel.x === 0 && u.vel.y === 0).length).toBe(mine.length);
    expect(st.captureProgress).toBeGreaterThan(-1);
  });

  it('시설 너머로 가던 병력은 돌아서 지나간다', () => {
    const { s, ctx } = startBot({ missionId: 'relayCapture', main: 'kaya', deputy: 'dp_hana', level: 5, difficulty: 'normal', seed: 1 } as never);
    const p = ctx.mission.map.points.find((q) => q.kind === 'relay')!;
    s.units = s.units.filter((u) => u.controller === 'player' && u.stats.moveSpeed > 0).slice(0, 1);
    const u = s.units[0]; u.pos = { x: p.pos.x - 200, y: p.pos.y + 1 }; u.order = { type: 'move', pos: { x: p.pos.x + 200, y: p.pos.y } };
    for (let i = 0; i < 30 * 20 && u.order.type !== 'idle'; i++) { s.units = [u]; step(s, ctx); }
    expect(u.pos.x).toBeGreaterThan(p.pos.x + 170);
  });
});
