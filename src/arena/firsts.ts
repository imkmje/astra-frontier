/** 처음에 좋은 영웅: 병과마다 하나씩. 아직 몇 판 해 보지 않은 사람에게만 첫 화면에서 따로 보인다.
 *  고른 기준: 겨누기·때 맞추기·설치물·소환·변신에 덜 매이고, 버티거나 떨어져 싸우기 쉽고, 모의전 승률이 어느 전장에서도 크게 치우치지 않는 원작 사령관 */
import type { ArenaLog } from '../engine/types';
import type { ClassKey, HeroKey } from './heroes';
import { recentHeroes } from './roster';

export const FIRSTS: Record<ClassKey, { hero: HeroKey; /** 고른 까닭 한 줄 */ why: string }> = {
  vanguard: { hero: 'fornax', why: '체력이 넉넉하고, 스킬 넷 가운데 셋은 겨누지 않고 누르기만 하면 됩니다.' },
  bulwark: { hero: 'logan', why: '공격할수록 나와 곁의 우리 편이 단단해집니다. 방벽과 궁극기는 누르기만 하면 펼쳐집니다.' },
  hunter: { hero: 'skadi', why: '사거리가 길고, 스킬에 맞은 적이 느려져 거리를 두고 싸우기 쉽습니다.' },
  marksman: { hero: 'lennox', why: '멀리서 싸우고, 위험하면 「추진 강하」로 곧바로 빠져나옵니다.' },
  controller: { hero: 'charon', why: '몸이 단단한 편입니다. 고른 자리의 적을 묶고, 궁극기는 누르기만 하면 됩니다.' },
  support: { hero: 'orr', why: '적은 느리게, 우리 편은 빠르게 합니다. 「되감기」로 방금 잃은 체력을 되돌립니다.' },
};
export const FIRST_KEYS: HeroKey[] = Object.values(FIRSTS).map((f) => f.hero);
/** 아무것도 고르지 않고 처음 온 사람에게 골라 둘 영웅 */
export const FIRST: HeroKey = FIRSTS.vanguard.hero;
/** 끝까지 치른 판이 이보다 적으면 처음 온 사람으로 본다 */
export const NEW_GAMES = 3;
export const isNew = (games: number): boolean => games < NEW_GAMES;
/** 골라 둔 영웅이 적혀 있지 않을 때: 해 본 사람이면 마지막에 쓴 영웅, 처음이면 처음에 좋은 영웅 */
export const heroFor = (logs: ReadonlyArray<Pick<ArenaLog, 'at' | 'c'>>, known: readonly HeroKey[]): HeroKey => recentHeroes(logs, known)[0] ?? FIRST;
