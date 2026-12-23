/** 에코: 망령 소환사. 해진 두건 속의 검은 얼굴과 흐린 두 눈, 가슴 아래로 흩어지는 연기 몸 (뼈대) */
import type { Act, Moves } from './actor';
import type { Forge } from './forge';
import type { Mats } from './velo';

export function echo(f: Forge, m: Mats): void {
  const s = m({ color: 0x4a4438, kind: 'cloth', rough: 0.9 }); f.suit(s, s, 0.004);
}
const plain: Act = { keys: [[0, 'idle', 0], [1, 'idle', 1]], hit: 0.3 };
export const echoMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'jog', stride: 2.35, attacks: [plain, plain], casts: { ech_wail: plain, ech_call: plain, mech_echo: plain, ult: plain },
  death: { keys: [[0, 'death', 0], [2.1, 'death', 2.38]] },
};
export const echoHome: Act = { keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true };
