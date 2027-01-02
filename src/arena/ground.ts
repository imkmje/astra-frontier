/**
 * 땅에 남는 것: 로코의 선로, 녹스의 어둠, 루엔의 꽃가루 폭풍과 정원.
 * 선로·어둠·꽃가루는 자리(Field)로, 식물은 체력이 있는 설치물(병력 kind 'plant')로 둔다.
 * 그림: 선로는 원작 선로 그림(b.rails), 식물은 원작 병력(ru_sprout·ru_bush·ru_tree), 어둠과 꽃가루는 view.ts 가 덧그린다.
 */
import { powLv } from './heroes';
import { by } from './diary';
import { emit, sound } from '../engine/fx';
import { blockedAt, navOf } from '../engine/nav';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { smoked, smoky } from './rove';
import { ARENA_MISSION, MAP_H, MAP_W } from './map';
import { ease, levelMul, power } from './grade';
import { addUnit, bodyOf, d2, dist, guarded, heal, hurt, kindOf, living, other, preyOf, seen, slow, startFx, unitOf, type ArenaState, type HeroSt, type UnitInfo } from './rules';

/** 줄(rail)은 pos→to 를 잇고 r 이 반폭, 나머지는 pos 가운데 r 이 반지름 */
export interface Field { id: number; kind: 'rail' | 'dark' | 'pollen'; hero: number; side: Side; pos: Vec2; to?: Vec2; r: number; at: number; until: number; /** 이 몸을 따라다닌다 */ follow?: number }
/** 한 판에 함께 남을 수 있는 자리 수 (넘치면 가장 오래된 것부터 걷힌다) */
export const FIELD_MAX = 10;
/** 선로: 남는 시간 · 걸음 · 곁(near)의 우리 영웅이 초마다 낫는 몫 · 그 위에서 보낸 기관차가 더 달리는 거리와 더 센 정도 */
export const RAIL = { sec: 8, speed: 0.25, near: 150, heal: 0.01, far: 1.3, ram: 1.25 };
/** 어둠: 남는 시간(일식 · 개기 일식) · 줄어드는 사거리 · 숨은 영웅을 알아채는 거리 · 그늘 사냥 */
export const DARK = { sec: 6, ult: 8, range: 0.3, near: 110, basic: 0.12 };
/** 꽃가루 폭풍 */
export const SEASON = { sec: 8, slow: 0.25, taken: 0.1, heal: 0.01 };
/** 서두르지 않는 걸음 */
export const STILL = { sec: 1.5, taken: 0.08 };
/** 정원. 단계는 0 싹 · 1 덤불 · 2 나무. thorn 은 가시 한 번(0.5초)이 열매 피해의 몇 배인가 */
export const GARDEN = { max: 3, ids: ['ru_sprout', 'ru_bush', 'ru_tree'], names: ['싹', '덤불', '나무'], stay: [4, 6, 10], hp: [150, 280, 440], body: [9, 14, 17], armor: 10, r: 150, heal: [0.02, 0, 0.01], slow: 0.3, thorn: 0.25, every: 2, reach: 300, burst: 60, more: 5, mend: 100, mendUp: 18 } as const;
const LEAF = '#8fd468', AMBER = '#ffc24a';

const inMap = (p: Vec2): boolean => { const nav = navOf(ARENA_MISSION); return p.x > 40 && p.y > 40 && p.x < MAP_W - 40 && p.y < MAP_H - 40 && !(nav && blockedAt(nav, p)); };
/** 점에서 줄(a→b)까지의 거리 제곱 */
export function segD2(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return d2(p, { x: a.x + dx * k, y: a.y + dy * k });
}
export const inField = (f: Field, p: Vec2, pad = 0): boolean => (f.to ? segD2(p, f.pos, f.to) : d2(p, f.pos)) <= (f.r + pad) ** 2;
const live = (a: ArenaState, f: Field): boolean => a.b.time < f.until;

/** 자리를 하나 깐다. 같은 영웅의 같은 스킬 자리는 하나뿐이다 (새로 깔면 옛것은 걷힌다) */
export function addField(a: ArenaState, f: Omit<Field, 'id' | 'at'>, only = false): Field {
  if (only) for (const o of a.fields) if (o.hero === f.hero && o.kind === f.kind && !!o.follow === !!f.follow) o.until = 0;
  const n: Field = { ...f, pos: { ...f.pos }, to: f.to && { ...f.to }, id: a.b.nextId++, at: a.b.time };
  a.fields = a.fields.filter((o) => live(a, o)); a.fields.push(n);
  while (a.fields.length > FIELD_MAX) a.fields.shift();
  syncRails(a);
  return n;
}
/** 그 편이 드리운 어둠 속인가 */
export const inDarkOf = (a: ArenaState, side: Side, p: Vec2): boolean => a.fields.some((f) => f.kind === 'dark' && f.side === side && live(a, f) && inField(f, p));
/** 적의 어둠에 들어 사거리가 줄었나 (괴수는 누구의 어둠이든) */
export const darkOn = (a: ArenaState, u: UnitState): boolean => a.fields.length > 0 && (kindOf(a, u) === 'beast' ? a.fields.some((f) => f.kind === 'dark' && live(a, f) && inField(f, u.pos)) : inDarkOf(a, other(u.side), u.pos));
/** 우리 어둠에 숨은 영웅인가 */
export const shaded = (a: ArenaState, u: UnitState): boolean => a.fields.length > 0 && kindOf(a, u) === 'hero' && inDarkOf(a, u.side, u.pos);
/** 적의 꽃가루 폭풍 속인가 */
export const pollenOn = (a: ArenaState, u: UnitState): boolean => a.fields.length > 0 && a.fields.some((f) => f.kind === 'pollen' && live(a, f) && (f.side !== u.side || kindOf(a, u) === 'beast') && inField(f, u.pos));
/** 우리 선로 위에서 빨라지는 걸음 */
export const railMul = (a: ArenaState, u: UnitState): number => (a.fields.length > 0 && kindOf(a, u) !== 'beast' && a.fields.some((f) => f.kind === 'rail' && f.side === u.side && live(a, f) && inField(f, u.pos)) ? 1 + RAIL.speed : 1);
/** 이 영웅이 깐 선로 가운데 발밑에 있는 것 */
export const railUnder = (a: ArenaState, h: HeroSt, p: Vec2): Field | null => a.fields.find((f) => f.kind === 'rail' && f.hero === h.id && live(a, f) && inField(f, p)) ?? null;

/** 원작 선로 그림에 넘긴다 (편마다 가장 새 선로 하나) */
function syncRails(a: ArenaState): void {
  const b = a.b; let any = false;
  for (const side of ['player', 'enemy'] as const) {
    const who = side === 'player' ? 'player' as const : 'allyAI' as const, f = [...a.fields].reverse().find((o) => o.kind === 'rail' && o.side === side && live(a, o)), have = b.rails?.[who];
    if (!f) { if (have) delete b.rails![who]; continue; }
    any = true;
    if (have?.id !== f.id) (b.rails ??= {})[who] = { id: f.id, a: { ...f.pos }, b: { ...f.to! }, until: f.until, trainUid: null, at: 0, heading: 0, next: Infinity };
  }
  if (!any && b.rails) b.rails = undefined;
}

/** 자리들을 한 걸음 돌린다: 끝난 것은 걷고, 따라다니는 것은 옮기고, 곁의 몸에 효과를 건다 */
export function tickGround(a: ArenaState, dt: number): void {
  const smoke = a.roves.length > 0 && smoky(a); // 카야의 연막도 어둠처럼 사거리를 줄인다
  if (!a.fields.length && !a.dim && !smoke) return;
  const b = a.b, n = a.fields.length;
  for (const f of a.fields) if (f.follow !== undefined) { const u = unitOf(a, f.follow); if (u) f.pos = { ...u.pos }; else f.until = 0; }
  a.fields = a.fields.filter((f) => live(a, f));
  if (a.fields.length !== n) syncRails(a);
  let dark = false;
  for (const f of by(a.fields)) {
    if (f.kind === 'dark') { dark = true; continue; }
    const mates = a.heroes.filter((h) => h.side === f.side).map((h) => bodyOf(a, h)).filter((u): u is UnitState => !!u);
    if (f.kind === 'rail') { for (const u of mates) if (inField(f, u.pos, RAIL.near - f.r)) heal(a, u, u.stats.maxHp * RAIL.heal * dt); continue; }
    for (const u of mates) if (inField(f, u.pos)) heal(a, u, u.stats.maxHp * SEASON.heal * dt);
    for (const t of preyOf(a, f.side)) { const k = kindOf(a, t); if (k !== 'tower' && k !== 'core' && k !== 'plant' && inField(f, t.pos)) slow(a, t, SEASON.slow, 0.3); }
    if (Math.floor(b.time * 6) !== Math.floor((b.time - dt) * 6)) { const w = b.time * 7.3 + f.id, r = f.r * (0.2 + 0.75 * ((b.time * 3.7) % 1)); emit(b, 'ember', { x: f.pos.x + Math.cos(w) * r, y: f.pos.y + Math.sin(w) * r }, AMBER, { count: 2, speed: 50, life: 1.1, size: 2.6 }); }
  }
  // 어둠 속의 적은 멀리 치지 못한다
  if (!dark && !smoke && !a.dim) return;
  a.dim = false;
  for (const u of b.units) {
    const i = a.info.get(u.uid); if (!i || i.range0 === undefined || u.hp <= 0 || i.kind === 'tower' || i.kind === 'plant' || i.kind === 'decor') continue;
    const on = dark && darkOn(a, u) || smoke && smoked(a, u); if (on) a.dim = true;
    if (!!i.dim !== on) { i.dim = on || undefined; u.stats = { ...u.stats, attackRange: i.range0 * (on ? 1 - DARK.range : 1) }; }
  }
}

/* ───────────── 정원 ───────────── */

const stageOf = (i: UnitInfo): number => i.plant?.stage ?? 0;
/** 이 영웅이 심어 지금 살아 있는 식물 (먼저 심은 순) */
export const plantsOf = (a: ArenaState, h: HeroSt): UnitState[] => a.b.units.filter((u) => u.hp > 0 && a.info.get(u.uid)?.plant?.owner === h.id);
/** k 는 심을 때의 레벨과 스킬 단계를 셈한 배수 */
const hpOf = (stage: number, k: number): number => Math.round(GARDEN.hp[stage] * k);
function wither(a: ArenaState, u: UnitState): void {
  u.hp = 0; emit(a.b, 'debris', u.pos, '#8a6a3a', { count: 8, speed: 60, life: 0.8, size: 2.4 }); emit(a.b, 'smoke', u.pos, AMBER, { count: 4, speed: 30, life: 0.9, size: 6, drag: 2 });
}
/** 식물을 그 단계로 바꾼다 (자리와 번호는 그대로, 자라면 다친 곳도 조금 아문다) */
function setStage(a: ArenaState, u: UnitState, i: UnitInfo, stage: number, full = false): void {
  const p = i.plant!, max = hpOf(stage, p.k), ratio = u.hp / u.stats.maxHp;
  p.stage = stage; p.next = a.b.time + GARDEN.stay[stage]; p.fruit = a.b.time + 0.6;
  u.defId = GARDEN.ids[stage]; u.radius = GARDEN.body[stage]; u.stats = { ...u.stats, maxHp: max }; u.hp = full ? max : Math.min(max, Math.max(1, (ratio + 0.2) * max));
  emit(a.b, 'ring', u.pos, stage === 2 ? AMBER : LEAF, { life: 0.6, size: u.radius * 6 }); emit(a.b, 'spark', u.pos, stage === 2 ? AMBER : LEAF, { count: 8, speed: 60, life: 0.6, size: 2.4, dir: -Math.PI / 2, spread: 1.4 });
}
/** 씨앗을 심는다. 셋을 넘으면 가장 먼저 심은 식물이 시든다. D 는 열매 한 알의 피해 */
export function sow(a: ArenaState, h: HeroSt, at: Vec2, D: number): UnitState {
  const pos = inMap(at) ? at : { ...(bodyOf(a, h)?.pos ?? at) }, mine = plantsOf(a, h), grit = levelMul(h) * power();
  for (let k = 0; k <= mine.length - GARDEN.max; k++) wither(a, mine[k]);
  const u = addUnit(a, GARDEN.ids[0], h.side, h.side === 'player' ? 'defense' : 'enemyAI', pos,
    { kind: 'plant', hero: h.id, armor: GARDEN.armor, xp: 0, gold: 0, splash: 0, plant: { owner: h.id, stage: 0, next: a.b.time + GARDEN.stay[0], tick: a.b.time + 0.5, fruit: 0, dmg: D, k: grit } },
    { hp: hpOf(0, grit), atk: 0, cd: 1, range: 0, speed: 0, body: GARDEN.body[0] });
  u.facing = u.turretAngle = -Math.PI / 2;
  emit(a.b, 'debris', pos, '#6e5546', { count: 8, speed: 90, life: 0.6, size: 2.6 }); emit(a.b, 'ring', pos, LEAF, { life: 0.5, size: 50 });
  return u;
}
/** 한 단계 키운다. 나무는 더 오래 산다 */
export function grow(a: ArenaState, u: UnitState): void {
  const i = a.info.get(u.uid); if (!i?.plant || u.hp <= 0) return;
  if (i.plant.stage < 2) setStage(a, u, i, i.plant.stage + 1); else { i.plant.next += GARDEN.more; u.hp = u.stats.maxHp; emit(a.b, 'ring', u.pos, AMBER, { life: 0.6, size: 90 }); }
}
/** 한철: 내 식물이 모두 곧바로 나무가 된다 */
export function ripen(a: ArenaState, h: HeroSt): number {
  const mine = plantsOf(a, h);
  for (const u of mine) setStage(a, u, a.info.get(u.uid)!, 2, true);
  return mine.length;
}
/** 식물 한 그루의 한 걸음: 자라고, 둘레에 제 단계의 효과를 건다 */
export function plantStep(a: ArenaState, u: UnitState, i: UnitInfo): void {
  const p = i.plant, b = a.b, now = b.time; if (!p || a.winner) return;
  u.vel.x = u.vel.y = 0;
  if (now >= p.next) { if (p.stage < 2) setStage(a, u, i, p.stage + 1); else { wither(a, u); return; } }
  const st = stageOf(i), from = { hero: p.owner, uid: u.uid };
  if (now >= p.tick) {
    p.tick += 0.5; if (p.tick < now) p.tick = now + 0.5;
    const rate = GARDEN.heal[st];
    if (rate > 0) for (const h of a.heroes) { const v = h.side === u.side ? bodyOf(a, h) : null; if (v && v.hp < v.stats.maxHp && d2(v.pos, u.pos) < (GARDEN.r + v.radius) ** 2) { heal(a, v, v.stats.maxHp * rate * 0.5); if (Math.round(now * 2) % 2 === 0) emit(b, 'ember', v.pos, LEAF, { count: 2, speed: 30, life: 0.7, size: 2.4 }); } }
    if (st === 1) for (const t of [...preyOf(a, u.side)]) {
      const k = kindOf(a, t); if (k === 'tower' || k === 'core' || k === 'plant' || guarded(a, t) || d2(t.pos, u.pos) > (GARDEN.r + t.radius) ** 2) continue;
      if (k === 'beast' && a.info.get(t.uid)?.rage == null) continue; // 잠든 괴수는 건드리지 않는다
      hurt(a, t, p.dmg * GARDEN.thorn, from); if (t.hp > 0) slow(a, t, GARDEN.slow, 0.7);
    }
  }
  if (st !== 2 || now < p.fruit) return;
  // 열매: 닿는 적 영웅 먼저, 없으면 가까운 적에게. 잠깐 뒤 떨어지니 걸어서 피할 수 있다
  let best: UnitState | null = null, score = Infinity;
  for (const t of preyOf(a, u.side)) {
    const k = kindOf(a, t); if (k === 'tower' || k === 'core' || k === 'plant' || guarded(a, t) || !seen(a, u.side, t)) continue;
    const d = dist(t.pos, u.pos) - t.radius; if (d > GARDEN.reach || (k === 'beast' && a.info.get(t.uid)?.rage == null)) continue;
    const s = d + (k === 'hero' ? 0 : 1000); if (s < score) { score = s; best = t; }
  }
  if (!best) { p.fruit = now + 0.25; return; }
  p.fruit = now + GARDEN.every;
  startFx(a, a.heroes[p.owner], u, { kind: 'damageArea', radius: GARDEN.burst, damage: p.dmg, delay: 0.5 }, best.pos, 0, 'mech_ruen', { dmg: p.dmg });
  for (let k = 1; k <= 6; k++) emit(b, 'ember', { x: u.pos.x + (best.pos.x - u.pos.x) * k / 6, y: u.pos.y + (best.pos.y - u.pos.y) * k / 6 }, AMBER, { count: 1, speed: 20, life: 0.45, size: 3 });
  sound(b, 'toss', u.pos);
}
/** 거름: 자리 안의 우리 영웅을 고치고 내 식물을 키운다. 고친 영웅 수와 키운 식물 수 */
export function compost(a: ArenaState, h: HeroSt, at: Vec2, r: number): { healed: number; grown: number } {
  let healed = 0, grown = 0; const by = (GARDEN.mend + GARDEN.mendUp * powLv(h)) * ease(h);
  for (const t of living(a, h.side)) if (kindOf(a, t) === 'hero' && d2(t.pos, at) <= (r + t.radius) ** 2) { heal(a, t, by); emit(a.b, 'ember', t.pos, LEAF, { count: 6, speed: 40, life: 0.8, size: 2.8 }); healed++; }
  for (const u of plantsOf(a, h)) if (d2(u.pos, at) <= (r + u.radius) ** 2) { grow(a, u); grown++; }
  emit(a.b, 'ring', at, LEAF, { life: 0.7, size: r * 2 });
  return { healed, grown };
}
