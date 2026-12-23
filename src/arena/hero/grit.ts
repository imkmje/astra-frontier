/** 그리트: 고철 재조립 사령관. 외알 조준경을 찬 까까머리 정비공, 주황색 고철 갑옷 (뼈대) */
import type { Act, Moves } from './actor';
import type { Forge } from './forge';
import type { Mats } from './velo';

export function grit(f: Forge, m: Mats): void {
  const s = m({ color: 0xb8682c, kind: 'cloth', rough: 0.9 }); f.suit(s, s, 0.004);
}
const plain: Act = { keys: [[0, 'idle', 0], [1, 'idle', 1]], hit: 0.3 };
export const gritMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'jog', stride: 2.35, attacks: [plain, plain], casts: { grt_junkBarrage: plain, grt_scrapStorm: plain, mech_grit: plain, ult: plain },
  death: { keys: [[0, 'death', 0], [2.1, 'death', 2.38]] },
};
export const gritHome: Act = { keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true };
