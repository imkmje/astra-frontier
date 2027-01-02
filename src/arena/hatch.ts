/**
 * 마르타·볼코바·아르케의 규칙.
 * 마르타: 등 뒤 지키기, 문짝, 보호막과 도발, 탄을 막는 격벽, 쓰러지지 않는 자리. 볼코바: 드론의 덧붙는 탄, 표적 분석, 집결 구조체, 군집 폭풍. 아르케: 산성 비, 둥지와 점막, 새끼와 모체.
 * 땅에 남거나 곧 일어날 것은 a.hatch 에, 둥지는 병력(kind 'plant', info.nest)으로, 새끼와 모체는 병력(kind 'larva', info.pup)으로 둔다. 그림은 hatchfx.ts.
 * 세우고 낳은 것은 그 영웅이 쓰러지거나 판이 끝나면 모두 사라진다. 부숴도 골드와 경험치는 없다.
 */
import { isRisen } from './risen';
import { powLv } from './heroes';
import { shielded } from './trait';
import { art, by, acts } from './diary';
import { flat, vigor } from './grade';
import { unitById } from '../data/roster';
import { emit, sound } from '../engine/fx';
import { STEP } from '../engine/simulation';
import type { ProjectileState, Side, UnitState, Vec2 } from '../engine/types';
import type { ArenaSkill } from './heroes';
import { cocoonOf, openSpot } from './links';
import { shelled } from './dread';
import { push } from './moves';
import { addUnit, blast, bodyOf, boost, d2, dist, guarded, heal, hurt, inSky, kindOf, preyOf, seen, slow, stun, unitOf, type ArenaState, type HeroSt, type HitFrom, type UnitInfo } from './rules';

/** 내 뒤로: 마르타의 등 뒤 반원 안의 우리 영웅이 덜 다친다 */
export const BEHIND = { r: 200, taken: 0.12 };
/** 문짝 후려치기: 휘두르기가 닿는 때 · 밀쳐 내는 거리 · 기절 */
export const BASH = { late: 0.38, push: 85, stun: 0.6 };
export const CLOSE = { late: 0.3, sec: 4, hp: 180, near: 90, taunt: 1 };
/** 격벽: 마르타 앞 이만큼에 선다. half 는 스킬의 size 와 같다 */
export const WALL = { late: 0.45, sec: 6, ahead: 48, thick: 16, slow: 0.4, slowFor: 0.4, push: 110 };
export const HOLD = { late: 0.6, sec: 5, push: 90 };
/** 흩어진 몸: 평타 한 번에 함께 쏘는 드론 수와 한 발의 세기 */
export const PAIR = { n: 2, dmg: 0.2, gap: 0.08 };
export const OVERLOAD = { late: 0.5, slow: 0.35, sec: 1.5 };
export const SCAN = { late: 0.32, sec: 5, taken: 0.15 };
/** 집결: 드론이 떠나는 때 · 날아가 뭉치는 시간 · 버티는 시간 */
export const GATHER = { late: 0.55, fly: 0.45, sec: 8 };
export const STORM = { late: 0.6, sec: 6 };
export const CREEPING = { speed: 0.12, heal: 0.012 };
/** 산성 비: 뱉는 때 · 떨어지기까지 · 다음 방울까지 · 깎이는 방어력 · 깎인 채로 있는 시간 */
export const ACID = { late: 0.45, fly: 0.35, every: 0.4, armor: 0.3, sec: 3 };
export const NEST = { late: 0.5, fly: 0.3, sec: 16, max: 2, every: 4, brood: 4, hp: 370, hpUp: 53, armor: 20, body: 16 };
export const BROOD = { sec: 14, hp: 135, hpUp: 20, armor: 8, cd: 0.85, range: 30, speed: 152, body: 8 };
export const HIVE = { late: 0.35, sec: 5, aspd: 0.3, taken: 0.15 };
export const MOTHER = { late: 0.7, sec: 12, nestHp: 800, nestUp: 100, hp: 900, hpUp: 125, armor: 32, atk: 0.75, cd: 1.5, range: 58, speed: 112, body: 22, late2: 0.45, reach: 62, r: 72 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const LINGER = 1.6;

export type HatchKind = 'bash' | 'close' | 'wall' | 'hold' | 'over' | 'scan' | 'swarm' | 'storm' | 'acid' | 'sow' | 'hum' | 'birth' | 'slam';
export interface Hatch {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: HatchKind; hero: number; side: Side; pos: Vec2; r: number; dmg: number; from: Vec2; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수 */ n: number; /** 갑자기 치워진 때 */ gone: number;
  /** 막은 탄이나 맞힌 적: 때와 자리 (그림만) */ hits: Array<{ at: number; x: number; y: number }>; /** 분석한 적, 구조체가 겨눈 적 */ mark: number | null; /** 구조체가 바라보는 쪽 · 다음에 쏠 수 있는 때 */ aim: number; next: number;
}
export interface Nest { owner: number; at: number; until: number; r: number; giant: boolean; /** 다음 새끼가 나오는 때 */ next: number; /** 새끼의 공격력 */ dmg: number; /** 막 낳은 때 */ laid: number }
export interface HeroHatch { /** 드론이 곧 쏠 탄 */ volley: Array<{ at: number; target: number; dmg: number; side: number }>; /** 군체 의식이 끝나는 때 */ humUntil: number }
export const newHatch = (): HeroHatch => ({ volley: [], humUntil: 0 });

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
/** 지금 효과를 내고 있나 */
export const active = (a: ArenaState, p: Hatch): boolean => !p.gone && due(a, p.at) && a.b.time < p.until - 1e-6;
const live = (a: ArenaState, h: HeroSt, k: HatchKind): Hatch | null => a.hatch.find((p) => p.hero === h.id && p.kind === k && active(a, p)) ?? null;
/** 묶이거나 끌려가지 않는 것 */
const rock = (a: ArenaState, t: UnitState): boolean => { const k = kindOf(a, t); return k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor'; };
/** 잠든 괴수 */
const asleep = (a: ArenaState, t: UnitState): boolean => kindOf(a, t) === 'beast' && a.info.get(t.uid)?.rage == null;

/* ───────────── 마르타 ───────────── */

/** 이 영웅을 등 뒤에 둔 마르타가 있나 (마르타 자신은 아니다) */
export function behind(a: ArenaState, who: HeroSt, t: UnitState): boolean {
  for (const h of a.heroes) { if (h === who || h.def.key !== 'marta' || h.side !== who.side) continue; const m = bodyOf(a, h); if (m && d2(m.pos, t.pos) <= BEHIND.r ** 2 && (t.pos.x - m.pos.x) * Math.cos(m.facing) + (t.pos.y - m.pos.y) * Math.sin(m.facing) < 0) return true; }
  return false;
}
/** 열하루째의 자리 안에 있어 쓰러지지 않나 */
export const upheld = (a: ArenaState, t: UnitState): boolean => a.hatch.some((p) => p.kind === 'hold' && p.side === t.side && active(a, p) && d2(p.pos, t.pos) <= p.r ** 2);
/** 이 적을 붙들어 둔 마르타 (도발). 없으면 null */
export function tauntOf(a: ArenaState, u: UnitState): UnitState | null {
  const s = a.info.get(u.uid)?.taunt; if (!s || a.b.time >= s.until) return null; const m = unitOf(a, s.by); return m && m.hp > 0 && !guarded(a, m) ? m : null;
}
export const taunted = (a: ArenaState, u: UnitState): boolean => !!tauntOf(a, u);
/** 도발: 잠시 m 만 공격하게 한다. 건물과 잠든 괴수, 큰 괴수, 일어선 거수는 듣지 않는다 (마르타와 모스가 쓴다) */
export function taunt(a: ArenaState, m: UnitState, t: UnitState, sec = CLOSE.taunt): void {
  const i = a.info.get(t.uid), k = kindOf(a, t); if (!i || isRisen(i) || rock(a, t) || guarded(a, t) || inSky(a, t) || asleep(a, t) || k === 'beast' && t.radius > 30) return;
  if (i.hero !== null && k === 'hero') { const h = a.heroes[i.hero]; if (shelled(h)) return; h.recallAt = 0; }
  i.taunt = { by: m.uid, until: a.b.time + sec * vigor() }; t.targetUid = m.uid; if (k === 'beast') i.rage = m.uid;
}
/** 격벽에서 본 자리: [앞으로 나온 거리, 옆으로 벗어난 거리] */
export const wallAt = (p: Hatch, q: Vec2): [number, number] => { const c = Math.cos(p.dir), s = Math.sin(p.dir), x = q.x - p.pos.x, y = q.y - p.pos.y; return [x * c + y * s, y * c - x * s]; };
/** 이 영웅의 격벽이 서 있나 (그동안 손에 문짝이 없다) */
export const wallOf = (a: ArenaState, h: HeroSt): Hatch | null => live(a, h, 'wall');
/** 앞에서 격벽을 가로지르는 탄을 막는다. 포탑과 본진의 불덩이는 막지 못한다 */
export function wallStops(a: ArenaState, p: ProjectileState, to: Vec2): boolean {
  if (!a.hatch.length) return false; const k = a.info.get(p.ownerUid)?.kind; if (k === 'tower' || k === 'core') return false; let from: Vec2 | null = null;
  for (const w of a.hatch) {
    if (w.kind !== 'wall' || w.side === p.side || !active(a, w)) continue; from ??= p.trail.length ? p.pos : unitOf(a, p.ownerUid)?.pos ?? p.pos;
    const [f0, l0] = wallAt(w, from), [f1, l1] = wallAt(w, to); if (f0 <= 0 || f1 > 0) continue; const v = f0 / (f0 - f1), l = l0 + (l1 - l0) * v; if (Math.abs(l) > w.r) continue;
    p.pos = { x: from.x + (to.x - from.x) * v, y: from.y + (to.y - from.y) * v }; p.target = { ...p.pos }; p.impacted = true; p.progress = 1; if (w.hits.length > 7) w.hits.shift(); w.hits.push({ at: a.b.time, x: p.pos.x, y: p.pos.y });
    emit(a.b, 'spark', p.pos, '#ffd9a0', { count: 6, speed: 130, life: 0.3, size: 2.4, dir: w.dir, spread: 1.4 }); sound(a.b, 'shotShard', p.pos); return true;
  }
  return false;
}

/* ───────────── 볼코바 ───────────── */

/** 드론이 곁을 떠나 있나 (집결하러 날아가는 때부터 구조체가 풀릴 때까지) */
export const dronesAway = (a: ArenaState, h: HeroSt): boolean => a.hatch.some((p) => p.hero === h.id && p.kind === 'swarm' && !p.gone && due(a, p.born + GATHER.late) && a.b.time < p.until);
export const scanned = (a: ArenaState, t: UnitState): boolean => a.b.time < (a.info.get(t.uid)?.scan?.until ?? 0);
/** extra: 평타에 딸려 나간 탄 (diary.ts) */
export type Shot = ProjectileState & { extra?: true };
/** 평타와 함께 드론 두 기가 쏜다 */
export function pairUp(a: ArenaState, h: HeroSt, t: UnitState, dmg: number): void {
  if (h.def.key !== 'volkova' || dronesAway(a, h)) return; for (let k = 0; k < PAIR.n; k++) h.hatch.volley.push({ at: a.b.time + PAIR.gap * (k + 1), target: t.uid, dmg: dmg * PAIR.dmg, side: k ? 1 : -1 });
}
function volleys(a: ArenaState, h: HeroSt, u: UnitState): void {
  const V = h.hatch.volley; if (!V.length) return; const b = a.b;
  for (const s of V) {
    if (!due(a, s.at)) continue; const t = unitOf(a, s.target); if (!t || guarded(a, t) || !seen(a, h.side, t)) continue;
    const w = Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x), from = { x: u.pos.x + Math.cos(w) * 6 - Math.sin(w) * 34 * s.side, y: u.pos.y + Math.sin(w) * 6 + Math.cos(w) * 34 * s.side };
    b.projectiles.push({ id: b.nextId++, ownerUid: u.uid, side: h.side, from, pos: { ...from }, target: { ...t.pos }, targetUid: t.uid, targetPointId: null, damage: s.dmg, siegeMultiplier: 1, def: { style: 'tracer', speed: 980, color: h.def.color, trailLength: 7 }, progress: 0, trail: [], impacted: false, fade: 0, extra: true } as Shot);
  }
  h.hatch.volley = V.filter((s) => !due(a, s.at));
}
/** 구조체가 쏠 적: 볼코바가 방금 친 적이 닿으면 그 적, 아니면 가장 가까운 적 */
function preyNear(a: ArenaState, p: Hatch, h: HeroSt): UnitState | null {
  const good = (t: UnitState | null): t is UnitState => !!t && t.side !== p.side && t.hp > 0 && d2(t.pos, p.pos) <= (p.r + t.radius) ** 2 && !guarded(a, t) && !inSky(a, t) && seen(a, p.side, t) && !asleep(a, t);
  const o = bodyOf(a, h), his = o && (a.info.get(o.uid)?.shownUntil ?? 0) > a.b.time ? unitOf(a, o.targetUid) : null; if (good(his)) return his;
  let best: UnitState | null = null, top = Infinity; for (const t of preyOf(a, p.side)) { if (!good(t)) continue; const k = kindOf(a, t), q = dist(t.pos, p.pos) + (k === 'tower' || k === 'core' ? 1000 : k === 'husk' || k === 'plant' ? 400 : 0); if (q < top) { top = q; best = t; } } return best;
}

/* ───────────── 아르케 ───────────── */

unitById.set('arh_brood', { ...unitById.get('sel_broodling')!, id: 'arh_brood', name: '새끼', lifetime: undefined, projectile: { style: 'bullet', speed: 0, color: '#d6f07a' } });
unitById.set('arh_matron', { ...unitById.get('sel_broodling')!, id: 'arh_matron', name: '모체', lifetime: undefined, projectile: { style: 'bullet', speed: 0, color: '#d6f07a' } });
unitById.set('arh_nest', { ...unitById.get('sel_broodling')!, id: 'arh_nest', name: '산란 둥지', lifetime: undefined, projectile: { style: 'bullet', speed: 0, color: '#d6f07a' } });
const GOO = '#c8e86a';
/** 이 아르케의 둥지 (먼저 심은 순) · 새끼와 모체 */
export const nestsOf = (a: ArenaState, h: HeroSt): UnitState[] => a.nests.filter((u) => u.hp > 0 && a.info.get(u.uid)?.nest?.owner === h.id);
export const pupsOf = (a: ArenaState, h: HeroSt): UnitState[] => a.b.units.filter((u) => u.hp > 0 && u.side === h.side && a.info.get(u.uid)?.hero === h.id && !!a.info.get(u.uid)?.pup);
/** 우리 점막을 밟고 섰나 */
export const creeping = (a: ArenaState, u: UnitState): boolean => a.nests.some((n) => { const s = n.hp > 0 && n.side === u.side ? a.info.get(n.uid)?.nest : undefined; return !!s && d2(n.pos, u.pos) <= s.r ** 2; });
/** 군체 의식이 켜진 아르케의 새끼인가 */
export const hummed = (a: ArenaState, i: UnitInfo): boolean => !!i.pup && i.hero !== null && a.b.time < a.heroes[i.hero].hatch.humUntil;
/** 시들게 한다 (쓰러뜨린 것이 아니다) */
const wither = (a: ArenaState, u: UnitState): void => { u.hp = 0; emit(a.b, 'smoke', u.pos, '#5d6640', { count: 5, speed: 40, life: 0.9, size: 8, drag: 2 }); };
const ctlOf = (side: Side) => (side === 'player' ? 'allyAI' as const : 'enemyAI' as const);
export function plantNest(a: ArenaState, h: HeroSt, at: Vec2, r: number, dmg: number, giant: boolean): UnitState {
  if (!giant) { const mine = nestsOf(a, h).filter((u) => !a.info.get(u.uid)!.nest!.giant); for (let k = 0; k <= mine.length - NEST.max; k++) wither(a, mine[k]); }
  const now = a.b.time, sec = giant ? MOTHER.sec : NEST.sec, hp = flat(h, giant ? MOTHER.nestHp + MOTHER.nestUp * powLv(h) : NEST.hp + NEST.hpUp * powLv(h));
  const u = addUnit(a, 'arh_nest', h.side, h.side === 'player' ? 'defense' : 'enemyAI', at, { kind: 'plant', hero: h.id, armor: NEST.armor, xp: 0, gold: 0, splash: 0, nest: { owner: h.id, at: now, until: now + sec, r, giant, next: giant ? Infinity : now + 0.6, dmg, laid: -9 } }, { hp, atk: 0, cd: 9, range: 0, speed: 0, body: giant ? NEST.body * 1.9 : NEST.body });
  u.facing = u.turretAngle = h.side === 'player' ? 0 : Math.PI; a.nests.push(u); return u;
}
function pup(a: ArenaState, h: HeroSt, kind: 'brood' | 'matron', at: Vec2, nest: number, atk: number, sec: number): UnitState {
  const B = kind === 'brood' ? BROOD : MOTHER, u = addUnit(a, kind === 'brood' ? 'arh_brood' : 'arh_matron', h.side, ctlOf(h.side), at, { kind: 'larva', hero: h.id, armor: B.armor, xp: 0, gold: 0, splash: 0, pup: { kind, nest } }, { hp: flat(h, B.hp + B.hpUp * powLv(h)), atk, cd: B.cd, range: B.range, speed: B.speed, body: B.body });
  u.expireAt = a.b.time + sec; u.facing = u.turretAngle = h.side === 'player' ? 0 : Math.PI; u.cooldown = 0.5; return u;
}
/** 둥지의 한 걸음: 때가 되면 새끼를 낳고, 다 되면 시든다 */
export function nestStep(a: ArenaState, u: UnitState, i: UnitInfo): void {
  const s = i.nest; if (!s) return; u.vel.x = u.vel.y = 0; if (a.winner) return; if (due(a, s.until)) { wither(a, u); return; }
  if (!due(a, s.next)) return; s.next += NEST.every; let n = 0; for (const v of a.b.units) if (v.hp > 0 && a.info.get(v.uid)?.pup?.nest === u.uid) n++; if (n >= NEST.brood) return;
  const h = a.heroes[s.owner], w = i.nest!.laid < 0 ? u.facing : u.facing + (s.next * 1.7) % 6.28, at = openSpot({ x: u.pos.x + Math.cos(w) * 34, y: u.pos.y + Math.sin(w) * 34 }, u.pos); s.laid = a.b.time; pup(a, h, 'brood', at, u.uid, s.dmg, BROOD.sec); emit(a.b, 'debris', at, GOO, { count: 7, speed: 110, life: 0.5, size: 2.4 }); sound(a.b, 'toss', at);
}
/** 칠 적이 없을 때 새끼와 모체가 따라다닐 아르케 */
export const damOf = (a: ArenaState, i: UnitInfo): UnitState | null => (i.pup && i.hero !== null ? bodyOf(a, a.heroes[i.hero]) : null);
/** 모체의 두 낫이 땅을 찍는다: 앞쪽 둥근 자리의 적이 모두 다친다 */
export function slam(a: ArenaState, u: UnitState, dmg: number): void {
  const at = { x: u.pos.x + Math.cos(u.facing) * MOTHER.reach, y: u.pos.y + Math.sin(u.facing) * MOTHER.reach }; blast(a, u.side, at, MOTHER.r, dmg, { hero: a.info.get(u.uid)?.hero ?? null, uid: u.uid, basic: true });
  a.hatch.push({ id: a.b.nextId++, kind: 'slam', hero: a.info.get(u.uid)!.hero!, side: u.side, pos: at, r: MOTHER.r, dmg: 0, from: { ...u.pos }, dir: u.facing, born: a.b.time, at: a.b.time, until: a.b.time + 0.02, n: 1, gone: 0, hits: [], mark: null, aim: 0, next: 0 }); a.b.shake = Math.max(a.b.shake, 0.25); sound(a.b, 'boomSmall', at);
}

/* ───────────── 스킬 ───────────── */

/** 이 파일의 스킬이면 쓰고 true. mul 은 레벨과 아이템까지 셈한 스킬의 세기 */
export function useHatch(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number, mul: number): boolean {
  const now = a.b.time, put = (kind: HatchKind, pos: Vec2, r: number, late: number, sec: number, dmg = D): Hatch => { const e: Hatch = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, r, dmg, from: { ...u.pos }, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, hits: [], mark: null, aim: dir, next: now + late }; a.hatch.push(e); return e; };
  switch (sk.id) {
    case 'doorbash': put('bash', u.pos, sk.range, BASH.late, 0.02); return true;
    case 'closeup': put('close', u.pos, sk.size, CLOSE.late, 0.02, CLOSE.hp * mul); return true;
    case 'bulkhead': put('wall', { x: u.pos.x + Math.cos(dir) * WALL.ahead, y: u.pos.y + Math.sin(dir) * WALL.ahead }, sk.size, WALL.late, WALL.sec); return true;
    case 'eleventh': put('hold', u.pos, sk.size, HOLD.late, HOLD.sec * vigor()); return true;
    case 'overloadwave': put('over', p, sk.size, OVERLOAD.late, 0.02); return true;
    case 'analyze': put('scan', p, sk.size, SCAN.late, 0.02); return true;
    case 'gather': put('swarm', p, sk.size, GATHER.late + GATHER.fly, GATHER.sec); return true;
    case 'swarmstorm': put('storm', u.pos, sk.size, STORM.late, STORM.sec); return true;
    case 'acidrain': put('acid', p, sk.size, ACID.late + ACID.fly, ACID.every * (sk.hits! - 1) + 0.02); return true;
    case 'broodnest': put('sow', openSpot(p, u.pos), sk.size, NEST.late + NEST.fly, 0.02); return true;
    case 'hivemind': put('hum', u.pos, sk.size, HIVE.late, HIVE.sec * vigor()); return true;
    case 'matriarch': put('birth', openSpot(p, u.pos), sk.size, MOTHER.late, 0.02); return true;
  }
  return false;
}
/** 쓰러지거나 자리를 새로 잡으면 이 영웅이 세우고 낳은 것이 모두 사라진다 */
export function clearHatch(a: ArenaState, h: HeroSt): void {
  for (const p of a.hatch) if (p.hero === h.id && !p.gone && a.b.time < p.until) p.gone = a.b.time;
  if (h.def.key === 'arche') { for (const u of nestsOf(a, h)) wither(a, u); for (const u of pupsOf(a, h)) wither(a, u); }
  h.hatch = newHatch();
}
/** 몸에 걸린 도발·분석·산성을 씻는다 (연습 판에서 자리를 되돌릴 때) */
export function rinse(a: ArenaState, u: UnitState): void { const i = a.info.get(u.uid); if (i) { i.taunt = undefined; i.scan = undefined; i.acidUntil = 0; } }

/** 물리 한 번마다 */
export function tickHatch(a: ArenaState): void {
  const b = a.b, now = b.time; if (a.nests.length) a.nests = a.nests.filter((u) => u.hp > 0);
  for (const h of acts(a.heroes)) {
    const u = bodyOf(a, h); if (a.winner || !u) continue; volleys(a, h, u);
    if (h.def.key === 'arche') { if (creeping(a, u) && u.hp < u.stats.maxHp) heal(a, u, u.stats.maxHp * CREEPING.heal * STEP); if (now < h.hatch.humUntil) for (const v of pupsOf(a, h)) v.cooldown = Math.max(0, v.cooldown - STEP * HIVE.aspd); }
  }
  if (a.winner) for (const h of a.heroes) if (h.def.key === 'arche' && (nestsOf(a, h).length || pupsOf(a, h).length)) clearHatch(a, h);
  if (!a.hatch.length) return;
  for (const p of by(a.hatch)) {
    if (a.winner && !p.gone && now < p.until) p.gone = now; if (p.gone) continue; const h = a.heroes[p.hero], u = bodyOf(a, h), from: HitFrom = { hero: p.hero, uid: h.uid };
    if (u && (p.kind === 'hold' || p.kind === 'storm' || p.kind === 'hum' || p.kind === 'close' || p.kind === 'bash' && !p.n)) { p.pos.x = u.pos.x; p.pos.y = u.pos.y; }
    if (!due(a, p.at)) continue;
    switch (p.kind) {
      case 'bash': if (!p.n++) { const half = h.def.skills[0].size * Math.PI / 180; let hit = 0; for (const t of [...preyOf(a, p.side)]) { const l = dist(t.pos, p.pos); if (l > p.r + t.radius) continue; const w = Math.atan2(t.pos.y - p.pos.y, t.pos.x - p.pos.x) - p.dir; if (l > t.radius + 14 && Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) > half + Math.asin(Math.min(1, t.radius / l))) continue; hurt(a, t, p.dmg, from); hit++; p.hits.push({ at: now, x: t.pos.x, y: t.pos.y }); if (t.hp > 0 && !rock(a, t)) { if (kindOf(a, t) !== 'beast') push(a, t, p.pos, BASH.push); stun(a, t, BASH.stun); } } b.shake = Math.max(b.shake, hit ? 0.35 : 0.12); if (hit) sound(b, 'shotShard', p.pos); } break;
      case 'close': if (!p.n++ && u) {
        for (const o of a.heroes) { const v = o.side === h.side ? bodyOf(a, o) : null, i = v && a.info.get(v.uid); if (!v || !i || d2(v.pos, u.pos) > p.r ** 2) continue; const c = cocoonOf(a, v), got = p.dmg * shielded(a, v); if (c && c.hp >= got) continue; i.cocoon = { hp: got, max: got, at: now, until: now + CLOSE.sec, rally: true }; }
        for (const t of preyOf(a, p.side)) if (d2(t.pos, u.pos) <= (CLOSE.near + t.radius) ** 2) taunt(a, u, t);
      } break;
      case 'wall': {
        if (!p.n) { p.n = 1; b.shake = Math.max(b.shake, 0.35); }
        if (now < p.until - 1e-6) { for (const t of preyOf(a, p.side)) { if (rock(a, t) || guarded(a, t) || asleep(a, t)) continue; const [f, l] = wallAt(p, t.pos); if (Math.abs(f) <= WALL.thick + t.radius && Math.abs(l) <= p.r + t.radius) slow(a, t, WALL.slow, WALL.slowFor); } }
        else if (p.n === 1) { p.n = 2; const R = h.def.skills[2].range; for (const t of [...preyOf(a, p.side)]) { const [f, l] = wallAt(p, t.pos); if (f < -WALL.thick - t.radius || f > R + t.radius || Math.abs(l) > p.r + t.radius) continue; hurt(a, t, p.dmg, from); p.hits.push({ at: now, x: t.pos.x, y: t.pos.y }); if (t.hp > 0 && kindOf(a, t) !== 'beast') push(a, t, { x: t.pos.x - Math.cos(p.dir), y: t.pos.y - Math.sin(p.dir) }, WALL.push); } b.shake = Math.max(b.shake, 0.4); sound(b, 'boomSmall', p.pos); }
        break;
      }
      case 'hold': if (!p.n) { p.n = 1; b.shake = Math.max(b.shake, 0.45); } if (now >= p.until - 1e-6 && p.n === 1) { p.n = 2; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { if (kindOf(a, t) !== 'beast') push(a, t, p.pos, HOLD.push); }); b.shake = Math.max(b.shake, 0.6); sound(b, 'boomBig', p.pos); } break;
      case 'over': if (!p.n++) { blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { p.hits.push({ at: now, x: t.pos.x, y: t.pos.y }); slow(a, t, OVERLOAD.slow, OVERLOAD.sec); }); b.shake = Math.max(b.shake, 0.25); } break;
      case 'scan': if (!p.n++) {
        let best: UnitState | null = null, top = Infinity; for (const t of preyOf(a, p.side)) { const l = dist(t.pos, p.pos); if (rock(a, t) || guarded(a, t) || l > p.r + t.radius) continue; const q = l + (kindOf(a, t) === 'hero' ? 0 : 1000); if (q < top) { top = q; best = t; } }
        if (best) { p.mark = best.uid; const i = a.info.get(best.uid)!; i.scan = { at: now, until: now + SCAN.sec * vigor(), side: p.side }; hurt(a, best, p.dmg, from); a.visAt = Math.min(a.visAt, now); }
      } break;
      case 'swarm': {
        const N = h.def.skills[2].hits!; if (now >= p.until - 1e-6 || p.n >= N || !due(a, p.next)) break; const t = preyNear(a, p, h); p.mark = t?.uid ?? null; if (!t) break;
        p.n++; p.next = Math.max(p.next, now - STEP) + GATHER.sec / N; p.aim = Math.atan2(t.pos.y - p.pos.y, t.pos.x - p.pos.x); if (p.hits.length > 7) p.hits.shift(); p.hits.push({ at: now, x: t.pos.x, y: t.pos.y }); hurt(a, t, p.dmg, from); sound(b, 'shotLight', p.pos); break;
      }
      case 'storm': { const N = h.def.skills[3].hits!, gap = STORM.sec / N; while (p.n < N && due(a, p.at + p.n * gap)) { p.n++; p.hits = p.hits.filter((s) => now - s.at < 0.6); blast(a, p.side, p.pos, p.r, p.dmg, from); for (const t of preyOf(a, p.side)) if (p.hits.length < 24 && d2(t.pos, p.pos) <= (p.r + t.radius) ** 2) p.hits.push({ at: now, x: t.pos.x, y: t.pos.y }); sound(b, 'shotLight', p.pos); } break; }
      case 'acid': { const N = h.def.skills[0].hits!; while (p.n < N && due(a, p.at + p.n * ACID.every)) { p.n++; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { if (!rock(a, t)) a.info.get(t.uid)!.acidUntil = now + ACID.sec; }); } break; }
      case 'sow': if (!p.n++) plantNest(a, h, p.pos, p.r, p.dmg, false); break;
      case 'hum': if (!p.n++) { h.hatch.humUntil = p.until; boost(a, h, 'hivemind', HIVE.sec, { aspd: HIVE.aspd, taken: HIVE.taken }); } break;
      case 'birth': if (!p.n++) { blast(a, p.side, p.pos, p.r, p.dmg, from); const n = plantNest(a, h, p.pos, p.r, 0, true); pup(a, h, 'matron', openSpot({ x: p.pos.x + Math.cos(p.dir) * 62, y: p.pos.y + Math.sin(p.dir) * 62 }, p.pos), n.uid, p.dmg * MOTHER.atk, MOTHER.sec).facing = p.dir; b.shake = Math.max(b.shake, 0.6); sound(b, 'boomBig', p.pos); } break;
    }
  }
  a.hatch = a.hatch.filter((p) => now < (p.gone || p.until) + LINGER);
}
