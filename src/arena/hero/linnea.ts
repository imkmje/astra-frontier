/** 린네아: 얼음 성소의 수호자. 뼈대만 있고 모형은 아직 없다 */
import type { Act, Moves } from './actor';
import type { Forge } from './forge';
import type { Mats } from './velo';

export function linnea(f: Forge, m: Mats): void { const s = m({ color: 0xb4bcc4, kind: 'cloth', rough: 0.9 }); f.suit(s, s, 0.004); }
const plain: Act = { keys: [[0, 'idle', 0], [1, 'idle', 1]], hit: 0.3 };
export const linneaMoves: Moves = { idle: 'idle', calm: 'idle', run: 'jog', stride: 2.35, attacks: [plain, plain], casts: { lin_thaw: plain, lin_glacier: plain, mech_linnea: plain, ult: plain }, death: { keys: [[0, 'death', 0], [2.1, 'death', 2.38]] } };
export const linneaHome: Act = { keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true };
