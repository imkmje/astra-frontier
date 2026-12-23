/** 볼코바: 모형의 뼈대. 갑옷 · 얼굴 · 동작은 뒤이어 채운다 */
import type { Act, Moves } from './actor';
import type { Forge } from './forge';
import type { Mats } from './velo';

export function volkova(f: Forge, m: Mats): void { const s = m({ color: 0x2a2e38, kind: 'cloth', rough: 0.8, freq: 150, bump: 1 }); f.suit(s, s, 0.004); }
const plain: Act = { keys: [[0, 'idle', 0], [1, 'idle', 1]], hit: 0.3 };
export const volkovaMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'jog', stride: 2.35, attacks: [plain, plain],
  casts: { vk_overload: plain, vk_analyze: plain, mech_volkova: plain, ult: plain },
  death: { keys: [[0, 'death', 0], [2.1, 'death', 2.38]] },
};
/** 귀환 자세 (home.ts) */
export const volkovaHome: Act = { keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true };
