/**
 * 라훈의 규칙.
 * 「달리는 기세」: 걸을수록 빨리 쌓여 평타와 스킬이 세지고, 멈추면 금세 식는다. 묶이면 기다려 주지 않고 바로 식는다. 비아토르의 걸음(trek.ts)은 천천히 쌓여 오래 남는다.
 * 질주는 사람이 직접 몬다: 걸음이 빨라질 뿐 저절로 달리지 않고, 그동안 평타와 다른 스킬을 그대로 쓴다. 다시 누르거나 시간이 다 되면 그 자리에 벼락이 친다.
 * 궁극기의 열두 번 가로지르기는 고른 자리를 둘러싼 적을 차례로 꿴다. 몸(과 화면)은 처음부터 고른 자리에 있고, 오가는 것은 그림뿐이다.
 * 주사위는 쓰지 않는다. 날아가거나 땅에 남는 것은 a.surges 에, 기세는 영웅(h.surge)에 적는다. 그림은 rahunfx.ts.
 */
import { sound } from '../engine/fx';
import { STEP } from '../engine/simulation';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { cue } from './audio';
import { acts, art, by, enter } from './diary';
import { feared } from './dread';
import { vigor } from './grade';
import { segD2 } from './ground';
import type { ArenaSkill } from './heroes';
import { openSpot, rooted } from './links';
import { blast, bodyOf, boost, d2, dist, guarded, heroOf, hurt, inSky, kindOf, leap, preyOf, seen, slow, stun, stunned, type ArenaState, type HeroSt, type HitFrom } from './rules';
import { slipTow } from './tow';

/** 달리는 기세: 하나가 쌓이는 거리 · 끝 · 하나마다 느는 공격력 · 멈춘 뒤 버티는 시간 · 식는 사이 · 가득 찼을 때 번개가 튀는 거리와 그 몫(공격력) */
export const PACE = { per: 90, most: 8, atk: 0.03, keep: 1.5, drop: 0.5, r: 200, share: 0.5 };
/** 투창: 손을 떠나기까지 · 날아가는 빠르기 · 느려짐과 그 시간 */
export const JAVELIN = { late: 0.12, fly: 1300, slow: 0.3, slowFor: 2 };
/** 번개 걸음: 길에 남는 시간 · 번개가 치는 사이 · 한 번의 몫 · 느려짐 */
export const STRIDE = { sec: 3, every: 0.5, share: 0.25, slow: 0.25 };
/** 질주: 이어지는 시간 · 빨라지는 걸음 · 스치는 거리 · 같은 적을 다시 치기까지 · 쌓이는 번개의 끝 · 다시 누를 수 있기까지 · 벼락의 바탕과 번개 하나마다의 몫(스치는 피해의 몇 배) · 벼락이 묶는 시간 */
export const DASH = { sec: 3.5, speed: 0.55, near: 34, again: 0.8, most: 8, wait: 0.3, base: 1.6, bolt: 0.45, stun: 0.6 };
/** 벼락이 되어: 첫 가로지르기까지 · 사이 · 수 · 길의 너비의 절반 · 안에 머무는 반경 · 한 번에 묶는 시간과 한 적을 묶는 시간을 모두 더한 끝 · 이 수를 넘으면 절반 · 내려앉을 때의 반경과 몫 · 내려앉기까지 */
export const THUNDER = { late: 0.2, every: 0.16, n: 12, half: 35, r: 300, stun: 0.25, held: 1, full: 3, less: 0.5, land: 170, mul: 2.4, fall: 0.14 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 0.9;

export type SurgeKind = 'spear' | 'trail' | 'run' | 'clap' | 'bolts' | 'arc';
export interface Surge {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: SurgeKind; hero: number; side: Side;
  /** 떠난 자리 · 질주와 궁극기: 지금 자리와 내려앉을 자리 */ pos: Vec2; /** 닿는 끝 */ to: Vec2;
  r: number; dmg: number; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수. 질주는 모은 번개 */ n: number; /** 끝난 때 */ gone: number; /** 마지막으로 맞힌 때 (그림만) */ hitAt: number;
  /** 맞은 적 [번호, 값]. 질주는 마지막으로 스친 때, 궁극기는 맞은 횟수 */ hits: Array<[number, number]>;
  /** 궁극기가 지나온 자리. 첫 자리에서 둘째 자리로 첫 번째로 가로지른다 */ path: Vec2[];
}
export interface HeroSurge {
  /** 기세 */ n: number; walked: number; last: Vec2 | null; /** 마지막으로 걸은 때 */ walkAt: number; /** 다음에 식는 때 */ dropAt: number;
  /** 다음 평타에서 번개가 튀나 */ ready: boolean; /** 수가 는 때 (그림만) */ upAt: number;
  /** 질주: 번호 · 쓴 때 · 스킬의 온전한 대기 */ run: { id: number; at: number; cd: number } | null;
}
export const newSurge = (): HeroSurge => ({ n: 0, walked: 0, last: null, walkAt: 0, dropAt: 0, ready: false, upAt: -9, run: null });
export const SURGES: ReadonlySet<string> = new Set(['javelin', 'boltstep', 'galedash', 'thunderbody']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
/** 스킬의 단계를 타지 않게 표를 내려놓고 한다 */
const bare = (f: () => void): void => { const t = art(); enter(); f(); enter(t); };
const ahead = (p: Vec2, dir: number, l: number): Vec2 => ({ x: p.x + Math.cos(dir) * l, y: p.y + Math.sin(dir) * l });
const ang = (p: Vec2, q: Vec2): number => Math.atan2(q.y - p.y, q.x - p.x);
/** 번개가 오르지 않는 몸 */
const stiff = (a: ArenaState, t: UnitState): boolean => ['tower', 'core', 'plant', 'husk', 'decor'].includes(kindOf(a, t));
const make = (a: ArenaState, h: HeroSt, kind: SurgeKind, pos: Vec2, to: Vec2, r: number, dmg: number, late: number, sec: number): Surge => {
  const now = a.b.time, e: Surge = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, to: { ...to }, r, dmg, dir: dist(pos, to) > 1 ? ang(pos, to) : 0, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, hitAt: -9, hits: [], path: [] };
  a.surges.push(e); return e;
};

/* ───────────── 달리는 기세 ───────────── */

/** 기세만큼 공격력을 올린다. 다 식으면 흔적도 남기지 않는다 */
const fire = (a: ArenaState, h: HeroSt): void => { const n = h.surge.n; bare(() => boost(a, h, 'surge', n ? 9999 : 0, { atk: PACE.atk * n })); if (!n) h.boosts = h.boosts.filter((x) => x.id !== 'surge'); };
function count(a: ArenaState, h: HeroSt, n: number): void {
  const S = h.surge, was = S.n; S.n = Math.max(0, Math.min(PACE.most, n)); if (S.n === was) return; if (S.n > was) S.upAt = a.b.time;
  if (S.n >= PACE.most) S.ready = true; else S.ready = false; fire(a, h);
}
/** 제 발로 걸은 만큼 쌓고, 멈추면 식힌다. 밀리거나 끌려가거나 뛰어넘은 거리는 걸음이 아니다 */
function walk(a: ArenaState, h: HeroSt, u: UnitState): void {
  const S = h.surge, now = a.b.time, held = stunned(a, u) || rooted(a, u), d = S.last ? dist(S.last, u.pos) : 0, on = !held && !inSky(a, u) && now - h.movedAt < STEP * 1.5 && d > 0.05 && d < u.stats.moveSpeed * 2 * STEP; S.last = { ...u.pos };
  if (on) { S.walkAt = now; S.walked += d; while (S.walked >= PACE.per) { S.walked -= PACE.per; if (S.n >= PACE.most) S.ready = true; else count(a, h, S.n + 1); } return; }
  if (inSky(a, u)) { S.walkAt = now; return; }
  if (held) S.walked = 0; if (!S.n || a.winner || !held && now - S.walkAt < PACE.keep - 1e-6 || now < S.dropAt - 1e-6) return;
  count(a, h, S.n - 1); S.dropAt = now + PACE.drop;
}
/** 평타가 맞았다: 기세가 가득 차 있으면 곁의 다른 적 하나에게 번개가 튄다. 곁에 없으면 아껴 둔다 (rules.ts 의 평타가 부른다) */
export function surged(a: ArenaState, h: HeroSt, t: UnitState): void {
  if (!h.surge.ready) return; const u = bodyOf(a, h); if (!u) return;
  const e = [...preyOf(a, h.side)].filter((x) => x !== t && x.hp > 0 && !stiff(a, x) && !guarded(a, x) && !inSky(a, x) && d2(x.pos, t.pos) <= (PACE.r + x.radius) ** 2).sort((p, q) => (heroOf(a, q) ? 1 : 0) - (heroOf(a, p) ? 1 : 0) || d2(p.pos, t.pos) - d2(q.pos, t.pos) || p.uid - q.uid)[0]; if (!e) return;
  h.surge.ready = false; h.surge.walked = 0;
  bare(() => { make(a, h, 'arc', t.pos, e.pos, 0, 0, 0, 0.3); hurt(a, e, PACE.share * u.stats.attackDamage, { hero: h.id, uid: h.uid, extra: true }); }); cue(a, 'spark', t.pos, h.me);
}

/* ───────────── 살펴보기 ───────────── */

/** 달리는 중인 질주 */
export const runOf = (a: ArenaState, h: HeroSt): Surge | null => { const id = h.surge.run?.id; return id === undefined ? null : a.surges.find((p) => p.id === id && !p.gone) ?? null; };
/** 질주하는 동안에는 몸끼리 막히지 않고 스쳐 지나간다 (sim.ts 의 separate 가 묻는다) */
export const slipping = (a: ArenaState, u: UnitState): boolean => { if (!a.surges.length) return false; const h = heroOf(a, u); return !!h && !!h.surge.run && !!runOf(a, h); };
/** 벼락의 피해가 스치는 피해의 몇 배인가 */
export const clapOf = (bolts: number): number => DASH.base + DASH.bolt * Math.min(DASH.most, bolts);
/** 번개로 흩어져 있는 동안 */
export const scattered = (a: ArenaState, h: HeroSt): Surge | null => (a.surges.length ? a.surges.find((p) => p.kind === 'bolts' && p.hero === h.id && !p.gone) ?? null : null);
const FORMS = new WeakMap<ArenaSkill, ArenaSkill>();
/** 질주하는 동안 세 번째 스킬은 벼락이 된다 (dread.ts 의 skillNow 가 부른다) */
export function surgeForm(a: ArenaState, h: HeroSt, s: ArenaSkill): ArenaSkill {
  if (s.id !== 'galedash' || !runOf(a, h)) return s; let f = FORMS.get(s); if (!f) FORMS.set(s, f = { ...s, use: 'call' }); return f;
}

/* ───────────── 스킬 ───────────── */

export function useSurge(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number): void {
  const now = a.b.time;
  switch (sk.id) {
    case 'javelin': { const e = make(a, h, 'spear', u.pos, ahead(u.pos, dir, sk.range), sk.size / 2, D, JAVELIN.late, sk.range / JAVELIN.fly); e.dir = dir; h.holdUntil = Math.max(h.holdUntil, now + JAVELIN.late + 0.08); return; }
    case 'boltstep': {
      const from = { ...u.pos }, to = leap(a, u, p), e = make(a, h, 'trail', from, to, sk.size / 2, D, 0, STRIDE.sec * vigor()); e.hitAt = now; h.surge.walkAt = now; // 발은 멈추지 않았다
      for (const t of [...preyOf(a, h.side)]) if (segD2(t.pos, from, to) <= (e.r + t.radius) ** 2) hurt(a, t, D, { hero: h.id, uid: u.uid });
      return;
    }
    case 'galedash': {
      const on = runOf(a, h); if (on) { clap(a, h, u, on); return; }
      const sec = DASH.sec * vigor(), e = make(a, h, 'run', u.pos, u.pos, sk.size, D, 0, sec); h.surge.run = { id: e.id, at: now, cd: h.cds[2] }; h.cds[2] = DASH.wait; bare(() => boost(a, h, 'galedash', sec, { speed: DASH.speed })); return;
    }
    case 'thunderbody': {
      const on = runOf(a, h); const own = u.cast; if (on) { clap(a, h, u, on); u.cast = own; } // 달리던 번개는 떠나는 자리에 내려놓는다
      const q = openSpot(p, u.pos), e = make(a, h, 'bolts', q, q, sk.size, D, THUNDER.late, THUNDER.every * (THUNDER.n - 1) + THUNDER.fall); e.path = [{ ...u.pos }]; slipTow(a, u.uid);
      u.pos = { ...q }; u.leapFrom = { ...e.path[0] }; u.leapAt = now; u.invulnUntil = e.until; h.holdUntil = Math.max(h.holdUntil, e.until + 0.15); return;
    }
  }
}
/** 벼락: 모은 번개를 그 자리에 쏟는다 */
function clap(a: ArenaState, h: HeroSt, u: UnitState, p: Surge): void {
  const now = a.b.time; p.gone = now; settle(a, h); h.boosts = h.boosts.filter((x) => x.id !== 'galedash'); fire(a, h); // 걸음을 되돌린다
  u.cast = { id: 'rh_clap', at: now }; // 벼락을 내리꽂는 동작
  const was = art(); enter(p.art); const e = make(a, h, 'clap', u.pos, u.pos, p.r, 0, 0, 0.5); e.n = p.n; e.hitAt = now;
  blast(a, h.side, u.pos, p.r, p.dmg * clapOf(p.n), { hero: h.id, uid: u.uid }, (t) => stun(a, t, DASH.stun)); enter(was); jolt(a, h, 0.35 + 0.05 * p.n, 0.15 + 0.02 * p.n); cue(a, 'surgeclap', u.pos, h.me); sound(a.b, p.n > 3 ? 'boomBig' : 'boomSmall', u.pos);
}
/** 질주가 끝나면 남은 대기를 되돌린다 */
function settle(a: ArenaState, h: HeroSt): void { const R = h.surge.run; if (!R) return; h.cds[2] = Math.max(0.5, R.cd - (a.b.time - R.at)); h.surge.run = null; }
/** 쓰러지면 질주는 벼락 없이 꺼지고 기세도 사라진다. 던진 창과 땅의 번개는 남는다 */
export function clearSurge(a: ArenaState, h: HeroSt): void {
  const now = a.b.time; for (const p of a.surges) if (p.hero === h.id && !p.gone && (p.kind === 'run' || p.kind === 'bolts')) p.gone = now; settle(a, h); h.boosts = h.boosts.filter((x) => x.id !== 'surge' && x.id !== 'galedash'); h.surge = newSurge();
}

/* ───────────── 물리 ───────────── */

/** 창이 지금까지 날아간 길이 */
export const spearAt = (a: ArenaState, p: Surge): number => Math.max(0, Math.min(dist(p.pos, p.to), (a.b.time - p.at) * JAVELIN.fly));
/** 다음에 가로지를 끝: 가장 덜 맞은 적을 꿰뚫고 자리의 건너편 가장자리까지. 적이 없으면 별 모양으로 오간다 */
function nextEnd(a: ArenaState, p: Surge, cur: Vec2): Vec2 {
  const hit = (t: UnitState) => p.hits.find((x) => x[0] === t.uid)?.[1] ?? 0;
  const t = [...preyOf(a, p.side)].filter((x) => x.hp > 0 && !stiff(a, x) && !guarded(a, x) && !inSky(a, x) && seen(a, p.side, x) && d2(x.pos, p.pos) <= (p.r + x.radius) ** 2).sort((x, y) => hit(x) - (heroOf(a, x) ? 2.5 : 0) - hit(y) + (heroOf(a, y) ? 2.5 : 0) || x.uid - y.uid)[0];
  const edge = (w: number): Vec2 => ahead(p.pos, w, p.r * 0.92); if (!t) return edge(p.n * 2.4 + ang(p.path[0], p.pos));
  let w = ang(cur, t.pos); if (dist(cur, t.pos) < 30) w = p.n * 2.4; // 바로 그 위에 있으면 아무 쪽으로나 빠져나간다
  const c = Math.cos(w), s = Math.sin(w), x = cur.x - p.pos.x, y = cur.y - p.pos.y, b = x * c + y * s, k = b * b - (x * x + y * y - (p.r * 0.92) ** 2); return k <= 0 ? ahead(t.pos, w, 60) : ahead(cur, w, Math.max(dist(cur, t.pos) + 50, -b + Math.sqrt(k)));
}
/** 물리 한 번마다 */
export function tickSurge(a: ArenaState): void {
  const b = a.b, now = b.time;
  for (const h of acts(a.heroes)) { if (h.def.key !== 'rahun') continue; const u = bodyOf(a, h); if (u) walk(a, h, u); else h.surge.last = null; }
  if (!a.surges.length) return;
  for (const p of by([...a.surges])) {
    if (p.gone) continue; const h = a.heroes[p.hero], u = bodyOf(a, h), from: HitFrom = { hero: h.id, uid: h.uid };
    switch (p.kind) {
      case 'spear': {
        if (!due(a, p.at)) { if (!u || stunned(a, u) || feared(a, u)) p.gone = now; break; }
        const tip = ahead(p.pos, p.dir, Math.max(1, spearAt(a, p)));
        for (const t of [...preyOf(a, p.side)]) {
          if (t.hp <= 0 || guarded(a, t) || p.hits.some((x) => x[0] === t.uid) || segD2(t.pos, p.pos, tip) > (p.r + t.radius) ** 2) continue;
          p.hits.push([t.uid, now]); p.hitAt = now; const hero = !!heroOf(a, t); hurt(a, t, p.dmg, from); if (t.hp > 0) slow(a, t, JAVELIN.slow, JAVELIN.slowFor);
          if (hero && u) { h.surge.walkAt = now; h.surge.ready = true; count(a, h, PACE.most); }
        }
        if (due(a, p.until)) p.gone = now; break;
      }
      case 'trail': while (p.n < 60 && due(a, p.at + (p.n + 1) * STRIDE.every) && p.at + (p.n + 1) * STRIDE.every <= p.until + 1e-6) {
        p.n++; for (const t of [...preyOf(a, p.side)]) { if (t.hp <= 0 || guarded(a, t) || segD2(t.pos, p.pos, p.to) > (p.r + t.radius) ** 2) continue; p.hitAt = now; hurt(a, t, p.dmg * STRIDE.share, from); if (t.hp > 0) bare(() => slow(a, t, STRIDE.slow, STRIDE.every + 0.15)); }
      } if (due(a, p.until)) p.gone = now; break;
      case 'run': {
        if (!u) { p.gone = now; break; } const was = p.pos; p.pos = { ...u.pos };
        for (const t of [...preyOf(a, p.side)]) {
          if (t.hp <= 0 || stiff(a, t) || guarded(a, t) || inSky(a, t) || segD2(t.pos, was, u.pos) > (DASH.near + t.radius) ** 2) continue; const e = p.hits.find((x) => x[0] === t.uid); if (e && now < e[1] + DASH.again - 1e-6) continue;
          if (e) e[1] = now; else p.hits.push([t.uid, now]); p.n = Math.min(DASH.most, p.n + 1); p.hitAt = now; p.to = { ...t.pos }; hurt(a, t, p.dmg, from); cue(a, 'spark', t.pos, h.me);
        }
        if (due(a, p.until)) clap(a, h, u, p); break;
      }
      case 'bolts': {
        while (p.n < THUNDER.n && due(a, p.at + p.n * THUNDER.every)) {
          const cur = p.path[p.path.length - 1], to = nextEnd(a, p, cur); p.n++; p.path.push(to);
          for (const t of [...preyOf(a, p.side)]) {
            if (t.hp <= 0 || stiff(a, t) || guarded(a, t) || segD2(t.pos, cur, to) > (THUNDER.half + t.radius) ** 2) continue; let e = p.hits.find((x) => x[0] === t.uid); if (!e) p.hits.push(e = [t.uid, 0]);
            e[1]++; p.hitAt = now; hurt(a, t, p.dmg * (e[1] > THUNDER.full ? THUNDER.less : 1), from); if (t.hp > 0 && e[1] * THUNDER.stun <= THUNDER.held + 1e-6) bare(() => stun(a, t, THUNDER.stun));
          }
          cue(a, 'surgezap', to, h.me); jolt(a, h, 0.22, 0.08);
        }
        if (!due(a, p.until)) break; p.gone = p.hitAt = now; if (u) { u.invulnUntil = undefined; u.recoil = 1; } h.surge.walkAt = now;
        blast(a, p.side, p.pos, THUNDER.land, p.dmg * THUNDER.mul, from); jolt(a, h, 0.9, 0.5); cue(a, 'surgeclap', p.pos, h.me); sound(b, 'boomBig', p.pos); break;
      }
      default: if (due(a, p.until)) p.gone = now;
    }
  }
  a.surges = a.surges.filter((p) => !p.gone || now < p.gone + FADE);
}
/** 이름표에 붙는 글 */
export function surgeWord(a: ArenaState, u: UnitState): string { const h = heroOf(a, u); return !h || h.def.key !== 'rahun' ? '' : runOf(a, h) ? `질주 ${runOf(a, h)!.n}` : h.surge.n >= PACE.most ? '기세 가득' : ''; }
