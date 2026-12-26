/**
 * 포탑부터 치기. 공격 단추는 언제나 영웅을 앞세우므로, 포탑이나 본진이 내 사거리에 들어오면 따로 단추가 뜬다.
 * 한 번 누르면 손을 떼도 그 건물만 친다. 다시 누르거나, 공격 단추를 누르거나, 사거리를 벗어나면 그친다.
 */
import { bodyOf, dist, guarded, inSky, kindOf, living, reach, type ArenaState, type HeroSt } from './rules';
import type { UnitState } from '../engine/types';

/** 사거리 끝에 걸쳐 서 있을 때 단추가 깜빡이지 않게, 한번 뜬 뒤에는 이만큼 더 멀어져야 사라진다 */
export const SIEGE_SLACK = 40;
/** 지금 칠 수 있는 적 포탑이나 본진. held: 앞서 고른 건물 (있으면 그것부터) */
export function workNear(a: ArenaState, h: HeroSt, held: number | null): UnitState | null {
  const u = bodyOf(a, h); if (!u || a.winner || inSky(a, u)) return null;
  let best: UnitState | null = null, near = Infinity;
  for (const t of living(a, h.side === 'player' ? 'enemy' : 'player')) {
    const k = kindOf(a, t); if ((k !== 'tower' && k !== 'core') || guarded(a, t)) continue;
    const gap = dist(t.pos, u.pos) - reach(u, t); if (gap > (t.uid === held ? SIEGE_SLACK : 0)) continue;
    const v = gap - (t.uid === held ? 1e4 : 0); if (v < near) { near = v; best = t; }
  }
  return best;
}
