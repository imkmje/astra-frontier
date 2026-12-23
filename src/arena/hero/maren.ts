/** 마렌: 빙해의 물길잡이. 뼈대만 있고 모형은 아직 없다 */
import type { Act, Moves } from './actor';
import type { Forge } from './forge';
import type { Mats } from './velo';

export function maren(f: Forge, m: Mats): void { const s = m({ color: 0xe6ecf0, kind: 'cloth', rough: 0.9 }); f.suit(s, s, 0.004); }
const plain: Act = { keys: [[0, 'idle', 0], [1, 'idle', 1]], hit: 0.3 };
export const marenMoves: Moves = { idle: 'idle', calm: 'idle', run: 'jog', stride: 2.35, attacks: [plain, plain], casts: { mar_jet: plain, mar_wave: plain, mech_maren: plain, ult: plain }, death: { keys: [[0, 'death', 0], [2.1, 'death', 2.38]] } };
export const marenHome: Act = { keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true };
