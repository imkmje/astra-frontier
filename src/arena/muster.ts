/**
 * 하겐·이바르의 규칙.
 * 하겐: 앞에서 싸워 공을 쌓으면 훈장이 생기고, 훈장으로 곁의 우리 병사와 영웅을 승진시킨다. 후려치고 쏟는 집중 사격, 돌격 구령, 모두가 버티는 차렷.
 * 이바르: 땅에 드리운 오로라에 닿은 적은 물들어 어디서든 보인다. 등대 불빛이 부채꼴로 쓸고, 고드름은 물든 적을 찾아가 떨어진다. 끝으로 여섯 장막이 닫힌 밤이 내려앉는다.
 * 땅에 남거나 곧 일어날 것은 a.musters 에, 공과 훈장은 영웅(h.muster)에, 계급과 물든 때는 몸(UnitInfo)에 적는다. 주사위는 쓰지 않는다.
 */
import { art, by, enter } from './diary';
import { vigor } from './grade';
import { sound } from '../engine/fx';
import type { Side, UnitState, Vec2 } from '../engine/types';
import type { ArenaSkill } from './heroes';
import { segD2 } from './ground';
import { blast, bodyOf, boost, d2, dist, guarded, heal, heroOf, hurt, isTroop, kindOf, leap, preyOf, refreshHero, slow, stun, type ArenaState, type HeroSt, type HitFrom, type Kind, type UnitInfo } from './rules';

/* ───────────── 하겐 ───────────── */
/** 공: 적 영웅을 평타로 · 스킬로 맞혔을 때, 그 밖의 적을 맞혔을 때 차는 몫 · 훈장은 몇 개까지 */
export const MERIT = { swing: 0.2, art: 0.15, mob: 0.03, max: 3 };
/** 계급의 이름과 계급 하나마다의 힘: 영웅의 공격력과 덜 받는 피해 · 병사의 피해와 덜 받는 피해 */
export const RANKS = ['', '상병', '하사', '상사'] as const;
export const RANK = { max: 3, atk: 0.05, taken: 0.03, hit: 0.15, cut: 0.1 };
/** 훈장 수여: 닿는 거리 · 함께 승진하는 병사 수와 모인 거리 · 이어지는 시간 · 영웅과 병사의 회복(최대 체력의 몫) */
export const AWARD = { far: 420, n: 4, squad: 170, sec: 12, heal: 0.05, mend: 0.15 };
/** 집중 사격: 진압봉이 닿기까지 · 닿는 거리 · 피해(포탄 하나의 몇 배) · 느려짐 · 첫 포탄까지와 그다음 사이 · 포탄의 수와 떨어지는 거리, 둘레 */
export const VOLLEY = { late: 0.2, reach: 125, mul: 1.3, slow: 0.25, slowFor: 1.5, first: 0.5, every: 0.15, n: 3, at: [95, 185, 275], r: 70 };
/** 돌격 구령: 부딪히기까지 · 묶는 시간 · 구령이 들리는 거리 · 이어지는 시간 · 걸음과 공격 속도 */
export const CHARGE = { late: 0.3, stun: 0.6, r: 340, sec: 4, speed: 0.18, aspd: 0.15 };
/** 전원 차렷: 발을 구르기까지 · 이어지는 시간 · 회복 · 공격력 · 공격 속도 · 덜 받는 피해 · 한 번 버티고 남는 체력 · 발 구르기의 둘레와 느려짐 */
export const ATTEN = { late: 0.4, sec: 8, heal: 0.08, atk: 0.08, aspd: 0.1, taken: 0.08, save: 0.2, r: 210, slow: 0.4, slowFor: 1.5 };
/** 끝까지 부르는 이름: 들리는 거리 · 이어지는 시간 · 공격력 · 차는 공 */
export const NAME = { r: 600, sec: 6, atk: 0.06, merit: 0.5 };
/* ───────────── 이바르 ───────────── */
/** 물듦: 이어지는 시간 */
export const DYE = { sec: 5 };
/** 오로라 드리우기: 펼쳐지기까지 · 이어지는 시간 · 길이의 절반 · 두께의 절반 · 느려짐 · 타는 횟수와 사이, 몫 · 같은 적에게 다시 듣기까지 */
export const VEIL = { late: 0.35, sec: 7, half: 145, wide: 20, slow: 0.3, slowFor: 1.5, burns: 3, every: 0.5, burn: 0.25, again: 2 };
/** 극야의 눈: 장막이 이 안에 있으면 느는 사거리 · 장막 너머로 쏜 평타의 피해 */
export const EYE = { r: 300, range: 0.12, through: 0.15 };
/** 등대 불빛: 켜지기까지 · 한쪽 끝에서 다른 끝까지 · 한쪽으로 벌어진 각도 · 폭의 절반 · 물든 적이 더 입는 피해와 묶이는 시간 */
export const BEAM = { late: 0.3, sec: 0.9, arc: 0.7, wide: 24, more: 0.5, stun: 0.4 };
/** 고드름: 첫 것이 떨어지기까지 · 다음까지 · 수 · 하나의 둘레 · 물든 적을 찾는 거리 · 느려짐 */
export const ICE = { late: 0.5, every: 0.15, n: 6, r: 60, seek: 450, slow: 0.2, slowFor: 1 };
/** 하늘이 내려앉는 밤: 닫히기까지 · 이어지는 시간 · 피해의 사이 · 느려짐 · 장막에 닿은 적이 어는 시간과 다시 얼기까지 · 하늘이 내려앉을 때의 피해(한 번의 몇 배) */
export const DOME = { late: 0.6, sec: 4, every: 0.5, slow: 0.2, wide: 20, freeze: 1, again: 3, fall: 3.5 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.6;

export type MusterKind = 'volley' | 'charge' | 'award' | 'atten' | 'name' | 'veil' | 'beam' | 'ice' | 'dome';
export interface Shell { x: number; y: number; r: number; /** 떨어지는 때 */ at: number; hit?: true }
export interface Muster {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: MusterKind; hero: number; side: Side; /** 가운데. 장막은 한쪽 끝 */ pos: Vec2; /** 장막의 다른 끝, 돌격을 시작한 자리 */ to: Vec2; r: number; dmg: number; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수 */ n: number; /** 갑자기 치워진 때 */ gone: number;
  /** 포탄과 고드름 */ falls: Shell[];
  /** 승진한 이 · 불빛에 이미 맞은 이 */ uids: number[];
  /** 장막에 닿은 이와 그때, 남은 불길의 횟수와 다음 때 */ met: Array<{ uid: number; at: number; left: number; next: number }>;
  /** 마지막으로 터진 때 (그림만) */ hitAt: number;
}
export interface HeroMuster { /** 다음 훈장까지 쌓인 공 (0~1) */ merit: number; medals: number; /** 장막 곁이라 멀리 보나 */ far: boolean }
export interface Rank { n: number; at: number; until: number; by: number }
export interface Dye { at: number; until: number; by: number; side: Side }
export interface Salute { until: number; /** 버틴 때 */ used?: number }
export const newMuster = (): HeroMuster => ({ merit: 0, medals: 0, far: false });
export const MUSTERS: ReadonlySet<string> = new Set(['focusfire', 'chargecall', 'awardmedal', 'attention', 'auroraveil', 'lampsweep', 'icehunt', 'skyfall']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
export const coming = (a: ArenaState, p: Muster): boolean => !p.gone && a.b.time < p.at;
export const lasting = (a: ArenaState, p: Muster): boolean => !p.gone && a.b.time < p.until;
const stiffKind = (k: Kind): boolean => k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor';
const stiff = (a: ArenaState, t: UnitState): boolean => stiffKind(kindOf(a, t));
const within = (t: UnitState, p: Vec2, r: number): boolean => d2(t.pos, p) <= (r + t.radius) ** 2;
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
/** 스킬의 단계를 타지 않게 표를 내려놓고 한다 */
const bare = (f: () => void): void => { const t = art(); enter(); f(); enter(t); };
const make = (a: ArenaState, h: HeroSt, kind: MusterKind, pos: Vec2, r: number, dmg: number, dir: number, late: number, sec: number): Muster => {
  const now = a.b.time, e: Muster = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, to: { ...pos }, r, dmg, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, falls: [], uids: [], met: [], hitAt: -9 };
  a.musters.push(e); return e;
};

/* ───────────── 하겐 ───────────── */

/** 공을 쌓는다. 가득 차면 훈장이 하나 생긴다 */
function earn(h: HeroSt, by_: number): void {
  const M = h.muster; if (M.medals >= MERIT.max) { M.merit = 0; return; }
  M.merit += by_; if (M.merit >= 1 - 1e-6) { M.medals++; M.merit = M.medals >= MERIT.max ? 0 : Math.max(0, M.merit - 1); }
}
/** 하겐이 적을 맞혔다 (rules.ts 의 hurt 가 부른다) */
export function merited(h: HeroSt, i: UnitInfo, from: HitFrom): void {
  if (h.def.key !== 'hagen' || from.echo || from.burn || from.dream || stiffKind(i.kind)) return; earn(h, i.kind === 'hero' ? (from.basic ? MERIT.swing : MERIT.art) : MERIT.mob);
}
/** 지금의 계급 (0 = 없음) */
export const rankOf = (a: ArenaState, t: UnitState): number => { const r = a.info.get(t.uid)?.rank; return r && a.b.time < r.until ? r.n : 0; };
/** 계급이 오른 병사가 주는 피해와 받는 피해의 배수 */
export const rankHit = (a: ArenaState, uid: number): number => { const r = a.info.get(uid)?.rank; return r && a.b.time < r.until ? 1 + RANK.hit * r.n : 1; };
export const rankCut = (a: ArenaState, i: UnitInfo): number => (i.rank && a.b.time < i.rank.until ? 1 - RANK.cut * i.rank.n : 1);
/** 돌격 구령을 들은 병사의 걸음 */
export const callMul = (a: ArenaState, i: UnitInfo | undefined): number => (i?.calledUntil && a.b.time < i.calledUntil ? 1 + CHARGE.speed : 1);
/** 한 계급 올린다. 가장 높은 계급이면 시간만 다시 센다 */
function promote(a: ArenaState, h: HeroSt, t: UnitState): void {
  const i = a.info.get(t.uid), o = heroOf(a, t), now = a.b.time; if (!i || t.hp <= 0) return;
  const n = Math.min(RANK.max, rankOf(a, t) + 1); i.rank = { n, at: now, until: now + AWARD.sec * vigor(), by: h.id };
  if (o) boost(a, o, 'rank', AWARD.sec, { atk: RANK.atk * n, taken: RANK.taken * n });
}
/** 훈장을 받을 이: 가장 가까운 우리 영웅(없으면 하겐 자신)과, 가장 가까운 병사와 그 곁의 병사 */
export function awardees(a: ArenaState, h: HeroSt, u: UnitState): { hero: UnitState; troops: UnitState[] } {
  let hero = u, best = AWARD.far ** 2; for (const o of a.heroes) { const v = o !== h && o.side === h.side ? bodyOf(a, o) : null; if (v && !guarded(a, v) && d2(v.pos, u.pos) < best) { best = d2(v.pos, u.pos); hero = v; } }
  const l = a.b.units.filter((t) => t.side === h.side && t.hp > 0 && isTroop(kindOf(a, t)) && d2(t.pos, u.pos) <= AWARD.far ** 2).sort((p, q) => d2(p.pos, u.pos) - d2(q.pos, u.pos));
  return { hero, troops: l.length ? l.filter((t) => d2(t.pos, l[0].pos) <= AWARD.squad ** 2).slice(0, AWARD.n) : [] };
}
/** 쓸 수 없는 까닭 */
export const musterNo = (h: HeroSt, sk: ArenaSkill): string => (sk.id === 'awardmedal' && !h.muster.medals ? '훈장이 없습니다. 적을 때려 공을 쌓으세요' : '');
/** 전원 차렷: 쓰러질 피해를 한 번 버틴다 (rules.ts 의 hurt 가 부른다) */
export function stands(a: ArenaState, t: UnitState): boolean {
  const s = a.info.get(t.uid)?.salute; if (!s || s.used || a.b.time >= s.until) return false;
  s.used = a.b.time; t.hp = Math.max(1, t.stats.maxHp * ATTEN.save); sound(a.b, 'captureWin', t.pos); return true;
}
/** 계급을 단 이가 쓰러졌다: 곁의 하겐이 그 이름을 부른다 */
export function rollCall(a: ArenaState, t: UnitState, i: UnitInfo): void {
  if (!i.rank || a.b.time >= i.rank.until) return;
  for (const h of a.heroes) {
    const u = h.def.key === 'hagen' && h.side === t.side && h.uid !== t.uid ? bodyOf(a, h) : null; if (!u || d2(u.pos, t.pos) > NAME.r ** 2) continue;
    earn(h, NAME.merit); bare(() => { make(a, h, 'name', t.pos, 40, 0, 0, 0, 0.9); for (const o of a.heroes) { const v = o.side === h.side ? bodyOf(a, o) : null; if (v && d2(v.pos, u.pos) <= NAME.r ** 2) boost(a, o, 'name', NAME.sec, { atk: NAME.atk }); } });
  }
}

/* ───────────── 이바르 ───────────── */

/** 오로라에 물들었나 */
export const dyed = (a: ArenaState, t: UnitState, side?: Side): boolean => { const d = a.info.get(t.uid)?.dye; return !!d && a.b.time < d.until && (!side || d.side === side); };
function dye(a: ArenaState, h: HeroSt, t: UnitState): void { const i = a.info.get(t.uid); if (i && t.hp > 0 && !stiffKind(i.kind)) i.dye = { at: a.b.time, until: a.b.time + DYE.sec, by: h.id, side: h.side }; }
/** 펼쳐져 있는 내 장막 */
export const veilsOf = (a: ArenaState, h: HeroSt): Muster[] => a.musters.filter((p) => p.kind === 'veil' && p.hero === h.id && due(a, p.at) && lasting(a, p));
const cross = (p: Vec2, q: Vec2, r: Vec2): number => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
/** 두 토막이 엇갈리나 */
export const crosses = (p: Vec2, q: Vec2, s: Vec2, t: Vec2): boolean => cross(p, q, s) * cross(p, q, t) < 0 && cross(s, t, p) * cross(s, t, q) < 0;
/** 이바르의 평타가 제 장막을 지나가면 더 아프고 적을 물들인다. 배수를 돌려준다 */
export function pierced(a: ArenaState, h: HeroSt, u: UnitState, t: UnitState): number {
  if (h.def.key !== 'ivar' || !a.musters.some((p) => p.hero === h.id && p.kind === 'veil' && due(a, p.at) && lasting(a, p) && crosses(u.pos, t.pos, p.pos, p.to))) return 1;
  dye(a, h, t); return 1 + EYE.through;
}
/** 장막 곁이면 멀리 쏜다 */
export const eyeRange = (h: HeroSt): number => (h.muster.far ? 1 + EYE.range : 1);
/** 겨눈 자리에 고른 쪽을 가로질러 드리운 장막의 두 끝 */
export const veilEnds = (p: Vec2, dir: number, half: number): [Vec2, Vec2] => { const x = -Math.sin(dir) * half, y = Math.cos(dir) * half; return [{ x: p.x + x, y: p.y + y }, { x: p.x - x, y: p.y - y }]; };
/** 지금 불빛이 가리키는 쪽 */
export const beamAt = (p: Muster, now: number): number => p.dir + BEAM.arc * (2 * Math.max(0, Math.min(1, (now - p.at) / BEAM.sec)) - 1);
/** 밤의 닫힌 테에 걸쳤나 */
const onRing = (p: Muster, t: UnitState): boolean => Math.abs(dist(p.pos, t.pos) - p.r) <= DOME.wide + t.radius;
/** 고드름이 떨어질 자리: 물든 적을 돌아가며, 없으면 고른 자리의 가운데부터 둘레로 */
function iceAt(a: ArenaState, p: Muster, k: number): Vec2 {
  const l: UnitState[] = []; for (const t of preyOf(a, p.side)) if (dyed(a, t, p.side) && !guarded(a, t) && d2(t.pos, p.pos) <= ICE.seek ** 2) l.push(t);
  const men = l.filter((t) => heroOf(a, t)), q = men.length ? men : l; if (q.length) { const t = q[k % q.length]; return { x: t.pos.x, y: t.pos.y }; }
  const d = k ? p.r - ICE.r : 0, w = p.dir + k * 2.513; return { x: p.pos.x + Math.cos(w) * d, y: p.pos.y + Math.sin(w) * d };
}

/* ───────────── 스킬 ───────────── */

export function useMuster(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number): void {
  const now = a.b.time;
  switch (sk.id) {
    case 'focusfire': {
      const e = make(a, h, 'volley', u.pos, VOLLEY.reach, D, dir, VOLLEY.late, VOLLEY.first + VOLLEY.every * VOLLEY.n - VOLLEY.late);
      VOLLEY.at.forEach((l, k) => e.falls.push({ x: u.pos.x + Math.cos(dir) * l, y: u.pos.y + Math.sin(dir) * l, r: VOLLEY.r, at: now + VOLLEY.first + VOLLEY.every * k })); return;
    }
    case 'chargecall': {
      const from = { ...u.pos }, to = leap(a, u, p), e = make(a, h, 'charge', to, sk.size, D, dir, CHARGE.late, 0.02); e.to = from;
      for (const o of a.heroes) { const v = o.side === h.side ? bodyOf(a, o) : null; if (v && d2(v.pos, from) <= CHARGE.r ** 2 || o === h) boost(a, o, 'charge-call', CHARGE.sec, { speed: CHARGE.speed, aspd: CHARGE.aspd }); }
      for (const t of a.b.units) if (t.side === h.side && t.hp > 0 && isTroop(kindOf(a, t)) && d2(t.pos, from) <= CHARGE.r ** 2) a.info.get(t.uid)!.calledUntil = now + CHARGE.sec * vigor(); return;
    }
    case 'awardmedal': {
      const w = awardees(a, h, u), e = make(a, h, 'award', w.hero.pos, 60, 0, dir, 0, 0.9); h.muster.medals--;
      promote(a, h, w.hero); heal(a, w.hero, w.hero.stats.maxHp * AWARD.heal); for (const t of w.troops) { promote(a, h, t); heal(a, t, t.stats.maxHp * AWARD.mend); }
      e.uids = [w.hero, ...w.troops].map((t) => t.uid); return;
    }
    case 'attention': make(a, h, 'atten', u.pos, sk.size, D, dir, ATTEN.late, 0.6); return;
    case 'auroraveil': { const [s, t] = veilEnds(p, dir, VEIL.half), e = make(a, h, 'veil', s, VEIL.half * 2, D, dir, VEIL.late, VEIL.sec * vigor()); e.to = t; return; }
    case 'lampsweep': make(a, h, 'beam', u.pos, sk.range, D, dir, BEAM.late, BEAM.sec); return;
    case 'icehunt': make(a, h, 'ice', p, sk.size, D, dir, 0, ICE.late + ICE.every * (ICE.n - 1) + 0.02); return;
    case 'skyfall': make(a, h, 'dome', p, sk.size, D, dir, DOME.late, DOME.sec + 0.02); return;
  }
}
/** 쓰러지거나 자리를 새로 잡으면 펼쳐 둔 것이 걷힌다. 받아 둔 훈장은 남는다 */
export function clearMuster(a: ArenaState, h: HeroSt): void {
  const now = a.b.time; for (const p of a.musters) if (p.hero === h.id && p.kind !== 'name' && lasting(a, p)) p.gone = now;
  const i = h.uid !== null ? a.info.get(h.uid) : undefined; if (i) { i.rank = undefined; i.dye = undefined; i.salute = undefined; } h.muster.far = false;
}

/** 장막에 닿은 적: 느려지고, 물들고, 세 번 탄다 */
function touch(a: ArenaState, h: HeroSt, p: Muster, t: UnitState, from: HitFrom, ice: boolean): void {
  const now = a.b.time; let m = p.met.find((x) => x.uid === t.uid); if (m && now - m.at < (ice ? DOME.again : VEIL.again)) return;
  if (!m) p.met.push(m = { uid: t.uid, at: now, left: 0, next: 0 }); m.at = now; p.hitAt = now; dye(a, h, t);
  if (ice) { stun(a, t, DOME.freeze); sound(a.b, 'hit', t.pos); return; }
  m.left = VEIL.burns; m.next = now + VEIL.every; slow(a, t, VEIL.slow, VEIL.slowFor); hurt(a, t, p.dmg, from);
}

/** 물리 한 번마다 */
export function tickMuster(a: ArenaState): void {
  const b = a.b, now = b.time;
  for (const p of by(a.musters)) {
    if (p.gone) continue; const h = a.heroes[p.hero], from: HitFrom = { hero: h.id, uid: h.uid };
    switch (p.kind) {
      case 'volley': {
        if (due(a, p.at) && !p.n) {
          p.n = 1; p.hitAt = now; const u = bodyOf(a, h), o = u ? u.pos : p.pos, cx = Math.cos(p.dir), cy = Math.sin(p.dir);
          for (const t of [...preyOf(a, p.side)]) { const x = t.pos.x - o.x, y = t.pos.y - o.y; if (within(t, o, p.r) && (x * cx + y * cy > Math.hypot(x, y) * 0.35 || Math.hypot(x, y) < 20)) { hurt(a, t, p.dmg * VOLLEY.mul, from); if (t.hp > 0) slow(a, t, VOLLEY.slow, VOLLEY.slowFor); } } sound(b, 'boomSmall', o);
        }
        for (const f of p.falls) if (!f.hit && due(a, f.at)) { f.hit = true; p.n++; blast(a, p.side, f, f.r, p.dmg, from); jolt(a, h, 0.2, 0.06); sound(b, 'boomSmall', f); } break;
      }
      case 'charge': if (due(a, p.at) && !p.n++) { p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => stun(a, t, CHARGE.stun)); jolt(a, h, 0.35, 0.12); sound(b, 'boomSmall', p.pos); } break;
      case 'atten': if (due(a, p.at) && !p.n++) {
        const u = bodyOf(a, h); if (u) p.pos = { ...u.pos }; p.hitAt = now; blast(a, p.side, p.pos, ATTEN.r, p.dmg, from, (t) => slow(a, t, ATTEN.slow, ATTEN.slowFor)); jolt(a, h, 0.6, 0.3); sound(b, 'boomBig', p.pos);
        for (const o of a.heroes) { const v = o.side === h.side ? bodyOf(a, o) : null; if (!v || !within(v, p.pos, p.r)) continue; p.uids.push(v.uid); promote(a, h, v); heal(a, v, v.stats.maxHp * ATTEN.heal); boost(a, o, 'attention', ATTEN.sec, { atk: ATTEN.atk, aspd: ATTEN.aspd, taken: ATTEN.taken }); a.info.get(v.uid)!.salute = { until: now + ATTEN.sec * vigor() }; }
        for (const t of b.units) if (t.side === p.side && t.hp > 0 && isTroop(kindOf(a, t)) && within(t, p.pos, p.r)) { p.uids.push(t.uid); promote(a, h, t); heal(a, t, t.stats.maxHp * ATTEN.heal); a.info.get(t.uid)!.salute = { until: now + ATTEN.sec * vigor() }; }
      } break;
      case 'veil': {
        if (due(a, p.at) && now < p.until) for (const t of [...preyOf(a, p.side)]) if (!stiff(a, t) && !guarded(a, t) && segD2(t.pos, p.pos, p.to) <= (VEIL.wide + t.radius) ** 2) touch(a, h, p, t, from, false);
        for (const m of p.met) if (m.left > 0 && due(a, m.next)) { m.left--; m.next += VEIL.every; const t = b.units.find((x) => x.uid === m.uid); if (t && t.hp > 0) hurt(a, t, p.dmg * VEIL.burn, from); } break;
      }
      case 'beam': {
        const u = bodyOf(a, h); if (u) p.pos = { ...u.pos }; if (!due(a, p.at)) break;
        if (!p.n) { p.n = 1; p.hitAt = now; } const w = beamAt(p, now), end = { x: p.pos.x + Math.cos(w) * p.r, y: p.pos.y + Math.sin(w) * p.r };
        for (const t of [...preyOf(a, p.side)]) if (!p.uids.includes(t.uid) && segD2(t.pos, p.pos, end) <= (BEAM.wide + t.radius) ** 2) {
          p.uids.push(t.uid); const on = dyed(a, t, p.side); hurt(a, t, p.dmg * (on ? 1 + BEAM.more : 1), from); if (t.hp > 0 && on) { stun(a, t, BEAM.stun); dye(a, h, t); } if (t.hp > 0) { const i = a.info.get(t.uid); if (i) i.shownUntil = Math.max(i.shownUntil ?? 0, now + 1.5); }
        } break;
      }
      case 'ice': {
        while (p.falls.length < ICE.n && due(a, p.born + p.falls.length * ICE.every)) { const k = p.falls.length; p.falls.push({ ...iceAt(a, p, k), r: ICE.r, at: p.born + ICE.late + k * ICE.every }); }
        for (const f of p.falls) if (!f.hit && due(a, f.at)) { f.hit = true; p.n++; p.hitAt = now; blast(a, p.side, f, f.r, p.dmg, from, (t) => slow(a, t, ICE.slow, ICE.slowFor)); jolt(a, h, 0.12, 0.04); sound(b, 'hit', f); } break;
      }
      case 'dome': {
        if (!due(a, p.at)) break; const N = Math.round(DOME.sec / DOME.every);
        if (now < p.until) for (const t of preyOf(a, p.side)) if (!stiff(a, t) && !guarded(a, t)) { if (onRing(p, t)) touch(a, h, p, t, from, true); else if (within(t, p.pos, p.r)) bare(() => slow(a, t, DOME.slow, 0.15)); }
        while (p.n < N && due(a, p.at + (p.n + 1) * DOME.every)) { p.n++; const last = p.n === N; blast(a, p.side, p.pos, p.r, p.dmg * (last ? DOME.fall : 1), from); if (last) { p.hitAt = now; jolt(a, h, 0.7, 0.35); sound(b, 'boomBig', p.pos); } } break;
      }
      case 'award': case 'name': break;
    }
  }
  for (const h of a.heroes) if (h.def.key === 'ivar') { const u = bodyOf(a, h), on = !!u && a.musters.some((p) => p.hero === h.id && (p.kind === 'veil' && due(a, p.at) && lasting(a, p) && segD2(u.pos, p.pos, p.to) <= EYE.r ** 2)); if (on !== h.muster.far) { h.muster.far = on; refreshHero(a, h); } }
  a.musters = a.musters.filter((p) => now < (p.gone || p.until) + FADE);
}
/** 이름표에 붙는 글 */
export function musterWord(a: ArenaState, u: UnitState): string {
  const h = heroOf(a, u), l: string[] = [], r = rankOf(a, u), s = a.info.get(u.uid)?.salute;
  if (r) l.push(RANKS[r]); if (h?.def.key === 'hagen' && h.muster.medals) l.push(`훈장 ${h.muster.medals}`); if (s && !s.used && a.b.time < s.until) l.push('버티기'); if (dyed(a, u)) l.push('물듦'); return l.join(' · ');
}
