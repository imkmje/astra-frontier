/**
 * 아스테르·리엔의 규칙.
 * 아스테르: 평타 네 번마다 떨어지는 작은 포탄, 함포 일제사, 충격 포탄, 수리 드론, 트와일라잇의 포격.
 * 리엔: 적에게 쌓이는 메아리와 되울리는 평타, 잔향 폭발, 메아리 장막, 평타를 따라 하는 분신과 자리 바꾸기, 천의 잔상.
 * 하늘에서 떨어질 것과 땅에 남는 것은 a.orbits 에, 뒤늦게 울릴 타격과 분신의 사정은 영웅(h.orbit)에, 쌓인 메아리는 맞은 몸(info.echo)에 적는다. 그림은 orbitfx.ts.
 * 분신은 병력이 아니라 그림자다. 맞지도 막지도 않고, 골드와 경험치도 없다.
 */
import { again, art, by, enter, acts } from './diary';
import { powerOf, vigor } from './grade';
import { sound } from '../engine/fx';
import { rand } from '../engine/rng';
import type { Side, UnitState, Vec2 } from '../engine/types';
import type { ArenaSkill } from './heroes';
import { openSpot, rooted } from './links';
import { push } from './moves';
import { blast, bodyOf, cdOf, d2, dist, guarded, heal, heroAtk, heroOf, hurt, inSky, kindOf, preyOf, seen, slow, stun, unitOf, type ArenaState, type HeroSt, type HitFrom } from './rules';

/** 궤도 관측: 몇 번째 평타마다 · 떨어지기까지 · 넓이 · 공격력의 몫 */
export const WATCH = { every: 4, late: 0.3, r: 70, atk: 0.6 };
/** 함포 일제사: 자리를 짚는 때 · 첫 포탄 · 다음 포탄까지 · 포탄 하나의 넓이 */
export const SALVO = { mark: 0.45, late: 0.8, every: 0.18, r: 72 };
export const SHOCK = { call: 0.42, late: 1, push: 90, stun: 0.8 };
export const SUPPLY = { late: 0.46, sec: 5, every: 1, heal: 0.03, taken: 0.15 };
/** 트와일라잇 포격: 함선을 부르는 때 · 첫 포탄 · 쏟아지는 시간 · 발수 · 포탄 하나의 넓이 · 떨어질 자리가 정해지는 때(떨어지기 전) · 주포 */
export const GUNS = { call: 0.6, late: 1.7, sec: 6, n: 24, r: 78, lead: 0.55, main: 260, push: 110, stun: 1 };
/** 메아리: 가득 찬 겹 · 되울리기까지 · 되울림의 몫 · 다시 맞지 않으면 사라지는 시간 */
export const ECHO = { max: 3, late: 0.35, dmg: 0.45, sec: 5 };
export const BURSTING = { late: 0.4, each: 0.25 };
export const SHROUD = { late: 0.5, sec: 4, every: 0.5, slow: 0.35 };
/** 분신: 갈라지는 때 · 머무는 시간 · 따라 하기까지 · 피해의 몫 · 자리를 바꿀 수 있는 거리 */
export const DOUBLE = { late: 0.42, sec: 8, lag: 0.3, dmg: 0.4, reach: 700 };
export const CHOIR = { late: 0.62, sec: 6, every: 1, n: 5, ring: 118 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.8;

export type OrbitKind = 'watch' | 'salvo' | 'shock' | 'supply' | 'guns' | 'burst' | 'shroud' | 'double' | 'choir' | 'peal' | 'swap';
export interface Orbit {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: OrbitKind; hero: number; side: Side; pos: Vec2; r: number; dmg: number; from: Vec2; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수나 겹 */ n: number; /** 갑자기 치워진 때 */ gone: number;
  /** 포탄이 떨어질 자리 (정해진 차례대로) */ spots: Vec2[];
  /** 울림이 닿은 자리와 때 (그림만) */ hits: Array<{ at: number; x: number; y: number }>;
  /** 적마다 맞은 횟수 */ tally: Map<number, number>; /** 주포의 피해 */ main: number;
}
/** 뒤늦게 울릴 타격. twin 이면 분신이 따라 한 것 */
export interface Peal { at: number; target: number; dmg: number; twin: boolean }
export interface HeroOrbit {
  /** 맞힌 평타 수 */ shots: number; peals: Peal[];
  /** 남겨 둔 분신: 그것의 번호 · 쓴 때 · 스킬의 온전한 재사용 대기 · 이미 자리를 바꿨나 */ twin: { id: number; at: number; cd: number; swapped: boolean } | null;
}
/** 몸에 쌓인 메아리. grew 는 마지막으로 한 겹 는 때 (그림) */
export interface EchoMark { n: number; at: number; by: number; grew: number }
export const newOrbit = (): HeroOrbit => ({ shots: 0, peals: [], twin: null });
export const ORBITS: ReadonlySet<string> = new Set(['shipsalvo', 'shockshell', 'shipsupply', 'twilightguns', 'echoburst', 'echoshroud', 'echodouble', 'thousandechoes']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
export const onStage = (a: ArenaState, p: Orbit): boolean => !p.gone && due(a, p.at) && a.b.time < p.until - 1e-6;
/** 메아리가 쌓이지 않는 것 */
const rock = (a: ArenaState, t: UnitState): boolean => { const k = kindOf(a, t); return k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor'; };
const make = (a: ArenaState, h: HeroSt, kind: OrbitKind, pos: Vec2, r: number, dmg: number, dir: number, from: Vec2, late: number, sec: number): Orbit => {
  const now = a.b.time, e: Orbit = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, r, dmg, from: { ...from }, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, spots: [], hits: [], tally: new Map(), main: 0 };
  a.orbits.push(e); return e;
};
const mark = (a: ArenaState, p: Orbit, q: Vec2): void => { if (p.hits.length > 23) p.hits.shift(); p.hits.push({ at: a.b.time, x: q.x, y: q.y }); };
const jolt = (a: ArenaState, h: HeroSt, mine: number, other: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : other); };

/* ───────────── 아스테르 ───────────── */

/** 함선의 수리 드론 안에 서 있으면 덜 다친다 (드론이 겹쳐도 한 번만) */
export const orbitMul = (a: ArenaState, h: HeroSt, u: UnitState): number => (a.orbits.length && mended(a, h.side, u.pos) ? 1 - SUPPLY.taken : 1);
export const mended = (a: ArenaState, side: Side, p: Vec2): boolean => a.orbits.some((o) => o.kind === 'supply' && o.side === side && onStage(a, o) && d2(o.pos, p) <= o.r ** 2);
/** 다음 포탄이 떨어질 자리: 두 발에 한 발은 안에 있는 적을 노리고, 나머지는 고루 흩어진다 */
function gunSpot(a: ArenaState, p: Orbit, k: number): Vec2 {
  if (k % 2) {
    const l = [...preyOf(a, p.side)].filter((t) => d2(t.pos, p.pos) <= p.r ** 2 && !guarded(a, t) && !inSky(a, t) && !rock(a, t) && seen(a, p.side, t) && (p.tally.get(t.uid) ?? 0) < a.heroes[p.hero].def.skills[3].hits!), top = l.filter((t) => heroOf(a, t)), q = top.length ? top : l;
    if (q.length) return { ...q[Math.floor(rand(a.b) * q.length)].pos };
  }
  const w = k * 2.4 + rand(a.b) * 0.9, l = (p.r - GUNS.r * 0.45) * Math.sqrt((k % 12 + 0.5) / 12); return { x: p.pos.x + Math.cos(w) * l, y: p.pos.y + Math.sin(w) * l };
}

/* ───────────── 리엔 ───────────── */

/** 지금 쌓여 있는 메아리 */
export const echoOf = (a: ArenaState, t: UnitState): number => { const s = a.info.get(t.uid)?.echo; return s && a.b.time < s.at + ECHO.sec ? s.n : 0; };
export function resound(a: ArenaState, h: HeroSt, t: UnitState, n = 1): void {
  const i = a.info.get(t.uid); if (!i || t.hp <= 0 || rock(a, t) || guarded(a, t)) return;
  const now = a.b.time, s = i.echo, had = s && s.by === h.id && now < s.at + ECHO.sec ? s.n : 0, to = Math.min(ECHO.max, had + n);
  i.echo = { n: to, at: now, by: h.id, grew: to > had ? now : s?.grew ?? now };
}
/** 남겨 둔 분신 (아직 갈라지는 중이거나 사라졌으면 없음) */
export const doubleOf = (a: ArenaState, h: HeroSt): Orbit | null => { const id = h.orbit.twin?.id; return id === undefined ? null : a.orbits.find((p) => p.id === id && onStage(a, p)) ?? null; };
/** 다시 쓰면 자리를 바꿀 수 있나 */
export const canSwap = (a: ArenaState, h: HeroSt): boolean => !!h.orbit.twin && !h.orbit.twin.swapped && !!doubleOf(a, h);
/** 자리를 바꾸지 못하는 까닭 (빈 글이면 쓸 수 있다) */
export function swapNo(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill): string {
  if (sk.id !== 'echodouble' || !canSwap(a, h)) return ''; if (rooted(a, u)) return '묶여 있습니다'; return dist(doubleOf(a, h)!.pos, u.pos) > DOUBLE.reach ? '분신이 너무 멉니다' : '';
}
function swap(a: ArenaState, h: HeroSt, u: UnitState): void {
  const T = h.orbit.twin!, d = doubleOf(a, h)!, from = { ...u.pos }, to = { ...d.pos };
  u.pos = to; d.pos = openSpot(from, to); d.from = { ...to }; T.swapped = true; h.movedAt = a.b.time; h.cds[2] = Math.max(0.5, T.cd - (a.b.time - T.at));
  make(a, h, 'swap', to, 40, 0, Math.atan2(to.y - from.y, to.x - from.x), from, 0, 0.6); sound(a.b, 'thrust', to);
}

/* ───────────── 평타 ───────────── */

/** 영웅의 평타가 적에게 닿았다. dmg 는 그 평타의 세기 (방어력을 셈하기 전) */
export function rung(a: ArenaState, h: HeroSt, t: UnitState, dmg: number): void {
  const now = a.b.time, O = h.orbit;
  if (h.def.key === 'aster' && ++O.shots % WATCH.every === 0) { make(a, h, 'watch', t.pos, WATCH.r, heroAtk(h) * WATCH.atk, 0, t.pos, WATCH.late, 0.02); return; }
  if (h.def.key !== 'rien') return;
  if (t.hp > 0 && echoOf(a, t) >= ECHO.max && a.info.get(t.uid)!.echo!.by === h.id) O.peals.push({ at: now + ECHO.late, target: t.uid, dmg: dmg * ECHO.dmg, twin: false });
  const d = doubleOf(a, h); if (d && t.hp > 0) O.peals.push({ at: now + DOUBLE.lag, target: t.uid, dmg: dmg * DOUBLE.dmg * powerOf(d.art), twin: true });
  resound(a, h, t);
}
function ringPeals(a: ArenaState, h: HeroSt, u: UnitState): void {
  const O = h.orbit; if (!O.peals.length) return; const now = O.peals.filter((s) => due(a, s.at)); if (!now.length) return; O.peals = O.peals.filter((s) => !due(a, s.at));
  for (const s of now) {
    const t = unitOf(a, s.target); if (!t || t.hp <= 0 || guarded(a, t) || inSky(a, t)) continue; const d = s.twin ? doubleOf(a, h) : null;
    if (s.twin && (!d || dist(d.pos, t.pos) > h.def.skills[2].size + t.radius)) continue;
    make(a, h, 'peal', t.pos, 30, 0, 0, d?.pos ?? u.pos, 0, 0.5).n = s.twin ? 1 : 2; if (d) d.dir = Math.atan2(t.pos.y - d.pos.y, t.pos.x - d.pos.x);
    if (s.twin) again(a, h, 2);
    hurt(a, t, s.dmg, { hero: h.id, uid: h.uid, basic: true, extra: true }); enter(); if (s.twin) resound(a, h, t); sound(a.b, 'shotShard', t.pos);
  }
}

/* ───────────── 스킬 ───────────── */

export function useOrbit(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number, mul: number): void {
  const put = (kind: OrbitKind, pos: Vec2, r: number, late: number, sec: number): Orbit => make(a, h, kind, pos, r, D, dir, u.pos, late, sec);
  switch (sk.id) {
    case 'shipsalvo': {
      const e = put('salvo', p, sk.size, SALVO.late, SALVO.every * (sk.hits! - 1) + 0.02), w = rand(a.b) * Math.PI * 2;
      for (let k = 0; k < sk.hits!; k++) { const l = k ? sk.size - SALVO.r : 0, x = w + k * Math.PI * 0.8; e.spots.push({ x: p.x + Math.cos(x) * l, y: p.y + Math.sin(x) * l }); } return;
    }
    case 'shockshell': put('shock', p, sk.size, SHOCK.late, 0.02).spots.push({ ...p }); return;
    case 'shipsupply': put('supply', p, sk.size, SUPPLY.late, SUPPLY.sec); return;
    case 'twilightguns': put('guns', p, sk.size, GUNS.late, GUNS.sec + 0.02).main = GUNS.main * mul; return;
    case 'echoburst': put('burst', p, sk.size, BURSTING.late, 0.02); return;
    case 'echoshroud': put('shroud', p, sk.size, SHROUD.late, SHROUD.sec); return;
    case 'echodouble': {
      if (canSwap(a, h)) { swap(a, h, u); return; }
      const old = doubleOf(a, h); if (old) old.gone = a.b.time;
      const e = put('double', u.pos, sk.size, DOUBLE.late, DOUBLE.sec * vigor()); e.dir = u.facing; h.orbit.twin = { id: e.id, at: a.b.time, cd: cdOf(a, h, 2), swapped: false }; h.cds[2] = DOUBLE.late + 0.3; return;
    }
    case 'thousandechoes': put('choir', u.pos, sk.size, CHOIR.late, CHOIR.sec); return;
  }
}
/** 쓰러지거나 자리를 새로 잡으면 부른 포탄과 분신, 남에게 쌓은 메아리가 모두 사라진다 */
export function clearOrbit(a: ArenaState, h: HeroSt): void {
  const now = a.b.time, T = h.orbit.twin; for (const p of a.orbits) if (p.hero === h.id && !p.gone && now < p.until) p.gone = now;
  if (T && !T.swapped) h.cds[2] = Math.max(h.cds[2], T.cd - (now - T.at)); h.orbit = newOrbit();
  if (h.def.key === 'rien') for (const v of a.b.units) { const i = a.info.get(v.uid); if (i?.echo?.by === h.id) i.echo = undefined; }
}
/** 몸에 쌓인 메아리를 씻는다 (연습 판에서 자리를 되돌릴 때) */
export function unecho(a: ArenaState, u: UnitState): void { const i = a.info.get(u.uid); if (i) i.echo = undefined; }

/** 물리 한 번마다 */
export function tickOrbit(a: ArenaState): void {
  const b = a.b, now = b.time;
  for (const h of acts(a.heroes)) {
    const T = h.orbit.twin, u = bodyOf(a, h);
    // 분신이 사라지면 처음 쓴 때부터 셈한 재사용 대기로 돌아간다
    if (T && !a.orbits.some((p) => p.id === T.id && !p.gone && now < p.until - 1e-6)) { if (!T.swapped) h.cds[2] = Math.max(0, T.cd - (now - T.at)); h.orbit.twin = null; }
    if (a.winner) h.orbit.peals = []; else if (u) ringPeals(a, h, u);
  }
  if (!a.orbits.length) return;
  for (const p of by([...a.orbits])) {
    if (a.winner && !p.gone && now < p.until) p.gone = now; if (p.gone) continue; const h = a.heroes[p.hero], u = bodyOf(a, h), from: HitFrom = { hero: p.hero, uid: h.uid };
    if (u && (p.kind === 'choir' || p.kind === 'double' && now < p.at)) { p.pos.x = u.pos.x; p.pos.y = u.pos.y; if (p.kind === 'double') p.dir = u.facing; }
    if (p.kind === 'guns') while (p.spots.length < GUNS.n && due(a, p.at + p.spots.length * GUNS.sec / GUNS.n - GUNS.lead)) p.spots.push(gunSpot(a, p, p.spots.length));
    if (!due(a, p.at)) continue;
    switch (p.kind) {
      case 'watch': if (!p.n) { p.n = 1; blast(a, p.side, p.pos, p.r, p.dmg, from); jolt(a, h, 0.1, 0.03); sound(b, 'boomSmall', p.pos); } break;
      case 'salvo': while (p.n < p.spots.length && due(a, p.at + p.n * SALVO.every)) { const q = p.spots[p.n++]; blast(a, p.side, q, SALVO.r, p.dmg, from); jolt(a, h, 0.22, 0.09); sound(b, 'boomSmall', q); } break;
      case 'shock': if (!p.n) { p.n = 1; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { if (kindOf(a, t) !== 'beast') push(a, t, p.pos, SHOCK.push); stun(a, t, SHOCK.stun); }); jolt(a, h, 0.4, 0.2); sound(b, 'boomBig', p.pos); } break;
      case 'supply': while (p.n < SUPPLY.sec / SUPPLY.every && due(a, p.at + p.n * SUPPLY.every)) { p.n++; for (const o of a.heroes) { const v = o.side === p.side ? bodyOf(a, o) : null; if (v && v.hp > 0 && d2(v.pos, p.pos) <= p.r ** 2) { heal(a, v, v.stats.maxHp * SUPPLY.heal); mark(a, p, v.pos); } } } break;
      case 'guns': {
        while (p.n < GUNS.n && due(a, p.at + p.n * GUNS.sec / GUNS.n)) {
          const q = p.spots[p.n++], most = h.def.skills[3].hits!;
          for (const t of [...preyOf(a, p.side)]) { if (d2(t.pos, q) > (GUNS.r + t.radius) ** 2) continue; const n = p.tally.get(t.uid) ?? 0; if (n >= most) continue; p.tally.set(t.uid, n + 1); hurt(a, t, p.dmg, from); }
          jolt(a, h, 0.2, 0.1); if (p.n % 2) sound(b, 'boomSmall', q);
        }
        if (p.n === GUNS.n && due(a, p.at + GUNS.sec)) { p.n++; blast(a, p.side, p.pos, p.r, p.main, from, (t) => { if (kindOf(a, t) !== 'beast') push(a, t, p.pos, GUNS.push); stun(a, t, GUNS.stun); }); jolt(a, h, 0.8, 0.5); sound(b, 'boomBig', p.pos); }
        break;
      }
      case 'burst': if (!p.n) {
        p.n = 1; let most = 0;
        blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { const i = a.info.get(t.uid)!; if (i.echo?.by === h.id) i.echo = undefined; mark(a, p, t.pos); }, (t) => { const n = a.info.get(t.uid)?.echo?.by === h.id ? echoOf(a, t) : 0; most = Math.max(most, n); return 1 + BURSTING.each * n; });
        p.main = most; jolt(a, h, 0.2 + 0.06 * most, 0.1); sound(b, 'boomSmall', p.pos);
      } break;
      case 'shroud': {
        for (const t of preyOf(a, p.side)) if (now < p.until && d2(t.pos, p.pos) <= (p.r + t.radius) ** 2 && !guarded(a, t)) slow(a, t, SHROUD.slow, 0.3);
        while (p.n < h.def.skills[1].hits! && due(a, p.at + p.n * SHROUD.every)) { const whole = p.n++ % 2 === 0; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { if (whole) { resound(a, h, t); mark(a, p, t.pos); } }); } break;
      }
      case 'choir': while (p.n < h.def.skills[3].hits! && due(a, p.at + p.n * CHOIR.every)) { p.n++; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { resound(a, h, t); mark(a, p, t.pos); }); jolt(a, h, p.n === 1 ? 0.4 : 0.2, 0.12); sound(b, 'shotBeam', p.pos); } break;
    }
  }
  a.orbits = a.orbits.filter((p) => now < (p.gone || p.until) + FADE);
}
