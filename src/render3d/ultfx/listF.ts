import type { UltVfx } from './types';
import { makeRienUlt } from './rienUlt';
import { makeEchoUlt } from './echoUlt';
import { makeCharonUlt } from './charonUlt';
import { makeKshirUlt } from './kshirUlt';

/** 묶음 F (5.27 이펙트 ③단계): 리엔 「천의 잔상」 · 에코 「망자의 행렬」 · 카론 「망자의 행진」 · 크쉬르 「혈흔 추적」 */
export const LIST_F: Array<() => UltVfx> = [makeRienUlt, makeEchoUlt, makeCharonUlt, makeKshirUlt];
