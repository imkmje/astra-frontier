/**
 * 대턱 거수가 옛 별문에서 기어 나온다. 나오기 전에 별문이 달아올라 미리 알리고, 다 나올 때까지는 때리지도 맞지도 않는다.
 */
import type { Vec2 } from '../engine/types';
import { CAMPS, RUIN_GATE } from './map';
import type { ArenaState, UnitInfo } from './rules';

/** warn 나오기 전에 별문이 달아오르는 시간 · sec 기어 나오는 시간 · back 문 안쪽 깊이 */
export const CRAWL = { warn: 6, sec: 3.4, back: 46 };
export const crawling = (a: ArenaState, i: UnitInfo): boolean => i.crawl !== undefined && a.b.time < i.crawl + CRAWL.sec;
/** 나온 만큼 0~1. 다리로 끌어당기듯 두 번 멈칫한다 */
export const crawlAt = (sec: number): number => { const k = Math.min(1, Math.max(0, sec / CRAWL.sec)); return k - Math.sin(k * Math.PI * 6) * 0.045 * (1 - k); };
/** 그때의 자리: 문 안쪽에서 제자리까지 */
export function crawlPos(home: Vec2, sec: number): Vec2 {
  const k = crawlAt(sec), y = RUIN_GATE.y - CRAWL.back; return { x: RUIN_GATE.x + (home.x - RUIN_GATE.x) * k, y: y + (home.y - y) * k };
}
/** 별문이 깨어난 정도 0~1: 나오기 전에 차오르고, 다 나오면 잦아든다 */
export function gateOpen(a: ArenaState): number {
  const n = CAMPS.findIndex((c) => c.kind === 'giant'), c = a.camps[n]; if (!c || a.winner) return 0;
  if (c.left <= 0) return Math.min(1, Math.max(0, 1 - (c.at - a.b.time) / CRAWL.warn));
  for (const u of a.b.units) { const i = a.info.get(u.uid); if (i?.camp === n && i.crawl !== undefined) return crawling(a, i) ? 1 : 0; }
  return 0;
}
