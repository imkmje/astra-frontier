/** 아스테르: 궤도 함장. 뼈대만 있고 모형은 아직 없다 */
import type { Act, Moves } from './actor';
import type { Forge } from './forge';
import type { Mats } from './velo';

export function aster(f: Forge, m: Mats): void { const s = m({ color: 0x2a221c, kind: 'cloth', rough: 0.9 }); f.suit(s, s, 0.004); }
const plain: Act = { keys: [[0, 'idle', 0], [1, 'idle', 1]], hit: 0.3 };
export const asterMoves: Moves = { idle: 'idle', calm: 'idle', run: 'walk', stride: 1.6, attacks: [plain, plain], casts: { ast_salvo: plain, ast_concussion: plain, mech_aster: plain, ult: plain }, death: { keys: [[0, 'death', 0], [2.1, 'death', 2.38]] } };
export const asterHome: Act = { keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true };
