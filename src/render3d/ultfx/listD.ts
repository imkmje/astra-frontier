import type { UltVfx } from './types';
import { makeBoreaUlt } from './boreaUlt';
import { makeHeliaUlt } from './heliaUlt';
import { makeVeloUlt } from './veloUlt';

/** 묶음 D (5.27 이펙트 ③단계): 헬리아 「인공 태양」 · 보레아 「빙하기」 · 벨로 「항성 낙인」 */
export const LIST_D: Array<() => UltVfx> = [makeHeliaUlt, makeBoreaUlt, makeVeloUlt];
