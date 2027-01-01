/**
 * 컴퓨터 영웅이 본진을 지키는 마음 (ai.ts 가 물어본다). 상태는 읽기만 하고 적지 않는다.
 * 시간이 갈수록 건물이 무르다(SIEGE_TIME): 10분이 넘으면 포탑 없는 본진은 병사 한 무리에게도 몇 초면 무너진다. 맞은 뒤에 돌아서면 늦으므로,
 * 다가온 적이 그 건물을 무너뜨리기까지 걸릴 시간을 어림해 미리 돌아간다.
 *  - 몇 명이 갈지는 쳐들어온 적에 맞춘다: 병사뿐이면 하나, 영웅이 왔으면 그 수만큼 (본진이 드러났으면 하나 더). 가까운 쪽부터 간다
 *  - 적의 본진을 먼저 무너뜨릴 수 있으면 돌아가지 않는다
 * 정도는 솜씨의 손발(team)을 따른다: 쉬움과 보통의 적은 이렇게까지 헤아리지 않는다.
 */
import type { UnitState, Vec2 } from '../engine/types';
import { might } from './ai';
import { CORE_POS, HAVEN_POS, dirOf } from './map';
import { MATES } from './mates';
import { RULES } from './modes';
import { RECALL, atFountain, bodyOf, dist, guarded, inSky, kindOf, living, other, seen, siegeTime, TURRET, towersOf, type ArenaState, type HeroSt } from './rules';

export const DEFEND = {
  /** 본진 포탑(없으면 본진)에서 이 안에 든 적 영웅 · 병사를 쳐들어온 것으로 본다 */ men: 750, mob: 750,
  /** 이 안에(초) 무너질 것 같으면 지키러 간다: 병사뿐일 때 · 영웅이 왔을 때 · 이미 지키러 나섰으면 more 배까지 */ soon: 22, siege: 40, more: 1.5, keep: 3,
  /** 건물이 혼자 막아도 잃는 체력이 이 몫보다 적으면 가지 않는다 */ alone: 0.3,
  /** 이 안에 있으면 와 있는 것으로 친다 */ here: 700,
  /** 지키러 갈 체력 몫: 여느 때 · 본진이 곧(last초) 무너질 때 */ fit: 0.4, low: 0.2, last: 12,
  /** 적의 본진이 우리보다 이만큼 먼저 무너질 것 같으면 마저 친다 · 그 건물에서 이 안에 있을 때만 */ race: 0.8, near: 800,
  /** 제 건물 곁에서는 포탑이 거드니 더 과감하게: 여느 때 · 본진이 곧 무너질 때 */ back: 1, bold: 1.25,
  /** 걷는 것보다 이만큼(초) 빠르면 귀환한다 */ port: 2,
};
const foot = (k: string): boolean => k === 'melee' || k === 'ranged' || k === 'siege' || k === 'wraith' || k === 'larva';
/** at 지킬 건물 · fall 그 건물이 무너지기까지 · end 본진까지 무너지기까지 (초, 어림) · men 쳐들어온 영웅 · mob 병사 */
export interface Siege { at: UnitState; core: boolean; fall: number; end: number; men: UnitState[]; mob: UnitState[] }

/** side 의 본진이 얼마나 위태로운가. 칠 수 없는 건물이거나 다가온 적이 없으면 null. eye 는 보는 쪽 (제 눈에 보이는 적만 센다) */
export function siegeOf(a: ArenaState, side: HeroSt['side'], eye: HeroSt['side'] = side): Siege | null {
  const gate = towersOf(a, side).find((t) => a.info.get(t.uid)?.road === undefined), core = a.cores[side], at = gate ?? core; if (at.hp <= 0 || guarded(a, at)) return null;
  const foe = other(side), know = (v: UnitState) => foe === eye || seen(a, eye, v), mob: UnitState[] = [], men: UnitState[] = [];
  for (const m of living(a, foe)) if (foot(kindOf(a, m)) && dist(m.pos, at.pos) < DEFEND.mob && know(m)) mob.push(m);
  for (const f of a.heroes) { const v = f.side === foe ? bodyOf(a, f) : null; if (v && !inSky(a, v) && dist(v.pos, at.pos) < DEFEND.men && know(v)) men.push(v); }
  if (!men.length && !mob.length) return null;
  let hit = 0, near = Infinity; for (const v of [...men, ...mob]) { const gap = Math.max(0, dist(v.pos, at.pos) - v.stats.attackRange - at.radius) / Math.max(40, v.stats.moveSpeed); near = Math.min(near, gap); hit += v.stats.attackDamage / Math.max(0.2, v.stats.attackCooldown) * (men.includes(v) ? (mob.length ? 1 : gate ? TURRET.alone : 0.3) : 1.7); } // 건물은 병사 없이 치면 거의 다치지 않는다 (rules.ts 의 hurt)
  const rate = hit * (gate && !mob.length ? 1 : siegeTime(a.b.time)) * RULES[a.rule].raze * 100 / (100 + (a.info.get(at.uid)?.armor ?? 0)), fall = near + at.hp / rate;
  // 병사뿐이면 건물이 하나씩 쏘아 잡는다. 그사이에 맞을 몫이 적으면 혼자 막는다
  if (!men.length) { const gun = at.stats.attackDamage / at.stats.attackCooldown, n = mob.length, hp = mob.reduce((q, m) => q + m.hp, 0) / n; if (rate / n * hp / gun * n * (n + 1) / 2 < at.hp * DEFEND.alone) return null; }
  return { at, core: !gate, fall, end: gate ? fall + core.hp / rate : fall, men, mob };
}

/** 걸어서, 또는 귀환해서 그 건물까지 가는 데 걸리는 시간 (초) */
export function wayBack(a: ArenaState, h: HeroSt, u: UnitState, to: Vec2): { walk: number; port: number } {
  const v = Math.max(60, u.stats.moveSpeed), left = h.recallAt ? Math.max(0, h.recallAt - a.b.time) : RECALL; return { walk: Math.max(0, dist(u.pos, to) - 300) / v, port: left + Math.max(0, dist(HAVEN_POS[h.side], to) - 300) / v };
}

/** 이 영웅이 본진을 지키러 가야 하나. 갈 까닭이 없거나 다른 이로 넉넉하면 null */
export function defend(a: ArenaState, h: HeroSt, u: UnitState, team: number): Siege | null {
  if (a.gate || RULES[a.rule].kills || team < MATES.team) return null;
  const s = siegeOf(a, h.side); if (!s) return null; const now = a.b.time, on = now - (h.brain.post ?? -99) < DEFEND.keep ? DEFEND.more : 1;
  if (s.fall > (s.men.length ? DEFEND.siege : DEFEND.soon) * on) return null;
  if (u.hp < u.stats.maxHp * (s.end < DEFEND.last ? DEFEND.low : DEFEND.fit)) return null;
  // 맞불: 내가 치고 있는 적의 본진이 먼저 무너진다
  const r = siegeOf(a, other(h.side), h.side); if (r && dist(r.at.pos, u.pos) < DEFEND.near && r.end < s.end * DEFEND.race) return null;
  // 가까운 쪽부터 줄을 세운다. 사람은 이미 와 있을 때만 센다
  const line = a.heroes.flatMap((m) => {
    const v = m.side === h.side ? bodyOf(a, m) : null; if (!v || m !== h && v.hp < v.stats.maxHp * DEFEND.fit) return []; const here = dist(v.pos, s.at.pos) < DEFEND.here;
    if (!m.ai && m !== h && (!here || atFountain(a, m))) return []; const w = wayBack(a, m, v, s.at.pos); return [{ m, v, t: here ? (m.ai ? 0 : -1) : Math.min(w.walk, w.port) }];
  }).sort((p, q) => p.t - q.t || p.m.id - q.m.id);
  const need = s.men.length ? s.men.length + (s.core ? 1 : 0) : s.core && s.mob.length > 6 ? 2 : 1, n = line.findIndex((x) => x.m === h); if (n < need) return s;
  // 수는 찼어도 힘이 모자라면 하나 더 간다
  const foes = a.heroes.reduce((q, f) => { const v = f.side !== h.side ? bodyOf(a, f) : null; return v && s.men.includes(v) ? q + might(f, v) : q; }, 0); return line.slice(0, n).reduce((q, x) => q + might(x.m, x.v), 0) < foes ? s : null;
}
/** 지키며 설 자리: 그 건물에서 적이 오는 쪽으로 조금 앞 */
export const standAt = (h: HeroSt, s: Siege): Vec2 => ({ x: s.at.pos.x + dirOf(h.side) * (s.core ? 110 : 40), y: (s.core ? CORE_POS[h.side].y : s.at.pos.y) + (h.id % 3 - 1) * 95 });
