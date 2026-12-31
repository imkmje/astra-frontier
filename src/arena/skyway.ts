/**
 * 별다리 (스텔라 브리지에만 있다): 가운데 섬의 옛 장치를 차지하면, 장치에서 적진 쪽으로 허공을 건너는 다리가 놓인다.
 *  - 장치는 때가 되면 깨어난다. 깨어난 동안 한 편의 영웅만 둘레에 서 있으면 빛이 차고, 두 편이 함께 있으면 멈춘다
 *  - 다 차면 다리가 놓이고, 곧바로 병사 한 무리가 건너가 적의 바깥 포탑을 뒤에서 친다. 다리는 어느 편이든 건널 수 있다
 *  - 다리는 정해진 시간 뒤에 접힌다. 접힐 때 다리 위에 있던 몸은 가까운 쪽 땅으로 옮겨 준다 (다치지 않는다)
 * 길판은 map.ts 의 ARENA_MISSION 을 바꿔 끼워 맞춘다. 다른 전장에서는 a.skyway 가 없어 아무것도 하지 않는다.
 */
import { emit, sound } from '../engine/fx';
import { blockedAt, findPath, navOf } from '../engine/nav';
import { rand } from '../engine/rng';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { cue } from './audio';
import { ARENA_MISSION, MAP, MAP_H, MAP_W, TOWER_POS, dirOf, laneY, openSkyway, type SkywayDef } from './map';
import { RULES } from './modes';
import { away } from './phase';
import { addUnit, bodyOf, dist, guarded, inSky, kindOf, other, say, towersOf, type ArenaState, type HeroSt, type UnitInfo } from './rules';
import { TROOPS } from './sim';

/** wake 처음 깨어나는 때 · again 접힌 뒤 다시 깨어나기까지 · hold 차지하는 데 걸리는 시간 · lasts 다리가 놓여 있는 시간 · warn 접히기 전 깜빡이는 시간 (초) · squad 건너는 병사의 세기 (공세 병사가 1) */
export const SKYWAY = { wake: 120, again: 100, hold: 6, lasts: 42, warn: 6, soon: 10, drill: 8, squad: 0.8 };

export interface SkywaySt {
  /** 잠듦 · 깨어남 · 다리가 놓임 */ phase: 'sleep' | 'awake' | 'open';
  /** 이 모습이 끝나는 때 (깨어난 동안은 깨어난 때) */ at: number;
  /** 차지하는 편과 찬 정도 0~1. 다리가 놓인 동안은 놓은 편 */ side: Side | null; k: number;
  /** 두 편이 함께 서 있다 */ clash: boolean;
  /** 이 판에서 다리를 놓은 수 (우리 편, 적) */ laid: [number, number];
}
/** 건너가는 병사: 갈 곳과 지나는 점들. via 는 먼저 닿아야 할 다리 끝이고, 닿기 전에는 코앞의 적하고만 싸운다 */
export interface March { to: Vec2; via: Vec2 | null; road: number; path: Vec2[]; next: number }

export const newSkyway = (drill: boolean): SkywaySt => ({ phase: 'sleep', at: drill ? SKYWAY.drill : SKYWAY.wake, side: null, k: 0, clash: false, laid: [0, 0] });
/** 지금 다리가 놓인 쪽 (누구의 땅인가). 접혀 있으면 null */
export const spanEnd = (s: SkywaySt): Side | null => (s.phase === 'open' && s.side ? other(s.side) : null);
export const onSpan = (D: SkywayDef, end: Side, p: Vec2, pad = 0): boolean => p.x > D.spans[end].x0 - pad && p.x < D.spans[end].x1 + pad && Math.abs(p.y - D.mid) < D.half + pad;

/** 걸음마다 맨 처음에: 길판을 이 판의 다리에 맞춘다 (되살린 판과 새 판이 섞여도 어긋나지 않게) */
export function syncSkyway(a: ArenaState): void { if (a.skyway) openSkyway(spanEnd(a.skyway)); }

const inside = (a: ArenaState, D: SkywayDef, h: HeroSt): boolean => { const u = bodyOf(a, h); return !!u && !inSky(a, u) && !away(a, u) && dist(u.pos, D.at) < D.r; };
const NAMES: Record<Side, string> = { player: '우리 편', enemy: '적' };

export function skywayStep(a: ArenaState, dt: number): void {
  const s = a.skyway, D = MAP.skyway; if (!s || !D || a.winner) return;
  const t = a.b.time;
  if (s.phase === 'sleep') {
    if (t < s.at) return;
    s.phase = 'awake'; s.at = t; s.side = null; s.k = 0; say(a, '별다리 장치가 깨어났습니다. 둘레에 서서 차지하세요', null); cue(a, 'bell', D.at); return;
  }
  if (s.phase === 'awake') {
    const us = a.heroes.some((h) => h.side === 'player' && inside(a, D, h)), them = a.heroes.some((h) => h.side === 'enemy' && inside(a, D, h));
    s.clash = us && them;
    if (!s.clash) {
      const by: Side | null = us ? 'player' : them ? 'enemy' : null;
      if (by && (s.side === by || s.k <= 0)) { if (s.side !== by) { s.side = by; cue(a, 'signal', D.at); } s.k = Math.min(1, s.k + dt / SKYWAY.hold); }
      else s.k = Math.max(0, s.k - dt / (by ? SKYWAY.hold / 2 : SKYWAY.hold * 2)); // 상대가 채운 빛은 먼저 지운다
      if (s.k <= 0) s.side = null;
    }
    if (s.k >= 1 && s.side) lay(a, s, D, s.side);
    return;
  }
  if (s.at - t <= SKYWAY.warn && s.at - t + dt > SKYWAY.warn) { say(a, '별다리가 곧 접힙니다', null); cue(a, 'bell', D.at); }
  if (t >= s.at) fold(a, s, D);
}

/** 다리를 놓고 병사 한 무리를 보낸다 */
function lay(a: ArenaState, s: SkywaySt, D: SkywayDef, side: Side): void {
  s.phase = 'open'; s.at = a.b.time + SKYWAY.lasts; s.k = 1; s.clash = false; s.laid[side === 'player' ? 0 : 1]++;
  syncSkyway(a);
  say(a, `${NAMES[side]}이 별다리를 놓았습니다. ${side === 'player' ? '적의 포탑 뒤로 건너가세요' : '우리 포탑 뒤를 지키세요'}`, side);
  cue(a, side === 'player' ? 'giantWin' : 'giantLose'); sound(a.b, 'thrust', D.at);
  squad(a, D, side);
}

/** 건너갈 길: 아직 서 있는 포탑이 많은 길 가운데 앞 포탑이 더 다친 길. 같으면 무작위 */
function pickLane(a: ArenaState, side: Side): number {
  const foe = other(side), T = towersOf(a, foe);
  const worth = MAP.roads.map((_, r) => { const l = T.filter((u) => a.info.get(u.uid)!.road === r && !guarded(a, u)); return l.length ? 1 - l[0].hp / l[0].stats.maxHp + (a.info.get(l[0].uid)!.tier === 0 ? 1 : 0.4) : 0; });
  const top = Math.max(...worth), l = worth.flatMap((w, r) => (w >= top - 0.02 ? [r] : [])); return l[Math.floor(rand(a.b) * l.length)] ?? 0;
}

/** 줄지어 건너는 병사: 그 무렵의 공세보다 조금 약하다 */
function squad(a: ArenaState, D: SkywayDef, side: Side): void {
  const foe = other(side), dir = dirOf(side), road = pickLane(a, side), w = Math.max(1, a.wave);
  const grow = 1 + 0.055 * (w - 1) + (w > 16 ? 0.12 * (w - 16) : 0), all = TOWER_POS[foe].length, edge = 1 + 0.6 * (all - towersOf(a, foe).length) / all, k = grow * edge * RULES[a.rule].horde * SKYWAY.squad;
  const list: Array<'melee' | 'ranged' | 'siege'> = ['melee', 'melee', 'ranged', 'ranged', ...(w > 6 ? ['siege' as const] : [])];
  const T = a.b.units.find((u) => u.side === foe && kindOf(a, u) === 'tower' && a.info.get(u.uid)!.road === road && !guarded(a, u));
  const base = TOWER_POS[foe].find((p) => p.road === undefined)!, goal = T ? T.pos : base, to = { x: goal.x + dir * (T ? 90 : -60), y: goal.y };
  const span = D.spans[foe], via = { x: dir > 0 ? span.x1 + 60 : span.x0 - 60, y: D.mid };
  list.forEach((kind, i) => {
    const q = TROOPS[kind], info: UnitInfo = { kind, hero: null, armor: q.armor, xp: q.xp, gold: q.gold, splash: q.splash, lane: (i % 2 - 0.5) * 46, road, march: { to, via: { ...via }, road, path: [], next: 0 } };
    addUnit(a, q.def[side], side, side === 'player' ? 'allyAI' : 'enemyAI', { x: D.at.x + dir * (70 - Math.floor(i / 2) * 44), y: D.at.y + (kind === 'siege' ? 0 : (i % 2 ? 1 : -1) * 30) }, info, { hp: q.hp * k, atk: q.atk * k, cd: q.cd, range: q.range, speed: q.speed, body: q.body });
  });
}

/** 건너가는 병사가 갈 쪽. 다 왔거나 길이 끊겼으면 null 을 돌려주고 여느 병사처럼 제 길을 걷게 한다 */
export function marchDir(a: ArenaState, u: UnitState, i: UnitInfo): Vec2 | null {
  let m = i.march;
  if (!m) { // 길에서 멀리 밀려난 병사는 허공이나 집을 돌아 길로 돌아온다 (그냥 길 쪽으로 걸으면 가장자리에 걸린다)
    const road = i.road ?? 0, x = Math.max(300, Math.min(MAP_W - 300, u.pos.x + dirOf(u.side) * 120)); if (!(a.skyway || a.mirrors) || Math.abs(laneY(road, u.pos.x) - u.pos.y) < 125) return null;
    m = i.march = { to: { x, y: laneY(road, x) }, via: null, road, path: [], next: 0 };
  }
  if (m.via && (u.pos.x - m.via.x) * dirOf(u.side) > -30) { m.via = null; m.next = 0; }
  if (m.via && a.skyway?.phase !== 'open') { i.march = undefined; return null; } // 건너기 전에 다리가 접혔다
  const end = m.via ?? m.to;
  if (!m.via && (dist(u.pos, m.to) < 70 || (u.pos.x - m.to.x) * dirOf(u.side) > 40 && Math.abs(u.pos.y - m.to.y) < 120)) { i.march = undefined; return null; }
  if (a.b.time >= m.next) {
    m.next = a.b.time + 0.7; const nav = navOf(ARENA_MISSION), way = nav && findPath(nav, u.pos, end);
    if (!way?.length) { i.march = undefined; return null; }
    m.path = way.map((p) => ({ x: p.x, y: p.y }));
  }
  while (m.path.length > 1 && dist(m.path[0], u.pos) < 26) m.path.shift();
  const p = m.path[0] ?? end, l = dist(p, u.pos); return l < 1 ? null : { x: (p.x - u.pos.x) / l, y: (p.y - u.pos.y) / l };
}

/** 다리를 접는다. 다리 위에 남은 몸은 가까운 쪽 땅으로 */
function fold(a: ArenaState, s: SkywaySt, D: SkywayDef): void {
  const end = spanEnd(s)!, { x0, x1 } = D.spans[end];
  s.phase = 'sleep'; s.at = a.b.time + (a.drill ? SKYWAY.drill : SKYWAY.again); s.side = null; s.k = 0; syncSkyway(a);
  const nav = navOf(ARENA_MISSION)!, free = (p: Vec2) => p.x > 40 && p.y > 40 && p.x < MAP_W - 40 && p.y < MAP_H - 40 && !blockedAt(nav, p);
  for (const u of a.b.units) {
    if (!onSpan(D, end, u.pos, 24) || free(u.pos)) continue;
    const back = u.pos.x - x0 < x1 - u.pos.x ? -1 : 1; let x = back < 0 ? x0 : x1; const y = Math.max(D.mid - D.half + 14, Math.min(D.mid + D.half - 14, u.pos.y));
    while (!free({ x, y }) && Math.abs(x - (back < 0 ? x0 : x1)) < 200) x += back * 8;
    emit(a.b, 'spark', { ...u.pos }, '#bcd4ff', { count: 8, speed: 90, life: 0.6, size: 3 }); u.pos.x = x + back * 6; u.pos.y = y; u.vel.x = u.vel.y = 0;
  }
  say(a, '별다리가 접혔습니다', null); cue(a, 'recallDone', D.at);
}

/* ───────────── 컴퓨터 영웅 ───────────── */

/**
 * 장치로 갈까. 가까운 둘이 맡고, 다쳤거나 이미 밀리는 싸움이면 가지 않는다. 우리 다리가 놓였으면 가까운 한 명이 병사를 따라 건넌다.
 * 무작위 수를 뽑지 않으므로 다른 전장의 판은 그대로다.
 */
export function skywayPlan(a: ArenaState, h: HeroSt, u: UnitState, hp: number, lost: boolean, go: (p: Vec2, stop?: number) => void): boolean {
  const s = a.skyway, D = MAP.skyway; if (!s || !D) return false;
  const t = a.b.time, mates = a.heroes.filter((o) => o.side === h.side && (o === h || o.ai)).flatMap((o) => { const b = bodyOf(a, o); return b && o.brain.mode !== 'retreat' && b.hp > b.stats.maxHp * 0.5 ? [{ o, d: dist(b.pos, D.at) }] : []; }).sort((p, q) => p.d - q.d || p.o.id - q.o.id), rank = mates.findIndex((m) => m.o === h);
  if (rank < 0 || lost) return false;
  if (s.phase === 'awake' || s.phase === 'sleep' && s.at - t < SKYWAY.soon) {
    if (rank > 1 || mates[rank].d > 1500 || hp < 0.5) return false;
    go({ x: D.at.x - dirOf(h.side) * 46, y: D.at.y + (mates[1 - rank] && mates[1 - rank].o.id < h.id ? 48 : -48) }, 20); return true;
  }
  if (s.phase !== 'open' || s.side !== h.side || s.at - t < 14 || rank > 0 || hp < 0.6) return false;
  const pack = a.b.units.filter((o) => o.side === h.side && o.hp > 0 && a.info.get(o.uid)?.march); if (!pack.length) return false;
  const back = pack.reduce((p, q) => ((q.pos.x - p.pos.x) * dirOf(h.side) < 0 ? q : p)); if (dist(back.pos, u.pos) > 900) return false;
  go({ x: back.pos.x - dirOf(h.side) * 40, y: back.pos.y }, 40); return true;
}
