import { createArena as make } from '../src/arena/sim';
import { give, xpNeed, type ArenaState, type HeroSt } from '../src/arena/rules';

/** 선봉의 「기세」를 재워 둔 판: 상대가 두르는 보호막 없이 스킬과 피해만 재는 시험에 쓴다 */
export const createArena = (opts: Parameters<typeof make>[0]): ReturnType<typeof make> => {
  const a = make(opts); for (const h of a.heroes) h.lastHit = 1e9; return a;
};

/** 그 레벨까지 한 레벨씩 올린다. 다 자란 영웅이 아니라 정해진 레벨에서 재는 시험에 쓴다 */
export const grown = (a: ArenaState, h: HeroSt, to = 10): void => { while (h.level < to) give(a, h, xpNeed(h.level) - h.xp, 0); };
