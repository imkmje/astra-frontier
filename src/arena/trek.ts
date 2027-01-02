/**
 * 비아토르·나디르의 규칙.
 * 비아토르: 걸어서 쌓는 걸음, 지팡이 내리치기, 걸어가 닿는 이정표, 앞장서는 빛, 길 위로 지나가는 행렬.
 * 나디르: 띄웠다 던지는 들어 올리기와 남은 무게, 짓누르기, 한데 모으기, 세 번 뒤집히는 하늘.
 * 땅에 남거나 곧 일어날 것은 a.treks 에, 걸음과 띄워 둔 것은 영웅(h.trek)에 적는다. 주사위는 쓰지 않는다.
 */
import { art, by, enter, acts } from './diary';
import { vigor } from './grade';
import { sound } from '../engine/fx';
import type { Side, UnitState, Vec2 } from '../engine/types';
import type { ArenaSkill } from './heroes';
import { segD2 } from './ground';
import { clearPath, openSpot } from './links';
import { isRisen } from './risen';
import { blast, bodyOf, boost, d2, dist, guarded, heal, heroOf, hurt, kindOf, preyOf, refreshHero, slow, stun, stunned, type ArenaState, type HeroSt, type HitFrom } from './rules';

/* ───────────── 비아토르 ───────────── */
/** 걸음: 하나가 쌓이는 거리 · 가장 많이 · 공격력 · 덜 받는 피해 · 서 있어도 남는 시간 · 하나씩 사라지는 사이 */
export const STEPS = { per: 120, max: 8, atk: 0.02, taken: 0.01, keep: 4, drop: 1.5 };
/** 지팡이 내리치기: 떨어지기까지 · 묶는 시간 · 걸음 하나마다 느는 피해 */
export const STAFF = { late: 0.4, stun: 0.7, more: 0.05 };
/** 순례길: 이어지는 시간 · 걸음 빠르기 · 덜 받는 피해 · 닿았다고 치는 거리 · 회복 · 느려짐 */
export const POST = { sec: 5, speed: 0.35, taken: 0.1, reach: 85, heal: 0.06, slow: 0.3, slowFor: 1.5 };
/** 앞장서는 빛: 이어지는 시간 · 걸음 빠르기 · 공격 속도 · 얻는 걸음 */
export const LEAD = { sec: 5, speed: 0.2, aspd: 0.15, steps: 3 };
/** 끝없는 행렬: 열리기까지 · 이어지는 시간 · 한 번씩의 사이 · 느려짐 · 1초마다 회복 · 걸음을 얻는 사이 */
export const MARCH = { late: 0.5, sec: 7, every: 0.5, slow: 0.35, heal: 0.02, step: 1 };
/* ───────────── 나디르 ───────────── */
/** 남은 무게: 이어지는 시간 · 느려짐 · 더 받는 피해 */
export const WEIGHT = { sec: 3, slow: 0.25, taken: 0.06 };
/** 들어 올리기: 뜨기까지 · 떠 있는 시간 · 던질 수 있는 거리 · 날아가는 시간 · 떨어진 자리의 둘레 · 하나마다 느는 피해와 그 끝 · 던지지 않았을 때의 몫 · 다시 쓸 수 있기까지 */
export const LIFT = { late: 0.35, sec: 1.1, far: 260, fly: 0.45, land: 100, more: 0.1, top: 0.4, drop: 0.6, again: 0.25 };
/** 짓누르기: 떨어지기까지 · 느려짐 · 뜬 적이 더 입는 몫 */
export const PRESS = { late: 0.4, slow: 0.35, slowFor: 2.5, up: 0.4 };
/** 한데 모으기: 시작하기까지 · 끄는 시간 · 끄는 거리 · 가운데에 남기는 틈 */
export const PULL = { late: 0.25, sec: 0.8, by: 110, rest: 26 };
/** 세 번 뒤집히는 하늘: 첫 번째까지 · 다음까지 · 떠 있는 시간 · 횟수 · 마지막에 더 큰 몫 */
export const FLIP = { late: 0.6, every: 1.2, up: 0.4, n: 3, last: 0.6 };
/** 떨어져 다치는 순간까지는 묶인 채다: 묶임이 이만큼 더 이어지고, 떨어지면 바로 풀린다 */
const TAIL = 0.04;
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.6;

export type TrekKind = 'staff' | 'post' | 'light' | 'road' | 'lift' | 'drop' | 'press' | 'pull' | 'flip';
export interface Trek {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: TrekKind; hero: number; side: Side;
  /** 가운데. 길(road)은 시작점 */ pos: Vec2; /** 길의 끝점 (길이 아니면 pos 와 같다) */ to: Vec2;
  /** 반지름. 길은 길이 */ r: number; /** 길의 반폭 */ wide: number;
  dmg: number; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수 */ n: number; /** 갑자기 치워진 때 */ gone: number;
  /** 띄운 적 · 던져진 적 */ uids: number[];
  /** 마지막으로 터진 때 (그림만) */ hitAt: number;
  /** 들어 올리기: 스킬의 온전한 대기 */ cd: number;
}
export interface HeroTrek {
  /** 비아토르: 걸음 · 다음 걸음까지 걸은 거리 · 바로 앞 틱의 자리 · 마지막으로 걸은 때 · 다음에 하나 사라지는 때 */
  steps: number; walked: number; last: Vec2 | null; walkAt: number; dropAt: number;
  /** 나디르: 띄워 둔 것의 번호 · 쓴 때 · 스킬의 온전한 대기 */ lift: { id: number; at: number; cd: number } | null;
}
export const newTrek = (): HeroTrek => ({ steps: 0, walked: 0, last: null, walkAt: 0, dropAt: 0, lift: null });
export const TREKS: ReadonlySet<string> = new Set(['staffdown', 'waypost', 'leadlight', 'endlessmarch', 'liftup', 'pressdown', 'gathering', 'threefalls']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
/** 아직 오지 않은 것인가 (보고 피할 수 있다) */
export const coming = (a: ArenaState, p: Trek): boolean => !p.gone && a.b.time < p.at;
/** 길 위에 있나 */
export const onRoad = (p: Trek, q: Vec2, pad = 0): boolean => segD2(q, p.pos, p.to) <= (p.wide + pad) ** 2;
/** 길이 열려 있나 */
export const roadOpen = (a: ArenaState, p: Trek): boolean => p.kind === 'road' && !p.gone && due(a, p.at) && a.b.time < p.until;
const stiff = (a: ArenaState, t: UnitState): boolean => { const k = kindOf(a, t); return k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor'; };
/** 띄우거나 끌 수 있나: 영웅과 병사만 */
export const light = (a: ArenaState, t: UnitState): boolean => !stiff(a, t) && kindOf(a, t) !== 'beast' && !isRisen(a.info.get(t.uid)) && !guarded(a, t);
const within = (t: UnitState, p: Vec2, r: number): boolean => d2(t.pos, p) <= (r + t.radius) ** 2;
const make = (a: ArenaState, h: HeroSt, kind: TrekKind, pos: Vec2, r: number, dmg: number, dir: number, late: number, sec: number): Trek => {
  const now = a.b.time, e: Trek = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, to: { ...pos }, r, wide: 0, dmg, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, uids: [], hitAt: -9, cd: 0 };
  a.treks.push(e); return e;
};
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
/** 스킬의 단계를 타지 않게 표를 내려놓고 한다 (패시브) */
const bare = (f: () => void): void => { const t = art(); enter(); f(); enter(t); };

/* ───────────── 비아토르 ───────────── */

/** 걸음을 n 만큼 얻거나 잃는다 */
export function step(a: ArenaState, h: HeroSt, n: number): void {
  const T = h.trek, was = T.steps; T.steps = Math.max(0, Math.min(STEPS.max, T.steps + n)); if (n > 0) T.dropAt = a.b.time + STEPS.keep; if (T.steps === was) return;
  bare(() => { if (T.steps) boost(a, h, 'steps', 9999, { atk: STEPS.atk * T.steps, taken: STEPS.taken * T.steps }); else { h.boosts = h.boosts.filter((x) => x.id !== 'steps'); refreshHero(a, h); } });
}
/** 세워 둔 이정표 */
export const postOf = (a: ArenaState, h: HeroSt): Trek | null => a.treks.find((p) => p.kind === 'post' && p.hero === h.id && !p.gone && !p.n && a.b.time < p.until) ?? null;
function walk(a: ArenaState, h: HeroSt, u: UnitState): void {
  const T = h.trek, now = a.b.time;
  if (T.last) { const l = dist(T.last, u.pos); if (l > 0.01) { T.walkAt = now; if (l <= 30) T.walked += l; /* 한 번에 훌쩍 옮겨진 것은 걸은 것이 아니다 */ } } else T.walkAt = now;
  T.last = { x: u.pos.x, y: u.pos.y };
  while (T.walked >= STEPS.per) { T.walked -= STEPS.per; step(a, h, 1); }
  if (T.steps && !a.winner && now - T.walkAt >= STEPS.keep && now >= T.dropAt) { step(a, h, -1); T.dropAt = now + STEPS.drop; }
}

/* ───────────── 나디르 ───────────── */

/** 나디르가 띄워 공중에 있나 */
export const aloft = (a: ArenaState, t: UnitState): boolean => !!t.lofted && a.b.time < t.lofted.until;
/** 남은 무게가 걸렸나 */
export const weighed = (a: ArenaState, t: UnitState): boolean => a.b.time < (a.info.get(t.uid)?.weighUntil ?? 0);
function weigh(a: ArenaState, t: UnitState): void {
  const i = a.info.get(t.uid), now = a.b.time; if (!i || t.hp <= 0 || stiff(a, t)) return;
  if (t.slowFactor <= 0 && t.slowUntil - now < TAIL + 0.02) t.slowUntil = now; // 띄우느라 묶어 둔 것이 막 풀리는 참이다
  i.weighUntil = now + WEIGHT.sec; bare(() => slow(a, t, WEIGHT.slow, WEIGHT.sec));
}
const unitsOf = (a: ArenaState, p: Trek): UnitState[] => p.uids.map((id) => a.b.units.find((t) => t.uid === id)).filter((t): t is UnitState => !!t && t.hp > 0);
/** 띄운다. 이미 더 오래 묶여 있어도 떠 있는 시간은 sec 를 넘지 않는다 */
function loft(a: ArenaState, p: Trek, t: UnitState, sec: number, plain = false): number {
  const now = a.b.time; if (plain) bare(() => stun(a, t, sec)); else stun(a, t, sec); if (!stunned(a, t)) return 0;
  const until = Math.min(t.slowUntil, now + sec * 1.5); t.lofted = { from: aloft(a, t) ? t.lofted!.from : now, until }; if (!p.uids.includes(t.uid)) p.uids.push(t.uid); return until;
}
/** 띄워 둔 것 */
export const liftOf = (a: ArenaState, h: HeroSt): Trek | null => { const id = h.trek.lift?.id; return id === undefined ? null : a.treks.find((p) => p.id === id && !p.gone) ?? null; };
/** 다시 쓰면 던지나 */
export const canThrow = (a: ArenaState, h: HeroSt): boolean => !!liftOf(a, h);
function settle(a: ArenaState, h: HeroSt): void { const L = h.trek.lift; if (!L) return; h.cds[0] = Math.max(0.5, L.cd - (a.b.time - L.at)); h.trek.lift = null; }
/** 던지지 않아 제자리에 떨어진다 */
function letFall(a: ArenaState, h: HeroSt, p: Trek, hit: boolean): void {
  const now = a.b.time, from: HitFrom = { hero: h.id, uid: h.uid };
  for (const t of unitsOf(a, p)) { if (!t.lofted) continue; t.lofted = undefined; if (!hit) continue; hurt(a, t, p.dmg * LIFT.drop, from); weigh(a, t); }
  if (hit) { p.hitAt = now; sound(a.b, 'boomSmall', p.pos); } p.until = Math.min(p.until, now); settle(a, h);
}
/** 뜬 적을 모두 고른 자리로 던진다 */
function throwAll(a: ArenaState, h: HeroSt, p: Trek, at: Vec2): void {
  const now = a.b.time, l = dist(at, p.pos), k = l > LIFT.far ? LIFT.far / l : 1, q = openSpot({ x: p.pos.x + (at.x - p.pos.x) * k, y: p.pos.y + (at.y - p.pos.y) * k }, p.pos);
  const up = unitsOf(a, p).filter((t) => t.lofted), n = up.length;
  up.forEach((t, i) => {
    const w = i * Math.PI * 2 / n + p.dir, c = n > 1 ? { x: q.x + Math.cos(w) * 30, y: q.y + Math.sin(w) * 30 } : q, to = clearPath(c) ? c : q;
    if (t.slowFactor <= 0 && t.slowUntil <= p.until + 1e-3) t.slowUntil = now + LIFT.fly + TAIL; // 내가 묶은 것이면 떨어질 때 풀린다
    t.leapFrom = { ...t.pos }; t.leapAt = now; t.pos = { ...to }; t.lofted = { from: t.lofted!.from, until: now + LIFT.fly };
  });
  const e = make(a, h, 'drop', q, LIFT.land, p.dmg * (1 + Math.min(LIFT.top, LIFT.more * n)), Math.atan2(q.y - p.pos.y, q.x - p.pos.x), LIFT.fly, 0.02); e.uids = up.map((t) => t.uid); e.to = { ...p.pos };
  p.gone = now; settle(a, h); sound(a.b, 'thrust', p.pos);
}

/* ───────────── 스킬 ───────────── */

const FORMS = new WeakMap<ArenaSkill, ArenaSkill>();
/** 지금 쓰면 나갈 꼴 (dread.ts 의 skillNow 가 부른다): 띄워 둔 동안의 들어 올리기는 던지기다 */
export function trekForm(a: ArenaState, h: HeroSt, s: ArenaSkill): ArenaSkill {
  if (s.id !== 'liftup' || !canThrow(a, h)) return s;
  let f = FORMS.get(s); if (!f) FORMS.set(s, f = { ...s, range: s.range + LIFT.far, size: LIFT.land, use: 'call' }); return f;
}

export function useTrek(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number): void {
  const put = (kind: TrekKind, pos: Vec2, r: number, late: number, sec: number): Trek => make(a, h, kind, pos, r, D, dir, late, sec);
  switch (sk.id) {
    case 'staffdown': put('staff', p, sk.size, STAFF.late, 0.02); return;
    case 'waypost': {
      for (const o of a.treks) if (o.kind === 'post' && o.hero === h.id && !o.gone && !o.n) o.gone = a.b.time;
      put('post', openSpot(p, u.pos), sk.size, 0, POST.sec * vigor()); boost(a, h, 'trail', POST.sec, { speed: POST.speed, taken: POST.taken }); return;
    }
    case 'leadlight': {
      put('light', u.pos, sk.size, 0, 0.6).hitAt = a.b.time;
      for (const o of a.heroes) { const v = o.side === h.side ? bodyOf(a, o) : null; if (v && d2(v.pos, u.pos) <= sk.size ** 2) boost(a, o, 'lead', LEAD.sec, { speed: LEAD.speed, aspd: LEAD.aspd }); }
      step(a, h, LEAD.steps); return;
    }
    case 'endlessmarch': { const e = put('road', u.pos, sk.range, MARCH.late, MARCH.sec); e.wide = sk.size / 2; e.to = { x: u.pos.x + Math.cos(dir) * sk.range, y: u.pos.y + Math.sin(dir) * sk.range }; return; }
    case 'liftup': {
      const on = liftOf(a, h); if (on) { throwAll(a, h, on, p); return; }
      put('lift', p, sk.size, LIFT.late, LIFT.sec * 2).cd = h.cds[0]; return;
    }
    case 'pressdown': put('press', p, sk.size, PRESS.late, 0.02); return;
    case 'gathering': put('pull', p, sk.size, PULL.late, PULL.sec); return;
    case 'threefalls': put('flip', p, sk.size, FLIP.late, FLIP.every * (FLIP.n - 1) + FLIP.up + 0.02); return;
  }
}
/** 쓰러지거나 자리를 새로 잡으면 놓은 것이 모두 사라지고 띄운 적은 그냥 내려온다. 걸음도 사라진다 */
export function clearTrek(a: ArenaState, h: HeroSt): void {
  const now = a.b.time; for (const p of a.treks) { if (p.hero !== h.id || p.gone || now >= p.until) continue; if (p.kind === 'lift' || p.kind === 'flip') for (const t of unitsOf(a, p)) t.lofted = undefined; p.gone = now; }
  if (h.trek.lift) settle(a, h);
  h.boosts = h.boosts.filter((x) => x.id !== 'steps' && x.id !== 'trail'); h.trek = newTrek();
}

/** 물리 한 번마다 */
export function tickTrek(a: ArenaState, dt: number): void {
  const b = a.b, now = b.time; if (!a.treks.length && !a.heroes.some((h) => h.def.key === 'viator')) return;
  for (const h of acts(a.heroes)) { if (h.def.key !== 'viator') continue; const u = bodyOf(a, h); if (u) walk(a, h, u); else h.trek.last = null; }
  for (const p of by(a.treks)) {
    if (p.gone) continue; const h = a.heroes[p.hero], from: HitFrom = { hero: h.id, uid: h.uid };
    switch (p.kind) {
      case 'staff': if (due(a, p.at) && !p.n++) {
        p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg * (1 + STAFF.more * h.trek.steps), from, (t) => stun(a, t, STAFF.stun)); jolt(a, h, 0.4, 0.15); sound(b, 'boomSmall', p.pos);
      } break;
      case 'post': { // 걸어가 닿으면 빛난다
        const u = bodyOf(a, h); if (p.n || now >= p.until || !u || dist(u.pos, p.pos) > POST.reach) break;
        p.n = 1; p.hitAt = now; p.until = now; step(a, h, STEPS.max); heal(a, u, u.stats.maxHp * POST.heal);
        blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => slow(a, t, POST.slow, POST.slowFor)); jolt(a, h, 0.3, 0.1); sound(b, 'boomSmall', p.pos); break;
      }
      case 'road': {
        const N = Math.round(MARCH.sec / MARCH.every);
        while (p.n < N && due(a, p.at + p.n * MARCH.every)) {
          for (const t of [...preyOf(a, p.side)]) { if (stiff(a, t) || guarded(a, t) || !onRoad(p, t.pos, t.radius)) continue; hurt(a, t, p.dmg, from); if (t.hp > 0) bare(() => slow(a, t, MARCH.slow, MARCH.every + 0.15)); }
          for (const o of a.heroes) { const v = o.side === p.side ? bodyOf(a, o) : null; if (!v || !onRoad(p, v.pos, v.radius)) continue; heal(a, v, v.stats.maxHp * MARCH.heal * MARCH.every); if (o === h && p.n % Math.round(MARCH.step / MARCH.every) === 0) step(a, h, 1); }
          p.n++; p.hitAt = now;
        } break;
      }
      case 'lift': {
        if (!due(a, p.at)) break;
        if (!p.n++) {
          let until = 0; for (const t of [...preyOf(a, p.side)]) if (within(t, p.pos, p.r) && light(a, t)) until = Math.max(until, loft(a, p, t, LIFT.sec));
          p.hitAt = now; sound(b, 'thrust', p.pos);
          if (p.uids.length) { p.until = until; h.trek.lift = { id: p.id, at: p.born, cd: p.cd }; h.cds[0] = LIFT.again; } else p.until = now;
        } else if (h.trek.lift?.id === p.id && now >= p.until - TAIL) letFall(a, h, p, true);
        break;
      }
      case 'drop': if (due(a, p.at) && !p.n++) {
        p.hitAt = now; for (const t of [...preyOf(a, p.side)]) { const mine = p.uids.includes(t.uid); if (!mine && !within(t, p.pos, p.r)) continue; if (mine) t.lofted = undefined; hurt(a, t, p.dmg, from); if (mine) weigh(a, t); }
        jolt(a, h, 0.5, 0.2); sound(b, 'boomSmall', p.pos);
      } break;
      case 'press': if (due(a, p.at) && !p.n++) {
        p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => slow(a, t, PRESS.slow, PRESS.slowFor), (t) => (aloft(a, t) ? 1 + PRESS.up : 1)); jolt(a, h, 0.35, 0.12); sound(b, 'boomSmall', p.pos);
      } break;
      case 'pull': {
        if (!due(a, p.at)) break; if (!p.n) { p.n = 1; p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from); sound(b, 'thrust', p.pos); }
        if (now >= p.until) break;
        for (const t of preyOf(a, p.side)) {
          if (!within(t, p.pos, p.r) || !light(a, t)) continue; const l = dist(t.pos, p.pos), k = Math.min(PULL.by / PULL.sec * dt, l - PULL.rest); if (k <= 0) continue;
          const q = { x: t.pos.x + (p.pos.x - t.pos.x) / l * k, y: t.pos.y + (p.pos.y - t.pos.y) / l * k }; if (clearPath(q)) t.pos = q;
        } break;
      }
      case 'flip': {
        for (;;) {
          const k = p.n >> 1, slam = (p.n & 1) === 1; if (k >= FLIP.n || !due(a, p.at + k * FLIP.every + (slam ? FLIP.up : 0))) break; p.n++;
          if (!slam) { p.uids = []; for (const t of [...preyOf(a, p.side)]) if (within(t, p.pos, p.r) && light(a, t)) loft(a, p, t, FLIP.up + TAIL, true); sound(b, 'thrust', p.pos); continue; }
          const up = unitsOf(a, p); for (const t of up) t.lofted = undefined;
          p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg * (k === FLIP.n - 1 ? 1 + FLIP.last : 1), from); for (const t of up) weigh(a, t);
          jolt(a, h, k === FLIP.n - 1 ? 0.8 : 0.45, k === FLIP.n - 1 ? 0.5 : 0.2); sound(b, k === FLIP.n - 1 ? 'boomBig' : 'boomSmall', p.pos);
        } break;
      }
    }
  }
  for (const t of b.units) if (t.lofted && now >= t.lofted.until) t.lofted = undefined;
  a.treks = a.treks.filter((p) => now < (p.gone || p.until) + FADE);
}
/** 이름표에 붙는 글 */
export function trekWord(a: ArenaState, u: UnitState): string {
  const h = heroOf(a, u), l: string[] = [];
  if (h?.trek.steps) l.push(`걸음 ${h.trek.steps}`);
  if (aloft(a, u)) l.push('떠오름'); else if (weighed(a, u)) l.push('남은 무게');
  return l.join(' · ');
}
