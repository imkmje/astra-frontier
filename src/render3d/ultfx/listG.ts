import type { UltVfx } from './types';
import { makeCanonUlt } from './canonUlt';

/** 묶음 G: 카논 「판결 기입」 · 「판결문 낭독」 */
export const LIST_G: Array<() => UltVfx> = [makeCanonUlt];
