/**
 * 타마르의 규칙.
 * 우리 영웅이 걸으면 정전기가 쌓이고, 가득 찬 영웅의 다음 평타에서 번개가 곁의 적으로 옮겨붙는다. 옮겨붙을 때마다 바람 부르기가 빨리 찬다.
 * 바람길에는 방향이 있다: 등지고 걷는 우리 편만 빨라지고, 바람길 위에 꽂힌 작살에서 인 회오리는 바람을 타고 간다.
 * 땅에 남거나 곧 일어날 것은 a.gusts 에, 정전기는 영웅(h.gust)에 적는다. 주사위는 쓰지 않는다. 그림은 gustfx.ts.
 */
import { upsOf, powLv } from './heroes';
import { shielded } from './trait';
import { art, by, enter } from './diary';
import { ease, flat, vigor } from './grade';
import { sound } from '../engine/fx';
import { STEP } from '../engine/simulation';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { cue } from './audio';
import type { ArenaSkill } from './heroes';
import { cocoonOf } from './links';
import { push } from './moves';
import { blast, bodyOf, boost, d2, dist, gearMul, guarded, heroOf, hurt, inSky, kindOf, preyOf, slow, stun, type ArenaState, type HeroSt, type HitFrom } from './rules';

/** 정전기: 가득 차기까지 걷는 거리 · 바람길 안에서 쌓이는 배수 · 번개가 닿는 거리 · 옮겨붙는 수 · 타마르 공격력에서 내는 몫 */
export const STATIC = { need: 700, wind: 2, r: 190, n: 2, share: 0.25 };
/** 바람 냄새: 한 번 옮겨붙을 때 줄어드는 대기 · 1초에 줄어드는 끝 */
export const SCENT = { cut: 0.4, cap: 1.2 };
/** 바람 부르기: 열리기까지 · 이어지는 시간 · 등진 우리 편의 걸음 · 등졌다고 치는 각(코사인) · 적의 느려짐 · 뒤로 물러난 거리 · 살피는 사이 */
export const WIND = { late: 0.3, sec: 6, speed: 0.25, back: 0.35, slow: 0.2, behind: 70, every: 0.2 };
/** 작살 세례: 첫 작살까지 · 사이 · 수 · 한 번에 끌려가는 거리 · 가운데에 남기는 틈 · 마지막이 묶는 시간 */
export const RAIN = { late: 0.45, every: 0.2, n: 5, pull: 28, rest: 22, stun: 0.4 };
/** 회오리: 이어지는 시간 · 나아가는 빠르기 · 둘레 · 사이 · 작살 하나의 몇 배 · 느려짐 */
export const TWIST = { sec: 2.5, speed: 80, r: 80, every: 0.5, mul: 0.6, slow: 0.3 };
/** 돛 펴기: 보호막의 바탕과 레벨마다 느는 양 · 이어지는 시간 · 공격 속도 */
export const SAIL = { flat: 34, up: 6, sec: 5, aspd: 0.18 };
/** 폭풍 전선: 벽이 떠나기까지 · 나아가는 빠르기 · 벽 두께의 절반 · 밀어내는 거리 · 묶는 시간 · 벼락의 사이와 몫, 벽에서 닿는 거리 · 우리 편이 얻는 걸음과 공격 속도와 시간 */
export const FRONT = { late: 0.8, speed: 200, thick: 40, push: 70, stun: 0.5, every: 0.5, bolt: 0.3, near: 130, haste: 0.2, aspd: 0.1, sec: 5 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.2;

export type GustKind = 'wind' | 'rain' | 'twister' | 'sail' | 'front' | 'arc' | 'bolt';
export interface Gust {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: GustKind; hero: number; side: Side; /** 바람길과 벽의 시작, 자리의 가운데 */ pos: Vec2; /** 바람길과 벽의 끝, 번개가 닿은 곳 */ to: Vec2; /** 반지름이나 줄기의 반폭 */ r: number; dmg: number; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수 */ n: number; /** 갑자기 치워진 때 */ gone: number; /** 마지막으로 벼락이 친 때 (그림만) */ hitAt: number;
  /** 벽이 이미 지난 몸 */ met: number[];
}
export interface HeroGust {
  /** 정전기 0~1 */ charge: number; /** 지난 걸음의 자리 */ was: Vec2 | null; /** 지금 걷는 쪽 (서 있으면 null) */ way: number | null; /** 가득 찬 때 (그림만) */ fullAt: number;
  /** 이 1초 동안 줄인 대기와 그 시작 */ cut: number; cutAt: number;
}
export const newGust = (): HeroGust => ({ charge: 0, was: null, way: null, fullAt: -9, cut: 0, cutAt: -9 });
export const GUSTS: ReadonlySet<string> = new Set(['callwind', 'harpoonrain', 'opensail', 'stormfront']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
export const blowing = (a: ArenaState, p: Gust): boolean => !p.gone && a.b.time < p.until;
const stiff = (a: ArenaState, t: UnitState): boolean => ['tower', 'core', 'plant', 'husk', 'decor'].includes(kindOf(a, t));
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
/** 스킬의 단계를 타지 않게 표를 내려놓고 한다 */
const bare = (f: () => void): void => { const t = art(); enter(); f(); enter(t); };
const ahead = (p: Vec2, dir: number, l: number): Vec2 => ({ x: p.x + Math.cos(dir) * l, y: p.y + Math.sin(dir) * l });
/** 줄기 위의 자리: 앞으로 al, 옆으로 off */
const along = (p: Gust, q: Vec2): { al: number; off: number } => { const x = q.x - p.pos.x, y = q.y - p.pos.y, c = Math.cos(p.dir), s = Math.sin(p.dir); return { al: x * c + y * s, off: y * c - x * s }; };
const make = (a: ArenaState, h: HeroSt, kind: GustKind, pos: Vec2, to: Vec2, r: number, dmg: number, dir: number, late: number, sec: number): Gust => {
  const now = a.b.time, e: Gust = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, to: { ...to }, r, dmg, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, hitAt: -9, met: [] };
  a.gusts.push(e); return e;
};

/* ───────────── 바람길 ───────────── */

/** 그 자리를 지나는, 그 편의 바람길 */
export function windAt(a: ArenaState, side: Side, q: Vec2, pad = 0): Gust | null {
  for (const p of a.gusts) { if (p.kind !== 'wind' || p.side !== side || p.gone || a.b.time < p.at || a.b.time >= p.until) continue; const { al, off } = along(p, q); if (al >= -pad && al <= dist(p.pos, p.to) + pad && Math.abs(off) <= p.r + pad) return p; }
  return null;
}
/** 바람을 등지고 걷고 있나 */
const withWind = (p: Gust, h: HeroSt): boolean => h.gust.way !== null && Math.cos(h.gust.way - p.dir) >= WIND.back;

/* ───────────── 정전기 ───────────── */

/** 그 편의 타마르 */
export const captain = (a: ArenaState, side: Side): HeroSt | null => a.heroes.find((h) => h.def.key === 'tamar' && h.side === side) ?? null;
export const charged = (h: HeroSt): boolean => h.gust.charge >= 1;
function fillUp(a: ArenaState, h: HeroSt, by_: number): void { const g = h.gust, was = g.charge; g.charge = Math.min(1, was + by_); if (was < 1 && g.charge >= 1) { g.charge = 1; g.fullAt = a.b.time; } }
/** 걸은 만큼 쌓는다. 밀리거나 끌려가거나 뛰어넘은 거리는 걸음이 아니다 */
function walkOn(a: ArenaState): void {
  for (const side of ['player', 'enemy'] as const) {
    const c = captain(a, side); if (!c) continue; const up = bodyOf(a, c) !== null;
    for (const h of a.heroes) {
      if (h.side !== side) continue; const g = h.gust, u = bodyOf(a, h); if (!u) { g.was = g.way = null; continue; }
      const d = g.was ? dist(g.was, u.pos) : 0, on = a.b.time - h.movedAt < STEP * 1.5 && d > 0.05 && d < u.stats.moveSpeed * 2 * STEP; g.way = on ? Math.atan2(u.pos.y - g.was!.y, u.pos.x - g.was!.x) : null; g.was = { ...u.pos };
      if (on && up && g.charge < 1) fillUp(a, h, d / STATIC.need * (windAt(a, side, u.pos) ? STATIC.wind : 1));
    }
  }
}
/** 평타가 맞았다: 정전기가 가득 찬 영웅이면 곁의 적으로 번개가 옮겨붙는다. 곁에 적이 없으면 정전기는 그대로 남는다 (rules.ts 의 평타가 부른다) */
export function sparked(a: ArenaState, h: HeroSt, t: UnitState): void {
  if (h.gust.charge < 1) return; const c = captain(a, h.side); if (!c) return;
  const l = [...preyOf(a, h.side)].filter((e) => e !== t && e.hp > 0 && !stiff(a, e) && !guarded(a, e) && !inSky(a, e) && d2(e.pos, t.pos) <= (STATIC.r + e.radius) ** 2).sort((p, q) => (heroOf(a, q) ? 1 : 0) - (heroOf(a, p) ? 1 : 0) || d2(p.pos, t.pos) - d2(q.pos, t.pos) || p.uid - q.uid).slice(0, STATIC.n);
  if (!l.length) return; h.gust.charge = 0; const dmg = powerOf(a, c), from: HitFrom = { hero: c.id, uid: c.uid, extra: true };
  bare(() => { for (const e of l) { make(a, c, 'arc', t.pos, e.pos, 0, 0, Math.atan2(e.pos.y - t.pos.y, e.pos.x - t.pos.x), 0, 0.3); hurt(a, e, dmg, from); scent(a, c); } }); cue(a, 'spark', t.pos, h.me);
}
/** 옮겨붙는 번개 하나의 피해 */
export const powerOf = (a: ArenaState, c: HeroSt): number => { const u = bodyOf(a, c); return STATIC.share * (u ? u.stats.attackDamage : c.def.atk + c.def.atkUp * upsOf(c.level) + c.gear.atk); };
/** 바람 냄새: 바람 부르기의 대기를 줄인다 */
function scent(a: ArenaState, c: HeroSt): void {
  const g = c.gust, now = a.b.time; if (now - g.cutAt >= 1) { g.cutAt = now; g.cut = 0; }
  const k = Math.min(SCENT.cut, SCENT.cap - g.cut); if (k <= 0) return; g.cut += k; c.cds[0] = Math.max(0, c.cds[0] - k);
}

/* ───────────── 스킬 ───────────── */

/** 작살이 꽂히는 자리: 넷은 둘레에 마주 보는 차례로, 마지막은 가운데 */
export const harpoonAt = (p: Gust, k: number): Vec2 => (k >= RAIN.n - 1 ? { ...p.pos } : ahead(p.pos, p.dir + Math.PI / 4 + [0, 2, 1, 3][k] * Math.PI / 2, p.r * 0.62));
/** 벽이 지금 있는 앞뒤 자리 (벽이 떠나기 전이면 0) */
export const frontAt = (a: ArenaState, p: Gust): number => Math.min(dist(p.pos, p.to), Math.max(0, a.b.time - p.at) * FRONT.speed);
/** 돛이 두르는 보호막의 양 (단계는 뺀 값) */
export const sailOf = (h: HeroSt): number => (SAIL.flat + SAIL.up * powLv(h)) * ease(h) * gearMul(h);

export function useGust(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number): void {
  const now = a.b.time;
  switch (sk.id) {
    case 'callwind': for (const o of a.gusts) if (o.kind === 'wind' && o.hero === h.id && blowing(a, o)) o.gone = now; make(a, h, 'wind', ahead(u.pos, dir, -WIND.behind), ahead(u.pos, dir, sk.range), sk.size / 2, D, dir, WIND.late, WIND.sec * vigor()); return;
    case 'harpoonrain': make(a, h, 'rain', p, p, sk.size, D, dir, RAIN.late, RAIN.every * (RAIN.n - 1) + 0.05); return;
    case 'opensail': {
      make(a, h, 'sail', u.pos, u.pos, sk.size, 0, dir, 0, 0.6); const shield = flat(h, SAIL.flat + SAIL.up * powLv(h)) * gearMul(h);
      for (const o of a.heroes) {
        const v = o.side === h.side ? bodyOf(a, o) : null, i = v && a.info.get(v.uid); if (!v || !i || d2(v.pos, u.pos) > sk.size ** 2) continue;
        boost(a, o, 'sail', SAIL.sec, { aspd: SAIL.aspd }); fillUp(a, o, 1); const c = cocoonOf(a, v), got = shield * shielded(a, v); if (!c || c.hp < got) i.cocoon = { hp: got, max: got, at: now, until: now + SAIL.sec * vigor(), sail: true };
      } return;
    }
    case 'stormfront': { h.holdUntil = Math.max(h.holdUntil, now + 0.5); make(a, h, 'front', ahead(u.pos, dir, -60), ahead(u.pos, dir, sk.range - 60), sk.size / 2, D, dir, FRONT.late, sk.range / FRONT.speed); return; }
  }
}
/** 쓰러지면 부른 바람과 정전기가 모두 사라진다 */
export function clearGust(a: ArenaState, h: HeroSt): void { const now = a.b.time; for (const p of a.gusts) if (p.hero === h.id && p.kind !== 'arc' && p.kind !== 'bolt' && blowing(a, p)) p.gone = now; h.gust = newGust(); }

/** 물리 한 번마다 */
export function tickGust(a: ArenaState): void {
  const b = a.b, now = b.time; walkOn(a); if (!a.gusts.length) return;
  for (const p of by([...a.gusts])) {
    if (p.gone || now >= p.until + STEP) continue; const h = a.heroes[p.hero], from: HitFrom = { hero: h.id, uid: h.uid };
    switch (p.kind) {
      case 'wind': {
        if (!due(a, p.at)) break; const L = dist(p.pos, p.to), on = (t: UnitState): boolean => { const { al, off } = along(p, t.pos); return al >= -t.radius && al <= L + t.radius && Math.abs(off) <= p.r + t.radius; };
        while (due(a, p.at + p.n * WIND.every) && p.at + p.n * WIND.every < p.until - 0.02) {
          const first = p.n++ === 0; for (const t of [...preyOf(a, p.side)]) { if (!on(t)) continue; if (first) hurt(a, t, p.dmg, from); if (t.hp > 0) bare(() => slow(a, t, WIND.slow, WIND.every + 0.1)); }
          bare(() => { for (const o of a.heroes) { const v = o.side === p.side ? bodyOf(a, o) : null; if (v && withWind(p, o) && on(v)) boost(a, o, 'tailwind', WIND.every + 0.1, { speed: WIND.speed }); } });
        } break;
      }
      case 'rain': while (p.n < RAIN.n && due(a, p.at + p.n * RAIN.every)) {
        const last = ++p.n === RAIN.n, c = harpoonAt(p, p.n - 1); p.hitAt = now;
        blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { if (last) stun(a, t, RAIN.stun); const l = dist(t.pos, p.pos), k = Math.min(RAIN.pull, l - RAIN.rest); if (k > 5 && kindOf(a, t) !== 'beast') push(a, t, { x: 2 * t.pos.x - p.pos.x, y: 2 * t.pos.y - p.pos.y }, k); });
        sound(b, last ? 'boomSmall' : 'hit', c); jolt(a, h, last ? 0.35 : 0.15, 0.08);
        if (last) { const w = windAt(a, p.side, p.pos); if (w) make(a, h, 'twister', p.pos, p.pos, TWIST.r, p.dmg * TWIST.mul, w.dir, 0, TWIST.sec * vigor()); }
      } break;
      case 'twister': {
        p.pos = ahead(p.pos, p.dir, TWIST.speed * STEP); p.to = { ...p.pos };
        while (due(a, p.at + p.n * TWIST.every) && p.at + p.n * TWIST.every < p.until - 0.02) { p.n++; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => bare(() => slow(a, t, TWIST.slow, TWIST.every + 0.1))); } break;
      }
      case 'front': {
        if (!due(a, p.at)) break; const x = frontAt(a, p), x0 = Math.max(0, x - FRONT.speed * STEP);
        const under = (t: UnitState): boolean => { const { al, off } = along(p, t.pos); return al >= x0 - FRONT.thick - t.radius && al <= x + FRONT.thick + t.radius && Math.abs(off) <= p.r + t.radius; };
        for (const t of [...preyOf(a, p.side)]) { if (p.met.includes(t.uid) || inSky(a, t) || !under(t)) continue; p.met.push(t.uid); hurt(a, t, p.dmg, from); if (t.hp > 0) { stun(a, t, FRONT.stun); if (kindOf(a, t) !== 'beast') push(a, t, ahead(t.pos, p.dir, -10), FRONT.push); } }
        for (const o of a.heroes) { const v = o.side === p.side ? bodyOf(a, o) : null; if (!v || p.met.includes(v.uid) || !under(v)) continue; p.met.push(v.uid); fillUp(a, o, 1); boost(a, o, 'stormwake', FRONT.sec, { speed: FRONT.haste, aspd: FRONT.aspd }); }
        // 벼락: 벽 둘레에서 체력이 가장 많이 남은 적, 영웅부터
        while (due(a, p.at + (p.n + 1) * FRONT.every) && p.at + (p.n + 1) * FRONT.every < p.until + 0.01) {
          p.n++; const t = [...preyOf(a, p.side)].filter((e) => { if (e.hp <= 0 || stiff(a, e) || guarded(a, e) || inSky(a, e)) return false; const { al, off } = along(p, e.pos); return Math.abs(al - x) <= FRONT.near && Math.abs(off) <= p.r; }).sort((m, n) => (heroOf(a, n) ? 1 : 0) - (heroOf(a, m) ? 1 : 0) || n.hp - m.hp || m.uid - n.uid)[0]; if (!t) continue;
          p.hitAt = now; make(a, h, 'bolt', t.pos, t.pos, 40, 0, p.dir, 0, 0.35); hurt(a, t, p.dmg * FRONT.bolt, from); cue(a, 'spark', t.pos, h.me); jolt(a, h, 0.3, 0.15);
        } break;
      }
    }
  }
  a.gusts = a.gusts.filter((p) => now < (p.gone || p.until) + FADE);
}
/** 이름표에 붙는 글 */
export function gustWord(a: ArenaState, u: UnitState): string {
  const h = heroOf(a, u); if (!h || !captain(a, h.side)) return ''; const l: string[] = []; if (charged(h)) l.push('정전기 가득'); else if (h.me && h.gust.charge >= 0.1) l.push(`정전기 ${Math.floor(h.gust.charge * 10) * 10}%`); // 남의 것은 가득 찼을 때만 적는다
  if (h.boosts.some((x) => x.id === 'tailwind' && a.b.time < x.until)) l.push('순풍'); return l.join(' · ');
}
