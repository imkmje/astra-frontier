/** 적 베스페르의 위험한 자리: 달려올 길, 훑을 둘레, 곧 터질 빛, 저물 자리. danger.ts 가 부른다 */
import type { Zone } from './danger';
import { CHARGE, SWEEP, lasting } from './dusk';
import { inView } from './groundfx';
import type { ArenaState } from './rules';

export function duskZones(a: ArenaState, now: number, grow: number, fade: number, out: Zone[]): void {
  for (const p of a.dusks) {
    if (p.side !== 'enemy' || !lasting(a, p) || p.kind === 'flash' || p.kind === 'burst') continue;
    if (p.kind === 'wrap' && p.until - now > 0.8) continue; // 곧 터질 때만
    const k = Math.min(1, (now - (p.kind === 'wrap' ? p.until - 0.8 : p.born)) / grow, (p.until - now) / fade); if (k <= 0) continue;
    if (p.kind === 'charge') { const to = { x: p.pos.x + Math.cos(p.dir) * p.r, y: p.pos.y + Math.sin(p.dir) * p.r }; if (inView(a, { side: p.side, pos: p.pos, to, r: CHARGE.wide } as never)) out.push({ pos: p.pos, r: CHARGE.wide, k, to, wide: CHARGE.wide }); continue; }
    const r = p.kind === 'sweep' && p.up ? SWEEP.wave : p.r; if (inView(a, { side: p.side, pos: p.pos, r } as never)) out.push({ pos: p.pos, r, k });
  }
}
