/**
 * 카야·무영·시구르의 규칙.
 * 카야: 적에게 돌아가며 붙는 수배, 올가미, 구른 자리에 남는 연막, 겨누고 쏘는 한 발, 정오의 여섯 발.
 * 무영: 세 탈(붉은 탈·검은 탈·흰 탈)과 신명, 맴돌기, 탈 던지기, 놀이판.
 * 시구르: 던져 꽂고 되부르는 도끼와 나이테, 장작 패기, 쓰러진 언 나무, 천년목.
 * 땅에 남거나 곧 일어날 것은 a.roves 에, 지금 쓴 탈·꽂아 둔 도끼·나이테·수배는 영웅(h.rove)에 적는다. 주사위는 쓰지 않는다.
 */
import { WAY, art, by, enter, acts, doing } from './diary';
import { vigor } from './grade';
import { sound } from '../engine/fx';
import type { Side, UnitState, Vec2 } from '../engine/types';
import type { ArenaSkill } from './heroes';
import { helpless } from './dread';
import { freeze, frozen } from './elements';
import { segD2 } from './ground';
import { openSpot, rooted } from './links';
import { drag } from './moves';
import { RULES } from './modes';
import { blast, bodyOf, boost, cdOf, d2, dist, give, guarded, heal, heroOf, hurt, inSky, kindOf, leap, pop, preyOf, refreshHero, seen, slow, stun, stunned, type ArenaState, type HeroSt, type HitFrom } from './rules';

/* ───────────── 카야 ───────────── */
/** 현상금: 쓰러뜨렸을 때 · 도왔을 때 더 받는 골드 */
export const BOUNTY = { kill: 60, help: 40 };
/** 올가미: 떨어지기까지 · 묶는 시간 */
export const LASSO = { late: 0.45, stun: 0.8 };
/** 연막: 남는 시간 · 넓이 · 줄어드는 사거리는 어둠과 같다 (ground.ts DARK.range) */
export const SMOKE = { sec: 4, r: 110 };
/** 정조준: 겨누는 시간 · 잃은 체력만큼 더 아픈 정도(체력이 바닥일 때) */
export const EYE = { aim: 0.7, lost: 1 };
/** 정오의 여섯 발: 첫 발까지 · 다음 발까지 · 발수 · 같은 영웅에게 이어 쏠 때 남는 세기 */
export const NOON = { late: 0.8, every: 0.25, n: 6, fade: 0.75 };
/* ───────────── 무영 ───────────── */
export type Face = 0 | 1 | 2;
export const FACES = ['붉은 탈', '검은 탈', '흰 탈'] as const;
/** 탈의 힘: 닿는 거리 · 공격력 · 덜 받는 피해 · 1초마다 회복 */
export const MASK = { r: 240, atk: 0.12, taken: 0.1, heal: 0.008 };
/** 탈을 바꾸는 순간: 터지기까지 · 어지러움 · 회복 */
export const TURN = { late: 0.2, stun: 0.5, heal: 0.05 };
export const VERVE = { max: 5, sec: 10, aspd: 0.06, speed: 0.03 };
export const WHIRLING = { sec: 2.5, every: 0.5, taken: 0.2, speed: 0.15 };
/** 탈 던지기: 떨어지기까지 · 검은 탈의 피해와 어지러움 · 흰 탈의 회복과 느려짐 */
export const TOSS = { late: 0.45, dark: 60, stun: 0.9, heal: 0.09, slow: 0.4, slowFor: 2 };
export const REVEL = { late: 0.5, sec: 8, first: 0.3, every: 1.5, n: 6, stun: 0.6, heal: 0.06 };
/* ───────────── 시구르 ───────────── */
/** 도끼: 날아가는 시간 · 꽂혀 있는 시간 · 꽂힐 때의 몫 · 느려지는 둘레 · 돌아오는 빠르기와 반폭 · 얼리는 시간 · 다시 부를 수 있기까지 */
export const AXE = { fly: 0.3, sec: 6, land: 0.6, slowR: 110, slow: 0.3, speed: 900, wide: 36, freeze: 0.6, again: 0.5 };
/** 맨주먹 */
export const FIST = { atk: 0.3, speed: 0.15 };
/** 나이테: 가장 많이 · 병사와 괴수 · 영웅 · 공격력 · 덜 받는 피해 · 줄기 시작하기까지 · 하나씩 주는 사이 */
export const RINGS = { max: 10, troop: 1, hero: 3, atk: 0.015, taken: 0.01, keep: 8, drop: 2 };
export const CHOP = { late: 0.35, held: 1.4, ice: 95, iceDmg: 0.7, freeze: 0.7 };
export const TIMBER = { late: 0.6, freeze: 0.9, sec: 5, slow: 0.35 };
/** 천년목: 도끼질 세 번의 때 · 쓰러지는 때 · 얼리는 시간 · 누워 있는 시간(그림만) */
export const TREE = { cuts: [0.4, 0.8, 1.2], late: 1.6, freeze: 1.5, rest: 1.2 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.8;

export type RoveKind = 'lasso' | 'smoke' | 'aim' | 'noon' | 'turn' | 'whirl' | 'toss' | 'revel' | 'axe' | 'back' | 'chop' | 'ice' | 'timber' | 'tree';
export interface Rove {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: RoveKind; hero: number; side: Side;
  /** 가운데. 줄(aim·timber·tree)은 시작점, 돌아오는 도끼(back)는 지금 있는 자리 */ pos: Vec2;
  /** 줄의 끝점 (줄이 아니면 pos 와 같다) */ to: Vec2;
  /** 반지름. 줄은 길이 */ r: number; /** 줄의 반폭 */ wide: number;
  dmg: number; from: Vec2; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수 */ n: number; /** 갑자기 치워진 때 */ gone: number;
  /** 무영의 탈 */ face: Face;
  /** 총알이나 도끼가 닿은 자리와 때 (그림만) */ hits: Array<{ at: number; x: number; y: number }>;
  /** 적마다 맞은 횟수 */ tally: Map<number, number>;
}
export interface HeroRove {
  /** 카야: 수배한 적 영웅의 번호 (없으면 -1) */ want: number;
  /** 겨누거나 찍는 중: 그것의 번호와 끝나는 때. 그동안 걷지도, 공격하지도, 다른 스킬을 쓰지도 못한다 */ lock: { id: number; until: number } | null;
  /** 무영: 지금 쓴 탈 · 마지막으로 바꾼 때 · 신명 */ mask: Face; maskAt: number; verve: number;
  /** 무영: 맴돌기가 끝나는 때 */ whirlUntil: number;
  /** 시구르: 손을 떠난 도끼의 번호 · 던진 때 · 스킬의 온전한 대기 */ axe: { id: number; at: number; cd: number } | null;
  /** 시구르: 나이테 · 다음에 하나 줄어드는 때 */ rings: number; ringAt: number;
}
export const newRove = (): HeroRove => ({ want: -1, lock: null, mask: 0, maskAt: -99, verve: 0, whirlUntil: 0, axe: null, rings: 0, ringAt: 0 });
export const ROVES: ReadonlySet<string> = new Set(['lasso', 'smoke', 'deadeye', 'noon', 'mask', 'whirl', 'toss', 'revel', 'axe', 'chop', 'timber', 'greattree']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
/** 효과가 나고 있나 */
export const onRove = (a: ArenaState, p: Rove): boolean => !p.gone && due(a, p.at) && a.b.time < p.until - 1e-6;
/** 아직 오지 않은 것인가 (보고 피할 수 있다) */
export const coming = (a: ArenaState, p: Rove): boolean => !p.gone && a.b.time < p.at;
const stiff = (a: ArenaState, t: UnitState): boolean => { const k = kindOf(a, t); return k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor'; };
/** 줄 위에 있나 */
export const onLine = (p: Rove, q: Vec2, pad = 0): boolean => segD2(q, p.pos, p.to) <= (p.wide + pad) ** 2;
export const isLine = (k: RoveKind): boolean => k === 'aim' || k === 'timber' || k === 'tree';
const make = (a: ArenaState, h: HeroSt, kind: RoveKind, pos: Vec2, r: number, dmg: number, dir: number, from: Vec2, late: number, sec: number): Rove => {
  const now = a.b.time, e: Rove = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, to: { ...pos }, r, wide: 0, dmg, from: { ...from }, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, face: 0, hits: [], tally: new Map() };
  a.roves.push(e); return e;
};
const line = (p: Rove, size: number): Rove => { p.wide = size / 2; p.to = { x: p.pos.x + Math.cos(p.dir) * p.r, y: p.pos.y + Math.sin(p.dir) * p.r }; return p; };
const mark = (a: ArenaState, p: Rove, q: Vec2): void => { if (p.hits.length > 23) p.hits.shift(); p.hits.push({ at: a.b.time, x: q.x, y: q.y }); };
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
/** 스킬의 단계를 타지 않게 표를 내려놓고 한다 (패시브) */
const bare = (f: () => void): void => { const t = art(); enter(); f(); enter(t); };
const free = (h: HeroSt): void => { h.rove.lock = null; h.holdUntil = 0; };

/** 겨누거나 찍는 중이라 다른 것을 못 하나 */
export const locked = (a: ArenaState, h: HeroSt): boolean => !!h.rove.lock && a.b.time < h.rove.lock.until;
/** 맴도는 동안에는 평타를 치지 않는다 */
export const whirling = (a: ArenaState, h: HeroSt): boolean => a.b.time < h.rove.whirlUntil;

/* ───────────── 카야 ───────────── */

const chasers = (a: ArenaState, v: HeroSt): HeroSt[] => a.heroes.filter((h) => h.def.key === 'kaya' && h.side !== v.side && h.rove.want === v.id);
/** 카야의 수배가 붙었나 */
export const wanted = (a: ArenaState, v: HeroSt): boolean => chasers(a, v).length > 0;
const nextWant = (a: ArenaState, h: HeroSt, last: number): number => { const l = a.heroes.filter((o) => o.side !== h.side).map((o) => o.id); return l.find((id) => id > last) ?? l[0] ?? -1; };
/** 영웅 v 가 쓰러졌다. by 는 쓰러뜨린 영웅, near 는 요즘 때린 영웅들 */
export function payBounty(a: ArenaState, v: HeroSt, killer: number, near: number[], at: Vec2): void {
  for (const h of chasers(a, v)) {
    const n = h.id === killer ? BOUNTY.kill : near.includes(h.id) ? BOUNTY.help : 0; if (!n) continue;
    bare(() => give(a, h, 0, n, WAY.hero)); if (h.me) pop(a, { x: at.x, y: at.y + 26 }, `현상금 +${Math.round(n * RULES[a.rule].gold)}`, 'gold', true);
    h.rove.want = nextWant(a, h, v.id);
  }
}
/** 적의 연막에 들어 사거리가 줄었나 (괴수는 누구의 연막이든) */
export const smoked = (a: ArenaState, u: UnitState): boolean => a.roves.some((p) => p.kind === 'smoke' && onRove(a, p) && (p.side !== u.side || kindOf(a, u) === 'beast') && d2(p.pos, u.pos) <= p.r ** 2);
export const smoky = (a: ArenaState): boolean => a.roves.some((p) => p.kind === 'smoke' && onRove(a, p));
/** 정조준 한 발이 이 적에게 더 아픈 정도 */
export const eyeMul = (t: UnitState): number => 1 + EYE.lost * (1 - Math.max(0, t.hp) / t.stats.maxHp);
function fire(a: ArenaState, h: HeroSt, p: Rove): void {
  const from: HitFrom = { hero: h.id, uid: h.uid }, cx = Math.cos(p.dir), cy = Math.sin(p.dir), far = (t: UnitState) => (t.pos.x - p.pos.x) * cx + (t.pos.y - p.pos.y) * cy;
  let end = p.r;
  for (const t of [...preyOf(a, p.side)].filter((t) => !guarded(a, t) && far(t) > -t.radius && onLine(p, t.pos, t.radius)).sort((q, w) => far(q) - far(w) || q.uid - w.uid)) {
    const foe = heroOf(a, t); mark(a, p, t.pos); hurt(a, t, p.dmg * (foe ? eyeMul(t) : 1), from);
    if (!foe) continue; end = Math.max(20, far(t)); if (t.hp <= 0) { h.cds[2] = 0; p.face = 1; } break;
  }
  p.r = end; p.to = { x: p.pos.x + cx * end, y: p.pos.y + cy * end }; jolt(a, h, 0.35, 0.12);
}
function shoot(a: ArenaState, h: HeroSt, u: UnitState, p: Rove): void {
  const l = [...preyOf(a, p.side)].filter((t) => !guarded(a, t) && !inSky(a, t) && !stiff(a, t) && seen(a, p.side, t) && d2(t.pos, u.pos) <= (p.r + t.radius) ** 2 && (kindOf(a, t) !== 'beast' || a.info.get(t.uid)?.rage != null));
  const top = l.filter((t) => heroOf(a, t)), n = (t: UnitState) => p.tally.get(t.uid) ?? 0, t = (top.length ? top : l).sort((q, w) => n(q) - n(w) || d2(q.pos, u.pos) - d2(w.pos, u.pos) || q.uid - w.uid)[0];
  if (!t) return; const k = n(t); p.tally.set(t.uid, k + 1); u.facing = u.turretAngle = p.dir = Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x);
  mark(a, p, t.pos); hurt(a, t, p.dmg * (heroOf(a, t) ? NOON.fade ** k : 1), { hero: h.id, uid: h.uid }); jolt(a, h, 0.2, 0.08);
}

/* ───────────── 무영 ───────────── */

export const nextFace = (h: HeroSt): Face => ((h.rove.mask + 1) % 3) as Face;
export const verveOf = (a: ArenaState, h: HeroSt): number => (a.b.time < h.rove.maskAt + VERVE.sec ? h.rove.verve : 0);
function turn(a: ArenaState, h: HeroSt): void {
  const R = h.rove; R.verve = Math.min(VERVE.max, verveOf(a, h) + 1); R.mask = nextFace(h); R.maskAt = a.b.time;
  bare(() => boost(a, h, 'verve', VERVE.sec, { aspd: VERVE.aspd * R.verve, speed: VERVE.speed * R.verve }));
}
/** 이 자리의 우리 편에게 지금 듣는 탈의 힘 (겹치는 탈은 한 번만) */
export function facesAt(a: ArenaState, side: Side, q: Vec2): [boolean, boolean, boolean] {
  const on: [boolean, boolean, boolean] = [false, false, false];
  for (const h of a.heroes) { if (h.def.key !== 'muyoung' || h.side !== side) continue; const u = bodyOf(a, h); if (u && d2(u.pos, q) <= MASK.r ** 2) on[h.rove.mask] = true; }
  for (const p of a.roves) if (p.kind === 'revel' && p.side === side && onRove(a, p) && d2(p.pos, q) <= p.r ** 2) on[0] = on[1] = on[2] = true;
  return on;
}
/** 0.5초마다 탈의 힘을 나눈다 */
function lend(a: ArenaState): void {
  if (!a.heroes.some((h) => h.def.key === 'muyoung')) return;
  for (const o of a.heroes) {
    const v = bodyOf(a, o); if (!v) continue; const [red, dark, pale] = facesAt(a, o.side, v.pos);
    if (red) boost(a, o, 'maskRed', 0.8, { atk: MASK.atk }); if (dark) boost(a, o, 'maskDark', 0.8, { taken: MASK.taken }); if (pale && v.hp < v.stats.maxHp) doing(a.heroes.find((h) => h.def.key === 'muyoung' && h.side === o.side)?.id ?? null, () => heal(a, v, v.stats.maxHp * MASK.heal * 0.5));
  }
}
/** 탈 하나가 울린다: 붉은 탈은 피해, 검은 탈은 어지러움(피해가 있으면 함께), 흰 탈은 회복 */
function peal(a: ArenaState, p: Rove, face: Face, daze: number, mend: number, chill = 0): void {
  const from: HitFrom = { hero: p.hero, uid: a.heroes[p.hero].uid };
  if (face === 0) { blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => mark(a, p, t.pos)); return; }
  for (const t of [...preyOf(a, p.side)]) {
    if (guarded(a, t) || d2(t.pos, p.pos) > (p.r + t.radius) ** 2) continue;
    if (face === 1) { if (p.dmg > 0) hurt(a, t, p.dmg, from); if (t.hp > 0) stun(a, t, daze); mark(a, p, t.pos); } else if (chill) slow(a, t, chill, TOSS.slowFor);
  }
  if (face === 2) for (const o of a.heroes) { const v = o.side === p.side ? bodyOf(a, o) : null; if (v && d2(v.pos, p.pos) <= (p.r + v.radius) ** 2) { heal(a, v, v.stats.maxHp * mend); mark(a, p, v.pos); } }
}

/* ───────────── 시구르 ───────────── */

/** 손을 떠난 도끼 (꽂히러 가는 중이거나 꽂혀 있거나) */
export const axeOf = (a: ArenaState, h: HeroSt): Rove | null => { const id = h.rove.axe?.id; return id === undefined ? null : a.roves.find((p) => p.id === id && !p.gone) ?? null; };
/** 땅에 꽂혀 있는 도끼 */
export const planted = (a: ArenaState, h: HeroSt): Rove | null => { const p = axeOf(a, h); return p?.kind === 'axe' && due(a, p.at) ? p : null; };
/** 다시 쓰면 도끼가 돌아오나 */
export const canRecall = (a: ArenaState, h: HeroSt): boolean => !!planted(a, h);
/** 맨주먹인가 */
export const barehand = (h: HeroSt): boolean => !!h.rove.axe;
function callBack(a: ArenaState, h: HeroSt, p: Rove): void {
  const u = bodyOf(a, h); p.gone = a.b.time; if (!u || !h.rove.axe) return;
  const was = art(); enter(p.art); const e = make(a, h, 'back', p.pos, AXE.wide, p.dmg, Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x), p.pos, 0, 4); enter(was);
  e.wide = AXE.wide; h.rove.axe.id = e.id; h.cds[0] = 9; sound(a.b, 'thrust', p.pos);
}
/** 도끼가 손에 돌아왔다: 던진 때부터 셈한 대기 시간으로 */
function caught(a: ArenaState, h: HeroSt): void {
  const X = h.rove.axe; if (!X) return; h.cds[0] = Math.max(0.5, X.cd - (a.b.time - X.at)); h.rove.axe = null;
  h.boosts = h.boosts.filter((x) => x.id !== 'fists'); refreshHero(a, h);
}
function ring(a: ArenaState, h: HeroSt, n: number): void {
  const R = h.rove; R.rings = Math.max(0, Math.min(RINGS.max, R.rings + n)); R.ringAt = a.b.time + (n > 0 ? RINGS.keep : RINGS.drop);
  bare(() => { if (R.rings) boost(a, h, 'rings', 9999, { atk: RINGS.atk * R.rings, taken: RINGS.taken * R.rings }); else { h.boosts = h.boosts.filter((x) => x.id !== 'rings'); refreshHero(a, h); } });
}
function flyBack(a: ArenaState, h: HeroSt, u: UnitState, p: Rove, dt: number): void {
  const l = dist(p.pos, u.pos), k = Math.min(1, AXE.speed * dt / Math.max(1, l)), was = { ...p.pos }; p.dir = Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x); p.pos = { x: was.x + (u.pos.x - was.x) * k, y: was.y + (u.pos.y - was.y) * k };
  for (const t of [...preyOf(a, p.side)]) {
    if (p.tally.has(t.uid) || guarded(a, t) || inSky(a, t) || segD2(t.pos, was, p.pos) > (p.wide + t.radius) ** 2) continue;
    p.tally.set(t.uid, 1); mark(a, p, t.pos); hurt(a, t, p.dmg, { hero: h.id, uid: h.uid }); if (t.hp > 0) freeze(a, t, AXE.freeze); if (!stiff(a, t)) ring(a, h, heroOf(a, t) ? RINGS.hero : RINGS.troop); sound(a.b, 'shotShard', t.pos);
  }
  if (k >= 1 || a.b.time > p.until - 0.05) { p.gone = a.b.time; caught(a, h); }
}
const stuck = (a: ArenaState, t: UnitState): boolean => frozen(a, t) || stunned(a, t) || rooted(a, t);

/* ───────────── 스킬 ───────────── */

/** 탈과 도끼에 따라 달라지는 스킬의 꼴. 같은 꼴은 한 번만 만든다 */
const FORMS = new WeakMap<ArenaSkill, Map<string, ArenaSkill>>();
const form = (s: ArenaSkill, key: string, v: Partial<ArenaSkill>): ArenaSkill => { let m = FORMS.get(s); if (!m) FORMS.set(s, m = new Map()); let f = m.get(key); if (!f) m.set(key, f = { ...s, ...v }); return f; };
/** 지금 쓰면 나갈 꼴 (dread.ts 의 skillNow 가 부른다) */
export function roveForm(a: ArenaState, h: HeroSt, s: ArenaSkill): ArenaSkill {
  switch (s.id) {
    case 'mask': return nextFace(h) === 0 ? s : form(s, `m${nextFace(h)}`, { dmg: 0 });
    case 'toss': return h.rove.mask === 0 ? s : h.rove.mask === 1 ? form(s, 't1', { dmg: TOSS.dark, use: 'hold' }) : form(s, 't2', { dmg: 0, use: 'aid' });
    case 'axe': return h.rove.axe ? form(s, 'back', { aim: 'self', range: 60, size: 60, use: 'call' }) : s;
    case 'chop': return planted(a, h) ? form(s, 'ice', { use: 'call' }) : s; // 꽂아 둔 도끼에서도 얼음이 솟으므로 앞이 비어도 쓸 까닭이 있다
    default: return s;
  }
}
/** 도끼가 날아가거나 돌아오는 동안에는 다시 부를 수 없다 */
export const roveNo = (a: ArenaState, h: HeroSt, sk: ArenaSkill): string => (sk.id === 'axe' && h.rove.axe && !planted(a, h) ? '도끼가 아직 날아가고 있습니다' : '');

export function useRove(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number): void {
  const now = a.b.time, R = h.rove, put = (kind: RoveKind, pos: Vec2, r: number, late: number, sec: number): Rove => make(a, h, kind, pos, r, D, dir, u.pos, late, sec);
  const hold = (e: Rove, sec: number): void => { R.lock = { id: e.id, until: now + sec }; h.holdUntil = Math.max(h.holdUntil, now + sec); };
  switch (sk.id) {
    case 'lasso': put('lasso', p, sk.size, LASSO.late, 0.02); return;
    case 'smoke': { const from = { ...u.pos }; leap(a, u, p); put('smoke', from, SMOKE.r, 0, SMOKE.sec * vigor()).to = { ...u.pos }; u.cooldown = 0; h.movedAt = now; return; }
    case 'deadeye': hold(line(put('aim', u.pos, sk.range, EYE.aim, 0.02), sk.size), EYE.aim); return;
    case 'noon': { const sec = NOON.every * (NOON.n - 1) + 0.02; hold(put('noon', u.pos, sk.size, NOON.late, sec), NOON.late + sec); return; }
    case 'mask': turn(a, h); put('turn', u.pos, sk.size, TURN.late, 0.02).face = R.mask; return;
    case 'whirl': put('whirl', u.pos, sk.size, 0, WHIRLING.sec + 0.02); R.whirlUntil = now + WHIRLING.sec; boost(a, h, 'whirl', WHIRLING.sec / vigor(), { taken: WHIRLING.taken, speed: WHIRLING.speed }); return;
    case 'toss': put('toss', p, sk.size, TOSS.late, 0.02).face = R.mask; return;
    case 'revel': put('revel', u.pos, sk.size, REVEL.late, REVEL.sec); return;
    case 'axe': {
      const on = planted(a, h); if (on) { callBack(a, h, on); return; }
      const e = put('axe', openSpot(p, u.pos), sk.size, AXE.fly, AXE.sec); R.axe = { id: e.id, at: now, cd: cdOf(a, h, 0) }; h.cds[0] = AXE.again;
      bare(() => boost(a, h, 'fists', 99, { atk: -FIST.atk, speed: FIST.speed })); return;
    }
    case 'chop': { put('chop', u.pos, sk.range, CHOP.late, 0.02).wide = sk.size; const x = planted(a, h); if (x) put('ice', x.pos, CHOP.ice, CHOP.late, 0.02).dmg = D * CHOP.iceDmg; return; }
    case 'timber': line(put('timber', u.pos, sk.range, TIMBER.late, TIMBER.sec * vigor()), sk.size); return;
    case 'greattree': hold(line(put('tree', u.pos, sk.range, TREE.late, TREE.rest), sk.size), TREE.late); return;
  }
}
/** 쓰러지거나 자리를 새로 잡으면 놓은 것이 모두 사라지고 도끼가 손에 돌아온다. 수배와 쓴 탈은 남는다 */
export function clearRove(a: ArenaState, h: HeroSt): void {
  const now = a.b.time, R = h.rove; for (const p of a.roves) if (p.hero === h.id && !p.gone && now < p.until) p.gone = now;
  if (R.axe) h.cds[0] = Math.max(0.5, R.axe.cd - (now - R.axe.at)); if (R.lock) h.holdUntil = 0;
  h.boosts = h.boosts.filter((x) => x.id !== 'fists' && x.id !== 'rings' && x.id !== 'verve' && x.id !== 'whirl'); h.rove = { ...newRove(), want: R.want, mask: R.mask };
}

/** 물리 한 번마다 */
export function tickRove(a: ArenaState, dt: number): void {
  const b = a.b, now = b.time;
  for (const h of acts(a.heroes)) {
    const R = h.rove; if (h.def.key === 'kaya' && R.want < 0) R.want = nextWant(a, h, -1);
    if (R.rings && !a.winner && now >= R.ringAt) ring(a, h, -1);
    if (R.lock && now >= R.lock.until) R.lock = null;
  }
  if (!a.winner && Math.floor(now * 2 + 1e-6) !== Math.floor((now - dt) * 2 + 1e-6)) lend(a);
  if (!a.roves.length) return;
  for (const p of by([...a.roves])) {
    const h = a.heroes[p.hero], u = bodyOf(a, h), from: HitFrom = { hero: p.hero, uid: h.uid };
    if (a.winner && !p.gone && now < p.until) { p.gone = now; if (h.rove.lock?.id === p.id) free(h); } if (p.gone) continue;
    if (h.rove.lock?.id === p.id && u) {
      // 천년목은 한번 찍기 시작하면 끝까지 쓰러뜨린다. 겨누는 것은 묶이면 끊긴다
      if (p.kind !== 'tree' && helpless(a, u)) { p.gone = now; free(h); continue; }
      if (p.kind !== 'tree') { p.pos = { ...u.pos }; if (p.kind === 'aim') { p.to = { x: p.pos.x + Math.cos(p.dir) * p.r, y: p.pos.y + Math.sin(p.dir) * p.r }; u.facing = u.turretAngle = p.dir; } }
    }
    if (p.kind === 'whirl' && u) p.pos = { ...u.pos };
    if (p.kind === 'tree') while (p.n < TREE.cuts.length && due(a, p.born + TREE.cuts[p.n])) { p.n++; jolt(a, h, 0.15, 0.06); }
    if (!due(a, p.at)) continue;
    switch (p.kind) {
      case 'lasso': if (!p.n) { p.n = 1; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { mark(a, p, t.pos); drag(a, t, p.pos, 22); stun(a, t, LASSO.stun); }); jolt(a, h, 0.2, 0.08); } break;
      case 'aim': if (!p.n && u) { p.n = 1; fire(a, h, p); } break;
      case 'noon': while (u && p.n < NOON.n && due(a, p.at + p.n * NOON.every)) { p.n++; shoot(a, h, u, p); } break;
      case 'turn': if (!p.n) { p.n = 1; if (u) p.pos = { ...u.pos }; peal(a, p, p.face, TURN.stun, TURN.heal); } break;
      case 'whirl': while (p.n < h.def.skills[1].hits! && due(a, p.at + p.n * WHIRLING.every)) { p.n++; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => mark(a, p, t.pos)); } break;
      case 'toss': if (!p.n) { p.n = 1; peal(a, p, p.face, TOSS.stun, TOSS.heal, TOSS.slow); jolt(a, h, 0.2, 0.08); sound(b, 'boomSmall', p.pos); } break;
      case 'revel': while (p.n < REVEL.n && due(a, p.at + REVEL.first + p.n * REVEL.every)) { p.face = (p.n++ % 3) as Face; const d = p.dmg; if (p.face === 1) p.dmg = 0; peal(a, p, p.face, REVEL.stun, REVEL.heal); p.dmg = d; jolt(a, h, 0.3, 0.12); } break;
      case 'axe': {
        if (!p.n) { p.n = 1; blast(a, p.side, p.pos, p.r, p.dmg * AXE.land, from, (t) => mark(a, p, t.pos)); jolt(a, h, 0.25, 0.1); }
        for (const t of preyOf(a, p.side)) if (!stiff(a, t) && !guarded(a, t) && d2(t.pos, p.pos) <= (AXE.slowR + t.radius) ** 2) slow(a, t, AXE.slow, 0.3 / vigor());
        if (now >= p.until - dt - 1e-6) callBack(a, h, p); break;
      }
      case 'back': if (u) flyBack(a, h, u, p, dt); break;
      case 'chop': if (!p.n) {
        p.n = 1; const cone = p.wide * Math.PI / 180;
        for (const t of [...preyOf(a, p.side)]) { const l = dist(t.pos, p.pos), w = Math.atan2(t.pos.y - p.pos.y, t.pos.x - p.pos.x) - p.dir; if (l > p.r + t.radius || l > t.radius + 14 && Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) > cone) continue; const k = stuck(a, t); if (k) p.face = 1; mark(a, p, t.pos); hurt(a, t, p.dmg * (k ? CHOP.held : 1), from); }
        jolt(a, h, 0.3, 0.1);
      } break;
      case 'ice': if (!p.n) { p.n = 1; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { mark(a, p, t.pos); freeze(a, t, CHOP.freeze); }); jolt(a, h, 0.25, 0.1); } break;
      case 'timber': case 'tree': {
        const big = p.kind === 'tree';
        if (!p.tally.size) { p.tally.set(-1, 1); for (const t of [...preyOf(a, p.side)]) { if (guarded(a, t) || !onLine(p, t.pos, t.radius)) continue; mark(a, p, t.pos); hurt(a, t, p.dmg, from); if (t.hp > 0) freeze(a, t, big ? TREE.freeze : TIMBER.freeze); } jolt(a, h, big ? 0.8 : 0.35, big ? 0.5 : 0.15); sound(b, big ? 'boomBig' : 'boomSmall', p.pos); }
        else if (!big && now < p.until) for (const t of preyOf(a, p.side)) if (!stiff(a, t) && !guarded(a, t) && onLine(p, t.pos, t.radius)) slow(a, t, TIMBER.slow, 0.3 / vigor());
        break;
      }
    }
  }
  a.roves = a.roves.filter((p) => now < (p.gone || p.until) + FADE);
}
/** 이름표에 붙는 글 */
export function roveWord(a: ArenaState, u: UnitState): string {
  const h = heroOf(a, u); if (!h) return ''; const R = h.rove, l: string[] = [];
  if (wanted(a, h)) l.push('수배');
  if (h.def.key === 'muyoung') { l.push(FACES[R.mask]); const n = verveOf(a, h); if (n) l.push(`신명 ${n}`); }
  if (R.axe) l.push('맨주먹'); if (R.rings) l.push(`나이테 ${R.rings}`);
  return l.join(' · ');
}
