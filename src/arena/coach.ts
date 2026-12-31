/** 싸우는 동안의 조언: 돌아가 쉴 때와, 홀로 여럿에게 몰릴 때를 알린다. 규칙은 바꾸지 않고 보기만 한다 */
import { advise, buyable } from './mystate';
import { isDummy } from './practice';
import { atFountain, bodyOf, canShop, dist, seen, unitOf, type ArenaState, type HeroSt } from './rules';

const KEY = 'astra-frontier.arena.coach';
/** 조언을 볼지 (기본 켬) */
export const coachOn = (): boolean => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };
export const setCoach = (on: boolean): void => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 저장이 막힌 곳 */ } };

/** low 체력이 이 밑이면 · rich 살 것이 있으면 이 밑에서도 돌아가라 권한다 · calm 맞은 지 이만큼 지나야 · far 보이는 적 영웅이 이보다 멀어야 · near 이 안의 적 영웅만 살핀다 · close 이 안이면 이미 붙은 것이다 · speed 이보다 빨리 내 쪽으로 오고 · eta 이만큼 안에 붙을 적이면 다가오는 것이다 · pal 이 안의 우리 편을 센다 · rest 알린 뒤 이만큼 지나고, 몰리지 않은 채 lull 만큼 지나야 다시 알린다 */
export const COACH = { low: 0.35, rich: 0.55, calm: 2, far: 750, near: 760, close: 360, speed: 60, eta: 3, pal: 560, rest: 12, lull: 6 };

/** 몰릴 때의 알림 끝말. 쓰러지면 이 말로 끝나는 알림을 거둔다 */
const FLEE = '다가옵니다. 물러나세요';

const foesNear = (a: ArenaState, h: HeroSt, r: number): number => { const u = bodyOf(a, h); return u ? a.heroes.filter((o) => { const v = o.side === h.side ? null : unitOf(a, o.uid); return !!v && seen(a, h.side, v) && dist(v.pos, u.pos) < r; }).length : 0; };

/** 지금 귀환을 누르기 좋은 때인가: 다쳤고, 둘레가 조용하다 */
export function homeWise(a: ArenaState, h: HeroSt): boolean {
  const u = bodyOf(a, h); if (!u || a.winner || a.gate || h.recallAt || atFountain(a, h) || canShop(a, h)) return false;
  const k = u.hp / u.stats.maxHp; if (k >= COACH.rich || k >= COACH.low && !buyable(a, h)) return false;
  return a.b.time - h.lastHurt >= COACH.calm && !foesNear(a, h, COACH.far);
}

/** 우리 편보다 많은 적 영웅이 정말 나에게 다가온 순간에 한 번 알린다.
 *  연습 판의 가만히 선 허수아비는 적으로 세지 않는다. 둘레에 보이기만 하는 적은 세지 않는다: 이미 닿을 만큼 붙었거나(close), 내 쪽으로 걸어와(speed) 곧 닿을(eta) 적만 센다. 안개 너머의 적은 모르는 것으로 치고, 보이지 않는 사이에는 다가오던 것도 잊는다 */
export class GangWatch {
  private told = -99;
  /** 적 영웅마다: 나에게 다가오는 빠르기(px/초, 짧게 고른 값)와 잰 때 */
  private readonly coming = new Map<number, { v: number; at: number }>();
  step(a: ArenaState): void {
    const h = a.heroes[0], u = bodyOf(a, h), now = a.b.time; if (!u || a.winner || a.gate || atFountain(a, h)) { this.coming.clear(); if (a.feed.some((f) => f.text.endsWith(FLEE))) a.feed = a.feed.filter((f) => !f.text.endsWith(FLEE)); return; }
    let foes = 0;
    for (const o of a.heroes) {
      if (o.side === h.side || isDummy(a, o)) continue; const v = unitOf(a, o.uid), d = v ? dist(v.pos, u.pos) : Infinity;
      if (!v || d > COACH.near || !seen(a, h.side, v)) { this.coming.delete(o.id); continue; }
      const c = this.coming.get(o.id) ?? { v: 0, at: now }, to = ((u.pos.x - v.pos.x) * v.vel.x + (u.pos.y - v.pos.y) * v.vel.y) / (d || 1);
      c.v += (to - c.v) * (1 - Math.exp(-Math.min(0.2, now - c.at) / 0.4)); c.at = now; this.coming.set(o.id, c);
      if (d < COACH.close || c.v > COACH.speed && (d - COACH.close) / c.v < COACH.eta) foes++;
    }
    if (foes < 2) return;
    const pals = a.heroes.filter((o) => { const v = o === h || o.side !== h.side ? null : unitOf(a, o.uid); return !!v && dist(v.pos, u.pos) < COACH.pal; }).length;
    if (foes <= pals + 1) return;
    if (now - this.told >= COACH.rest) { advise(a, `적 영웅 ${foes > 2 ? '셋이' : '둘이'} ${FLEE}`); this.told = now; }
    else this.told = Math.max(this.told, now - COACH.rest + COACH.lull); // 몰려 있는 동안에는 되풀이하지 않는다
  }
}
