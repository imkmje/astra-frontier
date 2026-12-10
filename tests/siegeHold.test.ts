/** 4.7.2 공성 전개한 병종은 이동 명령에 풀리지 않는다 (해제 버튼·후퇴로만 풀림) */
import { describe, expect, it } from 'vitest';
import { commanders, missions, unitById } from '../src/data/registry';
import { startBot } from './bot';
import { toggleSiege } from '../src/engine/mechanics';
import { commandMove, commandRetreat } from '../src/engine/simulation';
import { siegeAmount } from '../src/render3d/siegeKit';
import { spawnUnit } from '../src/engine/spawn';

const start = () => {
  const r = startBot({ missionId: missions[0].id, main: 'ironclad', deputy: commanders.find((c) => c.id !== 'ironclad')!.id });
  const at = r.s.units.find((u) => u.controller === 'player')!.pos;
  for (const id of ['icl_siegeWalker', 'icl_siegeWalker']) spawnUnit(r.s, id, 'player', 'player', { x: at.x + 20, y: at.y });
  return r;
};

describe('4.7.2 공성 유지', () => {
  it('전개 중·전개한 유닛은 이동 명령을 받아도 자리를 지키고, 나머지만 움직인다', () => {
    const { s } = start();
    const mine = s.units.filter((u) => u.controller === 'player');
    const cap = mine.filter((u) => unitById.get(u.defId)?.siege);
    expect(cap.length).toBeGreaterThan(0);
    toggleSiege(s, cap.map((u) => u.uid));
    expect(cap.every((u) => u.siegeState === 'deploying')).toBe(true);
    const held = commandMove(s, mine.map((u) => u.uid), { x: 500, y: 500 }, true);
    expect(held).toBe(cap.length);
    expect(cap.every((u) => u.siegeState === 'deploying' && u.pendingOrder == null)).toBe(true);
    const others = mine.filter((u) => !cap.includes(u));
    for (const u of others) expect(u.order.type).toBe('attackMove');
  });

  it('후퇴는 공성을 풀고 물러난다', () => {
    const { s, ctx } = start();
    const cap = s.units.filter((u) => u.controller === 'player' && unitById.get(u.defId)?.siege);
    toggleSiege(s, cap.map((u) => u.uid));
    commandRetreat(s, ctx, cap.map((u) => u.uid));
    expect(cap.every((u) => u.siegeState === 'packing' && u.pendingOrder?.type === 'move')).toBe(true);
  });

  it('전개 정도: 이동 0, 전개하며 0→1, 전개 1, 해제하며 1→0', () => {
    const def = { siege: { deployTime: 2, modifiers: [] } };
    expect(siegeAmount({ siegeState: 'mobile', siegeTimer: 0 }, def)).toBe(0);
    expect(siegeAmount({ siegeState: 'deploying', siegeTimer: 1.5 }, def)).toBeCloseTo(0.25);
    expect(siegeAmount({ siegeState: 'sieged', siegeTimer: 0 }, def)).toBe(1);
    expect(siegeAmount({ siegeState: 'packing', siegeTimer: 0.5 }, def)).toBeCloseTo(0.25);
  });
});
