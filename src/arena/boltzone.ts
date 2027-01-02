/** 적 이르마의 위험한 자리: 떨어질 벼락의 표시, 터질 방전, 곧 벼락을 부를 만큼 번개가 모인 피뢰침. danger.ts 가 부른다 */
import { SURGE, live, type Bolt } from './bolt';
import type { Zone } from './danger';
import { inView } from './groundfx';
import type { ArenaState } from './rules';

/** 곧 피해를 줄 자리들 (피하는 법과 붉은 테가 같은 것을 본다) */
export const spotsOf = (a: ArenaState, p: Bolt): Array<{ x: number; y: number }> => (p.n || !live(a, p) ? [] : p.kind === 'strike' ? [p.pos] : p.kind === 'surge' ? p.spots! : []);
export function boltZones(a: ArenaState, now: number, grow: number, fade: number, out: Zone[]): void {
  for (const p of a.bolts) {
    if (p.side !== 'enemy') continue; const r = p.kind === 'surge' ? SURGE.r : p.r, k = Math.min(1, (now - p.born) / Math.min(grow, 0.12), (p.at - now) / Math.min(fade, 0.12)); if (k <= 0) continue;
    for (const s of spotsOf(a, p)) if (inView(a, { side: p.side, pos: s, r } as never)) out.push({ pos: { x: s.x, y: s.y }, r, k });
  }
}
