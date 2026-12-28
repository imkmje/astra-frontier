import { describe, expect, it } from 'vitest';
import { runBot, startBot } from './bot';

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
});
