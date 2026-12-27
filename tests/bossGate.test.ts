import { describe, expect, it } from 'vitest';
import { unitById } from '../src/data/registry';
import { step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { startBot } from './bot';

const quiet = () => {
  const b = startBot({ missionId: 'thirstTower', main: 'valkyrie07', deputy: 'dp_hana', level: 14, difficulty: 'normal', seed: 3 });
  b.s.units.length = 0;
  return b;
};

describe('5.174 보스의 고비와 움직이지 않는 것', () => {
  it('넘긴 단계보다 높게는 회복하지 못한다', () => {
    const { s, ctx } = quiet();
    const u = spawnUnit(s, 'un_thirst', 'enemy', 'enemyAI', { x: 2750, y: 900 }, { type: 'hold' } as never, null as never)!;
    u.hp = u.stats.maxHp * 0.5;
    for (let i = 0; i < 5; i++) step(s, ctx);
    expect(u.phase).toBe(1);
    u.hp = u.stats.maxHp;
    step(s, ctx);
    expect(u.hp / u.stats.maxHp).toBeLessThanOrEqual(unitById.get('un_thirst')!.phases![0].belowHp + 0.001);
  });
  it('움직이지 않는 탑은 병력에 떠밀리지 않는다', () => {
    const { s, ctx } = quiet();
    const u = spawnUnit(s, 'un_thirst', 'enemy', 'enemyAI', { x: 2750, y: 900 }, { type: 'hold' } as never, null as never)!;
    const m = spawnUnit(s, 'un_walker', 'enemy', 'enemyAI', { x: 2760, y: 905 }, { type: 'hold' } as never, null as never)!;
    for (let i = 0; i < 90; i++) step(s, ctx);
    expect([Math.round(u.pos.x), Math.round(u.pos.y)]).toEqual([2750, 900]);
    expect(Math.hypot(m.pos.x - u.pos.x, m.pos.y - u.pos.y)).toBeGreaterThan(20);
  });
});
