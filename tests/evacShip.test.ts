import { describe, expect, it } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { evacShipSpot } from '../src/engine/evacShip';
import { ESCAPE_WAIT } from '../src/engine/goals';
import { victorySpot } from '../src/engine/victoryScene';
import { missions } from '../src/data/registry';

const withEscape = missions.filter((m) => m.objectives.some((o) => o.type === 'escape'));

describe('5.177 철수 작전의 수송선', () => {
  it('철수 지점 바깥에, 전장 안에 내려앉고 화물칸 문은 철수 지점을 본다', () => {
    expect(withEscape.length).toBeGreaterThanOrEqual(4);
    for (const m of withEscape) {
      const at = evacShipSpot(m), ob = m.objectives.find((o) => o.type === 'escape')!;
      if (ob.type !== 'escape') continue;
      if (ob.tunnel) { expect(at).toBeNull(); continue; }
      const z = ob.zone, far = Math.hypot(at!.pos.x - z.pos.x, at!.pos.y - z.pos.y);
      expect(far, m.id).toBeGreaterThan(z.radius);
      expect(far, m.id).toBeLessThan(z.radius + 80);
      expect(Math.hypot(at!.ramp.x - z.pos.x, at!.ramp.y - z.pos.y), m.id).toBeLessThan(z.radius);
      expect(at!.pos.x).toBeLessThanOrEqual(m.map.width - 90); expect(at!.pos.y).toBeGreaterThanOrEqual(90);
      for (const poly of m.map.terrain?.blockers ?? []) {
        const xs = poly.map((p) => p.x), ys = poly.map((p) => p.y);
        expect(at!.pos.x > Math.min(...xs) && at!.pos.x < Math.max(...xs) && at!.pos.y > Math.min(...ys) && at!.pos.y < Math.max(...ys), m.id).toBe(false);
      }
    }
    expect(evacShipSpot(missions.find((m) => m.id === 'hiveHeart')!)).toBeNull();
  });
  it('굴로 빠져나가는 작전에서는 더 기다릴 때 수송선 이야기를 하지 않는다. 수송선 작전은 이기면 배를 비춘다', () => {
    const last = (id: string, count: number) => {
      const m = missions.find((x) => x.id === id)!;
      const { state: s, ctx } = createBattle({ mission: m, loadout: { mainCommanderId: 'volkova', deputyId: 'dp_hana' } as never, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5, difficulty: 'normal', seed: 1 } as never);
      s.objectiveIndex = m.objectives.length - 1; s.objectiveStartedAt = s.time;
      step(s, ctx);
      const ob = m.objectives[s.objectiveIndex];
      if (ob.type !== 'escape') throw new Error('철수가 마지막 목표가 아니다');
      s.escape!.count = count; s.objectiveStartedAt = s.time - ob.timeLimit - 0.1;
      step(s, ctx);
      expect(s.escape!.extra).toBe(ESCAPE_WAIT);
      return { s, ctx, said: s.radio.map((r) => r.text).join('\n') };
    };
    expect(last('kshirHunger', 6).said).not.toContain('수송선');
    const b = last('copiedPlans', 20);
    expect(b.said).toContain('수송선이');
    expect(victorySpot(b.s, b.ctx)).toEqual(evacShipSpot(b.ctx.mission)!.pos);
  });
});
