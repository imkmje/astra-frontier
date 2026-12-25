/** 레벨이 올랐을 때 발밑에 뜨는 글: 몇 레벨인지, 무엇이 열렸는지, 강화할 수 있는지 */
import type { UnitState, Vec2 } from '../engine/types';
import { UNLOCK } from './heroes';
import { POINTS_AT, ULT_AT, pointsLeft, rankOf } from './grade';
import type { Rect } from './shy';
import { bodyOf, type ArenaState, type HeroSt } from './rules';

/** 레벨 글 아래의 한 줄 (없으면 빈 글) */
export function levelNote(h: HeroSt): string {
  const S = h.def.skills, open = (UNLOCK as readonly number[]).indexOf(h.level), left = pointsLeft(h), last = h.picks[h.picks.length - 1], out: string[] = [];
  if (open > 0) out.push(`${open === 3 ? '궁극기' : '새 스킬'} 「${S[open].name}」`);
  if (h.level === ULT_AT) out.push(`궁극기 「${S[3].name}」 2단계`);
  if (left && !h.auto && !h.ai) out.push(left > 1 ? `스킬 강화 ${left}번 할 수 있음` : '스킬 강화 할 수 있음');
  else if (last !== undefined && (POINTS_AT as readonly number[]).includes(h.level)) out.push(`「${S[last].name}」 ${rankOf(h, last)}단계`);
  return out.join(', ');
}
/** 글이 놓일 자리: 발밑이 먼저이고, 이름표(본진 이름, 체력 띠)와 겹치면 오른쪽, 왼쪽, 더 아래에서 빈 곳을 찾는다. p 는 발, w 는 글의 너비. 돌려주는 것은 글 네모의 위 가운데 */
export function levelSpot(p: Vec2, w: number, h: number, boxes: readonly Rect[], W: number): Vec2 {
  const half = w / 2 + 4, under = Math.max(0, ...boxes.filter((b) => b.x0 < p.x + half && b.x1 > p.x - half && b.y0 < p.y + 200 && b.y1 > p.y).map((b) => b.y1 - p.y)) + 6;
  const spots = [[0, 6], [half + 34, -h - 14], [-half - 34, -h - 14], [0, under]].map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy }));
  return spots.find((q) => q.x - half >= 4 && q.x + half <= W - 4 && !boxes.some((b) => q.x - half < b.x1 && q.x + half > b.x0 && q.y < b.y1 && q.y + h > b.y0)) ?? spots[0];
}
/** 글이 머무는 시간 */
const STAY = 2.6;
export function drawLevel(g: CanvasRenderingContext2D, a: ArenaState, at: (p: Vec2) => { x: number; y: number } | null, boxes: readonly Rect[], W: number): void {
  const h = a.heroes[0], u: UnitState | null = bodyOf(a, h), t = a.b.time - h.levelAt; if (!h.me || !u || t < 0 || t >= STAY || h.level < 2) return;
  const foot = at(u.pos); if (!foot) return; const note = levelNote(h);
  g.save(); g.globalAlpha = Math.min(1, (STAY - t) / 0.4); g.textAlign = 'center'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(10,12,14,0.85)'; g.fillStyle = '#ffe9b0';
  const BIG = "700 22px 'Pretendard Variable', Pretendard, sans-serif", LINE = "700 16px 'Pretendard Variable', Pretendard, sans-serif"; g.font = LINE; const p = levelSpot(foot, Math.max(80, note ? g.measureText(note).width : 0), note ? 48 : 26, boxes, W);
  g.font = BIG; g.strokeText(`레벨 ${h.level}`, p.x, p.y + 20); g.fillText(`레벨 ${h.level}`, p.x, p.y + 20);
  if (note) { g.font = LINE; g.fillStyle = '#ffffff'; g.strokeText(note, p.x, p.y + 42); g.fillText(note, p.x, p.y + 42); }
  g.restore();
}
