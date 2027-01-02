/** 적 라훈의 위험한 자리: 창이 날아갈 길, 땅에 남은 번개, 번개를 모은 질주가 멈출 둘레, 벼락이 오가는 자리와 내려앉을 자리. danger.ts 가 부른다 */
import type { Zone } from './danger';
import { THUNDER } from './surge';
import { inView } from './groundfx';
import type { ArenaState } from './rules';

/** 번개를 이만큼 모은 질주부터 둘레를 알린다 */
export const WARN = 3;
export function surgeZones(a: ArenaState, now: number, grow: number, fade: number, out: Zone[]): void {
  for (const p of a.surges) {
    if (p.side !== 'enemy' || p.gone || now >= p.until || p.kind === 'clap' || p.kind === 'arc' || p.kind === 'run' && p.n < WARN) continue; const k = Math.min(1, (now - p.born) / grow, (p.until - now) / fade + (p.kind === 'run' ? 1 : 0)); if (k <= 0) continue;
    const line = p.kind === 'spear' || p.kind === 'trail'; if (!inView(a, (line ? p : { side: p.side, pos: p.pos, r: p.r }) as never)) continue;
    if (line) out.push({ pos: p.pos, r: p.r, k: p.kind === 'trail' ? k * 0.7 : k, to: p.to, wide: p.r }); else { out.push({ pos: p.pos, r: p.r, k }); if (p.kind === 'bolts' && p.until - now < 0.7) out.push({ pos: p.pos, r: THUNDER.land, k: Math.min(1, (0.7 - p.until + now) / grow) }); }
  }
}
