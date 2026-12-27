/**
 * 벨켄·레테의 규칙.
 * 벨켄: 압력이 차오르는 화구(다시 눌러 터뜨린다), 화산탄 여섯, 압력 돋우기, 솟아오르는 화산.
 * 레테: 머무는 적을 재우는 자장가, 속삭임, 우리 편을 낫게 하는 단잠, 아무도 깨지 않는 밤. 잠든 적끼리는 피해를 나눠 입는다.
 * 땅에 남거나 곧 일어날 것은 a.vigils 에, 화구를 여는 대기는 영웅(h.vigil)에, 졸음과 잠은 몸(UnitInfo)에 적는다. 주사위는 쓰지 않는다.
 */
import { art, by, enter } from './diary';
import { vigor } from './grade';
import { sound } from '../engine/fx';
import type { Side, UnitState, Vec2 } from '../engine/types';
import type { ArenaSkill } from './heroes';
import { openSpot } from './links';
import { blast, bodyOf, d2, dist, guarded, heal, heroOf, hurt, kindOf, preyOf, seen, slow, stun, stunned, type ArenaState, type HeroSt, type HitFrom } from './rules';

/* ───────────── 벨켄 ───────────── */
/** 화구: 가득 차기까지 · 그냥 꺼지기까지 · 한꺼번에 여는 수 · 터뜨릴 수 있는 압력 · 터뜨릴 수 있는 거리 · 누르고 나서 터지기까지 · 압력이 적을 때의 피해 몫과 둘레 몫 · 가득 찼을 때 묶는 시간 · 다시 누를 수 있기까지 */
export const VENT = { fill: 5, keep: 14, max: 3, ripe: 0.25, far: 620, late: 0.35, low: 0.35, small: 0.65, stun: 0.9, again: 0.3 };
/** 이어진 땅속: 하나가 터질 때 다른 화구에 오르는 압력 */
export const LINKED = 0.25;
/** 화산탄: 첫 돌이 떨어지기까지 · 다음 돌까지 · 돌의 수 · 돌 하나의 둘레 */
export const BOMBS = { late: 0.5, every: 0.15, n: 6, r: 60 };
/** 압력 돋우기: 발을 구르기까지 · 느려짐 · 오르는 압력 */
export const STOKE = { late: 0.25, slow: 0.4, slowFor: 1.5, more: 0.35 };
/** 깨어난 산: 솟기까지 · 솟는 자리의 둘레와 피해(용암 하나의 몇 배) · 용암 덩이의 수와 사이 · 떨어지기까지 · 덩이 하나의 둘레 */
export const MOUNT = { late: 0.7, r: 120, burst: 4, n: 12, every: 0.5, fly: 0.7, lump: 70 };
/* ───────────── 레테 ───────────── */
/** 잠: 이어지는 시간 · 깨는 피해(최대 체력의 몫) · 깬 뒤 다시 졸리지 않는 시간 · 자리를 벗어나면 1초마다 가시는 졸음 */
export const SLEEP = { sec: 1.6, wake: 0.12, rest: 5, fade: 0.4 };
/** 이어진 꿈: 나누는 피해의 몫 · 밤 안에서의 몫 · 닿는 거리 · 나눠 입는 수 */
export const DREAM = { share: 0.25, night: 0.4, r: 320, n: 2 };
/** 자장가: 이어지는 시간 · 머물면 잠드는 시간 · 느려짐 · 피해의 사이 */
export const SONG = { sec: 4, lull: 1, slow: 0.2, every: 0.5 };
/** 속삭임: 닿기까지 · 느려짐 · 쌓이는 졸음 */
export const WHISPER = { late: 0.4, slow: 0.3, slowFor: 1.5, more: 0.6 };
/** 단잠: 회복(최대 체력의 몫) · 곁에 잠든 적 하나마다 더 낫는 몫 · 치는 수 · 잠든 적을 찾는 거리 */
export const REST = { heal: 0.13, more: 0.02, max: 5, r: 400 };
/** 아무도 깨지 않는 밤: 내려앉기까지 · 이어지는 시간 · 머물면 잠드는 시간 · 피해의 사이 · 동틀 때의 피해(한 번의 몇 배) */
export const NIGHT = { late: 0.7, sec: 4, lull: 0.5, every: 1, dawn: 2.5 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.6;

export type VigilKind = 'vent' | 'blow' | 'bombs' | 'stoke' | 'mount' | 'song' | 'hush' | 'rest' | 'night';
/** 곧 떨어지거나 떨어진 것 하나 */
export interface Fall { x: number; y: number; r: number; /** 떨어지는 때 */ at: number; /** 이미 떨어졌나 */ hit?: true }
export interface Vigil {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: VigilKind; hero: number; side: Side; pos: Vec2; r: number; dmg: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수 */ n: number; /** 갑자기 치워진 때 */ gone: number;
  /** 화구의 압력 (0~1). 터지는 것은 터뜨릴 때의 압력 */ press: number;
  /** 화산탄과 용암 덩이 */ falls: Fall[];
  /** 마지막으로 터진 때 (그림만) */ hitAt: number;
}
/** 터뜨릴 화구가 있어 단추를 비워 둔 동안, 새 화구를 열 때까지 남은 대기 (null 이면 단추의 대기가 곧 그것이다) */
export interface HeroVigil { wait: number | null }
export interface Drowse { v: number; at: number; by: number }
export interface Sleep { from: number; until: number; by: number; /** 자는 동안 입은 피해 */ took: number }
export const newVigil = (): HeroVigil => ({ wait: null });
export const VIGILS: ReadonlySet<string> = new Set(['crater', 'cinderfall', 'stokeup', 'wakemount', 'lullaby', 'hushword', 'deeprest', 'longnight']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
/** 아직 오지 않은 것인가 (보고 피할 수 있다) */
export const coming = (a: ArenaState, p: Vigil): boolean => !p.gone && a.b.time < p.at;
/** 지금 살아 있나 */
export const lasting = (a: ArenaState, p: Vigil): boolean => !p.gone && a.b.time < p.until;
const stiff = (a: ArenaState, t: UnitState): boolean => { const k = kindOf(a, t); return k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor'; };
const within = (t: UnitState, p: Vec2, r: number): boolean => d2(t.pos, p) <= (r + t.radius) ** 2;
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
/** 스킬의 단계를 타지 않게 표를 내려놓고 한다 */
const bare = (f: () => void): void => { const t = art(); enter(); f(); enter(t); };
const make = (a: ArenaState, h: HeroSt, kind: VigilKind, pos: Vec2, r: number, dmg: number, late: number, sec: number): Vigil => {
  const now = a.b.time, e: Vigil = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, r, dmg, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, press: 0, falls: [], hitAt: -9 };
  a.vigils.push(e); return e;
};

/* ───────────── 벨켄 ───────────── */

/** 내가 연 화구 */
export const craters = (a: ArenaState, h: HeroSt): Vigil[] => a.vigils.filter((p) => p.kind === 'vent' && p.hero === h.id && lasting(a, p));
/** 터지면 닿는 둘레 */
export const blowR = (p: Vigil): number => p.r * mix(VENT.small, 1, p.press);
/** 지금 터뜨릴 수 있는 화구: 압력이 어느 만큼 찼고 내가 가까이 있다 */
export function ripeOf(a: ArenaState, h: HeroSt): Vigil[] { const u = bodyOf(a, h); return u ? craters(a, h).filter((p) => p.press >= VENT.ripe - 1e-6 && dist(p.pos, u.pos) <= VENT.far + p.r) : []; }
/** 다시 누르면 터뜨리나 */
export const canBlow = (a: ArenaState, h: HeroSt): boolean => h.def.key === 'velken' && h.vigil.wait !== null && ripeOf(a, h).length > 0;
/** 그냥 눌렀을 때 터질 화구: 적 영웅이 든 것 가운데 압력이 가장 높은 것, 없으면 적이 셋 넘게 든 것 */
export function blowMark(a: ArenaState, h: HeroSt): Vigil | null {
  let best: Vigil | null = null, top = 0;
  for (const p of ripeOf(a, h)) { let v = 0; for (const t of preyOf(a, h.side)) if (!guarded(a, t) && seen(a, h.side, t) && !stiff(a, t) && within(t, p.pos, blowR(p))) v += heroOf(a, t) ? 10 : 1; if (v < 3) continue; v *= mix(0.4, 1, p.press); if (v > top) { top = v; best = p; } }
  return best;
}
/** 그 자리를 겨누면 터질 화구 (없으면 새로 연다). 새로 열 수 없으면 가장 가까운 것이 터진다 */
export function blowAt(a: ArenaState, h: HeroSt, p: Vec2): Vigil | null {
  const l = ripeOf(a, h).sort((x, y) => d2(x.pos, p) - d2(y.pos, p))[0]; if (!l) return null;
  return dist(l.pos, p) <= l.r || (h.vigil.wait ?? 0) > 0 ? l : null;
}
/** 그냥 눌렀을 때 겨눌 자리. 터뜨릴 것도 새로 열 수도 없으면 압력이 가장 높은 화구 */
export function craterAim(a: ArenaState, h: HeroSt): Vec2 | null {
  const m = blowMark(a, h) ?? ((h.vigil.wait ?? 0) > 0 ? ripeOf(a, h).sort((x, y) => y.press - x.press)[0] : null); return m ? { ...m.pos } : null;
}
/** 그냥 눌렀을 때 터질 화구의 압력 (단추에 적는다) */
export const blowNext = (a: ArenaState, h: HeroSt): number => blowMark(a, h)?.press ?? Math.max(0, ...ripeOf(a, h).map((p) => p.press));
function raise(a: ArenaState, h: HeroSt, by: number, but = -1): void { for (const p of craters(a, h)) if (p.id !== but) p.press = Math.min(1, p.press + by); }
function crater(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, D: number): void {
  const now = a.b.time, V = h.vigil, on = V.wait !== null ? blowAt(a, h, p) : null;
  if (on) {
    on.gone = now; const e = make(a, h, 'blow', on.pos, blowR(on), D * mix(VENT.low, 1, on.press), VENT.late, 0.02); e.press = on.press; h.cds[0] = VENT.again; sound(a.b, 'thrust', on.pos); return;
  }
  const l = dist(p, u.pos), base = h.def.skills[0].range, k = l > base ? base / l : 1, q = openSpot({ x: u.pos.x + (p.x - u.pos.x) * k, y: u.pos.y + (p.y - u.pos.y) * k }, u.pos);
  const old = craters(a, h).sort((x, y) => x.born - y.born); while (old.length >= VENT.max) old.shift()!.gone = now;
  make(a, h, 'vent', q, sk.size, D, 0, VENT.keep); if (V.wait !== null) { V.wait = h.cds[0]; h.cds[0] = VENT.again; }
}
/** 터뜨릴 화구가 생기면 단추를 비우고, 없어지면 새 화구의 대기를 돌려놓는다 */
function keepButton(a: ArenaState, h: HeroSt, dt: number): void {
  const V = h.vigil, on = ripeOf(a, h).length > 0;
  if (on && V.wait === null) { V.wait = h.cds[0]; h.cds[0] = Math.min(h.cds[0], VENT.again); }
  else if (V.wait !== null) { V.wait = Math.max(0, V.wait - dt); if (!on) { h.cds[0] = Math.max(h.cds[0], V.wait); V.wait = null; } }
}
/** 용암이 떨어질 자리: 안에 든 적 영웅을 돌아가며, 없으면 다른 적을, 그도 없으면 둘레를 돌며 */
function lumpAt(a: ArenaState, p: Vigil, k: number): Vec2 {
  const l = [...preyOf(a, p.side)].filter((t) => !stiff(a, t) && !guarded(a, t) && within(t, p.pos, p.r)), men = l.filter((t) => heroOf(a, t)), q = men.length ? men : l;
  if (q.length && (men.length || k % 2 === 0)) { const t = q[k % q.length]; return { x: t.pos.x, y: t.pos.y }; }
  const w = k * 2.4 + p.id, d = p.r * (0.55 + 0.35 * (k % 3) / 2); return { x: p.pos.x + Math.cos(w) * d, y: p.pos.y + Math.sin(w) * d };
}

/* ───────────── 레테 ───────────── */

/** 졸리거나 잠들 수 있나: 영웅과 병사만 */
export const sleepy = (a: ArenaState, t: UnitState): boolean => !stiff(a, t) && kindOf(a, t) !== 'beast' && !guarded(a, t);
export const asleep = (a: ArenaState, t: UnitState): boolean => !!a.info.get(t.uid)?.sleep;
/** 막 깨어나 졸음이 쌓이지 않나 */
export const rested = (a: ArenaState, t: UnitState): boolean => a.b.time < (a.info.get(t.uid)?.restUntil ?? 0);
export const drowsy = (a: ArenaState, t: UnitState): number => a.info.get(t.uid)?.drowse?.v ?? 0;
/** 레테의 밤 안에 있나 */
const benighted = (a: ArenaState, t: UnitState): boolean => a.vigils.some((p) => p.kind === 'night' && p.side !== t.side && due(a, p.at) && lasting(a, p) && within(t, p.pos, p.r));
function lull(a: ArenaState, h: HeroSt, t: UnitState, by_: number): void {
  const i = a.info.get(t.uid), now = a.b.time; if (!i || i.sleep || t.hp <= 0 || rested(a, t) || !sleepy(a, t)) return;
  const v = (i.drowse?.v ?? 0) + by_; if (v < 1 - 1e-6) { i.drowse = { v, at: now, by: h.id }; return; }
  i.drowse = undefined; bare(() => stun(a, t, SLEEP.sec)); if (!stunned(a, t)) return;
  i.sleep = { from: now, until: now + SLEEP.sec, by: h.id, took: 0 };
}
/** 깬다. 내가 재운 묶임만 푼다: 다른 이가 더 길게 묶어 두었으면 그대로 둔다 */
function rouse(a: ArenaState, t: UnitState): void {
  const i = a.info.get(t.uid), now = a.b.time; if (!i?.sleep) return;
  if (t.slowFactor <= 0 && t.slowUntil <= i.sleep.until + 1e-3) t.slowUntil = Math.min(t.slowUntil, now); i.sleep = undefined; i.drowse = undefined; i.restUntil = now + SLEEP.rest;
}
/** 잠든 적이 맞았다 (rules.ts 의 hurt 가 부른다): 피해의 일부가 곁에서 자는 이에게 이어지고, 많이 맞으면 깬다. 꿈으로 이어진 피해는 다시 이어지지도, 깨우지도 않는다 */
export function stirred(a: ArenaState, t: UnitState, dmg: number, from: HitFrom): void {
  const i = a.info.get(t.uid), S = i?.sleep; if (!i || !S || from.dream || dmg <= 0) return; const dark = benighted(a, t);
  const l = a.b.units.filter((o) => o !== t && o.side === t.side && o.hp > 0 && !!a.info.get(o.uid)?.sleep && d2(o.pos, t.pos) <= DREAM.r ** 2).sort((p, q) => d2(p.pos, t.pos) - d2(q.pos, t.pos)).slice(0, DREAM.n);
  for (const o of l) hurt(a, o, dmg * (dark ? DREAM.night : DREAM.share), { hero: from.hero, uid: from.uid, dream: true, pure: true, echo: true });
  if (t.hp <= 0) { i.sleep = undefined; return; }
  if (!dark) { S.took += dmg; if (S.took >= t.stats.maxHp * SLEEP.wake) rouse(a, t); }
}

/* ───────────── 스킬 ───────────── */

const FORMS = new WeakMap<ArenaSkill, ArenaSkill>();
/** 지금 쓰면 나갈 꼴 (dread.ts 의 skillNow 가 부른다): 터뜨릴 화구가 있으면 멀리서도 누를 수 있다 */
export function vigilForm(a: ArenaState, h: HeroSt, s: ArenaSkill): ArenaSkill {
  if (s.id !== 'crater' || !canBlow(a, h)) return s;
  let f = FORMS.get(s); if (!f) FORMS.set(s, f = { ...s, range: VENT.far, use: 'call' }); return f;
}

export function useVigil(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, D: number): void {
  const put = (kind: VigilKind, pos: Vec2, r: number, late: number, sec: number): Vigil => make(a, h, kind, pos, r, D, late, sec);
  switch (sk.id) {
    case 'crater': crater(a, h, u, sk, p, D); return;
    case 'cinderfall': {
      const e = put('bombs', p, sk.size, BOMBS.late, BOMBS.every * (BOMBS.n - 1) + 0.02), w0 = Math.atan2(p.y - u.pos.y, p.x - u.pos.x);
      // 첫 돌은 한가운데, 나머지 다섯은 둘레에
      for (let i = 0; i < BOMBS.n; i++) { const d = i ? sk.size - BOMBS.r : 0, w = w0 + i * 2.513; e.falls.push({ x: p.x + Math.cos(w) * d, y: p.y + Math.sin(w) * d, r: BOMBS.r, at: e.at + i * BOMBS.every }); } return;
    }
    case 'stokeup': put('stoke', u.pos, sk.size, STOKE.late, 0.02); return;
    case 'wakemount': put('mount', p, sk.size, MOUNT.late, MOUNT.every * (MOUNT.n - 1) + MOUNT.fly + 0.02); return;
    case 'lullaby': put('song', p, sk.size, 0, SONG.sec * vigor()); return;
    case 'hushword': put('hush', p, sk.size, WHISPER.late, 0.02); return;
    case 'deeprest': {
      const n = Math.min(REST.max, [...preyOf(a, h.side)].filter((t) => asleep(a, t) && d2(t.pos, p) <= REST.r ** 2).length); put('rest', p, sk.size, 0, 0.6).n = n;
      for (const o of a.heroes) { const v = o.side === h.side ? bodyOf(a, o) : null; if (v && within(v, p, sk.size)) heal(a, v, v.stats.maxHp * (REST.heal + REST.more * n)); } return;
    }
    case 'longnight': put('night', p, sk.size, NIGHT.late, NIGHT.sec); return;
  }
}
/** 쓰러지거나 자리를 새로 잡으면 열어 둔 것이 모두 꺼지고, 재워 둔 적은 깨어난다 */
export function clearVigil(a: ArenaState, h: HeroSt): void {
  const now = a.b.time; for (const p of a.vigils) if (p.hero === h.id && lasting(a, p)) p.gone = now;
  if (h.vigil.wait !== null) h.cds[0] = Math.max(h.cds[0], h.vigil.wait); h.vigil = newVigil();
  if (h.def.key === 'lethe') for (const t of a.b.units) if (a.info.get(t.uid)?.sleep?.by === h.id) rouse(a, t);
}
/** 졸음과 잠을 씻는다 (연습 판) */
export function wakeUp(a: ArenaState, t: UnitState): void { rouse(a, t); const i = a.info.get(t.uid); if (i) { i.drowse = undefined; i.restUntil = undefined; } }

/** 물리 한 번마다 */
export function tickVigil(a: ArenaState, dt: number): void {
  const b = a.b, now = b.time, V = a.heroes.some((h) => h.def.key === 'velken'), L = a.heroes.some((h) => h.def.key === 'lethe'); if (!V && !L) return;
  for (const p of by(a.vigils)) {
    if (p.gone) continue; const h = a.heroes[p.hero], from: HitFrom = { hero: h.id, uid: h.uid };
    switch (p.kind) {
      case 'vent': if (now < p.until) p.press = Math.min(1, p.press + dt / VENT.fill); break;
      case 'blow': if (due(a, p.at) && !p.n++) {
        const full = p.press >= 1 - 1e-6; p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, full ? (t) => stun(a, t, VENT.stun) : undefined); raise(a, h, LINKED); jolt(a, h, 0.25 + 0.35 * p.press, 0.1 + 0.15 * p.press); sound(b, full ? 'boomBig' : 'boomSmall', p.pos);
      } break;
      case 'bombs': for (const f of p.falls) if (!f.hit && due(a, f.at)) { f.hit = true; p.n++; p.hitAt = now; blast(a, p.side, f, f.r, p.dmg, from); jolt(a, h, 0.15, 0.05); sound(b, 'boomSmall', f); } break;
      case 'stoke': if (due(a, p.at) && !p.n++) {
        const u = bodyOf(a, h); if (u) p.pos = { ...u.pos }; p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => slow(a, t, STOKE.slow, STOKE.slowFor)); raise(a, h, STOKE.more); jolt(a, h, 0.35, 0.12); sound(b, 'boomSmall', p.pos);
      } break;
      case 'mount': {
        if (!due(a, p.at)) break;
        if (!p.n) { p.n = 1; p.hitAt = now; blast(a, p.side, p.pos, MOUNT.r, p.dmg * MOUNT.burst, from); raise(a, h, 1); jolt(a, h, 0.8, 0.45); sound(b, 'boomBig', p.pos); }
        while (p.falls.length < MOUNT.n && due(a, p.at + p.falls.length * MOUNT.every)) { const k = p.falls.length; p.falls.push({ ...lumpAt(a, p, k), r: MOUNT.lump, at: p.at + k * MOUNT.every + MOUNT.fly }); sound(b, 'thrust', p.pos); }
        for (const f of p.falls) if (!f.hit && due(a, f.at)) { f.hit = true; blast(a, p.side, f, f.r, p.dmg, from); jolt(a, h, 0.2, 0.08); sound(b, 'boomSmall', f); } break;
      }
      case 'song': {
        if (now >= p.until) break; for (const t of preyOf(a, p.side)) if (within(t, p.pos, p.r)) { lull(a, h, t, dt / SONG.lull); if (!asleep(a, t)) bare(() => slow(a, t, SONG.slow, 0.15)); }
        while (due(a, p.at + (p.n + 1) * SONG.every)) { p.n++; p.hitAt = now; for (const t of [...preyOf(a, p.side)]) if (within(t, p.pos, p.r) && !asleep(a, t) && !guarded(a, t)) hurt(a, t, p.dmg, from); } break; // 제 노래로 잠든 이를 깨우지는 않는다
      }
      case 'hush': if (due(a, p.at) && !p.n++) { p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { if (!asleep(a, t)) slow(a, t, WHISPER.slow, WHISPER.slowFor); lull(a, h, t, WHISPER.more); }); } break;
      case 'night': {
        if (!due(a, p.at)) break; const N = Math.round(NIGHT.sec / NIGHT.every);
        if (now < p.until) for (const t of preyOf(a, p.side)) if (within(t, p.pos, p.r)) lull(a, h, t, dt / NIGHT.lull);
        while (p.n < N && due(a, p.at + (p.n + 1) * NIGHT.every)) { p.n++; p.hitAt = now; const last = p.n === N; blast(a, p.side, p.pos, p.r, p.dmg * (last ? NIGHT.dawn : 1), from); if (last) { jolt(a, h, 0.4, 0.15); sound(b, 'boomSmall', p.pos); } } break;
      }
      case 'rest': break;
    }
  }
  if (V) for (const h of a.heroes) if (h.def.key === 'velken') keepButton(a, h, dt);
  if (L) for (const t of b.units) {
    const i = a.info.get(t.uid); if (!i) continue;
    if (i.sleep && (now >= i.sleep.until - 1e-6 || !stunned(a, t) || t.hp <= 0)) rouse(a, t);
    if (i.drowse && now - i.drowse.at > 0.25) { i.drowse.v -= SLEEP.fade * dt; if (i.drowse.v <= 0 || t.hp <= 0) i.drowse = undefined; }
  }
  a.vigils = a.vigils.filter((p) => now < (p.gone || p.until) + FADE);
}
/** 이름표에 붙는 글 */
export function vigilWord(a: ArenaState, u: UnitState): string {
  const h = heroOf(a, u), l: string[] = [], v = drowsy(a, u);
  if (h?.def.key === 'velken') { const p = craters(a, h).map((x) => Math.floor(x.press * 100 + 1e-6)); if (p.length) l.push(`화구 ${p.map((x) => `${x}%`).join('·')}`); }
  if (asleep(a, u)) l.push('잠듦'); else if (v > 0) l.push(`졸음 ${Math.round(v * 100)}%`); else if (rested(a, u) && h) l.push('잠 깸');
  return l.join(' · ');
}
