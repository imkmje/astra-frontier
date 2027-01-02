/** 스킬을 눌렀는데 뜻대로 안 될 때 그 까닭을 짧게 알린다. 규칙은 바꾸지 않고 보기만 한다 */
import { feared, helpless, raying, shelled, skillNow } from './dread';
import { frozen } from './elements';
import { taunted } from './hatch';
import type { Use } from './heroes';
import { rooted } from './links';
import { away } from './phase';
import { locked, roveNo } from './rove';
import { musterNo } from './muster';
import { fateNo } from './fate';
import { towNo } from './tow';
import { frontNo } from './front';
import { rowNo } from './row';
import { boltNo, inSurge } from './bolt';
import { atFountain, bodyOf, dist, guarded, inSky, kindOf, preyOf, seen, stunned, type ArenaState, type HeroSt } from './rules';

/** 대기 시간이 이만큼(초) 남았을 때 누르면 흘려버리지 않고, 다 차는 순간 나간다 */
export const SOON = 0.5;

/** 몸 상태 때문에 지금 못 쓰는 까닭. 쓸 수 있으면 빈 글 (rules.ts canCast 와 같은 것을 본다. 레벨과 대기 시간은 단추에 이미 보인다) */
export function castBlock(a: ArenaState, h: HeroSt, i: number): string {
  const u = bodyOf(a, h); if (!u || a.winner) return '';
  if (away(a, u)) return '다른 곳에 있어 쓸 수 없습니다';
  if (inSky(a, u)) return '떠 있는 동안에는 쓸 수 없습니다';
  if (frozen(a, u)) return '얼어붙어 쓸 수 없습니다';
  if (stunned(a, u)) return '묶여 있어 쓸 수 없습니다';
  if (feared(a, u)) return '공포에 질려 쓸 수 없습니다';
  if (taunted(a, u)) return '도발당해 쓸 수 없습니다';
  if (raying(h)) return '광선을 쏘는 동안에는 쓸 수 없습니다';
  if (shelled(h)) return '고치 안에서는 쓸 수 없습니다';
  if (locked(a, h)) return '쓰고 있는 스킬이 끝나야 쓸 수 있습니다';
  const wait = roveNo(a, h, h.def.skills[i]) || musterNo(h, h.def.skills[i]) || fateNo(a, h, h.def.skills[i]) || towNo(a, h, h.def.skills[i]) || frontNo(a, h, h.def.skills[i]) || rowNo(a, u, h.def.skills[i]) || boltNo(a, h, h.def.skills[i]); if (wait) return wait;
  if (h.def.skills[i].use === 'dash' && rooted(a, u)) return '발이 묶여 뛰어들 수 없습니다';
  return '';
}

/** 적을 맞히려고 쓰는 스킬이 아닌 것: 달아날 때도, 미리 깔아 둘 때도 쓴다 */
const FREE: ReadonlySet<Use> = new Set<Use>(['dash', 'call', 'buff', 'aid', 'hide', 'path', 'shade', 'plant']);
/** 적을 맞히는 스킬인데 닿는 적이 하나도 없나 */
/** 피해보다 자세를 바꾸는 것이 먼저인 스킬: 싸우기 전에 미리 써도 된다 */
const STANCE: ReadonlySet<string> = new Set(['layer', 'boltrod' /* 피뢰침은 싸움이 벌어질 자리에 미리 세운다 */]);
export function castVoid(a: ArenaState, h: HeroSt, i: number): boolean {
  const u = bodyOf(a, h), s = skillNow(a, h, i); if (!u || s.dmg <= 0 || (s.use && FREE.has(s.use)) || STANCE.has(s.id)) return false;
  if (s.id === 'discharge') return ![...preyOf(a, h.side)].some((t) => !guarded(a, t) && seen(a, h.side, t) && inSurge(a, h, t)); // 방전은 내 둘레가 아니라 피뢰침 둘레에서 터진다
  const reach = s.aim === 'self' ? Math.max(s.range, s.size) : s.aim === 'point' ? s.range + s.size : s.range;
  for (const t of preyOf(a, h.side)) if (!guarded(a, t) && seen(a, h.side, t) && dist(t.pos, u.pos) <= reach + t.radius && (s.id !== 'beasthunt' || ['hero', 'beast'].includes(kindOf(a, t)))) return false; // 거수 사냥은 병사와 건물을 지나친다
  return true;
}

/** 닿는 적이 없다고 알린 뒤 이 시간(초) 안에 같은 스킬을 다시 누르면 그대로 쓴다 */
export const SURE = 2;
export const sureCast = (last: { i: number; at: number } | null, i: number, now: number): boolean => !!last && last.i === i && now >= last.at && now - last.at <= SURE;

/** 귀환을 눌렀는데 시작하지 못하는 까닭 (rules.ts recall 과 같은 것을 본다). 할 수 있거나 이미 하고 있으면 빈 글 */
export function homeBlock(a: ArenaState, h: HeroSt): string {
  const u = bodyOf(a, h); if (!u || a.winner || h.recallAt) return '';
  if (atFountain(a, h)) return '이미 쉼터에 있습니다';
  if (helpless(a, u) || inSky(a, u)) return '지금은 귀환할 수 없습니다';
  return a.b.time - h.lastHurt < 1 ? '피해를 입는 동안에는 귀환할 수 없습니다' : '';
}
/** 귀환하다가 끊긴 순간을 알아채 까닭을 돌려준다. 다 돌아왔거나 쓰러졌으면 빈 글 */
export class HomeWatch {
  private was = 0;
  step(a: ArenaState): string {
    const h = a.heroes[0], was = this.was; this.was = h.recallAt; const u = bodyOf(a, h);
    if (!was || h.recallAt || !u || a.winner || atFountain(a, h)) return '';
    return a.b.time - h.lastHurt < 0.3 ? '피해를 입어 귀환이 끊겼습니다' : Math.hypot(h.move.x, h.move.y) > 0.08 ? '움직여서 귀환이 끊겼습니다' : h.attack ? '공격해서 귀환이 끊겼습니다' : '귀환이 끊겼습니다';
  }
}
/** 가만히 서서 공격을 눌러도 칠 적이 없나. 이만큼(REACH, 영웅은 FAR) 떨어진 적에게는 알아서 다가가 친다 (sim.ts heroStep, ai.ts CHASE) */
const REACH = 170, FAR = 220;
export function strikeVoid(a: ArenaState, h: HeroSt): boolean {
  const u = bodyOf(a, h); if (!u || a.winner || Math.hypot(h.move.x, h.move.y) > 0.08) return false;
  return ![...preyOf(a, h.side)].some((t) => !guarded(a, t) && seen(a, h.side, t) && dist(t.pos, u.pos) <= u.stats.attackRange + u.radius + t.radius + (kindOf(a, t) === 'hero' ? FAR : REACH));
}

/** 내 영웅 위에 띄운다. 같은 글이 이미 떠 있으면 다시 띄우지 않는다 */
export function tellMe(a: ArenaState, text: string): void {
  const u = bodyOf(a, a.heroes[0]); if (!u || !text || a.popups.some((p) => p.text === text && a.b.time - p.at < 0.8)) return;
  a.popups.push({ pos: { ...u.pos }, text, tone: 'note', at: a.b.time, big: true });
}

/** 손가락이 취소 칸에 있는가. 칸보다 18 넓게 받고, 스킬을 겨누는 거리 안쪽(105 미만)으로 끈 것은 취소로 보지 않는다 */
export const overNix = (box: { left: number; top: number; width: number; height: number }, x: number, y: number, drag: number): boolean =>
  drag >= 105 && Math.hypot(x - box.left - box.width / 2, y - box.top - box.height / 2) <= box.width / 2 + 18;
