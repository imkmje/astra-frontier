/**
 * 타래의 규칙.
 * 「견인」: 줄에 걸린 이는 타래가 걷는 대로 끌려온다. 우리 영웅에게도 적 영웅에게도 건다. 타래가 멈추면 끄는 힘도 멎는다.
 * 줄은 한 번에 옮기지 않고 걸음마다 조금씩 당긴다. 바위에 걸리면 옆으로 미끄러지고, 그래도 막히면 그 자리에 선다.
 * 적은 줄 길이 밖으로 걸어 나가지 못할 뿐 공격도 스킬도 쓸 수 있다. 적 하나를 끄는 거리는 줄을 몇 번 갈아 걸어도 합쳐 PULL.cap 까지고, 타래 편 포탑의 사거리 안에서는 절반의 힘으로 끈다.
 * 사람은 끌려가는 반대쪽으로 밀면 우리 편 줄을 곧바로 푼다. 컴퓨터 타래는 사람이 위험할 때(wants)만 건다.
 * 갈고리·줄·휘두르기·말뚝·모두 끌어내기는 모두 a.tows 에 자료로만 적는다. 말뚝은 허물과 같은 갈래의 몸(kind 'husk', info.peg)이다. 주사위는 쓰지 않는다.
 */
import { sound } from '../engine/fx';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { cue } from './audio';
import { art, by, enter } from './diary';
import { giftMul } from './gear';
import { feared } from './dread';
import { vigor } from './grade';
import type { ArenaSkill } from './heroes';
import { segD2 } from './ground';
import { clearPath, cocoonOf, openSpot } from './links';
import { push } from './moves';
import { away } from './phase';
import { isRisen } from './risen';
import { addUnit, blast, bodyOf, d2, dist, guarded, heroOf, hurt, inSky, isTroop, kindOf, pop, preyOf, seen, slow, stun, stunned, towersOf, unitOf, type ArenaState, type HeroSt, type HitFrom, type UnitInfo } from './rules';

/** 갈고리: 던지기까지 · 빠르기 · 굵기의 절반 · 떨어진 자리에서 거는 거리 · 우리 편을 고르는 거리 */
export const HOOK = { late: 0.1, fly: 900, wide: 22, snap: 60, pick: 90 };
/** 줄: 이어지는 시간 · 이보다 멀어야 끌린다 · 적이 걸어 나갈 수 있는 길이 · 끊기는 길이(적 · 우리 편) · 걸린 우리 영웅이 덜 입는 피해 · 적을 끄는 타래의 느려짐 */
export const ROPE = { sec: 3, slack: 150, len: 260, snap: 380, far: 460, cut: 0.12, slow: 0.15 };
/** 끄는 힘(1초에): 적 · 우리 영웅 · 병사 / 적 하나를 끄는 거리의 끝과, 이만큼 끌리지 않으면 다시 처음부터 세는 시간 / 타래 편 포탑의 사거리 안에서 남는 힘 */
export const PULL = { foe: 125, mate: 240, troop: 460, cap: 220, reset: 6, tower: 0.5 };
/** 쇠뭉치 돌리기: 닿기까지 · 밀치는 거리 · 줄에 걸린 적이 더 입는 피해 */
export const SWING = { late: 0.3, push: 60, more: 0.3 };
/** 말뚝 박기: 박히기까지 · 서 있는 시간 · 느려짐과 그 시간 · 매인 적의 줄 길이 · 견디는 대수 · 한 사람이 다시 셈에 들기까지 */
export const STAKE = { late: 0.25, sec: 5, slow: 0.3, slowFor: 1.2, len: 170, hits: 4, beat: 0.35 };
/** 모두 끌어내기: 줄이 나가기까지 · 끄는 시간 · 끄는 힘(적 · 우리 영웅) · 모이는 자리(앞 · 뒤 · 옆으로 벌어지는 간격) · 묶는 시간 · 보호막(최대 체력의 몫)과 그 시간 */
export const HAUL = { late: 0.6, sec: 3, foe: 95, mate: 230, front: 95, back: 85, gap: 55, stun: 0.8, shield: 0.1, wrap: 4 };
/** 컴퓨터 우리 편 타래가 사람을 거는 때: 남은 체력의 몫 · 방금 맞은 뒤의 시간 */
export const ASK = { hp: 0.3, hurt: 1.5 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1;

export type TowKind = 'hook' | 'rope' | 'swing' | 'stake' | 'haul';
/** 줄이 끝난 까닭: 때가 다함 · 타래가 묶이거나 쓰러짐 · 이동 스킬이나 너무 먼 거리 · 사람이 풀었음 · 말뚝이 뽑힘 · 걸린 이가 사라짐 · 모두 끌어내기의 마지막 감기 · 갈고리가 걸림 / 빗나감 · 새 줄로 바꿈 */
export type TowEnd = '' | 'done' | 'cut' | 'slip' | 'no' | 'post' | 'lost' | 'reel' | 'catch' | 'miss' | 'swap';
export interface Tow {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: TowKind; hero: number; side: Side;
  /** 갈고리: 던진 자리 · 줄: 매인 쪽(타래나 말뚝) · 그 밖: 가운데 */ pos: Vec2;
  /** 갈고리: 지금 갈고리 끝 · 줄: 걸린 이의 자리 */ to: Vec2;
  /** 갈고리: 날아갈 곳 */ aim: Vec2;
  dir: number; r: number; dmg: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 끝난 때 */ gone: number; end: TowEnd;
  /** 걸린 이 (갈고리: 따라갈 우리 편) */ uid: number | null; /** 우리 편에게 거는 줄인가 */ mate: boolean; /** 병사를 앞까지 끌어오는 줄인가 */ troop: boolean;
  /** 매어 둔 말뚝의 번호 */ post: number | null; /** 모두 끌어내기에서 나온 줄이면 그 번호 */ haul: number | null; /** 모두 끌어내기에서 몇째 줄인가 */ seat: number;
  /** 적이 걸어 나갈 수 있는 길이 */ len: number; /** 팽팽한 정도 0~1 */ taut: number; /** 지금 끄는 빠르기(1초에) */ v: number; /** 이 줄로 끈 거리 */ drag: number; /** 지난 걸음에 걸린 이가 있던 자리 */ was: Vec2;
  /** 말뚝: 남은 대수 */ hp: number; /** 말뚝의 몸 */ body: number | null; /** 말뚝을 마지막으로 친 때 [친 이, 때] */ beats: Array<[number, number]>;
  /** 이미 일으킨 횟수 */ n: number; /** 마지막으로 맞거나 맞힌 때 (그림만) */ hitAt: number;
}
/** 등의 감개와 몸짓 (그림만 쓴다) */
export interface HeroTow { /** 풀려 나간 줄의 길이 */ out: number; /** 감개가 돈 만큼(줄 길이로 센다. 풀리면 늘고 감기면 준다) */ spin: number; /** 끄느라 몸을 기울이는 정도 0~1 */ lean: number; /** 끌리는 쪽(타래에게서 걸린 이를 보는 방향) */ dir: number }
export const newTow = (): HeroTow => ({ out: 0, spin: 0, lean: 0, dir: 0 });
export const TOWS: ReadonlySet<string> = new Set(['hookline', 'ironswing', 'groundstake', 'haulall']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
/** 아직 이어지는 것인가 */
export const live = (a: ArenaState, p: Tow): boolean => !p.gone && a.b.time < p.until + 1e-6;
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
const ahead = (p: Vec2, dir: number, l: number): Vec2 => ({ x: p.x + Math.cos(dir) * l, y: p.y + Math.sin(dir) * l });
const make = (a: ArenaState, h: HeroSt, kind: TowKind, pos: Vec2, r: number, dmg: number, dir: number, late: number, sec: number): Tow => {
  const now = a.b.time, e: Tow = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, to: { ...pos }, aim: { ...pos }, dir, r, dmg, born: now, at: now + late, until: now + late + sec, gone: 0, end: '', uid: null, mate: false, troop: false, post: null, haul: null, seat: 0, len: 0, taut: 0, v: 0, drag: 0, was: { ...pos }, hp: 0, body: null, beats: [], n: 0, hitAt: -9 };
  a.tows.push(e); return e;
};
/** 줄에 걸 수 있는 영웅인가 */
const catchable = (a: ArenaState, t: UnitState): boolean => t.hp > 0 && !inSky(a, t) && !away(a, t) && !guarded(a, t);
/** 줄을 쥐고 있을 수 없는 몸인가: 묶였거나 달아나거나 떠 있다 */
const limp = (a: ArenaState, u: UnitState): boolean => stunned(a, u) || feared(a, u) || inSky(a, u) || away(a, u);

/* ───────────── 살펴보기 ───────────── */

/** 타래가 손에 쥔 줄 (말뚝에 맨 줄과 모두 끌어내기의 줄은 빼고) */
export const ropeOf = (a: ArenaState, h: HeroSt): Tow | null => a.tows.find((p) => p.kind === 'rope' && p.hero === h.id && !p.troop && p.post === null && p.haul === null && live(a, p)) ?? null;
/** 이 몸에 걸린 줄들 */
export const ropesOn = (a: ArenaState, uid: number | null): Tow[] => (a.tows.length && uid !== null ? a.tows.filter((p) => p.kind === 'rope' && p.uid === uid && live(a, p)) : []);
/** 이 타래의 줄에 걸린 적인가 (말뚝에 매인 적도) */
export const bitBy = (a: ArenaState, h: HeroSt, uid: number): boolean => ropesOn(a, uid).some((p) => p.hero === h.id && !p.mate);
/** 서 있는 말뚝 */
export const stakesOf = (a: ArenaState, h?: HeroSt): Tow[] => a.tows.filter((p) => p.kind === 'stake' && p.n > 0 && live(a, p) && (!h || p.hero === h.id));
/** 컴퓨터 우리 편 타래가 이 사람을 걸어도 되나. 컴퓨터가 움직이는 영웅에게는 늘 된다 */
export const wants = (a: ArenaState, h: HeroSt, o: HeroSt, v: UnitState): boolean => !h.ai || o.ai || v.hp < v.stats.maxHp * ASK.hp && a.b.time - o.lastHurt < ASK.hurt;
/** 지금 못 쓰는 까닭 (쓸 수 있으면 빈 글) */
export const towNo = (a: ArenaState, h: HeroSt, s: ArenaSkill): string => ((s.id === 'hookline' || s.id === 'groundstake') && a.tows.some((p) => p.kind === 'haul' && p.hero === h.id && live(a, p)) ? '모두 끌어내는 중' : '');
/** 걸린 우리 영웅이 덜 입는 피해의 몫 (rules.ts 의 hurt 가 부른다) */
export function towCut(a: ArenaState, t: UnitState): number {
  if (!a.tows.length) return 0; for (const p of ropesOn(a, t.uid)) if (p.mate && (p.post === null || dist(p.pos, t.pos) <= STAKE.len + t.radius)) return ROPE.cut; return 0;
}
/** 적을 끄는 타래의 걸음 배수 (sim.ts 의 speedOf 가 부른다) */
export const towPace = (a: ArenaState, h: HeroSt): number => (h.def.key === 'tarae' && a.tows.some((p) => p.kind === 'rope' && p.hero === h.id && !p.mate && !p.troop && p.post === null && live(a, p)) ? 1 - ROPE.slow : 1);

/** 그 자리에 던지면 걸릴 이 (끌어 겨눌 때 미리 보여 준다). 지금 서 있는 그대로라면 여기에 걸린다 */
export function hookMark(a: ArenaState, h: HeroSt, at: Vec2): { u: UnitState; who: 'mate' | 'foe' | 'troop'; spot: Vec2 } | null {
  const u = bodyOf(a, h); if (!u) return null; const R = h.def.skills[0].range, l = dist(u.pos, at), k = l > R ? R / l : 1, spot = { x: u.pos.x + (at.x - u.pos.x) * k, y: u.pos.y + (at.y - u.pos.y) * k };
  const men = a.heroes.flatMap((o) => { const v = o !== h ? bodyOf(a, o) : null; return v && catchable(a, v) && (o.side === h.side || seen(a, h.side, v)) ? [{ o, v, d: dist(v.pos, spot) - v.radius }] : []; }).sort((p, q) => p.d - q.d);
  const near = men.find((m) => m.d <= (m.o.side === h.side ? HOOK.pick : HOOK.snap) && (m.o.side !== h.side || dist(m.v.pos, u.pos) <= R + HOOK.pick && wants(a, h, m.o, m.v))); if (near?.o.side === h.side) return { u: near.v, who: 'mate', spot };
  const way = men.filter((m) => m.o.side !== h.side && segD2(m.v.pos, u.pos, spot) <= (HOOK.wide + m.v.radius) ** 2).sort((p, q) => d2(p.v.pos, u.pos) - d2(q.v.pos, u.pos))[0] ?? near; if (way) return { u: way.v, who: 'foe', spot };
  const mob = mobAt(a, h.side, spot); return mob ? { u: mob, who: 'troop', spot } : null;
}
const mobAt = (a: ArenaState, side: Side, p: Vec2): UnitState | null => { let best: UnitState | null = null, near = HOOK.snap; for (const t of preyOf(a, side)) { if (!isTroop(kindOf(a, t)) || isRisen(a.info.get(t.uid)) || guarded(a, t) || !seen(a, side, t)) continue; const l = dist(t.pos, p) - t.radius; if (l < near) { near = l; best = t; } } return best; };
/** 짧게 눌렀을 때 던질 자리: 싸우다 체력이 절반 아래로 떨어진 우리 영웅, 없으면 가장 가까운 적 영웅, 그도 없으면 가까운 병사 */
export function hookAim(a: ArenaState, h: HeroSt, want: number | null = null): Vec2 | null {
  const u = bodyOf(a, h); if (!u) return null; const R = h.def.skills[0].range;
  const mate = a.heroes.flatMap((o) => { const v = o !== h && o.side === h.side ? bodyOf(a, o) : null; return v && catchable(a, v) && v.hp < v.stats.maxHp * 0.5 && a.b.time - o.lastHurt < 3 && dist(v.pos, u.pos) <= R + HOOK.pick && wants(a, h, o, v) ? [v] : []; }).sort((p, q) => p.hp / p.stats.maxHp - q.hp / q.stats.maxHp)[0]; if (mate) return { ...mate.pos };
  const foe = a.heroes.flatMap((o) => { const v = o.side !== h.side ? bodyOf(a, o) : null; return v && catchable(a, v) && seen(a, h.side, v) && dist(v.pos, u.pos) <= R + HOOK.snap + v.radius ? [v] : []; }).sort((p, q) => +(q.uid === want) - +(p.uid === want) || d2(p.pos, u.pos) - d2(q.pos, u.pos))[0];
  if (foe) { const k = HOOK.late + dist(foe.pos, u.pos) / HOOK.fly; return { x: foe.pos.x + foe.vel.x * k, y: foe.pos.y + foe.vel.y * k }; }
  let best: Vec2 | null = null, near = R; for (const t of preyOf(a, h.side)) if (isTroop(kindOf(a, t)) && !isRisen(a.info.get(t.uid)) && !guarded(a, t) && seen(a, h.side, t) && dist(t.pos, u.pos) < near) { near = dist(t.pos, u.pos); best = { ...t.pos }; } return best;
}

/* ───────────── 줄 ───────────── */

function finish(a: ArenaState, p: Tow, end: TowEnd): void {
  if (p.gone) return; p.gone = a.b.time; p.end = end; p.v = 0;
  if (p.kind === 'stake' && p.body !== null) { const t = a.b.units.find((u) => u.uid === p.body); if (t) t.hp = 0; for (const q of a.tows) if (q.kind === 'rope' && q.post === p.id) finish(a, q, end === 'post' ? 'post' : 'done'); }
  if (p.kind === 'haul') for (const q of a.tows) if (q.kind === 'rope' && q.haul === p.id) finish(a, q, end);
}
function hitch(a: ArenaState, h: HeroSt, u: UnitState, t: UnitState, mate: boolean, troop: boolean, sec: number): Tow {
  const e = make(a, h, 'rope', u.pos, 0, 0, Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x), 0, sec); e.uid = t.uid; e.mate = mate; e.troop = troop; e.to = { ...t.pos }; e.was = { ...t.pos }; e.len = Math.max(ROPE.len, dist(t.pos, u.pos)); e.hitAt = a.b.time; return e;
}
/** 끄는 거리를 다시 셀 때가 되었으면 비우고, 지금까지 끈 거리를 돌려준다 */
const towedOf = (a: ArenaState, i: UnitInfo): number => (i.towed && a.b.time - i.towed.at <= PULL.reset ? i.towed.n : 0);
/** 목표 쪽으로 조금 옮긴다. 바위에 걸리면 옆으로 미끄러진다. 정말 다가간 거리를 돌려준다 */
function tug(t: UnitState, goal: Vec2, step: number): number {
  const l = dist(t.pos, goal); if (step <= 0.01 || l < 1) return 0; const w = Math.atan2(goal.y - t.pos.y, goal.x - t.pos.x), s = Math.min(step, l);
  for (const off of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35]) { const k = s * Math.max(0.35, Math.cos(off)), q = ahead(t.pos, w + off, k); if (!clearPath(q)) continue; t.pos = q; return Math.max(0, l - dist(q, goal)); } return 0;
}
/** 타래가 걷는 모양에 따른 끄는 힘 0~1: 멀어지면 온 힘으로, 옆으로 걸으면 절반쯤, 다가가면 거의 끌지 않는다 */
function haulK(u: UnitState, t: UnitState): number { const s = Math.hypot(u.vel.x, u.vel.y); if (s < 18) return 0; const l = dist(u.pos, t.pos) || 1, c = ((u.pos.x - t.pos.x) * u.vel.x + (u.pos.y - t.pos.y) * u.vel.y) / l / s; return Math.max(0.1, 0.55 + 0.45 * c); }
/** 타래 편 포탑이나 본진의 사거리 안인가 */
const underOurs = (a: ArenaState, side: Side, t: UnitState): boolean => [...towersOf(a, side), a.cores[side]].some((q) => q.hp > 0 && dist(q.pos, t.pos) <= q.stats.attackRange + q.radius + t.radius);
/** 끌려가는 사람이 반대쪽으로 미나 */
const refuses = (o: HeroSt, t: UnitState, goal: Vec2): boolean => { const m = Math.hypot(o.move.x, o.move.y), l = dist(t.pos, goal); return !o.ai && m > 0.3 && l > 1 && ((goal.x - t.pos.x) * o.move.x + (goal.y - t.pos.y) * o.move.y) / m / l < -0.35; };

/** 줄 하나를 한 걸음 */
function pullRope(a: ArenaState, h: HeroSt, u: UnitState | null, p: Tow, dt: number): void {
  const t = unitOf(a, p.uid), i = t && a.info.get(t.uid), post = p.post !== null ? a.tows.find((q) => q.id === p.post) ?? null : null;
  if (!t || !i) { finish(a, p, 'lost'); return; }
  if (p.post !== null) { if (!post || !live(a, post)) { finish(a, p, 'post'); return; } } else if (!u || limp(a, u)) { finish(a, p, 'cut'); return; }
  const anchor = post ? post.pos : u!.pos; p.pos = { ...anchor }; p.to = { ...t.pos };
  if (inSky(a, t) || away(a, t)) { finish(a, p, 'slip'); return; } if (p.haul === null && due(a, p.until)) { finish(a, p, 'done'); return; }
  const o = heroOf(a, t), d = dist(t.pos, anchor); p.dir = Math.atan2(t.pos.y - anchor.y, t.pos.x - anchor.x);
  if (p.troop) { tug(t, anchor, Math.min(PULL.troop * dt, d - u!.radius - t.radius - 26)); p.to = { ...t.pos }; p.taut = 1; if (dist(t.pos, anchor) <= u!.radius + t.radius + 30) finish(a, p, 'done'); return; }
  if (d > (p.mate ? ROPE.far : ROPE.snap) && p.haul === null) { finish(a, p, 'slip'); return; }
  // 스스로 멀어진 만큼만 되돌린다. 타래가 멀어진 몫은 끄는 거리로 센다
  if (!p.mate) { const n = d || 1, own = ((t.pos.x - p.was.x) * (t.pos.x - anchor.x) + (t.pos.y - p.was.y) * (t.pos.y - anchor.y)) / n; if (d > p.len && own > 0) tug(t, anchor, Math.min(own, d - p.len, 12)); }
  let goal = anchor, rest = ROPE.slack, want = 0;
  if (p.haul !== null) {
    const f = a.tows.find((q) => q.id === p.haul)!, side = (p.seat % 2 ? 1 : -1) * Math.ceil(p.seat / 2) * HAUL.gap, mid = ahead(anchor, f.dir, p.mate ? -HAUL.back : HAUL.front); goal = ahead(mid, f.dir + Math.PI / 2, side); rest = 6; want = p.mate ? HAUL.mate : HAUL.foe;
  } else if (!post && u) want = (p.mate ? PULL.mate : PULL.foe) * haulK(u, t);
  if (!p.mate && want && underOurs(a, h.side, t)) want *= PULL.tower;
  const gap = dist(t.pos, goal) - rest, left = p.mate ? Infinity : PULL.cap - towedOf(a, i); if (gap <= 0 || left <= 0) want = 0;
  if (p.mate && o && want > 0 && refuses(o, t, goal)) { finish(a, p, 'no'); if (o.me) pop(a, t.pos, '줄을 풀었습니다', 'note'); return; } // 끌까, 말까?
  if (u && p.haul !== null && want > 0) { const wide = u.radius + t.radius + 14; if (segD2(u.pos, t.pos, goal) < wide * wide && dist(t.pos, goal) > dist(u.pos, goal)) { const w = p.dir + ((p.seat % 2 ? 1 : -1) * Math.PI) / 2; goal = ahead(u.pos, w, wide + 6); } } // 타래의 몸을 비켜 돌아간다
  p.v += (want - p.v) * Math.min(1, dt * 9); const by_ = tug(t, goal, Math.min(p.v * dt, Math.max(0, gap), Math.max(0, left)));
  if (by_ > 0) { p.drag += by_; if (!p.mate) i.towed = { n: towedOf(a, i) + by_, at: a.b.time }; }
  const now = dist(t.pos, anchor), base = p.haul !== null ? 0 : post ? STAKE.len : ROPE.len; if (!p.mate) p.len = Math.max(base, p.haul !== null ? Math.min(p.len, now) : now > p.len ? now : Math.min(p.len, now));
  const full = post ? STAKE.len : ROPE.len, tight = Math.max(Math.min(1, Math.max(0, (now - full * 0.45) / (full * 0.5))), Math.min(1, p.v / 90)); p.taut += (tight - p.taut) * Math.min(1, dt * 10); p.to = { ...t.pos }; p.was = { ...t.pos };
}
/** 이동 스킬을 썼다: 걸린 줄이 모두 끊긴다 (rules.ts 의 castNow 와 leap 이 부른다) */
export function slipTow(a: ArenaState, uid: number | null): void { for (const p of ropesOn(a, uid)) { finish(a, p, 'slip'); const h = a.heroes[p.hero], o = a.heroes.find((x) => x.uid === uid); if (o?.me && !p.mate) pop(a, p.to, '줄을 끊었습니다', 'note'); else if (h.me) pop(a, p.to, '줄이 끊겼습니다', 'note'); } }
/** 말뚝이 맞았다: 피해가 얼마든 한 대로 친다. 적 영웅만 뽑을 수 있다 */
export function pegHit(a: ArenaState, t: UnitState, i: UnitInfo, from: HitFrom): number {
  const p = a.tows.find((q) => q.id === i.peg), now = a.b.time, src = from.hero !== null ? a.heroes[from.hero] : null; if (!p || !live(a, p) || !src || src.side === p.side || from.burn) return 0;
  const m = p.beats.find((x) => x[0] === src.id); if (m && now - m[1] < STAKE.beat) return 0; if (m) m[1] = now; else p.beats.push([src.id, now]);
  p.hp = t.hp = Math.max(0, t.hp - 1); t.hitFlash = 0.12; t.hurtAt = p.hitAt = now; sound(a.b, 'hit', t.pos); if (p.hp <= 0) { finish(a, p, 'post'); sound(a.b, 'boomSmall', t.pos); } return 1;
}
/** 사람이 매인 말뚝 쪽으로 밀며 공격하면 말뚝을 친다 */
export function pegAhead(a: ArenaState, h: HeroSt, u: UnitState): UnitState | null {
  if (!a.tows.length || !h.attack) return null; for (const p of ropesOn(a, h.uid)) { if (p.mate || p.post === null) continue; const t = unitOf(a, a.tows.find((q) => q.id === p.post)?.body ?? null), l = Math.hypot(h.move.x, h.move.y); if (!t || l < 0.3) continue; const x = t.pos.x - u.pos.x, y = t.pos.y - u.pos.y, d = Math.hypot(x, y) || 1; if (d <= u.stats.attackRange + u.radius + t.radius && (x * h.move.x + y * h.move.y) / d / l > 0.6) return t; } return null;
}

/* ───────────── 스킬 ───────────── */

export function useTow(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number): void {
  const now = a.b.time;
  switch (sk.id) {
    case 'hookline': {
      const m = hookMark(a, h, p), l = dist(u.pos, p), e = make(a, h, 'hook', u.pos, l, D, dir, HOOK.late, 2); e.aim = { ...p }; if (m?.who === 'mate') { e.uid = m.u.uid; e.mate = true; } return;
    }
    case 'ironswing': make(a, h, 'swing', u.pos, sk.size, D, dir, SWING.late, 0.05); return;
    case 'groundstake': { const e = make(a, h, 'stake', openSpot(p, u.pos), sk.size, D, dir, STAKE.late, STAKE.sec * vigor()), r = ropeOf(a, h); e.hp = STAKE.hits; if (r) r.until = Math.max(r.until, e.at + 0.1); return; } // 박히는 사이에 줄이 끝나지 않게
    case 'haulall': make(a, h, 'haul', p, sk.size, D, dir, HAUL.late, HAUL.sec); h.holdUntil = now + HAUL.late; return;
  }
}
/** 쓰러지거나 자리를 새로 잡으면 줄이 풀리고 말뚝이 뽑힌다. 이 영웅에게 걸린 줄도 풀린다 */
export function clearTow(a: ArenaState, h: HeroSt): void { for (const p of a.tows) if (!p.gone && (p.hero === h.id && p.kind !== 'stake' && p.post === null || p.kind === 'rope' && p.uid === h.uid && h.uid !== null)) finish(a, p, 'cut'); h.tow = { ...newTow(), spin: h.tow.spin }; }
/** 연습 판을 되돌릴 때: 말뚝까지 거둔다 */
export function pullStakes(a: ArenaState, h: HeroSt): void { for (const p of a.tows) if (p.hero === h.id && p.kind === 'stake') finish(a, p, 'done'); }

/** 물리 한 번마다 */
export function tickTow(a: ArenaState, dt: number): void {
  if (a.tows.length) for (const p of by([...a.tows])) {
    if (p.gone) continue; const now = a.b.time, h = a.heroes[p.hero], from: HitFrom = { hero: h.id, uid: h.uid }, u = bodyOf(a, h);
    switch (p.kind) {
      case 'hook': {
        if (!u || limp(a, u)) { finish(a, p, 'cut'); break; } p.pos = { ...u.pos }; if (!due(a, p.at)) { p.to = { ...u.pos }; break; }
        if (p.mate) { // 우리 편에게 던진 줄은 따라가서 꼭 걸린다
          const t = unitOf(a, p.uid); if (!t || !catchable(a, t)) { finish(a, p, 'lost'); break; } const l = dist(p.to, t.pos), go = HOOK.fly * dt; if (l > go + t.radius) { p.to = { x: p.to.x + (t.pos.x - p.to.x) * go / l, y: p.to.y + (t.pos.y - p.to.y) * go / l }; break; }
          p.to = { ...t.pos }; p.hitAt = now; finish(a, p, 'catch'); const old = ropeOf(a, h); if (old) finish(a, old, 'swap'); hitch(a, h, u, t, true, false, ROPE.sec); sound(a.b, 'hit', t.pos); if (heroOf(a, t)?.me) pop(a, t.pos, '타래의 줄: 반대로 걸으면 풀립니다', 'note'); break;
        }
        const was = { ...p.to }, l = dist(p.to, p.aim), go = HOOK.fly * dt, last = l <= go; p.to = last ? { ...p.aim } : { x: p.to.x + (p.aim.x - p.to.x) * go / l, y: p.to.y + (p.aim.y - p.to.y) * go / l };
        const men = a.heroes.flatMap((o) => { const v = o.side !== h.side ? bodyOf(a, o) : null; return v && catchable(a, v) ? [v] : []; });
        const t = men.filter((v) => segD2(v.pos, was, p.to) <= (HOOK.wide + v.radius) ** 2).sort((x, y) => d2(x.pos, was) - d2(y.pos, was))[0] ?? (last ? men.filter((v) => dist(v.pos, p.to) <= HOOK.snap + v.radius).sort((x, y) => d2(x.pos, p.to) - d2(y.pos, p.to))[0] ?? mobAt(a, p.side, p.to) : null);
        if (!t) { if (last) finish(a, p, 'miss'); break; } const mob = !heroOf(a, t); p.to = { ...t.pos }; p.hitAt = now; finish(a, p, 'catch'); hurt(a, t, p.dmg, from); sound(a.b, 'hit', t.pos); jolt(a, h, 0.2, 0.05); if (t.hp <= 0) break;
        if (!mob) { const old = ropeOf(a, h); if (old) finish(a, old, 'swap'); } hitch(a, h, u, t, false, mob, mob ? 1 : ROPE.sec); if (!mob && h.me) cue(a, 'artHit', t.pos, true); if (heroOf(a, t)?.me) pop(a, t.pos, '줄에 걸렸습니다', 'take'); break;
      }
      case 'rope': pullRope(a, h, u, p, dt); break;
      case 'swing': {
        if (!u || limp(a, u)) { finish(a, p, 'cut'); break; } p.pos = { ...u.pos }; if (!due(a, p.at)) break; p.n = 1; let n = 0;
        for (const t of [...preyOf(a, p.side)]) { if (dist(t.pos, p.pos) > p.r + t.radius || guarded(a, t)) continue; const tied = bitBy(a, h, t.uid); n++; hurt(a, t, p.dmg * (tied ? 1 + SWING.more : 1), from); if (t.hp > 0 && !tied && kindOf(a, t) !== 'beast') push(a, t, p.pos, SWING.push); }
        if (n) p.hitAt = now; finish(a, p, 'done'); sound(a.b, n ? 'hit' : 'slash', p.pos); jolt(a, h, n ? 0.4 : 0.12, 0.08); break;
      }
      case 'stake': {
        if (!due(a, p.at)) { if (!u || limp(a, u)) finish(a, p, 'cut'); break; } if (p.n) { if (due(a, p.until)) finish(a, p, 'done'); break; }
        p.n = 1; p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => slow(a, t, STAKE.slow, STAKE.slowFor)); jolt(a, h, 0.35, 0.12); sound(a.b, 'boomSmall', p.pos);
        { const k = art(); enter(); const s = addUnit(a, 'kt_husk', p.side, p.side === 'player' ? 'allyAI' : 'enemyAI', p.pos, { kind: 'husk', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, peg: p.id }, { hp: STAKE.hits, atk: 0, cd: 9, range: 1, speed: 0, body: 10 }); enter(k); p.body = s.uid; }
        const r = ropeOf(a, h), t = r && unitOf(a, r.uid); if (!r || !t) break; r.post = p.id; r.until = p.until; r.len = Math.max(STAKE.len, dist(t.pos, p.pos)); r.v = 0; r.pos = { ...p.pos }; r.hitAt = now; h.cds[0] = 0; if (h.me) pop(a, p.pos, '말뚝에 맴: 줄 걸기 준비됨', 'note'); break; // 손이 비었다
      }
      case 'haul': {
        if (!u || limp(a, u) || (u.leapAt ?? -9) > p.born) { finish(a, p, 'cut'); if (h.me && u) pop(a, u.pos, '줄이 모두 풀렸습니다', 'take'); break; }
        if (!p.n) {
          if (!due(a, p.at)) break; p.n = 1; const old = ropeOf(a, h); if (old) finish(a, old, 'swap'); let foe = 0, mate = 0;
          for (const o of a.heroes) { const v = o !== h ? bodyOf(a, o) : null; if (!v || !catchable(a, v) || dist(v.pos, p.pos) > p.r + v.radius || o.side === h.side && !wants(a, h, o, v)) continue; const ours = o.side === h.side, e = hitch(a, h, u, v, ours, false, HAUL.sec); e.haul = p.id; e.seat = ours ? mate++ : foe++; e.len = dist(v.pos, u.pos); if (o.me) pop(a, v.pos, ours ? '타래의 줄: 반대로 걸으면 풀립니다' : '줄에 걸렸습니다', ours ? 'note' : 'take'); }
          p.hitAt = now; jolt(a, h, 0.4, 0.2); sound(a.b, 'shotRail', p.pos); break;
        }
        if (!due(a, p.until)) break;
        for (const q of a.tows.filter((x) => x.kind === 'rope' && x.haul === p.id && !x.gone)) {
          const t = unitOf(a, q.uid); q.hitAt = now; finish(a, q, 'reel'); if (!t) continue;
          if (!q.mate) { if (!guarded(a, t)) { hurt(a, t, p.dmg, from); if (t.hp > 0) stun(a, t, HAUL.stun); } continue; }
          const i = a.info.get(t.uid)!, own = cocoonOf(a, t)?.hp ?? 0, hp = t.stats.maxHp * HAUL.shield * giftMul(a, t); if (own < hp) i.cocoon = { hp: hp + own, max: hp + own, at: now, until: now + HAUL.wrap * vigor(), tow: true };
        }
        p.hitAt = now; finish(a, p, 'reel'); jolt(a, h, 0.7, 0.35); sound(a.b, 'boomBig', u.pos); break;
      }
    }
  }
  // 감개와 몸짓
  for (const h of a.heroes) {
    if (h.def.key !== 'tarae') continue; const w = h.tow; let out = 0, lean = 0, x = 0, y = 0;
    if (a.tows.length) for (const p of a.tows) { if (p.hero !== h.id || p.gone || p.kind !== 'hook' && p.kind !== 'rope' || p.post !== null) continue; out += dist(p.pos, p.to); if (p.kind !== 'rope') continue; const k = p.troop ? 0.6 : Math.min(1, p.v / 90); lean = Math.max(lean, k); x += Math.cos(p.dir) * (0.1 + k); y += Math.sin(p.dir) * (0.1 + k); }
    const step = Math.max(-1100 * dt, Math.min(1100 * dt, out - w.out)); w.out += step; w.spin += step; w.lean += (lean - w.lean) * Math.min(1, dt * 8); if (x || y) w.dir = Math.atan2(y, x);
  }
  if (a.tows.length) a.tows = a.tows.filter((p) => !p.gone || a.b.time < p.gone + FADE);
}
/** 이름표에 붙는 글 */
export function towWord(a: ArenaState, u: UnitState): string {
  if (!a.tows.length) return ''; const l = ropesOn(a, u.uid), foe = l.find((p) => !p.mate), mate = l.find((p) => p.mate); return foe ? (foe.post !== null ? '말뚝에 매임' : '줄에 걸림') : mate && towCut(a, u) > 0 ? '견인' : '';
}
