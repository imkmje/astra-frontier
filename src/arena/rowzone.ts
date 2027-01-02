/** 적 도르의 위험한 자리: 구를 땅, 솟을 이랑과 남은 이랑, 걸어오는 성문의 길과 문이 닫힐 자리. danger.ts 가 부른다 */
import type { Zone } from './danger';
import { WALKGATE, going } from './row';
import { inView } from './groundfx';
import type { ArenaState } from './rules';

export function rowZones(a: ArenaState, now: number, grow: number, fade: number, out: Zone[]): void {
  for (const p of a.rows) {
    if (p.side !== 'enemy' || !going(a, p) || p.kind === 'march') continue; const k = Math.min(1, (now - p.born) / grow, (p.until - now) / fade); if (k <= 0) continue;
    if (p.kind === 'stomp') { if (inView(a, { side: p.side, pos: p.pos, r: p.r } as never)) out.push({ pos: p.pos, r: p.r, k }); continue; }
    const l = p.kind === 'furrow' ? p.r : p.far - p.run, to = { x: p.pos.x + Math.cos(p.dir) * l, y: p.pos.y + Math.sin(p.dir) * l };
    if (inView(a, { side: p.side, pos: p.pos, to, r: p.half } as never)) out.push({ pos: p.pos, r: p.half, k: p.kind === 'furrow' && now > p.at + 0.5 ? k * 0.5 : k, to, wide: p.half });
    if (p.kind === 'gate') { const end = { x: to.x + Math.cos(p.dir) * WALKGATE.front, y: to.y + Math.sin(p.dir) * WALKGATE.front }; if (inView(a, { side: p.side, pos: end, r: p.r } as never)) out.push({ pos: end, r: p.r, k }); }
  }
}
