import { createArena as make } from '../src/arena/sim';

/** 선봉의 「기세」를 재워 둔 판: 상대가 두르는 보호막 없이 스킬과 피해만 재는 시험에 쓴다 */
export const createArena = (opts: Parameters<typeof make>[0]): ReturnType<typeof make> => {
  const a = make(opts); for (const h of a.heroes) h.lastHit = 1e9; return a;
};
