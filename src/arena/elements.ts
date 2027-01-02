/**
 * 냉기와 화상, 그리고 아우레아의 천칭·보레아의 눈보라·이그나의 불.
 * 냉기(chill)·얼어붙음(ice)·화상(burn)·드러난 약점(bareUntil)·서리 갑주(rime)는 몸(UnitInfo)에, 접시의 무게와 이어지는 불길·저울은 영웅(HeroSt.elem)에,
 * 땅에 남거나 곧 떨어질 것(눈보라·기름·용광로·불기둥 따위)은 판(a.elems)에 적는다. 그림은 elementsfx.ts.
 */
import { upsOf } from './heroes';
import { shielded } from './trait';
import { brace } from './outpost';
import { art, by, enter, acts, doing, hand } from './diary';
import { ease, power, powerOf, vigor } from './grade';
import { emit, sound } from '../engine/fx';
import { STEP } from '../engine/simulation';
import type { Side, UnitState, Vec2 } from '../engine/types';
import type { ArenaSkill } from './heroes';
import { openSpot } from './links';
import { CAMPS } from './map';
import {
  blast, bodyOf, boost, d2, guarded, heroAtk, heroOf, hurt, kindOf, preyOf, seen, slow, stun, stunned, unitOf,
  type ArenaState, type HeroSt, type HitFrom,
} from './rules';
import { helpless } from './dread';

/** 냉기: 가장 많이 쌓이는 겹 · 한 겹의 느려짐 · 이어지는 시간 · 다 쌓이면 얼어붙는 시간 · 녹은 뒤 냉기로 다시 얼지 않는 시간 · 거수가 대신 느려지는 몫 */
export const CHILL = { max: 5, slow: 0.06, keep: 3, freeze: 0.8, rest: 4, giant: 0.4 };
/** 화상: 가장 많이 쌓이는 겹 · 이어지는 시간 · 한 겹이 1초에 태우는 몫(공격력에서) · 피해 간격 · 터질 때의 넓이와 피해(공격력에서) */
export const BURN = { max: 5, keep: 3, atk: 0.08, every: 0.5, burst: { r: 90, atk: 0.9 } };
/** 천칭: 곁 · 가득 차는 무게(1레벨, 레벨마다) · 영웅이 아닌 적에게 준 피해가 실리는 몫 */
export const PAN = { r: 450, full: 300, up: 70, small: 0.1 };
export const LEVELER = { late: 0.45, sec: 4, taken: 0.12 };
export const SHIFT = { late: 0.5, heal: 0.06, floor: 0.25 };
/** 정산: 쏟는 때 · 보호막의 바탕(1레벨, 레벨마다)과 담긴 무게에서 나눠 주는 몫, 시간 · 빛에 더해지는 몫 · 비운 접시가 비어 보이는 끝 */
export const SETTLE = { late: 0.4, flat: 50, up: 9, share: 0.7, sec: 5, light: 0.35, calm: 1.2, least: 0.03 };
/** 최후의 저울: 담는 시간(모형 hero/aurea.ts SCALE_HOLD 와 같다) · 돌려주는 배수 · 돌려주는 피해의 상한(1레벨, 레벨마다) */
export const LASTSCALE = { sec: 4, back: 1.2, cap: 300, up: 90 };
export const ICEFALL = { late: 0.5, slow: 0.4, sec: 1.5, chill: 2 };
export const BLIZZARD = { late: 0.45, sec: 5, every: 0.5, slow: 0.35, freeze: 1 };
export const ICEAGE = { late: 0.55, sec: 5, every: 0.5, slow: 0.5, freeze: 1.8 };
export const RIME = { sec: 5, taken: 0.18, near: 130 };
export const BELLOWS = { sec: 1, every: 0.2, n: 5, burn: 3 };
export const OIL = { late: 0.6, sec: 6, slow: 0.35, burn: 2, flare: 1 };
export const SMELTER = { late: 0.5, sec: 8, atk: 0.15, every: 1 };
/** 불기둥: 솟는 때 · 시간 · 피해 간격 · 화상 간격 · 쫓는 빠르기(걷는 영웅보다 느리다) · 불길이 남는 간격(px)과 넓이와 시간 */
export const STORM = { late: 1.31, sec: 6, every: 0.25, burn: 0.5, speed: 88, gap: 42, trail: 48, keep: 3 };

export type ElemKind = 'plate' | 'light' | 'verdict' | 'spear' | 'blizzard' | 'iceage' | 'oil' | 'smelter' | 'storm' | 'trail' | 'burst';
/** 땅에 남거나 곧 떨어질 것. at 부터 until 까지 듣는다. lit: 터지거나 불붙은 때 */
export interface Elem { art?: number; id: number; kind: ElemKind; hero: number; side: Side; pos: Vec2; r: number; dmg: number; from: Vec2; born: number; at: number; until: number; n: number; next: number; lit: number; last: Vec2 }
/** 영웅에게 딸린 것 */
export interface HeroElem {
  /** 아우레아: 접시에 쌓인 무게 0~1 · 옮기는 때 · 쏟는 중(쏟는 접시, 그때의 무게) · 하늘 저울(담은 피해) */
  panL: number; panR: number; shift: number; shiftArt?: number; settle: { art?: number; at: number; left: boolean; L: number; R: number; dmg: number; foe: number | null; r: number; done: boolean } | null; scale: { art?: number; at: number; until: number; sum: number; dmg: number; r: number } | null;
  /** 이그나: 뿜는 불길 */
  breath: { art?: number; at: number; n: number; dmg: number; len: number; half: number } | null;
}
export const newElem = (): HeroElem => ({ panL: 0, panR: 0, shift: 0, settle: null, scale: null, breath: null });
export interface Chill { n: number; until: number; /** 이때까지는 냉기로 얼지 않는다 */ rest: number; /** 마지막으로 쌓은 영웅 */ hero?: number }
export interface Burn { n: number; until: number; next: number; hero: number }

/* ───────────── 냉기와 화상 ───────────── */

export const chillOf = (a: ArenaState, u: UnitState): number => { const c = a.info.get(u.uid)?.chill; return c && a.b.time < c.until ? c.n : 0; };
export const burnOf = (a: ArenaState, u: UnitState): number => { const c = a.info.get(u.uid)?.burn; return c && a.b.time < c.until ? c.n : 0; };
export const frozen = (a: ArenaState, u: UnitState): boolean => { const i = a.info.get(u.uid)?.ice; return !!i && a.b.time < i.until && stunned(a, u); };
export const bared = (a: ArenaState, u: UnitState): boolean => a.b.time < (a.info.get(u.uid)?.bareUntil ?? 0);
export const rimed = (a: ArenaState, u: UnitState): boolean => a.b.time < (a.info.get(u.uid)?.rime?.until ?? 0);
const fixed = (k: string): boolean => k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor';
const giant = (a: ArenaState, u: UnitState): boolean => { const i = a.info.get(u.uid); return i?.kind === 'beast' && CAMPS[i.camp ?? 0]?.kind === 'giant'; };

/** 얼린다. 서 있는 것은 얼지 않고, 대턱 거수는 느려지기만 한다. 녹은 뒤 한동안은 냉기로 다시 얼지 않는다 */
export function freeze(a: ArenaState, u: UnitState, base: number): boolean {
  const sec = base * vigor(), i = a.info.get(u.uid), now = a.b.time; if (!i || u.hp <= 0 || fixed(i.kind) || guarded(a, u)) return false;
  i.chill = { n: 0, until: 0, rest: now + sec + CHILL.rest };
  if (giant(a, u)) { slow(a, u, CHILL.giant, base); return false; }
  stun(a, u, base); i.ice = { at: i.ice && now < i.ice.until ? i.ice.at : now, until: Math.max(i.ice?.until ?? 0, now + sec) };
  emit(a.b, 'debris', u.pos, '#dff4ff', { count: 9, speed: 120, life: 0.5, size: 2.8 }); emit(a.b, 'ring', u.pos, '#bfe8ff', { life: 0.35, size: 54 });
  return true;
}
/** 냉기를 쌓는다. 다 쌓이면 얼어붙고 처음부터 다시 쌓인다 */
export function chillBy(a: ArenaState, u: UnitState, n: number): void {
  const i = a.info.get(u.uid), now = a.b.time; if (!i || u.hp <= 0 || fixed(i.kind) || guarded(a, u) || frozen(a, u)) return;
  const c = i.chill ?? { n: 0, until: 0, rest: 0 }, was = now < c.until ? c.n : 0, rest = now < c.rest;
  i.chill = { n: Math.min(rest ? CHILL.max - 1 : CHILL.max, was + n), until: now + CHILL.keep, rest: c.rest, hero: hand() ?? c.hero };
  if (i.chill.n >= CHILL.max) freeze(a, u, CHILL.freeze); else slow(a, u, CHILL.slow * i.chill.n, 0.1);
}
/** 화상을 쌓는다. 새로 쌓일 때마다 모든 겹의 시간이 다시 잡힌다 */
export function burnBy(a: ArenaState, h: HeroSt, u: UnitState, n: number): void {
  const i = a.info.get(u.uid), now = a.b.time; if (!i || u.hp <= 0 || i.kind === 'tower' || i.kind === 'core' || i.kind === 'decor' || i.kind === 'husk' || guarded(a, u)) return;
  const c = i.burn && now < i.burn.until ? i.burn : null;
  i.burn = { n: Math.min(BURN.max, (c?.n ?? 0) + n), until: now + BURN.keep, next: c?.next ?? now + BURN.every, hero: h.id };
}
/** 냉기·화상·얼어붙음·약점을 씻는다 (연습 판에서 자리를 되돌릴 때) */
export function cleanse(a: ArenaState, u: UnitState): void {
  const i = a.info.get(u.uid); if (!i) return; if (frozen(a, u)) { u.slowUntil = 0; u.slowFactor = 1; } i.chill = undefined; i.burn = undefined; i.ice = undefined; i.bareUntil = 0;
}
/** 평타가 맞은 뒤: 보레아는 냉기를, 이그나는 화상을 쌓는다. 다섯 겹인 적을 이그나가 치면 화상이 터진다 */
export function basicHit(a: ArenaState, h: HeroSt, t: UnitState): void {
  brace(a, h); if (h.def.key === 'borea') { chillBy(a, t, 1); return; }
  if (h.def.key !== 'igna') return;
  if (burnOf(a, t) < BURN.max) { burnBy(a, h, t, 1); return; }
  a.info.get(t.uid)!.burn = undefined; const at = { ...t.pos };
  a.elems.push(make(a, h, 'burst', at, BURN.burst.r, 0, 0, 0.55, at)); // 그림만 남긴다 (피해는 바로 들어간다)
  blast(a, h.side, at, BURN.burst.r, heroAtk(h) * BURN.burst.atk, { hero: h.id, uid: h.uid }); sound(a.b, 'boomSmall', at); a.b.shake = Math.max(a.b.shake, h.me ? 0.16 : 0.05);
}
/** 서리 갑주를 두른 이를 가까이에서 친 적에게 냉기를 쌓는다 */
export function rimeBite(a: ArenaState, t: UnitState, from: HitFrom): void {
  if (!from.basic || !rimed(a, t)) return; const s = unitOf(a, from.uid);
  if (s && s.stats.attackRange <= RIME.near && d2(s.pos, t.pos) < (RIME.near + s.radius + t.radius) ** 2) chillBy(a, s, 1);
}

/* ───────────── 천칭 ───────────── */

/** 접시 하나가 가득 차는 무게 */
export const fullOf = (h: HeroSt): number => PAN.full + PAN.up * upsOf(h.level);
/** 오가는 피해를 단다. t 는 다친 몸, src 는 때린 영웅 */
export function weigh(a: ArenaState, t: UnitState, who: HeroSt | null, src: HeroSt | null, dmg: number): void {
  if (dmg <= 0) return;
  for (const h of a.heroes) {
    if (h.def.key !== 'aurea') continue; const u = bodyOf(a, h); if (!u) continue;
    if (who && who.side === h.side) { const q = d2(t.pos, u.pos), s = h.elem.scale; if (q <= PAN.r ** 2) h.elem.panL = Math.min(1, h.elem.panL + dmg / fullOf(h)); if (s && q <= s.r ** 2) s.sum += dmg; }
    else if (src && src.side === h.side) { const v = bodyOf(a, src), k = kindOf(a, t); if (v && !fixed(k) && d2(v.pos, u.pos) <= PAN.r ** 2) h.elem.panR = Math.min(1, h.elem.panR + dmg * (who ? 1 : PAN.small) / fullOf(h)); }
  }
}
/** 빛을 맞을 이: 둘레의 보이는 적 영웅 가운데 지금 체력이 가장 많은 이 */
export function heaviest(a: ArenaState, h: HeroSt, u: UnitState, r: number): UnitState | null {
  let best: UnitState | null = null; for (const o of a.heroes) { const v = o.side !== h.side ? bodyOf(a, o) : null; if (v && !guarded(a, v) && seen(a, h.side, v) && d2(v.pos, u.pos) <= (r + v.radius) ** 2 && (!best || v.hp > best.hp)) best = v; } return best;
}
/** 지금 정산하면 비울 접시. 왼쪽이면 true, 쏟을 것이 없으면 null */
export function heavier(a: ArenaState, h: HeroSt, u: UnitState, r: number): boolean | null {
  const { panL: L, panR: R } = h.elem, foe = heaviest(a, h, u, r); if (L > R && L >= SETTLE.least) return true; return foe ? false : L >= SETTLE.least ? true : null;
}
/** 화면에 보일 두 접시의 무게. 쏟는 동안에는 쏟는 접시가 비어 보인다 */
export function pansOf(a: ArenaState, h: HeroSt): { panL: number; panR: number } {
  const E = h.elem, s = E.settle; if (!s) return { panL: E.panL, panR: E.panR }; const e = a.b.time - s.at;
  if (e < SETTLE.late) return { panL: s.L, panR: s.R }; return { panL: s.left ? 0 : E.panL, panR: s.left ? E.panR : 0 };
}
/** 못 쓰는 까닭 (쓸 수 있으면 빈 글) */
export const refusal = (a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill): string => (sk.id === 'settle' && heavier(a, h, u, sk.range) === null ? '쌓인 무게가 없습니다' : '');
const mates = (a: ArenaState, h: HeroSt, u: UnitState, r: number): UnitState[] => a.heroes.filter((o) => o.side === h.side).map((o) => bodyOf(a, o)).filter((v): v is UnitState => !!v && !guarded(a, v) && d2(v.pos, u.pos) <= r * r);
/** 둘레 우리 영웅의 체력 비율을 고르게 맞추고 저마다 조금 더 채운다. 맞추느라 25% 아래로 내려가는 영웅은 없다 */
export function even(l: UnitState[], k = 1): void {
  if (!l.length) return; const m = l.reduce((n, v) => n + v.hp / v.stats.maxHp, 0) / l.length;
  for (const v of l) { const r = v.hp / v.stats.maxHp, to = m < r ? Math.max(m, Math.min(r, SHIFT.floor)) : m; v.hp = Math.min(v.stats.maxHp, v.stats.maxHp * (to + SHIFT.heal * k)); }
}
/** 보호막을 걷어 낸다: 고치, 빛 보호막, 천칭의 보호막, 수호 방벽 */
export function strip(a: ArenaState, u: UnitState): boolean {
  const i = a.info.get(u.uid), h = heroOf(a, u), had = !!i?.cocoon && i.cocoon.hp > 0 && a.b.time < i.cocoon.until || !!h && a.b.time < h.wardUntil; if (i) i.cocoon = undefined; if (h) h.wardUntil = Math.min(h.wardUntil, a.b.time); u.shield = 0;
  if (had) { emit(a.b, 'debris', u.pos, '#fff0d0', { count: 14, speed: 190, life: 0.6, size: 2.8 }); emit(a.b, 'ring', u.pos, '#ffe2a0', { life: 0.35, size: 66 }); } return had;
}

/* ───────────── 스킬 ───────────── */

function make(a: ArenaState, h: HeroSt, kind: ElemKind, pos: Vec2, r: number, dmg: number, late: number, sec: number, from: Vec2, first = 0): Elem {
  const now = a.b.time; return { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, r, dmg, from: { ...from }, born: now, at: now + late, until: now + late + sec, n: 0, next: now + late + first, lit: 0, last: { ...pos } };
}
export function useElements(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, D: number): boolean {
  const now = a.b.time, E = h.elem, add = (kind: ElemKind, late: number, sec: number, first = 0, at = p): void => { a.elems.push(make(a, h, kind, at, sk.size, D, late, sec, u.pos, first)); };
  switch (sk.id) {
    case 'level': add('plate', LEVELER.late, 0); return true;
    case 'shift': E.shift = now + SHIFT.late; E.shiftArt = art(); return true;
    case 'settle': E.settle = { art: art(), at: now, left: heavier(a, h, u, sk.range) !== false, L: E.panL, R: E.panR, dmg: D, foe: heaviest(a, h, u, sk.range)?.uid ?? null, r: sk.range, done: false }; return true;
    case 'lastscale': E.scale = { art: art(), at: now, until: now + LASTSCALE.sec, sum: 0, dmg: D, r: sk.size }; return true;
    case 'icefall': add('spear', ICEFALL.late, 0); return true;
    case 'blizzard': add('blizzard', BLIZZARD.late, BLIZZARD.sec, BLIZZARD.every); return true;
    case 'iceage': add('iceage', ICEAGE.late, ICEAGE.sec, ICEAGE.every); return true;
    case 'rime': for (const v of mates(a, h, u, sk.range)) { const o = heroOf(a, v)!; boost(a, o, 'rime', RIME.sec, { taken: RIME.taken }); a.info.get(v.uid)!.rime = { at: now, until: now + RIME.sec * vigor() }; emit(a.b, 'ring', v.pos, h.def.color, { life: 0.5, size: 70 }); } return true;
    case 'bellows': E.breath = { art: art(), at: now, n: 0, dmg: D, len: sk.range, half: sk.size * Math.PI / 180 }; return true;
    case 'oil': add('oil', OIL.late, OIL.sec * vigor()); return true;
    case 'smelter': a.elems = a.elems.filter((e) => !(e.kind === 'smelter' && e.hero === h.id)); add('smelter', SMELTER.late, SMELTER.sec, SMELTER.every, openSpot(p, u.pos)); return true;
    case 'firestorm': add('storm', STORM.late, STORM.sec, STORM.every); return true;
  }
  return false;
}
/** 쓰러지면 접시도 저울도 불길도 비운다. 땅에 놓은 것은 남는다 */
export function clearElements(h: HeroSt): void { h.elem = newElem(); }

function pour(a: ArenaState, h: HeroSt, u: UnitState, s: NonNullable<HeroElem['settle']>): void {
  const b = a.b, now = b.time, full = fullOf(h); s.done = true;
  if (s.left) {
    h.elem.panL = 0; const l = mates(a, h, u, s.r), hp = ((SETTLE.flat + SETTLE.up * upsOf(h.level)) * ease(h) + s.L * full * SETTLE.share / Math.max(1, l.length)) * power();
    for (const v of l) { const i = a.info.get(v.uid)!, c = i.cocoon, own = c && c.hp > 0 && now < c.until ? c.hp : 0; const got = hp * shielded(a, v) + own; i.cocoon = { hp: got, max: got, at: now, until: now + SETTLE.sec, gilt: true }; emit(b, 'ember', v.pos, '#ffe6a8', { count: 8, speed: 50, life: 0.8, size: 2.6 }); }
    return;
  }
  h.elem.panR = 0; const had = unitOf(a, s.foe), t = had && !guarded(a, had) && d2(had.pos, u.pos) < (s.r + 120) ** 2 ? had : heaviest(a, h, u, s.r); if (!t) return;
  a.elems.push(make(a, h, 'light', t.pos, 46 + 26 * s.R, 0, 0, 0.75, u.pos)); hurt(a, t, s.dmg + s.R * full * SETTLE.light, { hero: h.id, uid: u.uid, poured: true }); sound(b, 'boomSmall', t.pos);
}
/** 최후의 저울이 돌려줄 수 있는 피해의 끝 */
export const capOf = (h: HeroSt, tag?: number): number => (LASTSCALE.cap + LASTSCALE.up * upsOf(h.level)) * powerOf(tag);
function release(a: ArenaState, h: HeroSt, u: UnitState, s: NonNullable<HeroElem['scale']>): void {
  const from: HitFrom = { hero: h.id, uid: u.uid, poured: true }, near = [...preyOf(a, h.side)].filter((t) => !guarded(a, t) && d2(t.pos, u.pos) <= (s.r + t.radius) ** 2), n = near.filter((t) => heroOf(a, t)).length, back = Math.min(capOf(h, s.art), s.sum * LASTSCALE.back) / Math.max(1, n);
  a.elems.push(make(a, h, 'verdict', u.pos, s.r, 0, 0, 0.9, u.pos));
  for (const t of near) { if (heroOf(a, t)) a.elems.push(make(a, h, 'light', t.pos, 60, 0, 0, 0.75, u.pos)); hurt(a, t, s.dmg + (heroOf(a, t) ? back : 0), from); }
  sound(a.b, 'boomBig', u.pos); a.b.shake = Math.max(a.b.shake, 0.45);
}
/** 불길을 뿜는 중인가 (평타는 치지 못한다) */
export const breathing = (h: HeroSt): boolean => !!h.elem.breath;

/** 물리 한 번마다 */
export function tickElements(a: ArenaState): void {
  const b = a.b, now = b.time, due = (t: number): boolean => now >= t - 1e-6;
  for (const h of acts(a.heroes)) {
    const E = h.elem, u = bodyOf(a, h); if (!u) continue;
    if (E.shift && due(E.shift)) { E.shift = 0; const l = mates(a, h, u, h.def.skills[1].range); even(l, powerOf(E.shiftArt)); [E.panL, E.panR] = [E.panR, E.panL]; for (const v of l) { emit(b, 'ring', v.pos, '#ffe6a8', { life: 0.5, size: 70 }); emit(b, 'ember', v.pos, '#fff2cf', { count: 8, speed: 60, life: 0.8, size: 2.6 }); } }
    if (E.settle) { if (!E.settle.done && due(E.settle.at + SETTLE.late)) { enter(E.settle.art); pour(a, h, u, E.settle); enter(); } if (E.settle && due(E.settle.at + SETTLE.calm)) E.settle = null; }
    if (E.scale && due(E.scale.until)) { const s = E.scale; E.scale = null; enter(s.art); release(a, h, u, s); enter(); }
    const f = E.breath; if (!f) continue;
    if (helpless(a, u) || guarded(a, u)) { E.breath = null; continue; }
    if (h.ai) { // 컴퓨터는 뿜는 동안 가까운 적 영웅 쪽으로 몸을 돌린다
      let t: UnitState | null = null; for (const o of a.heroes) { const v = o.side !== h.side ? bodyOf(a, o) : null; if (v && !guarded(a, v) && seen(a, h.side, v) && d2(v.pos, u.pos) < (f.len + 90) ** 2 && (!t || d2(v.pos, u.pos) < d2(t.pos, u.pos))) t = v; }
      if (t) { const w = Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x) - u.facing, d = Math.atan2(Math.sin(w), Math.cos(w)), m = 6 * STEP; u.facing += Math.max(-m, Math.min(m, d)); u.turretAngle = u.facing; }
    }
    enter(f.art);
    while (f.n < BELLOWS.n && due(f.at + BELLOWS.every * (f.n + 1))) {
      f.n++;
      for (const t of [...preyOf(a, h.side)]) {
        const x = t.pos.x - u.pos.x, y = t.pos.y - u.pos.y, l = Math.hypot(x, y); if (l > f.len + t.radius) continue; const w = Math.atan2(y, x) - u.facing, off = Math.abs(Math.atan2(Math.sin(w), Math.cos(w)));
        if (l > t.radius + u.radius && off > f.half + Math.asin(Math.min(1, t.radius / l))) continue; hurt(a, t, f.dmg, { hero: h.id, uid: u.uid }); if (f.n % 2) burnBy(a, h, t, 1);
      }
    }
    enter(); if (f.n >= BELLOWS.n) E.breath = null;
  }
  for (const u of [...b.units]) {
    const i = a.info.get(u.uid); if (!i || u.hp <= 0) continue; const c = i.chill, f = i.burn;
    if (c && now < c.until && c.n) doing(c.hero ?? null, () => slow(a, u, CHILL.slow * c.n, 0.1));
    if (!f) continue;
    if (due(f.next) && f.next <= f.until + 1e-6) { f.next += BURN.every; const h = a.heroes[f.hero]; hurt(a, u, heroAtk(h) * BURN.atk * BURN.every * f.n, { hero: h.id, uid: h.uid, echo: true, sear: true }); }
    if (now >= f.until && i.burn === f && f.next > f.until + 1e-6) i.burn = undefined;
  }
  if (!a.elems.length) return;
  const fresh: Elem[] = [];
  for (const e of by([...a.elems])) {
    const h = a.heroes[e.hero], from: HitFrom = { hero: e.hero, uid: h.uid }, inside = (r = e.r): UnitState[] => [...preyOf(a, e.side)].filter((t) => !guarded(a, t) && d2(t.pos, e.pos) <= (r + t.radius) ** 2);
    if (!due(e.at)) continue;
    switch (e.kind) {
      case 'plate': if (e.lit) break; e.lit = now; for (const t of inside()) strip(a, t); blast(a, e.side, e.pos, e.r, e.dmg, from, (t) => { if (!fixed(kindOf(a, t))) a.info.get(t.uid)!.bareUntil = now + LEVELER.sec * vigor(); }); sound(b, 'boomSmall', e.pos); e.until = now + 0.7; break;
      case 'spear': if (e.lit) break; e.lit = now; blast(a, e.side, e.pos, e.r, e.dmg, from, (t) => { slow(a, t, ICEFALL.slow, ICEFALL.sec); chillBy(a, t, ICEFALL.chill); }); sound(b, 'boomSmall', e.pos); e.until = now + 1; break;
      case 'blizzard': case 'iceage': {
        const Z = e.kind === 'iceage' ? ICEAGE : BLIZZARD; if (e.lit) break;
        while (due(e.next) && e.next <= e.until + 1e-6) { e.next += Z.every; e.n++; blast(a, e.side, e.pos, e.r, e.dmg, from, (t) => { if (e.n % 2) chillBy(a, t, 1); }); }
        if (due(e.until)) { e.lit = now; for (const t of inside()) freeze(a, t, Z.freeze); emit(b, 'ring', e.pos, '#dff4ff', { life: 0.6, size: e.r * 2 }); if (e.kind === 'iceage') { sound(b, 'boomBig', e.pos); b.shake = Math.max(b.shake, 0.4); } e.until = now + 0.8; }
        else for (const t of inside()) slow(a, t, Z.slow, 0.1);
        break;
      }
      case 'oil': {
        if (e.lit) break; const l = inside(); if (due(e.until)) break; for (const t of l) slow(a, t, OIL.slow, 0.1);
        if (!l.some((t) => burnOf(a, t) > 0)) break;
        e.lit = now; e.until = now + OIL.flare; blast(a, e.side, e.pos, e.r, e.dmg, from, (t) => burnBy(a, h, t, OIL.burn)); sound(b, 'boomSmall', e.pos); b.shake = Math.max(b.shake, 0.18); break;
      }
      case 'smelter': {
        if (e.lit) break; for (const o of a.heroes) { const v = o.side === e.side ? bodyOf(a, o) : null; if (v && !guarded(a, v) && d2(v.pos, e.pos) <= (e.r + v.radius) ** 2) { const had = o.boosts.find((x) => x.id === 'smelter'); if (had) had.until = now + 0.3; else boost(a, o, 'smelter', 0.3, { atk: SMELTER.atk }); } }
        while (due(e.next) && e.next <= e.until + 1e-6) { e.next += SMELTER.every; for (const t of inside()) burnBy(a, h, t, 1); }
        if (due(e.until)) { e.lit = now; e.until = now + 0.8; blast(a, e.side, e.pos, e.r, e.dmg, from); sound(b, 'boomBig', e.pos); b.shake = Math.max(b.shake, 0.3); } break;
      }
      case 'storm': {
        if (due(e.until)) break;
        let to: UnitState | null = null; for (const o of a.heroes) { const v = o.side !== e.side ? bodyOf(a, o) : null; if (v && !guarded(a, v) && seen(a, e.side, v) && (!to || d2(v.pos, e.pos) < d2(to.pos, e.pos))) to = v; }
        if (to) { const l = Math.sqrt(d2(to.pos, e.pos)), k = Math.min(1, STORM.speed * STEP / Math.max(1, l)); e.pos.x += (to.pos.x - e.pos.x) * k; e.pos.y += (to.pos.y - e.pos.y) * k; }
        if (!e.lit || d2(e.pos, e.last) > STORM.gap ** 2) { e.lit = now; e.last = { ...e.pos }; fresh.push(make(a, h, 'trail', e.pos, STORM.trail, 0, 0, STORM.keep, e.pos)); }
        while (due(e.next) && e.next <= e.until + 1e-6) { e.next += STORM.every; e.n++; blast(a, e.side, e.pos, e.r, e.dmg, from, (t) => { if (e.n % 2) burnBy(a, h, t, 1); }); }
        break;
      }
      case 'trail': for (const t of inside()) { const i = a.info.get(t.uid)!; if (now - (i.trodAt ?? -9) >= 1) { i.trodAt = now; burnBy(a, h, t, 1); } } break;
    }
  }
  a.elems = a.elems.concat(fresh).filter((e) => now < e.until - 1e-6);
}
