import type { UltVfx } from './types';
import { makeVolkovaUlt } from './volkovaUlt';
import { makeSillaUlt } from './sillaUlt';
import { makeEvanUlt } from './evanUlt';
import { makeVespaUlt } from './vespaUlt';

/** 묶음 B: 볼코바 「군집 폭풍」 · 실라 「전 군체 동기화」 · 에반 「포자 폭풍의 기억」 · 베스파 「군락 점령」 */
export const LIST_B: Array<() => UltVfx> = [makeVolkovaUlt, makeSillaUlt, makeEvanUlt, makeVespaUlt];
