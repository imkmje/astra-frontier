/** 5.26 연출 묶음 목록. 묶음마다 자기 파일(listA/listB/listC…)만 고친다 */
import type { UltVfx } from './types';
import { LIST_A } from './listA';
import { LIST_B } from './listB';
import { LIST_C } from './listC';

export function makeUltVfx(): UltVfx[] {
  return [...LIST_A, ...LIST_B, ...LIST_C].map((mk) => mk());
}
