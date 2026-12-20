import type { UltVfx } from './types';
import { makeMiroUlt } from './miroUlt';
import { makeNoxUlt } from './noxUlt';
import { makeSkadiUlt } from './skadiUlt';

/** 묶음 A: 미로 「접힌 저편」 · 녹스 「개기 일식」 · 스카디 「대사냥」 */
export const LIST_A: Array<() => UltVfx> = [makeMiroUlt, makeNoxUlt, makeSkadiUlt];
