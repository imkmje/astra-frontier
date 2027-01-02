/**
 * 실라의 신경 실·매듭·고치, 세라프의 제공권·드론·하늘을 지나는 비행기, 오드라의 굴 입구와 땅속 길.
 * 실에 흐르는 번개(wire)·드론(drones)·공중과 땅속에서 옮겨 가는 중(trip)은 영웅(HeroSt)에, 고치(cocoon)와 거미줄에 묶인 때(rootUntil)는 몸(UnitInfo)에,
 * 굴 입구(a.mouths)·하늘을 지나는 비행기(a.flights)·땅의 거미줄(a.webs)은 판에 적는다.
 * 그림은 linksfx.ts.
 */
import { powLv } from './heroes';
import { shielded } from './trait';
import { art, by, enter, acts } from './diary';
import { chain } from './gear';
import { flat, vigor } from './grade';
import { emit, sound } from '../engine/fx';
import { blockedAt, navOf } from '../engine/nav';
import { rand } from '../engine/rng';
import { STEP } from '../engine/simulation';
import type { Side, UnitState, Vec2 } from '../engine/types';
import type { ArenaSkill } from './heroes';
import { ARENA_MISSION, HAVEN_POS, MAP_H, MAP_W } from './map';
import { away } from './phase';
import {
  addUnit, blast, bodyOf, boost, d2, dist, guarded, heal, hurt, kindOf, preyOf, seen, startFx,
  type ArenaState, type HeroSt, type HitFrom, type UnitInfo,
} from './rules';

/** 신경 실: 이어지는 거리 · 한 가닥이 막아 주는 몫 · 한 영웅이 셈하는 가닥 수의 끝 */
export const THREAD = { r: 280, taken: 0.05, max: 4 };
/** 번개 그물과 동기화: 남는 시간 · 번개 간격 · 실의 굵기(반폭) · 매듭과 실라 둘레 · 매듭과 이어지는 거리 · 동기화의 시간과 막아 주는 몫 */
export const KNOT = { sec: 5, every: 0.5, w: 22, near: 90, reach: 400, sync: 8, taken: 0.2 };
export const WEB = { root: 1.2, late: 0.35 };
export const COCOON = { sec: 3, flat: 80, up: 14 };
/** 제공권: 맞지 않은 시간 · 걸음 · 다음 평타 */
export const AIR = { sec: 4, speed: 0.12, hit: 0.4 };
/** 기총 소사: 전투기가 올 때까지 · 줄을 지나는 시간 */
export const STRAFE = { late: 0.3, sweep: 0.45 };
export const DRONE = { n: 3, sec: 6, every: 0.5 };
/** 급상승: 떠 있는 시간 · 솟는 높이(입체 단위) · 내린 뒤 공격 속도와 시간 */
export const CLIMB = { air: 0.7, high: 6, aspd: 0.3, sec: 3 };
/** 하늘정원: 지나는 시간 · 폭격 수 · 첫 폭격 때 · 폭격 간격 */
export const CARRIER = { sec: 4, n: 7, first: 0.4, every: 0.55 };
/** 굴의 품 */
export const DEN = { r: 170, heal: 0.016 };
/** 굴 입구: 수 · 남는 시간 · 큰 입구가 남는 시간 · 밟는 거리와 시간 · 입구를 고르는 거리 · 겹쳐 파지 않는 거리 */
export const MOUTH = { max: 3, sec: 60, big: 12, tread: 46, shut: 1.5, pick: 200, near: 80, r: 30, bigR: 62 };
/** 땅속에 있는 시간: 가까이 · 입구에서 입구로 · 지반 붕락 */
export const DIG = { near: 0.6, far: 1.2, fall: 0.7 };
/** 굴벌레 */
export const WORM = { n: 2, max: 6, sec: 9, hp: 150, hpUp: 24, atk: 11, atkUp: 1.9 };
export const QUAKE = { late: 0.4, daze: 0.8 };
export const COLLAPSE = { daze: 1.3 };

/** 실에 흐르는 번개. 매듭과 동기화가 겹치면 센 쪽 한 번만 다친다 */
export interface Wire { knot: { x: number; y: number; at: number; until: number; dmg: number; art?: number } | null; sync: { at: number; until: number; dmg: number; art?: number } | null; next: number; /** 마지막 번개 (그림) */ at: number }
export interface Drones { art?: number; at: number; until: number; next: number; n: number; dmg: number; r: number; shot: { at: number; k: number; x: number; y: number } | null }
/** 하늘이나 땅속으로 옮겨 가는 중. mouth 는 닿는 입구, big 은 큰 입구를 남기나 */
export interface Trip { art?: number; kind: 'climb' | 'dig'; at: number; land: number; from: Vec2; to: Vec2; dmg: number; size: number; mouth: number | null; big: boolean }
export interface Mouth { id: number; hero: number; side: Side; pos: Vec2; r: number; at: number; until: number; big: boolean; /** 적이 밟고 선 시간 */ trod: number }
export interface Flight { art?: number; id: number; kind: 'plane' | 'carrier'; hero: number; side: Side; from: Vec2; dir: number; len: number; w: number; dmg: number; at: number; until: number; n: number; hit: number[] }
export interface Web { id: number; side: Side; pos: Vec2; r: number; at: number; until: number }
/** 실 한 가닥. hot 이면 번개가 흐른다 */
export interface Thread { hero: number; side: Side; p: Vec2; q: Vec2; hot: boolean; knot: boolean; /** 두 끝의 몸 (매듭 쪽은 없음) */ pu: UnitState; qu: UnitState | null }

const SOIL = '#6e5546';
/** 바위나 가장자리가 아닌 자리인가 */
export const clearPath = (p: Vec2): boolean => { const nav = navOf(ARENA_MISSION); return p.x > 40 && p.y > 40 && p.x < MAP_W - 40 && p.y < MAP_H - 40 && !(nav && blockedAt(nav, p)); };
/** 바위에 갇히지 않는 가장 가까운 자리 */
export function openSpot(p: Vec2, from: Vec2): Vec2 {
  const c = { x: Math.max(44, Math.min(MAP_W - 44, p.x)), y: Math.max(44, Math.min(MAP_H - 44, p.y)) };
  if (clearPath(c)) return c;
  for (let r = 12; r <= 260; r += 12) for (let k = 0; k < 16; k++) { const w = k * Math.PI / 8, q = { x: c.x + Math.cos(w) * r, y: c.y + Math.sin(w) * r }; if (clearPath(q)) return q; }
  return { ...from };
}

/* ───────────── 실라 ───────────── */

export const syncing = (a: ArenaState, h: HeroSt): boolean => !!h.wire?.sync && a.b.time < h.wire.sync.until;
const knotOf = (a: ArenaState, h: HeroSt) => (h.wire?.knot && a.b.time < h.wire.knot.until ? h.wire.knot : null);
/** 실로 이을 수 있는 우리 영웅의 몸 (다른 차원에 가 있으면 끊긴다) */
const linked = (a: ArenaState, side: Side): Array<{ h: HeroSt; u: UnitState }> => a.heroes.flatMap((h) => { const u = h.side === side ? bodyOf(a, h) : null; return u && u.hp > 0 && !away(a, u) ? [{ h, u }] : []; });
/** 실라 한 명이 지금 잇고 있는 실 */
export function threadsOf(a: ArenaState, h: HeroSt): Thread[] {
  const u = h.def.key === 'silla' ? bodyOf(a, h) : null; if (!u || u.hp <= 0 || away(a, u)) return [];
  const all = linked(a, h.side), sync = syncing(a, h), knot = knotOf(a, h), hot = sync || !!knot, out: Thread[] = [];
  const add = (pu: UnitState, qu: UnitState | null, q: Vec2) => out.push({ hero: h.id, side: h.side, p: pu.pos, q, hot, knot: !qu, pu, qu });
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const p = all[i], q = all[j];
    if (sync || (p.h === h || q.h === h) && d2(p.u.pos, q.u.pos) < THREAD.r ** 2) add(p.u, q.u, q.u.pos);
  }
  if (knot && d2(knot, u.pos) < KNOT.reach ** 2) add(u, null, knot);
  return out;
}
/** 실이 덜어 주는 피해의 몫 */
export function wovenOf(a: ArenaState, who: HeroSt, t: UnitState): number {
  if (away(a, t)) return 0;
  for (const s of a.heroes) {
    if (s.side !== who.side || s.def.key !== 'silla') continue;
    const u = bodyOf(a, s); if (!u || u.hp <= 0 || away(a, u)) continue;
    if (syncing(a, s)) return KNOT.taken;
    const n = s === who ? linked(a, s.side).filter((o) => o.h !== s && d2(o.u.pos, u.pos) < THREAD.r ** 2).length : d2(t.pos, u.pos) < THREAD.r ** 2 ? 1 : 0;
    return THREAD.taken * Math.min(THREAD.max, n);
  }
  return 0;
}
/** 점에서 선분까지 거리의 제곱 */
function gap2(p: Vec2, s: Vec2, e: Vec2): number {
  const dx = e.x - s.x, dy = e.y - s.y, ll = dx * dx + dy * dy, k = ll ? Math.max(0, Math.min(1, ((p.x - s.x) * dx + (p.y - s.y) * dy) / ll)) : 0;
  return (p.x - s.x - dx * k) ** 2 + (p.y - s.y - dy * k) ** 2;
}
/** 번개가 흐르면 그 자리의 적이 맞나. knot 은 매듭이 놓일 (또는 놓인) 자리 */
export function shocked(a: ArenaState, h: HeroSt, t: UnitState, knot: Vec2 | null, wires: Thread[] = threadsOf(a, h)): 'wire' | 'end' | null {
  const u = bodyOf(a, h); if (!u) return null;
  const near = (KNOT.near + t.radius) ** 2;
  if (d2(t.pos, u.pos) < near || knot && d2(t.pos, knot) < near) return 'end';
  const w = (KNOT.w + t.radius) ** 2;
  return wires.some((s) => gap2(t.pos, s.p, s.q) < w) ? 'wire' : null;
}
/** 번개 한 번: 여러 가닥에 걸쳐 있어도 한 번만 다친다 */
function shock(a: ArenaState, h: HeroSt, u: UnitState, dmg: number, knot: Vec2 | null): void {
  const wires = threadsOf(a, h), from: HitFrom = { hero: h.id, uid: u.uid };
  for (const t of [...preyOf(a, h.side)]) {
    if (guarded(a, t)) continue;
    const by = shocked(a, h, t, knot, wires); if (!by) continue;
    if (by === 'wire' && kindOf(a, t) === 'beast' && a.info.get(t.uid)?.rage == null) continue; // 지나가는 실은 잠든 괴수를 깨우지 않는다
    hurt(a, t, dmg, from); emit(a.b, 'spark', t.pos, '#fff0c0', { count: 4, speed: 140, life: 0.25, size: 2.2 });
  }
}
function electrify(a: ArenaState, h: HeroSt): Wire { return (h.wire ??= { knot: null, sync: null, next: a.b.time + KNOT.every, at: a.b.time }); }

/** 고치: 남은 체력의 비율이 가장 낮은 곁의 우리 영웅과 자신 */
export function wrap(a: ArenaState, h: HeroSt, u: UnitState, r: number, mul: number): UnitState[] {
  const mate = linked(a, h.side).filter((o) => o.h !== h && d2(o.u.pos, u.pos) <= r * r).sort((p, q) => p.u.hp / p.u.stats.maxHp - q.u.hp / q.u.stats.maxHp || d2(p.u.pos, u.pos) - d2(q.u.pos, u.pos))[0];
  const out = mate ? [u, mate.u] : [u], hp = flat(h, COCOON.flat + COCOON.up * powLv(h)) * mul;
  for (const v of out) {
    const own = hp * shielded(a, v); a.info.get(v.uid)!.cocoon = { hp: own, max: own, at: a.b.time, until: a.b.time + COCOON.sec };
    emit(a.b, 'ring', v.pos, h.def.color, { life: 0.5, size: 70 }); emit(a.b, 'ember', v.pos, '#fff4d8', { count: 8, speed: 50, life: 0.7, size: 2.4 });
  }
  return out;
}
/** 지금 두른 고치 (없으면 null) */
export const cocoonOf = (a: ArenaState, u: UnitState): NonNullable<UnitInfo['cocoon']> | null => { const c = a.info.get(u.uid)?.cocoon; return c && c.hp > 0 && a.b.time < c.until ? c : null; };
/** 고치가 피해를 대신 받는다. 넘친 피해를 돌려준다 */
export function soak(a: ArenaState, t: UnitState, dmg: number): number {
  const c = cocoonOf(a, t); if (!c) return dmg;
  const cut = Math.min(c.hp, dmg); c.hp -= cut;
  if (c.hp <= 0) { emit(a.b, 'debris', t.pos, '#fff0d0', { count: 10, speed: 150, life: 0.5, size: 2.6 }); emit(a.b, 'ring', t.pos, '#ffe2a0', { life: 0.3, size: 60 }); }
  return dmg - cut;
}
/** 거미줄에 묶였나: 걷거나 뛰어들지 못한다. 공격은 할 수 있다 */
export const rooted = (a: ArenaState, u: UnitState): boolean => a.b.time < (a.info.get(u.uid)?.rootUntil ?? 0);
export function root(a: ArenaState, u: UnitState, sec: number): void {
  const k = kindOf(a, u), i = a.info.get(u.uid); if (!i || k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || guarded(a, u)) return;
  chain(a, u); i.rootUntil = Math.max(i.rootUntil ?? 0, a.b.time + sec * vigor());
}

/* ───────────── 세라프 ───────────── */

/** 한동안 맞지 않아 빨라졌나 */
export const airborne = (a: ArenaState, h: HeroSt): boolean => h.def.key === 'seraph' && a.b.time - h.lastHurt >= AIR.sec;
/** 다음 평타가 센가 (쓰고 나면 다시 4초) */
export const airReady = (a: ArenaState, h: HeroSt): boolean => airborne(a, h) && a.b.time - h.airAt >= AIR.sec;
/** 비행기가 지금 줄의 어디쯤인가 (줄 길이가 1) */
export const flightAt = (f: Flight, now: number): number => f.kind === 'plane' ? (now - f.at - STRAFE.late) / STRAFE.sweep : ((now - f.at - CARRIER.first) / CARRIER.every + 0.5) / CARRIER.n;

/** 드론 한 발: 적 영웅 먼저, 그다음 가까운 적. 건물은 다른 적이 없을 때만 */
function droneShot(a: ArenaState, h: HeroSt, u: UnitState, D: Drones): void {
  let best: UnitState | null = null, top = Infinity;
  for (const t of preyOf(a, h.side)) {
    const l = dist(t.pos, u.pos) - t.radius; if (l > D.r || guarded(a, t) || !seen(a, h.side, t)) continue;
    const k = kindOf(a, t), i = a.info.get(t.uid); if (k === 'beast' && i?.rage == null) continue; // 잠든 괴수는 건드리지 않는다
    const s = l + (k === 'hero' ? 0 : k === 'tower' || k === 'core' ? 2e4 : k === 'husk' || k === 'plant' ? 1e4 : 1e3); if (s < top) { top = s; best = t; }
  }
  if (!best) return;
  D.shot = { at: a.b.time, k: D.n++ % DRONE.n, x: best.pos.x, y: best.pos.y };
  hurt(a, best, D.dmg, { hero: h.id, uid: u.uid }); emit(a.b, 'spark', best.pos, h.def.color, { count: 3, speed: 130, life: 0.22, size: 2 }); if (D.n % 3 === 1) sound(a.b, 'shotLight', u.pos);
}
function tickFlights(a: ArenaState): void {
  const b = a.b, now = b.time;
  for (const f of by(a.flights)) {
    const h = a.heroes[f.hero], from: HitFrom = { hero: f.hero, uid: h.uid }, cx = Math.cos(f.dir), cy = Math.sin(f.dir);
    if (f.kind === 'plane') {
      const front = Math.min(1, flightAt(f, now)) * f.len; if (front < 0 || f.n) continue;
      for (const t of [...preyOf(a, f.side)]) {
        const x = t.pos.x - f.from.x, y = t.pos.y - f.from.y, al = x * cx + y * cy;
        if (f.hit.includes(t.uid) || al < -t.radius || al > front + t.radius || Math.abs(y * cx - x * cy) > f.w / 2 + t.radius) continue;
        f.hit.push(t.uid); hurt(a, t, f.dmg, from); emit(b, 'spark', t.pos, h.def.color, { count: 5, speed: 170, life: 0.28, size: 2.2 });
      }
      emit(b, 'debris', { x: f.from.x + cx * front, y: f.from.y + cy * front }, '#c9b48a', { count: 3, speed: 130, life: 0.4, size: 2.4 });
      if (front >= f.len) f.n = 1;
      continue;
    }
    while (f.n < CARRIER.n && now >= f.at + CARRIER.first + f.n * CARRIER.every - 1e-6) {
      const k = (f.n + 0.5) / CARRIER.n * f.len, p = { x: f.from.x + cx * k, y: f.from.y + cy * k }; f.n++;
      blast(a, f.side, p, f.w / 2, f.dmg, from);
      emit(b, 'flash', p, '#ffe0a0', { life: 0.22, size: f.w }); emit(b, 'ring', p, h.def.color, { life: 0.45, size: f.w });
      for (let j = 0; j < 4; j++) { const w = rand(b) * Math.PI * 2, r = rand(b) * f.w * 0.4, q = { x: p.x + Math.cos(w) * r, y: p.y + Math.sin(w) * r }; emit(b, 'smoke', q, '#6a5a4a', { count: 2, speed: 50, life: 0.9, size: 13 }); emit(b, 'debris', q, '#ffb35a', { count: 3, speed: 200, life: 0.5, size: 2.8 }); }
      sound(b, 'boomSmall', p); b.shake = Math.max(b.shake, 0.18);
    }
  }
  if (a.flights.length) a.flights = a.flights.filter((f) => now < f.until);
}

/* ───────────── 오드라 ───────────── */

export const mouthsOf = (a: ArenaState, h: HeroSt): Mouth[] => a.mouths.filter((m) => m.hero === h.id && a.b.time < m.until);
/** 굴의 품에 들어 있나 */
export const hugged = (a: ArenaState, h: HeroSt, u: UnitState): boolean => a.mouths.some((m) => m.hero === h.id && a.b.time < m.until && d2(m.pos, u.pos) < DEN.r ** 2);
/** 지하 갱도가 닿는 곳: 입구 곁에서 다른 입구 쪽을 겨누면 그 입구까지, 아니면 겨눈 자리로 */
export function tunnelTo(a: ArenaState, h: HeroSt, u: UnitState, raw: Vec2, range: number): { to: Vec2; mouth: Mouth | null } {
  const len = dist(raw, u.pos), dir = len < 1 ? u.facing : Math.atan2(raw.y - u.pos.y, raw.x - u.pos.x);
  if (hugged(a, h, u)) {
    let best: Mouth | null = null, top = Infinity;
    for (const m of mouthsOf(a, h)) {
      const l = dist(m.pos, u.pos); if (l < DEN.r) continue; // 이미 곁에 있는 입구
      const off = dist(raw, m.pos), w = Math.atan2(m.pos.y - u.pos.y, m.pos.x - u.pos.x) - dir, turn = Math.abs(Math.atan2(Math.sin(w), Math.cos(w)));
      // 겨눈 자리가 입구 곁이거나, 끝까지 밀어 그 입구 쪽을 가리켰을 때
      const s = off <= MOUTH.pick ? off : len >= range * 0.85 && l > range && turn < 0.35 ? 1000 + turn * 1000 : Infinity;
      if (s < top) { top = s; best = m; }
    }
    if (best) return { to: { ...best.pos }, mouth: best };
  }
  const far = Math.min(len, range);
  return { to: openSpot({ x: u.pos.x + Math.cos(dir) * far, y: u.pos.y + Math.sin(dir) * far }, u.pos), mouth: null };
}
/** 짧게 눌렀을 때: 닿는 적 영웅이 없으면, 가려는 쪽(서 있으면 보는 쪽)의 입구로 건너간다. 갈 입구가 없으면 null */
export function tunnelAim(a: ArenaState, h: HeroSt, u: UnitState, range: number): Vec2 | null {
  if (!hugged(a, h, u) || a.heroes.some((o) => { const v = o.side !== h.side ? bodyOf(a, o) : null; return v && !guarded(a, v) && seen(a, h.side, v) && d2(v.pos, u.pos) < range * range; })) return null;
  const dir = Math.hypot(h.move.x, h.move.y) > 0.08 ? Math.atan2(h.move.y, h.move.x) : u.facing; let best: Vec2 | null = null, top = 1.1;
  for (const m of mouthsOf(a, h)) { if (d2(m.pos, u.pos) < DEN.r ** 2) continue; const w = Math.atan2(m.pos.y - u.pos.y, m.pos.x - u.pos.x) - dir, turn = Math.abs(Math.atan2(Math.sin(w), Math.cos(w))); if (turn < top) { top = turn; best = { ...m.pos }; } }
  return best;
}
/** 컴퓨터가 달아날 때: 본진에 훨씬 가까운 내 입구 */
export function wayHome(a: ArenaState, h: HeroSt, u: UnitState): Vec2 | null {
  if (!hugged(a, h, u)) return null;
  const c = HAVEN_POS[h.side], now = dist(u.pos, c), m = mouthsOf(a, h).filter((q) => dist(q.pos, u.pos) >= DEN.r && dist(q.pos, c) < now - 200).sort((p, q) => d2(p.pos, c) - d2(q.pos, c))[0];
  return m ? { ...m.pos } : null;
}
export function openMouth(a: ArenaState, h: HeroSt, at: Vec2, big: boolean): Mouth {
  const now = a.b.time;
  if (!big) {
    const small = mouthsOf(a, h).filter((m) => !m.big).sort((p, q) => p.at - q.at), had = small.find((m) => d2(m.pos, at) < MOUTH.near ** 2);
    if (had) { had.until = now + MOUTH.sec; had.trod = 0; return had; } // 바로 곁의 입구는 다시 다져 쓴다
    if (small.length >= MOUTH.max) { const old = small[0]; a.mouths = a.mouths.filter((m) => m !== old); emit(a.b, 'smoke', old.pos, SOIL, { count: 6, speed: 40, life: 0.9, size: 12 }); }
  }
  const m: Mouth = { id: a.b.nextId++, hero: h.id, side: h.side, pos: { ...at }, r: big ? MOUTH.bigR : MOUTH.r, at: now, until: now + (big ? MOUTH.big : MOUTH.sec), big, trod: 0 };
  a.mouths.push(m); return m;
}
/** 굴 증식: 가까운 입구부터 두 마리씩 */
export function breed(a: ArenaState, h: HeroSt, u: UnitState): UnitState[] {
  const alive = a.b.units.filter((v) => { const i = a.info.get(v.uid); return v.hp > 0 && v.defId === 'odr_worm' && i?.hero === h.id; }).length, out: UnitState[] = [];
  const holes = mouthsOf(a, h).sort((p, q) => d2(p.pos, u.pos) - d2(q.pos, u.pos)).map((m) => m.pos); if (!holes.length) holes.push(u.pos);
  for (const p of holes) for (let k = 0; k < WORM.n && alive + out.length < WORM.max; k++) {
    const w = rand(a.b) * Math.PI + k * Math.PI, at = openSpot({ x: p.x + Math.cos(w) * 32, y: p.y + Math.sin(w) * 32 }, p);
    const v = addUnit(a, 'odr_worm', h.side, h.side === 'player' ? 'allyAI' : 'enemyAI', at, { kind: 'larva', hero: h.id, armor: 5, xp: 0, gold: 0, splash: 0 },
      { hp: flat(h, WORM.hp + WORM.hpUp * powLv(h)), atk: flat(h, WORM.atk + WORM.atkUp * powLv(h)), cd: 0.55, range: 90, speed: 150, body: 8 });
    v.expireAt = a.b.time + WORM.sec; out.push(v);
    emit(a.b, 'debris', at, SOIL, { count: 8, speed: 130, life: 0.6, size: 3 });
  }
  return out;
}
function dig(a: ArenaState, h: HeroSt, u: UnitState, to: Vec2, sec: number, D: number, size: number, mouth: Mouth | null, big: boolean): void {
  const b = a.b, now = b.time, land = now + sec;
  h.trip = { art: art(), kind: 'dig', at: now, land, from: { ...u.pos }, to: { ...to }, dmg: D, size, mouth: mouth?.id ?? null, big }; u.invulnUntil = land + 0.05;
  a.props.push({ kind: 'mound', uid: u.uid, pos: { ...u.pos }, at: now + 0.12, until: land - 0.05, size: 1, seed: rand(b), color: h.def.color });
  emit(b, 'debris', u.pos, SOIL, { count: 14, speed: 160, life: 0.7, size: 3.5 }); emit(b, 'smoke', u.pos, '#5c4a3c', { count: 5, speed: 50, life: 0.9, size: 12 });
}

/* ───────────── 스킬 ───────────── */

/** 세 영웅의 스킬. raw 는 거리로 당기기 전에 노린 자리, mul 은 아이템과 괴수의 힘 */
export function useLink(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, raw: Vec2, dir: number, D: number, mul: number): boolean {
  const b = a.b, now = b.time, col = h.def.color;
  switch (sk.id) {
    case 'web':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: WEB.late }, p, dir, sk.icon, { dmg: D, root: WEB.root }).plain = true;
      a.webs.push({ id: b.nextId++, side: h.side, pos: { ...p }, r: sk.size, at: now + WEB.late, until: now + WEB.late + WEB.root * vigor() + 0.4 });
      return true;
    case 'threads': electrify(a, h).knot = { x: u.pos.x, y: u.pos.y, at: now, until: now + KNOT.sec, dmg: D, art: art() }; emit(b, 'ring', u.pos, col, { life: 0.5, size: KNOT.near * 2 }); emit(b, 'flash', u.pos, '#fff4d0', { life: 0.2, size: 80 }); return true;
    case 'cocoon': wrap(a, h, u, sk.range, mul); return true;
    case 'sync':
      electrify(a, h).sync = { at: now, until: now + KNOT.sync, dmg: D, art: art() };
      for (const o of linked(a, h.side)) { emit(b, 'ring', o.u.pos, col, { life: 0.9, size: 110 }); emit(b, 'ember', o.u.pos, '#fff4d0', { count: 10, speed: 80, life: 0.9, size: 2.8 }); }
      emit(b, 'flash', u.pos, '#fff4d0', { life: 0.3, size: 160 }); return true;
    case 'strafe': a.flights.push({ id: b.nextId++, art: art(), kind: 'plane', hero: h.id, side: h.side, from: { ...u.pos }, dir, len: sk.range, w: sk.size, dmg: D, at: now, until: now + STRAFE.late + STRAFE.sweep + 0.5, n: 0, hit: [] }); return true;
    case 'drones': h.drones = { art: art(), at: now, until: now + DRONE.sec, next: now + DRONE.every, n: 0, dmg: D, r: sk.size, shot: null }; emit(b, 'ring', u.pos, col, { life: 0.5, size: 80 }); return true;
    case 'climb': {
      const to = openSpot(p, u.pos), land = now + CLIMB.air;
      h.trip = { art: art(), kind: 'climb', at: now, land, from: { ...u.pos }, to, dmg: D, size: sk.size, mouth: null, big: false };
      u.invulnUntil = land + 0.05; u.diveFrom = { ...u.pos }; u.diveTo = { ...to }; u.diveAt = now; u.diveLand = land; u.diveH = CLIMB.high;
      emit(b, 'smoke', u.pos, '#d8d2c4', { count: 8, speed: 90, life: 0.7, size: 11 }); emit(b, 'ring', to, col, { life: CLIMB.air, size: sk.size * 2 }); sound(b, 'thrust', u.pos);
      return true;
    }
    case 'carrier': a.flights.push({ id: b.nextId++, art: art(), kind: 'carrier', hero: h.id, side: h.side, from: { ...u.pos }, dir, len: sk.range, w: sk.size, dmg: D, at: now, until: now + CARRIER.sec, n: 0, hit: [] }); return true;
    case 'quake':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: QUAKE.late }, p, dir, sk.icon, { dmg: D, stun: QUAKE.daze }).plain = true;
      for (let k = 0; k < 6; k++) { const w = k * 1.047 + dir; emit(b, 'debris', { x: p.x + Math.cos(w) * sk.size * 0.6, y: p.y + Math.sin(w) * sk.size * 0.6 }, SOIL, { count: 4, speed: 120, life: 0.7, size: 3.2 }); }
      return true;
    case 'tunnel': { const t = tunnelTo(a, h, u, raw, sk.range); dig(a, h, u, t.to, t.mouth ? DIG.far : DIG.near, D, sk.size, t.mouth, false); return true; }
    case 'worms': breed(a, h, u); emit(b, 'ring', u.pos, col, { life: 0.5, size: 70 }); return true;
    case 'collapse': {
      const to = openSpot(p, u.pos);
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: DIG.fall }, p, dir, sk.icon, { dmg: D, stun: COLLAPSE.daze }).plain = true;
      dig(a, h, u, to, DIG.fall, 0, sk.size, null, true); b.shake = Math.max(b.shake, 0.25);
      return true;
    }
  }
  return false;
}

/** 솟거나 내려앉는 순간 */
function arrive(a: ArenaState, h: HeroSt, u: UnitState, t: Trip): void {
  const b = a.b, from: HitFrom = { hero: h.id, uid: u.uid };
  h.trip = null; u.pos = { ...t.to }; u.recoil = 1; u.invulnUntil = undefined;
  if (t.kind === 'climb') {
    u.diveH = undefined; blast(a, u.side, t.to, t.size, t.dmg, from); boost(a, h, 'climb', CLIMB.sec, { aspd: CLIMB.aspd });
    emit(b, 'ring', t.to, h.def.color, { life: 0.45, size: t.size * 2 }); emit(b, 'smoke', t.to, '#d8d2c4', { count: 6, speed: 80, life: 0.6, size: 10 }); sound(b, 'baseHit', t.to);
    return;
  }
  if (t.dmg) blast(a, u.side, t.to, t.size, t.dmg, from);
  const had = t.mouth !== null ? a.mouths.find((m) => m.id === t.mouth) : null;
  if (!had) openMouth(a, h, t.to, t.big); // 건너가는 사이에 닫힌 입구는 새로 뚫고 나온다
  emit(b, 'debris', t.to, SOIL, { count: t.big ? 30 : 18, speed: t.big ? 340 : 230, life: 0.9, size: 4 }); emit(b, 'smoke', t.to, '#5c4a3c', { count: t.big ? 12 : 6, speed: 70, life: 1, size: 14 }); emit(b, 'ring', t.to, h.def.color, { life: 0.45, size: t.size * 2 });
  sound(b, t.big ? 'boomBig' : 'boomSmall', t.to); b.shake = Math.max(b.shake, t.big ? 0.5 : h.me ? 0.15 : 0);
}
/** 쓰러지면 몸에 딸린 것이 모두 사라진다. 굴 입구와 이미 뜬 비행기는 남는다 */
export function clearLinks(h: HeroSt): void { h.wire = null; h.drones = null; h.trip = null; h.airAt = -99; }

/** 물리 한 번마다: 옮겨 가는 몸, 번개, 드론, 비행기, 굴 입구 */
export function tickLinks(a: ArenaState): void {
  const now = a.b.time;
  for (const h of acts(a.heroes)) {
    const k = h.def.key; if (k !== 'silla' && k !== 'seraph' && k !== 'odra') continue;
    const u = bodyOf(a, h); if (!u || u.hp <= 0) continue;
    const t = h.trip;
    if (t && now >= t.land) { enter(t.art); arrive(a, h, u, t); enter(); }
    else if (t?.kind === 'dig') { const q = Math.max(0, Math.min(1, (now - t.at - 0.1) / Math.max(0.1, t.land - t.at - 0.2))), e = q * q * (3 - 2 * q); u.pos = { x: t.from.x + (t.to.x - t.from.x) * e, y: t.from.y + (t.to.y - t.from.y) * e }; }
    const w = h.wire;
    if (w) {
      if (now >= w.next) {
        const live = [w.knot, w.sync].filter((c) => !!c && c.until >= w.next - 1e-6), dmg = Math.max(0, ...live.map((c) => c!.dmg));
        w.next += KNOT.every; w.at = now;
        if (dmg > 0) { enter(live.find((c) => c!.dmg === dmg)?.art); shock(a, h, u, dmg, w.knot && live.includes(w.knot) ? w.knot : null); enter(); }
      }
      if (w.knot && now >= w.knot.until && w.next > w.knot.until + 1e-6) w.knot = null;
      if (w.sync && now >= w.sync.until && w.next > w.sync.until + 1e-6) w.sync = null;
      if (!w.knot && !w.sync) h.wire = null;
    }
    const D = h.drones;
    if (D) { if (now >= D.next) { D.next += DRONE.every; enter(D.art); droneShot(a, h, u, D); enter(); } if (now >= D.until && D.next > D.until + 1e-6) h.drones = null; }
    if (k === 'odra' && hugged(a, h, u)) heal(a, u, u.stats.maxHp * DEN.heal * STEP);
  }
  if (a.flights.length) tickFlights(a);
  if (a.webs.length) a.webs = a.webs.filter((w) => now < w.until);
  if (!a.mouths.length) return;
  for (const m of a.mouths) {
    if (m.big) continue;
    const h = a.heroes[m.hero], mom = bodyOf(a, h);
    const trod = !(mom && d2(mom.pos, m.pos) < DEN.r ** 2) && a.heroes.some((o) => { const v = o.side !== m.side ? bodyOf(a, o) : null; return !!v && v.hp > 0 && !guarded(a, v) && d2(v.pos, m.pos) < (MOUTH.tread + v.radius) ** 2; });
    m.trod = trod ? m.trod + STEP : 0;
    if (m.trod >= MOUTH.shut) { m.until = 0; emit(a.b, 'smoke', m.pos, SOIL, { count: 8, speed: 50, life: 0.9, size: 13 }); sound(a.b, 'baseHit', m.pos); }
  }
  a.mouths = a.mouths.filter((m) => now < m.until);
}
