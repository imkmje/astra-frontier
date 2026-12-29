/* 5.196.1 오연 「사슬 망령」: 사슬을 휘둘러 앞쪽 적을 한꺼번에 때린다 */
import { expect, it } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { missions } from '../src/data/registry';

it('사슬 망령: 앞에 나란히 선 적은 함께 맞고, 등 뒤의 적은 맞지 않는다', () => {
  const m = missions.find((x) => x.id === 'relayCapture')!;
  const { state: s, ctx } = createBattle({ mission: m, loadout: { mainCommanderId: 'oyeon', deputyId: undefined, allyId: undefined } as never, theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5 });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const b = m.map.points.find((p) => p.kind === 'playerBase')!.pos, at = { x: b.x + 420, y: b.y };
  const foe = (dx: number, dy: number) => { const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + dx, y: at.y + dy }, { type: 'idle' })!; e.stats.moveSpeed = 0; e.stats.attackDamage = 0; return e; };
  spawnUnit(s, 'oy_chain', 'player', 'player', { ...at }, { type: 'idle' })!.stats.moveSpeed = 0;
  const front = foe(40, 0), side = foe(42, 26), back = foe(-60, 0);
  const full = [front, side, back].map((e) => e.hp);
  for (let i = 0; i < 40 && front.hp === full[0]; i++) step(s, ctx);
  expect(front.hp).toBeLessThan(full[0]);
  expect(side.hp).toBeLessThan(full[1]);
  expect(back.hp).toBe(full[2]);
});

it('가장 깊은 문: 아직 차례가 안 된 돌 장치에서는 미친 무리가 솟지 않는다', () => {
  const m = missions.find((x) => x.id === 'deepestDoor')!;
  const { state: s, ctx } = createBattle({ mission: m, loadout: { mainCommanderId: 'logan', deputyId: undefined, allyId: undefined } as never, theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 10, allyLevel: 5 });
  s.auto.produceSet = []; s.auto.skillSet = [];
  // 솟은 무리는 금방 흩어지므로, 장치 곁에 한 번이라도 나타난 적을 모두 센다
  const seen = { stoneN: new Set<number>(), stoneS: new Set<number>() };
  const look = () => { for (const id of ['stoneN', 'stoneS'] as const) { const p = m.map.points.find((x) => x.id === id)!.pos; for (const u of s.units) if (u.side === 'enemy' && Math.hypot(u.pos.x - p.x, u.pos.y - p.y) < 460) seen[id].add(u.uid); } };
  step(s, ctx); look();
  const n0 = seen.stoneN.size, s0 = seen.stoneS.size;
  for (let i = 0; i < 65 * 30 && s.outcome === 'running'; i++) { step(s, ctx); look(); }
  expect(s.objectiveIndex).toBe(0);
  expect(seen.stoneN.size).toBeGreaterThan(n0);
  expect(seen.stoneS.size).toBe(s0);
});
