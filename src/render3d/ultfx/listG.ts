import type { UltVfx } from './types';
import { makeCanonUlt } from './canonUlt';
import { makeTonicaUlt } from './tonicaUlt';

/** 묶음 G: 카논 「판결 기입」 · 「판결문 낭독」, 토니카 「박자」 · 「레퀴엠」 */
export const LIST_G: Array<() => UltVfx> = [makeCanonUlt, makeTonicaUlt];
