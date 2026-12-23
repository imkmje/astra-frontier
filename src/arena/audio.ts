/**
 * 아레나만의 소리: 영웅 스킬와 상황 알림.
 * 본편 녹음 효과음(f)과 그 자리에서 합성한 소리(k)를 겹쳐 만든다. 새로 받아 온 소리는 없다.
 * 규칙(rules.ts·moves.ts)은 cue() 로 이름만 적고, 화면(view.ts)이 playCues() 로 낸다.
 */
import { sfx, type Custom, type Listener } from '../audio/sfx';
import type { Vec2 } from '../engine/types';

export type CueId = 'gold' | 'kill' | 'first' | 'allyKill' | 'allyDown' | 'myDeath' | 'respawn' | 'recall' | 'recallDone' | 'aimed' | 'signal' | 'lowHp' | 'giant' | 'giantWin' | 'giantLose' | 'trap' | 'bell' | 'uppercut' | 'artHit' | 'artGraze' | 'artHurt' | 'artReady' | 'siege' | 'levelUp' | 'towerShot' | 'coreShot' | 'coreFall' | 'cutIn' | 'cutMate' | 'cutFoe';
export interface Cue { id: CueId | `s:${string}`; pos?: Vec2; /** 내 영웅의 소리: 더 또렷하게 */ mine?: boolean; /** 이만큼(초) 늦게 낸다 */ wait?: number }
export function cue(a: { cues: Cue[] }, id: Cue['id'], pos?: Vec2, mine?: boolean): void { if (a.cues.length < 32) a.cues.push({ id, pos: pos && { ...pos }, mine }); }

interface Def { play: Custom; /** 잔향 0~1 */ send: number; /** 이 초 안에는 다시 내지 않는다 */ gap: number }
const S = (play: Custom, send = 0.35, gap = 0.12): Def => ({ play, send, gap });

export const SKILL_SOUND: Record<string, Def> = {
  /* 벨로: 달군 쇠와 불 */
  leap: S((k, t, v, f) => { f('swingHeavy', t, 0.5 * v, 0.85); f('flame', t + 0.1, 0.3 * v, 0.9); k.tone('sine', 120, 45, t + 0.4, 0.4, 0.4 * v); f('boomSmall', t + 0.4, 0.35 * v, 0.8); }),
  spin: S((k, t, v, f) => { for (let i = 0; i < 4; i++) f('swingBlade', t + i * 0.28, 0.34 * v, 0.85 + i * 0.05); k.hiss('lowpass', 900, 1800, t, 1.1, 0.14 * v); }),
  wave: S((k, t, v, f) => { f('slash', t, 0.45 * v, 0.85); f('flame', t + 0.05, 0.4 * v, 1.1); k.hiss('bandpass', 700, 2600, t, 0.4, 0.2 * v, 1.2); }),
  brand: S((k, t, v, f) => { f('slash', t, 0.5 * v, 0.6); f('boomBig', t + 0.3, 0.5 * v, 0.75); f('flame', t + 0.35, 0.5 * v, 0.7); k.tone('sine', 70, 30, t + 0.3, 1.4, 0.6 * v); k.tone('sawtooth', 147, 110, t + 0.3, 1.1, 0.06 * v); }, 0.6),
  /* 레녹스: 추진기와 광선 */
  unibeam: S((k, t, v, f) => { k.tone('sawtooth', 110, 440, t, 0.25, 0.08 * v); k.tone('sine', 220, 208, t + 0.2, 1.3, 0.2 * v, undefined, 0.05); k.tone('sawtooth', 330, 322, t + 0.2, 1.3, 0.05 * v, undefined, 0.05); f('shotBeam', t + 0.2, 0.3 * v, 0.7); }),
  swarm: S((k, t, v, f) => { for (let i = 0; i < 5; i++) f('shotMissile', t + i * 0.09, 0.22 * v, 0.95 + i * 0.06); k.hiss('bandpass', 600, 2200, t, 0.5, 0.12 * v, 1.5); }),
  dive: S((k, t, v, f) => { f('thrust', t, 0.7 * v, 1.2); k.hiss('bandpass', 500, 3000, t, 0.35, 0.18 * v, 1.2); f('boomSmall', t + 0.42, 0.35 * v, 0.9); }),
  sky: S((k, t, v, f) => { f('suitShift', t, 0.6 * v, 0.9); f('thrust', t + 0.12, 0.9 * v, 0.8); k.tone('sine', 60, 110, t + 0.1, 1.2, 0.4 * v, undefined, 0.2); k.arp('triangle', [330, 440, 660], t + 0.2, 0.12, 0.7, 0.08 * v); }, 0.6),
  /* 카론: 종과 넋 */
  toll: S((k, t, v) => { for (const [m, g] of [[1, 0.3], [2.01, 0.12], [2.76, 0.09], [5.4, 0.03]] as const) k.tone('sine', 196 * m, 195 * m, t, 1.6 / Math.sqrt(m), g * v); k.hiss('lowpass', 500, 120, t, 0.3, 0.2 * v); }, 0.7),
  chains: S((k, t, v, f) => { for (let i = 0; i < 5; i++) f('hitMetal', t + i * 0.07, 0.26 * v, 0.7 + i * 0.07); k.tone('sawtooth', 90, 60, t, 0.5, 0.08 * v); }, 0.45),
  ashfall: S((k, t, v, f) => { k.hiss('bandpass', 2400, 500, t, 0.9, 0.22 * v, 0.9); f('dieGhost', t, 0.32 * v, 0.7); k.tone('sine', 110, 70, t, 0.7, 0.25 * v); }, 0.6),
  march: S((k, t, v, f) => { for (let i = 0; i < 3; i++) { k.tone('sine', 98, 97, t + i * 0.45, 1.5, 0.4 * v); k.tone('sine', 270, 268, t + i * 0.45, 0.9, 0.1 * v); } f('dieGhost', t + 0.2, 0.5 * v, 0.6); f('dieGhost', t + 0.7, 0.4 * v, 0.75); }, 0.8),
  /* 케일: 얼음 */
  throw: S((k, t, v, f) => { f('toss', t, 0.4 * v, 0.8); f('shotShard', t + 0.03, 0.28 * v, 0.9); k.tone('sine', 1900, 900, t, 0.3, 0.06 * v); }),
  sweep: S((k, t, v, f) => { f('swingHeavy', t, 0.5 * v, 1); f('hitCrystalBig', t + 0.33, 0.36 * v, 0.9); k.hiss('highpass', 3500, 6000, t + 0.3, 0.45, 0.07 * v); }, 0.45),
  charge: S((k, t, v, f) => { k.hiss('bandpass', 600, 3400, t, 0.35, 0.24 * v, 1.2); f('swingBlade', t, 0.4 * v, 0.9); f('hitCrystal', t + 0.12, 0.3 * v, 1.1); k.tone('sine', 140, 60, t + 0.1, 0.35, 0.3 * v); }),
  meteor: S((k, t, v, f) => { f('thrust', t, 0.7 * v, 0.9); k.hiss('bandpass', 400, 3200, t, 0.7, 0.2 * v, 1); k.tone('sine', 1400, 180, t + 0.85, 0.85, 0.09 * v, undefined, 0.2); f('boomBig', t + 1.7, 0.8 * v, 0.8); f('dieCrystal', t + 1.72, 0.45 * v, 0.7); k.tone('sine', 70, 26, t + 1.7, 1.2, 0.7 * v); }, 0.65),
  /* 이온: 틈이 찢긴다 */
  slash: S((k, t, v, f) => { f('swingBlade', t, 0.45 * v, 1.2); k.tone('sawtooth', 2600, 320, t, 0.18, 0.09 * v); k.tone('sine', 520, 130, t, 0.3, 0.2 * v); }),
  phase: S((k, t, v, f) => { k.tone('sine', 220, 1500, t, 0.16, 0.18 * v); k.tone('sine', 1500, 180, t + 0.16, 0.22, 0.16 * v); f('swingLight', t + 0.1, 0.4 * v, 1.3); }, 0.45),
  fold: S((k, t, v, f) => { k.tone('triangle', 880, 110, t, 0.5, 0.18 * v, undefined, 0.03); k.tone('triangle', 886, 116, t, 0.5, 0.12 * v, undefined, 0.03); k.hiss('bandpass', 3000, 300, t, 0.45, 0.12 * v, 3); f('slash', t + 1.2, 0.45 * v, 1.2); }, 0.5),
  storm: S((k, t, v, f) => { k.tone('sine', 110, 55, t, 0.9, 0.5 * v); k.tone('sawtooth', 220, 1760, t, 0.4, 0.07 * v); for (let i = 0; i < 11; i++) f('swingBlade', t + 0.2 + i * 0.25, 0.3 * v, 1.05 + (i % 3) * 0.14); }, 0.6),
  /* 테레스: 뼈와 땅울림 */
  harpoon: S((k, t, v, f) => { f('shotBow', t, 0.6 * v, 0.6); f('toss', t, 0.4 * v, 0.7); k.tone('triangle', 200, 90, t, 0.25, 0.3 * v); k.hiss('bandpass', 1400, 2600, t + 0.12, 0.3, 0.08 * v, 4); }),
  scatter: S((k, t, v, f) => { for (let i = 0; i < 4; i++) f('dieWood', t + i * 0.03, 0.24 * v, 1.1 + i * 0.12); k.hiss('lowpass', 1500, 250, t, 0.25, 0.3 * v); k.tone('sine', 130, 50, t, 0.25, 0.35 * v); }),
  tremor: S((k, t, v, f) => { for (let i = 0; i < 3; i++) k.tone('sine', 74 - i * 8, 34, t + i * 0.22, 0.45, (0.5 - i * 0.1) * v); f('drum', t, 0.6 * v, 0.7); f('hitStone', t + 0.1, 0.3 * v, 0.6); }, 0.6),
  abyss: S((k, t, v, f) => { k.tone('sine', 55, 165, t, 1.3, 0.45 * v, undefined, 0.5); k.tone('triangle', 220, 660, t, 1.3, 0.07 * v, undefined, 0.6); f('shotSniper', t + 1.3, 0.75 * v, 0.6); f('boomSmall', t + 1.3, 0.5 * v, 0.6); k.tone('sine', 90, 28, t + 1.3, 1, 0.6 * v); }, 0.7),
  /* 자르칸: 주먹과 심장 */
  palm: S((k, t, v, f) => { f('swingHeavy', t, 0.6 * v, 0.9); k.hiss('lowpass', 2200, 260, t, 0.4, 0.4 * v); k.tone('sine', 150, 48, t, 0.3, 0.4 * v); }),
  grab: S((k, t, v, f) => { f('swingLight', t, 0.45 * v, 0.8); f('layBlunt', t + 0.12, 0.8 * v, 0.8); f('hitFleshBig', t + 0.3, 0.55 * v, 0.8); k.tone('sine', 110, 38, t + 0.3, 0.35, 0.5 * v); }),
  boil: S((k, t, v, f) => { for (const d of [0, 0.16, 0.5, 0.66]) k.tone('sine', 88, 44, t + d, 0.18, 0.5 * v); f('flame', t + 0.1, 0.3 * v, 0.8); k.tone('sawtooth', 82, 123, t, 0.8, 0.07 * v, undefined, 0.2); }),
  heart: S((k, t, v, f) => { for (const [d, g] of [[0, 0.4], [0.13, 0.3], [0.42, 0.5], [0.53, 0.35], [0.75, 0.6]] as const) k.tone('sine', 84, 40, t + d, 0.16, g * v); f('boomBig', t + 0.9, 0.85 * v, 0.7); f('layBlunt', t + 0.9, 1 * v, 0.6); k.tone('sine', 66, 24, t + 0.9, 1.3, 0.75 * v); }, 0.65),
  /* 엑스마키나: 맑은 화음 */
  verdict: S((k, t, v, f) => { k.tone('sine', 1568, 392, t, 0.42, 0.12 * v); k.tone('triangle', 784, 784, t + 0.42, 0.7, 0.1 * v); f('hitMetalBig', t + 0.43, 0.36 * v, 1.2); k.tone('sine', 100, 40, t + 0.43, 0.4, 0.4 * v); }, 0.55),
  sanctum: S((k, t, v) => { k.arp('sine', [523, 659, 784, 1047], t, 0.09, 1.1, 0.13 * v); k.tone('triangle', 262, 262, t, 1.4, 0.1 * v, undefined, 0.15); }, 0.75),
  descent: S((k, t, v, f) => { f('swingHeavy', t, 0.5 * v, 0.7); k.tone('triangle', 392, 784, t, 0.6, 0.1 * v, undefined, 0.1); k.tone('sine', 1200, 200, t + 0.6, 0.45, 0.08 * v); f('boomSmall', t + 1.05, 0.4 * v, 0.8); }, 0.55),
  genesis: S((k, t, v, f) => { for (const [n, d] of [[262, 0], [330, 0.05], [392, 0.1], [523, 0.15], [784, 0.2]] as const) { k.tone('triangle', n, n, t + d, 2.2, 0.075 * v, undefined, 0.3); k.tone('sine', n * 1.003, n, t + d, 2.2, 0.05 * v, undefined, 0.3); } k.tone('sine', 65, 65, t, 2, 0.4 * v, undefined, 0.3); f('swingHeavy', t, 0.4 * v, 0.6); }, 0.85),
  /* 브란: 쇳덩이와 용광로 */
  stomp: S((k, t, v, f) => { f('suitShift', t, 0.4 * v, 0.6); f('hitMetalBig', t + 0.28, 0.5 * v, 0.6); f('boomSmall', t + 0.28, 0.45 * v, 0.7); k.tone('sine', 84, 30, t + 0.28, 0.6, 0.6 * v); }, 0.45),
  furnace: S((k, t, v, f) => { f('flame', t, 0.6 * v, 0.7); f('flame', t + 0.5, 0.55 * v, 0.75); f('flame', t + 1, 0.5 * v, 0.7); k.hiss('lowpass', 700, 1500, t, 1.8, 0.28 * v); k.tone('sawtooth', 62, 58, t, 1.7, 0.07 * v, undefined, 0.15); }),
  overdrive: S((k, t, v, f) => { f('suitShift', t, 0.6 * v, 0.7); k.tone('sawtooth', 55, 165, t, 0.9, 0.12 * v, undefined, 0.1); k.tone('square', 110, 330, t + 0.1, 0.8, 0.03 * v, undefined, 0.1); k.hiss('highpass', 3000, 5200, t + 0.55, 0.5, 0.1 * v); }),
  rampage: S((k, t, v, f) => { f('suitShift', t, 0.7 * v, 0.5); k.tone('sawtooth', 70, 140, t, 0.9, 0.14 * v, undefined, 0.1); k.tone('sawtooth', 71, 143, t, 0.9, 0.1 * v, undefined, 0.1); f('boomBig', t + 0.5, 0.7 * v, 0.65); f('hitMetalBig', t + 0.5, 0.5 * v, 0.5); k.tone('sine', 60, 24, t + 0.5, 1.2, 0.7 * v); }, 0.55),
  /* 스카디: 얼음 화살과 설원 */
  icevolley: S((k, t, v, f) => { for (let i = 0; i < 5; i++) { f('shotShard', t + i * 0.05, 0.26 * v, 0.95 + i * 0.07); k.tone('sine', 2400 - i * 180, 1300, t + i * 0.05, 0.16, 0.04 * v); } f('shotBow', t, 0.45 * v, 0.8); k.hiss('highpass', 3200, 5600, t + 0.1, 0.4, 0.06 * v); }),
  chase: S((k, t, v, f) => { k.hiss('bandpass', 900, 4200, t, 0.45, 0.22 * v, 1.1); f('swingLight', t, 0.4 * v, 1.15); k.tone('sine', 330, 740, t, 0.3, 0.12 * v); }),
  shards: S((k, t, v, f) => { for (let i = 0; i < 6; i++) { f('hitCrystal', t + 0.5 + i * 0.17, 0.24 * v, 0.9 + (i % 3) * 0.16); k.tone('sine', 2100 - (i % 3) * 300, 700, t + 0.3 + i * 0.17, 0.22, 0.035 * v); } k.hiss('highpass', 2600, 5200, t, 1.5, 0.08 * v); }, 0.5),
  hunt: S((k, t, v, f) => { k.tone('sawtooth', 220, 440, t, 0.5, 0.07 * v, undefined, 0.12); k.tone('sawtooth', 440, 392, t + 0.5, 0.9, 0.06 * v, undefined, 0.05); k.tone('sine', 221, 441, t, 0.6, 0.2 * v, undefined, 0.12); f('drum', t, 0.7 * v, 0.7); f('drum', t + 0.5, 0.6 * v, 0.8); f('dieCrystal', t + 0.1, 0.35 * v, 0.7); }, 0.75),
  /* 세실리아: 유리와 빛 */
  flare: S((k, t, v, f) => { k.tone('sine', 660, 1980, t, 0.18, 0.13 * v); k.tone('triangle', 1980, 990, t + 0.16, 0.4, 0.08 * v); f('shotRail', t + 0.05, 0.36 * v, 1.25); }, 0.5),
  glare: S((k, t, v, f) => { k.arp('sine', [1175, 1568, 2349], t, 0.03, 0.8, 0.1 * v); f('hitMetalBig', t + 0.28, 0.4 * v, 1.3); k.hiss('highpass', 2400, 7000, t + 0.25, 0.5, 0.09 * v); k.tone('sine', 120, 60, t + 0.28, 0.35, 0.3 * v); }, 0.6),
  polish: S((k, t, v, f) => { k.hiss('bandpass', 2600, 5200, t, 0.3, 0.09 * v, 3); k.tone('triangle', 784, 1175, t + 0.15, 0.6, 0.11 * v, undefined, 0.05); f('hitMetal', t + 0.12, 0.26 * v, 1.5); }, 0.6),
  kaleido: S((k, t, v, f) => { k.arp('triangle', [523, 784, 1047, 1319, 1568, 2093], t, 0.09, 1.3, 0.1 * v); k.tone('sine', 131, 262, t, 1.6, 0.3 * v, undefined, 0.3); f('hitCrystalBig', t + 0.1, 0.36 * v, 1.1); for (let i = 1; i < 12; i++) k.tone('sine', 1568 + (i % 4) * 392, 784, t + 0.4 + i * 0.5, 0.2, 0.05 * v); }, 0.8),
  /* 토니카: 현과 북 */
  round: S((k, t, v) => { for (const d of [0.3, 1.1]) { k.tone('triangle', 294, 294, t + d, 0.6, 0.13 * v); k.tone('triangle', 440, 440, t + d + 0.05, 0.55, 0.1 * v); k.tone('sine', 98, 60, t + d, 0.35, 0.35 * v); } }, 0.65),
  crescendo: S((k, t, v, f) => { k.arp('triangle', [294, 370, 440, 587, 740], t, 0.1, 0.8, 0.13 * v); k.tone('sawtooth', 147, 147, t, 0.9, 0.05 * v, undefined, 0.6); f('drum', t + 0.5, 0.5 * v, 0.9); }, 0.65),
  rest: S((k, t, v, f) => { k.tone('triangle', 587, 74, t, 0.38, 0.17 * v); k.hiss('lowpass', 3200, 90, t, 0.4, 0.2 * v); f('drum', t + 0.4, 0.55 * v, 0.6); }, 0.15),
  requiem: S((k, t, v, f) => { const R = [[147, 175, 220], [147, 175, 233], [131, 165, 220], [147, 175, 220], [117, 147, 196], [110, 139, 165], [147, 220, 294]]; R.forEach((c, i) => { const d = t + 0.5 + i * 0.75; for (const n of c) { k.tone('triangle', n * 2, n * 2, d, 0.85, 0.07 * v, undefined, 0.06); k.tone('sine', n, n, d, 0.85, 0.1 * v, undefined, 0.04); } f('drum', d, 0.55 * v, 0.65); }); }, 0.85),
  /* 우르샤: 젖은 살과 깊은 물 */
  bog: S((k, t, v, f) => { f('hitFleshBig', t + 0.05, 0.4 * v, 0.7); for (let i = 0; i < 6; i++) k.tone('sine', 150 + (i % 3) * 60, 340 + (i % 2) * 120, t + 0.1 + i * 0.13, 0.1, 0.13 * v); k.hiss('lowpass', 700, 260, t, 1, 0.22 * v); }, 0.5),
  drag: S((k, t, v, f) => { f('hitStone', t, 0.4 * v, 0.6); k.tone('sine', 62, 120, t, 0.45, 0.45 * v); f('swingHeavy', t + 0.2, 0.5 * v, 0.65); f('hitFleshBig', t + 0.45, 0.5 * v, 0.75); k.hiss('bandpass', 300, 1300, t + 0.1, 0.4, 0.2 * v, 1.4); }, 0.45),
  coil: S((k, t, v, f) => { f('swingHeavy', t, 0.45 * v, 0.6); f('swingHeavy', t + 0.14, 0.4 * v, 0.7); f('hitFleshBig', t + 0.34, 0.5 * v, 0.65); k.tone('sine', 90, 45, t + 0.3, 0.5, 0.45 * v); k.tone('sine', 220, 520, t + 0.4, 0.5, 0.08 * v); }, 0.45),
  grasp: S((k, t, v, f) => { k.tone('sine', 41, 33, t, 2.6, 0.6 * v, undefined, 0.2); k.tone('sawtooth', 55, 49, t, 1.8, 0.09 * v, undefined, 0.3); f('boomBig', t + 0.25, 0.65 * v, 0.55); f('dieBeast', t + 0.4, 0.6 * v, 0.45); for (let i = 0; i < 5; i++) f('hitStone', t + 0.3 + i * 0.09, 0.3 * v, 0.55 + i * 0.05); }, 0.7),
  /* 발키리: 궤도와 추진기 */
  grenade: S((k, t, v, f) => { for (let i = 0; i < 3; i++) { f('toss', t + i * 0.07, 0.35 * v, 1.1); f('boomSmall', t + 0.45 + i * 0.16, 0.36 * v, 1.15); k.tone('sine', 900, 160, t + 0.45 + i * 0.16, 0.22, 0.1 * v); } }),
  orbital: S((k, t, v, f) => { for (let i = 0; i < 4; i++) k.tone('square', 1175, 1175, t + i * 0.2, 0.05, 0.03 * v); k.tone('sine', 180, 720, t + 0.3, 0.6, 0.08 * v, undefined, 0.4); f('shotBeam', t + 0.88, 0.6 * v, 0.6); f('boomBig', t + 0.9, 0.6 * v, 0.85); k.hiss('bandpass', 3600, 500, t + 0.88, 0.6, 0.2 * v, 0.9); }, 0.6),
  podraid: S((k, t, v, f) => { f('thrust', t, 0.8 * v, 0.85); k.hiss('bandpass', 300, 2600, t + 0.45, 0.6, 0.26 * v, 0.9); f('boomBig', t + 1.05, 0.6 * v, 0.9); f('hitMetalBig', t + 1.06, 0.45 * v, 0.6); }, 0.5),
  company: S((k, t, v, f) => { k.tone('square', 587, 587, t, 0.12, 0.05 * v); k.tone('square', 784, 784, t + 0.14, 0.16, 0.05 * v); for (let i = 0; i < 8; i++) { k.hiss('bandpass', 400, 2400, t + 0.1 + i * 0.2, 0.42, 0.13 * v, 1); f(i % 2 ? 'boomSmall' : 'boomBig', t + 0.55 + i * 0.2, 0.42 * v, 0.85 + (i % 3) * 0.08); f('hitMetalBig', t + 0.56 + i * 0.2, 0.2 * v, 0.6); } }, 0.6),
  /* 포르낙스: 모루와 쇳물 */
  starhammer: S((k, t, v, f) => { f('swingHeavy', t, 0.4 * v, 0.7); k.hiss('lowpass', 2400, 300, t + 0.15, 0.45, 0.2 * v); f('hitMetalBig', t + 0.6, 0.6 * v, 0.6); f('boomSmall', t + 0.6, 0.5 * v, 0.8); f('flame', t + 0.65, 0.35 * v, 0.8); }),
  quench: S((k, t, v, f) => { k.hiss('highpass', 5200, 1800, t, 1.1, 0.16 * v); f('hitMetal', t, 0.3 * v, 0.6); k.tone('sine', 90, 60, t, 0.8, 0.2 * v); }, 0.5),
  share: S((k, t, v, f) => { f('flame', t, 0.4 * v, 1.2); for (const [i, n] of [392, 494, 587].entries()) k.tone('triangle', n, n, t + i * 0.09, 0.6, 0.09 * v, undefined, 0.02); f('hitMetal', t, 0.25 * v, 1.1); }, 0.5),
  supernova: S((k, t, v, f) => { for (let i = 0; i < 3; i++) f('hitMetalBig', t + i * 0.32, (0.4 + i * 0.1) * v, 0.55 + i * 0.08); f('flame', t + 0.3, 0.6 * v, 0.6); k.tone('sawtooth', 55, 165, t + 0.3, 1.8, 0.07 * v); k.tone('sine', 60, 140, t + 0.3, 1.8, 0.35 * v); }, 0.6),
  /* 그리다: 구르는 눈과 얼음 */
  avalanche: S((k, t, v, f) => { k.hiss('lowpass', 300, 1100, t, 1.3, 0.34 * v); k.tone('sine', 62, 44, t, 1.2, 0.34 * v); f('hitStone', t, 0.4 * v, 0.6); }),
  drift: S((k, t, v, f) => { k.hiss('lowpass', 1800, 420, t, 0.8, 0.26 * v); f('layBlunt', t, 0.4 * v, 0.6); }),
  flash: S((k, t, v, f) => { f('hitCrystalBig', t, 0.6 * v, 0.8); f('dieCrystal', t + 0.06, 0.35 * v, 1.2); k.hiss('highpass', 3000, 7000, t, 0.35, 0.18 * v); }),
  snowwall: S((k, t, v, f) => { k.tone('sine', 40, 34, t, 2.2, 0.6 * v); k.hiss('lowpass', 260, 1500, t, 1.8, 0.42 * v); f('boomBig', t, 0.5 * v, 0.6); f('hitCrystalBig', t + 0.4, 0.3 * v, 0.6); }, 0.6),
  /* 크쉬르: 흙과 발톱, 짐승의 숨 */
  rend: S((k, t, v, f) => { f('swingBlade', t, 0.5 * v, 0.7); f('hitStone', t + 0.08, 0.5 * v, 0.8); k.hiss('bandpass', 500, 1500, t + 0.05, 0.35, 0.22 * v, 1); }),
  burrow: S((k, t, v, f) => { f('hitStone', t, 0.4 * v, 0.55); k.hiss('lowpass', 700, 160, t, 0.7, 0.32 * v); k.tone('sine', 85, 38, t, 0.6, 0.3 * v); }),
  lure: S((k, t, v, f) => { k.tone('sine', 520, 230, t, 0.7, 0.16 * v); k.tone('triangle', 545, 240, t + 0.02, 0.7, 0.1 * v); f('dieBeast', t + 0.35, 0.35 * v, 1.4); }),
  bloodhunt: S((k, t, v, f) => { f('dieBeast', t, 0.65 * v, 0.6); k.tone('sawtooth', 98, 52, t, 1.3, 0.1 * v); for (let i = 0; i < 4; i++) f('drum', t + 0.3 + i * 0.26, 0.45 * v, 0.7); }, 0.6),
  /* 카논: 깃펜과 판결 */
  evidence: S((k, t, v, f) => { k.hiss('highpass', 4200, 6500, t, 0.12, 0.12 * v); k.hiss('highpass', 5200, 3800, t + 0.14, 0.14, 0.12 * v); k.tone('triangle', 784, 784, t + 0.42, 0.7, 0.14 * v); f('hitCrystal', t + 0.44, 0.4 * v, 0.8); }),
  objection: S((k, t, v, f) => { f('hitMetalBig', t + 0.3, 0.5 * v, 0.75); k.tone('sine', 196, 196, t + 0.3, 1, 0.24 * v); k.tone('triangle', 392, 390, t + 0.3, 0.9, 0.1 * v); }),
  sign: S((k, t, v, f) => { k.hiss('highpass', 5000, 7000, t, 0.24, 0.1 * v); for (const [i, n] of [523, 659, 784].entries()) k.tone('sine', n, n, t + 0.14 + i * 0.07, 0.8, 0.1 * v, undefined, 0.02); f('hitCrystal', t + 0.3, 0.2 * v, 1.3); }, 0.5),
  reading: S((k, t, v, f) => { for (let i = 0; i < 3; i++) { k.tone('sine', 147, 146, t + i * 0.52, 0.9, 0.3 * v); k.tone('triangle', 440, 438, t + i * 0.52, 0.7, 0.08 * v); } f('hitMetalBig', t + 1.58, 0.55 * v, 0.55); f('boomBig', t + 1.6, 0.5 * v, 0.8); }, 0.6),
  /* 오르: 태엽과 거꾸로 감기는 소리 */
  stasis: S((k, t, v, f) => { for (let i = 0; i < 6; i++) k.tone('square', 1400 - i * 60, 1300 - i * 60, t + i * i * 0.028, 0.03, 0.05 * v); k.tone('sine', 330, 110, t, 1.1, 0.24 * v); f('hitCrystal', t, 0.25 * v, 0.6); }),
  haste: S((k, t, v, f) => { for (let i = 0; i < 9; i++) k.tone('square', 1200 + i * 60, 1200 + i * 60, t + 0.55 * Math.sqrt(i / 9), 0.025, 0.05 * v); k.tone('sine', 260, 780, t, 0.6, 0.18 * v); f('suitShift', t, 0.2 * v, 1.5); }, 0.5),
  rewind: S((k, t, v, f) => { k.hiss('bandpass', 500, 4200, t, 0.55, 0.22 * v, 1.4); k.tone('triangle', 180, 900, t, 0.55, 0.16 * v, undefined, 0.3); k.tone('sine', 880, 880, t + 0.55, 0.6, 0.14 * v); f('hitCrystal', t + 0.55, 0.3 * v, 1.2); }, 0.5),
  timestop: S((k, t, v, f) => { f('hitMetalBig', t, 0.6 * v, 0.4); k.tone('sine', 440, 40, t, 1.4, 0.4 * v); k.tone('triangle', 660, 55, t, 1.2, 0.12 * v); for (let i = 0; i < 4; i++) k.tone('square', 1100, 1100, t + 0.5 + i * 0.36, 0.03, 0.05 * v); f('hitCrystalBig', t + 0.05, 0.35 * v, 0.5); }, 0.6),
  /* 로코: 석탄과 증기, 쇠바퀴 */
  coal: S((k, t, v, f) => { f('toss', t, 0.45 * v, 0.75); f('hitStone', t + 0.45, 0.4 * v, 0.8); f('flame', t + 0.47, 0.5 * v, 0.9); k.tone('sine', 110, 50, t + 0.45, 0.35, 0.35 * v); k.hiss('lowpass', 900, 1600, t + 0.5, 1.2, 0.12 * v); }),
  rail: S((k, t, v, f) => { for (let i = 0; i < 5; i++) f('hitMetal', t + i * 0.08, 0.3 * v, 0.6 + i * 0.05); f('hitMetalBig', t + 0.42, 0.34 * v, 0.7); k.hiss('highpass', 2600, 5200, t + 0.1, 0.5, 0.07 * v); }, 0.4),
  whistle: S((k, t, v) => { for (const n of [698, 932, 1109]) { k.tone('square', n, n * 1.01, t, 0.75, 0.045 * v, undefined, 0.04); k.tone('sine', n, n, t, 0.8, 0.09 * v, undefined, 0.04); } k.hiss('highpass', 2200, 4800, t, 0.8, 0.14 * v); }, 0.6),
  runaway: S((k, t, v, f) => { for (const n of [587, 784]) k.tone('square', n, n, t, 0.5, 0.05 * v, undefined, 0.05); f('thrust', t, 0.7 * v, 0.6); for (let i = 0; i < 9; i++) { f('hitMetal', t + 0.15 + i * 0.16, 0.22 * v, 0.5); k.hiss('lowpass', 1400, 500, t + 0.15 + i * 0.16, 0.12, 0.16 * v); } k.tone('sawtooth', 62, 92, t, 1.6, 0.1 * v, undefined, 0.1); }, 0.55),
  /* 녹스: 가둔 햇빛과 낮은 어둠 */
  sunflare: S((k, t, v, f) => { k.tone('sine', 220, 1320, t, 0.6, 0.1 * v, undefined, 0.3); k.hiss('bandpass', 800, 4200, t + 0.2, 0.4, 0.09 * v, 2); f('boomSmall', t + 0.6, 0.45 * v, 1.1); f('flame', t + 0.6, 0.4 * v, 1.3); k.tone('sine', 120, 44, t + 0.6, 0.45, 0.4 * v); }, 0.5),
  eclipse: S((k, t, v, f) => { k.tone('sine', 196, 65, t, 1.3, 0.4 * v, undefined, 0.1); k.tone('triangle', 392, 131, t, 1.3, 0.09 * v, undefined, 0.1); k.hiss('lowpass', 2400, 160, t, 1.1, 0.2 * v); f('drum', t + 0.05, 0.4 * v, 0.55); }, 0.7),
  lightrain: S((k, t, v, f) => { for (let i = 0; i < 8; i++) { k.tone('sine', 1760 - (i % 4) * 220, 520, t + 0.5 + i * 0.13, 0.2, 0.05 * v); f(i % 2 ? 'shotRail' : 'shotBeam', t + 0.55 + i * 0.13, 0.2 * v, 1.2 + (i % 3) * 0.1); } k.hiss('highpass', 3000, 6000, t + 0.4, 1.2, 0.06 * v); }, 0.55),
  totality: S((k, t, v, f) => { k.tone('sine', 110, 41, t, 2.4, 0.55 * v, undefined, 0.2); k.tone('sawtooth', 55, 52, t, 2, 0.08 * v, undefined, 0.3); for (const [n, d] of [[262, 0.2], [311, 0.5], [392, 0.8]] as const) k.tone('triangle', n, n, t + d, 1.6, 0.07 * v, undefined, 0.3); f('boomBig', t + 0.1, 0.5 * v, 0.5); k.hiss('lowpass', 3000, 120, t, 1.8, 0.2 * v); }, 0.85),
  /* 루엔: 흙과 잎 */
  seed: S((k, t, v, f) => { f('toss', t, 0.4 * v, 1.2); f('hitStone', t + 0.1, 0.22 * v, 1.3); k.arp('sine', [392, 523, 659], t + 0.12, 0.07, 0.4, 0.09 * v); }, 0.45),
  vinenet: S((k, t, v, f) => { for (let i = 0; i < 4; i++) f('dieWood', t + 0.3 + i * 0.05, 0.24 * v, 0.7 + i * 0.1); f('swingHeavy', t + 0.1, 0.4 * v, 0.7); k.tone('sine', 90, 150, t + 0.1, 0.35, 0.3 * v); k.hiss('bandpass', 400, 1500, t + 0.1, 0.4, 0.16 * v, 1.4); }, 0.45),
  compost: S((k, t, v) => { k.arp('sine', [330, 392, 494, 659], t, 0.08, 0.7, 0.12 * v); k.tone('triangle', 196, 196, t, 0.9, 0.08 * v, undefined, 0.1); k.hiss('lowpass', 700, 300, t, 0.5, 0.12 * v); }, 0.65),
  season: S((k, t, v, f) => { for (const [n, d] of [[196, 0], [247, 0.08], [294, 0.16], [392, 0.24], [494, 0.32], [587, 0.4]] as const) { k.tone('triangle', n, n, t + d, 2, 0.07 * v, undefined, 0.3); k.tone('sine', n * 2.005, n * 2, t + d, 1.8, 0.04 * v, undefined, 0.3); } k.hiss('bandpass', 900, 3600, t, 2.2, 0.1 * v, 0.8); f('dieWood', t + 0.2, 0.3 * v, 0.6); }, 0.85),
  /* 베스파: 젖은 포자와 벌레 떼 */
  spore: S((k, t, v, f) => { f('toss', t, 0.4 * v, 1.1); k.hiss('bandpass', 500, 1800, t + 0.44, 0.5, 0.24 * v, 1.2); k.tone('sine', 140, 60, t + 0.44, 0.3, 0.3 * v); k.hiss('lowpass', 900, 500, t + 0.6, 1.4, 0.1 * v); }, 0.45),
  feast: S((k, t, v) => { for (let i = 0; i < 5; i++) k.tone('sawtooth', 180 + i * 34, 150 + i * 30, t + i * 0.06, 0.16, 0.06 * v); k.tone('sine', 98, 147, t, 0.8, 0.26 * v, undefined, 0.1); k.hiss('bandpass', 2200, 3600, t, 0.7, 0.07 * v, 3); }, 0.55),
  brood: S((k, t, v, f) => { f('toss', t, 0.4 * v, 0.8); f('hitStone', t + 0.5, 0.3 * v, 0.7); k.hiss('bandpass', 700, 1500, t + 0.5, 0.3, 0.26 * v, 1.4); for (let i = 0; i < 6; i++) k.tone('square', 1500 + (i % 3) * 260, 1100, t + 0.6 + i * 0.07, 0.04, 0.035 * v); }, 0.45),
  takeover: S((k, t, v, f) => { k.tone('sine', 82, 55, t, 1.8, 0.5 * v, undefined, 0.15); for (const [n, d] of [[233, 0.1], [277, 0.35], [349, 0.6]] as const) k.tone('sawtooth', n, n * 0.98, t + d, 1.2, 0.05 * v, undefined, 0.25); k.hiss('bandpass', 1800, 600, t + 0.2, 1.1, 0.14 * v, 2); f('drum', t + 0.9, 0.5 * v, 0.6); for (let i = 0; i < 8; i++) k.tone('square', 1700 + (i % 4) * 190, 1200, t + 0.95 + i * 0.05, 0.035, 0.03 * v); }, 0.85),
  /* 야누: 한 음이 두 갈래로 어긋난다 */
  spear: S((k, t, v, f) => { k.tone('sine', 660, 990, t + 0.1, 0.3, 0.14 * v); k.tone('sine', 668, 1004, t + 0.13, 0.3, 0.12 * v); f('shotRail', t + 0.16, 0.3 * v, 1.2); k.hiss('bandpass', 1200, 4200, t + 0.1, 0.25, 0.12 * v, 2); }, 0.45),
  layer: S((k, t, v, f) => { k.tone('sine', 440, 880, t, 0.28, 0.14 * v); k.tone('sine', 880, 440, t, 0.28, 0.12 * v); k.hiss('bandpass', 3000, 700, t, 0.3, 0.13 * v, 2); f('hitCrystal', t + 0.12, 0.3 * v, 1.1); }, 0.45),
  refuge: S((k, t, v) => { for (const [i, n] of [784, 622, 494].entries()) k.tone('sine', n, n * 0.99, t + i * 0.1, 0.8, 0.09 * v, undefined, 0.05); k.hiss('lowpass', 2600, 300, t, 0.9, 0.12 * v); }, 0.5),
  twoworlds: S((k, t, v, f) => { for (const [n, d] of [[196, 0], [294, 0.15], [392, 0.3], [588, 0.45]] as const) { k.tone('triangle', n, n, t + d, 1.8, 0.08 * v, undefined, 0.2); k.tone('sine', n * 1.012, n * 1.012, t + d, 1.8, 0.08 * v, undefined, 0.2); } f('boomBig', t + 0.5, 0.45 * v, 0.7); f('hitCrystalBig', t + 0.5, 0.4 * v, 0.8); k.tone('sine', 98, 49, t, 1.5, 0.4 * v); }, 0.65),
  /* 아이언클레드: 포와 쇳덩이 */
  volley: S((k, t, v, f) => { f('shotHeavy', t + 0.25, 0.6 * v, 0.7); k.tone('sine', 120, 40, t + 0.25, 0.4, 0.45 * v); f('hitMetal', t + 0.05, 0.25 * v, 0.7); }, 0.5),
  siege: S((k, t, v, f) => { f('suitShift', t, 0.4 * v, 0.6); f('hitMetalBig', t + 0.3, 0.45 * v, 0.6); f('hitMetal', t + 0.44, 0.3 * v, 0.8); k.tone('sine', 90, 55, t + 0.3, 0.4, 0.35 * v); }, 0.5),
  repair: S((k, t, v, f) => { k.arp('sine', [392, 523, 659, 784], t, 0.07, 0.6, 0.11 * v); f('suitShift', t, 0.2 * v, 1.4); k.hiss('bandpass', 1800, 3200, t, 0.5, 0.07 * v, 3); }, 0.6),
  barrage: S((k, t, v, f) => { for (let i = 0; i < 3; i++) k.tone('square', 880, 880, t + i * 0.12, 0.06, 0.06 * v); for (let i = 0; i < 6; i++) f('shotHeavy', t + 0.4 + i * 0.14, 0.4 * v, 0.55 + (i % 3) * 0.08); f('boomBig', t + 0.5, 0.4 * v, 0.6); k.tone('sine', 65, 45, t + 0.4, 1.4, 0.4 * v); }, 0.65),
  /* 미로: 유리구슬과 접히는 소리 */
  trap: S((k, t, v, f) => { k.tone('sine', 1319, 988, t, 0.16, 0.1 * v); k.tone('sine', 1760, 1319, t + 0.08, 0.2, 0.07 * v); f('hitCrystal', t + 0.14, 0.2 * v, 1.6); }, 0.4),
  rewound: S((k, t, v, f) => { k.hiss('bandpass', 700, 5200, t, 0.35, 0.2 * v, 1.6); k.tone('sine', 1200, 300, t, 0.35, 0.12 * v, undefined, 0.15); f('hitCrystal', t + 0.35, 0.4 * v, 0.9); }, 0.45),
  foldway: S((k, t, v, f) => { k.tone('sine', 520, 1560, t, 0.14, 0.13 * v); k.tone('sine', 1560, 780, t + 0.14, 0.18, 0.1 * v); f('toss', t, 0.35 * v, 1.6); k.hiss('highpass', 3000, 6000, t, 0.2, 0.08 * v); }, 0.4),
  beyond: S((k, t, v, f) => { k.tone('sine', 880, 55, t, 0.6, 0.35 * v); k.hiss('bandpass', 4200, 300, t, 0.6, 0.24 * v, 1.2); f('hitCrystalBig', t + 0.45, 0.5 * v, 0.6); f('boomBig', t + 0.46, 0.45 * v, 0.5); k.tone('sine', 55, 110, t + 0.6, 2, 0.24 * v, undefined, 0.4); }, 0.65),
  /* 케흐트: 마른 껍질이 갈라지고 가루가 날린다 */
  wall: S((k, t, v, f) => { for (let i = 0; i < 3; i++) { f('hitStone', t + 0.4 + i * 0.07, 0.3 * v, 0.65 + i * 0.08); f('dieWood', t + 0.42 + i * 0.07, 0.2 * v, 0.8); } k.tone('sine', 95, 60, t + 0.4, 0.3, 0.3 * v); }, 0.45),
  shed: S((k, t, v, f) => { f('dieWood', t, 0.34 * v, 1.2); f('dieWood', t + 0.09, 0.26 * v, 0.9); k.hiss('highpass', 1800, 4200, t + 0.05, 0.35, 0.12 * v); k.tone('triangle', 196, 294, t + 0.1, 0.4, 0.1 * v, undefined, 0.1); }, 0.45),
  venom: S((k, t, v, f) => { f('dieWood', t + 0.3, 0.36 * v, 0.7); f('hitStone', t + 0.3, 0.3 * v, 0.9); k.hiss('bandpass', 2600, 900, t + 0.3, 1.1, 0.2 * v, 1.2); k.tone('sine', 130, 70, t + 0.3, 0.3, 0.24 * v); }, 0.45),
  molt: S((k, t, v, f) => { k.tone('sine', 73, 49, t, 1.6, 0.5 * v, undefined, 0.2); for (let i = 0; i < 6; i++) f('dieWood', t + 0.15 + i * 0.11, 0.2 * v, 0.6 + i * 0.07); f('boomSmall', t + 0.8, 0.5 * v, 0.7); k.hiss('bandpass', 3000, 800, t + 0.8, 1.4, 0.2 * v, 1); for (const [n, d] of [[196, 0.8], [247, 0.9], [294, 1.0]] as const) k.tone('triangle', n, n, t + d, 1.5, 0.07 * v, undefined, 0.3); }, 0.85),
  /* 실라 */
  web: S((k, t, v, f) => { f('toss', t, 0.35 * v, 1.3); k.hiss('bandpass', 2600, 900, t, 0.35, 0.16 * v, 1.6); k.tone('triangle', 520, 180, t + 0.33, 0.2, 0.14 * v); k.hiss('highpass', 4200, 2600, t + 0.33, 0.25, 0.12 * v); }, 0.4),
  threads: S((k, t, v) => { for (let i = 0; i < 4; i++) k.tone('sine', 660 + i * 220, 640 + i * 214, t + i * 0.05, 0.5, 0.07 * v); k.hiss('highpass', 5200, 3000, t + 0.12, 0.5, 0.14 * v); k.tone('sawtooth', 110, 90, t + 0.12, 0.35, 0.09 * v); }, 0.5),
  cocoon: S((k, t, v, f) => { k.hiss('bandpass', 1400, 3000, t, 0.4, 0.13 * v, 1.4); k.tone('sine', 392, 523, t, 0.45, 0.14 * v); k.tone('sine', 587, 784, t + 0.12, 0.5, 0.1 * v); f('hitCrystal', t + 0.25, 0.18 * v, 1.4); }, 0.5),
  sync: S((k, t, v, f) => { for (let i = 0; i < 6; i++) k.tone('sine', 262 * 1.26 ** i, 262 * 1.26 ** i, t + i * 0.07, 1.1 - i * 0.07, 0.1 * v); k.hiss('highpass', 3000, 6000, t + 0.4, 0.8, 0.16 * v); k.tone('sine', 98, 65, t + 0.4, 0.9, 0.3 * v); f('hitCrystal', t + 0.42, 0.35 * v, 0.8); }, 0.8),
  /* 세라프 */
  strafe: S((k, t, v, f) => { k.hiss('bandpass', 500, 2400, t, 0.4, 0.22 * v, 1.2); k.hiss('bandpass', 2400, 300, t + 0.4, 0.6, 0.2 * v, 1.2); for (let i = 0; i < 6; i++) f('hitMetal', t + 0.3 + i * 0.07, 0.28 * v, 1.5 - i * 0.05); }, 0.4),
  drones: S((k, t, v, f) => { for (let i = 0; i < 3; i++) { f('suitShift', t + i * 0.09, 0.25 * v, 1.5); k.tone('sawtooth', 190 + i * 24, 250 + i * 24, t + i * 0.09, 0.5, 0.06 * v); } k.hiss('bandpass', 1500, 2600, t, 0.5, 0.1 * v, 2); }, 0.5),
  climb: S((k, t, v, f) => { k.hiss('bandpass', 400, 3200, t, 0.4, 0.26 * v, 1); k.tone('sawtooth', 130, 390, t, 0.35, 0.08 * v); k.hiss('lowpass', 1600, 300, t + 0.62, 0.3, 0.24 * v); f('hitMetalBig', t + 0.68, 0.25 * v, 1.2); }, 0.4),
  carrier: S((k, t, v) => { k.tone('sawtooth', 58, 44, t, 3.6, 0.14 * v, undefined, 0.6); k.tone('sine', 87, 62, t, 3.4, 0.22 * v, undefined, 0.5); k.hiss('lowpass', 500, 240, t, 3.6, 0.2 * v); k.tone('triangle', 294, 440, t, 0.7, 0.12 * v); k.tone('triangle', 440, 587, t + 0.25, 0.8, 0.1 * v); }, 0.8),
  /* 오드라 */
  quake: S((k, t, v, f) => { f('hitStone', t + 0.38, 0.55 * v, 0.6); k.tone('sine', 72, 34, t, 0.8, 0.36 * v); k.hiss('lowpass', 420, 120, t + 0.1, 0.8, 0.3 * v); }, 0.5),
  tunnel: S((k, t, v, f) => { f('hitStone', t, 0.4 * v, 0.7); k.hiss('lowpass', 600, 200, t, 0.6, 0.32 * v); k.tone('sine', 64, 92, t + 0.1, 0.5, 0.24 * v); f('hitStone', t + 0.58, 0.5 * v, 0.85); }, 0.4),
  worms: S((k, t, v, f) => { for (let i = 0; i < 4; i++) { k.tone('sawtooth', 150 + i * 30, 90 + i * 20, t + i * 0.08, 0.16, 0.08 * v); f('hitStone', t + i * 0.08, 0.18 * v, 1.4); } k.hiss('bandpass', 800, 1600, t, 0.5, 0.13 * v, 1.6); }, 0.5),
  collapse: S((k, t, v, f) => { k.tone('sine', 58, 30, t, 1.6, 0.4 * v); k.hiss('lowpass', 260, 700, t, 0.7, 0.28 * v); f('hitStone', t + 0.68, 0.7 * v, 0.45); k.hiss('lowpass', 1100, 140, t + 0.68, 1.1, 0.4 * v); }, 0.8),
  /* 오연: 금이 간 장례 종. 배음이 어긋나 흐느낀다 */
  dirge: S((k, t, v, f) => { for (const [n, g, d] of [[147, 0.26, 2.2], [299, 0.13, 1.6], [352, 0.1, 1.3], [623, 0.05, 0.9]] as const) k.tone('sine', n, n * 0.985, t + 0.33, d, g * v); f('hitMetalBig', t + 0.33, 0.2 * v, 0.5); k.hiss('bandpass', 500, 900, t, 0.35, 0.1 * v, 1.4); }, 0.85),
  knell: S((k, t, v, f) => { f('dieWood', t + 0.5, 0.35 * v, 0.7); f('hitStone', t + 0.6, 0.35 * v, 0.7); k.tone('sine', 220, 214, t + 0.6, 0.7, 0.08 * v); }, 0.5),
  farewell: S((k, t, v) => { for (const [i, n] of [294, 349, 440, 587].entries()) k.tone('sine', n, n * 0.995, t + i * 0.13, 1.3, 0.09 * v, undefined, 0.12); k.hiss('lowpass', 900, 300, t, 1.2, 0.08 * v); }, 0.85),
  hundred: S((k, t, v, f) => { k.tone('sine', 73, 69, t, 3.6, 0.32 * v, undefined, 0.4); k.tone('sine', 110, 104, t + 0.2, 3, 0.14 * v, undefined, 0.5); k.hiss('bandpass', 300, 1100, t, 0.6, 0.18 * v, 1.2); f('hitMetalBig', t + 0.45, 0.35 * v, 0.4); }, 0.9),
  /* 헬리아: 유리 거울과 뜨거운 빛 */
  sunray: S((k, t, v, f) => { k.tone('sine', 700, 1900, t, 0.65, 0.08 * v, undefined, 0.3); f('hitCrystal', t + 0.05, 0.16 * v, 1.5); k.hiss('bandpass', 5200, 900, t + 0.68, 0.45, 0.26 * v, 1); k.tone('sine', 180, 60, t + 0.68, 0.35, 0.36 * v); }, 0.5),
  lens: S((k, t, v, f) => { f('hitCrystal', t, 0.25 * v, 1.2); k.tone('sine', 880, 1320, t + 0.1, 0.5, 0.09 * v); k.tone('sine', 1320, 1760, t + 0.3, 0.6, 0.06 * v); }, 0.6),
  focus: S((k, t, v) => { k.tone('sawtooth', 220, 330, t + 0.15, 1.7, 0.06 * v, undefined, 0.1); k.tone('sine', 660, 990, t, 1.8, 0.08 * v, undefined, 0.2); k.hiss('bandpass', 2600, 4200, t + 0.15, 1.65, 0.13 * v, 1.4); }, 0.4),
  sun: S((k, t, v, f) => { k.tone('sine', 98, 196, t, 3.9, 0.22 * v, undefined, 0.9); k.tone('triangle', 392, 587, t + 0.6, 2.8, 0.05 * v, undefined, 0.8); k.hiss('lowpass', 500, 2600, t + 0.4, 3.5, 0.16 * v); f('flame', t + 0.8, 0.4 * v, 0.7); }, 0.75),
  /* 셀린: 젖은 껍질과 벌레 */
  sporecloud: S((k, t, v, f) => { f('toss', t + 0.1, 0.35 * v, 0.9); f('hitFleshBig', t + 0.82, 0.24 * v, 1.2); k.hiss('bandpass', 900, 2200, t + 0.82, 1.1, 0.18 * v, 1.3); }, 0.45),
  swarmlings: S((k, t, v, f) => { f('hitStone', t + 0.3, 0.35 * v, 0.9); for (let i = 0; i < 7; i++) k.tone('square', 1250 + (i % 3) * 210, 900, t + 0.35 + i * 0.05, 0.04, 0.035 * v); k.hiss('lowpass', 900, 300, t + 0.3, 0.4, 0.2 * v); }, 0.4),
  frenzy: S((k, t, v, f) => { f('dieBeast', t, 0.3 * v, 1.3); k.tone('sawtooth', 150, 260, t, 0.3, 0.09 * v); k.hiss('bandpass', 1200, 2800, t + 0.05, 0.35, 0.13 * v, 1.5); }, 0.4),
  mutate: S((k, t, v, f) => { k.tone('sine', 62, 98, t, 1, 0.36 * v, undefined, 0.2); for (let i = 0; i < 4; i++) k.tone('sine', 82, 50, t + i * 0.24, 0.14, 0.3 * v); k.hiss('lowpass', 400, 1500, t, 1, 0.16 * v); f('dieWood', t + 0.98, 0.45 * v, 0.6); f('hitFleshBig', t + 1, 0.55 * v, 0.6); f('dieBeast', t + 1.02, 0.6 * v, 0.7); }, 0.6),
  /* 아우레아: 저울추와 유리 종. 때는 elements.ts 와 같다 */
  level: S((k, t, v, f) => { k.arp('sine', [784, 1175], t + 0.05, 0.12, 0.4, 0.09 * v); f('hitCrystal', t + 0.45, 0.5 * v, 0.7); k.tone('sine', 147, 73, t + 0.45, 0.5, 0.32 * v); k.hiss('bandpass', 3200, 900, t + 0.45, 0.35, 0.12 * v, 1); }, 0.55),
  shift: S((k, t, v) => { k.tone('sine', 392, 587, t + 0.15, 0.5, 0.13 * v, undefined, 0.1); k.tone('sine', 587, 392, t + 0.15, 0.5, 0.13 * v, undefined, 0.1); k.arp('sine', [587, 740, 880], t + 0.55, 0.08, 0.7, 0.1 * v); }, 0.65),
  settle: S((k, t, v, f) => { k.tone('triangle', 1175, 1160, t, 0.25, 0.08 * v); k.hiss('bandpass', 1500, 5200, t + 0.3, 0.45, 0.13 * v, 1.4); f('hitCrystal', t + 0.4, 0.34 * v, 1.1); k.arp('sine', [659, 988, 1319], t + 0.42, 0.06, 0.6, 0.1 * v); }, 0.6),
  lastscale: S((k, t, v, f) => { k.tone('sine', 98, 196, t, 3.9, 0.22 * v, undefined, 0.8); k.tone('sine', 294, 588, t + 0.4, 3.5, 0.07 * v, undefined, 1); k.arp('sine', [294, 440, 587, 880], t + 0.3, 0.22, 1.4, 0.09 * v); f('boomBig', t + 4, 0.55 * v, 0.9); f('hitCrystal', t + 4, 0.5 * v, 0.55); k.arp('sine', [1175, 1760], t + 4, 0.05, 1.2, 0.12 * v); }, 0.8),
  /* 보레아: 얼음과 바람 */
  icefall: S((k, t, v, f) => { k.hiss('highpass', 6000, 2200, t + 0.1, 0.4, 0.09 * v); f('hitCrystal', t + 0.5, 0.6 * v, 0.6); f('hitStone', t + 0.5, 0.4 * v, 1); k.tone('sine', 150, 52, t + 0.5, 0.35, 0.36 * v); k.arp('triangle', [2093, 1760, 2637], t + 0.55, 0.05, 0.2, 0.05 * v); }, 0.5),
  blizzard: S((k, t, v, f) => { k.hiss('bandpass', 500, 1500, t + 0.3, 2.6, 0.24 * v, 1.6); k.hiss('bandpass', 1500, 600, t + 2.4, 2.8, 0.2 * v, 1.8); k.tone('sine', 82, 73, t + 0.4, 3.2, 0.14 * v, undefined, 0.5); f('hitCrystal', t + 5.4, 0.45 * v, 0.7); }, 0.5),
  rime: S((k, t, v, f) => { f('hitCrystal', t + 0.05, 0.4 * v, 0.85); f('hitCrystal', t + 0.4, 0.45 * v, 0.6); k.hiss('highpass', 3000, 7000, t + 0.1, 0.8, 0.08 * v); k.tone('sine', 196, 294, t, 0.7, 0.14 * v, undefined, 0.1); }, 0.55),
  iceage: S((k, t, v, f) => { k.tone('sine', 65, 41, t + 0.5, 1.6, 0.5 * v); f('boomBig', t + 0.55, 0.45 * v, 0.6); f('hitCrystal', t + 0.55, 0.6 * v, 0.45); k.hiss('bandpass', 400, 1800, t + 0.5, 2.8, 0.28 * v, 1.4); k.hiss('bandpass', 1800, 500, t + 2.8, 2.9, 0.24 * v, 1.5); for (let i = 0; i < 6; i++) f('hitCrystal', t + 5.5 + i * 0.05, 0.4 * v, 0.5 + i * 0.12); }, 0.7),
  /* 이그나: 풀무와 쇠 */
  bellows: S((k, t, v, f) => { f('flame', t + 0.08, 0.7 * v, 1); f('flame', t + 0.5, 0.55 * v, 0.85); k.hiss('lowpass', 700, 2200, t + 0.05, 1, 0.26 * v); k.tone('sine', 82, 65, t, 0.9, 0.18 * v); }, 0.3),
  oil: S((k, t, v, f) => { f('toss', t + 0.36, 0.5 * v, 0.8); k.hiss('lowpass', 900, 200, t + 0.6, 0.5, 0.3 * v); k.tone('sine', 170, 70, t + 0.6, 0.22, 0.24 * v); }, 0.3),
  smelter: S((k, t, v, f) => { f('hitMetalBig', t + 0.5, 0.6 * v, 0.7); f('hitStone', t + 0.5, 0.4 * v, 0.7); k.tone('sine', 90, 40, t + 0.5, 0.5, 0.42 * v); f('flame', t + 0.8, 0.5 * v, 0.75); }, 0.45),
  firestorm: S((k, t, v, f) => { f('swingHeavy', t + 0.3, 0.5 * v, 0.7); f('swingHeavy', t + 0.75, 0.55 * v, 0.8); f('boomBig', t + 1.31, 0.7 * v, 0.75); f('flame', t + 1.35, 0.7 * v, 0.6); k.hiss('lowpass', 500, 1700, t + 1.3, 3, 0.3 * v); k.tone('sine', 55, 41, t + 1.31, 2, 0.5 * v); }, 0.6),
  /* 로건: 대포와 쇳덩이 */
  ironrain: S((k, t, v, f) => { for (const s of [0.36, 0.66, 0.96]) { f('shotHeavy', t + s, 0.5 * v, 0.7); k.tone('sine', 110, 45, t + s, 0.22, 0.34 * v); k.hiss('bandpass', 2600, 900, t + s + 0.1, 0.34, 0.06 * v, 3); f('boomSmall', t + s + 0.45, 0.5 * v, 0.8); } }, 0.4),
  guardwall: S((k, t, v, f) => { f('hitMetalBig', t + 0.42, 0.7 * v, 0.6); f('hitStone', t + 0.42, 0.45 * v, 0.7); k.tone('sine', 74, 40, t + 0.42, 0.6, 0.5 * v); k.arp('sine', [294, 440, 587], t + 0.45, 0.07, 0.9, 0.1 * v); k.tone('triangle', 147, 220, t + 0.45, 1.3, 0.08 * v, undefined, 0.2); }, 0.55),
  citadel: S((k, t, v, f) => { k.arp('sine', [988, 988], t + 0.1, 0.09, 0.06, 0.05 * v); k.hiss('bandpass', 3400, 420, t + 0.55, 0.66, 0.24 * v, 2); k.tone('sine', 880, 180, t + 0.6, 0.6, 0.08 * v); f('boomBig', t + 1.2, 0.85 * v, 0.65); f('hitStone', t + 1.22, 0.5 * v, 0.55); k.tone('sine', 66, 24, t + 1.2, 1.3, 0.7 * v); }, 0.6),
  laststand: S((k, t, v, f) => { f('swingHeavy', t + 0.36, 0.5 * v, 0.6); f('hitMetalBig', t + 0.62, 0.8 * v, 0.45); for (let i = 0; i < 6; i++) f('hitStone', t + 0.64 + i * 0.05, 0.36 * v, 0.55 + i * 0.05); k.tone('sine', 58, 30, t + 0.62, 1.5, 0.7 * v); k.hiss('lowpass', 1400, 200, t + 0.62, 0.9, 0.3 * v); k.arp('triangle', [147, 220, 294], t + 0.9, 0.12, 1.1, 0.12 * v); }, 0.65),
  /* 모르간: 공구와 화약 */
  minefield: S((k, t, v, f) => { f('toss', t + 0.4, 0.5 * v, 1); for (let i = 0; i < 6; i++) { f('hitMetal', t + 0.66 + i * 0.045, 0.2 * v, 0.9 + i * 0.06); k.tone('square', 1480, 1480, t + 0.95 + i * 0.05, 0.03, 0.018 * v); } }, 0.25),
  sentry: S((k, t, v, f) => { f('toss', t + 0.44, 0.5 * v, 0.7); f('hitMetalBig', t + 0.94, 0.5 * v, 1); k.tone('sine', 120, 60, t + 0.94, 0.25, 0.3 * v); for (let i = 0; i < 3; i++) f('hitMetal', t + 1.1 + i * 0.12, 0.24 * v, 1.2 + i * 0.12); k.arp('square', [880, 1320], t + 1.5, 0.07, 0.07, 0.03 * v); }, 0.3),
  overclock: S((k, t, v, f) => { k.tone('square', 1320, 1320, t + 0.2, 0.03, 0.03 * v); k.tone('square', 1568, 1568, t + 0.34, 0.03, 0.03 * v); k.tone('sawtooth', 110, 440, t + 0.45, 0.6, 0.09 * v); k.hiss('bandpass', 800, 4200, t + 0.5, 0.5, 0.14 * v, 1.4); f('suitShift', t + 0.55, 0.5 * v, 1.2); }, 0.35),
  fortress: S((k, t, v, f) => { f('shotLight', t + 0.5, 0.5 * v, 0.6); k.hiss('highpass', 2400, 6000, t + 0.5, 0.3, 0.1 * v); f('boomBig', t + 0.85, 0.65 * v, 0.85); for (let i = 0; i < 5; i++) f('hitMetalBig', t + 0.86 + i * 0.07, 0.42 * v, 0.6 + i * 0.08); k.tone('sine', 70, 32, t + 0.85, 1.1, 0.6 * v); k.arp('triangle', [220, 330, 440], t + 1.3, 0.1, 0.6, 0.1 * v); }, 0.55),
  /* 베일: 유리와 빈 공간 */
  foldspace: S((k, t, v, f) => { k.tone('sine', 110, 620, t + 0.05, 0.55, 0.16 * v, undefined, 0.3); k.hiss('bandpass', 400, 3600, t + 0.1, 0.5, 0.14 * v, 2.4); f('hitCrystal', t + 0.6, 0.6 * v, 0.7); k.tone('sine', 190, 48, t + 0.6, 0.5, 0.42 * v); k.arp('sine', [1760, 1397, 1047], t + 0.62, 0.05, 0.3, 0.05 * v); }, 0.6),
  cutrift: S((k, t, v, f) => { f('slash', t + 0.34, 0.6 * v, 0.7); f('hitCrystal', t + 0.38, 0.45 * v, 0.5); k.hiss('bandpass', 5200, 900, t + 0.34, 0.45, 0.2 * v, 1.6); k.tone('sawtooth', 98, 92, t + 0.4, 2.2, 0.035 * v, undefined, 0.2); k.tone('sine', 65, 62, t + 0.4, 2.3, 0.2 * v, undefined, 0.2); }, 0.6),
  phasegate: S((k, t, v, f) => { k.tone('sine', 1400, 260, t, 0.18, 0.16 * v); k.tone('sine', 260, 1100, t + 0.12, 0.26, 0.12 * v); k.hiss('bandpass', 5000, 1400, t, 0.3, 0.12 * v, 2); f('hitCrystal', t + 0.12, 0.34 * v, 1.1); }, 0.6),
  bigfold: S((k, t, v, f) => { k.tone('sine', 55, 220, t, 0.8, 0.3 * v, undefined, 0.4); k.hiss('bandpass', 300, 4200, t + 0.1, 0.7, 0.2 * v, 1.8); f('boomBig', t + 0.8, 0.65 * v, 0.5); f('hitCrystal', t + 0.8, 0.7 * v, 0.4); k.tone('sine', 48, 30, t + 0.8, 3, 0.5 * v); k.tone('triangle', 233, 220, t + 0.9, 3.6, 0.05 * v, undefined, 0.8); k.arp('sine', [1397, 1047, 698, 523], t + 0.85, 0.09, 0.7, 0.05 * v); }, 0.75),
  // 마르타: 두꺼운 쇠문과 구령
  doorbash: S((k, t, v, f) => { f('swingHeavy', t + 0.12, 0.6 * v, 0.7); f('hitMetalBig', t + 0.38, 0.8 * v, 0.62); f('boomSmall', t + 0.38, 0.4 * v, 0.8); k.tone('sine', 96, 38, t + 0.38, 0.5, 0.55 * v); k.tone('triangle', 311, 296, t + 0.39, 0.9, 0.09 * v); k.hiss('bandpass', 2600, 700, t + 0.38, 0.35, 0.12 * v, 1.8); }, 0.45),
  closeup: S((k, t, v, f) => { for (const [d, r] of [[0.3, 0.8], [0.52, 0.72]]) { f('hitMetalBig', t + d, 0.6 * v, r); k.tone('triangle', 420 * r, 400 * r, t + d, 0.7, 0.08 * v); } k.tone('sine', 150, 90, t + 0.3, 0.35, 0.3 * v); k.arp('sine', [330, 440, 554], t + 0.34, 0.07, 0.8, 0.1 * v); }, 0.5),
  bulkhead: S((k, t, v, f) => { f('hitMetalBig', t + 0.45, 0.85 * v, 0.5); f('boomBig', t + 0.45, 0.45 * v, 1); k.tone('sine', 82, 30, t + 0.45, 0.7, 0.6 * v); for (let i = 0; i < 4; i++) f('hitMetal', t + 0.58 + i * 0.09, 0.45 * v, 0.6 + 0.07 * i); k.hiss('bandpass', 900, 2600, t + 0.5, 0.4, 0.12 * v, 1.6); f('suitShift', t + 0.55, 0.4 * v, 0.6); }, 0.5),
  eleventh: S((k, t, v, f) => { f('hitMetalBig', t + 0.6, 0.9 * v, 0.42); f('boomBig', t + 0.6, 0.7 * v, 0.7); k.tone('sine', 66, 28, t + 0.6, 1.2, 0.7 * v); for (let i = 0; i < 4; i++) { k.tone('triangle', 466, 466, t + 0.95 + i * 0.7, 0.3, 0.07 * v); k.tone('triangle', 349, 349, t + 1.27 + i * 0.7, 0.3, 0.07 * v); } k.arp('sawtooth', [110, 165, 220, 277], t + 0.7, 0.1, 1.6, 0.05 * v); }, 0.6),
  // 볼코바: 떼 지은 드론의 날갯소리와 전류
  overloadwave: S((k, t, v, f) => { k.tone('sawtooth', 180, 620, t + 0.05, 0.45, 0.07 * v, undefined, 0.1); k.hiss('highpass', 3000, 7000, t + 0.1, 0.4, 0.08 * v); f('hitCrystal', t + 0.5, 0.5 * v, 1.2); k.tone('sine', 160, 46, t + 0.5, 0.45, 0.45 * v); k.hiss('bandpass', 5200, 1200, t + 0.5, 0.5, 0.2 * v, 1.4); for (let i = 0; i < 6; i++) k.tone('square', 1900 - i * 160, 700, t + 0.52 + i * 0.05, 0.05, 0.03 * v); }, 0.5),
  analyze: S((k, t, v) => { k.tone('sine', 880, 1760, t + 0.1, 0.24, 0.1 * v); for (let i = 0; i < 4; i++) k.tone('square', 1568 + i * 196, 1568 + i * 196, t + 0.32 + i * 0.07, 0.04, 0.035 * v); k.hiss('bandpass', 2400, 5200, t + 0.32, 0.45, 0.06 * v, 5); k.tone('triangle', 1175, 1175, t + 0.66, 0.5, 0.09 * v); }, 0.45),
  gather: S((k, t, v, f) => { k.tone('sawtooth', 240, 96, t + 0.5, 0.5, 0.07 * v, undefined, 0.1); k.tone('sawtooth', 246, 99, t + 0.5, 0.5, 0.07 * v, undefined, 0.1); for (let i = 0; i < 9; i++) k.tone('square', 1300 + (i * 337) % 900, 1000, t + 0.62 + i * 0.035, 0.035, 0.028 * v); f('hitMetal', t + 1, 0.4 * v, 1.3); k.arp('sine', [523, 784, 1047], t + 1, 0.05, 0.5, 0.08 * v); }, 0.5),
  swarmstorm: S((k, t, v, f) => { f('boomSmall', t + 0.6, 0.5 * v, 0.8); k.tone('sine', 110, 40, t + 0.6, 0.8, 0.5 * v); for (const [p, q] of [[130, 190], [134, 196], [202, 288]]) k.tone('sawtooth', p, q, t + 0.4, 2.6, 0.05 * v, undefined, 0.4); k.hiss('bandpass', 1800, 4600, t + 0.5, 2, 0.12 * v, 1.2); k.arp('triangle', [392, 523, 659, 1047], t + 0.62, 0.07, 1, 0.08 * v); }, 0.6),
  // 아르케: 젖은 살과 딱지
  acidrain: S((k, t, v, f) => { k.hiss('bandpass', 600, 1700, t + 0.42, 0.16, 0.3 * v, 1.6); k.tone('sine', 320, 120, t + 0.45, 0.14, 0.2 * v); for (let i = 0; i < 5; i++) { k.hiss('lowpass', 2600, 500, t + 0.8 + i * 0.4, 0.14, 0.22 * v); k.hiss('highpass', 5200, 3600, t + 0.86 + i * 0.4, 0.42, 0.06 * v); } f('toss', t + 0.4, 0.4 * v, 0.8); }, 0.45),
  broodnest: S((k, t, v, f) => { f('toss', t + 0.45, 0.4 * v, 0.6); k.hiss('lowpass', 900, 260, t + 0.8, 0.5, 0.34 * v); k.tone('sine', 120, 52, t + 0.8, 0.5, 0.4 * v); for (let i = 0; i < 6; i++) k.tone('sine', 210 + (i * 83) % 160, 90, t + 0.9 + i * 0.09, 0.09, 0.1 * v); }, 0.45),
  hivemind: S((k, t, v) => { for (const [p, d] of [[98, 0], [99.5, 0], [147, 0.12], [196, 0.24]]) k.tone('sawtooth', p, p * 1.02, t + 0.3 + d, 1.3, 0.05 * v, undefined, 0.2); k.hiss('bandpass', 1400, 3200, t + 0.35, 0.7, 0.08 * v, 3); for (let i = 0; i < 5; i++) k.tone('square', 1700 - i * 90, 1200, t + 0.4 + i * 0.08, 0.035, 0.025 * v); }, 0.5),
  matriarch: S((k, t, v, f) => { k.tone('sine', 52, 30, t + 0.3, 1.4, 0.65 * v); f('boomBig', t + 0.7, 0.8 * v, 0.6); f('hitStone', t + 0.72, 0.6 * v, 0.6); k.hiss('lowpass', 1300, 220, t + 0.7, 0.9, 0.36 * v); k.tone('sawtooth', 130, 310, t + 1, 0.5, 0.16 * v, undefined, 0.1); k.tone('sawtooth', 310, 88, t + 1.45, 0.9, 0.16 * v, undefined, 0.05); k.hiss('bandpass', 900, 2300, t + 1.05, 1.1, 0.16 * v, 2.2); }, 0.65),
  // 에코: 물속에서 부르는 듯한 울음과 숨
  wail: S((k, t, v) => { for (const [p, q, d] of [[440, 330, 0], [466, 311, 0.12], [587, 392, 0.3], [349, 233, 0.55]]) k.tone('sine', p, q, t + 0.4 + d, 1.5, 0.09 * v, undefined, 0.25); k.hiss('bandpass', 700, 1500, t + 0.35, 2.4, 0.16 * v, 5); k.hiss('bandpass', 1900, 900, t + 0.6, 2, 0.08 * v, 7); k.tone('sine', 70, 44, t + 0.5, 1.3, 0.34 * v, undefined, 0.08); }, 0.5),
  soulcall: S((k, t, v) => { for (let i = 0; i < 3; i++) { k.tone('sine', 520 + i * 90, 1040 + i * 130, t + 0.36 + i * 0.05, 0.34, 0.09 * v, undefined, 0.05); k.tone('triangle', 1040 + i * 130, 480, t + 0.62 + i * 0.05, 0.5, 0.06 * v); } k.hiss('bandpass', 900, 3400, t + 0.38, 0.5, 0.24 * v, 2.4); k.tone('sine', 190, 80, t + 0.42, 0.25, 0.25 * v); }, 0.45),
  raisedead: S((k, t, v, f) => { k.tone('sine', 60, 104, t + 0.3, 1, 0.4 * v, undefined, 0.2); f('hitStone', t + 0.62, 0.45 * v, 0.5); k.hiss('lowpass', 500, 1700, t + 0.6, 0.8, 0.24 * v); for (const [p, d] of [[294, 0], [349, 0.12], [440, 0.24]]) k.tone('sine', p, p * 1.5, t + 0.66 + d, 0.9, 0.08 * v, undefined, 0.2); k.hiss('bandpass', 2600, 1100, t + 0.9, 0.7, 0.09 * v, 6); }, 0.5),
  procession: S((k, t, v, f) => { k.tone('sine', 49, 37, t + 0.2, 1.6, 0.6 * v, undefined, 0.2); for (const [p, d] of [[147, 0], [175, 0.1], [220, 0.2], [294, 0.35]]) { k.tone('sine', p * 2, p * 1.9, t + 0.4 + d, 3.2, 0.06 * v, undefined, 0.5); k.tone('triangle', p, p * 1.02, t + 0.4 + d, 3.2, 0.05 * v, undefined, 0.5); } for (let i = 0; i < 7; i++) { f('drum', t + 1 + i * 0.44, (0.75 - i * 0.05) * v, i % 2 ? 0.62 : 0.5); f('hitMetal', t + 1.02 + i * 0.44, 0.16 * v, 0.5); } k.hiss('bandpass', 600, 1900, t + 0.9, 3, 0.2 * v, 3); }, 0.7),
  // 에반: 마른 포자와 갈라지는 결정, 짧게 끊는 소총
  sporenade: S((k, t, v, f) => { f('toss', t + 0.38, 0.5 * v, 1.1); f('boomSmall', t + 0.87, 0.6 * v, 0.95); k.hiss('lowpass', 2100, 420, t + 0.87, 0.7, 0.34 * v); k.hiss('bandpass', 3400, 1600, t + 0.95, 2.2, 0.07 * v, 1.4); for (let i = 0; i < 7; i++) k.tone('square', 2100 + (i * 431) % 1300, 1500, t + 0.92 + i * 0.05, 0.03, 0.025 * v); }, 0.45),
  coverfire: S((k, t, v, f) => { for (let i = 0; i < 6; i++) { const s = t + 0.15 + i * 0.2; k.hiss('bandpass', 2300, 700, s, 0.09, 0.4 * v, 0.8); k.tone('sine', 210, 62, s, 0.09, 0.34 * v); k.tone('square', 1300, 420, s, 0.03, 0.04 * v); f('hitMetal', s + 0.08, 0.13 * v, 1.9); } }, 0.5),
  crystalchain: S((k, t, v, f) => { k.hiss('bandpass', 1200, 5200, t + 0.1, 0.4, 0.12 * v, 4); k.arp('triangle', [1047, 1319, 1568, 2093], t + 0.18, 0.07, 0.25, 0.05 * v); f('hitCrystalBig', t + 0.5, 0.95 * v, 0.9); f('dieCrystal', t + 0.52, 0.7 * v, 1.1); k.tone('sine', 150, 46, t + 0.5, 0.4, 0.45 * v); for (let i = 0; i < 7; i++) f('hitCrystal', t + 0.58 + i * 0.055, (0.4 - i * 0.04) * v, 1.2 + (i * 7 % 5) * 0.14); }, 0.55),
  sporestorm: S((k, t, v, f) => { f('boomBig', t + 0.6, 0.75 * v, 0.7); k.tone('sine', 62, 34, t + 0.55, 1.6, 0.6 * v, undefined, 0.1); k.hiss('lowpass', 340, 1300, t + 0.45, 4.6, 0.4 * v); k.hiss('bandpass', 900, 2600, t + 0.6, 5, 0.17 * v, 1.6); for (let i = 0; i < 12; i++) k.tone('square', 1700 + (i * 613) % 1700, 1200, t + 0.9 + i * 0.4, 0.035, 0.022 * v); k.tone('sawtooth', 87, 73, t + 0.6, 3.6, 0.07 * v, undefined, 0.6); }, 0.65),
  // 그리트: 쇳덩이와 굴착기
  junkfall: S((k, t, v, f) => { f('toss', t + 0.42, 0.55 * v, 0.6); k.tone('sawtooth', 120, 300, t + 0.3, 0.2, 0.09 * v); for (let i = 0; i < 5; i++) { const s = t + 0.9 + i * 0.16; f('hitMetalBig', s, (0.75 - i * 0.05) * v, 0.6 + (i * 3 % 4) * 0.09); k.tone('sine', 120, 40, s, 0.2, 0.4 * v); f('hitMetal', s + 0.13, 0.26 * v, 0.9 + i * 0.1); } k.hiss('lowpass', 1500, 360, t + 0.9, 0.9, 0.26 * v); }, 0.5),
  scrapspin: S((k, t, v, f) => { for (const s of [0.42, 0.86]) { f('swingHeavy', t + s - 0.16, 0.7 * v, 0.75); f('hitMetalBig', t + s, 0.65 * v, s > 0.5 ? 0.7 : 0.85); k.hiss('bandpass', 900, 3200, t + s - 0.12, 0.3, 0.24 * v, 1.2); } for (let i = 0; i < 7; i++) f('hitMetal', t + 0.4 + i * 0.09, 0.16 * v, 1.1 + (i * 5 % 4) * 0.2); }, 0.5),
  reassemble: S((k, t, v, f) => { k.tone('sine', 90, 260, t + 0.1, 0.42, 0.24 * v, undefined, 0.1); k.tone('sawtooth', 60, 118, t + 0.1, 0.42, 0.08 * v); for (let i = 0; i < 6; i++) f('hitMetal', t + 0.52 + i * 0.065, (0.32 + i * 0.05) * v, 0.8 + i * 0.09); f('hitMetalBig', t + 0.95, 0.7 * v, 0.75); k.tone('square', 196, 196, t + 0.96, 0.12, 0.05 * v); }, 0.5),
  scraptitan: S((k, t, v, f) => { k.tone('sawtooth', 46, 92, t + 0.45, 1.1, 0.16 * v, undefined, 0.2); k.hiss('lowpass', 300, 1100, t + 0.4, 1.2, 0.3 * v); for (let i = 0; i < 9; i++) f('hitMetal', t + 0.5 + i * 0.11, (0.3 + i * 0.04) * v, 0.6 + (i * 5 % 4) * 0.12); f('boomBig', t + 1.6, v, 0.55); f('hitMetalBig', t + 1.6, 0.95 * v, 0.45); k.tone('sine', 74, 27, t + 1.6, 1.1, 0.75 * v); k.tone('sawtooth', 110, 68, t + 1.75, 0.8, 0.14 * v, undefined, 0.08); k.hiss('bandpass', 2600, 700, t + 1.62, 0.8, 0.22 * v); }, 0.7),
  // 린네아: 녹아 흐르는 물방울과 솟구치는 빙하
  thawbreath: S((k, t, v) => { k.hiss('bandpass', 700, 1900, t + 0.05, 0.6, 0.2 * v, 0.9); k.hiss('highpass', 3200, 5200, t + 0.42, 0.7, 0.07 * v); k.arp('sine', [523, 659, 784, 1047], t + 0.42, 0.09, 0.6, 0.1 * v); for (let i = 0; i < 6; i++) k.tone('sine', 1300 + (i * 373) % 900, 700, t + 0.5 + i * 0.09, 0.07, 0.05 * v); }, 0.5),
  glacierjail: S((k, t, v, f) => { k.hiss('bandpass', 3800, 1200, t + 0.12, 0.33, 0.14 * v, 3); for (let i = 0; i < 4; i++) f('hitCrystal', t + 0.16 + i * 0.07, (0.18 + i * 0.05) * v, 1.3 - i * 0.12); f('hitCrystalBig', t + 0.45, v, 0.7); f('hitStone', t + 0.45, 0.45 * v, 0.7); k.tone('sine', 128, 42, t + 0.45, 0.45, 0.55 * v); k.hiss('lowpass', 2600, 300, t + 0.45, 0.5, 0.3 * v); f('dieCrystal', t + 1.45, 0.55 * v, 0.95); }, 0.5),
  icesanctum: S((k, t, v, f) => { k.tone('sine', 98, 147, t + 0.3, 1.2, 0.3 * v, undefined, 0.15); f('hitCrystalBig', t + 0.6, 0.65 * v, 0.6); for (let i = 0; i < 9; i++) f('hitCrystal', t + 0.6 + i * 0.05, 0.24 * v, 0.8 + i * 0.06); for (const p of [392, 587, 880]) k.tone('sine', p, p, t + 0.7, 1.8, 0.06 * v, undefined, 0.3); k.hiss('highpass', 4200, 2600, t + 0.6, 1.2, 0.07 * v); }, 0.7),
  icecitadel: S((k, t, v, f) => { k.tone('sine', 44, 88, t + 0.1, 0.8, 0.5 * v, undefined, 0.15); k.hiss('bandpass', 600, 3600, t + 0.2, 0.7, 0.2 * v, 1.4); f('boomBig', t + 0.86, 0.95 * v, 0.6); f('hitStone', t + 0.88, 0.6 * v, 0.5); k.tone('sine', 82, 26, t + 0.86, 1.2, 0.75 * v); for (let i = 0; i < 9; i++) f(i % 2 ? 'hitCrystal' : 'hitCrystalBig', t + 0.88 + i * 0.05, (0.75 - i * 0.05) * v, 0.55 + (i * 5 % 4) * 0.13); k.hiss('lowpass', 3000, 260, t + 0.86, 1.1, 0.4 * v); for (const p of [196, 294, 587, 880]) k.tone('sine', p, p, t + 1.3, 2.4, 0.07 * v, undefined, 0.4); }, 0.85),
  // 마렌: 뿜고 부서지는 물
  waterjet: S((k, t, v, f) => { f('toss', t + 0.2, 0.4 * v, 0.7); k.hiss('bandpass', 900, 1700, t + 0.24, 1.05, 0.42 * v, 0.7); k.hiss('highpass', 3000, 4600, t + 0.26, 1, 0.14 * v); k.tone('sine', 104, 74, t + 0.25, 0.95, 0.24 * v, undefined, 0.05); for (let i = 0; i < 5; i++) k.hiss('lowpass', 1500, 380, t + 0.3 + i * 0.2, 0.16, 0.2 * v); }, 0.3),
  bigwave: S((k, t, v) => { k.hiss('lowpass', 380, 2100, t + 0.04, 0.5, 0.5 * v); k.tone('sine', 66, 112, t + 0.1, 0.5, 0.42 * v, undefined, 0.08); k.hiss('bandpass', 1500, 600, t + 0.55, 0.7, 0.34 * v, 0.7); k.hiss('highpass', 4200, 2600, t + 0.6, 0.9, 0.1 * v); }, 0.45),
  sprayspring: S((k, t, v, f) => { for (const s of [0.45, 2.45, 4.45]) { k.tone('sine', 150, 48, t + s, 0.35, 0.42 * v); k.hiss('lowpass', 700, 2600, t + s, 0.34, 0.36 * v); k.hiss('highpass', 3800, 2400, t + s + 0.28, 0.7, 0.09 * v); } f('toss', t + 0.4, 0.3 * v, 0.6); for (let i = 0; i < 8; i++) k.tone('sine', 420 + (i * 197) % 420, 820, t + 0.9 + i * 0.13, 0.07, 0.04 * v); }, 0.45),
  torrent: S((k, t, v, f) => { k.tone('sine', 48, 74, t + 0.4, 4.3, 0.42 * v, undefined, 0.4); f('boomBig', t + 0.8, 0.7 * v, 0.7); k.hiss('lowpass', 500, 1300, t + 0.7, 4, 0.42 * v); k.hiss('bandpass', 900, 2300, t + 0.9, 3.8, 0.16 * v, 1.1); for (let i = 0; i < 5; i++) k.hiss('bandpass', 700, 1700, t + 1 + i * 0.7, 0.5, 0.17 * v, 1.2); f('boomBig', t + 4.8, 0.95 * v, 0.6); k.tone('sine', 96, 26, t + 4.8, 1.1, 0.72 * v); k.hiss('lowpass', 900, 4200, t + 4.8, 0.7, 0.5 * v); k.hiss('highpass', 4000, 2200, t + 5.3, 1.2, 0.12 * v); }, 0.75),
  // 마그나: 웅웅거리는 자석과 부딪는 고철
  magnetfield: S((k, t, v, f) => { k.tone('sawtooth', 55, 82, t + 0.1, 0.4, 0.12 * v); f('hitMetal', t + 0.42, 0.6 * v, 0.6); k.tone('sine', 82, 82, t + 0.42, 3.4, 0.26 * v, undefined, 0.1); k.tone('sawtooth', 110, 108, t + 0.42, 3.2, 0.035 * v, undefined, 0.2); for (let i = 0; i < 8; i++) k.hiss('bandpass', 4200, 1700, t + 0.46 + i * 0.5, 0.08, 0.15 * v, 4); }, 0.4),
  scrapdrop: S((k, t, v, f) => { f('toss', t + 0.1, 0.4 * v, 0.6); [0.5, 0.75, 1, 1.25].forEach((s, i) => { k.tone('sine', 520, 190, t + s - 0.3, 0.28, 0.05 * v); f('hitMetalBig', t + s, (0.75 - i * 0.05) * v, 0.55 + (i * 3 % 4) * 0.1); f('hitStone', t + s, 0.35 * v, 0.7); k.tone('sine', 112, 40, t + s, 0.26, 0.42 * v); f('hitMetal', t + s + 0.1, 0.22 * v, 1.1 + i * 0.1); }); }, 0.45),
  greatmagnet: S((k, t, v, f) => { k.tone('sawtooth', 50, 128, t + 0.12, 0.8, 0.15 * v, undefined, 0.1); k.tone('sine', 62, 134, t + 0.2, 0.75, 0.42 * v, undefined, 0.1); for (let i = 0; i < 6; i++) f('hitMetal', t + 0.38 + i * 0.09, (0.14 + i * 0.05) * v, 0.8 + i * 0.09); f('hitMetalBig', t + 0.95, 0.95 * v, 0.55); k.tone('sine', 96, 34, t + 0.95, 0.5, 0.6 * v); }, 0.45),
  polarity: S((k, t, v, f) => { k.hiss('lowpass', 1300, 300, t + 0.15, 0.4, 0.24 * v); f('boomBig', t + 0.5, 0.85 * v, 0.6); f('hitMetalBig', t + 0.5, 0.95 * v, 0.4); k.tone('sine', 72, 144, t + 0.6, 1.4, 0.42 * v, undefined, 0.15); k.tone('sawtooth', 55, 165, t + 0.6, 1.4, 0.1 * v, undefined, 0.3); for (let i = 0; i < 9; i++) f('hitMetal', t + 0.7 + i * 0.13, (0.16 + i * 0.035) * v, 0.6 + i * 0.08); k.tone('square', 1320, 90, t + 1.98, 0.22, 0.07 * v); f('boomBig', t + 2, v, 0.75); f('hitCrystalBig', t + 2, 0.4 * v, 0.5); k.tone('sine', 150, 25, t + 2, 1.2, 0.8 * v); k.hiss('bandpass', 5200, 600, t + 2, 0.7, 0.34 * v, 0.9); }, 0.8),
};

export const CUE_SOUND: Record<CueId, Def> = {
  trap: S((k, t, v) => { k.tone('sine', 1760, 220, t, 0.28, 0.2 * v); k.tone('triangle', 330, 660, t + 0.16, 0.2, 0.14 * v); k.hiss('bandpass', 3600, 700, t, 0.25, 0.16 * v, 2); }, 0.3),
  bell: S((k, t, v) => { for (const [n, g, d] of [[165, 0.2, 1.4], [335, 0.1, 1], [394, 0.08, 0.8]] as const) k.tone('sine', n, n * 0.985, t, d, g * v); }, 0.85, 0.3),
  gold: S((k, t, v) => { k.tone('sine', 1319, 1319, t, 0.07, 0.1 * v); k.tone('sine', 1976, 1976, t + 0.05, 0.16, 0.09 * v); }, 0.1, 0.06),
  kill: S((k, t, v, f) => { f('duel', t, 0.35 * v, 1.2); k.arp('triangle', [392, 587, 784, 1175], t, 0.07, 0.35, 0.15 * v); k.tone('sine', 98, 49, t, 0.5, 0.45 * v); }, 0.45, 0.3),
  first: S((k, t, v, f) => { f('duel', t, 0.4 * v, 1); k.arp('triangle', [392, 523, 659, 784, 1047], t, 0.08, 0.5, 0.15 * v); k.tone('sine', 131, 131, t + 0.4, 0.9, 0.3 * v); }, 0.6, 1),
  allyKill: S((k, t, v) => k.arp('triangle', [523, 784], t, 0.09, 0.28, 0.11 * v), 0.3, 0.3),
  allyDown: S((k, t, v) => k.arp('triangle', [440, 311], t, 0.12, 0.32, 0.11 * v), 0.3, 0.3),
  myDeath: S((k, t, v) => { k.tone('sine', 196, 65, t, 1.1, 0.4 * v); k.arp('triangle', [392, 311, 233, 156], t, 0.16, 0.55, 0.11 * v); k.hiss('lowpass', 900, 100, t, 0.9, 0.22 * v); }, 0.6, 1),
  respawn: S((k, t, v) => { k.tone('sine', 131, 262, t, 0.6, 0.25 * v, undefined, 0.1); k.arp('sine', [392, 523, 784], t + 0.1, 0.1, 0.5, 0.12 * v); }, 0.6, 1),
  recall: S((k, t, v) => { k.tone('sine', 196, 392, t, 1.6, 0.16 * v, undefined, 0.4); k.tone('triangle', 294, 588, t, 1.6, 0.06 * v, undefined, 0.5); }, 0.6, 0.5),
  recallDone: S((k, t, v) => { k.hiss('bandpass', 500, 4000, t, 0.35, 0.16 * v, 1.2); k.arp('sine', [587, 880, 1175], t + 0.08, 0.06, 0.45, 0.11 * v); }, 0.6, 0.5),
  signal: S((k, t, v) => { k.tone('triangle', 660, 660, t, 0.1, 0.16 * v); k.tone('triangle', 990, 990, t + 0.1, 0.18, 0.16 * v); }, 0.5),
  aimed: S((k, t, v) => { k.tone('square', 740, 740, t, 0.09, 0.05 * v); k.tone('square', 740, 740, t + 0.14, 0.09, 0.05 * v); k.tone('sine', 370, 370, t, 0.26, 0.14 * v); }, 0.1, 3),
  towerShot: S((k, t, v, f) => { k.tone('sine', 420, 120, t, 0.2, 0.2 * v); k.hiss('bandpass', 1800, 500, t, 0.22, 0.14 * v, 1.2); f('toss', t, 0.25 * v, 0.9); }, 0.3, 0.15),
  coreShot: S((k, t, v, f) => { k.tone('sine', 190, 52, t, 0.45, 0.42 * v); k.hiss('lowpass', 2600, 300, t, 0.5, 0.24 * v); f('flame', t, 0.45 * v, 0.7); f('boomSmall', t, 0.3 * v, 0.75); }, 0.5, 0.2),
  /* 본진이 무너진다: 큰 폭발 → 잇따르는 폭발(finale.ts BLASTS 와 같은 때) → 마지막 땅울림과 쏟아지는 돌 */
  coreFall: S((k, t, v, f) => { f('boomBig', t, 0.95 * v, 0.7); f('hitStone', t + 0.02, 0.5 * v, 0.5); k.tone('sine', 92, 24, t, 1.6, 0.8 * v); k.hiss('lowpass', 2600, 120, t, 1.3, 0.4 * v); for (const [d, r] of [[0.3, 1.05], [0.55, 0.85], [0.85, 1.15], [1.15, 0.9]] as const) { f('boomSmall', t + d, 0.5 * v, r); k.tone('sine', 120, 40, t + d, 0.3, 0.3 * v); } f('boomBig', t + 1.5, 0.85 * v, 0.55); k.tone('sine', 60, 20, t + 1.5, 2.2, 0.8 * v); k.hiss('bandpass', 700, 160, t + 1.55, 1.8, 0.26 * v, 0.8); for (let i = 0; i < 5; i++) f('dieStone', t + 1.7 + i * 0.17, 0.26 * v, 0.6 + (i % 3) * 0.12); }, 0.75, 5),
  lowHp: S((k, t, v) => { k.tone('sine', 82, 42, t, 0.16, 0.5 * v); k.tone('sine', 76, 40, t + 0.17, 0.18, 0.36 * v); k.tone('triangle', 164, 90, t, 0.1, 0.1 * v); }, 0.1, 0.9),
  giant: S((k, t, v, f) => { f('dieBeast', t, 0.7 * v, 0.5); k.tone('sawtooth', 78, 52, t, 1.1, 0.12 * v, undefined, 0.15); f('drum', t, 0.6 * v, 0.7); }, 0.7, 2),
  giantWin: S((k, t, v, f) => { f('drum', t, 0.6 * v, 0.8); k.arp('triangle', [330, 440, 554, 659], t, 0.1, 0.5, 0.14 * v); }, 0.5, 1),
  giantLose: S((k, t, v, f) => { f('drum', t, 0.6 * v, 0.7); k.arp('triangle', [440, 370, 294], t, 0.13, 0.45, 0.12 * v); }, 0.5, 1),
  /* 스킬이 맞은 소리: 영웅에게는 묵직하게, 병사에게는 가볍게 */
  artHit: S((k, t, v, f) => { f('hitFleshBig', t, 0.5 * v, 1.1); f('hitMetal', t, 0.3 * v, 1.25); k.tone('sine', 190, 62, t, 0.16, 0.42 * v); k.hiss('highpass', 2600, 5200, t, 0.09, 0.16 * v); }, 0.15, 0.09),
  artGraze: S((k, t, v, f) => { f('hitMetal', t, 0.16 * v, 1.4); k.tone('sine', 230, 110, t, 0.08, 0.13 * v); }, 0.1, 0.12),
  artHurt: S((k, t, v, f) => { f('hitFleshBig', t, 0.55 * v, 0.75); k.tone('sine', 120, 44, t, 0.22, 0.45 * v); k.hiss('lowpass', 1500, 240, t, 0.16, 0.2 * v); }, 0.12, 0.12),
  artReady: S((k, t, v) => { k.tone('sine', 1175, 1175, t, 0.06, 0.05 * v); k.tone('sine', 1760, 1760, t + 0.05, 0.14, 0.05 * v); }, 0.15, 0.1),
  siege: S((k, t, v) => { for (const d of [0, 0.22]) { k.tone('triangle', 622, 466, t + d, 0.18, 0.12 * v); k.tone('sine', 156, 117, t + d, 0.2, 0.2 * v); } }, 0.4, 14),
  levelUp: S((k, t, v) => { k.arp('triangle', [440, 554, 659, 880], t, 0.06, 0.45, 0.12 * v); k.tone('sine', 220, 440, t, 0.5, 0.16 * v, undefined, 0.1); }, 0.5, 0.5),
  /* 궁극기 컷신: 띠가 휙 들어오는 소리와 낮은 울림. 궁극기 소리와 겹치므로 작게 */
  cutIn: S((k, t, v) => { k.hiss('bandpass', 500, 4200, t, 0.2, 0.1 * v, 1.2); k.hiss('highpass', 5200, 2600, t + 0.12, 0.16, 0.04 * v); k.tone('sine', 74, 46, t + 0.08, 0.7, 0.26 * v); k.tone('triangle', 148, 147, t + 0.1, 0.45, 0.04 * v); }, 0.35, 0.3),
  cutMate: S((k, t, v) => { k.hiss('bandpass', 700, 3200, t, 0.16, 0.05 * v, 1.4); k.tone('sine', 196, 294, t + 0.04, 0.22, 0.05 * v); }, 0.2, 0.3),
  cutFoe: S((k, t, v) => { k.hiss('bandpass', 900, 2600, t, 0.16, 0.06 * v, 1.4); k.tone('sine', 233, 220, t + 0.04, 0.3, 0.07 * v); k.tone('sine', 82, 62, t + 0.04, 0.4, 0.14 * v); }, 0.2, 0.3),
  uppercut: S((k, t, v, f) => { f('layBlunt', t, 0.7 * v, 0.8); k.tone('sine', 120, 260, t, 0.16, 0.25 * v); }, 0.2, 0.2),
};

const last = new Map<string, number>();
/** 모인 소리를 낸다. 멀리서 난 것은 작고 먹먹하게, 화면 밖 멀리는 내지 않는다 */
export function playCues(list: Cue[], at: Listener, now: number): void {
  // 내 소리부터 자리를 차지한다
  list.sort((p, q) => +!!q.mine - +!!p.mine);
  for (const c of list) {
    const skill = c.id.startsWith('s:'), d = skill ? SKILL_SOUND[c.id.slice(2)] : CUE_SOUND[c.id as CueId], key = c.id + (c.mine ? '!' : '');
    if (!d) continue;
    const before = last.get(key);
    if (before !== undefined && now >= before && now - before < d.gap) continue;
    let vol = c.mine || !skill ? 1 : 0.62, pan = 0, far = 0;
    if (c.pos && !c.mine) {
      const dx = c.pos.x - at.x, l = Math.hypot(dx, c.pos.y - at.y), R = at.halfWidth;
      if (l > R) vol *= Math.max(0, 1 - (l - R) / (R * 1.2));
      if (vol < 0.05) continue;
      pan = Math.max(-1, Math.min(1, dx / R)) * 0.7; far = Math.min(1, l / (R * 2));
    }
    last.set(key, now);
    const wait = c.wait;
    sfx.custom(wait ? (k, t, v, f) => d.play(k, t + wait, v, f) : d.play, vol, pan, far, d.send, !!c.mine || !skill);
  }
}
