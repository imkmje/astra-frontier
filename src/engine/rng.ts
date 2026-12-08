/** 결정적 난수 (mulberry32). 상태를 BattleState 에 두어 저장·재현이 가능하게 한다 */
import type { BattleState } from './types';

export function rand(state: BattleState): number {
  let t = (state.rngState = (state.rngState + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const randRange = (s: BattleState, min: number, max: number) => min + rand(s) * (max - min);
