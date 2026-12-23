import type { UltVfx } from './types';
import { makeCanonUlt } from './canonUlt';
import { makeTonicaUlt } from './tonicaUlt';
import { makeFornaxUlt } from './fornaxUlt';
import { makeJanuUlt } from './januUlt';
import { makeGridaUlt } from './gridaUlt';
import { makeKechtUlt } from './kechtUlt';

import { makeCeciliaUlt } from './ceciliaUlt';
import { makeRuenUlt } from './ruenUlt';
import { makeMartaUlt } from './martaUlt';
import { makeOrrUlt } from './orrUlt';

/** 묶음 G: 카논 「판결 기입」 · 「판결문 낭독」, 토니카 「박자」 · 「레퀴엠」, 포르낙스 「별의 용광로」 · 「초신성 단조」,
 *  야누 「층 바꾸기」 · 「두 세계의 행군」, 그리다 「눈사태」 · 「대눈사태」,
 *  케흐트 「탈피」 · 「대탈피」, 세실리아 「거울판」 · 「만화경」, 루엔 「씨앗 심기」 · 「한철」, 마르타 「격벽 내리기」 · 「열하루째」, 오르 「시간 정지」 */
export const LIST_G: Array<() => UltVfx> = [makeCanonUlt, makeTonicaUlt, makeFornaxUlt, makeJanuUlt, makeGridaUlt, makeKechtUlt, makeCeciliaUlt, makeRuenUlt, makeMartaUlt, makeOrrUlt];
