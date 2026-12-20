import type { UltVfx } from './types';
import { AureaUlt } from './aureaUlt';
import { OyeonUlt } from './oyeonUlt';
import { TeresUlt } from './teresUlt';

/** 묶음 C: 아우레아 「최후의 저울」 · 오연 「백 번의 종소리」 · 테레스 「천 길 아래의 화살」 */
export const LIST_C: Array<() => UltVfx> = [
  () => new AureaUlt(),
  () => new OyeonUlt(),
  () => new TeresUlt(),
];
