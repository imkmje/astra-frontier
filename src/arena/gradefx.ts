/** 레벨이 올랐을 때 발밑에 뜨는 글: 몇 레벨인지, 무엇이 열렸는지, 강화할 수 있는지 */
import type { UnitState, Vec2 } from '../engine/types';
import { UNLOCK } from './heroes';
import { POINTS_AT, ULT_AT, pointsLeft, rankOf } from './grade';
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
/** 글이 머무는 시간 */
const STAY = 2.6;
export function drawLevel(g: CanvasRenderingContext2D, a: ArenaState, at: (p: Vec2) => { x: number; y: number } | null): void {
  const h = a.heroes[0], u: UnitState | null = bodyOf(a, h), t = a.b.time - h.levelAt; if (!h.me || !u || t < 0 || t >= STAY || h.level < 2) return;
  const p = at(u.pos); if (!p) return; const note = levelNote(h);
  g.save(); g.globalAlpha = Math.min(1, (STAY - t) / 0.4); g.textAlign = 'center'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(10,12,14,0.85)'; g.fillStyle = '#ffe9b0';
  g.font = "700 22px 'Pretendard Variable', Pretendard, sans-serif"; g.strokeText(`레벨 ${h.level}`, p.x, p.y + 26); g.fillText(`레벨 ${h.level}`, p.x, p.y + 26);
  if (note) { g.font = "700 16px 'Pretendard Variable', Pretendard, sans-serif"; g.fillStyle = '#ffffff'; g.strokeText(note, p.x, p.y + 48); g.fillText(note, p.x, p.y + 48); }
  g.restore();
}
