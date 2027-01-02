/**
 * 베스파와 케흐트의 규칙.
 * 베스파: 포자 구름, 기생 유충(병력 kind 'larva'), 빼앗은 병사(info.thrall).
 * 케흐트: 허물(병력 kind 'husk', 미끼), 깨진 허물의 독 가루, 새 살.
 * 구름(포자·독 가루)은 a.clouds 에 두고 view.ts 가 따로 그린다. 허물 모형은 hero/husk.ts.
 */
import { WAY, art, by, acts } from './diary';
import { dmgOf, ease, flat, power, vigor } from './grade';
import { emit, sound } from '../engine/fx';
import { blockedAt, navOf } from '../engine/nav';
import { rand } from '../engine/rng';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { HEROES, powLv } from './heroes';
import { ARENA_MISSION, MAP_H, MAP_W } from './map';
import { XP_RANGE, addUnit, bodyOf, boost, d2, give, guarded, heal, hurt, kindOf, living, other, preyOf, skillMul, stun, type ArenaState, type HeroSt, type UnitInfo } from './rules';

/** 땅에 남는 구름. 포자는 구름마다 따로, 독 가루는 겹쳐도 한 겹만 든다 */
export interface Cloud { id: number; kind: 'spore' | 'venom'; hero: number; side: Side; pos: Vec2; r: number; at: number; until: number; /** 한 번(0.5초)의 피해 */ dmg: number; /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number }
/** 한 판에 함께 남을 수 있는 구름 수 (넘치면 가장 오래된 것부터 걷힌다) */
export const CLOUD_MAX = 14;
/** 구름이 남는 시간과 피해 간격 */
export const CLOUD = { sec: 4, every: 0.5 };
/** 베스파. spore: 구름 한 번이 터질 때 피해의 몇 배인가 · 포식 광란 · 유충 · 군락 점령(빼앗는 수, 시간, 묶는 시간) */
export const BROOD = { spore: 0.26, feast: 5, steal: 0.12, aspd: 0.15, n: 3, sec: 7, hp: 120, hpUp: 20, atk: 8, atkUp: 1.6, take: 3, takeSec: 12, root: 1, at: 0.9 };
/** 케흐트. 허물: 상한 · 끄는 거리 · 독 가루 반경 · 서 있는 시간(벽, 탈피) · 체력 · 탈피(허물 체력 몫, 회복, 걸음, 시간) · 대탈피(허물 수, 독 2배 시간) · 새 살 */
export const HUSK = { max: 6, lure: 150, r: 100, wall: 6, shed: 8, hp: 240, hpUp: 40, shedHp: 0.3, heal: 0.18, low: 0.5, speed: 0.25, haste: 4, ult: 5, moltSec: 10, moltMul: 2, regen: 0.004, body: 13, armor: 10 };
const PINK = '#ff6fb5', DUST = '#b8e86a';

const inMap = (p: Vec2): boolean => { const nav = navOf(ARENA_MISSION); return p.x > 40 && p.y > 40 && p.x < MAP_W - 40 && p.y < MAP_H - 40 && !(nav && blockedAt(nav, p)); };
const ctlOf = (side: Side) => (side === 'player' ? 'allyAI' as const : 'enemyAI' as const);
/** 구름에 다치지 않는 것: 건물, 식물, 허물, 그림뿐인 것 */
const immune = (k?: string): boolean => k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor';

/* ───────────── 구름 ───────────── */

export function addCloud(a: ArenaState, c: Omit<Cloud, 'id' | 'at' | 'until'>, sec: number = CLOUD.sec): Cloud {
  const n: Cloud = { art: art(), ...c, pos: { ...c.pos }, id: a.b.nextId++, at: a.b.time, until: a.b.time + sec };
  a.clouds.push(n); while (a.clouds.length > CLOUD_MAX) a.clouds.shift();
  return n;
}
/** 구름이 한 번 다치게 한다. 독 가루는 여러 겹에 들어 있어도 가장 센 한 겹만 */
function cloudTick(a: ArenaState): void {
  const venom = new Map<number, { t: UnitState; dmg: number; hero: number; art?: number }>();
  for (const c of by(a.clouds)) {
    const h = a.heroes[c.hero], k = c.kind === 'venom' && a.b.time < h.moltUntil ? HUSK.moltMul : 1;
    for (const t of [...preyOf(a, c.side)]) {
      if (immune(kindOf(a, t)) || guarded(a, t) || d2(t.pos, c.pos) > (c.r + t.radius) ** 2) continue;
      if (c.kind === 'spore') { hurt(a, t, c.dmg, { hero: c.hero, uid: h.uid }); continue; }
      const had = venom.get(t.uid); if (!had || had.dmg < c.dmg * k) venom.set(t.uid, { t, dmg: c.dmg * k, hero: c.hero, art: c.art });
    }
  }
  for (const v of by([...venom.values()])) if (v.t.hp > 0) hurt(a, v.t, v.dmg, { hero: v.hero, uid: a.heroes[v.hero].uid });
}

/* ───────────── 베스파 ───────────── */

/** 산란 포자가 터진 자리에 구름이 남는다 */
export function sporeCloud(a: ArenaState, h: HeroSt, at: Vec2, r: number, D: number): void {
  addCloud(a, { kind: 'spore', hero: h.id, side: h.side, pos: at, r, dmg: D * BROOD.spore });
}
/** 이름표에 적는 글: 우리 편에게 나눠 준 5초짜리 기세 (베스파의 포식 광란, 토니카의 크레셴도) */
export const cheerWord = (a: ArenaState, h: HeroSt): string => (['feast', 'crescendo'] as const).filter((k) => h.boosts.some((x) => x.id === k && x.until > a.b.time)).map((k) => (k === 'feast' ? '포식 광란' : '크레셴도')).join(' · ');
/** 포식 광란: 자신과 곁의 우리 영웅이 흡혈과 공격 속도를 얻는다. 받은 영웅 수 */
export function feast(a: ArenaState, h: HeroSt, u: UnitState, r: number): number {
  let n = 0;
  for (const o of a.heroes) {
    const v = o.side === h.side ? bodyOf(a, o) : null; if (!v || d2(v.pos, u.pos) > (r + v.radius) ** 2) continue;
    boost(a, o, 'feast', BROOD.feast, { steal: BROOD.steal, aspd: BROOD.aspd }); n++;
    emit(a.b, 'ring', v.pos, PINK, { life: 0.6, size: 70 }); emit(a.b, 'ember', v.pos, PINK, { count: 8, speed: 50, life: 0.9, size: 2.6 });
  }
  return n;
}
/** 유충 투하: 알주머니가 터진 자리에서 유충이 기어 나온다 (경험치·골드 없음, 흡혈에 치지 않음) */
export function hatch(a: ArenaState, h: HeroSt, at: Vec2): UnitState[] {
  const out: UnitState[] = [], w0 = rand(a.b) * Math.PI * 2;
  for (let k = 0; k < BROOD.n; k++) {
    const w = w0 + k * Math.PI * 2 / BROOD.n, q = { x: at.x + Math.cos(w) * 34, y: at.y + Math.sin(w) * 34 }, pos = inMap(q) ? q : inMap(at) ? { ...at } : { ...(bodyOf(a, h)?.pos ?? at) };
    const u = addUnit(a, 'ves_larva', h.side, ctlOf(h.side), pos, { kind: 'larva', hero: h.id, armor: 5, xp: 0, gold: 0, splash: 0 },
      { hp: flat(h, BROOD.hp + BROOD.hpUp * powLv(h)), atk: flat(h, BROOD.atk + BROOD.atkUp * powLv(h)), cd: 0.55, range: 90, speed: 150, body: 8 });
    u.expireAt = a.b.time + BROOD.sec; out.push(u);
    emit(a.b, 'ember', pos, PINK, { count: 6, speed: 70, life: 0.7, size: 2.4 });
  }
  return out;
}
const soldier = (k?: string): boolean => k === 'melee' || k === 'ranged' || k === 'siege';
/** 군락 점령으로 빼앗을 병사 (단단한 것부터) */
export function hostsAt(a: ArenaState, side: Side, at: Vec2, r: number): UnitState[] {
  return [...living(a, other(side))].filter((t) => { const i = a.info.get(t.uid); return !!i && soldier(i.kind) && !i.thrall && !i.risen && d2(t.pos, at) <= (r + t.radius) ** 2; }).sort((p, q) => q.stats.maxHp - p.stats.maxHp).slice(0, BROOD.take);
}
/** 군락 점령: 병사는 우리 편이 되고(골드·경험치는 이때 한 번만), 적 영웅은 다치고 묶인다. 빼앗은 병사들 */
export function seize(a: ArenaState, h: HeroSt, at: Vec2, r: number, D: number): UnitState[] {
  const b = a.b, got = hostsAt(a, h.side, at, r), mates = a.heroes.filter((o) => o.side === h.side);
  for (const t of got) {
    const i = a.info.get(t.uid)!, near = mates.filter((o) => { const v = bodyOf(a, o); return v && d2(v.pos, t.pos) < XP_RANGE * XP_RANGE; });
    const share = near.length ? i.xp * (1 + 0.25 * (near.length - 1)) / near.length : 0;
    for (const o of near) give(a, o, share, o === h ? i.gold : i.gold * 0.35, o === h ? WAY.troop : WAY.near);
    if (!near.includes(h)) give(a, h, 0, i.gold, WAY.troop);
    a.thralls++; h.cs++; i.xp = 0; i.gold = 0; i.thrall = { until: b.time + BROOD.takeSec * vigor(), hero: h.id };
    t.side = h.side; t.controller = ctlOf(h.side); t.targetUid = null; t.retargetAt = 0; t.slowUntil = 0; a.aggro.delete(t.uid);
    emit(b, 'ring', t.pos, PINK, { life: 0.7, size: 60 }); emit(b, 'ember', t.pos, PINK, { count: 10, speed: 60, life: 1, size: 2.8 });
  }
  // 이 병사를 노리던 이들은 손을 뗀다
  if (got.length) { const ids = new Set(got.map((t) => t.uid)); for (const o of [...b.units, a.cores.player, a.cores.enemy]) if (o.targetUid !== null && ids.has(o.targetUid)) o.targetUid = null; }
  for (const o of a.heroes) {
    const v = o.side !== h.side ? bodyOf(a, o) : null; if (!v || guarded(a, v) || d2(v.pos, at) > (r + v.radius) ** 2) continue;
    hurt(a, v, D, { hero: h.id, uid: h.uid }); if (v.hp > 0) stun(a, v, BROOD.root);
    emit(b, 'spark', v.pos, PINK, { count: 8, speed: 160, life: 0.4, size: 2.4 });
  }
  emit(b, 'ring', at, PINK, { life: 0.9, size: r * 2 }); emit(b, 'flash', at, '#ffd3ea', { life: 0.3, size: r }); sound(b, 'drum', at); b.shake = Math.max(b.shake, 0.3);
  return got;
}

/* ───────────── 케흐트 ───────────── */

/** 이 영웅이 세워 지금 서 있는 허물 (먼저 세운 순) */
export const husksOf = (a: ArenaState, h: HeroSt): UnitState[] => a.b.units.filter((u) => u.hp > 0 && a.info.get(u.uid)?.husk?.owner === h.id);
/** 독 가루 한 번의 피해 (독 껍질 스킬의 수치를 따른다) */
export const venomOf = (h: HeroSt): number => HEROES.kecht.skills[2].dmg * skillMul(h) * dmgOf(h, 2);
/** 벽·대탈피 허물의 체력 */
export const huskHp = (h: HeroSt): number => (HUSK.hp + HUSK.hpUp * powLv(h)) * ease(h);
/** 허물을 세운다. 상한을 넘으면 가장 먼저 세운 것이 바스러진다 (extra: 대탈피의 허물은 상한 밖) */
export function raise(a: ArenaState, h: HeroSt, at: Vec2, hp: number, sec: number, extra = false): UnitState {
  const pos = inMap(at) ? { ...at } : { ...(bodyOf(a, h)?.pos ?? at) };
  if (!extra) { const mine = husksOf(a, h).filter((u) => !a.info.get(u.uid)!.husk!.extra); for (let k = 0; k <= mine.length - HUSK.max; k++) crumble(a, mine[k]); }
  const u = addUnit(a, 'kt_husk', h.side, ctlOf(h.side), pos, { kind: 'husk', hero: h.id, armor: HUSK.armor, xp: 0, gold: 0, splash: 0, husk: { owner: h.id, until: a.b.time + sec, dmg: venomOf(h), extra: extra || undefined } },
    { hp: Math.round(hp), atk: 0, cd: 1, range: 0, speed: 0, body: HUSK.body });
  a.husks++; emit(a.b, 'debris', pos, '#8a6a3a', { count: 6, speed: 80, life: 0.6, size: 2.6 });
  return u;
}
/** 시간이 다해 조용히 바스러진다 (독 없음) */
function crumble(a: ArenaState, u: UnitState): void {
  const i = a.info.get(u.uid); if (!i?.husk || u.hp <= 0) return;
  i.husk.end = 'fade'; u.hp = 0; emit(a.b, 'smoke', u.pos, '#d8d2b0', { count: 4, speed: 30, life: 0.9, size: 6, drag: 2 });
}
/** 깨진 허물이 독 가루를 뿜는다 (부서졌을 때는 rules 의 fell 이 부른다) */
export function huskBroke(a: ArenaState, u: UnitState, i: UnitInfo): void {
  const k = i.husk; if (!k || k.end) return;
  k.end = 'smash';
  addCloud(a, { kind: 'venom', hero: k.owner, side: u.side, pos: u.pos, r: HUSK.r, dmg: k.dmg, art: i.art });
  emit(a.b, 'debris', u.pos, '#a8835a', { count: 12, speed: 170, life: 0.7, size: 3 }); emit(a.b, 'smoke', u.pos, DUST, { count: 8, speed: 60, life: 1.1, size: 10, drag: 1.5 }); sound(a.b, 'deathSmall', u.pos);
}
/** 독 껍질: 서 있는 내 허물이 모두 터진다. 허물이 없으면 제자리에서 망토 한 조각이 터진다. 터진 허물 수 */
export function detonate(a: ArenaState, h: HeroSt, u: UnitState, r: number): number {
  const mine = husksOf(a, h);
  for (const k of mine) { huskBroke(a, k, a.info.get(k.uid)!); k.hp = 0; }
  if (!mine.length) { addCloud(a, { kind: 'venom', hero: h.id, side: h.side, pos: u.pos, r, dmg: venomOf(h) }); emit(a.b, 'smoke', u.pos, DUST, { count: 10, speed: 80, life: 1.1, size: 10, drag: 1.5 }); emit(a.b, 'ring', u.pos, DUST, { life: 0.5, size: r * 2 }); }
  return mine.length;
}
/** 허물 벽: 겨눈 쪽을 가로막게 셋을 나란히 */
export function wall(a: ArenaState, h: HeroSt, at: Vec2, dir: number, half: number): UnitState[] {
  const nx = -Math.sin(dir), ny = Math.cos(dir), gap = half * 0.62;
  return [-1, 0, 1].map((k) => raise(a, h, { x: at.x + nx * gap * k, y: at.y + ny * gap * k }, huskHp(h) * power(), HUSK.wall * vigor()));
}
/** 허물을 벗는다: 낫고(always 가 아니면 체력이 절반 아래일 때만) 빨라진다 */
function slough(a: ArenaState, o: HeroSt, v: UnitState, always: boolean): void {
  if (always || v.hp < v.stats.maxHp * HUSK.low) heal(a, v, v.stats.maxHp * HUSK.heal);
  boost(a, o, 'shed', HUSK.haste, { speed: HUSK.speed });
  emit(a.b, 'ring', v.pos, DUST, { life: 0.5, size: 60 }); emit(a.b, 'ember', v.pos, DUST, { count: 8, speed: 60, life: 0.8, size: 2.6 });
}
/** 탈피: 떠난 자리에 허물이 남는다 */
export function shed(a: ArenaState, h: HeroSt, u: UnitState): UnitState {
  const k = raise(a, h, u.pos, u.stats.maxHp * HUSK.shedHp * power(), HUSK.shed * vigor());
  slough(a, h, u, false); sound(a.b, 'deathSmall', u.pos);
  return k;
}
/** 대탈피: 곁의 우리 영웅이 모두 허물을 벗고, 앞쪽에 허물 다섯이 솟고, 한동안 독 가루가 2배로 아프다 */
export function molt(a: ArenaState, h: HeroSt, u: UnitState, dir: number, r: number): UnitState[] {
  for (const o of a.heroes) { const v = o.side === h.side ? bodyOf(a, o) : null; if (v && d2(v.pos, u.pos) <= (r + v.radius) ** 2) slough(a, o, v, true); }
  h.moltUntil = a.b.time + HUSK.moltSec * vigor();
  const out: UnitState[] = [];
  for (let k = 0; k < HUSK.ult; k++) { const w = dir + (k - (HUSK.ult - 1) / 2) * 0.42; out.push(raise(a, h, { x: u.pos.x + Math.cos(w) * 120, y: u.pos.y + Math.sin(w) * 120 }, huskHp(h) * power(), HUSK.wall * vigor(), true)); }
  emit(a.b, 'ring', u.pos, DUST, { life: 1, size: r * 2 }); emit(a.b, 'flash', u.pos, '#f1ffd0', { life: 0.3, size: 140 }); emit(a.b, 'debris', u.pos, '#a8835a', { count: 22, speed: 240, life: 0.9, size: 3.4 }); sound(a.b, 'boomSmall', u.pos); a.b.shake = Math.max(a.b.shake, 0.3);
  return out;
}
/** 병사·괴수가 먼저 칠 허물: 끄는 거리 안의 적 허물 가운데 가장 가까운 것 */
export function lureFor(a: ArenaState, u: UnitState, skip?: Set<number>): UnitState | null {
  if (!a.husks) return null;
  let best: UnitState | null = null, near = Infinity; const beast = kindOf(a, u) === 'beast';
  for (const e of a.b.units) {
    if (e.hp <= 0 || (!beast && e.side === u.side) || a.info.get(e.uid)?.kind !== 'husk' || a.info.get(e.uid)!.wall !== undefined || a.info.get(e.uid)!.peg !== undefined || skip?.has(e.uid)) continue;
    const d = d2(e.pos, u.pos); if (d < near && d <= (HUSK.lure + u.radius) ** 2) { near = d; best = e; }
  }
  return best;
}

/** 한 걸음: 새 살, 구름, 허물과 빼앗은 병사의 끝 */
export function tickBrood(a: ArenaState, dt: number): void {
  const now = a.b.time;
  for (const h of acts(a.heroes)) if (h.def.key === 'kecht') { const u = bodyOf(a, h); if (u && u.hp < u.stats.maxHp) heal(a, u, u.stats.maxHp * HUSK.regen * dt); }
  if (a.clouds.length) {
    a.clouds = a.clouds.filter((c) => now < c.until);
    if (Math.floor(now / CLOUD.every) !== Math.floor((now - dt) / CLOUD.every)) cloudTick(a);
  }
  if (!a.husks && !a.thralls) return;
  let husks = 0, thralls = 0;
  for (const u of a.b.units) {
    const i = a.info.get(u.uid); if (!i || u.hp <= 0) continue;
    if (i.husk) { if (now >= i.husk.until) crumble(a, u); else husks++; }
    else if (i.thrall) {
      if (now >= i.thrall.until) { u.hp = 0; emit(a.b, 'smoke', u.pos, PINK, { count: 6, speed: 40, life: 0.9, size: 7, drag: 2 }); emit(a.b, 'ember', u.pos, PINK, { count: 6, speed: 50, life: 0.8, size: 2.4 }); }
      else thralls++;
    }
  }
  a.husks = husks; a.thralls = thralls;
}
