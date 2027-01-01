/**
 * 관문 돌파의 한 관문: 이기는 조건, 적의 세기, 컴퓨터가 조건에 맞게 움직이는 법.
 * 관문을 이어 가는 일(축복 고르기, 남은 기회, 저장)은 gates.ts, 축복의 힘은 boons.ts 에 있다.
 * 관문이 아닌 판에는 ArenaState.gate 가 없고, 여기의 어떤 것도 불리지 않는다.
 */
import type { Side, UnitState, Vec2 } from '../engine/types';
import { gearOf } from './items';
import type { HeroKey } from './heroes';
import { CAMPS, CORE_POS, MAP, MAP_H, MAP_W, dirOf, laneY, type MapId, type TowerDef } from './map';
import { RULES } from './modes';
import type { BoonId } from './boons';
import { pointsOf } from './grade';
import { atFountain, bodyOf, d2, dist, give, inReach, kindOf, killsOf, living, other, refreshHero, say, seen, towersOf, xpNeed, type ArenaState, type HeroSt } from './rules';

export type GateKind = 'hunt' | 'siege' | 'giant' | 'hold' | 'zone' | 'chief' | 'last';
/** 관문 하나의 구성. 씨앗으로 뽑아 저장에 그대로 적는다 */
export interface GatePlan { kind: GateKind; map: MapId; foes: HeroKey[]; seed: number; /** 점령할 길, 적장의 번호(0~2) */ pick: number }
export interface Kit { items: string[]; gold: number; /** 강화한 스킬의 차례: 다음 관문에서도 같은 차례로 강화된다 */ ups?: number[] }
/** 관문을 여는 데 드는 것 */
export interface GateStart { /** 이어 가는 도전의 이름표 */ run: string; n: number; tries: number; plan: GatePlan; boons: BoonId[]; /** 우리 셋이 앞 관문에서 가져온 것 */ kit: Kit[] }

/** 한 관문의 상태. 저장되므로 함수를 담지 않는다 (snapshot.ts) */
export interface GateSt {
  run: string; n: number; tries: number; kind: GateKind;
  /** 끝나는 때(초) · 채울 수 · 우리와 적이 채운 만큼 */
  limit: number; need: number; us: number; them: number;
  /** 점령할 자리와 지금 차지한 편 */ pos?: Vec2; held?: Side | 'both' | null;
  /** 뽑힌 번호: 맞붙을 길 */ pick: number;
  /** 적장의 영웅 번호 */ chief?: number;
  /** 처음 서 있던 적 포탑의 수 */ towers: number;
  boons: BoonId[];
  /** 축복이 쓰는 셈: 두 번 치기의 끝 때 · 평타 수 · 스킬 수 · 되살아났나 · 방패가 다시 찰 때 · 뒤늦은 폭발을 심은 때(uid) */
  b: { twice: number; hits: number; casts: number; up: boolean; shell: number; mark: Record<number, number> };
}

export interface GateRule { name: string; /** 이기는 조건 */ goal: string; /** 조금 더 자세한 말 */ note: string; limit: number; need: number; maps: MapId[] }
/** 관문이 열리는 전장. 새 전장은 모의전으로 어려움을 견준 뒤에 여기에 적는다 */
const ALL: MapId[] = ['horizon', 'sylvan', 'glacia', 'stellar', 'solis'];
export const GATES: Record<GateKind, GateRule> = {
  hunt: { name: '먼저 쓰러뜨리기', goal: '적 영웅을 먼저 네 번 쓰러뜨리기', note: '시간이 다 되면 더 많이 쓰러뜨린 편이 이깁니다. 같으면 집니다.', limit: 300, need: 4, maps: ALL },
  siege: { name: '포탑 무너뜨리기', goal: '시간 안에 적 포탑 둘 무너뜨리기', note: '병사를 앞세워야 포탑이 잘 무너집니다. 시간이 갈수록 우리 병사가 세집니다. 시간이 다 되면 집니다.', limit: 300, need: 2, maps: ALL },
  giant: { name: '거수 사냥', goal: '대턱 거수 두 마리를 적보다 먼저 잡기', note: '마지막 한 방을 넣은 편이 잡은 것으로 칩니다. 시간이 다 되면 집니다.', limit: 300, need: 2, maps: ALL },
  hold: { name: '본진 지키기', goal: '3분 20초 동안 본진 지키기', note: '적 병사가 쉬지 않고 몰려옵니다. 본진이 무너지면 집니다.', limit: 200, need: 0, maps: ALL },
  zone: { name: '자리 차지하기', goal: '빛나는 자리를 먼저 90초 차지하기', note: '우리 편만 안에 있어야 시간이 찹니다. 다 되면 더 오래 차지한 편이 이기고, 같으면 집니다.', limit: 330, need: 90, maps: ALL },
  chief: { name: '적장 잡기', goal: '시간 안에 적장을 세 번 쓰러뜨리기', note: '적장은 다른 적보다 단단하고 세지만 물러서지 않습니다. 시간이 다 되면 집니다.', limit: 300, need: 3, maps: ALL },
  last: { name: '마지막 결전', goal: '강해진 적 셋을 모두 쓰러뜨리기', note: '쓰러진 적은 돌아오지 않습니다. 우리 편이 모두 합쳐 여섯 번 쓰러지거나 시간이 다 되면 집니다.', limit: 330, need: 3, maps: ALL },
};
/** 마지막 결전에서 우리 편이 이만큼 쓰러지면 진다 */
export const LAST_FALLS = 6;
export const GATE_COUNT = 5;
/** 점령할 자리의 반지름 */
export const ZONE_R = 230;

/** 관문마다 모두의 시작 레벨, 적이 갖춘 골드, 우리에게 더 주는 골드 */
export const RAMP: Array<{ level: number; worth: number; purse: number; /** 적 영웅의 최대 체력과 주는 피해 */ hp: number; dmg: number }> = [
  { level: 6, worth: 2600, purse: 2800, hp: 0.78, dmg: 0.79 },
  { level: 7, worth: 4200, purse: 900, hp: 0.99, dmg: 0.98 },
  { level: 8, worth: 5800, purse: 900, hp: 1.07, dmg: 1.04 },
  { level: 9, worth: 7400, purse: 900, hp: 1.03, dmg: 1.01 },
  { level: 10, worth: 8200, purse: 900, hp: 1, dmg: 1 },
];
/** 조건마다 적의 세기를 고르는 값 */
export const TUNE: Record<GateKind, { hp: number; dmg: number }> = {
  hunt: { hp: 1, dmg: 1 }, siege: { hp: 1, dmg: 0.96 }, giant: { hp: 0.9, dmg: 0.9 }, hold: { hp: 1, dmg: 1 }, zone: { hp: 1.02, dmg: 1.01 }, chief: { hp: 1.05, dmg: 1.03 }, last: { hp: 2.7, dmg: 1.28 },
};
/** 적장이 더 단단하고 센 정도 */
export const CHIEF = { hp: 1.5, dmg: 1.12 };
/** 본진 지키기: 적 병사가 오는 간격, 병사의 세기와 갈수록 느는 몫 */
export const HOLD = { every: 12, horde: 0.95, grow: 0.035, /** 길의 수마다: 한 번에 오는 병사가 여섯, 여덟, 아홉이라 한 명의 힘으로 맞춘다 */ roads: [1.36, 0.92, 0.79] };
/** 포탑 무너뜨리기: 전장마다 우리 병사의 세기. 길이 하나면 적이 모두 그 앞을 막으므로 더 세게, 별다리로 포탑 뒤를 칠 수 있으면 조금 약하게 한다 */
export const SIEGE_TROOPS: Record<MapId, number> = { horizon: 2.4, sylvan: 1.22, glacia: 1.28, stellar: 1.12, solis: 2.4 };
/** 포탑 무너뜨리기: 이 물결 뒤부터 우리 병사가 물결마다 이만큼 더 세진다. 싸움에서 이기고도 포탑 앞에서 막힌 채 시간이 다 가지 않게 한다 */
export const SIEGE_GROW = { from: 4, by: 0.06 };
/** 거수 사냥: 처음과 다시 나오는 때 */
export const GIANT = { first: 45, again: 40, hp: 1.7 };

/** 이 관문에 서는 포탑인가 */
export const stands = (kind: GateKind, side: Side, t: TowerDef): boolean =>
  kind === 'last' ? false : kind === 'hold' ? side === 'player' && t.tier === 2 : true;

/** 판을 만든 바로 뒤: 레벨과 골드, 가져온 아이템, 적의 세기 (sim.ts createArena) */
export function openGate(a: ArenaState, s: GateStart): void {
  const { plan } = s, G = GATES[plan.kind], R = RAMP[s.n - 1], T = TUNE[plan.kind];
  const g: GateSt = a.gate = { run: s.run, n: s.n, tries: s.tries, kind: plan.kind, pick: plan.pick, limit: G.limit, need: G.need, us: 0, them: 0, towers: towersOf(a, 'enemy').length, boons: [...s.boons], b: { twice: 0, hits: 0, casts: 0, up: false, shell: 0, mark: {} } };
  if (plan.kind === 'zone') { const r = plan.pick % MAP.roads.length; g.pos = { x: MAP_W / 2, y: laneY(r, MAP_W / 2) }; g.held = null; }
  if (plan.kind === 'chief') g.chief = 3 + plan.pick % 3;
  a.camps.forEach((c, n) => { if (CAMPS[n].kind === 'giant') c.at = plan.kind === 'giant' ? GIANT.first : Infinity; });
  for (const h of a.heroes) {
    while (h.level < R.level) give(a, h, xpNeed(h.level) / RULES.gate.xp, 0);
    if (h.side === 'player') { const k = s.kit[h.id]; h.items = [...(k?.items ?? [])]; h.gold = (k?.gold ?? 0) + R.purse; h.gear = gearOf(h.items); h.picks = (k?.ups ?? []).slice(0, pointsOf(h.level)); }
    else { h.gold = R.worth; h.edge = { hp: R.hp * T.hp * (h.id === g.chief ? CHIEF.hp : 1), dmg: R.dmg * T.dmg * (h.id === g.chief ? CHIEF.dmg : 1) }; }
    refreshHero(a, h); const u = bodyOf(a, h); if (u) u.hp = u.stats.maxHp;
  }
  a.feed = []; say(a, G.goal, null);
}

/** 우리 셋이 다음 관문으로 가져갈 것 */
export const kitOf = (a: ArenaState): Kit[] => a.heroes.filter((h) => h.side === 'player').map((h) => ({ items: [...h.items], gold: Math.round(h.gold), ups: [...h.picks] }));

/** 다음 병사가 나오기까지 */
export const waveGap = (a: ArenaState, std: number): number => (a.gate!.kind === 'hold' ? HOLD.every : std);
/** 병사를 내보내는 편인가와 그 세기 */
export const waveMul = (a: ArenaState, side: Side): number => { const g = a.gate!; return g.kind === 'last' ? 0 : g.kind === 'siege' ? (side === 'player' ? SIEGE_TROOPS[MAP.id] * (1 + SIEGE_GROW.by * Math.max(0, a.wave - SIEGE_GROW.from)) : 1) : g.kind !== 'hold' ? 1 : side === 'player' ? 0 : HOLD.horde * (1 + HOLD.grow * a.wave) * (0.87 + 0.05 * g.n) * HOLD.roads[MAP.roads.length - 1]; };
/** 다 함께 갈 길. 없으면 저마다 고른다 (ai.ts pickRoad) */
export const gateRoad = (a: ArenaState, h: HeroSt): number | null => { const g = a.gate!; return g.kind === 'siege' && h.side === 'player' ? g.pick % MAP.roads.length : null; };

/** 승패를 정한다. 본진이 무너진 것이 아니므로 무너지는 장면은 없다 */
function decide(a: ArenaState, side: Side): void { if (a.winner) return; a.winner = side; a.b.outcome = side === 'player' ? 'victory' : 'defeat'; }

/** 한 걸음마다: 채운 만큼을 세고 끝났는지 본다 */
export function gateStep(a: ArenaState, dt: number): void {
  const g = a.gate!, t = a.b.time, left = g.limit - t;
  switch (g.kind) {
    case 'hunt': g.us = killsOf(a, 'player'); g.them = killsOf(a, 'enemy'); break;
    case 'siege': g.us = g.towers - towersOf(a, 'enemy').length; break;
    case 'chief': g.us = a.heroes[g.chief!].deaths; break;
    case 'zone': {
      const inside = (s: Side) => a.heroes.some((h) => { const u = h.side === s ? bodyOf(a, h) : null; return !!u && d2(u.pos, g.pos!) < ZONE_R ** 2; });
      const p = inside('player'), e = inside('enemy'); g.held = p && e ? 'both' : p ? 'player' : e ? 'enemy' : null;
      if (g.held === 'player') g.us = Math.min(g.need, g.us + dt); else if (g.held === 'enemy') g.them = Math.min(g.need, g.them + dt);
      break;
    }
    case 'last':
      g.us = a.heroes.filter((h) => h.side === 'enemy' && h.deaths > 0).length; g.them = a.heroes.reduce((n, h) => n + (h.side === 'player' ? h.deaths : 0), 0);
      for (const h of a.heroes) if (h.side === 'enemy' && h.uid === null) h.respawnAt = Infinity;
      if (g.them >= LAST_FALLS && g.us < g.need) { decide(a, 'enemy'); return; }
      break;
    default:
  }
  if (g.need && g.us >= g.need) { decide(a, 'player'); return; }
  if (g.need && g.kind !== 'last' && g.them >= g.need) { decide(a, 'enemy'); return; }
  if (left <= 0) { decide(a, g.kind === 'hold' || (g.kind === 'hunt' || g.kind === 'zone') && g.us > g.them ? 'player' : 'enemy'); return; }
  for (const s of [60, 30, 10]) if (left <= s && left + dt > s) say(a, `${s === 60 ? '1분' : `${s}초`} 남았습니다`, null);
}
/** 거수가 쓰러졌다 (rules.ts slain) */
export function gateGiant(a: ArenaState, side: Side): void { const g = a.gate!; if (g.kind !== 'giant') return; if (side === 'player') g.us++; else g.them++; }

/* ───────────── 컴퓨터의 판단 ───────────── */

type Go = (p: Vec2, stop?: number) => void;
const isTroop = (k: string): boolean => k === 'melee' || k === 'ranged' || k === 'siege';
const giantOf = (a: ArenaState): UnitState | null => a.b.units.find((u) => { const i = a.info.get(u.uid); return u.hp > 0 && i?.kind === 'beast' && CAMPS[i.camp ?? 0].kind === 'giant'; }) ?? null;
/** 흩어지지 않고 모여 다니나 (ai.ts pickRoad) */
export const together = (a: ArenaState): boolean => { const k = a.gate!.kind; return k === 'hunt' || k === 'chief' || k === 'siege'; }; // 줄을 따라갈 때
/** 물러서지 않는 적: 마지막 결전의 셋과 적장 */
export const dauntless = (a: ArenaState, h: HeroSt): boolean => h.side === 'enemy' && (a.gate!.kind === 'last' || h.id === a.gate!.chief);
/** 먼저 노릴 까닭이 있는 적: 적장, 점령할 자리에 든 적 */
export const prized = (a: ArenaState, f: HeroSt, u: UnitState): number => { const g = a.gate!; return f.id === g.chief ? 320 : g.pos && d2(u.pos, g.pos) < ZONE_R ** 2 ? 160 : 0; };

/** 마지막 결전: 우리 편이 하나씩 걸어 들어가지 않게, 앞에 나간 동료가 없으면 뒤에서 살아 있는 동료를 기다렸다 함께 간다 */
function rallied(a: ArenaState, h: HeroSt): boolean {
  const me = bodyOf(a, h), pals = a.heroes.filter((o) => o !== h && o.side === h.side).map((o) => bodyOf(a, o)).filter((u): u is UnitState => !!u);
  return !me || pals.some((u) => (u.pos.x - MAP_W / 2) * dirOf(h.side) > -480) || pals.length > 0 && pals.every((u) => dist(u.pos, me.pos) < 420);
}
/** 두 편이 맞붙는 길. 마지막 결전은 늘 한복판에 가까운 길이다 */
const meet = (a: ArenaState): number => (a.gate!.kind === 'last' ? (MAP.roads.length - 1) >> 1 : a.gate!.pick % MAP.roads.length);
/** 이 영웅이 있어야 할 자리. 없으면 평소처럼 줄을 따라간다 */
function post(a: ArenaState, h: HeroSt): Vec2 | null {
  const g = a.gate!, dir = dirOf(h.side), k = h.id % 3 - 1;
  if (g.kind === 'zone') return { x: g.pos!.x - dir * 40, y: g.pos!.y + k * 85 };
  if (g.kind === 'hunt' || g.kind === 'chief') return { x: MAP_W / 2 - dir * 90, y: laneY(meet(a), MAP_W / 2) + k * 90 }; // 한 길에서 맞붙는다
  if (g.kind === 'last') { const x = MAP_W / 2 - dir * (h.side === 'player' && !rallied(a, h) ? 760 : 60); return { x, y: laneY(meet(a), x) + k * 90 }; } // 길 한복판. 실반 크로스의 전장 가운데는 바위와 괴수 자리라 싸움이 갈라진다
  if (g.kind === 'giant') { const c = CAMPS.find((x) => x.kind === 'giant')!.pos; return { x: c.x - dir * (MAP.mirrors ? 180 : 230), y: Math.max(110, Math.min(MAP_H - 110, c.y + 60 + k * 70)) }; }
  if (g.kind === 'hold' && h.side === 'player') { const t = towersOf(a, 'player')[0]; return t ? { x: t.pos.x + 60, y: t.pos.y + k * 130 } : { x: CORE_POS.player.x + 190, y: CORE_POS.player.y + k * 130 }; }
  return null;
}
/** 거리를 벌리거나 물러설 때 붙어 있을 높이. 저마다 고른 길로 흩어지지 않게, 함께 싸우는 길에 맞춘다 */
export function gateMid(a: ArenaState, h: HeroSt, x: number): number | null {
  const k = a.gate!.kind; if (k === 'hunt' || k === 'chief' || k === 'zone' || k === 'last') return laneY(meet(a), x);
  const p = k === 'giant' ? post(a, h) : null; return p && Math.abs(p.x - x) < 700 ? p.y : null;
}
/** 싸울지 정하기 앞에: 맡은 자리에서 너무 멀어졌으면 돌아간다. 할 일을 했으면 true */
export function gateLead(a: ArenaState, h: HeroSt, u: UnitState, near: Array<{ d: number }>, go: Go): boolean {
  const g = a.gate!, p = post(a, h); if (!p) return false;
  const d = dist(p, u.pos);
  if (g.kind === 'zone') { if (d > ZONE_R + 260 && !(near[0]?.d < 300) || d > ZONE_R * 0.8 && !near.length) { go(p, 30); return true; } return false; }
  if (g.kind === 'hold') { if (u.pos.x > p.x + 420) { go(p, 30); return true; } return false; }
  if (g.kind === 'giant') {
    const b = giantOf(a);
    // 얼마 안 남은 거수는 적이 곁에 있어도 먼저 끝낸다
    if (b && b.hp < b.stats.maxHp * 0.3 && dist(b.pos, u.pos) < 420) { h.attack = true; h.focus = b.uid; if (!inReach(u, b)) go(b.pos, 4); return true; }
    if (d > 620 && !(near[0]?.d < 320)) { go(p, 30); return true; }
  }
  return false;
}
/** 싸울 적 영웅이 없을 때: 거수를 잡고, 몰려온 병사를 치우고, 맡은 자리에 선다 */
export function gateRest(a: ArenaState, h: HeroSt, u: UnitState, go: Go): boolean {
  const g = a.gate!, p = post(a, h); if (!p) return false;
  if (g.kind === 'giant' && giantOf(a)) { h.brain.hunt = CAMPS.findIndex((c) => c.kind === 'giant'); return false; } // 사냥은 ai.ts hunt 가 한다
  if (g.kind === 'giant' && g.us + g.them === 0 && a.b.time < GIANT.first - 14) return false; // 거수가 나오기 앞에는 병사를 잡는다
  const reach = g.kind === 'hold' ? 720 : 300, by = g.kind === 'hold' ? CORE_POS[h.side] : p;
  let best: UnitState | null = null, score = Infinity;
  for (const m of living(a, other(h.side))) {
    if (!isTroop(kindOf(a, m)) || !seen(a, h.side, m) || dist(m.pos, by) > reach) continue;
    const s = dist(m.pos, u.pos) + m.hp * 0.3; if (s < score) { score = s; best = m; }
  }
  if (!best) { if (atFountain(a, h) && u.hp < u.stats.maxHp * 0.9) return true; go(p, 26); return true; }
  h.attack = true; h.focus = best.uid; if (!inReach(u, best)) go(best.pos); return true;
}
