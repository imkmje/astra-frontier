/**
 * 소리 — 외부 파일 없이 Web Audio 로 그 자리에서 합성한다.
 *
 * 쉽게 말해: 기본 파형(사인·톱니·네모)과 '쉬익' 잡음을 섞고, 소리 크기를 짧게 올렸다 내리면
 * 총소리·폭발음·알림음이 된다. 레시피는 아래 RECIPES 표에 종류별로 적혀 있다.
 *
 * - 아이패드 사파리는 사용자가 화면을 한 번 눌러야 소리를 허락한다 → unlock() 을 첫 터치에 부른다.
 * - 거리감: 화면 가운데에서 멀수록 작게, 화면 왼쪽 소리는 왼쪽 스피커로.
 * - 같은 소리가 한꺼번에 몰리면(총격전) 짧은 시간에 몇 번까지만 낸다.
 * - 배경음: 낮게 깔리는 화음 + 가끔 울리는 음. 적이 많을수록 밝고 빨라진다(intensity).
 */
import type { SoundEvent, SoundKind } from '../engine/types';

export interface SoundPrefs { master: number; sfx: number; music: number; muted: boolean }
const PREF_KEY = 'astra-frontier.sound';
const DEFAULT_PREFS: SoundPrefs = { master: 0.8, sfx: 0.8, music: 0.45, muted: false };

export interface Listener { x: number; y: number; halfWidth: number }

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
};

/** 화면 전체에 들리는 알림음 (거리와 무관) */
const GLOBAL: ReadonlySet<SoundKind> = new Set<SoundKind>(['skill', 'warn', 'wave', 'ready', 'captureWin', 'captureLose', 'upgrade', 'baseHit']);

/* ───────────── 합성 도구 ───────────── */

class AudioCtxKit {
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
  }

  /** 잡음을 필터로 깎은 소리 (총성·폭발·바람). 필터 주파수가 f0 → f1 로 움직인다 */
  hiss(filter: BiquadFilterType, f0: number, f1: number, at: number, dur: number, peak: number, q = 1, dest: AudioNode = this.out): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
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
  shotBeam: (a, t, v) => { a.tone('sine', 620, 980, t, 0.14, 0.08 * v); a.tone('triangle', 1240, 1960, t, 0.14, 0.04 * v); },
  shotMissile: (a, t, v) => { a.hiss('bandpass', 700, 2600, t, 0.28, 0.22 * v, 2); },
  boomSmall: (a, t, v) => { a.hiss('lowpass', 1400, 180, t, 0.35, 0.5 * v); a.tone('sine', 110, 38, t, 0.3, 0.5 * v); },
  boomBig: (a, t, v) => { a.hiss('lowpass', 900, 90, t, 1.0, 0.75 * v); a.tone('sine', 70, 26, t, 0.8, 0.8 * v); a.hiss('bandpass', 400, 120, t + 0.05, 0.7, 0.3 * v, 0.7); },
  deathSmall: (a, t, v) => { a.hiss('highpass', 1800, 900, t, 0.08, 0.18 * v); a.tone('square', 320, 80, t, 0.1, 0.06 * v); },
  deathBig: (a, t, v) => { a.hiss('lowpass', 1600, 200, t, 0.45, 0.55 * v); a.tone('sine', 95, 35, t, 0.35, 0.5 * v); },
  baseHit: (a, t, v) => { a.tone('sine', 85, 50, t, 0.22, 0.45 * v); a.hiss('lowpass', 600, 150, t, 0.15, 0.25 * v); },
  skill: (a, t, v) => { a.arp('sine', [440, 660, 880], t, 0.05, 0.22, 0.16 * v); a.hiss('bandpass', 1500, 4000, t, 0.3, 0.06 * v, 3); },
  warn: (a, t, v) => { a.arp('square', [880, 660, 880, 660], t, 0.13, 0.11, 0.07 * v); },
  wave: (a, t, v) => { a.tone('sawtooth', 110, 104, t, 0.7, 0.1 * v, a.out, 0.05); a.tone('sawtooth', 165, 156, t, 0.7, 0.07 * v, a.out, 0.05); },
  ready: (a, t, v) => { a.arp('sine', [1180, 1580], t, 0.06, 0.07, 0.08 * v); },
  captureWin: (a, t, v) => { a.arp('triangle', [523, 659, 784, 1047], t, 0.09, 0.25, 0.14 * v); },
  captureLose: (a, t, v) => { a.arp('triangle', [622, 523, 415], t, 0.12, 0.3, 0.14 * v); },
  upgrade: (a, t, v) => { a.arp('sine', [392, 523, 659, 784], t, 0.07, 0.2, 0.13 * v); },
};

/* ───────────── 본체 ───────────── */

class Sfx {
  private ctx: AudioContext | null = null;
  private kit: AudioCtxKit | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private recent = new Map<SoundKind, number[]>();
  private music: Music | null = null;
  prefs: SoundPrefs = loadPrefs();

  /** 첫 터치에 부른다. 이후에는 아무 일도 안 함 */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      // 아이패드: 손이 닿은 순간에만 재생이 허락되므로, 멈춰 있던 메뉴 음악을 여기서 다시 건다
      if (this.wantMenu) this.menu?.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    // 너무 커지지 않게 마지막에 압축기
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    comp.connect(ctx.destination);
    this.masterGain = ctx.createGain();
    this.masterGain.connect(comp);
    this.sfxGain = ctx.createGain();
    this.sfxGain.connect(this.masterGain);
    this.musicGain = ctx.createGain();
    this.musicGain.connect(this.masterGain);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.ctx = ctx;
    this.kit = new AudioCtxKit(ctx, this.sfxGain, noise);
    this.applyPrefs();
    // 사파리: 무음 한 번을 재생해야 확실히 풀린다
    const o = ctx.createOscillator(); const g = ctx.createGain(); g.gain.value = 0;
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.01);
    if (this.wantMusic) this.startMusic();
    if (this.wantMenu) this.startMenuMusic();
  }

  setPrefs(p: Partial<SoundPrefs>): void {
    this.prefs = { ...this.prefs, ...p };
    try { localStorage.setItem(PREF_KEY, JSON.stringify(this.prefs)); } catch { /* 무시 */ }
    this.applyPrefs();
  }

  private applyPrefs(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.prefs.muted ? 0 : this.prefs.master, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.prefs.sfx, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.prefs.music * 0.6, now, 0.1);
  }

  /** 전투 엔진이 쌓아 둔 소리들을 재생 */
  playEvents(events: SoundEvent[], listener: Listener): void {
    if (!this.kit || !this.ctx || this.prefs.muted || this.ctx.state !== 'running') return;
    for (const e of events) {
      let vol = 1;
      let pan = 0;
      if (e.pos && !GLOBAL.has(e.kind)) {
        const dx = e.pos.x - listener.x;
        const dy = e.pos.y - listener.y;
        const dist = Math.hypot(dx, dy);
        const R = listener.halfWidth;
        // 화면 안은 거의 그대로, 화면 밖은 멀수록 작게 (화면 폭 2배 거리에서 안 들림)
        vol = dist <= R ? 1 : Math.max(0, 1 - (dist - R) / (R * 1.6));
        if (vol < 0.04) continue;
        pan = Math.max(-1, Math.min(1, dx / R)) * 0.7;
      }
      this.play(e.kind, vol, pan);
    }
  }

  /** 소리 하나 재생 (vol 0~1, pan -1 왼쪽 ~ 1 오른쪽) */
  play(kind: SoundKind, vol = 1, pan = 0): void {
    if (!this.kit || !this.ctx || this.prefs.muted) return;
    const now = this.ctx.currentTime;
    const lim = LIMIT[kind];
    const times = (this.recent.get(kind) ?? []).filter((t) => now - t < lim.window);
    if (times.length >= lim.max) return;
    times.push(now);
    this.recent.set(kind, times);
    const out = this.kit.out;
    if (pan !== 0 && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = pan;
      p.connect(out);
      this.kit.out = p;
      RECIPES[kind](this.kit, now + 0.005, vol);
      this.kit.out = out;
      setTimeout(() => p.disconnect(), 2000);
    } else {
      RECIPES[kind](this.kit, now + 0.005, vol);
    }
  }

  /** 승리·패배 음악 한 소절 */
  jingle(win: boolean): void {
    if (!this.kit) return;
    const t = this.ctx!.currentTime + 0.05;
    if (win) {
      this.kit.arp('triangle', [523, 659, 784, 1047], t, 0.14, 0.35, 0.16);
      this.kit.tone('sine', 262, 262, t + 0.56, 1.2, 0.14, this.kit.out, 0.05);
      this.kit.tone('sine', 392, 392, t + 0.56, 1.2, 0.1, this.kit.out, 0.05);
    } else {
      this.kit.arp('sawtooth', [392, 330, 262, 196], t, 0.22, 0.4, 0.07);
      this.kit.tone('sine', 98, 92, t + 0.9, 1.4, 0.2, this.kit.out, 0.05);
    }
  }

  private wantMusic = false;
  startMusic(): void {
    this.wantMusic = true;
    if (!this.ctx || !this.musicGain || this.music) return;
    this.music = new Music(this.ctx, this.musicGain);
  }
  stopMusic(): void {
    this.wantMusic = false;
    this.music?.stop();
    this.music = null;
  }
  /* 메뉴 배경음 (3.43): 녹음된 곡 하나를 되풀이한다. 전투에 들어가면 서서히 줄어든다 */
  private wantMenu = false;
  private menu: MenuTrack | null = null;
  startMenuMusic(): void {
    this.wantMenu = true;
    if (!this.ctx || !this.musicGain) return;
    this.menu ??= new MenuTrack(this.ctx, this.musicGain);
    this.menu.fadeIn();
  }
  stopMenuMusic(): void {
    this.wantMenu = false;
    this.menu?.fadeOut();
  }

  /** 0~1: 전투가 격할수록 배경음이 밝고 촘촘해진다 */
  setIntensity(x: number): void { this.music?.setIntensity(x); }
}

/* ───────────── 메뉴 배경음 ───────────── */

/** 곡 파일: Vitalezzz 「Eclipse Legion」(CC0, OpenGameArt) — 112kbps 로 줄이고 앞뒤를 부드럽게 */
const MENU_TRACK = `${import.meta.env.BASE_URL}audio/menu_theme.mp3`;
/** 곡 자체가 크게 녹음되어 있어 합성 배경음과 크기를 맞춘다 */
const MENU_LEVEL = 0.7;

/** 오디오 요소를 소리 판(AudioContext)에 이어, 배경음 크기·음소거 설정이 그대로 먹게 한다 */
class MenuTrack {
  private el: HTMLAudioElement;
  private gain: GainNode;
  private stopTimer = 0;
  constructor(private ctx: AudioContext, out: AudioNode) {
    this.el = new Audio(MENU_TRACK);
    this.el.loop = true;
    this.el.preload = 'auto';
    this.el.crossOrigin = 'anonymous';
    this.gain = ctx.createGain();
    this.gain.gain.value = 0.0001;
    ctx.createMediaElementSource(this.el).connect(this.gain).connect(out);
  }
  private on = false;
  fadeIn(): void {
    this.on = true;
    clearTimeout(this.stopTimer);
    this.resume();
    this.gain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.gain.gain.setTargetAtTime(MENU_LEVEL, this.ctx.currentTime, 0.8);
  }
  /** 재생이 막혀 있었으면 다시 건다 (손이 닿을 때 불린다) */
  resume(): void {
    if (this.on && this.el.paused) this.el.play().catch(() => { /* 아직 허락 전: 다음 터치에 다시 */ });
  }
  fadeOut(): void {
    this.on = false;
    this.gain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.5);
    clearTimeout(this.stopTimer);
    this.stopTimer = window.setTimeout(() => { if (!this.on) this.el.pause(); }, 2500);
  }
}

/* ───────────── 배경음 ───────────── */

/** 단조 5음계 위에서 천천히 흐르는 전장 배경음. 정해진 곡이 아니라 매번 조금씩 다르게 흘러간다 */
class Music {
  private nodes: AudioNode[] = [];
  private filter: BiquadFilterNode;
  private timer: number;
  private intensity = 0;
  private stopped = false;
  private step = 0;
  /** A 단조 5음계 (A C D E G) */
  private scale = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];

  constructor(private ctx: AudioContext, private out: AudioNode) {
    const now = ctx.currentTime;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 260;
    this.filter.Q.value = 2;
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.exponentialRampToValueAtTime(0.22, now + 4);
    this.filter.connect(padGain).connect(out);
    // 낮게 깔리는 화음: A1 + E2, 살짝 어긋난 톱니파 두 겹 → 웅웅거리는 두께
    for (const [f, det] of [[55, -6], [55, 6], [82.4, -4], [110, 3]] as const) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      o.connect(this.filter); o.start();
      this.nodes.push(o);
    }
    // 필터를 천천히 여닫아 숨 쉬는 느낌
    const lfo = ctx.createOscillator(); const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07; lfoGain.gain.value = 90;
    lfo.connect(lfoGain).connect(this.filter.frequency); lfo.start();
    this.nodes.push(lfo, padGain);
    this.timer = window.setInterval(() => this.tick(), 250);
  }

  setIntensity(x: number): void {
    this.intensity = Math.max(0, Math.min(1, x));
    if (!this.stopped) this.filter.frequency.setTargetAtTime(260 + this.intensity * 700, this.ctx.currentTime, 1.5);
  }

  /** 0.25초마다: 조용할 땐 가끔, 격할 땐 자주 음 하나를 퉁긴다 */
  private tick(): void {
    if (this.stopped || this.ctx.state !== 'running') return;
    this.step++;
    const every = this.intensity > 0.6 ? 1 : this.intensity > 0.25 ? 2 : 4;
    if (this.step % every !== 0 || Math.random() < 0.3) return;
    const lowHalf = this.intensity < 0.3 ? 5 : this.scale.length;
    const f = this.scale[Math.floor(Math.random() * lowHalf)];
    const t = this.ctx.currentTime + 0.02;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05 + this.intensity * 0.04, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    o.connect(g).connect(this.out);
    o.start(t); o.stop(t + 1.3);
    // 격할 때는 둥둥 북소리
    if (this.intensity > 0.45 && this.step % 4 === 0) {
      const k = this.ctx.createOscillator(); const kg = this.ctx.createGain();
      k.frequency.setValueAtTime(90, t); k.frequency.exponentialRampToValueAtTime(40, t + 0.25);
      kg.gain.setValueAtTime(0.0001, t); kg.gain.exponentialRampToValueAtTime(0.18 * this.intensity, t + 0.01);
      kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      k.connect(kg).connect(this.out); k.start(t); k.stop(t + 0.35);
    }
  }

  stop(): void {
    this.stopped = true;
    clearInterval(this.timer);
    const now = this.ctx.currentTime;
    for (const n of this.nodes) {
      if (n instanceof GainNode) n.gain.setTargetAtTime(0.0001, now, 0.4);
    }
    setTimeout(() => {
      for (const n of this.nodes) { if (n instanceof OscillatorNode) n.stop(); n.disconnect(); }
      this.filter.disconnect();
    }, 1500);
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
