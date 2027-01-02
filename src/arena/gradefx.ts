/** 레벨이 올랐을 때 발밑에 뜨는 글: 몇 레벨인지, 무엇이 열렸는지, 강화할 수 있는지 */
import type { UnitState, Vec2 } from '../engine/types';
import { UNLOCK } from './heroes';
import type { Letterer, Lettering } from './lettering';
import { POINTS_AT, ULT_AT, pointsLeft, rankOf } from './grade';
import type { Rect } from './shy';
import { bodyOf, type ArenaState, type HeroSt } from './rules';

/** 레벨 글 아래의 한 줄 (없으면 빈 글) */
export function levelNote(h: HeroSt): string {
  const S = h.def.skills, open = (UNLOCK as readonly number[]).indexOf(h.level), left = pointsLeft(h), last = h.picks[h.picks.length - 1], out: string[] = [];
  if (open > 0) out.push(`${open === 3 ? '궁극기' : '새 스킬'} 「${S[open].name}」`);
  if ((ULT_AT as readonly number[]).includes(h.level)) out.push(`궁극기 「${S[3].name}」 ${rankOf(h, 3)}단계`);
  if (left && !h.auto && !h.ai) out.push(left > 1 ? `스킬을 ${left}번 강화할 수 있음` : '스킬을 강화할 수 있음');
  else if (last !== undefined && (POINTS_AT as readonly number[]).includes(h.level)) out.push(`「${S[last].name}」 ${rankOf(h, last)}단계`);
  return out.join(', ');
}
/** 글이 머무는 시간 */
const STAY = 2.6, FILM = [['rgba(10,12,14,0.85)', 4]] as const;
/** 레벨 글: 발밑이 제자리이고, 이름표나 괴수 글, 단추와 겹치면 빈 곳으로 비켜 선다. put 은 네모를 받아 비킬 만큼을 돌려준다. 돌려주는 것은 글이 놓인 네모 */
export function drawLevel(g: CanvasRenderingContext2D, a: ArenaState, at: (p: Vec2) => { x: number; y: number } | null, letters: Letterer, dpr: number, put: (r: Rect) => { dx: number; dy: number }): Rect | null {
  const h = a.heroes[0], u: UnitState | null = bodyOf(a, h), t = a.b.time - h.levelAt; if (!h.me || !u || t < 0 || t >= STAY || h.level < 2) return null;
  const foot = at(u.pos); if (!foot) return null;
  const note = levelNote(h), head = `레벨 ${h.level}`, A: Lettering = { weight: 700, px: 22, fill: '#ffe9b0', rings: FILM }, B: Lettering = { weight: 700, px: 16, fill: '#ffffff', rings: FILM };
  const half = Math.max(80, note ? letters.width(note, B, dpr) : 0) / 2 + 4, y = foot.y + 6, r: Rect = { x0: foot.x - half, x1: foot.x + half, y0: y, y1: y + (note ? 52 : 32) }, o = put(r);
  g.globalAlpha = Math.min(1, (STAY - t) / 0.4); letters.put(g, head, A, dpr, foot.x + o.dx, y + 20 + o.dy); if (note) letters.put(g, note, B, dpr, foot.x + o.dx, y + 42 + o.dy); g.globalAlpha = 1;
  return { x0: r.x0 + o.dx, x1: r.x1 + o.dx, y0: r.y0 + o.dy, y1: r.y1 + o.dy };
}
