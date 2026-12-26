/** 5.134 목표로 보내기 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { commandMove, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { commandGoal, goalMarch, goalSpot, restingUnits } from '../src/engine/goalMarch';

function battle(id: string) {
  const mission = missions.find((m) => m.id === id)!;
  const { state: s, ctx } = createBattle({ mission, loadout: { mainCommanderId: 'borea', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20 });
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const pack = (n = 6) => Array.from({ length: n }, (_, i) => spawnUnit(s, 'bor_rifle', 'player', 'player', { x: base.pos.x + 60 + i * 12, y: base.pos.y + 60 })!);
  return { s, ctx, base, pack, mission };
}
const byGoal = (t: string) => missions.find((m) => m.objectives[0]?.type === t)!;

describe('목표로 보내기 (5.134)', () => {
  it('쉬는 병력만 목표 지점으로 싸우며 간다', () => {
    const m = missions.find((x) => { const o = x.objectives[0]; return o?.type === 'capture' && x.map.points.find((p) => p.id === o.pointId)?.kind !== 'playerBase'; })!;
    const b = battle(m.id), us = b.pack();
    commandMove(b.s, [us[0].uid], { x: 300, y: 300 }, false);
    const kept = us[0].order;
    const goal = goalMarch(b.s, b.ctx)!;
    expect(goal.units.map((u) => u.uid)).not.toContain(us[0].uid);
    const n = commandGoal(b.s, b.ctx);
    expect(n).toBe(goal.units.length);
    expect(n).toBeGreaterThanOrEqual(5);
    expect(us[0].order).toBe(kept);
    for (const u of us.slice(1)) {
      expect(u.order.type).toBe('attackMove');
      if (u.order.type === 'attackMove') expect(Math.hypot(u.order.pos.x - goal.spot.pos.x, u.order.pos.y - goal.spot.pos.y)).toBeLessThan(260);
    }
    expect(commandGoal(b.s, b.ctx)).toBe(0);
  });

  it('싸우는 중인 병력은 부르지 않는다', () => {
    const b = battle(byGoal('capture').id), us = b.pack(2);
    us[0].targetUid = 9999;
    expect(restingUnits(b.s)).not.toContain(us[0]);
    expect(restingUnits(b.s)).toContain(us[1]);
  });

  it('기지를 지키는 목표는 보여 주기만 한다', () => {
    const m = missions.find((x) => { const o = x.objectives[0]; return o?.type === 'protect' && x.map.points.find((p) => p.id === o.pointId)?.kind === 'playerBase'; });
    if (!m) return;
    const b = battle(m.id); b.pack();
    expect(goalMarch(b.s, b.ctx)).toMatchObject({ spot: { send: false }, units: [] });
  });

  it('모든 작전의 모든 목표에서 오류 없이 지도 안의 자리를 준다', () => {
    for (const m of missions) {
      const b = battle(m.id); b.pack(3);
      for (let i = 0; i < 40; i++) step(b.s, b.ctx);
      m.objectives.forEach((_, i) => {
        b.s.objectiveIndex = i;
        const at = goalSpot(b.s, b.ctx, b.base.pos);
        if (!at) return;
        expect(at.pos.x >= 0 && at.pos.x <= m.map.width && at.pos.y >= 0 && at.pos.y <= m.map.height, `${m.id} ${i}`).toBe(true);
        expect(() => commandGoal(b.s, b.ctx)).not.toThrow();
      });
    }
  }, 60000);
});
