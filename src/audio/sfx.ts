/**
 * 소리 — 총성·폭발 같은 전투음은 녹음된 공개 효과음(모두 CC0)을 쓰고,
 * 4.44 에 얇은 레이저음을 무게 있는 녹음으로 바꿨다. 출처(모두 CC0 1.0):
 *   Freesound — tradeachest「Scifi_Gun_Blast」, dimapain「sci-fi weapon shot」, Julien_Matthey「JM_NOIZ_Laser 01」,
 *   Isaac200000「Cannon2」, GammaGool「Boom and Rattle」, AudioPapkin「Sound Design Elements Impact」017·040·043·088,
 *   its-slava「STRONG_LASER_SHOOT」, lezaarth「lasergun」, mrspivey「Laser Gun 01」, User391915396「Electromagnetic pulse」,
 *   Jarusca·gracenew「Rocket Launch」, jorgerosa「missile-launch」, qubodup「Fragmentation Grenade M67」,
 *   cabled_mess「Boom_C_04」, Jean_Filho「Sci-Fi Grenade explosion」, V-ktor「explosion01」
 *   Black Lodge Games「50 Free SciFi SFX」beam 01·03, Kenney「Sci-fi Sounds」explosionCrunch,
 *   HuggingFace sfx 모음(CC0) boom-hit · impact-deep · impact-heavy · cinematic-metal
 *   4.47 대검: HuggingFace sfx 모음 whoosh-fast · cinematic-metal-big, qubodup「Metal Interactions」metal_swing1 · 「PSII Metal Play」clang1
 * 알림음(스킬·경보·공세·준비)은 Web Audio 로 그 자리에서 합성한다. 녹음 파일이 아직 안 받아졌으면 합성음으로 대신한다.
 *
 * 쉽게 말해: 기본 파형(사인·톱니·네모)과 '쉬익' 잡음을 섞고, 소리 크기를 짧게 올렸다 내리면
 * 총소리·폭발음·알림음이 된다. 레시피는 아래 RECIPES 표에 종류별로 적혀 있다.
 *
 * - 아이패드 사파리는 사용자가 화면을 한 번 눌러야 소리를 허락한다 → unlock() 을 첫 터치에 부른다.
 * - 거리감: 화면 가운데에서 멀수록 작게, 화면 왼쪽 소리는 왼쪽 스피커로.
 * - 같은 소리가 한꺼번에 몰리면(총격전) 짧은 시간에 몇 번까지만 낸다.
 * - 전투 배경음(3.44): 녹음된 공개 곡(Vitalezzz, CC0) 여러 곡을 판마다 번갈아 튼다. 적이 많을수록 조금 커진다(intensity).
 */
import { feelOf } from '../data/combatSound';
import type { DeathBody, HitFeel, HitSound, HitTone, SoundEvent, SoundKind } from '../engine/types';
import { crowdGain, DUCK, GLOBAL, hasRoom, rankOf, type Rank } from './priority';

export type UiSound = 'tap' | 'select' | 'open' | 'back' | 'confirm' | 'buy';

export interface SoundPrefs { master: number; sfx: number; music: number; muted: boolean }
const PREF_KEY = 'astra-frontier.sound';
const DEFAULT_PREFS: SoundPrefs = { master: 0.8, sfx: 0.8, music: 0.45, muted: false };

export interface Listener { x: number; y: number; halfWidth: number; /** 화면 안에서도 가운데에서 멀수록 이만큼까지 작게 (0~1, 없으면 그대로). 아레나만 쓴다 */ dim?: number }

/** 아레나처럼 바깥에서 지은 소리. f: 녹음 파일 하나를 (이름, 때, 크기, 높이)로 겹친다 */
export type Custom = (kit: AudioCtxKit, at: number, vol: number, f: (name: string, at: number, gain: number, rate: number) => void) => void;
/** 울리고 있는 소리의 손잡이. end 는 다 끝나는 때, stop 은 부드럽게 줄여 끈다 */
export interface Playing { end: number; now: () => number; stop: () => void }
type Recipe = (a: AudioCtxKit, at: number, vol: number) => void;

/** 종류별 동시 재생 제한: window 초 안에 max 번까지 */
const LIMIT: Record<SoundKind, { max: number; window: number }> = {
  shotLight: { max: 4, window: 0.08 }, shotHeavy: { max: 2, window: 0.12 }, shotRail: { max: 2, window: 0.15 },
  shotBeam: { max: 2, window: 0.15 }, shotMissile: { max: 2, window: 0.12 },
  boomSmall: { max: 3, window: 0.12 }, boomBig: { max: 2, window: 0.2 },
  deathSmall: { max: 3, window: 0.1 }, deathBig: { max: 2, window: 0.2 }, baseHit: { max: 1, window: 0.5 },
  skill: { max: 1, window: 0.2 }, warn: { max: 1, window: 1.5 }, wave: { max: 1, window: 1.5 },
  ready: { max: 1, window: 0.15 }, captureWin: { max: 1, window: 1 }, captureLose: { max: 1, window: 1 },
  upgrade: { max: 1, window: 0.5 },
  thrust: { max: 1, window: 0.3 }, slam: { max: 2, window: 0.15 }, leap: { max: 2, window: 0.15 }, suitShift: { max: 1, window: 0.4 },
  slash: { max: 3, window: 0.12 }, duel: { max: 1, window: 0.8 },
  ult: { max: 1, window: 1.5 },
  hit: { max: 4, window: 0.08 },
  swing: { max: 3, window: 0.1 }, toss: { max: 2, window: 0.12 }, flame: { max: 1, window: 0.28 }, drum: { max: 1, window: 0.15 },
  shotSniper: { max: 2, window: 0.15 }, shotCannon: { max: 2, window: 0.18 }, shotBow: { max: 3, window: 0.1 }, shotShard: { max: 3, window: 0.1 }, shotSpit: { max: 3, window: 0.12 },
  shotGlow: { max: 2, window: 0.12 }, shotWave: { max: 2, window: 0.15 }, shotJet: { max: 2, window: 0.12 }, shotHurl: { max: 2, window: 0.14 }, zap: { max: 2, window: 0.13 },
};


/* ───────────── 합성 도구 ───────────── */

export class AudioCtxKit {
  /** 긴 바람 소리가 2초짜리 잡음이 바닥나 중간에 끊기지 않게 되감아 잇는다. 바깥에서 지은 소리(custom)만 켠다 */
  loop = false;
  /** 지금까지 얹은 소리 가운데 가장 늦게 끝나는 때 */
  until = 0;
  constructor(public ctx: AudioContext, public out: AudioNode, private noise: AudioBuffer) {}

  /** 소리 크기 봉투: 0 → peak (attack 초) → 0 (decay 초) */
  env(g: GainNode, at: number, peak: number, attack: number, decay: number): void {
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  }

  /** 음높이가 f0 → f1 로 미끄러지는 단순 파형 */
  tone(type: OscillatorType, f0: number, f1: number, at: number, dur: number, peak: number, dest: AudioNode = this.out, attack = 0.005): void {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
    this.env(g, at, peak, attack, dur);
    o.connect(g).connect(dest);
    o.start(at);
    o.stop(at + attack + dur + 0.05);
    this.until = Math.max(this.until, at + attack + dur);
  }

  /** 잡음을 필터로 깎은 소리 (총성·폭발·바람). 필터 주파수가 f0 → f1 로 움직인다 */
  hiss(filter: BiquadFilterType, f0: number, f1: number, at: number, dur: number, peak: number, q = 1, dest: AudioNode = this.out): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise; src.loop = this.loop;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = this.ctx.createBiquadFilter();
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, at);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
    const g = this.ctx.createGain();
    this.env(g, at, peak, 0.004, dur);
    src.connect(f).connect(g).connect(dest);
    src.start(at, Math.random() * 1.5);
    src.stop(at + dur + 0.05);
    this.until = Math.max(this.until, at + dur);
  }

  /** 음 여러 개를 차례로 (알림음) */
  arp(type: OscillatorType, notes: number[], at: number, step: number, len: number, peak: number): void {
    notes.forEach((f, i) => this.tone(type, f, f, at + i * step, len, peak, this.out, 0.01));
  }
}

const RECIPES: Record<SoundKind, Recipe> = {
  shotLight: (a, t, v) => { a.hiss('bandpass', 3200, 1400, t, 0.05, 0.22 * v, 1.2); a.tone('square', 900, 260, t, 0.035, 0.05 * v); },
  shotHeavy: (a, t, v) => { a.hiss('lowpass', 900, 160, t, 0.18, 0.4 * v); a.tone('sine', 140, 45, t, 0.2, 0.45 * v); },
  shotRail: (a, t, v) => { a.tone('sawtooth', 2400, 180, t, 0.16, 0.12 * v); a.hiss('highpass', 2500, 5000, t, 0.12, 0.15 * v); },
  shotBeam: (a, t, v) => { a.hiss('bandpass', 3000, 1200, t, 0.22, 0.16 * v, 1.6); a.tone('sawtooth', 220, 180, t, 0.2, 0.05 * v); },
  shotMissile: (a, t, v) => { a.hiss('bandpass', 700, 2600, t, 0.28, 0.22 * v, 2); },
  boomSmall: (a, t, v) => { a.hiss('lowpass', 1400, 180, t, 0.35, 0.5 * v); a.tone('sine', 110, 38, t, 0.3, 0.5 * v); },
  boomBig: (a, t, v) => { a.hiss('lowpass', 900, 90, t, 1.0, 0.75 * v); a.tone('sine', 70, 26, t, 0.8, 0.8 * v); a.hiss('bandpass', 400, 120, t + 0.05, 0.7, 0.3 * v, 0.7); },
  deathSmall: (a, t, v) => { a.hiss('highpass', 1800, 900, t, 0.08, 0.18 * v); a.tone('square', 320, 80, t, 0.1, 0.06 * v); },
  deathBig: (a, t, v) => { a.hiss('lowpass', 1600, 200, t, 0.45, 0.55 * v); a.tone('sine', 95, 35, t, 0.35, 0.5 * v); },
  baseHit: (a, t, v) => { a.tone('sine', 85, 50, t, 0.22, 0.45 * v); a.hiss('lowpass', 600, 150, t, 0.15, 0.25 * v); },
  // 4.43: 삐삐 세 음 대신 — 공기를 빨아들이는 쉭 소리가 차오르고, 낮은 쿵 위에 살짝 어긋난 화음이 넓게 퍼진다
  skill: (a, t, v) => {
    a.hiss('bandpass', 600, 3800, t, 0.32, 0.12 * v, 1.4);
    a.tone('sine', 98, 62, t + 0.22, 0.6, 0.3 * v, a.out, 0.01);
    for (const [f, d] of [[392, 0], [588, 3], [784, -4]] as const) { a.tone('triangle', f * (1 + d / 1200), f, t + 0.22, 0.7, 0.045 * v, a.out, 0.02); a.tone('sine', f * 2.003, f * 2, t + 0.22, 0.5, 0.018 * v, a.out, 0.02); }
  },
  warn: (a, t, v) => { a.arp('square', [880, 660, 880, 660], t, 0.13, 0.11, 0.07 * v); },
  wave: (a, t, v) => { a.tone('sawtooth', 110, 104, t, 0.7, 0.1 * v, a.out, 0.05); a.tone('sawtooth', 165, 156, t, 0.7, 0.07 * v, a.out, 0.05); },
  ready: (a, t, v) => { a.arp('sine', [1180, 1580], t, 0.06, 0.07, 0.08 * v); },
  captureWin: (a, t, v) => { a.arp('triangle', [523, 659, 784, 1047], t, 0.09, 0.25, 0.14 * v); },
  captureLose: (a, t, v) => { a.arp('triangle', [622, 523, 415], t, 0.12, 0.3, 0.14 * v); },
  upgrade: (a, t, v) => { a.arp('sine', [392, 523, 659, 784], t, 0.07, 0.2, 0.13 * v); },
  thrust: (a, t, v) => { a.hiss('lowpass', 900, 300, t, 0.7, 0.25 * v); },
  slam: (a, t, v) => { a.hiss('lowpass', 1200, 160, t, 0.4, 0.5 * v); a.tone('sine', 100, 38, t, 0.3, 0.4 * v); },
  leap: (a, t, v) => { a.hiss('bandpass', 400, 1100, t, 0.3, 0.16 * v, 1); },
  slash: (a, t, v) => { a.tone('sawtooth', 900, 200, t, 0.12, 0.05 * v); },
  duel: (a, t, v) => { a.tone('sine', 520, 500, t, 1.2, 0.25 * v); a.tone('sine', 1040, 1000, t, 0.8, 0.08 * v); },
  suitShift: (a, t, v) => { a.tone('square', 220, 330, t, 0.12, 0.06 * v); a.tone('sine', 90, 50, t + 0.2, 0.15, 0.3 * v); },
  hit: (a, t, v) => { a.hiss('bandpass', 1800, 700, t, 0.05, 0.12 * v, 1); },
  swing: (a, t, v) => { a.hiss('bandpass', 500, 1400, t, 0.12, 0.1 * v, 1.5); },
  toss: (a, t, v) => { a.hiss('bandpass', 700, 1600, t, 0.14, 0.08 * v, 1.5); },
  flame: (a, t, v) => { a.hiss('lowpass', 1800, 700, t, 0.4, 0.2 * v); },
  drum: (a, t, v) => { a.tone('sine', 120, 52, t, 0.4, 0.5 * v); },
  shotSniper: (a, t, v) => { a.hiss('bandpass', 2600, 700, t, 0.16, 0.35 * v, 0.9); a.tone('sine', 190, 60, t, 0.14, 0.3 * v); },
  shotCannon: (a, t, v) => { a.hiss('lowpass', 1100, 110, t, 0.4, 0.5 * v); a.tone('sine', 95, 32, t, 0.4, 0.55 * v); },
  shotBow: (a, t, v) => { a.hiss('bandpass', 900, 2200, t, 0.12, 0.08 * v, 1.5); },
  shotShard: (a, t, v) => { a.tone('sine', 1700, 1250, t, 0.14, 0.05 * v); },
  shotSpit: (a, t, v) => { a.hiss('bandpass', 700, 260, t, 0.14, 0.16 * v, 1.2); },
  shotGlow: (a, t, v) => { a.hiss('bandpass', 500, 1500, t, 0.22, 0.14 * v, 0.9); a.tone('sine', 150, 95, t, 0.2, 0.2 * v); },
  shotWave: (a, t, v) => { a.tone('sine', 130, 98, t, 0.4, 0.25 * v, a.out, 0.02); a.hiss('bandpass', 420, 260, t, 0.3, 0.1 * v, 0.9); },
  shotJet: (a, t, v) => { a.hiss('bandpass', 1500, 800, t, 0.3, 0.18 * v, 0.7); a.tone('sine', 150, 80, t, 0.1, 0.2 * v); },
  zap: (a, t, v) => { a.hiss('highpass', 3200, 900, t, 0.09, 0.3 * v, 0.7); a.hiss('bandpass', 1800, 700, t + 0.05, 0.16, 0.16 * v, 0.7); },
  shotHurl: (a, t, v) => { a.hiss('lowpass', 900, 240, t, 0.22, 0.25 * v); a.tone('sine', 150, 60, t, 0.16, 0.35 * v); },
  // 4.48 궁극기: 낮게 깔리는 쿵 + 빨려 드는 바람 + 위로 솟는 금속 울림
  ult: (a, t, v) => {
    a.hiss('lowpass', 300, 2400, t, 0.6, 0.18 * v);
    a.tone('sine', 55, 32, t + 0.55, 1.6, 0.7 * v);
    a.tone('sawtooth', 110, 55, t + 0.55, 0.9, 0.06 * v);
    a.arp('sine', [392, 523, 784, 1047], t + 0.6, 0.06, 0.9, 0.09 * v);
  },
};

/* ───────────── 녹음 효과음 (3.44) ───────────── */

/** 종류별 녹음 파일 수와 크기. 같은 소리가 기계처럼 반복되지 않게 2~3개 중 하나를, 높이를 조금씩 바꿔 낸다 */
const SAMPLES: Partial<Record<SoundKind, { n: number; gain: number; rate?: number }>> = {
  shotLight: { n: 3, gain: 0.22 }, shotHeavy: { n: 3, gain: 0.4, rate: 0.85 }, shotRail: { n: 3, gain: 0.16 },
  shotBeam: { n: 3, gain: 0.12, rate: 0.92 }, shotMissile: { n: 3, gain: 0.35 },
  boomSmall: { n: 3, gain: 0.4 }, boomBig: { n: 2, gain: 0.75 },
  deathSmall: { n: 3, gain: 0.35 }, deathBig: { n: 2, gain: 0.5, rate: 0.8 }, baseHit: { n: 3, gain: 0.55 },
  // 4.44.1 레녹스: 추진기 분사(Kenney thrusterFire) · 모드 전환 철컥(hf 기계음 + AudioPapkin 로봇 기계음)
  thrust: { n: 2, gain: 0.5 }, suitShift: { n: 2, gain: 0.45 },
  slash: { n: 2, gain: 0.4 }, duel: { n: 2, gain: 0.55 },
  // 5.58 던지기 · 불길 · 큰북 (휘두르기는 무기별로 갈라 playSwing 이 낸다)
  // 5.77 메치기(흙과 돌) · 도약. 알림은 '삐' 음을 차례로 울리던 것을 한꺼번에 피는 화음으로 (scripts/audio/build_impacts.py)
  slam: { n: 2, gain: 0.8 }, leap: { n: 2, gain: 0.4 },
  skill: { n: 2, gain: 0.36 }, ult: { n: 1, gain: 0.62 }, warn: { n: 1, gain: 0.22 }, wave: { n: 1, gain: 0.3 }, ready: { n: 2, gain: 0.13 },
  captureWin: { n: 1, gain: 0.3 }, captureLose: { n: 1, gain: 0.3 }, upgrade: { n: 1, gain: 0.32 },
  toss: { n: 3, gain: 0.22, rate: 0.9 }, flame: { n: 3, gain: 0.3 }, drum: { n: 2, gain: 0.6 },
  // 5.60 저격 · 대포 · 활 · 결정 탄 · 생물 탄
  shotSniper: { n: 3, gain: 0.34 }, shotCannon: { n: 3, gain: 0.5 }, shotBow: { n: 2, gain: 0.2 }, shotShard: { n: 3, gain: 0.13 }, shotSpit: { n: 3, gain: 0.24 },
  // 5.152 빛 덩이 · 소리 물결 · 물줄기 · 무거운 것 던지기
  shotGlow: { n: 3, gain: 0.26 }, shotWave: { n: 3, gain: 0.26 }, shotJet: { n: 3, gain: 0.24 }, shotHurl: { n: 3, gain: 0.34 },
  // 5.190 폭풍족의 번개 (scripts/audio/build_zap.py)
  zap: { n: 3, gain: 0.26 },
};

/* ───────────── 맞는 소리 (5.57) ───────────── */

/**
 * 맞는 소리 = [맞은 몸이 울리는 녹음] + [무기가 닿는 느낌].
 * 무기 다섯 × 재질 다섯 = 스물다섯 가지를 파일로 다 두지 않고, 재질 녹음 위에 무기 층을 겹쳐 만든다.
 * 녹음 출처와 다듬은 방법은 scripts/audio/build_hits.py 의 표에 있다 (모두 CC0).
 */
const cap = (m: string) => m[0].toUpperCase() + m.slice(1);
const HIT_FILES: Record<string, number> = {
  hitMetal: 4, hitMetalBig: 3, hitFlesh: 4, hitFleshBig: 3, hitCrystal: 4, hitCrystalBig: 2, hitStone: 4, hitStoneBig: 2, hitGhost: 3, hitGhostBig: 2,
  layBlade: 3, layBlunt: 3,   // 5.77 부터 본편은 쓰지 않고 아레나 스킬만 쓴다
  feelFist: 4, feelFistBig: 3, feelEdge: 3,
  uiTap: 1, uiSelect: 1, uiOpen: 1, uiBack: 1, uiConfirm: 1, uiBuy: 1, jingleWin: 1, jingleLose: 1,
  // 5.77 때리는 느낌 · 두꺼운 장갑판 · 튕기는 탄 · 세력 색
  feelBullet: 4, feelDart: 3, feelShell: 3, feelBeam: 3, feelSlam: 3, feelVibro: 3, feelClaw: 3, hitPlate: 4, hitPlateBig: 3, ricochet: 3,
  // 5.152 던진 것이 재질대로 터지는 소리
  feelAcid: 3, feelIce: 3, feelRock: 3, feelGlow: 3, feelWave: 3, feelPuff: 3, feelWater: 3,
  toneLight: 2, toneGlass: 2, toneBio: 2, toneScrap: 2, toneFrost: 2, toneVoid: 2, toneHalo: 2,
  // 5.58 휘두르는 바람: 가벼운 것 · 칼날 · 무거운 것
  swingLight: 3, swingBlade: 3, swingHeavy: 3,
  // 5.60 쓰러지는 몸
  dieHuman: 3, dieBeast: 3, dieWood: 2, dieCrystal: 3, dieStone: 3, dieGhost: 3,
};
/** 재질별 크기. 유리·쇠처럼 높은 소리는 귀에 더 크게 들리므로 낮춘다 */
const MAT_GAIN: Record<HitSound['m'], number> = { metal: 0.3, flesh: 0.42, crystal: 0.24, stone: 0.36, ghost: 0.34 };
/** 쓰러지는 소리 크기 (5.60). 짐승 소리는 자주 들으면 거슬리므로 낮춘다 */
const DIE_GAIN: Record<DeathBody, number> = { human: 0.4, beast: 0.26, wood: 0.3, crystal: 0.22, stone: 0.34, ghost: 0.3 };
/**
 * 5.77 때리는 느낌별 소리. 5.57 은 재질 녹음(대장간 쇳소리)이 앞서고 무기가 뒤에 깔려, 총을 쏴도 망치 소리가 났다.
 * 이제 무기 소리(file)가 앞서고 재질(mat)은 뒤에서 무엇이 맞았는지만 알린다. 칼(edge)과 주먹(fist)도 새 소리로 바꿨다.
 * 새 소리는 scripts/audio/build_impacts.py 가 만든다.
 */
const FEEL: Record<HitFeel, { file: string; gain: number; mat: number; rate: number; tone: number }> = {
  bullet: { file: 'feelBullet', gain: 0.2, mat: 0.26, rate: 1, tone: 0.5 },
  dart: { file: 'feelDart', gain: 0.17, mat: 0.3, rate: 1, tone: 0.9 },
  shell: { file: 'feelShell', gain: 0.34, mat: 0.45, rate: 0.9, tone: 0.8 },
  beam: { file: 'feelBeam', gain: 0.2, mat: 0.22, rate: 0.95, tone: 0.9 },
  burn: { file: 'flame', gain: 0.1, mat: 0.12, rate: 1, tone: 0 },
  vibro: { file: 'feelVibro', gain: 0.5, mat: 0.6, rate: 1.05, tone: 1 },
  edge: { file: 'feelEdge', gain: 0.42, mat: 0.45, rate: 1, tone: 0.7 },
  claw: { file: 'feelClaw', gain: 0.4, mat: 0.6, rate: 1, tone: 1 },
  slam: { file: 'feelSlam', gain: 0.62, mat: 0.8, rate: 0.9, tone: 1 },
  fist: { file: 'feelFist', gain: 0.62, mat: 0.3, rate: 0.95, tone: 0.45 },
  // 5.152 던진 것이 터진 소리가 앞서고, 맞은 몸의 재질은 뒤에서만 알린다
  acid: { file: 'feelAcid', gain: 0.28, mat: 0.3, rate: 0.95, tone: 0.3 },
  ice: { file: 'feelIce', gain: 0.3, mat: 0.35, rate: 0.95, tone: 0.3 },
  rock: { file: 'feelRock', gain: 0.34, mat: 0.4, rate: 0.95, tone: 0.5 },
  glow: { file: 'feelGlow', gain: 0.3, mat: 0.25, rate: 0.95, tone: 0.8 },
  wave: { file: 'feelWave', gain: 0.3, mat: 0.25, rate: 0.95, tone: 0.8 },
  puff: { file: 'feelPuff', gain: 0.24, mat: 0.3, rate: 1, tone: 0.4 },
  water: { file: 'feelWater', gain: 0.3, mat: 0.3, rate: 1, tone: 0.3 },
};
/** 세력 색의 크기. 맑게 울리는 것(유리·종)은 자주 나면 거슬리므로 작게 */
const TONE_GAIN: Record<HitTone, number> = { light: 0.07, glass: 0.05, bio: 0.13, scrap: 0.08, frost: 0.06, void: 0.08, halo: 0.045 };
/** 쇠·돌에 맞은 총알이 가끔 튕겨 나가는 소리 */
const RICO = { chance: 0.12, gain: 0.05 };
/** 같은 무기·재질이 이 초 안에 또 나면 버린다. 총알은 더 드물게 (연사가 겹쳐 지직거리지 않게) */
const HIT_GAP: Record<HitSound['w'], number> = { bullet: 0.09, beam: 0.12, shell: 0.08, blade: 0.06, blunt: 0.06 };

/** 5.77 메뉴 단추 크기 */
const UI_GAIN: Record<UiSound, number> = { tap: 0.3, select: 0.3, open: 0.3, back: 0.3, confirm: 0.5, buy: 0.36 };

const SFX_DIR = `${import.meta.env.BASE_URL}audio/sfx/`;

/**
 * 4.43 공간감: 소리마다 '울림(잔향)'에 얼마나 보낼지, 녹음 아래에 깔 '몸통' 합성음.
 * 얇은 녹음(뾱뾱)만 나면 싸구려처럼 들려서, 낮은 쿵 소리와 넓은 울림을 겹쳐 무게를 준다.
 * send: 잔향으로 보내는 양(0~1). body: 녹음과 함께 내는 합성 몸통음.
 */
const SPACE: Partial<Record<SoundKind, { send: number; body?: Recipe }>> = {
  shotLight: { send: 0.12, body: (a, t, v) => { a.tone('sine', 210, 120, t, 0.06, 0.1 * v); } },
  shotHeavy: { send: 0.28, body: (a, t, v) => { a.tone('sine', 120, 42, t, 0.28, 0.42 * v); a.hiss('lowpass', 500, 90, t, 0.35, 0.16 * v); } },
  shotRail: { send: 0.3, body: (a, t, v) => { a.tone('sine', 160, 60, t, 0.18, 0.22 * v); a.hiss('bandpass', 5200, 1800, t + 0.01, 0.35, 0.05 * v, 4); } },
  shotBeam: { send: 0.25, body: (a, t, v) => { a.tone('sine', 150, 110, t, 0.22, 0.14 * v); a.hiss('bandpass', 2600, 900, t, 0.3, 0.07 * v, 2.5); } },
  shotMissile: { send: 0.3, body: (a, t, v) => { a.hiss('lowpass', 400, 160, t, 0.5, 0.18 * v); } },
  boomSmall: { send: 0.4, body: (a, t, v) => { a.tone('sine', 85, 34, t, 0.45, 0.42 * v); } },
  boomBig: { send: 0.55, body: (a, t, v) => { a.tone('sine', 62, 24, t, 1.1, 0.6 * v); a.hiss('lowpass', 300, 60, t + 0.03, 1.4, 0.3 * v); } },
  deathSmall: { send: 0.2 },
  deathBig: { send: 0.45, body: (a, t, v) => { a.tone('sine', 75, 30, t, 0.6, 0.45 * v); } },
  baseHit: { send: 0.35, body: (a, t, v) => { a.tone('sine', 70, 40, t, 0.3, 0.35 * v); } },
  skill: { send: 0.45 }, wave: { send: 0.5 }, captureWin: { send: 0.35 }, captureLose: { send: 0.35 }, upgrade: { send: 0.3 },
  thrust: { send: 0.35, body: (a, t, v) => { a.tone('sine', 70, 40, t, 0.5, 0.3 * v); } }, suitShift: { send: 0.25 },
  shotSniper: { send: 0.4, body: (a, t, v) => { a.tone('sine', 150, 50, t, 0.2, 0.25 * v); } },
  shotCannon: { send: 0.42, body: (a, t, v) => { a.tone('sine', 88, 32, t, 0.45, 0.45 * v); } },
  shotBow: { send: 0.1, body: (a, t, v) => { a.tone('triangle', 240, 170, t, 0.07, 0.16 * v); } },   // 시위가 튕기는 소리
  shotShard: { send: 0.28 }, shotSpit: { send: 0.1, body: (a, t, v) => { a.hiss('bandpass', 620, 240, t, 0.1, 0.12 * v, 1.2); } },
  shotGlow: { send: 0.3 }, shotWave: { send: 0.35 }, shotJet: { send: 0.18 }, shotHurl: { send: 0.22 }, zap: { send: 0.35 },
  toss: { send: 0.08 }, flame: { send: 0.18 }, drum: { send: 0.45, body: (a, t, v) => { a.tone('sine', 92, 44, t, 0.5, 0.4 * v); } },
  slam: { send: 0.35 }, leap: { send: 0.15 }, slash: { send: 0.15 }, duel: { send: 0.5 }, ult: { send: 0.7 },
};

/** 넓은 들판 울림: 1.8초 동안 잦아드는 잡음(좌우 따로)을 높은 소리부터 빨리 사라지게 깎는다 */
function makeImpulse(ctx: AudioContext, sec = 1.8): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * sec), buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch); let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n, k = 0.18 + 0.75 * t;           // 뒤로 갈수록 더 먹먹하게 (높은 소리가 먼저 사라짐)
      lp += (Math.random() * 2 - 1 - lp) * (1 - k);
      const pre = i < ctx.sampleRate * 0.012 ? 0 : 1;   // 12ms 뒤부터 울림 (가까운 벽이 없는 들판)
      d[i] = lp * Math.pow(1 - t, 2.6) * pre;
    }
  }
  return buf;
}


/** 넘침 막이: 0.8 까지는 그대로 지나가고, 그 위는 1 을 넘지 않게 둥글게 눕는다. 재는 폭을 3 배로 잡아 크게 넘친 것도 받는다 */
export const bend = (x: number): number => { const a = Math.abs(x), k = 0.8; return a <= k ? x : Math.sign(x) * (k + (1 - k) * Math.tanh((a - k) / (1 - k)) * 0.98); };
function ceiling(ctx: AudioContext, from: AudioNode): AudioNode {
  const pre = ctx.createGain(), sh = ctx.createWaveShaper(), n = 6001, c = new Float32Array(n), W = 3; pre.gain.value = 1 / W;
  for (let i = 0; i < n; i++) c[i] = bend((i / (n - 1) * 2 - 1) * W);
  sh.curve = c; from.connect(pre).connect(sh); return sh;
}

/** 멈춤: 싸움 소리가 잦아드는 빠르기와 돌아오는 빠르기(초), 멈춘 동안의 배경음 크기와 그 빠르기, 이보다 짧게 멈추면 울리던 소리를 그대로 잇는다(초) */
export const HUSH = { out: 0.06, back: 0.08, music: 0.3, fade: 0.2, rise: 0.6, slack: 0.4 };

/* ───────────── 본체 ───────────── */

class Sfx {
  private ctx: AudioContext | null = null;
  private kit: AudioCtxKit | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private recent = new Map<string, number[]>();
  private music: Track | null = null;
  private buffers = new Map<string, AudioBuffer[]>();
  /** 5.57 지금 울리고 있는 효과음 수 */
  private voices = 0;
  private hitAt = new Map<string, number>();
  /** 4.43 잔향 보내기 입구 */
  private verbIn: GainNode | null = null;
  /** 5.61 전장 소리만 지나는 길. 경고·궁극기가 울리는 동안 이 길만 잠깐 낮춘다 */
  private field: GainNode | null = null;
  /** 켜 두면 마지막에 넘친 소리의 끝을 둥글게 눌러 찢어지지 않게 한다. 여럿이 한꺼번에 터뜨리는 아레나만 켠다 (unlock 전에) */
  soft = false;
  /** 싸움 소리만 모이는 길. 판을 멈추면 여기만 잠근다. soft 일 때만 만들고, 없으면(본편) 싸움 소리는 전처럼 sfxGain 으로 곧장 간다 */
  private pit: GainNode | null = null;
  /** 판이 멈춘 때(소리 시계). 멈추지 않았으면 null. 지금 울리는 싸움 소리의 입구들 */
  private hushAt: number | null = null; private hushed = false; private ringing = new Set<GainNode>();
  prefs: SoundPrefs = loadPrefs();

  /** 첫 터치에 부른다. 이후에는 아무 일도 안 함 */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => { /* 다음 터치에 다시 */ }); // 아이패드는 전화나 다른 앱에 끊기면 'suspended' 가 아닌 이름을 쓴다
      // 아이패드: 손이 닿은 순간에만 재생이 허락되므로, 멈춰 있던 메뉴 음악을 여기서 다시 건다
      if (this.wantMenu) this.menu?.resume();
      if (this.wantMusic) this.music?.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    // 너무 커지지 않게 마지막에 압축기
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    if (this.soft) ceiling(ctx, comp).connect(ctx.destination); else comp.connect(ctx.destination);
    this.masterGain = ctx.createGain();
    this.masterGain.connect(comp);
    this.sfxGain = ctx.createGain();
    this.sfxGain.connect(this.masterGain);
    this.musicGain = ctx.createGain();
    this.musicGain.connect(this.masterGain);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 4.43 잔향: 효과음 일부를 넓은 들판 울림으로 보낸다
    const verb = ctx.createConvolver(); verb.buffer = makeImpulse(ctx);
    this.verbIn = ctx.createGain(); this.verbIn.gain.value = 0.55;
    const verbHp = ctx.createBiquadFilter(); verbHp.type = 'highpass'; verbHp.frequency.value = 140; // 울림에 낮은 웅웅거림이 쌓이지 않게
    if (this.soft) { this.pit = ctx.createGain(); this.pit.gain.value = this.hushed ? 0 : 1; this.pit.connect(this.sfxGain); if (this.hushed) this.hushAt = ctx.currentTime; }
    this.verbIn.connect(verbHp).connect(verb).connect(this.pit ?? this.sfxGain);
    // 효과음 전체 다듬기: 귀를 찌르는 쇳소리(7kHz 위)는 살짝 깎고, 몸통(250Hz 근처)은 살짝 살린다
    const tame = ctx.createBiquadFilter(); tame.type = 'highshelf'; tame.frequency.value = 7000; tame.gain.value = -4;
    const body = ctx.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 260; body.Q.value = 0.8; body.gain.value = 2.5;
    this.sfxGain.disconnect(); this.sfxGain.connect(tame).connect(body).connect(this.masterGain);
    this.field = ctx.createGain(); this.field.connect(this.pit ?? this.sfxGain);
    this.ctx = ctx;
    this.kit = new AudioCtxKit(ctx, this.sfxGain, noise);
    this.applyPrefs();
    // 사파리: 무음 한 번을 재생해야 확실히 풀린다
    const o = ctx.createOscillator(); const g = ctx.createGain(); g.gain.value = 0;
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.01);
    if (this.wantMusic) this.startMusic();
    if (this.wantMenu) this.startMenuMusic();
    void this.loadSamples();
  }

  /** 녹음 효과음을 받아 둔다 (232개, 모두 합쳐 약 1.5MB). 실패한 것은 합성음으로 남는다 */
  private async loadSamples(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx) return;
    const files = [...Object.entries(SAMPLES).map(([k, d]) => [k, d!.n] as const), ...Object.entries(HIT_FILES)];
    await Promise.all(files.map(async ([kind, n]) => {
      const list: AudioBuffer[] = [];
      for (let i = 0; i < n; i++) {
        try {
          const r = await fetch(`${SFX_DIR}${kind}_${i}.mp3`);
          if (!r.ok) continue;
          const raw = await r.arrayBuffer();
          // 옛 사파리는 decodeAudioData 가 Promise 를 돌려주지 않아 콜백으로 받는다
          list.push(await new Promise<AudioBuffer>((ok, no) => ctx.decodeAudioData(raw, ok, no)));
        } catch { /* 이 파일은 건너뛴다 */ }
      }
      if (list.length) this.buffers.set(kind, list);
    }));
  }

  /** 녹음 효과음으로 낼 수 있으면 내고 true */
  private playSample(kind: SoundKind, at: number, vol: number, out: AudioNode): boolean {
    const def = SAMPLES[kind];
    return !!def && this.playFile(kind, at, def.gain * vol, def.rate ?? 1, out, GLOBAL.has(kind) ? 0.01 : undefined);
  }

  private playFile(name: string, at: number, gain: number, rate: number, out: AudioNode, vary = 0.07): boolean {
    const list = this.buffers.get(name);
    if (!list?.length || !this.ctx) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    src.playbackRate.value = rate * (1 - vary + Math.random() * vary * 2);
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(out);
    src.start(at);
    if (this.kit) this.kit.until = Math.max(this.kit.until, at + src.buffer.duration / src.playbackRate.value);
    src.onended = () => g.disconnect();
    return true;
  }

  setPrefs(p: Partial<SoundPrefs>): void {
    this.prefs = { ...this.prefs, ...p };
    try { localStorage.setItem(PREF_KEY, JSON.stringify(this.prefs)); } catch { /* 무시 */ }
    this.applyPrefs();
  }

  private applyPrefs(tau = 0.1): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.prefs.muted ? 0 : this.prefs.master, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.prefs.sfx, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.prefs.music * 0.6 * (this.hushed ? HUSH.music : 1), now, tau);
  }

  /** 전투 엔진이 쌓아 둔 소리들을 재생 */
  playEvents(events: SoundEvent[], listener: Listener): void {
    if (!this.kit || !this.ctx || this.prefs.muted || this.ctx.state !== 'running') return;
    const list: Array<{ e: SoundEvent; rank: Rank; vol: number; pan: number; far: number }> = [];
    for (const e of events) {
      let vol = 1;
      let pan = 0;
      let far = 0;
      if (e.pos && !GLOBAL.has(e.kind)) {
        const dx = e.pos.x - listener.x;
        const dy = e.pos.y - listener.y;
        const dist = Math.hypot(dx, dy);
        const R = listener.halfWidth;
        // 화면 안은 거의 그대로, 화면 밖은 멀수록 작게 (화면 폭 2배 거리에서 안 들림)
        vol = dist <= R ? 1 : Math.max(0, 1 - (dist - R) / (R * 1.6));
        if (vol < 0.04) continue;
        if (listener.dim) vol *= 1 - listener.dim * Math.min(1, dist / R);
        pan = Math.max(-1, Math.min(1, dx / R)) * 0.7;
        far = Math.min(1, dist / (R * 2));
      }
      list.push({ e, rank: rankOf(e), vol, pan, far });
    }
    // 5.61 중요한 소리부터, 같은 등급이면 가까운 것부터 자리를 차지한다
    list.sort((a, b) => a.rank - b.rank || a.far - b.far);
    for (const { e, rank, vol: v0, pan, far } of list) {
      if (!hasRoom(rank, this.voices)) break; // 아래 등급은 자리가 더 적다
      const vol = v0 * crowdGain(rank, this.voices);
      if (e.kind === 'swing' && e.hit) this.playSwing(e.hit, vol, pan, far, e.lead);
      else if (e.kind === 'hit' && e.hit) this.playHit(e.hit, vol, pan, far, e.delay, e.lead);
      else this.play(e.kind, vol, pan, far, e.body, e.lead);
    }
  }

  /** 종류별 동시 재생 제한을 넘지 않았으면 자리를 잡고 true. 보스·영웅은 자기 몫을 따로 센다 */
  private take(kind: SoundKind, lead?: boolean): boolean {
    const now = this.ctx!.currentTime, lim = LIMIT[kind], key = lead ? `${kind}!` : kind;
    const times = (this.recent.get(key) ?? []).filter((t) => now - t < lim.window);
    if (times.length >= lim.max) return false;
    times.push(now); this.recent.set(key, times);
    return true;
  }

  /** 5.61 알림이 울리는 동안 전장 소리를 살짝 낮췄다가 되돌린다 */
  private duck(kind: SoundKind): void {
    const d = DUCK[kind];
    if (!d || !this.field || !this.ctx) return;
    const g = this.field.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(d.to, now, 0.04);
    g.setTargetAtTime(1, now + d.hold, 0.25);
  }

  /**
   * 소리 하나 재생 (vol 0~1, pan -1 왼쪽 ~ 1 오른쪽, far 0 가까움 ~ 1 멂).
   * 4.43: 소리마다 작은 길을 만든다 — [녹음 + 몸통 합성음] → 먼 소리일수록 높은 소리를 깎는 필터 → 좌우 → 바로 듣기 / 잔향 보내기.
   * 멀리서 난 소리는 먹먹하고 울림이 더 많아 '저 멀리서' 들린다.
   */
  play(kind: SoundKind, vol = 1, pan = 0, far = 0, body?: DeathBody, lead?: boolean): void {
    if (!this.kit || !this.ctx || this.prefs.muted) return;
    if (!this.take(kind, lead)) return;
    this.duck(kind);
    if (body) {
      // 5.60 쓰러지는 몸: 큰 것은 더 낮고 크게, 울림도 길게
      const big = kind === 'deathBig';
      this.route(pan, far, big ? 0.4 : 0.18, (kit, t, input) => {
        if (!this.playFile(`die${cap(body)}`, t, vol * DIE_GAIN[body] * (big ? 1.5 : 1), big ? 0.72 : 1, input)) RECIPES[kind](kit, t, vol);
        if (big) kit.tone('sine', 78, 32, t, 0.5, 0.3 * vol * (1 - far * 0.6));
      });
      return;
    }
    const sp = SPACE[kind];
    this.route(pan, far, sp?.send ?? 0, (kit, t, input) => {
      if (!this.playSample(kind, t, vol, input)) RECIPES[kind](kit, t, vol);
      sp?.body?.(kit, t, vol * 0.6 * (1 - far * 0.6));   // 4.44 새 녹음에 무게가 있어 몸통음을 줄였다. 몸통음은 멀면 줄인다 (낮은 소리는 멀리서 덜 느껴짐)
    }, 0, GLOBAL.has(kind));
  }

  /** 바깥에서 지은 소리를 낸다. lead: 전장 소리에 묻히지 않게 (알림·내 영웅) */
  custom(play: Custom, vol: number, pan: number, far: number, send: number, lead: boolean): Playing | null {
    if (!this.kit || !this.ctx || this.prefs.muted || this.ctx.state !== 'running' || (!lead && !hasRoom(2, this.voices))) return null;
    const kit = this.kit; kit.loop = true; kit.until = 0;
    try { return this.route(pan, far, send, (k, t, input) => play(k, t, vol, (name, at, gain, rate) => { this.playFile(name, at, gain, rate, input); }), 0, lead, true); } finally { kit.loop = false; }
  }

  /** 맞는 소리 하나 (5.77): 때리는 느낌 + 맞은 재질 + 세력 색 */
  playHit(h: HitSound, vol = 1, pan = 0, far = 0, delay = 0, lead?: boolean): void {
    if (!this.kit || !this.ctx || this.prefs.muted) return;
    const feel = h.feel ?? feelOf(undefined, h.w), F = FEEL[feel];
    const now = this.ctx.currentTime, key = `${feel}${h.m}`;
    if (!lead && now - (this.hitAt.get(key) ?? -1) < HIT_GAP[h.w]) return;
    if (!this.take('hit', lead)) return;
    this.hitAt.set(key, now);
    this.route(pan, far, h.big ? 0.3 : 0.12, (kit, t, input) => {
      const k = h.big ? 1.3 : 1, heavy = h.big && h.w !== 'bullet';
      // 센 한 방은 조금 낮게: 저격과 연사가 같은 '퍽'으로 들리지 않게
      // 센 주먹은 낮춰 트는 대신 따로 만든 묵직한 소리를 쓴다
      const fistBig = feel === 'fist' && h.big;
      const ok = this.playFile(fistBig ? 'feelFistBig' : F.file, t, vol * F.gain * k, h.big && !fistBig ? 0.86 : 1, input);
      // 쇠는 대장간처럼 챙 울리지 않고 두꺼운 장갑판이 먹먹하게 받는다
      const mat = h.m === 'metal' ? 'hitPlate' : `hit${cap(h.m)}`;
      const got = this.playFile(`${mat}${heavy ? 'Big' : ''}`, t, vol * MAT_GAIN[h.m] * F.mat * k, F.rate, input);
      if (!ok && !got) RECIPES.hit(kit, t, vol);
      if (h.tone && F.tone && far < 0.7) this.playFile(`tone${cap(h.tone)}`, t + 0.006, vol * TONE_GAIN[h.tone] * F.tone * k, h.big ? 0.88 : 1, input);
      if (feel === 'bullet' && (h.m === 'metal' || h.m === 'stone') && Math.random() < RICO.chance) this.playFile('ricochet', t + 0.012, vol * RICO.gain * k, 1, input);
    }, delay);
  }

  /** 5.58 휘두르는 바람 소리. h 는 휘두르는 쪽: 무거운 몸이면 낮고 크게, 가벼우면 짧고 얇게 */
  private playSwing(h: HitSound, vol: number, pan: number, far: number, lead?: boolean): void {
    if (!this.ctx || this.prefs.muted || !this.take('swing', lead)) return;
    const [file, gain] = h.w === 'blunt' ? (h.big ? ['swingHeavy', 0.44] as const : ['swingLight', 0.3] as const) : h.big ? ['swingBlade', 0.27] as const : ['swingLight', 0.26] as const;
    this.route(pan, far, 0.08, (kit, t, input) => { if (!this.playFile(file, t, vol * gain, 1, input)) RECIPES.swing(kit, t, vol); });
  }

  /** 소리 길 하나를 깔고 그 위에 소리를 얹는다: 거리 → 좌우 → 바로 듣기 / 잔향 */
  private route(pan: number, far: number, verb: number, put: (kit: AudioCtxKit, t: number, input: AudioNode) => void, delay = 0, global = false, whole = false): Playing {
    const ctx = this.ctx!, kit = this.kit!, out = kit.out;
    const input = ctx.createGain();
    const air = ctx.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = 16000 - 12500 * far; air.Q.value = 0.5;
    input.connect(air);
    let tail: AudioNode = air;
    if (pan !== 0 && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; tail.connect(p); tail = p; }
    tail.connect(global || !this.field ? this.pit ?? out : this.field);
    if (this.pit) this.ringing.add(input);
    let send: GainNode | null = null;
    if (verb && this.verbIn) { send = ctx.createGain(); send.gain.value = Math.min(1, verb * (1 + far * 1.2)); tail.connect(send).connect(this.verbIn); }
    kit.out = input;
    put(kit, ctx.currentTime + 0.005 + delay, input);
    kit.out = out;
    this.voices++;
    setTimeout(() => { this.voices--; }, 350);   // 귀에 또렷이 들리는 동안만 센다 (꼬리 여운은 빼고)
    // 바깥에서 지은 소리는 3초를 넘는 것도 있다. 끝날 때까지 길을 걷지 않는다
    const end = whole ? kit.until : 0;
    setTimeout(() => { this.ringing.delete(input); input.disconnect(); air.disconnect(); send?.disconnect(); if (tail !== air) tail.disconnect(); }, Math.max(3000, (end - ctx.currentTime) * 1000 + 200));
    return { end, now: () => ctx.currentTime, stop: () => { input.gain.setTargetAtTime(0, ctx.currentTime, 0.08); } };
  }

  /**
   * 4.2 메뉴 버튼 소리. 5.77 부터 실제 단추·걸쇠 녹음을 쓰고, 아직 못 받았을 때만 아래 합성음을 낸다. 효과음 크기 설정을 따른다.
   * tap 보통 버튼 · select 고르기 · open 창/화면 열기 · back 돌아가기 · confirm 출격 · buy 연구·구매
   */
  ui(kind: UiSound): void {
    const a = this.kit, ctx = this.ctx;
    if (!a || !ctx || this.prefs.muted) return;
    const now = ctx.currentTime;
    if (now - this.lastUi < 0.045) return; // 한 번 누름에 두 번 나지 않게
    this.lastUi = now;
    const t = now + 0.005;
    if (this.playFile(`ui${cap(kind)}`, t, UI_GAIN[kind], 1, a.out)) return;
    switch (kind) {
      // 4.4: 가벼운 '틱' 대신 손끝에 닿는 묵직한 몸통음(낮은 사인)을 깔고 위에 짧은 딸깍. 태블릿 스피커는 200Hz 아래가 거의 안 나므로 몸통음은 200~400Hz
      case 'tap': a.tone('sine', 360, 200, t, 0.07, 0.16); a.tone('triangle', 1100, 820, t, 0.03, 0.05); a.hiss('bandpass', 2400, 1600, t, 0.025, 0.04, 2); break;
      case 'select': a.tone('sine', 420, 280, t, 0.08, 0.15); a.tone('triangle', 660, 660, t, 0.05, 0.07); a.tone('triangle', 990, 990, t + 0.045, 0.07, 0.06); break;
      case 'open': a.tone('sine', 220, 330, t, 0.16, 0.16, a.out, 0.015); a.tone('triangle', 420, 880, t, 0.13, 0.06, a.out, 0.02); a.hiss('bandpass', 1200, 3200, t, 0.12, 0.035, 1.5); break;
      case 'back': a.tone('sine', 360, 200, t, 0.14, 0.15, a.out, 0.01); a.tone('triangle', 800, 420, t, 0.1, 0.05, a.out, 0.01); break;
      case 'confirm': a.tone('sine', 262, 175, t, 0.3, 0.18, a.out, 0.01); a.arp('triangle', [523, 659, 784, 1047], t, 0.055, 0.18, 0.08); a.hiss('lowpass', 900, 200, t, 0.25, 0.05); break;
      case 'buy': a.tone('sine', 330, 247, t, 0.12, 0.14); a.arp('sine', [784, 1047, 1568], t, 0.05, 0.14, 0.08); a.hiss('highpass', 5000, 8000, t + 0.1, 0.12, 0.02); break;
    }
  }
  private lastUi = 0;

  /** 승리·패배 음악 한 소절 */
  jingle(win: boolean): void {
    if (!this.kit) return;
    const t = this.ctx!.currentTime + 0.05;
    if (this.playFile(win ? 'jingleWin' : 'jingleLose', t, 0.5, 1, this.kit.out, 0)) return;
    if (win) {
      this.kit.arp('triangle', [523, 659, 784, 1047], t, 0.14, 0.35, 0.16);
      this.kit.tone('sine', 262, 262, t + 0.56, 1.2, 0.14, this.kit.out, 0.05);
      this.kit.tone('sine', 392, 392, t + 0.56, 1.2, 0.1, this.kit.out, 0.05);
    } else {
      this.kit.arp('sawtooth', [392, 330, 262, 196], t, 0.22, 0.4, 0.07);
      this.kit.tone('sine', 98, 92, t + 0.9, 1.4, 0.2, this.kit.out, 0.05);
    }
  }

  /** 화면이 가려진 동안(다른 앱이나 다른 창) 소리를 모두 멈추고, 돌아오면 잇는다. 아이패드가 막으면 다음에 손이 닿을 때 unlock 이 잇는다 */
  rest(on: boolean): void {
    if (!this.ctx) return;
    if (!on) { this.unlock(); return; }
    this.menu?.hold(); this.music?.hold(); void this.ctx.suspend().catch(() => { /* 이미 멈춤 */ });
  }

  /**
   * 판을 멈추면(on) 싸움 소리를 짧게 잦아들게 하고 배경음을 낮춘다. 단추 소리는 이 길을 지나지 않아 그대로 난다.
   * 판의 시계는 서 있어도 소리의 시계는 흐르므로, 조금이라도 길게 멈췄으면 울리던 소리는 되살리지 않는다 (폭발음이 그림보다 먼저 나지 않게).
   * quick: 화면이 가려질 때. 소리 시계가 곧 서므로 잦아들 틈 없이 닫아, 돌아왔을 때 옛 소리가 새지 않게 한다.
   */
  hush(on: boolean, quick = false): void {
    if (on === this.hushed) return;
    this.hushed = on; if (!this.ctx || !this.pit) return;
    const g = this.pit.gain, now = this.ctx.currentTime;
    if (!on) { if (this.hushAt !== null && now - this.hushAt > HUSH.slack) { for (const i of this.ringing) i.disconnect(); this.ringing.clear(); } this.hushAt = null; } else this.hushAt = now;
    g.cancelScheduledValues(now);
    if (on && quick) g.setValueAtTime(0, now); else g.setTargetAtTime(on ? 0 : 1, now, on ? HUSH.out : HUSH.back);
    this.applyPrefs(on ? HUSH.fade : HUSH.rise);
  }

  private wantMusic = false;
  startMusic(): void {
    this.wantMusic = true;
    if (!this.ctx || !this.musicGain || this.music) return;
    this.music = new Track(this.ctx, this.musicGain, nextBattleTrack(), BATTLE_LEVEL);
    this.music.fadeIn(1.2);
  }
  stopMusic(): void {
    this.wantMusic = false;
    this.music?.fadeOut(true);
    this.music = null;
  }
  /* 메뉴 배경음 (3.43): 녹음된 곡 하나를 되풀이한다. 전투에 들어가면 서서히 줄어든다 */
  private wantMenu = false;
  private menu: Track | null = null;
  startMenuMusic(): void {
    this.wantMenu = true;
    if (!this.ctx || !this.musicGain) return;
    this.menu ??= new Track(this.ctx, this.musicGain, MENU_TRACK, MENU_LEVEL);
    this.menu.fadeIn();
  }
  stopMenuMusic(): void {
    this.wantMenu = false;
    this.menu?.fadeOut();
  }

  /** 배경음 빠르기 (1 이 보통). 판이 막바지로 갈 때 조금 당긴다 */
  setTempo(rate: number): void { this.music?.setRate(rate); }
  /** 0~1: 전투가 격할수록 배경음이 조금 커진다 */
  setIntensity(x: number): void { this.music?.setLevel(BATTLE_LEVEL * (0.8 + 0.3 * Math.max(0, Math.min(1, x)))); }
}

/* ───────────── 배경음 (녹음 곡) ───────────── */

/** 메뉴: Vitalezzz 「Eclipse Legion」(CC0, OpenGameArt) — 112kbps 로 줄이고 앞뒤를 부드럽게 */
const MENU_TRACK = `${import.meta.env.BASE_URL}audio/menu_theme.mp3`;
/** 곡 자체가 크게 녹음되어 있어 효과음과 크기를 맞춘다 */
const MENU_LEVEL = 0.7;
/** 전투: Vitalezzz 「The Final Frontier」「Corrupted Minds」(CC0, OpenGameArt) — 96kbps, 소리 크기 맞춤 */
export const BATTLE_TRACKS = [1, 2].map((i) => `${import.meta.env.BASE_URL}audio/battle_${i}.mp3`);
const BATTLE_LEVEL = 0.55;
const BATTLE_KEY = 'astra-frontier.battleTrack';
/** 판마다 다음 곡 (지난번 곡 번호를 기억해 번갈아 튼다) */
export function nextBattleTrack(): string {
  let i = 0;
  try { i = (Number(localStorage.getItem(BATTLE_KEY)) + 1) % BATTLE_TRACKS.length || 0; localStorage.setItem(BATTLE_KEY, String(i)); } catch { /* 무시 */ }
  return BATTLE_TRACKS[i];
}

/** 오디오 요소를 소리 판(AudioContext)에 이어, 배경음 크기·음소거 설정이 그대로 먹게 한다 */
class Track {
  private el: HTMLAudioElement;
  private gain: GainNode;
  private stopTimer = 0;
  private on = false;
  constructor(private ctx: AudioContext, out: AudioNode, url: string, private level: number) {
    this.el = new Audio(url);
    this.el.loop = true;
    this.el.preload = 'auto';
    this.el.crossOrigin = 'anonymous';
    this.gain = ctx.createGain();
    this.gain.gain.value = 0.0001;
    ctx.createMediaElementSource(this.el).connect(this.gain).connect(out);
  }
  fadeIn(time = 0.8): void {
    this.on = true;
    clearTimeout(this.stopTimer);
    this.resume();
    this.gain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.gain.gain.setTargetAtTime(this.level, this.ctx.currentTime, time);
  }
  setLevel(level: number): void {
    if (Math.abs(level - this.level) < 0.01) return;
    this.level = level;
    if (this.on) this.gain.gain.setTargetAtTime(level, this.ctx.currentTime, 1.5);
  }
  setRate(rate: number): void { if (this.el.playbackRate !== rate) this.el.playbackRate = rate; }
  /** 재생이 막혀 있었으면 다시 건다 (손이 닿을 때 불린다) */
  resume(): void {
    if (this.on && this.el.paused) this.el.play().catch(() => { /* 아직 허락 전: 다음 터치에 다시 */ });
  }
  /** 잠깐 멈춘다. resume 이 잇는다 */
  hold(): void { this.el.pause(); }
  /** dispose: 다시 쓰지 않는 곡이면 멈춘 뒤 파일 연결을 끊어 메모리를 돌려준다 */
  fadeOut(dispose = false): void {
    this.on = false;
    this.gain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.5);
    clearTimeout(this.stopTimer);
    this.stopTimer = window.setTimeout(() => {
      if (this.on) return;
      this.el.pause();
      if (dispose) { this.gain.disconnect(); this.el.removeAttribute('src'); this.el.load(); }
    }, 2500);
  }
}

function loadPrefs(): SoundPrefs {
  try {
    const v = JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}');
    const num = (x: unknown, d: number) => (typeof x === 'number' && x >= 0 && x <= 1 ? x : d);
    return {
      master: num(v.master, DEFAULT_PREFS.master), sfx: num(v.sfx, DEFAULT_PREFS.sfx),
      music: num(v.music, DEFAULT_PREFS.music), muted: !!v.muted,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export const sfx = new Sfx();
