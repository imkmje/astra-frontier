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
import { makeRikoUlt } from './rikoUlt';
import { makeRaelUlt } from './raelUlt';
import { makeVelkenUlt } from './velkenUlt';
import { makeLetheUlt } from './letheUlt';
import { makeMeridiaUlt } from './meridiaUlt';
import { makeNadirUlt } from './nadirUlt';
import { makeHagenUlt } from './hagenUlt';
import { makeViatorUlt } from './viatorUlt';
import { makeIvarUlt } from './ivarUlt';
import { makeNubiUlt } from './nubiUlt';
import { makeIrmaUlt } from './irmaUlt';
import { makeDorUlt } from './dorUlt';
import { makeCalixUlt } from './calixUlt';
import { makeYoramUlt } from './yoramUlt';
import { makePluviaUlt } from './pluviaUlt';
import { makeVacantUlt } from './vacantUlt';
import { makeAnaphoraUlt } from './anaphoraUlt';
import { makeEdictUlt } from './edictUlt';
import { makeMosUlt } from './mosUlt';
import { makeRahunUlt } from './rahunUlt';
import { makeTamarUlt } from './tamarUlt';
import { makeKayaUlt } from './kayaUlt';
import { makeMuyoungUlt } from './muyoungUlt';
import { makeSigurUlt } from './sigurUlt';

/** 묶음 G: 카논 「판결 기입」 · 「판결문 낭독」, 토니카 「박자」 · 「레퀴엠」, 포르낙스 「별의 용광로」 · 「초신성 단조」,
 *  야누 「층 바꾸기」 · 「두 세계의 행군」, 그리다 「눈사태」 · 「대눈사태」,
 *  케흐트 「탈피」 · 「대탈피」, 세실리아 「거울판」 · 「만화경」, 루엔 「씨앗 심기」 · 「한철」, 마르타 「격벽 내리기」 · 「열하루째」, 오르 「시간 정지」, 리코 「패 돌리기」 · 「올인」, 라엘 「별자리 잇기」 · 「북극성」, 벨켄 「화구 트기」 · 「깨어난 산」, 레테 「자장가」 · 「아무도 깨지 않는 밤」 */
export const LIST_G: Array<() => UltVfx> = [makePluviaUlt, makeVacantUlt, makeYoramUlt, makeAnaphoraUlt, makeEdictUlt, makeCalixUlt, makeMosUlt, makeDorUlt, makeCanonUlt, makeTonicaUlt, makeFornaxUlt, makeJanuUlt, makeGridaUlt, makeKechtUlt, makeCeciliaUlt, makeRuenUlt, makeMartaUlt, makeOrrUlt, makeRikoUlt, makeRaelUlt, makeVelkenUlt, makeLetheUlt, makeMeridiaUlt, makeNadirUlt, makeHagenUlt, makeViatorUlt, makeIvarUlt, makeNubiUlt, makeTamarUlt, makeIrmaUlt, makeRahunUlt, makeKayaUlt, makeMuyoungUlt, makeSigurUlt];
