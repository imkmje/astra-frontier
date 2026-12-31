/**
 * 메리디아·누비의 규칙.
 * 메리디아: 땅에 세운 해시계에서 볕 한 줄기가 시곗바늘처럼 돈다. 볕에 든 적은 타고 우리 편은 빨라진다. 다시 눌러 바늘을 한쪽에 세우고, 한 바퀴가 차면 종이 울린다.
 * 누비: 홀씨 떼 하나가 늘 곁을 돈다. 적 위로 보내면 꽃가루를 모으고, 우리 영웅에게 보내면 모은 만큼 낫게 한다. 떼는 부하가 아니라 규칙 위의 자리 하나다 (맞지 않고, 새 몸도 생기지 않는다).
 * 땅에 남거나 곧 일어날 것은 a.errands 에, 바늘을 세우는 대기와 홀씨 떼는 영웅(h.errand)에, 볕과 표시는 몸(UnitInfo)에 적는다. 주사위는 쓰지 않는다.
 * 각도: 오른쪽이 0, 커질수록 시계 방향. 열두 시는 NOON.
 */
import { art, by, enter, acts } from './diary';
import { vigor } from './grade';
import { sound } from '../engine/fx';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { cue } from './audio';
import type { ArenaSkill } from './heroes';
import { openSpot } from './links';
import { blast, bodyOf, boost, d2, dist, guarded, heal, heroOf, hurt, inSky, kindOf, preyOf, seen, slow, stun, type ArenaState, type HeroSt, type HitFrom } from './rules';

const TAU = Math.PI * 2;
/** 열두 시 방향 */
export const NOON = -Math.PI / 2;
/* ───────────── 메리디아 ───────────── */
/** 해시계: 서기까지 · 서 있는 시간 · 바늘이 한 바퀴 도는 시간 · 볕이 한쪽으로 벌어진 각도 · 늘 볕이 드는 가운데 · 같은 적이 다시 타기까지 */
export const DIAL = { late: 0.3, sec: 9, turn: 4.5, half: 0.42, foot: 24, every: 0.4 };
/** 바늘 세우기: 고른 쪽으로 돌 때의 한 바퀴 · 멈춰 있는 시간 · 그동안의 피해 · 다시 세울 수 있기까지 · 세울 수 있는 거리 · 테에서 이만큼 안을 누르면 세운다 */
export const POINT = { turn: 1.2, hold: 2.5, more: 0.5, again: 3, far: 700, edge: 50 };
/** 볕: 적에게 남는 시간 · 볕에 든 적이 메리디아의 평타에 더 입는 피해 · 우리 영웅의 걸음과 공격 속도, 이어지는 시간 */
export const LIT = { sec: 0.6, more: 0.12, speed: 0.12, aspd: 0.15, own: 1.5 };
/** 정각의 종: 우리 영웅의 회복(최대 체력의 몫) · 적의 피해(볕 한 번의 몇 배) */
export const CHIME = { heal: 0.03, mul: 3 };
/** 한낮: 볕이 내리꽂히기까지 · 볕에 든 적이 더 입는 피해 · 맞은 적에게 볕이 남는 시간 */
export const FLARE = { late: 0.5, more: 0.5, lit: 2 };
/** 태엽 감기: 이어지는 시간 · 바늘의 빠르기 · 걸음과 공격 속도 */
export const WIND = { sec: 5, fast: 2.5, speed: 0.12, aspd: 0.25 };
/** 열두 번의 정오: 판이 펼쳐지기까지 · 다음 시각까지 · 시각의 수 · 한 시각이 한쪽으로 벌어진 각도 · 느려짐 · 마지막에 판이 터지기까지와 그 피해(한 번의 몇 배) · 우리 영웅의 공격 속도 */
export const HOURS = { late: 0.6, every: 0.3, n: 12, half: 0.36, slow: 0.25, slowFor: 1, last: 0.6, burst: 2, aspd: 0.2 };
/* ───────────── 누비 ───────────── */
/** 홀씨 떼: 둘레 · 나는 빠르기 · 머무는 동안 따라가는 빠르기 · 머무는 시간 · 피해의 사이 · 느려짐 · 영웅과 다른 적에게서 모으는 꽃가루 · 곁에서 쉴 때 1초마다 모으는 꽃가루 · 겨눈 곳에서 이만큼 안의 영웅에게 붙는다 */
export const FLOCK = { r: 100, fly: 640, chase: 300, sec: 5, every: 0.5, slow: 0.15, hero: 0.12, mob: 0.03, idle: 0.02, grab: 70 };
/** 배달: 닿기만 해도 · 꽃가루가 가득할 때의 회복(최대 체력의 몫) · 가득 찬 배달이 올리는 공격력과 시간 */
export const MAIL = { least: 0.02, full: 0.1, atk: 0.1, sec: 5 };
/** 받는 이 표시: 이어지는 시간 · 더 입는 피해 */
export const NOTE = { sec: 3, more: 0.04 };
/** 씨앗 소포: 떨어지기까지 · 싹이 남는 시간 · 피해의 사이와 몫 · 느려짐 · 우리 영웅이 챙기는 약(최대 체력의 몫) */
export const POD = { late: 0.6, sec: 4, every: 0.5, burn: 0.15, slow: 0.3, heal: 0.03 };
/** 재채기 가루: 첫 재채기까지 · 다음까지 · 수 · 묶는 시간 */
export const SNEEZE = { late: 0.3, every: 1.2, n: 3, stun: 0.3 };
/** 하늘 가득한 답장: 내리기까지 · 이어지는 시간 · 사이 · 느려짐 · 우리 영웅의 회복 · 끝에 피는 꽃의 피해(한 번의 몇 배) */
export const REPLY = { late: 0.6, sec: 6, every: 0.5, slow: 0.25, heal: 0.008, bloom: 5 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.6;

export type ErrandKind = 'dial' | 'flare' | 'wind' | 'hours' | 'pod' | 'sneeze' | 'reply' | 'mail';
export interface Errand {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: ErrandKind; hero: number; side: Side; pos: Vec2; r: number; dmg: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수 (해시계는 울린 종) */ n: number; /** 갑자기 치워진 때 */ gone: number;
  /** 바늘이 지금 가리키는 쪽 · 지금까지 돈 각도 · 세울 쪽 (null 이면 그냥 돈다) · 멈춰 있는 끝 때 */ dir: number; turned: number; aim: number | null; hold: number;
  /** 볕에 탄 적과 그때 */ met: Array<{ uid: number; at: number }>;
  /** 약을 챙긴 이 · 배달을 받은 이 */ uids: number[];
  /** 마지막으로 터지거나 울린 때 (그림만) */ hitAt: number;
}
export type FlockMode = 'home' | 'go' | 'stay';
/** 홀씨 떼 하나 */
export interface Flock { x: number; y: number; mode: FlockMode; /** 붙은 영웅 (null 이면 땅) */ uid: number | null; to: Vec2; until: number; /** 모은 꽃가루 0~1 */ pollen: number; dmg: number; art: number; next: number; /** 마지막으로 때린 때 · 배달한 때 (그림만) */ hitAt: number; gaveAt: number }
/** wait: 바늘을 세울 수 있어 단추를 비워 둔 동안, 새 해시계까지 남은 대기 · wound: 태엽이 풀리는 때 */
export interface HeroErrand { wait: number | null; wound: number; flock: Flock | null }
export const newErrand = (): HeroErrand => ({ wait: null, wound: 0, flock: null });
export const ERRANDS: ReadonlySet<string> = new Set(['sundial', 'highnoon', 'windup', 'twelvenoons', 'sendflock', 'seedparcel', 'sneezedust', 'skyreply']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
export const coming = (a: ArenaState, p: Errand): boolean => !p.gone && a.b.time < p.at;
export const lasting = (a: ArenaState, p: Errand): boolean => !p.gone && a.b.time < p.until;
const stiff = (a: ArenaState, t: UnitState): boolean => { const k = kindOf(a, t); return k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor'; };
const within = (t: UnitState, p: Vec2, r: number): boolean => d2(t.pos, p) <= (r + t.radius) ** 2;
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
/** 스킬의 단계를 타지 않게 표를 내려놓고 한다 */
const bare = (f: () => void): void => { const t = art(); enter(); f(); enter(t); };
const make = (a: ArenaState, h: HeroSt, kind: ErrandKind, pos: Vec2, r: number, dmg: number, late: number, sec: number): Errand => {
  const now = a.b.time, e: Errand = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, r, dmg, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, dir: NOON, turned: 0, aim: null, hold: 0, met: [], uids: [], hitAt: -9 };
  a.errands.push(e); return e;
};
/** 우리 편의 살아 있는 영웅들 */
function* crew(a: ArenaState, side: Side): Generator<[HeroSt, UnitState]> { for (const o of a.heroes) { const v = o.side === side ? bodyOf(a, o) : null; if (v) yield [o, v]; } }

/* ───────────── 메리디아 ───────────── */

/** 시계 방향으로 a 에서 b 까지 남은 각도 (0~한 바퀴) */
export const ahead = (a: number, b: number): number => { const d = (b - a) % TAU; return d < 0 ? d + TAU : d; };
const off = (a: number, b: number): number => { const d = a - b; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };
export const dialOf = (a: ArenaState, h: HeroSt): Errand | null => (h.def.key === 'meridia' ? a.errands.find((p) => p.kind === 'dial' && p.hero === h.id && lasting(a, p)) ?? null : null);
/** p 를 가운데로, dir 쪽으로 half 만큼 벌어진 자리에 들었나 */
export const inWedge = (p: Vec2, dir: number, half: number, r: number, t: UnitState): boolean => { const l = dist(t.pos, p); return l <= r + t.radius && (l < DIAL.foot + t.radius || off(Math.atan2(t.pos.y - p.y, t.pos.x - p.x), dir) <= half + Math.asin(Math.min(1, t.radius / l))); };
/** 그 편의 볕에 들었나 */
export const lit = (a: ArenaState, t: UnitState, side?: Side): boolean => { const l = a.info.get(t.uid)?.lit; return !!l && a.b.time < l.until && (!side || l.side === side); };
function shine(a: ArenaState, t: UnitState, side: Side, sec: number): void { const i = a.info.get(t.uid); if (i && t.hp > 0 && !(i.lit && i.lit.side === side && i.lit.until > a.b.time + sec)) i.lit = { until: a.b.time + sec, side }; }
/** 볕에 든 적은 메리디아의 평타에 더 다친다. 배수를 돌려준다 */
export const sunlit = (a: ArenaState, h: HeroSt, t: UnitState): number => (h.def.key === 'meridia' && lit(a, t, h.side) ? 1 + LIT.more : 1);
/** 멈춰 서 있나 */
export const halted = (a: ArenaState, p: Errand): boolean => p.hold > a.b.time;
/** 다시 누르면 바늘을 세우나 */
export const canPoint = (a: ArenaState, h: HeroSt): boolean => { const p = h.errand.wait !== null ? dialOf(a, h) : null, u = p && bodyOf(a, h); return !!p && !!u && dist(p.pos, u.pos) <= POINT.far; };
/** 그 자리를 겨누면 바늘을 세우나 (아니면 새로 세운다) */
export const pointsAt = (a: ArenaState, h: HeroSt, q: Vec2): boolean => { const p = canPoint(a, h) ? dialOf(a, h) : null; return !!p && ((h.errand.wait ?? 0) > 0 || dist(p.pos, q) <= p.r + POINT.edge); };
/** 그냥 눌렀을 때 바늘을 세울 쪽: 해시계 안의 적 영웅, 없으면 다른 적. 아무도 없고 새로 세울 수도 없으면 가까운 적 쪽 */
export function dialAim(a: ArenaState, h: HeroSt): Vec2 | null {
  const p = canPoint(a, h) ? dialOf(a, h) : null; if (!p) return null; let best: UnitState | null = null, top = Infinity;
  for (const t of preyOf(a, h.side)) { if (stiff(a, t) || guarded(a, t) || !seen(a, h.side, t)) continue; const l = dist(t.pos, p.pos), v = l + (l > p.r + t.radius ? 4000 : 0) + (heroOf(a, t) ? 0 : 1000); if (v < top) { top = v; best = t; } }
  if (best && (top < 2000 || (h.errand.wait ?? 0) > 0)) return { ...best.pos }; return (h.errand.wait ?? 0) > 0 ? { ...bodyOf(a, h)!.pos } : null;
}
function sundial(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, q: Vec2, D: number): void {
  const p = pointsAt(a, h, q) ? dialOf(a, h) : null, E = h.errand;
  if (p) { p.aim = Math.atan2(q.y - p.pos.y, q.x - p.pos.x); p.hold = 0; h.cds[0] = POINT.again; sound(a.b, 'thrust', p.pos); return; }
  const l = dist(q, u.pos), base = h.def.skills[0].range, k = l > base ? base / l : 1, was = dialOf(a, h); if (was) was.gone = a.b.time;
  make(a, h, 'dial', openSpot({ x: u.pos.x + (q.x - u.pos.x) * k, y: u.pos.y + (q.y - u.pos.y) * k }, u.pos), sk.size, D, DIAL.late, DIAL.sec * vigor()); E.wait = null;
}
/** 해시계가 서 있으면 단추를 비우고, 없어지면 새 해시계의 대기를 돌려놓는다 */
function keepButton(a: ArenaState, h: HeroSt, dt: number): void {
  const E = h.errand, u = bodyOf(a, h), p = dialOf(a, h), on = !!p && !!u && dist(p.pos, u.pos) <= POINT.far;
  if (on && E.wait === null) { E.wait = h.cds[0]; h.cds[0] = Math.min(h.cds[0], 0.3); }
  else if (E.wait !== null) { E.wait = Math.max(0, E.wait - dt); if (!on) { h.cds[0] = Math.max(h.cds[0], E.wait); E.wait = null; } }
}
/** 정각의 종 */
function toll(a: ArenaState, h: HeroSt, p: Errand, from: HitFrom): void {
  p.n++; p.hitAt = a.b.time; blast(a, p.side, p.pos, p.r, p.dmg * CHIME.mul, from); for (const [, v] of crew(a, p.side)) if (within(v, p.pos, p.r)) heal(a, v, v.stats.maxHp * CHIME.heal); cue(a, 'bell', p.pos, h.me); jolt(a, h, 0.2, 0.06);
}
function runDial(a: ArenaState, h: HeroSt, p: Errand, from: HitFrom, dt: number): void {
  const now = a.b.time; if (!due(a, p.at) || now >= p.until) return; const wound = now < h.errand.wound;
  if (wound && halted(a, p)) { p.hold = 0; p.aim = null; } // 태엽을 감으면 멈춘 바늘도 다시 돈다
  if (!halted(a, p)) {
    if (p.hold) { p.hold = 0; p.aim = null; }
    let step = TAU / DIAL.turn * (wound ? WIND.fast : 1) * dt;
    if (p.aim !== null) { step = Math.max(step, TAU / POINT.turn * dt); const left = ahead(p.dir, p.aim); if (left <= step || TAU - left < 0.03) { step = left <= step ? left : 0; p.hold = now + POINT.hold; } }
    p.dir += step; if (p.dir > Math.PI) p.dir -= TAU; p.turned += step; while (p.turned >= TAU * (p.n + 1) - 1e-6) toll(a, h, p, from);
  }
  const more = halted(a, p) ? 1 + POINT.more : 1;
  for (const t of [...preyOf(a, p.side)]) {
    if (stiff(a, t) || guarded(a, t) || !inWedge(p.pos, p.dir, DIAL.half, p.r, t)) continue; shine(a, t, p.side, LIT.sec);
    let m = p.met.find((x) => x.uid === t.uid); if (m && now - m.at < DIAL.every - 1e-6) continue; if (!m) p.met.push(m = { uid: t.uid, at: now }); m.at = now; hurt(a, t, p.dmg * more, from);
  }
  for (const [o, v] of crew(a, p.side)) if (inWedge(p.pos, p.dir, DIAL.half, p.r, v) && !o.boosts.some((x) => x.id === 'sunny' && x.until > now + LIT.own * 0.6)) bare(() => boost(a, o, 'sunny', LIT.own, { speed: LIT.speed, aspd: LIT.aspd }));
}

/* ───────────── 누비 ───────────── */

/** 받는 이 표시가 붙었나 */
export const noted = (a: ArenaState, t: UnitState): boolean => a.b.time < (a.info.get(t.uid)?.noteUntil ?? 0);
function note(a: ArenaState, t: UnitState): void { const i = a.info.get(t.uid); if (i && t.hp > 0 && !stiff(a, t)) i.noteUntil = a.b.time + NOTE.sec; }
/** 겨눈 자리에서 떼가 붙을 영웅: 가장 가까운 이. 없으면 그 땅에 머문다 */
export function addressee(a: ArenaState, h: HeroSt, q: Vec2): UnitState | null {
  let best: UnitState | null = null, top = FLOCK.grab ** 2;
  for (const o of a.heroes) { const v = bodyOf(a, o); if (!v || v.hp <= 0 || o.side !== h.side && (guarded(a, v) || inSky(a, v) || !seen(a, h.side, v))) continue; const l = d2(v.pos, q); if (l < top) { top = l; best = v; } }
  return best;
}
/** 그냥 눌렀을 때 보낼 곳: 꽃가루가 있고 다친 우리 영웅, 없으면 가까운 적 영웅, 다른 적, 그도 없으면 누비 자신 */
export function flockAim(a: ArenaState, h: HeroSt): Vec2 | null {
  const u = bodyOf(a, h), f = h.errand.flock; if (!u) return null; const R = h.def.skills[0].range, near = (v: UnitState) => dist(v.pos, u.pos) <= R + FLOCK.grab * 0.5; let sick: UnitState | null = null, low = 0.4 + 0.45 * (f?.pollen ?? 0);
  if ((f?.pollen ?? 0) >= 0.3) for (const [, v] of crew(a, h.side)) { const k = v.hp / v.stats.maxHp; if (near(v) && k < low) { low = k; sick = v; } } if (sick) return { ...sick.pos };
  let best: UnitState | null = null, top = Infinity; for (const t of preyOf(a, h.side)) { if (stiff(a, t) || guarded(a, t) || inSky(a, t) || !seen(a, h.side, t) || !near(t) || !h.ai && kindOf(a, t) === 'beast' && a.info.get(t.uid)?.rage == null) continue; const v = dist(t.pos, u.pos) + (heroOf(a, t) ? 0 : 1000); if (v < top) { top = v; best = t; } }
  return { ...(best ?? u).pos };
}
/** 배달: 모은 꽃가루를 모두 풀어 낫게 한다 */
function deliver(a: ArenaState, h: HeroSt, f: Flock, o: HeroSt, v: UnitState): void {
  const full = f.pollen >= 1 - 1e-6; heal(a, v, v.stats.maxHp * (MAIL.least + (MAIL.full - MAIL.least) * f.pollen)); if (full) boost(a, o, 'mail', MAIL.sec, { atk: MAIL.atk });
  const e = make(a, h, 'mail', v.pos, 60, f.pollen, 0, 0.8); e.uids = [v.uid]; f.pollen = 0; f.gaveAt = a.b.time; sound(a.b, 'captureWin', v.pos);
}
function runFlock(a: ArenaState, h: HeroSt, dt: number): void {
  const u = bodyOf(a, h), now = a.b.time, E = h.errand; if (!u) return;
  const f = (E.flock ??= { x: u.pos.x, y: u.pos.y, mode: 'home', uid: null, to: { ...u.pos }, until: 0, pollen: 0, dmg: 0, art: 0, next: 0, hitAt: -9, gaveAt: -9 });
  if (f.mode !== 'home' && f.uid !== null) { const v = a.b.units.find((t) => t.uid === f.uid); if (v && v.hp > 0 && !guarded(a, v) && !inSky(a, v)) f.to = { x: v.pos.x, y: v.pos.y }; else f.uid = null; }
  if (f.mode === 'stay' && now >= f.until) { f.mode = 'home'; f.uid = null; }
  const to = f.mode === 'home' ? u.pos : f.to, l = Math.hypot(to.x - f.x, to.y - f.y);
  if (f.mode === 'home' && l > 1400) { f.x = u.pos.x; f.y = u.pos.y; return; } // 귀환하거나 되살아났다
  const v = (f.mode === 'stay' ? FLOCK.chase : FLOCK.fly) * dt, k = l > v ? v / l : 1; f.x += (to.x - f.x) * k; f.y += (to.y - f.y) * k;
  if (f.mode === 'home') { f.pollen = Math.min(1, f.pollen + FLOCK.idle * dt); return; }
  const was = art(); enter(f.art);
  if (f.mode === 'go' && l <= v + 8) { f.mode = 'stay'; f.until = now + FLOCK.sec * vigor(); f.next = now; const o = f.uid !== null ? a.heroes.find((x) => x.uid === f.uid) : undefined, t = o?.side === h.side ? bodyOf(a, o) : null; if (o && t) deliver(a, h, f, o, t); }
  if (f.mode === 'stay' && now >= f.next - 1e-6) {
    f.next = now + FLOCK.every; let got = 0;
    for (const t of [...preyOf(a, h.side)]) if (!stiff(a, t) && !guarded(a, t) && within(t, f, FLOCK.r)) { const w = !!heroOf(a, t); hurt(a, t, f.dmg, { hero: h.id, uid: h.uid }); got += w ? FLOCK.hero : FLOCK.mob; if (t.hp > 0) { note(a, t); bare(() => slow(a, t, FLOCK.slow, FLOCK.every + 0.1)); } }
    if (got) { f.hitAt = now; f.pollen = Math.min(1, f.pollen + got); }
  }
  enter(was);
}

/* ───────────── 스킬 ───────────── */

const FORMS = new WeakMap<ArenaSkill, ArenaSkill>();
/** 지금 쓰면 나갈 꼴 (dread.ts 의 skillNow 가 부른다): 해시계가 서 있으면 멀리서도 바늘을 세울 수 있다 */
export function errandForm(a: ArenaState, h: HeroSt, s: ArenaSkill): ArenaSkill {
  if (s.id !== 'sundial' || !canPoint(a, h)) return s;
  let f = FORMS.get(s); if (!f) FORMS.set(s, f = { ...s, range: POINT.far + s.size, use: 'call' }); return f;
}

export function useErrand(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, D: number): void {
  const now = a.b.time;
  switch (sk.id) {
    case 'sundial': sundial(a, h, u, sk, p, D); return;
    case 'highnoon': make(a, h, 'flare', p, sk.size, D, FLARE.late, 0.02); return;
    case 'windup': h.errand.wound = now + WIND.sec * vigor(); boost(a, h, 'windup', WIND.sec, { speed: WIND.speed, aspd: WIND.aspd }); make(a, h, 'wind', u.pos, 60, 0, 0, WIND.sec * vigor()); return;
    case 'twelvenoons': make(a, h, 'hours', p, sk.size, D, HOURS.late, HOURS.every * (HOURS.n - 1) + HOURS.last + 0.02); return;
    case 'sendflock': {
      runFlock(a, h, 0); const f = h.errand.flock!, t = addressee(a, h, p); f.mode = 'go'; f.uid = t?.uid ?? null; f.to = { ...(t?.pos ?? p) }; f.dmg = D; f.art = art(); return;
    }
    case 'seedparcel': make(a, h, 'pod', p, sk.size, D, POD.late, POD.sec * vigor()); return;
    case 'sneezedust': { runFlock(a, h, 0); const f = h.errand.flock!; make(a, h, 'sneeze', f, sk.size, D, SNEEZE.late, SNEEZE.every * (SNEEZE.n - 1) + 0.02); return; }
    case 'skyreply': make(a, h, 'reply', p, sk.size, D, REPLY.late, REPLY.sec + 0.02); return;
  }
}
/** 쓰러지거나 자리를 새로 잡으면 해시계와 내리던 답장이 걷히고, 홀씨 떼는 돌아온다. 모은 꽃가루는 남는다 */
export function clearErrand(a: ArenaState, h: HeroSt): void {
  const now = a.b.time, E = h.errand; for (const p of a.errands) if (p.hero === h.id && lasting(a, p)) p.gone = now;
  if (E.wait !== null) h.cds[0] = Math.max(h.cds[0], E.wait); E.wait = null; E.wound = 0; if (E.flock) { E.flock.mode = 'home'; E.flock.uid = null; }
  const i = h.uid !== null ? a.info.get(h.uid) : undefined; if (i) i.lit = i.noteUntil = undefined;
}

/** 물리 한 번마다 */
export function tickErrand(a: ArenaState, dt: number): void {
  const b = a.b, now = b.time;
  for (const h of acts(a.heroes)) if (h.def.key === 'meridia') keepButton(a, h, dt); else if (h.def.key === 'nubi') runFlock(a, h, dt);
  if (!a.errands.length) return;
  for (const p of by(a.errands)) {
    if (p.gone) continue; const h = a.heroes[p.hero], from: HitFrom = { hero: h.id, uid: h.uid };
    switch (p.kind) {
      case 'dial': runDial(a, h, p, from, dt); break;
      case 'flare': if (due(a, p.at) && !p.n++) { p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => shine(a, t, p.side, FLARE.lit * vigor()), (t) => (lit(a, t, p.side) ? 1 + FLARE.more : 1)); jolt(a, h, 0.3, 0.1); sound(b, 'boomSmall', p.pos); } break;
      case 'wind': { const u = bodyOf(a, h); if (u) p.pos = { ...u.pos }; break; }
      case 'hours': {
        while (p.n < HOURS.n && due(a, p.at + p.n * HOURS.every)) {
          p.dir = NOON + p.n * TAU / HOURS.n; p.n++; p.hitAt = now;
          for (const t of [...preyOf(a, p.side)]) if (!guarded(a, t) && inWedge(p.pos, p.dir, HOURS.half, p.r, t)) { hurt(a, t, p.dmg, from); if (t.hp > 0) { slow(a, t, HOURS.slow, HOURS.slowFor); if (!stiff(a, t)) shine(a, t, p.side, LIT.sec); } }
          for (const [o, v] of crew(a, p.side)) if (within(v, p.pos, p.r)) boost(a, o, 'hours', 1, { aspd: HOURS.aspd });
          jolt(a, h, 0.2, 0.08); sound(b, 'hit', { x: p.pos.x + Math.cos(p.dir) * p.r * 0.6, y: p.pos.y + Math.sin(p.dir) * p.r * 0.6 });
        }
        if (p.n === HOURS.n && due(a, p.at + (HOURS.n - 1) * HOURS.every + HOURS.last)) { p.n++; p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg * HOURS.burst, from, (t) => { if (!stiff(a, t)) shine(a, t, p.side, FLARE.lit); }); cue(a, 'bell', p.pos, h.me); jolt(a, h, 0.7, 0.35); sound(b, 'boomBig', p.pos); } break;
      }
      case 'pod': {
        if (!due(a, p.at)) break;
        if (!p.n) { p.n = 1; p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { note(a, t); slow(a, t, POD.slow, 1); }); jolt(a, h, 0.25, 0.08); sound(b, 'boomSmall', p.pos); }
        while (now < p.until && due(a, p.at + p.n * POD.every)) { p.n++; for (const t of [...preyOf(a, p.side)]) if (!stiff(a, t) && !guarded(a, t) && within(t, p.pos, p.r)) { hurt(a, t, p.dmg * POD.burn, from); if (t.hp > 0) bare(() => slow(a, t, POD.slow, POD.every + 0.1)); } }
        if (now < p.until) for (const [, v] of crew(a, p.side)) if (!p.uids.includes(v.uid) && v.hp < v.stats.maxHp && within(v, p.pos, p.r)) { p.uids.push(v.uid); heal(a, v, v.stats.maxHp * POD.heal); } break;
      }
      case 'sneeze': {
        const f = h.errand.flock; if (f) p.pos = { x: f.x, y: f.y };
        while (p.n < SNEEZE.n && due(a, p.at + p.n * SNEEZE.every)) { p.n++; p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { note(a, t); stun(a, t, SNEEZE.stun); }); sound(b, 'hit', p.pos); } break;
      }
      case 'reply': {
        if (!due(a, p.at)) break; const N = Math.round(REPLY.sec / REPLY.every);
        while (p.n < N && due(a, p.at + (p.n + 1) * REPLY.every)) {
          p.n++; const last = p.n === N; blast(a, p.side, p.pos, p.r, p.dmg * (last ? REPLY.bloom : 1), from, (t) => { note(a, t); bare(() => slow(a, t, REPLY.slow, REPLY.every + 0.1)); });
          for (const [, v] of crew(a, p.side)) if (within(v, p.pos, p.r)) heal(a, v, v.stats.maxHp * REPLY.heal);
          if (last) { p.hitAt = now; if (h.errand.flock) h.errand.flock.pollen = 1; jolt(a, h, 0.6, 0.3); sound(b, 'boomBig', p.pos); }
        } break;
      }
      case 'mail': break;
    }
  }
  a.errands = a.errands.filter((p) => now < (p.gone || p.until) + FADE);
}
/** 이름표에 붙는 글 */
export function errandWord(a: ArenaState, u: UnitState): string {
  const h = heroOf(a, u), l: string[] = []; if (h?.def.key === 'nubi' && h.errand.flock && h.errand.flock.pollen >= 0.1) l.push(`꽃가루 ${Math.floor(h.errand.flock.pollen * 100 + 1e-6)}%`);
  if (lit(a, u)) l.push('볕'); if (noted(a, u)) l.push('받는 이'); return l.join(' · ');
}
