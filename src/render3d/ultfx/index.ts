/** 5.26 연출 묶음 목록. 묶음마다 자기 파일(listA/listB/listC…)만 고친다 */
import type { UltVfx } from './types';
import { LIST_A } from './listA';
import { LIST_B } from './listB';
import { LIST_C } from './listC';
import { LIST_D } from './listD';
import { LIST_E } from './listE';
import { LIST_F } from './listF';
import { LIST_G } from './listG';
import { DeviceVfx } from './deviceVfx';
import { makeBuffVfx } from './buffVfx';
import { makeRingVfx } from './ringVfx';
import { makeSkillProps } from './skillProps';

export function makeUltVfx(): UltVfx[] {
  return [...LIST_A, ...LIST_B, ...LIST_C, ...LIST_D, ...LIST_E, ...LIST_F, ...LIST_G, () => new DeviceVfx(), makeBuffVfx, makeRingVfx, makeSkillProps].map((mk) => mk());
}
