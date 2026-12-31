/**
 * 라엘·리코의 규칙.
 * 라엘: 땅 위에 별을 하나씩 띄운다. 셋이면 세모난 별자리로 이어져, 안의 우리 편은 세지고 적은 타며 느려진다. 별 사이가 좁을수록 세다. 다한 별과 밀려난 별은 떨어져 적을 때린다. 끝으로 움직이지 않는 북극성을 띄운다.
 * 리코: 패(칼·장화·심장·폭탄)가 저절로 손에 들어온다. 한꺼번에 펴며, 서로 다른 패가 많을수록 세고 겹치면 절반이다. 끝으로 큰 주사위 여섯이 차례로 떨어진다.
 * 운은 판의 난수로만 정한다. 주사위의 눈은 1부터 6까지 하나씩이라 순서만 운이고 모두 더한 피해는 늘 같다. 패의 수는 이름표와 발밑에 보인다.
 * 땅에 남거나 곧 일어날 것은 a.fates 에, 손에 든 패는 영웅(h.fate)에, 걸린 판돈은 몸(UnitInfo)에 적는다.
 */
import { WAY, art, by, enter, acts } from './diary';
import { rand } from '../engine/rng';
import { sound } from '../engine/fx';
import type { Side, UnitState, Vec2 } from '../engine/types';
import type { ArenaSkill } from './heroes';
import { segD2 } from './ground';
import { MAP_H, MAP_W } from './map';
import { blast, bodyOf, boost, d2, dist, give, guarded, heal, heroAtk, heroOf, hurt, isTroop, kindOf, leap, preyOf, slow, stun, type ArenaState, type HeroSt, type HitFrom, type Kind, type UnitInfo } from './rules';

/* ───────────── 라엘 ───────────── */
/** 별: 몇 개까지 · 떠 있는 시간 · 자리 잡기까지 · 자리 잡을 때 다치는 둘레 */
export const STAR = { max: 3, sec: 16, late: 0.3, r: 80 };
/** 별자리: 가장 멀리 이어지는 거리 · 평균 거리가 near 이하면 best 배, wide 이상이면 low 배 · 우리 영웅의 공격력과 덜 받는 피해 · 적이 타는 사이와 몫(공격력의 몇 배), 느려짐 */
export const SIGN = { far: 420, near: 170, wide: 400, best: 1.5, low: 0.6, atk: 0.08, taken: 0.06, every: 0.5, burn: 0.12, slow: 0.16 };
/** 지는 별: 떨어지기까지 · 둘레 · 피해(공격력의 몇 배) · 느려짐 · 별자리 안을 쏜 평타의 피해 · 적 영웅을 맞힐 때 줄어드는 별 띄우기의 기다림 */
export const FALLING = { late: 0.5, r: 95, mul: 0.7, slow: 0.25, slowFor: 1, through: 0.25, haste: 0.5 };
/** 별똥별: 떨어지기까지 · 별자리 안에서 더 아픈 몫과 묶는 시간 · 느려짐 */
export const COMET = { late: 0.6, more: 0.4, stun: 0.5, slow: 0.3, slowFor: 1.2 };
/** 별자리 옮기기: 옮겨 가는 시간 · 별이 지나가는 폭의 절반 · 느려짐 · 늘어나는 별의 시간 · 라엘의 걸음 */
export const SHIFT = { sec: 0.6, wide: 45, slow: 0.35, slowFor: 1.5, more: 4, speed: 0.2, run: 2 };
/** 북극성: 뜨기까지 · 이어지는 시간 · 별이 떨어지는 사이 · 떨어질 자리가 보이는 시간 · 별 하나의 둘레 */
export const POLE = { late: 0.5, sec: 6, every: 0.5, warn: 0.55, r: 70 };
/* ───────────── 리코 ───────────── */
export type Card = 'blade' | 'boots' | 'heart' | 'bomb';
export const CARDS: readonly Card[] = ['blade', 'boots', 'heart', 'bomb'];
export const CARD_NAME: Record<Card, string> = { blade: '칼', boots: '장화', heart: '심장', bomb: '폭탄' };
/** 패: 들어오는 사이 · 몇 장까지 · 평타로 적 영웅을 맞히면 앞당기는 시간 · 싸움이 끝났다고 보는 시간과 그때 쥐는 수 */
export const HAND = { every: 3.6, max: 4, swing: 0.4, calm: 5, rest: 2 };
/** 서로 다른 패의 수에 따른 배수 · 겹쳤을 때(본전치기)의 배수와 돌아오는 기다림 */
export const PLAY = { mul: [0, 1, 1.2, 1.45, 1.75], broken: 0.5, back: 0.5 };
/** 패 하나하나의 힘. fan 패가 날아가는 부채꼴의 절반 각도 · blade 칼이 있을 때의 피해 배수 · bomb 폭탄이 터지기까지, 둘레, 느려짐 · boots 걸음과 시간 · heart 최대 체력의 회복 */
export const FACE = { late: 0.12, fan: 0.36, blade: 1.7, fuse: 0.5, r: 85, slow: 0.25, slowFor: 1.5, speed: 0.18, run: 2.5, heal: 0.055 };
/** 밑장 빼기: 지나간 길에서 다치는 폭 */
export const SLIP = { wide: 55 };
/** 판돈 걸기: 닿기까지 · 이어지는 시간 · 더 받는 피해 · 느려짐 · 쓰러뜨렸을 때 나누는 골드와 거리 */
export const STAKE = { late: 0.25, sec: 5, more: 0.1, slow: 0.3, slowFor: 1, gold: 25, r: 700 };
/** 올인: 주사위 수 · 첫 주사위까지 · 다음까지 · 떨어질 자리가 보이는 시간 · 하나의 둘레 · 눈 하나의 몫 (피해 × (base + pip × 눈)) */
export const DICE = { n: 6, first: 0.75, every: 0.3, warn: 0.75, r: 75, base: 0.7, pip: 0.1, slow: 0.25, slowFor: 0.8 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.4;

export type FateKind = 'star' | 'fall' | 'comet' | 'shift' | 'pole' | 'ray' | 'play' | 'slip' | 'stake' | 'win' | 'allin';
export interface Drop { x: number; y: number; r: number; /** 떨어지는 때 */ at: number; /** 주사위의 눈 */ pip: number; hit?: true }
export interface Fate {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: FateKind; hero: number; side: Side; pos: Vec2; /** 옮겨 가는 별이 떠난 자리, 뛰기 전의 자리, 빛줄기의 끝 */ to: Vec2; r: number; dmg: number; dir: number;
  born: number; at: number; until: number; /** 지금까지 일으킨 횟수 */ n: number; gone: number;
  falls: Drop[]; /** 이미 맞은 이 */ uids: number[];
  /** 펼친 패와 배수 (play) */ cards: Card[]; k: number;
  /** 옮겨 가기 시작한 때 (star) */ moveAt: number;
}
export interface HeroFate { hand: Card[]; /** 다음 패가 들어오는 때 */ next: number; /** 마지막으로 패가 들어온 때 (그림만) */ got: number; /** 별자리가 다음에 태우는 때 */ burn: number }
export interface Stake { until: number; at: number; by: number; side: Side }
export const newFate = (): HeroFate => ({ hand: [], next: 0, got: -9, burn: 0 });
export const FATES: ReadonlySet<string> = new Set(['starhang', 'comet', 'starshift', 'polestar', 'playhand', 'slipcard', 'raisestake', 'allin']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
export const coming = (a: ArenaState, p: Fate): boolean => !p.gone && a.b.time < p.at;
export const lasting = (a: ArenaState, p: Fate): boolean => !p.gone && a.b.time < p.until;
const stiffKind = (k: Kind): boolean => k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor';
const within = (t: UnitState, p: Vec2, r: number): boolean => d2(t.pos, p) <= (r + t.radius) ** 2;
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
/** 스킬의 단계를 타지 않게 표를 내려놓고 한다 */
const bare = (f: () => void): void => { const t = art(); enter(); f(); enter(t); };
const make = (a: ArenaState, h: HeroSt, kind: FateKind, pos: Vec2, r: number, dmg: number, dir: number, late: number, sec: number): Fate => {
  const now = a.b.time, e: Fate = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, to: { ...pos }, r, dmg, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, falls: [], uids: [], cards: [], k: 1, moveAt: -9 };
  a.fates.push(e); return e;
};

/* ───────────── 라엘 ───────────── */
/** 떠 있는 내 별. 먼저 띄운 것부터 */
export const starsOf = (a: ArenaState, h: HeroSt): Fate[] => a.fates.filter((p) => p.kind === 'star' && p.hero === h.id && lasting(a, p));
/** 옮겨 가는 중이면 지금 자리 */
export const starAt = (p: Fate, now: number): Vec2 => { const k = Math.min(1, Math.max(0, (now - p.moveAt) / SHIFT.sec)), e = k * k * (3 - 2 * k); return p.moveAt < 0 || k >= 1 ? p.pos : { x: p.to.x + (p.pos.x - p.to.x) * e, y: p.to.y + (p.pos.y - p.to.y) * e }; };
/** 별 셋 사이의 평균 거리에 따른 세기. 하나라도 너무 멀면 0 */
export const signOf = (p: Vec2, q: Vec2, s: Vec2): number => { const l = [dist(p, q), dist(q, s), dist(s, p)]; if (Math.max(...l) > SIGN.far) return 0; const k = Math.min(1, Math.max(0, ((l[0] + l[1] + l[2]) / 3 - SIGN.near) / (SIGN.wide - SIGN.near))); return SIGN.best + (SIGN.low - SIGN.best) * k; };
/** 이어진 별자리: 별 셋의 자리와 세기 */
export function signs(a: ArenaState, h: HeroSt): { p: [Vec2, Vec2, Vec2]; k: number } | null {
  const l = starsOf(a, h).filter((p) => due(a, p.at)); if (l.length < 3) return null; const now = a.b.time, p = [starAt(l[0], now), starAt(l[1], now), starAt(l[2], now)] as [Vec2, Vec2, Vec2], k = signOf(...p); return k > 0 ? { p, k } : null;
}
const side = (p: Vec2, q: Vec2, r: Vec2): number => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
export const inTri = (p: Vec2, [x, y, z]: readonly [Vec2, Vec2, Vec2], r: number): boolean => { const i = side(x, y, p), j = side(y, z, p), k = side(z, x, p); return i >= 0 && j >= 0 && k >= 0 || i <= 0 && j <= 0 && k <= 0 || Math.min(segD2(p, x, y), segD2(p, y, z), segD2(p, z, x)) <= r * r; };
/** 떠 있는 내 북극성 */
const poleOf = (a: ArenaState, h: HeroSt): Fate | undefined => a.fates.find((p) => p.kind === 'pole' && p.hero === h.id && due(a, p.at) && lasting(a, p));
/** 그 자리에 미치는 별자리의 세기 (0 이면 밖) */
export function signAt(a: ArenaState, h: HeroSt, p: Vec2, r: number): number { const s = signs(a, h), pole = poleOf(a, h); return Math.max(s && inTri(p, s.p, r) ? s.k : 0, pole && d2(p, pole.pos) <= (pole.r + r) ** 2 ? SIGN.best : 0); }
/** 별이 진다: 떨어져 둘레를 때린다 */
function drop(a: ArenaState, h: HeroSt, p: Fate): void { const now = a.b.time; p.gone = now; bare(() => { make(a, h, 'fall', starAt(p, now), FALLING.r, heroAtk(h) * FALLING.mul, 0, FALLING.late, 0.02); }); }
/** 라엘의 평타: 별자리 안의 적을 쏘면 가까운 별이 빛을 보탠다. 배수를 돌려준다 */
export function starred(a: ArenaState, h: HeroSt, _u: UnitState, t: UnitState): number {
  if (h.def.key === 'riko' && heroOf(a, t)) h.fate.next -= HAND.swing; // 영웅을 치면 다음 패가 빨리 온다
  if (h.def.key !== 'rael') return 1; if (heroOf(a, t)) h.cds[0] = Math.max(0, h.cds[0] - FALLING.haste);
  if (!signAt(a, h, t.pos, t.radius)) return 1; let from: Vec2 | null = poleOf(a, h)?.pos ?? null, best = Infinity; for (const p of starsOf(a, h)) { const q = starAt(p, a.b.time), l = d2(q, t.pos); if (l < best) { best = l; from = q; } }
  if (from) bare(() => { const e = make(a, h, 'ray', from, 20, 0, 0, 0, 0.3); e.to = { ...t.pos }; }); return 1 + FALLING.through;
}

/* ───────────── 리코 ───────────── */
export const kinds = (l: readonly Card[]): number => new Set(l).size;
/** 같은 패가 겹쳤나 */
export const broken = (l: readonly Card[]): boolean => kinds(l) < l.length;
/** 지금 펴면 곱해지는 수 */
export const playMul = (l: readonly Card[]): number => PLAY.mul[kinds(l)] * (broken(l) ? PLAY.broken : 1);
/** 싸우는 중인가 */
const busy = (a: ArenaState, h: HeroSt): boolean => a.b.time - Math.max(h.lastHurt, h.lastHit) < HAND.calm;
/** 손에 없는 패 가운데 하나 */
const fresh = (a: ArenaState, l: readonly Card[]): Card => { const q = CARDS.filter((c) => !l.includes(c)); return q.length ? q[Math.floor(rand(a.b) * q.length)] : CARDS[Math.floor(rand(a.b) * CARDS.length)]; };
function gain(a: ArenaState, h: HeroSt, c: Card): void { h.fate.hand.push(c); h.fate.got = a.b.time; if (h.me) sound(a.b, 'toss', bodyOf(a, h)?.pos ?? { x: 0, y: 0 }); }
/** 쓸 수 없는 까닭 */
export const fateNo = (a: ArenaState, h: HeroSt, sk: ArenaSkill): string => (sk.id === 'playhand' && !h.fate.hand.length ? '손에 든 패가 없습니다. 잠시 뒤 들어옵니다' : sk.id === 'starshift' && !starsOf(a, h).length ? '띄운 별이 없습니다. 먼저 별을 띄우세요' : '');
export const fateReady = (a: ArenaState, h: HeroSt, id: string): boolean => (id === 'playhand' ? h.fate.hand.length > 0 : id !== 'starshift' || starsOf(a, h).length > 0);
/** 판돈이 걸렸나 */
export const staked = (a: ArenaState, t: UnitState): boolean => { const s = a.info.get(t.uid)?.stake; return !!s && a.b.time < s.until; };
/** 판돈이 걸린 적이 더 받는 피해 */
export const stakeMul = (a: ArenaState, i: UnitInfo, from: Side): number => (i.stake && a.b.time < i.stake.until && i.stake.side === from ? 1 + STAKE.more : 1);
/** 판돈이 걸린 이가 쓰러졌다: 딴 것을 곁의 우리 영웅과 똑같이 나누고 패를 한 장 받는다 (rules.ts 의 fell 이 부른다) */
export function wonStake(a: ArenaState, t: UnitState, i: UnitInfo): void {
  const s = i.stake; if (!s || a.b.time >= s.until) return; i.stake = undefined; const h = a.heroes[s.by]; h.cds[1] = 0; if (h.fate.hand.length < HAND.max) gain(a, h, fresh(a, h.fate.hand));
  bare(() => { const e = make(a, h, 'win', t.pos, 60, 0, 0, 0, 0.9); for (const o of a.heroes) { const v = o.side === h.side ? bodyOf(a, o) : null; if (o === h || v && d2(v.pos, t.pos) <= STAKE.r ** 2) { give(a, o, 0, STAKE.gold, WAY.near); if (v) e.uids.push(v.uid); } } });
}
/** 올인의 다음 자리: 고른 둘레 안의 적 영웅을 돌아가며, 없으면 둘레에 고르게 */
function diceAt(a: ArenaState, p: Fate, k: number): Vec2 {
  const l: UnitState[] = []; if (k) for (const t of preyOf(a, p.side)) if (heroOf(a, t) && !guarded(a, t) && within(t, p.pos, p.r + 40)) l.push(t); if (l.length) return { ...l[k % l.length].pos };
  const w = p.dir + k * 2.513, d = k ? p.r - DICE.r : 0; return { x: p.pos.x + Math.cos(w) * d, y: p.pos.y + Math.sin(w) * d };
}

/* ───────────── 스킬 ───────────── */
const clampMap = (p: Vec2): Vec2 => ({ x: Math.min(MAP_W - 40, Math.max(40, p.x)), y: Math.min(MAP_H - 40, Math.max(40, p.y)) });
export function useFate(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number): void {
  const now = a.b.time;
  switch (sk.id) {
    case 'starhang': { const l = starsOf(a, h); while (l.length >= STAR.max) drop(a, h, l.shift()!); make(a, h, 'star', p, STAR.r, D, dir, STAR.late, STAR.sec); return; }
    case 'comet': make(a, h, 'comet', p, sk.size, D, dir, COMET.late, 0.02); return;
    case 'starshift': {
      const l = starsOf(a, h), c = { x: 0, y: 0 }; for (const s of l) { const q = starAt(s, now); c.x += q.x / l.length; c.y += q.y / l.length; }
      const e = make(a, h, 'shift', p, sk.size, D, dir, 0, SHIFT.sec); e.to = c; for (const s of l) { const q = { ...starAt(s, now) }; s.to = q; s.moveAt = now; s.pos = clampMap({ x: q.x + p.x - c.x, y: q.y + p.y - c.y }); s.until += SHIFT.more; e.falls.push({ x: q.x, y: q.y, r: SHIFT.wide, at: now, pip: 0 }); }
      boost(a, h, 'star-walk', SHIFT.run, { speed: SHIFT.speed }); return;
    }
    case 'polestar': make(a, h, 'pole', p, sk.size, D, dir, POLE.late, POLE.sec); return;
    case 'playhand': {
      const F = h.fate, e = make(a, h, 'play', u.pos, sk.range, D, dir, FACE.late, FACE.fuse); e.to = { ...p }; e.cards = F.hand; e.k = playMul(F.hand); if (broken(F.hand)) h.cds[0] *= PLAY.back;
      if (F.hand.includes('boots')) boost(a, h, 'boots', FACE.run, { speed: FACE.speed * e.k }); if (F.hand.includes('heart')) heal(a, u, u.stats.maxHp * FACE.heal * e.k); F.hand = []; F.next = now + HAND.every; return;
    }
    case 'slipcard': {
      const from = { ...u.pos }, to = leap(a, u, p), e = make(a, h, 'slip', to, SLIP.wide, D, dir, 0, 0.3), F = h.fate, hit: HitFrom = { hero: h.id, uid: h.uid }; e.to = from;
      for (const t of [...preyOf(a, h.side)]) if (!stiffKind(kindOf(a, t)) && segD2(t.pos, from, to) <= (SLIP.wide + t.radius) ** 2) hurt(a, t, D, hit);
      // 겹친 패가 있으면 그것을 바꿔 끼고, 없으면 새 패를 한 장 더한다
      const twin = F.hand.findIndex((c, i) => F.hand.indexOf(c) < i); if (twin >= 0) F.hand.splice(twin, 1); if (F.hand.length < HAND.max) { const c = fresh(a, F.hand); gain(a, h, c); e.cards = [c]; } return;
    }
    case 'raisestake': make(a, h, 'stake', p, sk.size, D, dir, STAKE.late, 0.02); return;
    case 'allin': {
      const e = make(a, h, 'allin', p, sk.size, D, dir, DICE.first, DICE.every * (DICE.n - 1) + 0.02), q = [1, 2, 3, 4, 5, 6]; for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(rand(a.b) * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; } e.uids = q;
      h.fate.hand = [...CARDS]; h.fate.got = now; h.cds[0] = 0; return;
    }
  }
}
/** 쓰러지거나 자리를 새로 잡으면 띄운 별과 떨어질 것이 사라진다. 손에 든 패는 비운다 */
export function clearFate(a: ArenaState, h: HeroSt): void {
  const now = a.b.time; for (const p of a.fates) if (p.hero === h.id && p.kind !== 'win' && lasting(a, p)) p.gone = now; h.fate.hand = []; h.fate.next = now + HAND.every;
  const i = h.uid !== null ? a.info.get(h.uid) : undefined; if (i) i.stake = undefined;
}

/** 별자리와 북극성: 안의 우리 영웅은 세지고 적은 타며 느려진다 */
function shine(a: ArenaState, h: HeroSt): void {
  if (!due(a, h.fate.burn)) return; const s = signs(a, h), pole = poleOf(a, h); if (!s && !pole) return; h.fate.burn = a.b.time + SIGN.every;
  const at = (t: UnitState): number => Math.max(s && inTri(t.pos, s.p, t.radius) ? s.k : 0, pole && within(t, pole.pos, pole.r) ? SIGN.best : 0), from: HitFrom = { hero: h.id, uid: h.uid, burn: true }, D = heroAtk(h) * SIGN.burn;
  bare(() => {
    for (const o of a.heroes) { const v = o.side === h.side ? bodyOf(a, o) : null, k = v ? at(v) : 0; if (k) boost(a, o, 'star-sign', SIGN.every + 0.15, { atk: SIGN.atk * k, taken: SIGN.taken * k }); }
    for (const t of [...preyOf(a, h.side)]) { const k = stiffKind(kindOf(a, t)) || guarded(a, t) ? 0 : at(t); if (!k) continue; slow(a, t, SIGN.slow * k, SIGN.every + 0.15); hurt(a, t, D * k * (isTroop(kindOf(a, t)) ? 1.4 : 1), from); }
  });
}
/** 물리 한 번마다 */
export function tickFate(a: ArenaState): void {
  const b = a.b, now = b.time;
  for (const h of a.heroes) if (h.def.key === 'riko') {
    const F = h.fate; if (!bodyOf(a, h)) { F.next = now + HAND.every; continue; } const on = busy(a, h); if (F.hand.length >= (on ? HAND.max : HAND.rest)) { F.next = Math.max(F.next, now + (on ? HAND.every : 1)); continue; }
    if (due(a, F.next)) { F.next = now + HAND.every; gain(a, h, on ? CARDS[Math.floor(rand(b) * CARDS.length)] : fresh(a, F.hand)); }
  }
  if (!a.fates.length) return;
  for (const p of by([...a.fates])) {
    if (p.gone) continue; const h = a.heroes[p.hero], from: HitFrom = { hero: h.id, uid: h.uid };
    switch (p.kind) {
      case 'star': if (due(a, p.at) && !p.n++) { blast(a, p.side, p.pos, p.r, p.dmg, from); sound(b, 'hit', p.pos); } if (due(a, p.until)) drop(a, h, p); break;
      case 'fall': if (due(a, p.at) && !p.n++) { blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => slow(a, t, FALLING.slow, FALLING.slowFor)); jolt(a, h, 0.2, 0.06); sound(b, 'boomSmall', p.pos); } break;
      case 'comet': if (due(a, p.at) && !p.n++) { const on = signAt(a, h, p.pos, 10) > 0; p.k = on ? 1 + COMET.more : 1; blast(a, p.side, p.pos, p.r, p.dmg * p.k, from, (t) => { slow(a, t, COMET.slow, COMET.slowFor); if (on) stun(a, t, COMET.stun); }); jolt(a, h, 0.35, 0.12); sound(b, 'boomSmall', p.pos); } break;
      case 'shift': for (const f of p.falls) { const e = Math.min(1, (now - p.born) / SHIFT.sec), k = e * e * (3 - 2 * e), q = { x: f.x + (p.pos.x - p.to.x) * k, y: f.y + (p.pos.y - p.to.y) * k }; for (const t of [...preyOf(a, p.side)]) if (!p.uids.includes(t.uid) && within(t, q, f.r)) { p.uids.push(t.uid); hurt(a, t, p.dmg, from); if (t.hp > 0) slow(a, t, SHIFT.slow, SHIFT.slowFor); } } break;
      case 'pole': {
        const N = Math.round(POLE.sec / POLE.every); while (p.falls.length < N && due(a, p.at + p.falls.length * POLE.every)) {
          const k = p.falls.length, l: UnitState[] = []; for (const t of preyOf(a, p.side)) if (!stiffKind(kindOf(a, t)) && !guarded(a, t) && within(t, p.pos, p.r)) l.push(t); const men = l.filter((t) => heroOf(a, t)), q = men.length ? men : l, w = k * 2.4 + p.dir, d = p.r * (0.3 + 0.5 * ((k * 5) % 7) / 7);
          const at = q.length ? q[k % q.length].pos : { x: p.pos.x + Math.cos(w) * d, y: p.pos.y + Math.sin(w) * d }; p.falls.push({ x: at.x, y: at.y, r: POLE.r, at: now + POLE.warn, pip: 0 });
        }
        for (const f of p.falls) if (!f.hit && due(a, f.at)) { f.hit = true; p.n++; blast(a, p.side, f, f.r, p.dmg, from); jolt(a, h, 0.15, 0.06); sound(b, 'hit', f); } break;
      }
      case 'play': {
        const u = bodyOf(a, h);
        if (due(a, p.at) && !p.n) { p.n = 1; const o = u ? u.pos : p.pos, D = p.dmg * p.k * (p.cards.includes('blade') ? FACE.blade : 1); for (const t of [...preyOf(a, p.side)]) { const x = t.pos.x - o.x, y = t.pos.y - o.y, w = Math.atan2(y, x) - p.dir; if (within(t, o, p.r) && (Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) <= FACE.fan + Math.asin(Math.min(1, t.radius / Math.max(1, Math.hypot(x, y)))) || Math.hypot(x, y) < 26)) hurt(a, t, D, from); } }
        if (due(a, p.born + FACE.fuse) && p.n === 1) { p.n = 2; if (p.cards.includes('bomb')) { blast(a, p.side, p.to, FACE.r, p.dmg * p.k, from, (t) => slow(a, t, FACE.slow, FACE.slowFor)); jolt(a, h, 0.3, 0.1); sound(b, 'boomSmall', p.to); } } break;
      }
      case 'stake': if (due(a, p.at) && !p.n++) { blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { slow(a, t, STAKE.slow, STAKE.slowFor); const i = a.info.get(t.uid); if (i && heroOf(a, t)) { i.stake = { at: now, until: now + STAKE.sec, by: h.id, side: h.side }; p.uids.push(t.uid); } }); sound(b, 'hit', p.pos); } break;
      case 'allin': {
        while (p.falls.length < DICE.n && due(a, p.born + p.falls.length * DICE.every)) { const k = p.falls.length, q = diceAt(a, p, k); p.falls.push({ ...q, r: DICE.r, at: p.at + k * DICE.every, pip: p.uids[k] }); }
        for (const f of p.falls) if (!f.hit && due(a, f.at)) { f.hit = true; p.n++; blast(a, p.side, f, f.r, p.dmg * (DICE.base + DICE.pip * f.pip), from, (t) => slow(a, t, DICE.slow, DICE.slowFor)); jolt(a, h, 0.35, 0.14); sound(b, 'boomSmall', f); } break;
      }
      case 'ray': case 'slip': case 'win': break;
    }
  }
  for (const h of acts(a.heroes)) if (h.def.key === 'rael' && bodyOf(a, h)) shine(a, h);
  a.fates = a.fates.filter((p) => now < (p.gone || p.until) + FADE);
}
/** 이름표에 붙는 글 */
export function fateWord(a: ArenaState, u: UnitState): string {
  const h = heroOf(a, u), l: string[] = []; if (h?.def.key === 'riko' && h.fate.hand.length) l.push(broken(h.fate.hand) ? '패 겹침' : `패 ${h.fate.hand.length}장`); if (h?.boosts.some((x) => x.id === 'star-sign' && a.b.time < x.until)) l.push('별자리'); if (staked(a, u)) l.push('판돈'); return l.join(' · ');
}
