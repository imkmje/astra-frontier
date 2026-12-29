/** 적 칼릭스의 위험한 자리: 떨어질 돌판, 날아올 글자 띠, 책을 덮을 때의 빛기둥. danger.ts 가 부른다 */
import type { Zone } from './danger';
import { MEMO, kept } from './annal';
import { inView } from './groundfx';
import type { ArenaState } from './rules';

export function annalZones(a: ArenaState, now: number, grow: number, fade: number, out: Zone[]): void {
  for (const p of a.annals) {
    if (p.side !== 'enemy' || !kept(a, p) || p.kind !== 'slab' && p.kind !== 'ray' && p.kind !== 'memo') continue; const k = Math.min(1, (now - p.born) / grow, (p.until - now) / fade); if (k <= 0) continue;
    if (p.kind === 'memo') { const to = { x: p.pos.x + Math.cos(p.dir) * p.r, y: p.pos.y + Math.sin(p.dir) * p.r }; if (inView(a, { side: p.side, pos: p.pos, to, r: MEMO.wide } as never)) out.push({ pos: p.pos, r: MEMO.wide, k, to, wide: MEMO.wide }); continue; }
    if (inView(a, { side: p.side, pos: p.pos, r: p.r } as never)) out.push({ pos: p.pos, r: p.r, k });
  }
}
