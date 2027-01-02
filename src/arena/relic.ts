/**
 * 에코·에반·그리트의 규칙.
 * 에코: 쓰러진 적의 넋, 통곡, 나란히 나는 넋, 망령, 망자의 행렬. 에반: 적에게 쌓이는 잠식, 포자 구름, 엄호 사격, 결정화 연쇄, 포자 폭풍. 그리트: 주워 덧대는 고철, 고철 포격, 두 바퀴 휘두르기, 재조립, 고철 거인.
 * 땅에 남거나 곧 일어날 것은 a.relics 에, 주울 고철은 a.scraps 에, 망령과 거인은 병력(kind 'larva', info.raised)으로 둔다. 그림은 relicfx.ts.
 * 일으켜 세운 것은 그 영웅이 쓰러지거나 판이 끝나면 모두 사라진다. 부숴도 골드와 경험치는 없고, 소환된 것에게서는 넋도 고철도 나오지 않는다.
 */
import { powLv } from './heroes';
import { art, by, acts } from './diary';
import { giftMul } from './gear';
import { flat } from './grade';
import { unitById } from '../data/roster';
import { emit, sound } from '../engine/fx';
import { rand } from '../engine/rng';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { STEP } from '../engine/simulation';
import type { ArenaSkill } from './heroes';
import { clearPath, cocoonOf, openSpot } from './links';
import { light } from './trek';
import { addUnit, blast, bodyOf, d2, dist, guarded, heal, hurt, inSky, kindOf, preyOf, refreshHero, seen, slow, stun, towersOf, unitOf, type ArenaState, type HeroSt, type HitFrom, type UnitInfo } from './rules';

/** 넋 거두기: 거두는 거리 · 모으는 한도 · 하나마다 늘어나는 스킬 피해 · 날아오는 시간 · 병사와 괴수, 영웅이 남기는 수 */
export const SOUL = { r: 300, max: 10, dmg: 0.03, fly: 0.9, small: 1, hero: 3 };
export const WAIL = { late: 0.5, every: 0.5, slow: 0.4 };
/** 넋 부르기: 떠나는 때 · 빠르기 · 넋 사이의 간격 · 넋 하나의 반지름 */
export const CALL = { late: 0.42, speed: 620, gap: 27, r: 20 };
export const RAISE = { late: 0.62, cost: 3, max: 4, sec: 10, rise: 0.7, hp: 115, hpUp: 15, armor: 10, cd: 1, range: 34, speed: 146, body: 9 };
/** 망자의 행렬: 떠나는 때 · 나아가는 시간 · 맨 앞줄이 서는 자리 · 줄의 길이 · 다시 다치기까지 · 느려짐 */
export const MARCHING = { late: 1, sec: 3, ahead: 40, length: 200, gap: 0.3, slow: 0.3, slowFor: 0.6, rows: 4, files: 3 };
/** 잠식: 가득 찬 겹 · 가득 찼을 때 더 받는 피해 · 다시 맞지 않으면 사라지는 시간 */
export const BLIGHT = { max: 10, taken: 0.12, sec: 6 };
export const NADE = { late: 0.42, fly: 0.45, stacks: 2, sec: 4, every: 1, slow: 0.3, slowFor: 0.4 };
export const COVER_AT = [0.15, 0.35, 0.55, 0.75, 0.95, 1.15];
export const COVER_FIRE = { sec: 1.2, sweep: 0.3 };
export const CHAIN = { late: 0.5, near: 120, share: 0.5 };
export const SPORES = { late: 0.6, sec: 6, hop: 140 };
/**
 * 고철: 하나에 되찾는 체력 · 방어력 · 덧댄 채로 있는 시간 · 겹 · 줍는 거리 · 땅에 남는 시간 · 한 사람 몫으로 놓이는 수
 * troop 병사가 이 안에서 쓰러지면 하나 · tower 건물이 이 안에서 무너지면 pile 개 · every 맞을 때 갑옷에서 떨어지는 간격
 */
export const SCRAP = { heal: 0.015, armor: 3, sec: 8, max: 5, pick: 46, keep: 14, lay: 12, troop: 320, tower: 500, pile: 3, every: 2.5, land: 0.45 };
/** 고철 포격: 던지기 시작하는 때 · 떨어지기까지 · 다음 덩이까지 · 덩이 하나의 반지름 */
export const JUNK = { late: 0.45, fly: 0.45, every: 0.16, r: 64 };
/** 고철 폭풍: 두 바퀴가 닿는 때 · 느려짐 · 첫 바퀴에 맞은 적이 둘째 바퀴까지 끌려오는 거리와 멈추는 자리 */
export const SPINNING = { at: [0.42, 0.86], slow: 0.3, slowFor: 1.5, pull: 80, rest: 40 };
export const REBUILD = { late: 0.5, sec: 5, hp: 195, each: 0.15 };
/** 고철 거인: 부르는 때 · 다 일어서는 데 걸리는 시간 · 서 있는 시간 · 내리찍기가 닿는 때와 자리 · 한 번의 피해 몫 */
export const TITAN = { late: 1, rise: 0.6, sec: 12, stun: 1, hp: 1200, hpUp: 150, armor: 36, cd: 1.6, range: 52, speed: 104, body: 24, late2: 0.45, reach: 58, r: 88, atk: 0.6 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.6;

export type RelicKind = 'wail' | 'call' | 'raise' | 'march' | 'nade' | 'cover' | 'chain' | 'storm' | 'junk' | 'spin' | 'plate' | 'titan' | 'stomp' | 'burst' | 'hop';
export interface Relic {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: RelicKind; hero: number; side: Side; pos: Vec2; r: number; dmg: number; from: Vec2; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수나 겹 */ n: number; /** 갑자기 치워진 때 */ gone: number;
  /** 맞힌 적이나 총알이 닿은 자리와 때 (그림만) */ hits: Array<{ at: number; x: number; y: number }>;
  /** 적마다 맞은 횟수와 마지막으로 맞은 때 */ tally: Map<number, { n: number; at: number }> | null;
  /** 덩이가 떨어질 자리, 망령이 일어난 자리 */ spots: Vec2[];
}
/** 땅에 떨어진 고철 */
export interface Scrap { id: number; hero: number; pos: Vec2; /** 튀어나온 자리 */ from: Vec2; at: number; until: number; /** 그에게 붙기 시작한 때 (그 뒤로는 그림만) */ taken: number }
export interface HeroRelic {
  /** 모은 넋 · 날아오는 중인 넋 */ souls: number; flying: Array<{ at: number; from: Vec2 }>; /** 마지막으로 넋이 닿은 때 */ soulAt: number;
  /** 덧댄 고철 · 떨어지는 때 · 갑옷에서 다음 고철이 떨어질 수 있는 때 */ plates: number; plateUntil: number; chipAt: number;
}
export const newRelic = (): HeroRelic => ({ souls: 0, flying: [], soulAt: -9, plates: 0, plateUntil: 0, chipAt: 0 });

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
export const working = (a: ArenaState, p: Relic): boolean => !p.gone && due(a, p.at) && a.b.time < p.until - 1e-6;
/** 묶이지도 잠식되지도 않는 것 */
const rock = (a: ArenaState, t: UnitState): boolean => { const k = kindOf(a, t); return k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor'; };
const make = (a: ArenaState, h: HeroSt, kind: RelicKind, pos: Vec2, r: number, dmg: number, dir: number, from: Vec2, late: number, sec: number): Relic => {
  const now = a.b.time, e: Relic = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, r, dmg, from: { ...from }, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, hits: [], tally: null, spots: [] };
  a.relics.push(e); return e;
};
const mark = (p: Relic, at: number, q: Vec2): void => { if (p.hits.length > 23) p.hits.shift(); p.hits.push({ at, x: q.x, y: q.y }); };
/** 시들게 한다 (쓰러뜨린 것이 아니다) */
const wither = (u: UnitState): void => { u.hp = 0; };
const ctlOf = (side: Side) => (side === 'player' ? 'allyAI' as const : 'enemyAI' as const);

/* ───────────── 에코 ───────────── */

/** 모은 넋만큼 스킬이 세진다 */
export const soulPower = (h: HeroSt): number => 1 + SOUL.dmg * h.relic.souls;
const TEAL = '#9fe0d0';
unitById.set('ech_ghost', { ...unitById.get('sel_broodling')!, id: 'ech_ghost', name: '에코의 망령', lifetime: undefined, projectile: { style: 'bullet', speed: 0, color: '#b8fff0' } });
unitById.set('grt_titan', { ...unitById.get('sel_broodling')!, id: 'grt_titan', name: '고철 거인', lifetime: undefined, projectile: { style: 'bullet', speed: 0, color: '#ffb347' } });
/** 이 영웅이 일으킨 망령이나 거인 (먼저 일어선 순) */
export const raisedOf = (a: ArenaState, h: HeroSt): UnitState[] => a.b.units.filter((u) => u.hp > 0 && a.info.get(u.uid)?.hero === h.id && !!a.info.get(u.uid)?.raised);
/** 아직 일어서는 중이라 움직이지 못하나 */
export const rising = (a: ArenaState, i: UnitInfo): boolean => !!i.raised && a.b.time < i.raised.at + (i.raised.kind === 'ghost' ? RAISE.rise : TITAN.rise);
/** 칠 적이 없을 때 망령과 거인이 따라다닐 영웅 */
export const lordOf = (a: ArenaState, i: UnitInfo): UnitState | null => (i.raised && i.hero !== null ? bodyOf(a, a.heroes[i.hero]) : null);
function ghostUp(a: ArenaState, h: HeroSt, at: Vec2, dmg: number, dir: number): UnitState {
  const mine = raisedOf(a, h); for (let k = 0; k <= mine.length - RAISE.max; k++) wither(mine[k]);
  const u = addUnit(a, 'ech_ghost', h.side, ctlOf(h.side), at, { kind: 'larva', hero: h.id, armor: RAISE.armor, xp: 0, gold: 0, splash: 0, raised: { kind: 'ghost', at: a.b.time } }, { hp: flat(h, RAISE.hp + RAISE.hpUp * powLv(h)), atk: dmg, cd: RAISE.cd, range: RAISE.range, speed: RAISE.speed, body: RAISE.body });
  u.expireAt = a.b.time + RAISE.sec; u.facing = u.turretAngle = dir; u.cooldown = RAISE.rise; return u;
}
/** 행렬의 맨 앞줄이 떠난 자리에서 나아간 거리 */
export const marchFront = (a: ArenaState, p: Relic): number => MARCHING.ahead + (p.r - MARCHING.ahead) * Math.max(0, Math.min(1, (a.b.time - p.at) / MARCHING.sec));

/* ───────────── 에반 ───────────── */

/** 지금 쌓여 있는 잠식 */
export const blightOf = (a: ArenaState, t: UnitState): number => { const s = a.info.get(t.uid)?.blight; return s && a.b.time < s.at + BLIGHT.sec ? s.n : 0; };
/** 잠식이 가득 차 더 아프게 다치나 */
export const ripe = (a: ArenaState, t: UnitState): boolean => blightOf(a, t) >= BLIGHT.max;
export function infect(a: ArenaState, h: HeroSt, t: UnitState, n: number): void {
  const i = a.info.get(t.uid); if (!i || n <= 0 || t.hp <= 0 || rock(a, t) || guarded(a, t)) return; const now = a.b.time, s = i.blight, had = s && s.by === h.id && now < s.at + BLIGHT.sec ? s.n : 0, to = Math.min(BLIGHT.max, had + n);
  i.blight = { n: to, at: now, by: h.id, grew: to > had ? now : s?.grew ?? now }; if (to >= BLIGHT.max && had < BLIGHT.max) { emit(a.b, 'spark', t.pos, '#ffb060', { count: 8, speed: 130, life: 0.35, size: 2.4 }); sound(a.b, 'shotShard', t.pos); }
}
/** 에반의 평타가 맞았다 */
export function tainted(a: ArenaState, h: HeroSt, t: UnitState): void { if (h.def.key === 'evan') infect(a, h, t, 1); }
/** 엄호 사격 중인가 (그동안 평타를 따로 쏘지 않는다) */
export const covering = (a: ArenaState, h: HeroSt): boolean => h.def.key === 'evan' && a.relics.some((p) => p.hero === h.id && p.kind === 'cover' && !p.gone && a.b.time < p.until);
/** 부채꼴 안에서 이번 발이 맞힐 적: 영웅을 먼저, 그다음은 총구가 향한 쪽에 가까운 적 */
function shotAt(a: ArenaState, p: Relic, w: number, half: number): UnitState | null {
  let best: UnitState | null = null, top = Infinity;
  for (const t of preyOf(a, p.side)) {
    if (guarded(a, t) || inSky(a, t) || !seen(a, p.side, t) || kindOf(a, t) === 'beast' && a.info.get(t.uid)?.rage == null) continue; const l = dist(t.pos, p.pos); if (l > p.r + t.radius) continue;
    const x = Math.atan2(t.pos.y - p.pos.y, t.pos.x - p.pos.x), off = Math.abs(Math.atan2(Math.sin(x - p.dir), Math.cos(x - p.dir))); if (l > t.radius + 14 && off > half + Math.asin(Math.min(1, t.radius / l))) continue;
    const q = Math.abs(Math.atan2(Math.sin(x - w), Math.cos(x - w))) + (kindOf(a, t) === 'hero' ? 0 : 10) + (rock(a, t) ? 10 : 0) + l * 1e-4; if (q < top) { top = q; best = t; }
  }
  return best;
}

/* ───────────── 그리트 ───────────── */

export const scrapsOf = (a: ArenaState, h: HeroSt): Scrap[] => a.scraps.filter((s) => s.hero === h.id && !s.taken && a.b.time < s.until);
/** 덧댄 고철이 보태는 방어력 */
export const plateArmor = (h: HeroSt): number => SCRAP.armor * h.relic.plates;
export function dropScrap(a: ArenaState, h: HeroSt, at: Vec2, from: Vec2): void {
  const now = a.b.time, pos = openSpot(at, from); a.scraps.push({ id: a.b.nextId++, hero: h.id, pos, from: { ...from }, at: now, until: now + SCRAP.keep, taken: 0 });
  const mine = scrapsOf(a, h); if (mine.length > SCRAP.lay) mine[0].until = Math.min(mine[0].until, now);
}
function pickUp(a: ArenaState, h: HeroSt, u: UnitState, s: Scrap): void {
  const now = a.b.time; s.taken = now; s.until = now + 0.4; heal(a, u, u.stats.maxHp * SCRAP.heal); h.relic.plates = Math.min(SCRAP.max, h.relic.plates + 1); h.relic.plateUntil = now + SCRAP.sec; refreshHero(a, h);
}
/** 맞은 갑옷에서 고철이 떨어진다 */
export function chipped(a: ArenaState, h: HeroSt, t: UnitState, dmg: number): void {
  if (h.def.key !== 'grit' || dmg < 1 || t.hp <= 0 || !due(a, h.relic.chipAt)) return; h.relic.chipAt = a.b.time + SCRAP.every;
  const w = rand(a.b) * Math.PI * 2; dropScrap(a, h, { x: t.pos.x + Math.cos(w) * 78, y: t.pos.y + Math.sin(w) * 78 }, t.pos); emit(a.b, 'spark', t.pos, '#ffcf8a', { count: 5, speed: 150, life: 0.3, size: 2.2 });
}
/** 컴퓨터 그리트: 싸우러 가는 길에서 벗어나지 않을 만큼 가까운 고철을 주우러 간다 */
export function rummage(a: ArenaState, h: HeroSt, u: UnitState): void {
  if (h.def.key !== 'grit' || h.brain.mode === 'retreat' || h.recallAt || h.relic.plates >= SCRAP.max && u.hp > u.stats.maxHp * 0.95) return; let best: Scrap | null = null, top = 150;
  // 적 영웅과 맞붙은 동안에는 주먹이 닿는 자리를 떠나야 주울 수 있는 고철은 두고 싸운다
  const foe = h.attack && h.focus !== null ? unitOf(a, h.focus) : null, tie = foe && kindOf(a, foe) === 'hero' ? foe : null, reach = tie ? u.stats.attackRange + tie.radius + u.radius * 2 + SCRAP.pick : 0;
  for (const s of a.scraps) { if (s.hero !== h.id || s.taken || !due(a, s.at + SCRAP.land) || tie && dist(s.pos, tie.pos) > reach) continue; const d = dist(s.pos, u.pos); if (d < top) { top = d; best = s; } }
  if (!best || towersOf(a, h.side === 'player' ? 'enemy' : 'player').some((t) => d2(t.pos, best!.pos) < (t.stats.attackRange + 30) ** 2)) return;
  h.move = { x: (best.pos.x - u.pos.x) / (top || 1), y: (best.pos.y - u.pos.y) / (top || 1) };
}
/** 거인의 쇠망치가 땅을 찍는다: 앞쪽 둥근 자리의 적이 모두 다친다 */
export function stomp(a: ArenaState, u: UnitState, dmg: number): void {
  const i = a.info.get(u.uid)!, h = a.heroes[i.hero!], at = { x: u.pos.x + Math.cos(u.facing) * TITAN.reach, y: u.pos.y + Math.sin(u.facing) * TITAN.reach };
  blast(a, u.side, at, TITAN.r, dmg, { hero: h.id, uid: u.uid }); make(a, h, 'stomp', at, TITAN.r, 0, u.facing, u.pos, 0, 0.02); a.b.shake = Math.max(a.b.shake, 0.32); sound(a.b, 'boomSmall', at); sound(a.b, 'slam', at);
}

/* ───────────── 쓰러진 자리 ───────────── */

/** 누가 쓰러졌다: 넋과 고철이 남고, 폭풍 안의 잠식은 옮겨 간다 (rules 의 fell 이 맨 먼저 부른다) */
export function relicFell(a: ArenaState, t: UnitState, i: UnitInfo): void {
  const now = a.b.time, k = i.kind, troop = k === 'melee' || k === 'ranged' || k === 'siege';
  const s = i.blight; if (s && !s.spent && now < s.at + BLIGHT.sec) {
    const h = a.heroes[s.by], p = a.relics.find((q) => q.hero === s.by && q.kind === 'storm' && working(a, q)); i.blight = undefined;
    if (p && d2(p.pos, t.pos) <= (p.r + t.radius) ** 2) for (const v of [...preyOf(a, p.side)]) if (v !== t && !rock(a, v) && d2(v.pos, t.pos) <= (SPORES.hop + v.radius) ** 2) { infect(a, h, v, s.n); make(a, h, 'hop', v.pos, 20, 0, 0, t.pos, 0, 0.5).n = s.n; }
  }
  if (i.thrall || !troop && k !== 'beast' && k !== 'hero' && k !== 'tower') return;
  for (const h of a.heroes) {
    const u = bodyOf(a, h); if (!u || u === t) continue;
    if (h.def.key === 'echo' && k !== 'tower' && (k === 'beast' || t.side !== h.side) && d2(u.pos, t.pos) <= SOUL.r ** 2) for (let n = 0; n < (k === 'hero' ? SOUL.hero : SOUL.small); n++) if (h.relic.souls + h.relic.flying.length < SOUL.max) h.relic.flying.push({ at: now + n * 0.12, from: { ...t.pos } });
    if (h.def.key === 'grit' && (troop && d2(u.pos, t.pos) <= SCRAP.troop ** 2 || k === 'tower' && d2(u.pos, t.pos) <= SCRAP.tower ** 2)) for (let n = 0; n < (troop ? 1 : SCRAP.pile); n++) { const w = rand(a.b) * Math.PI * 2, l = troop ? 14 : t.radius + 34; dropScrap(a, h, { x: t.pos.x + Math.cos(w) * l, y: t.pos.y + Math.sin(w) * l }, t.pos); }
  }
}

/* ───────────── 스킬 ───────────── */

/** 이 파일의 스킬이면 쓰고 true. mul 은 레벨과 아이템까지 셈한 스킬의 세기 */
export function useRelic(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number, mul: number): boolean {
  const put = (kind: RelicKind, pos: Vec2, r: number, late: number, sec: number, dmg = D): Relic => make(a, h, kind, pos, r, dmg, dir, u.pos, late, sec);
  switch (sk.id) {
    case 'wail': put('wail', p, sk.size, WAIL.late, WAIL.every * sk.hits!); return true;
    case 'soulcall': put('call', u.pos, sk.range, CALL.late, sk.range / CALL.speed).tally = new Map(); return true;
    case 'raisedead': put('raise', u.pos, sk.size, RAISE.late, 0.02); return true;
    case 'procession': put('march', u.pos, sk.range, MARCHING.late, MARCHING.sec).tally = new Map(); return true;
    case 'sporenade': put('nade', p, sk.size, NADE.late + NADE.fly, NADE.sec + 0.02); return true;
    case 'coverfire': put('cover', u.pos, sk.range, 0, COVER_FIRE.sec); return true;
    case 'crystalchain': put('chain', u.pos, sk.range, CHAIN.late, 0.02); return true;
    case 'sporestorm': put('storm', u.pos, sk.size, SPORES.late, SPORES.sec); return true;
    case 'junkfall': {
      const e = put('junk', p, sk.size, JUNK.late + JUNK.fly, JUNK.every * (sk.hits! - 1) + 0.02), w = rand(a.b) * Math.PI * 2;
      for (let k = 0; k < sk.hits!; k++) { const l = k ? sk.size - JUNK.r : 0, x = w + k * Math.PI * 0.8; e.spots.push({ x: p.x + Math.cos(x) * l, y: p.y + Math.sin(x) * l }); } return true;
    }
    case 'scrapspin': put('spin', u.pos, sk.size, SPINNING.at[0], SPINNING.at[1] - SPINNING.at[0] + 0.02); return true;
    case 'reassemble': put('plate', u.pos, sk.size, REBUILD.late, REBUILD.sec).n = Math.round(REBUILD.hp * mul); return true;
    case 'scraptitan': put('titan', openSpot(p, u.pos), sk.size, TITAN.late, TITAN.rise + 0.02); return true;
  }
  return false;
}
/** 쓰러지거나 자리를 새로 잡으면 이 영웅의 넋과 고철, 일으켜 세운 것이 모두 사라진다 */
export function clearRelic(a: ArenaState, h: HeroSt): void {
  const now = a.b.time; for (const p of a.relics) if (p.hero === h.id && !p.gone && now < p.until) p.gone = now;
  for (const s of a.scraps) if (s.hero === h.id) s.until = Math.min(s.until, now); for (const u of raisedOf(a, h)) wither(u);
  const i = h.uid === null ? undefined : a.info.get(h.uid); if (i?.cocoon?.plate) i.cocoon = undefined; h.relic = newRelic(); refreshHero(a, h);
}
/** 몸에 쌓인 잠식과, 이 영웅이 남에게 쌓은 잠식을 씻는다 (연습 판에서 자리를 되돌릴 때) */
export function unblight(a: ArenaState, u: UnitState): void { const h = a.info.get(u.uid)?.kind === 'hero' ? a.info.get(u.uid)!.hero : null; for (const v of a.b.units) { const i = a.info.get(v.uid); if (i?.blight && (v === u || i.blight.by === h)) i.blight = undefined; } }

/** 물리 한 번마다 */
export function tickRelic(a: ArenaState): void {
  const b = a.b, now = b.time;
  for (const h of acts(a.heroes)) {
    const u = bodyOf(a, h), R = h.relic; if (a.winner || !u) continue;
    if (R.flying.length) for (const s of R.flying.filter((x) => due(a, x.at + SOUL.fly))) { R.flying.splice(R.flying.indexOf(s), 1); R.souls = Math.min(SOUL.max, R.souls + 1); R.soulAt = now; emit(b, 'ember', u.pos, TEAL, { count: 3, speed: 50, life: 0.5, size: 2 }); }
    if (h.def.key !== 'grit') continue;
    if (R.plates && due(a, R.plateUntil)) { R.plates = 0; refreshHero(a, h); }
    for (const s of a.scraps) if (s.hero === h.id && !s.taken && due(a, s.at + SCRAP.land) && now < s.until && d2(s.pos, u.pos) <= (SCRAP.pick + u.radius) ** 2) { pickUp(a, h, u, s); sound(b, 'shotShard', u.pos); }
  }
  if (a.winner) for (const h of a.heroes) if (raisedOf(a, h).length || a.scraps.some((s) => s.hero === h.id && !s.taken && now < s.until)) clearRelic(a, h);
  if (a.scraps.length) a.scraps = a.scraps.filter((s) => now < s.until + (s.taken ? 0 : 0.5));
  if (!a.relics.length) return;
  for (const p of by([...a.relics])) {
    if (a.winner && !p.gone && now < p.until) p.gone = now; if (p.gone) continue; const h = a.heroes[p.hero], u = bodyOf(a, h), from: HitFrom = { hero: p.hero, uid: h.uid };
    if (u && (p.kind === 'storm' || p.kind === 'cover' || p.kind === 'spin' || p.kind === 'plate' || p.kind === 'raise' || p.kind === 'chain')) { p.pos.x = u.pos.x; p.pos.y = u.pos.y; }
    if (p.kind === 'cover' && u && now < p.until) u.facing = u.turretAngle = p.dir;
    if (!due(a, p.at)) continue;
    switch (p.kind) {
      case 'wail': { const N = h.def.skills[0].hits!; if (now < p.until) for (const t of preyOf(a, p.side)) if (d2(t.pos, p.pos) <= (p.r + t.radius) ** 2 && !guarded(a, t)) slow(a, t, WAIL.slow, 0.3); while (p.n < N && due(a, p.at + p.n * WAIL.every)) { p.n++; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => mark(p, now, t.pos)); } break; }
      case 'call': {
        const s = Math.min(p.r, (now - p.at) * CALL.speed), cx = Math.cos(p.dir), cy = Math.sin(p.dir);
        for (const t of [...preyOf(a, p.side)]) {
          const x = t.pos.x - p.from.x, y = t.pos.y - p.from.y, al = x * cx + y * cy, off = y * cx - x * cy; if (al > s + t.radius || al < -t.radius) continue;
          let c = p.tally!.get(t.uid); if (c && c.n >= h.def.skills[1].hits!) continue; const lanes = [0, 1, -1].filter((k) => Math.abs(off - k * CALL.gap) <= CALL.r + t.radius).length, most = Math.min(h.def.skills[1].hits!, lanes); if (!most || c && c.n >= most || c && now < c.at + 0.06) continue;
          if (!c) p.tally!.set(t.uid, c = { n: 0, at: 0 }); c.n++; c.at = now; mark(p, now, t.pos); hurt(a, t, p.dmg, from);
        }
        break;
      }
      case 'raise': if (!p.n && u) {
        const R = h.relic, n = Math.max(1, Math.min(RAISE.cost, R.souls)); R.souls = Math.max(0, R.souls - n); p.n = n;
        for (let k = 0; k < n; k++) { const w = p.dir + (k - (n - 1) / 2) * 0.95, at = openSpot({ x: u.pos.x + Math.cos(w) * 52, y: u.pos.y + Math.sin(w) * 52 }, u.pos); p.spots.push(at); ghostUp(a, h, at, p.dmg, w); }
      } break;
      case 'march': {
        if (!p.n) { p.n = 1; b.shake = Math.max(b.shake, 0.4); sound(b, 'drum', p.pos); }
        const f = marchFront(a, p), cx = Math.cos(p.dir), cy = Math.sin(p.dir), half = h.def.skills[3].size / 2, most = h.def.skills[3].hits!, mid = f - MARCHING.length / 2; p.pos.x = p.from.x + cx * mid; p.pos.y = p.from.y + cy * mid; if (now >= p.until) break;
        for (const t of [...preyOf(a, p.side)]) {
          const x = t.pos.x - p.from.x, y = t.pos.y - p.from.y, al = x * cx + y * cy, off = Math.abs(y * cx - x * cy); if (al > f + t.radius || al < f - MARCHING.length - t.radius || off > half + t.radius || guarded(a, t)) continue;
          let c = p.tally!.get(t.uid); slow(a, t, MARCHING.slow, MARCHING.slowFor); if (c && (c.n >= most || now < c.at + MARCHING.gap - 1e-6)) continue; if (!c) p.tally!.set(t.uid, c = { n: 0, at: 0 }); c.n++; c.at = now; mark(p, now, t.pos); hurt(a, t, p.dmg, from);
        }
        break;
      }
      case 'nade':
        if (!p.n) { p.n = 1; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => infect(a, h, t, NADE.stacks)); b.shake = Math.max(b.shake, h.me ? 0.25 : 0.1); sound(b, 'boomSmall', p.pos); }
        for (const t of preyOf(a, p.side)) if (now < p.until && d2(t.pos, p.pos) <= (p.r + t.radius) ** 2 && !guarded(a, t)) slow(a, t, NADE.slow, NADE.slowFor);
        while (p.n <= NADE.sec / NADE.every && due(a, p.at + p.n * NADE.every)) { p.n++; for (const t of [...preyOf(a, p.side)]) if (d2(t.pos, p.pos) <= (p.r + t.radius) ** 2) infect(a, h, t, 1); }
        break;
      case 'cover': while (u && p.n < COVER_AT.length && due(a, p.born + COVER_AT[p.n])) {
        const w = p.dir + COVER_FIRE.sweep * (1 - 2 * p.n / (COVER_AT.length - 1)), t = shotAt(a, p, w, h.def.skills[1].size * Math.PI / 180); p.n++; a.info.get(u.uid)!.shownUntil = now + 1.5; u.muzzleFlash = 0.06; sound(b, 'shotHeavy', u.pos);
        mark(p, now, t ? t.pos : { x: p.pos.x + Math.cos(w) * p.r, y: p.pos.y + Math.sin(w) * p.r }); if (t) { hurt(a, t, p.dmg, from); infect(a, h, t, 1); }
      } break;
      case 'chain': if (!p.n && u) {
        p.n = 1; const hosts = [...preyOf(a, p.side)].filter((t) => !guarded(a, t) && d2(t.pos, p.pos) <= (p.r + t.radius) ** 2 && blightOf(a, t) > 0 && a.info.get(t.uid)!.blight!.by === h.id).map((t) => ({ t, at: { ...t.pos }, n: blightOf(a, t) }));
        for (const e of hosts) { const i = a.info.get(e.t.uid); if (!i?.blight) continue; i.blight.spent = true; hurt(a, e.t, p.dmg * e.n, from); i.blight = undefined; make(a, h, 'burst', e.at, 40, 0, 0, u.pos, 0, 0.9).n = e.n; }
        for (const e of hosts) for (const v of [...preyOf(a, p.side)]) if (v !== e.t && !rock(a, v) && d2(v.pos, e.at) <= (CHAIN.near + v.radius) ** 2) { const n = Math.ceil(e.n * CHAIN.share); infect(a, h, v, n); make(a, h, 'hop', v.pos, 20, 0, 0, e.at, 0, 0.5).n = n; }
        if (hosts.length) { b.shake = Math.max(b.shake, h.me ? 0.35 : 0.15); sound(b, 'shotShard', hosts[0].at); }
      } break;
      case 'storm': { const N = h.def.skills[3].hits!; if (!p.n) b.shake = Math.max(b.shake, 0.4); while (p.n < N && due(a, p.at + p.n * SPORES.sec / N)) { p.n++; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { infect(a, h, t, 1); mark(p, now, t.pos); }); } break; }
      case 'junk': while (p.n < p.spots.length && due(a, p.at + p.n * JUNK.every)) { const q = p.spots[p.n++]; blast(a, p.side, q, JUNK.r, p.dmg, from); mark(p, now, q); dropScrap(a, h, q, q); b.shake = Math.max(b.shake, h.me ? 0.2 : 0.08); sound(b, 'slam', q); } break;
      case 'spin':
        while (p.n < 2 && due(a, p.born + SPINNING.at[p.n])) { const first = ++p.n === 1; let hit = 0; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { hit++; mark(p, now, t.pos); slow(a, t, SPINNING.slow, SPINNING.slowFor); if (first) (p.tally ??= new Map()).set(t.uid, { n: 0, at: now }); }); if (hit) { b.shake = Math.max(b.shake, 0.22); sound(b, 'slam', p.pos); } }
        // 첫 바퀴에 휩쓸린 적은 둘째 바퀴까지 안으로 끌려온다
        if (p.n === 1 && p.tally && u) for (const [uid, c] of p.tally) {
          const t = unitOf(a, uid); if (!t || t.hp <= 0 || !light(a, t)) continue; const l = dist(t.pos, u.pos), k = Math.min(SPINNING.pull / (SPINNING.at[1] - SPINNING.at[0]) * STEP, SPINNING.pull - c.n, l - SPINNING.rest); if (k <= 0) continue;
          const q = { x: t.pos.x + (u.pos.x - t.pos.x) / l * k, y: t.pos.y + (u.pos.y - t.pos.y) / l * k }; if (clearPath(q)) { t.pos = q; c.n += k; }
        }
        break;
      case 'plate': {
        const i = u && a.info.get(u.uid); if (!u || !i || p.tally) break; // tally 는 '이미 터졌다'는 표시
        if (p.spots.length === 0) {
          let n = 0; for (const s of scrapsOf(a, h)) if (d2(s.pos, u.pos) <= h.def.skills[2].range ** 2) { p.spots.push({ ...s.pos }); pickUp(a, h, u, s); n++; } if (!n) p.spots.push({ ...u.pos });
          const hp = p.n * (1 + REBUILD.each * n) * giftMul(a, u), c = cocoonOf(a, u); p.n = n; if (!c || c.hp < hp) i.cocoon = { hp, max: hp, at: now, until: now + REBUILD.sec, plate: true }; b.shake = Math.max(b.shake, h.me ? 0.2 : 0.08);
        }
        const c = cocoonOf(a, u); if (now < p.until - 1e-6 && c) break;
        p.until = Math.min(p.until, now); p.tally = new Map(); if (i.cocoon?.plate) i.cocoon = undefined; blast(a, p.side, u.pos, p.r, p.dmg, from); p.hits.push({ at: now, x: u.pos.x, y: u.pos.y }); b.shake = Math.max(b.shake, 0.35); sound(b, 'boomSmall', u.pos);
        break;
      }
      case 'titan':
        if (!p.n) { p.n = 1; for (const v of raisedOf(a, h)) wither(v); const v = addUnit(a, 'grt_titan', h.side, ctlOf(h.side), p.pos, { kind: 'larva', hero: h.id, armor: TITAN.armor, xp: 0, gold: 0, splash: 0, raised: { kind: 'giant', at: now } }, { hp: flat(h, TITAN.hp + TITAN.hpUp * powLv(h)), atk: p.dmg * TITAN.atk, cd: TITAN.cd, range: TITAN.range, speed: TITAN.speed, body: TITAN.body }); v.expireAt = now + TITAN.rise + TITAN.sec; v.facing = v.turretAngle = p.dir; v.cooldown = TITAN.rise + 0.2; }
        if (p.n === 1 && due(a, p.at + TITAN.rise)) { p.n = 2; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { mark(p, now, t.pos); stun(a, t, TITAN.stun); }); b.shake = Math.max(b.shake, 0.6); sound(b, 'boomBig', p.pos); }
        break;
    }
  }
  a.relics = a.relics.filter((p) => now < (p.gone || p.until) + FADE);
}
