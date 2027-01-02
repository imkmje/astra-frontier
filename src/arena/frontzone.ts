/** 적 모스의 위험한 자리: 떨어질 바위, 도발이 퍼질 자리, 「모두의 앞에」가 끝나며 터질 둘레. danger.ts 가 부른다 */
import type { Zone } from './danger';
import { AHEAD, live } from './front';
import { inView } from './groundfx';
import type { ArenaState } from './rules';

/** 「모두의 앞에」가 끝나기 이만큼 전부터 터질 둘레를 보인다 */
export const WARN = 1;
export function frontZones(a: ArenaState, now: number, grow: number, fade: number, out: Zone[]): void {
  for (const p of a.fronts) {
    if (p.side !== 'enemy' || p.n || !live(a, p) || p.kind === 'trade') continue; const end = p.kind === 'ahead' ? p.until : p.at, from = p.kind === 'ahead' ? p.until - WARN : p.born, r = p.kind === 'ahead' ? AHEAD.blast : p.r;
    const k = Math.min(1, (now - from) / grow, (end - now) / fade); if (k > 0 && inView(a, { side: p.side, pos: p.pos, r } as never)) out.push({ pos: p.pos, r, k });
  }
}
