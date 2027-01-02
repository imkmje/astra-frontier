/**
 * 린네아·마렌·마그나의 규칙.
 * 린네아: 서리 숨결, 해빙의 숨결, 빙하 감옥, 얼음 성소, 적을 들이지 않는 얼음 성채. 마렌: 물장구 박자, 물대포, 큰 물결, 물보라 샘, 격류. 마그나: 몸에 붙는 쇳조각, 자기장 덫, 고철 낙하, 거대 자석, 역극성.
 * 땅에 남거나 곧 일어날 것은 모두 a.tides 에 둔다. 그림은 tidefx.ts. 때를 정하는 수는 영웅 모형의 몸짓(hero/linnea.ts 따위)에 맞춘 것이다.
 * 편 것은 그 영웅이 쓰러지거나 판이 끝나면 모두 사라진다 (gone 이 적히면 효과는 멎고, 그림만 잠깐 스러진다).
 */
import { art, by, acts } from './diary';
import { vigor } from './grade';
import { STEP } from '../engine/simulation';
import { emit, sound } from '../engine/fx';
import type { ProjectileState, Side, UnitState, Vec2 } from '../engine/types';
import { feared, helpless } from './dread';
import { freeze } from './elements';
import type { ArenaSkill } from './heroes';
import { clearPath, rooted } from './links';
import { push } from './moves';
import { isRisen } from './risen';
import { blast, bodyOf, boost, d2, dist, guarded, heal, hurt, inSky, kindOf, preyOf, slow, stun, unitOf, type ArenaState, type HeroSt, type HitFrom, type UnitInfo } from './rules';

/** 서리 숨결: 닿는 거리 · 1초에 되찾는 최대 체력 · 덜 받는 피해 */
export const BREATH = { r: 260, heal: 0.003, taken: 0.06 };
export const THAW = { late: 0.42, heal: 0.08 };
export const JAIL = { late: 0.45, sec: 1, slow: 0.35, slowFor: 2 };
export const SANCTUM = { late: 0.6, sec: 6, taken: 0.15, heal: 0.015, slow: 0.2, freeze: 1 };
/** 얼음 성채: 벽이 솟기 시작하는 때 · 다 닫히기까지 · 버티는 시간 · 되찾는 체력 */
export const RAMPART = { late: 0.86, rise: 0.44, sec: 6, heal: 0.15 };
/** 물장구 박자: 빨라지는 시간과 만큼 · 다음 평타가 더 주는 피해 · 밀어내는 거리 */
export const BEAT = { sec: 3, speed: 0.2, dmg: 0.35, push: 40 };
/** 물대포: 뿜기 시작하는 때 · 뿜는 시간 · 다시 다치기까지 · 1초에 밀리는 거리 */
export const JET = { late: 0.25, sec: 1, every: 0.2, push: 80 };
/** 큰 물결: 나아가기 시작하는 때 · 걸리는 시간 · 앞뒤로 닿는 거리 */
export const WAVE = { late: 0.14, sec: 0.48, reach: 44 };
export const SPRING = { late: 0.45, sec: 6, every: 2, speed: 0.2, aspd: 0.2, push: 70 };
/** 격류: 1초에 끌려가는 거리 · 마지막 물기둥의 반지름과 피해, 튕겨 내는 거리 */
export const WHIRL = { late: 0.8, sec: 4, every: 0.5, slow: 0.4, pull: 75, core: 90, last: 140, push: 150 };
/** 고물상 장부: 거두는 거리 · 한도 · 하나마다 덜 받는 피해 · 날아와 붙는 시간 · 병사와 괴수, 영웅이 남기는 수 */
export const LEDGER = { r: 300, max: 6, taken: 0.02, fly: 0.6, small: 1, hero: 3 };
export const FIELD = { late: 0.42, sec: 4, every: 0.5, slow: 0.45, hold: 0.6 };
/** 고철 낙하: 덩이마다 땅에 닿는 때 · 덩이 하나의 반지름 · 떨어지는 시간(그림) · 자기장 안에서 더 주는 피해 */
export const LUMP = { at: [0.5, 0.75, 1, 1.25], r: 62, fall: 0.42, more: 0.3 };
/** 거대 자석: 끌기 시작하는 때 · 내리치는 때 · 1초에 끌리는 거리 · 기절 */
export const TUG = { late: 0.35, hit: 0.95, speed: 460, stun: 0.5 };
/** 역극성: 자석이 박히는 때 · 묶어 두는 시간 · 1초에 끌리는 거리 · 튕겨 내는 거리 */
export const POLE = { late: 0.5, hold: 1.5, speed: 520, push: 160 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const EBB = 1.6;

export type TideKind = 'thaw' | 'jail' | 'sanctum' | 'rampart' | 'jet' | 'wave' | 'spring' | 'whirl' | 'field' | 'lumps' | 'tug' | 'pole' | 'splash';
export interface Tide {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: TideKind; hero: number; side: Side; pos: Vec2; r: number; dmg: number; from: Vec2; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수 */ n: number; /** 갑자기 치워진 때 */ gone: number;
  /** 붙잡은 적: uid 와 그때 */ met: Map<number, number>;
  /** 맞은 자리와 때 (그림만). dir 는 막아 낸 탄이 닿은 쪽 */ hits: Array<{ at: number; x: number; y: number; dir: number }>;
  /** 덩이가 떨어질 자리와 자기장에 이끌렸는지 */ spots: Array<{ x: number; y: number; hot: boolean }>;
}
export interface HeroTide {
  /** 마렌: 다음 평타가 물살을 일으키나 · 물살을 실어 보낸 상대 */ surge: boolean; struck: number | null;
  /** 마그나: 붙은 쇳조각 · 날아오는 중인 쇳조각(그림만) */ scrap: number; flying: Array<{ at: number; from: Vec2 }>;
}
export const newTide = (): HeroTide => ({ surge: false, struck: null, scrap: 0, flying: [] });

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
/** 지금 효과를 내고 있나 */
export const flowing = (a: ArenaState, p: Tide): boolean => !p.gone && due(a, p.at) && a.b.time < p.until - 1e-6;
/** 밀리지도 묶이지도 않는 것 */
const rock = (a: ArenaState, t: UnitState): boolean => { const k = kindOf(a, t); return k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor'; };
/** 잠든 괴수: 피해를 주지 않는 것으로는 깨우지도 묶지도 않는다 */
const asleep = (a: ArenaState, t: UnitState): boolean => kindOf(a, t) === 'beast' && a.info.get(t.uid)?.rage == null;
/** 물살과 자석에 끌려다니는 것: 영웅과 병사, 불러낸 것. 건물과 괴수는 꿈쩍하지 않는다 */
const light = (a: ArenaState, t: UnitState): boolean => !rock(a, t) && kindOf(a, t) !== 'beast' && !isRisen(a.info.get(t.uid)) && !guarded(a, t);
const within = (t: UnitState, p: Vec2, r: number): boolean => d2(t.pos, p) <= (r + t.radius) ** 2;
/** 조금씩 옮긴다. 바위와 물가에서는 멈춘다 */
function shift(t: UnitState, dx: number, dy: number): boolean { const p = { x: t.pos.x + dx, y: t.pos.y + dy }; if (!clearPath(p)) return false; t.pos = p; return true; }
/** 한 걸음만큼 자리로 끈다. rest 까지만 다가간다 */
function draw(t: UnitState, to: Vec2, speed: number, rest: number): void { const l = dist(t.pos, to), k = Math.min(speed * STEP, l - rest); if (k > 0) shift(t, (to.x - t.pos.x) / l * k, (to.y - t.pos.y) / l * k); }
/** 바깥으로 민다 (한가운데 있으면 dir 쪽으로) */
const fling = (a: ArenaState, t: UnitState, at: Vec2, dir: number, by: number): void => { if (light(a, t)) push(a, t, d2(t.pos, at) < 9 ? { x: t.pos.x - Math.cos(dir), y: t.pos.y - Math.sin(dir) } : at, by); };
const mark = (a: ArenaState, p: Tide, at: Vec2, dir = 0): void => { if (p.hits.length > 15) p.hits.shift(); p.hits.push({ at: a.b.time, x: at.x, y: at.y, dir }); };
const allies = (a: ArenaState, side: Side, at: Vec2, r: number, each: (h: HeroSt, v: UnitState) => void): void => { for (const h of a.heroes) { const v = h.side === side ? bodyOf(a, h) : null; if (v && v.hp > 0 && d2(v.pos, at) <= r * r) each(h, v); } };

/* ───────────── 린네아 ───────────── */

/** 서리 숨결과 얼음 성소, 몸에 붙은 쇳조각이 줄여 주는 피해 (서로 곱으로 겹친다) */
export function tideMul(a: ArenaState, who: HeroSt, u: UnitState): number {
  let k = 1 - LEDGER.taken * who.tide.scrap;
  for (const h of a.heroes) { if (h.def.key !== 'linnea' || h.side !== who.side) continue; const v = h === who ? u : bodyOf(a, h); if (v && d2(v.pos, u.pos) <= BREATH.r ** 2) { k *= 1 - BREATH.taken; break; } }
  if (a.tides.length && sheltered(a, who.side, u.pos)) k *= 1 - SANCTUM.taken; return k;
}
export const sheltered = (a: ArenaState, side: Side, at: Vec2): boolean => a.tides.some((p) => p.kind === 'sanctum' && p.side === side && flowing(a, p) && d2(p.pos, at) <= p.r ** 2);
/** 이 편이 세워 둔 얼음 성채 */
export const rampartsOf = (a: ArenaState, side: Side): Tide[] => a.tides.filter((p) => p.kind === 'rampart' && p.side === side && flowing(a, p));
/** 느려짐을 푼다. 묶인 것은 풀지 못한다 */
const unslow = (a: ArenaState, v: UnitState): void => { if (a.b.time < v.slowUntil && v.slowFactor > 0) { v.slowUntil = 0; v.slowFactor = 1; } };
/** 성벽 밖으로 내보낸다. 바로 바깥이 바위면 벽을 따라 가장 가까운 트인 자리로. 나갈 데가 없으면 그대로 둔다 */
function expel(p: Tide, t: UnitState): boolean {
  const w = d2(t.pos, p.pos) < 1 ? p.dir : Math.atan2(t.pos.y - p.pos.y, t.pos.x - p.pos.x);
  for (let k = 0; k < 25; k++) { const v = w + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.26; for (const more of [6, 26, 50]) { const l = p.r + t.radius + more, q = { x: p.pos.x + Math.cos(v) * l, y: p.pos.y + Math.sin(v) * l }; if (clearPath(q)) { t.pos = q; return true; } } }
  return false;
}
/** 성채 안에 든 적을 되돌려 보낸다. 하늘에 떠 있는 동안은 두었다가 내려앉으면 내보낸다. 괴수와 건물은 그대로 둔다 */
function bar(a: ArenaState, p: Tide): void {
  for (const t of a.b.units) {
    if (t.side === p.side || t.hp <= 0 || p.met.has(t.uid) || d2(t.pos, p.pos) >= (p.r + t.radius) ** 2 || !light(a, t)) continue;
    if (!expel(p, t)) p.met.set(t.uid, a.b.time); // 갇히지 않게 그대로 지나가게 둔다
  }
}
/** 밖에서 안으로 든 탄을 막는다. 포탑과 본진의 불덩이는 막지 못한다 (로건의 방벽과 같다) */
export function rampStops(a: ArenaState, p: ProjectileState, to: Vec2): boolean {
  if (!a.tides.length) return false; const k = a.info.get(p.ownerUid)?.kind; if (k === 'tower' || k === 'core') return false;
  const from = p.trail.length ? p.pos : unitOf(a, p.ownerUid)?.pos ?? p.pos, dx = to.x - from.x, dy = to.y - from.y, ll = dx * dx + dy * dy || 1;
  for (const w of a.tides) {
    if (w.kind !== 'rampart' || w.side === p.side || !flowing(a, w)) continue;
    const fx = from.x - w.pos.x, fy = from.y - w.pos.y, c = fx * fx + fy * fy - w.r * w.r, m = fx * dx + fy * dy, q = m * m - ll * c; if (c <= 0 || m >= 0 || q <= 0) continue; const s = (-m - Math.sqrt(q)) / ll; if (s < 0 || s > 1) continue;
    p.pos = { x: from.x + dx * s, y: from.y + dy * s }; p.target = { ...p.pos }; p.impacted = true; p.progress = 1; const dir = Math.atan2(p.pos.y - w.pos.y, p.pos.x - w.pos.x);
    mark(a, w, p.pos, dir); emit(a.b, 'debris', p.pos, '#dff4ff', { count: 5, speed: 120, life: 0.4, size: 2.4, dir, spread: 1.4 }); sound(a.b, 'shotShard', p.pos); return true;
  }
  return false;
}

/* ───────────── 마렌 ───────────── */

/** 물장구 박자: 아껴 둔 물살을 이번 평타에 싣는다 */
export function surge(h: HeroSt, t: UnitState): number { if (h.def.key !== 'maren') return 1; h.tide.struck = h.tide.surge ? t.uid : null; if (!h.tide.surge) return 1; h.tide.surge = false; return 1 + BEAT.dmg; }
/** 물살을 실은 평타가 닿으면 밀어낸다 */
export function splashed(a: ArenaState, h: HeroSt, t: UnitState): void {
  if (h.def.key !== 'maren' || h.tide.struck !== t.uid) return; h.tide.struck = null; const u = bodyOf(a, h); if (!u || t.hp <= 0) return;
  const dir = Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x); make(a, h, 'splash', t.pos, 34, 0, dir, u.pos, 0, 0.5); if (!asleep(a, t)) fling(a, t, u.pos, dir, BEAT.push);
}
/** 물줄기에 닿아 있나 */
export const soaked = (p: Tide, at: Vec2, wide: number): boolean => { const cx = Math.cos(p.dir), cy = Math.sin(p.dir), x = at.x - p.pos.x, y = at.y - p.pos.y, l = x * cx + y * cy; return l > -4 && l < p.r && Math.abs(y * cx - x * cy) <= wide; };
/** 뿜거나 물결을 타는 동안: 평타를 치지 않고 제 걸음으로 움직이지 않는다 */
export const streaming = (a: ArenaState, h: HeroSt): boolean => a.tides.some((p) => p.hero === h.id && (p.kind === 'jet' || p.kind === 'wave') && !p.gone && a.b.time < p.until - 1e-6);
const stop = (a: ArenaState, p: Tide, h: HeroSt): void => { p.gone = a.b.time; h.holdUntil = 0; };

/* ───────────── 마그나 ───────────── */

/** 곁에서 쓰러진 적의 쇳조각이 붙는다. 불러낸 것에게서는 나오지 않는다 */
export function tideFell(a: ArenaState, t: UnitState, i: UnitInfo): void {
  const k = i.kind; if (i.thrall || k !== 'melee' && k !== 'ranged' && k !== 'siege' && k !== 'beast' && k !== 'hero') return;
  for (const h of a.heroes) {
    if (h.def.key !== 'magna' || k !== 'beast' && t.side === h.side) continue; const u = bodyOf(a, h), S = h.tide; if (!u || u === t || d2(u.pos, t.pos) > LEDGER.r ** 2) continue;
    for (let n = 0; n < (k === 'hero' ? LEDGER.hero : LEDGER.small) && S.scrap < LEDGER.max; n++) { S.scrap++; S.flying.push({ at: a.b.time + n * 0.1, from: { ...t.pos } }); }
  }
}
/** 이 영웅의 자기장 안인가 */
const magnetic = (a: ArenaState, hero: number, at: Vec2): boolean => a.tides.some((p) => p.kind === 'field' && p.hero === hero && flowing(a, p) && d2(p.pos, at) <= p.r ** 2);

/* ───────────── 스킬 ───────────── */

const make = (a: ArenaState, h: HeroSt, kind: TideKind, pos: Vec2, r: number, dmg: number, dir: number, from: Vec2, late: number, sec: number): Tide => {
  const now = a.b.time, e: Tide = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, r, dmg, from: { ...from }, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, met: new Map(), hits: [], spots: [] }; a.tides.push(e); return e;
};
export function useTide(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number, mul: number): void {
  const now = a.b.time, put = (kind: TideKind, pos: Vec2, r: number, late: number, sec: number) => make(a, h, kind, pos, r, D, dir, u.pos, late, sec);
  if (h.def.key === 'maren') { for (const q of a.tides) if (q.hero === h.id && (q.kind === 'jet' || q.kind === 'wave') && !q.gone && now < q.until) stop(a, q, h); h.tide.surge = true; boost(a, h, 'beat', BEAT.sec, { speed: BEAT.speed }); }
  switch (sk.id) {
    case 'thawbreath': put('thaw', p, sk.size, THAW.late, 0.02); break;
    case 'glacierjail': put('jail', p, sk.size, JAIL.late, JAIL.sec * vigor()); break;
    case 'icesanctum': put('sanctum', p, sk.size, SANCTUM.late, SANCTUM.sec * vigor()); break;
    case 'icecitadel': put('rampart', p, sk.size, RAMPART.late, RAMPART.sec); break;
    case 'waterjet': put('jet', u.pos, sk.range, JET.late, JET.sec); h.holdUntil = now + JET.late + JET.sec; break;
    case 'bigwave': put('wave', u.pos, sk.size, WAVE.late, WAVE.sec); h.holdUntil = now + WAVE.late + WAVE.sec; break;
    case 'sprayspring': put('spring', p, sk.size, SPRING.late, SPRING.sec); break;
    case 'torrent': put('whirl', p, sk.size, WHIRL.late, WHIRL.sec).spots.push({ x: WHIRL.last * mul, y: 0, hot: false }); break;
    case 'magnetfield': put('field', p, sk.size, FIELD.late, FIELD.sec); break;
    case 'scrapdrop': { const e = put('lumps', p, sk.size, LUMP.at[0], LUMP.at[LUMP.at.length - 1] - LUMP.at[0] + 0.02); for (let k = 0; k < LUMP.at.length; k++) { const w = dir + 0.6 + k * Math.PI * 2 / 3, l = k ? sk.size - LUMP.r : 0; e.spots.push({ x: p.x + Math.cos(w) * l, y: p.y + Math.sin(w) * l, hot: false }); } break; }
    case 'greatmagnet': put('tug', u.pos, sk.range, TUG.late, TUG.hit - TUG.late + 0.02); h.holdUntil = now + TUG.hit; break;
    case 'polarity': put('pole', p, sk.size, POLE.late, POLE.hold + 0.02); break;
  }
}
/** 이 파일이 맡는 스킬 */
export const TIDES: ReadonlySet<string> = new Set(['thawbreath', 'glacierjail', 'icesanctum', 'icecitadel', 'waterjet', 'bigwave', 'sprayspring', 'torrent', 'magnetfield', 'scrapdrop', 'greatmagnet', 'polarity']);
/** 쓰러지거나 자리를 새로 잡으면 이 영웅이 편 것이 모두 사라진다 */
export function clearTide(a: ArenaState, h: HeroSt): void {
  for (const p of a.tides) if (p.hero === h.id && !p.gone && a.b.time < p.until) { p.gone = a.b.time; if (p.kind === 'jet' || p.kind === 'wave' || p.kind === 'tug') h.holdUntil = 0; }
  h.tide = newTide();
}

/** 물리 한 번마다 */
export function tickTide(a: ArenaState): void {
  const b = a.b, now = b.time;
  if (!a.winner) for (const h of acts(a.heroes)) {
    if (h.tide.flying.length) h.tide.flying = h.tide.flying.filter((s) => now < s.at + LEDGER.fly);
    if (h.def.key !== 'linnea') continue; const u = bodyOf(a, h); if (u) allies(a, h.side, u.pos, BREATH.r, (_o, v) => { if (v.hp < v.stats.maxHp) heal(a, v, v.stats.maxHp * BREATH.heal * STEP); });
  }
  if (!a.tides.length) return;
  for (const p of by(a.tides)) { if (a.winner && !p.gone && now < p.until) p.gone = now; if (!p.gone && due(a, p.at)) step(a, p); }
  // 다른 스킬에 끌리거나 밀린 뒤에 벽 밖으로 내보낸다
  for (const p of a.tides) if (p.kind === 'rampart' && flowing(a, p)) bar(a, p);
  a.tides = a.tides.filter((p) => now < (p.gone || p.until) + EBB);
}
function step(a: ArenaState, p: Tide): void {
  const b = a.b, now = b.time, h = a.heroes[p.hero], u = bodyOf(a, h), from: HitFrom = { hero: p.hero, uid: h.uid }, live = now < p.until - 1e-6, sk = h.def.skills, foes = () => [...preyOf(a, p.side)];
  switch (p.kind) {
    case 'thaw': if (!p.n++) { allies(a, p.side, p.pos, p.r, (_o, v) => { heal(a, v, v.stats.maxHp * THAW.heal); unslow(a, v); mark(a, p, v.pos); }); blast(a, p.side, p.pos, p.r, p.dmg, from); } break;
    case 'jail':
      if (!p.n) { p.n = 1; b.shake = Math.max(b.shake, 0.2); blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { freeze(a, t, JAIL.sec); p.met.set(t.uid, now); }); }
      if (!live && p.n < 2) { p.n = 2; for (const uid of p.met.keys()) { const t = unitOf(a, uid); if (t && !guarded(a, t)) slow(a, t, JAIL.slow, JAIL.slowFor); } } break;
    case 'sanctum':
      if (live) { allies(a, p.side, p.pos, p.r, (_o, v) => { if (v.hp < v.stats.maxHp) heal(a, v, v.stats.maxHp * SANCTUM.heal * STEP); }); for (const t of foes()) if (within(t, p.pos, p.r) && !asleep(a, t) && !guarded(a, t)) slow(a, t, SANCTUM.slow, 0.15); }
      else if (!p.n++) { sound(b, 'shotShard', p.pos); for (const t of foes()) if (within(t, p.pos, p.r) && !asleep(a, t)) { freeze(a, t, SANCTUM.freeze); mark(a, p, t.pos); } } break;
    case 'rampart':
      if (!p.n++) { b.shake = Math.max(b.shake, 0.5); allies(a, p.side, p.pos, p.r, (_o, v) => heal(a, v, v.stats.maxHp * RAMPART.heal)); for (const t of foes()) { if (!within(t, p.pos, p.r)) continue; hurt(a, t, p.dmg, from); if (t.hp <= 0 || !light(a, t)) continue; const was = { ...t.pos }; if (expel(p, t)) { t.leapFrom = was; t.leapAt = now; } } } break;
    case 'jet': {
      if (!live) break; if (!u || helpless(a, u) || feared(a, u) || inSky(a, u)) { stop(a, p, h); break; }
      p.pos = { ...u.pos }; u.facing = u.turretAngle = p.dir; const w = sk[0].size / 2, hit = p.n < sk[0].hits! && due(a, p.at + p.n * JET.every); if (hit) p.n++;
      for (const t of foes()) { if (!soaked(p, t.pos, w + t.radius)) continue; if (hit) { hurt(a, t, p.dmg, from); mark(a, p, t.pos, p.dir); } if (t.hp > 0 && light(a, t)) shift(t, Math.cos(p.dir) * JET.push * STEP, Math.sin(p.dir) * JET.push * STEP); } break;
    }
    case 'wave': {
      if (!live) { if (!p.n++) h.holdUntil = 0; break; } if (!u || helpless(a, u) || feared(a, u) || rooted(a, u) || inSky(a, u)) { stop(a, p, h); break; }
      const l = sk[1].range / WAVE.sec * STEP, dx = Math.cos(p.dir), dy = Math.sin(p.dir), go = shift(u, dx * l, dy * l); u.facing = u.turretAngle = p.dir; h.movedAt = now; p.pos = { ...u.pos };
      for (const t of foes()) { const x = t.pos.x - u.pos.x, y = t.pos.y - u.pos.y, al = x * dx + y * dy; if (p.met.has(t.uid) || Math.abs(al) > WAVE.reach + t.radius || Math.abs(y * dx - x * dy) > p.r / 2 + t.radius) continue; p.met.set(t.uid, now); hurt(a, t, p.dmg, from); mark(a, p, t.pos, p.dir); }
      for (const uid of p.met.keys()) { const t = unitOf(a, uid); if (!t || !light(a, t)) continue; stun(a, t, 0.08); if (go) { const al = (t.pos.x - u.pos.x) * dx + (t.pos.y - u.pos.y) * dy, k = l + Math.max(0, Math.min(5, 26 - al)); shift(t, dx * k, dy * k); } } // 물마루 앞에 실려 간다
      break;
    }
    case 'spring': {
      if (!live) break; allies(a, p.side, p.pos, p.r, (o) => { const x = o.boosts.find((e) => e.id === 'spring'); if (!x || x.until - now < 0.15) boost(a, o, 'spring', 0.4, { speed: SPRING.speed, aspd: SPRING.aspd }); });
      if (p.n < sk[2].hits! && due(a, p.at + p.n * SPRING.every)) { p.n++; b.shake = Math.max(b.shake, 0.12); blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => fling(a, t, p.pos, p.dir, SPRING.push)); } break;
    }
    case 'whirl': {
      if (!live) { if (p.n < 99) { p.n = 99; b.shake = Math.max(b.shake, 0.55); sound(b, 'boomBig', p.pos); blast(a, p.side, p.pos, WHIRL.core, p.spots[0].x, from, (t) => fling(a, t, p.pos, p.dir, WHIRL.push)); } break; }
      const hit = p.n < sk[3].hits! && due(a, p.at + p.n * WHIRL.every); if (!p.n) b.shake = Math.max(b.shake, 0.4); if (hit) p.n++;
      for (const t of foes()) { if (!within(t, p.pos, p.r)) continue; if (hit) hurt(a, t, p.dmg, from); if (t.hp <= 0 || asleep(a, t) || guarded(a, t)) continue; slow(a, t, WHIRL.slow, 0.15); if (light(a, t)) draw(t, p.pos, WHIRL.pull, 20); } break;
    }
    case 'field': {
      if (!live) break; const hit = p.n < sk[0].hits! && due(a, p.at + p.n * FIELD.every); if (hit) p.n++;
      for (const t of foes()) { if (!within(t, p.pos, p.r)) continue; if (hit) hurt(a, t, p.dmg, from); if (t.hp <= 0 || asleep(a, t) || guarded(a, t)) continue; if (!p.met.has(t.uid)) { p.met.set(t.uid, now); if (light(a, t)) stun(a, t, FIELD.hold); mark(a, p, t.pos); } slow(a, t, FIELD.slow, 0.15); } break;
    }
    case 'lumps': while (p.n < p.spots.length && due(a, p.born + LUMP.at[p.n])) { const q = p.spots[p.n++]; q.hot = magnetic(a, p.hero, q); blast(a, p.side, q, LUMP.r, p.dmg * (q.hot ? 1 + LUMP.more : 1), from); b.shake = Math.max(b.shake, 0.18); } break;
    case 'tug': {
      if (p.n > 1) break; if (!u || helpless(a, u) || feared(a, u) || inSky(a, u)) { stop(a, p, h); break; }
      p.pos = { ...u.pos }; u.facing = u.turretAngle = p.dir; const half = sk[2].size * Math.PI / 180;
      if (!p.n) { p.n = 1; for (const t of foes()) { const x = t.pos.x - u.pos.x, y = t.pos.y - u.pos.y, l = Math.hypot(x, y), off = Math.abs(Math.atan2(Math.sin(Math.atan2(y, x) - p.dir), Math.cos(Math.atan2(y, x) - p.dir))); if (!guarded(a, t) && l <= p.r + t.radius && (l <= u.radius + t.radius + 8 || off <= half + Math.asin(Math.min(1, t.radius / l)))) p.met.set(t.uid, now); } }
      const last = due(a, p.born + TUG.hit); if (last) p.n = 2;
      for (const uid of p.met.keys()) { const t = unitOf(a, uid); if (!t) continue; if (light(a, t)) { draw(t, u.pos, TUG.speed, u.radius + t.radius + 16); if (!last) stun(a, t, 0.08); } if (!last) continue; hurt(a, t, p.dmg, from); mark(a, p, t.pos); if (t.hp > 0 && light(a, t)) stun(a, t, TUG.stun); }
      if (last) b.shake = Math.max(b.shake, 0.3); break;
    }
    case 'pole': {
      if (p.n > 1) break; if (!p.n) { p.n = 1; b.shake = Math.max(b.shake, 0.6); for (const t of foes()) if (within(t, p.pos, p.r) && light(a, t)) { p.met.set(t.uid, now); stun(a, t, POLE.hold); } }
      if (due(a, p.at + POLE.hold)) { p.n = 2; b.shake = Math.max(b.shake, 0.8); sound(b, 'boomBig', p.pos); blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { p.hits.length < 15 && mark(a, p, t.pos); fling(a, t, p.pos, p.dir, POLE.push); }); break; }
      for (const uid of p.met.keys()) { const t = unitOf(a, uid); if (t && light(a, t)) draw(t, p.pos, POLE.speed, 44); } break;
    }
  }
}
