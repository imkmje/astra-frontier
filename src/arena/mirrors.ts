/**
 * 거울탑 (솔리스 스퀘어에만 있다): 윗골목과 아랫골목에 하나씩 선 옛 거울탑을 켜면, 큰길의 우리 쪽으로 빛의 길이 놓인다.
 *  - 탑은 때가 되면 깨어난다. 깨어난 동안 한 편의 영웅만 둘레에 서 있으면 빛이 차고, 두 편이 함께 있으면 멈춘다
 *  - 켜진 동안 빛의 길 위에서 우리 편은 체력이 조금씩 차고 적은 조금 느려진다. 탑과 길의 둘레는 안개 속에서도 보인다
 *  - 한 편이 둘을 함께 켜고 있으면, 그동안 맨 앞에 선 적의 포탑에도 빛이 비쳐 그 포탑이 조금 더 아프게 맞는다
 *  - 정해진 시간이 지나면 꺼진다. 탑마다 따로 돈다
 * 다른 전장에서는 a.mirrors 가 없어 아무것도 하지 않는다. 무작위 수를 뽑지 않는다.
 */
import { sound } from '../engine/fx';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { cue } from './audio';
import { MAP, dirOf, towerName, type MirrorsDef } from './map';
import { away } from './phase';
import { bodyOf, dist, fill, guarded, inSky, kindOf, living, other, say, slow, towersOf, type ArenaState, type HeroSt } from './rules';

/**
 * wake 처음 깨어나는 때 · again 꺼진 뒤 다시 깨어나기까지 · hold 켜는 데 걸리는 시간 · lasts 켜져 있는 시간 · warn 꺼지기 전 깜빡이는 시간 · soon 컴퓨터가 미리 움직이는 때 · drill 연습 판에서 깨어나기까지 (초)
 * heal 길 위의 우리 편이 1초에 되찾는 최대 체력의 몫 · slow 적이 느려지는 몫 · tower 둘 다 켰을 때 적 포탑이 더 받는 피해의 몫 · every 길을 살피는 간격(초) · see 탑 둘레가 보이는 거리 · side 길 양옆으로 더 보이는 폭
 */
export const MIRRORS = { wake: 110, again: 75, hold: 6, lasts: 45, warn: 6, soon: 10, drill: 8, heal: 0.012, slow: 0.12, tower: 0.15, every: 0.25, see: 230, side: 60 };
export const MIRROR_NAME = ['윗골목 거울탑', '아랫골목 거울탑'] as const;
/** 위(0)와 아래(1) */
export type MirrorNo = 0 | 1;
export const BOTH: readonly MirrorNo[] = [0, 1];

export interface MirrorSt {
  /** 잠듦 · 깨어남 · 켜짐 */ phase: 'sleep' | 'awake' | 'lit';
  /** 이 모습이 끝나는 때 (깨어난 동안은 깨어난 때) */ at: number;
  /** 켜는 편과 찬 정도 0~1. 켜진 동안은 켠 편 */ side: Side | null; k: number;
  /** 두 편이 함께 서 있다 */ clash: boolean;
}
export interface MirrorsSt {
  m: [MirrorSt, MirrorSt];
  /** 이 판에서 거울탑을 켠 수 (우리 편, 적) */ laid: [number, number];
  /** 다음에 길 위를 살필 때 */ next: number;
  /** 둘 다 켠 편과, 빛이 비친 적 포탑 */ shone: { side: Side; uid: number } | null;
}
export const newMirrors = (drill: boolean): MirrorsSt => { const one = (): MirrorSt => ({ phase: 'sleep', at: drill ? MIRRORS.drill : MIRRORS.wake, side: null, k: 0, clash: false }); return { m: [one(), one()], laid: [0, 0], next: 0, shone: null }; };

/** 켜져 있으면 켠 편 */
export const litBy = (s: MirrorSt): Side | null => (s.phase === 'lit' ? s.side : null);
/** 점에서 빛의 길까지의 거리 */
export function wayGap(way: readonly Vec2[], p: Vec2): number {
  let best = Infinity;
  for (let i = 1; i < way.length; i++) { const a = way[i - 1], b = way[i], x = b.x - a.x, y = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y))); best = Math.min(best, Math.hypot(p.x - a.x - x * t, p.y - a.y - y * t)); }
  return best;
}
/** 그 편이 켠 빛의 길 위인가 */
export const onLight = (a: ArenaState, side: Side, p: Vec2): boolean => { const D = MAP.mirrors, M = a.mirrors; if (!D || !M) return false; for (const n of BOTH) if (litBy(M.m[n]) === side && wayGap(D.ways[side][n], p) < D.half) return true; return false; };
/** 그 탑의 빛이 닿아 보이는 자리인가 */
export const shows = (D: MirrorsDef, side: Side, n: MirrorNo, p: Vec2): boolean => dist(p, D.at[n]) < MIRRORS.see || wayGap(D.ways[side][n], p) < D.half + MIRRORS.side;
/** 그 편이 켠 빛에 드러나는 자리인가 */
export const litSees = (a: ArenaState, side: Side, p: Vec2): boolean => { const D = MAP.mirrors, M = a.mirrors; if (!D || !M) return false; for (const n of BOTH) if (litBy(M.m[n]) === side && shows(D, side, n, p)) return true; return false; };
/** 빛이 비친 포탑은 더 아프게 맞는다 */
export const shoneMul = (a: ArenaState, t: UnitState): number => (a.mirrors?.shone?.uid === t.uid ? 1 + MIRRORS.tower : 1);

const inside = (a: ArenaState, D: MirrorsDef, n: MirrorNo, side: Side): boolean => a.heroes.some((h) => { const u = h.side === side ? bodyOf(a, h) : null; return !!u && !inSky(a, u) && !away(a, u) && dist(u.pos, D.at[n]) < D.r; });
/** 둘 다 켠 편과 둘 가운데 먼저 꺼지는 때 */
export const bothLit = (M: MirrorsSt): { side: Side; until: number } | null => { const [p, q] = M.m, s = litBy(p); return s && s === litBy(q) ? { side: s, until: Math.min(p.at, q.at) } : null; };

export function mirrorsStep(a: ArenaState, dt: number): void {
  const M = a.mirrors, D = MAP.mirrors; if (!M || !D || a.winner) return;
  const t = a.b.time, woke: MirrorNo[] = [];
  for (const n of BOTH) {
    const s = M.m[n];
    if (s.phase === 'sleep') { if (t >= s.at) { s.phase = 'awake'; s.at = t; s.side = null; s.k = 0; woke.push(n); } continue; }
    if (s.phase === 'awake') {
      const us = inside(a, D, n, 'player'), them = inside(a, D, n, 'enemy'); s.clash = us && them;
      if (!s.clash) {
        const by: Side | null = us ? 'player' : them ? 'enemy' : null;
        if (by && (s.side === by || s.k <= 0)) { if (s.side !== by) { s.side = by; cue(a, 'signal', D.at[n]); } s.k = Math.min(1, s.k + dt / MIRRORS.hold); }
        else s.k = Math.max(0, s.k - dt / (by ? MIRRORS.hold / 2 : MIRRORS.hold * 2)); // 상대가 채운 빛은 먼저 지운다
        if (s.k <= 0) s.side = null;
      }
      if (s.k >= 1 && s.side) light(a, M, D, n, s.side);
      continue;
    }
    if (t >= s.at) { s.phase = 'sleep'; s.at = t + (a.drill ? MIRRORS.drill : MIRRORS.again); s.side = null; s.k = 0; say(a, `${MIRROR_NAME[n]}이 꺼졌습니다`, null); cue(a, 'recallDone', D.at[n]); }
  }
  if (woke.length) { say(a, `${woke.length > 1 ? '거울탑 둘이' : `${MIRROR_NAME[woke[0]]}이`} 깨어났습니다. 둘레에 서서 켜세요`, null); for (const n of woke) cue(a, 'bell', D.at[n]); }
  shine(a, M);
  if (t >= M.next) { M.next = t + MIRRORS.every; bathe(a); }
}

const NAMES: Record<Side, string> = { player: '우리 편', enemy: '적' };
function light(a: ArenaState, M: MirrorsSt, D: MirrorsDef, n: MirrorNo, side: Side): void {
  const s = M.m[n]; s.phase = 'lit'; s.at = a.b.time + MIRRORS.lasts; s.k = 1; s.clash = false; M.laid[side === 'player' ? 0 : 1]++;
  say(a, `${NAMES[side]}이 ${MIRROR_NAME[n]}을 켰습니다. ${side === 'player' ? '빛의 길에서 체력이 찹니다' : '적의 빛의 길에서는 느려집니다'}`, side);
  cue(a, side === 'player' ? 'giantWin' : 'giantLose', D.at[n]); sound(a.b, 'thrust', D.at[n]);
}

/** 한 편이 둘을 함께 켜고 있으면 맨 앞에 선 적의 포탑을 비춘다 */
function shine(a: ArenaState, M: MirrorsSt): void {
  const B = bothLit(M), T = B ? towersOf(a, other(B.side)).find((u) => !guarded(a, u)) : undefined, was = M.shone;
  M.shone = B && T ? { side: B.side, uid: T.uid } : null; if (!B || !T || was?.uid === T.uid) return;
  const i = a.info.get(T.uid)!, name = towerName(i.tier!, i.road);
  say(a, B.side === 'player' ? `거울탑 둘을 모두 켰습니다. 적의 ${name}이 피해를 더 입습니다` : `적이 거울탑 둘을 모두 켰습니다. 우리 ${name}이 피해를 더 입습니다`, B.side);
}

/** 길 위의 몸: 켠 편은 조금씩 낫고, 적은 조금 느려진다 */
function bathe(a: ArenaState): void {
  for (const side of ['player', 'enemy'] as const) {
    if (!a.mirrors!.m.some((s) => litBy(s) === side)) continue;
    for (const u of living(a, side)) { const k = kindOf(a, u); if (k !== 'tower' && k !== 'core' && k !== 'plant' && k !== 'husk' && u.hp < u.stats.maxHp && onLight(a, side, u.pos)) fill(a, u, u.stats.maxHp * MIRRORS.heal * MIRRORS.every); }
    // 이미 다른 것에 느려진 몸은 건드리지 않는다 (남은 시간을 줄여 버리지 않게)
    for (const u of living(a, other(side))) if (!inSky(a, u) && u.slowUntil - a.b.time < MIRRORS.every && onLight(a, side, u.pos)) slow(a, u, MIRRORS.slow, MIRRORS.every * 1.5);
  }
}

/* ───────────── 컴퓨터 영웅 ───────────── */

/**
 * 거울탑으로 갈까. 탑마다 가까운 한 명이 맡고, 적이 먼저 와 있으면 한 명이 더 간다. 다친 몸, 이미 밀리는 싸움, 맞고 있는 우리 건물 곁의 몸은 가지 않는다.
 * 누군가는 늘 큰길에 남고, 적진 깊이 밀고 들어간 이는 되돌아오지 않는다.
 */
export function mirrorsPlan(a: ArenaState, h: HeroSt, hp: number, lost: boolean, go: (p: Vec2, stop?: number) => void): boolean {
  const M = a.mirrors, D = MAP.mirrors; if (!M || !D || lost || hp < 0.5) return false;
  const t = a.b.time, open = BOTH.filter((n) => M.m[n].phase === 'awake' || M.m[n].phase === 'sleep' && M.m[n].at - t < MIRRORS.soon); if (!open.length) return false;
  // 우리 건물이 맞고 있으면 가장 가까운 한 명은 지킨다
  const free = a.heroes.flatMap((o) => { const b = o.side === h.side && (o === h || o.ai) ? bodyOf(a, o) : null; return b && o.brain.mode !== 'retreat' && b.hp >= b.stats.maxHp * 0.5 ? [{ o, p: b.pos }] : []; });
  const hurt = [...towersOf(a, h.side), a.cores[h.side]].find((x) => t - (x.hurtAt ?? -99) < 3);
  if (hurt && free.length) { const g = free.reduce((p, q) => (dist(q.p, hurt.pos) < dist(p.p, hurt.pos) ? q : p)); if (g.o === h) return false; free.splice(free.indexOf(g), 1); }
  const team = a.heroes.filter((o) => o.side === h.side && o.uid !== null).length, most = Math.max(1, team - 1); let sent = 0;
  // 가까운 짝부터 하나씩 맡긴다
  const pairs = open.flatMap((n) => free.map((f) => ({ n, f, d: dist(f.p, D.at[n]) }))).filter((x) => x.d < 1300 && (x.f.p.x - D.at[x.n].x) * dirOf(h.side) < 480).sort((p, q) => p.d - q.d || p.f.o.id - q.f.o.id || p.n - q.n), busy = new Set<HeroSt>(), full = new Map<MirrorNo, number>();
  for (const n of open) if (a.heroes.some((o) => { const b = o.side === h.side && o !== h && !o.ai ? bodyOf(a, o) : null; return b && dist(b.pos, D.at[n]) < D.r; })) full.set(n, 1); // 사람이 이미 서 있다
  for (const { n, f } of pairs) {
    const need = M.m[n].phase === 'awake' && inside(a, D, n, other(h.side)) ? 2 : 1; if (sent >= most) break; if (busy.has(f.o) || (full.get(n) ?? 0) >= need) continue;
    busy.add(f.o); full.set(n, (full.get(n) ?? 0) + 1); sent++;
    if (f.o === h) { go({ x: D.at[n].x - dirOf(h.side) * 52, y: D.at[n].y + (n ? -1 : 1) * 34 }, 20); return true; }
  }
  return false;
}
