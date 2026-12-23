/** 에반: 잠식된 소대장. 오른쪽 얼굴과 어깨를 검은 갑각이 덮은 사내 (뼈대) */
import type { Act, Moves } from './actor';
import type { Forge } from './forge';
import type { Mats } from './velo';

export function evan(f: Forge, m: Mats): void {
  const s = m({ color: 0x23262a, kind: 'cloth', rough: 0.9 }); f.suit(s, s, 0.004);
}
const plain: Act = { keys: [[0, 'idle', 0], [1, 'idle', 1]], hit: 0.3 };
export const evanMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'jog', stride: 2.35, attacks: [plain, plain], casts: { ev_sporeGrenade: plain, ev_coverFire: plain, mech_evan: plain, ult: plain },
  death: { keys: [[0, 'death', 0], [2.1, 'death', 2.38]] },
};
export const evanHome: Act = { keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true };
