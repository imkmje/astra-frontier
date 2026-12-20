import type { UltVfx } from './types';
import { makeMagnaUlt } from './magnaUlt';
import { makeUrshaUlt } from './urshaUlt';
import { makeVeilUlt } from './veilUlt';

/** 묶음 E (5.27 이펙트 ③단계): 베일 「공간 접기」 · 우르샤 「심연의 손아귀」 · 마그나 「역극성」 */
export const LIST_E: Array<() => UltVfx> = [makeVeilUlt, makeUrshaUlt, makeMagnaUlt];
