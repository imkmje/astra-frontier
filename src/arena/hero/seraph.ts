/** 뼈대만 둔 자리: 모형과 동작을 여기에 짓는다 */
import type { Forge } from './forge';
import type { Act, Moves } from './actor';
import type { Mats } from './velo';

export function seraph(f: Forge, m: Mats): void {
  const suit = m({ color: 0x3a4048, kind: 'hide', rough: 0.8, freq: 60, bump: 1 }); f.suit(suit, suit, 0, () => true);
}
export const seraphMoves: Moves = {
  idle: 'idle', calm: 'idle', run: 'walk', stride: 2,
  attacks: [{ keys: [[0, 'idle', 0], [0.9, 'idle', 0.5]], hit: 0.3 }],
  casts: {
    srp_strafingRun: { keys: [[0, 'idle', 0], [0.9, 'idle', 0.5]] },
    srp_droneSwarm: { keys: [[0, 'idle', 0], [0.9, 'idle', 0.5]] },
    srp_airSuperiority: { keys: [[0, 'idle', 0], [0.9, 'idle', 0.5]] },
    ult: { keys: [[0, 'idle', 0], [2, 'idle', 1]] },
  },
  death: { keys: [[0, 'death', 0], [2.1, 'death', 2.38]] },
};
/** 귀환 자세 (home.ts) */
export const seraphHome: Act = { keys: [[0, 'idle', 0], [7, 'idle', 2.4]], whole: true };
