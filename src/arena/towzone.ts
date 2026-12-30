/** 적 타래의 위험한 자리: 돌릴 쇠뭉치, 박힐 말뚝, 줄이 나갈 자리, 날아올 갈고리의 길. danger.ts 가 부른다 */
import type { Zone } from './danger';
import { inView } from './groundfx';
import type { ArenaState } from './rules';
import { HOOK, live } from './tow';

export function towZones(a: ArenaState, now: number, grow: number, fade: number, out: Zone[]): void {
  for (const p of a.tows) {
    if (p.side !== 'enemy' || p.kind === 'rope' || p.mate || !live(a, p)) continue;
    if (p.kind === 'hook') { const k = Math.min(1, (now - p.born) / grow); if (k > 0 && inView(a, { side: p.side, pos: p.pos, to: p.aim, r: HOOK.wide } as never)) out.push({ pos: p.pos, r: HOOK.wide, k, to: p.aim, wide: HOOK.wide }); continue; }
    const k = Math.min(1, (now - p.born) / grow, (p.at - now) / fade); if (k > 0 && inView(a, { side: p.side, pos: p.pos, r: p.r } as never)) out.push({ pos: p.pos, r: p.r, k });
  }
}
