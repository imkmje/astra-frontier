/** 싸우는 동안의 조언: 돌아가 쉴 때와, 홀로 여럿에게 몰릴 때를 알린다. 규칙은 바꾸지 않고 보기만 한다 */
import { tellMe } from './castwhy';
import { buyable } from './mystate';
import { atFountain, bodyOf, canShop, dist, seen, unitOf, type ArenaState, type HeroSt } from './rules';

const KEY = 'astra-frontier.arena.coach';
/** 조언을 볼지 (기본 켬) */
export const coachOn = (): boolean => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } };
export const setCoach = (on: boolean): void => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 저장이 막힌 곳 */ } };

/** low 체력이 이 밑이면 · rich 살 것이 있으면 이 밑에서도 돌아가라 권한다 · calm 맞은 지 이만큼 지나야 · far 보이는 적 영웅이 이보다 멀어야 · near 이 안의 적 영웅을 센다 · pal 이 안의 우리 편을 센다 · rest 몰리지 않은 채 이만큼 지나야 다시 알린다 */
export const COACH = { low: 0.35, rich: 0.55, calm: 2, far: 750, near: 760, pal: 560, rest: 12 };

const foesNear = (a: ArenaState, h: HeroSt, r: number): number => { const u = bodyOf(a, h); return u ? a.heroes.filter((o) => { const v = o.side === h.side ? null : unitOf(a, o.uid); return !!v && seen(a, h.side, v) && dist(v.pos, u.pos) < r; }).length : 0; };

/** 지금 귀환을 누르기 좋은 때인가: 다쳤고, 둘레가 조용하다 */
export function homeWise(a: ArenaState, h: HeroSt): boolean {
  const u = bodyOf(a, h); if (!u || a.winner || a.gate || h.recallAt || atFountain(a, h) || canShop(a, h)) return false;
  const k = u.hp / u.stats.maxHp; if (k >= COACH.rich || k >= COACH.low && !buyable(a, h)) return false;
  return a.b.time - h.lastHurt >= COACH.calm && !foesNear(a, h, COACH.far);
}

/** 우리 편보다 많은 적 영웅이 다가온 순간에 한 번 알린다 */
export class GangWatch {
  private calm = -99;
  step(a: ArenaState): void {
    const h = a.heroes[0], u = bodyOf(a, h), now = a.b.time; if (!u || a.winner || a.gate || atFountain(a, h)) return;
    const foes = foesNear(a, h, COACH.near); if (foes < 2) return;
    const pals = a.heroes.filter((o) => { const v = o === h || o.side !== h.side ? null : unitOf(a, o.uid); return !!v && dist(v.pos, u.pos) < COACH.pal; }).length;
    if (foes <= pals + 1) return;
    if (now - this.calm >= COACH.rest) tellMe(a, `적 영웅 ${foes > 2 ? '셋이' : '둘이'} 다가옵니다. 물러나세요`);
    this.calm = now;
  }
}
