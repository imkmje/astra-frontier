/** 본진을 나설 때의 빠른 걸음: sec 초 동안 k 배로 달리고, 마지막 ease 초에는 서서히 제 빠르기로 돌아온다 */
import type { ArenaState, HeroSt } from './rules';

export const RUSH = { sec: 9, k: 1.4, ease: 3 };
export const rushMul = (a: ArenaState, h: HeroSt): number => 1 + (RUSH.k - 1) * Math.max(0, Math.min(1, (h.rushUntil - a.b.time) / RUSH.ease));
