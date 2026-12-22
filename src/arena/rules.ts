/**
 * 아레나 규칙: 피해·처치 보상·레벨·스킬·효과.
 * 원작의 step() 은 부르지 않는다. 다만 그림 층이 그대로 그릴 수 있게 원작과 같은 모양의
 * BattleState(병력·탄·효과·불티)에 결과를 적는다.
 */
import { unitById } from '../data/registry';
import type { BattleCtx } from '../engine/combat';
import { attackSound, deathFx, emit, explosionFx, heavyMark, hitFx, hitSound, sound } from '../engine/fx';
import { blockedAt, navOf } from '../engine/nav';
import { rand } from '../engine/rng';
import { spawnUnit } from '../engine/spawn';
import type { ActiveEffectState, BattleState, Controller, Effect, ProjectileState, Side, SoundKind, UnitState, Vec2 } from '../engine/types';
import { HEROES, MAX_LEVEL, UNLOCK, type ArenaHero, type HeroKey } from './heroes';
import { BASE_NAME, baseStage, ARENA_MISSION, CORE_POS, FOUNTAIN_R, MAP_H, MAP_W } from './map';

export type Kind = 'hero' | 'melee' | 'ranged' | 'siege' | 'tower' | 'core' | 'wraith';

/** 병력 하나에 딸린 아레나 정보 (uid 로 찾는다) */
export interface UnitInfo {
  kind: Kind;
  /** 영웅 번호 (영웅·망령) */
  hero: number | null;
  armor: number;
  xp: number;
  gold: number;
  splash: number;
  /** 포탑: 0 바깥 1 안쪽. 같은 적을 이어 때린 횟수와 상대 */
  tier?: number; ramp?: number; rampUid?: number;
  /** 병사가 나아갈 줄 (길 가운데에서 비켜선 만큼) */
  lane?: number;
}

export interface HeroSt {
  id: number;
  def: ArenaHero;
  side: Side;
  me: boolean;
  /** 컴퓨터가 움직이나 */
  ai: boolean;
  uid: number | null;
  level: number; xp: number;
  gold: number; atkBuy: number; defBuy: number;
  kills: number; deaths: number; assists: number; cs: number;
  dealt: number; taken: number;
  respawnAt: number; respawnFor: number;
  cds: [number, number, number, number];
  /** 이번 틱의 뜻: 걷는 방향(길이 0~1), 공격, 먼저 노릴 상대 */
  move: Vec2; attack: boolean; focus: number | null;
  spinUntil: number; brandUntil: number; beamUntil: number; skyUntil: number;
  /** 나를 때린 적 영웅 → 때린 시각 (도움 판정) */
  hurtBy: Map<number, number>;
  lastHurt: number; lastHit: number;
  brain: { mode: 'lane' | 'retreat'; think: number; strafe: number; dodge: number; castAt: number };
}

/** 효과(원작 모양)에 딸린 아레나 정보 */
interface FxInfo { hero: number; uid: number; dmg: number; slow?: number; slowFor?: number; stun?: number; hit: Set<number>; next: number }
interface Swing { at: number; uid: number; target: number; dmg: number }

export interface Popup { pos: Vec2; text: string; tone: 'deal' | 'take' | 'gold' | 'heal'; at: number; big: boolean }
export interface Feed { at: number; text: string; side: Side | null; key: number }

export interface ArenaState {
  b: BattleState;
  ctx: BattleCtx;
  heroes: HeroSt[];
  info: Map<number, UnitInfo>;
  /** 기지 핵 (그림은 지점이 그리므로 병력 목록에는 넣지 않는다) */
  cores: Record<Side, UnitState>;
  fx: Map<number, FxInfo>;
  swings: Swing[];
  /** 영웅을 때린 적 영웅(uid) → 때린 시각: 포탑이 먼저 노린다 */
  aggro: Map<number, number>;
  fallen: Array<{ pos: Vec2; at: number }>;
  popups: Popup[];
  feed: Feed[];
  nextWave: number; wave: number;
  firstBlood: boolean;
  winner: Side | null;
}

export const FALLEN_KEEP = 20;
/** 경험치를 나눠 갖는 거리 */
export const XP_RANGE = 640;
export const xpNeed = (level: number): number => 80 + 44 * level;
export const BUY_MAX = 6;
export const buyCost = (n: number): number => 250 + 90 * n;

export const other = (s: Side): Side => (s === 'player' ? 'enemy' : 'player');
export const d2 = (a: Vec2, b: Vec2): number => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const dist = (a: Vec2, b: Vec2): number => Math.sqrt(d2(a, b));

export const unitOf = (a: ArenaState, uid: number | null): UnitState | null => {
  if (uid === null) return null;
  for (const u of a.b.units) if (u.uid === uid) return u.hp > 0 ? u : null;
  for (const c of [a.cores.player, a.cores.enemy]) if (c.uid === uid) return c.hp > 0 ? c : null;
  return null;
};
export const bodyOf = (a: ArenaState, h: HeroSt): UnitState | null => unitOf(a, h.uid);
export const kindOf = (a: ArenaState, u: UnitState): Kind => a.info.get(u.uid)?.kind ?? 'melee';
export const heroOf = (a: ArenaState, u: UnitState): HeroSt | null => {
  const i = a.info.get(u.uid);
  return i?.kind === 'hero' && i.hero !== null ? a.heroes[i.hero] : null;
};
/** 그 편의 살아 있는 것 모두 (핵 포함) */
export function* living(a: ArenaState, side: Side): Generator<UnitState> {
  for (const u of a.b.units) if (u.side === side && u.hp > 0) yield u;
  if (a.cores[side].hp > 0) yield a.cores[side];
}
export const towersOf = (a: ArenaState, side: Side): UnitState[] =>
  a.b.units.filter((u) => u.side === side && u.hp > 0 && a.info.get(u.uid)?.kind === 'tower');

export const stunned = (a: ArenaState, u: UnitState): boolean => a.b.time < u.slowUntil && u.slowFactor <= 0;
export const inSky = (a: ArenaState, u: UnitState): boolean => u.skyUntil !== undefined && a.b.time < u.skyUntil;
/** 지금은 칠 수 없나: 하늘에 뜬 레녹스, 앞 포탑이 남은 안쪽 포탑과 핵 */
export function guarded(a: ArenaState, u: UnitState): boolean {
  if (inSky(a, u)) return true;
  const i = a.info.get(u.uid);
  if (!i) return false;
  if (i.kind === 'core') return towersOf(a, u.side).length > 0;
  if (i.kind === 'tower' && i.tier === 1) return towersOf(a, u.side).some((t) => a.info.get(t.uid)?.tier === 0);
  return false;
}

/* ───────────── 능력치 ───────────── */

export const heroHp = (h: HeroSt): number => Math.round((h.def.hp + h.def.hpUp * (h.level - 1)) * (1 + 0.06 * h.defBuy));
export const heroAtk = (h: HeroSt): number => (h.def.atk + h.def.atkUp * (h.level - 1)) * (1 + 0.07 * h.atkBuy);
export const heroArmor = (h: HeroSt): number => h.def.armor + h.def.armorUp * (h.level - 1) + 5 * h.defBuy;
export const skillMul = (h: HeroSt): number => (1 + 0.1 * (h.level - 1)) * (1 + 0.06 * h.atkBuy);
export const skillOpen = (h: HeroSt, i: number): boolean => h.level >= UNLOCK[i];

/** 레벨·강화가 바뀌면 몸의 수치를 다시 적는다. 늘어난 최대 체력만큼은 바로 찬다 */
export function refreshHero(a: ArenaState, h: HeroSt): void {
  const u = bodyOf(a, h);
  if (u) {
    const max = heroHp(h);
    u.hp = Math.min(max, u.hp + Math.max(0, max - u.stats.maxHp));
    u.stats = { ...u.stats, maxHp: max, attackDamage: heroAtk(h) };
    const i = a.info.get(u.uid);
    if (i) i.armor = heroArmor(h);
  }
  if (h.me && a.b.heroes?.player) a.b.heroes.player.rank = h.level >= 9 ? 5 : h.level >= 6 ? 3 : h.level >= 3 ? 1 : 0;
}

export function give(a: ArenaState, h: HeroSt, xp: number, gold: number): void {
  h.gold += gold;
  if (h.level >= MAX_LEVEL) return;
  h.xp += xp;
  while (h.level < MAX_LEVEL && h.xp >= xpNeed(h.level)) {
    h.xp -= xpNeed(h.level);
    h.level++;
    refreshHero(a, h);
    const u = bodyOf(a, h);
    if (u) { emit(a.b, 'ring', u.pos, h.def.color, { life: 0.7, size: 60 }); emit(a.b, 'ember', u.pos, h.def.color, { count: 10, speed: 90, life: 0.8, size: 2.6 }); }
    if (h.me) sound(a.b, 'upgrade');
  }
  if (h.level >= MAX_LEVEL) h.xp = 0;
}

export function buy(a: ArenaState, h: HeroSt, what: 'atk' | 'def'): boolean {
  const n = what === 'atk' ? h.atkBuy : h.defBuy;
  if (n >= BUY_MAX || h.gold < buyCost(n) || a.winner) return false;
  h.gold -= buyCost(n);
  if (what === 'atk') h.atkBuy++; else h.defBuy++;
  refreshHero(a, h);
  return true;
}

export function say(a: ArenaState, text: string, side: Side | null): void {
  a.feed.push({ at: a.b.time, text, side, key: a.b.nextId++ });
  if (a.feed.length > 6) a.feed.shift();
}
function pop(a: ArenaState, pos: Vec2, text: string, tone: Popup['tone'], big = false): void {
  if (a.popups.length > 40) a.popups.shift();
  a.popups.push({ pos: { x: pos.x + (rand(a.b) - 0.5) * 26, y: pos.y }, text, tone, at: a.b.time, big });
}

/** 3분이 지나면 건물이 갈수록 물러진다: 판이 끝없이 늘어지지 않게 (1분마다 +35%) */
export const siegeTime = (t: number): number => 1 + 0.35 * Math.max(0, t / 60 - 3);

/* ───────────── 피해와 처치 ───────────── */

export interface HitFrom { hero: number | null; uid: number | null; basic?: boolean; pos?: Vec2 }

export function hurt(a: ArenaState, t: UnitState, raw: number, from: HitFrom): number {
  const b = a.b, i = a.info.get(t.uid);
  if (t.hp <= 0 || !i || a.winner || guarded(a, t)) return 0;
  const src = from.hero !== null ? a.heroes[from.hero] : null;
  const who = i.kind === 'hero' && i.hero !== null ? a.heroes[i.hero] : null;
  let dmg = raw * (100 / (100 + i.armor));
  if (who) {
    if (b.time < who.spinUntil) dmg *= 0.75;
    if (b.time < who.brandUntil) dmg *= 0.8;
  }
  if (i.kind === 'tower' || i.kind === 'core') {
    // 병사 없이 혼자 건물을 치면 거의 안 들어간다 (몰래 부수기 막기)
    let escort = false;
    for (const u of living(a, other(t.side))) { const k = a.info.get(u.uid)?.kind; if (k !== 'hero' && k !== 'tower' && k !== 'core' && d2(u.pos, t.pos) < 330 * 330) { escort = true; break; } }
    if (!escort) dmg *= 0.3;
    if (from.hero === null) dmg *= 1.7; // 병사는 건물을 잘 부순다
    dmg *= siegeTime(b.time);
    if (!from.basic && src) dmg *= 0.35; // 스킬은 건물에 약하다
  }
  dmg = Math.min(t.hp, dmg);
  const stage = i.kind === 'core' || i.kind === 'tower' ? baseStage(t.hp, t.stats.maxHp) : 0;
  t.hp -= dmg;
  t.hitFlash = 0.12;
  t.hurtAt = b.time;
  if (who) {
    who.lastHurt = b.time; who.taken += dmg;
    if (src) { who.hurtBy.set(src.id, b.time); if (src.uid !== null) a.aggro.set(src.uid, b.time); }
  }
  if (src) {
    src.dealt += who ? dmg : 0;
    if (who) src.lastHit = b.time;
    const sb = bodyOf(a, src);
    if (sb && i.kind !== 'tower' && i.kind !== 'core') {
      const back = (b.time < src.brandUntil ? 0.3 : 0) + (from.basic || src.def.lifesteal ? src.def.lifesteal : 0);
      if (back > 0) sb.hp = Math.min(sb.stats.maxHp, sb.hp + dmg * back * (who ? 1 : 0.6));
    }
  }
  // 스킬로 병사를 쓸어 담을 때는 숫자를 띄우지 않는다 (한꺼번에 몰려 정작 영웅 피해가 안 보인다)
  if (src?.me && dmg >= 1 && (who || from.basic)) pop(a, t.pos, String(Math.round(dmg)), 'deal', dmg >= 90);
  else if (who?.me && dmg >= 1) pop(a, t.pos, String(Math.round(dmg)), 'take', dmg >= 90);
  if (i.kind === 'core') { const p = b.points[t.side === 'player' ? 'coreBlue' : 'coreRed']; p.hp = t.hp; p.hitFlash = 0.12; sound(b, 'baseHit', t.pos); }
  if (i.kind === 'core' || i.kind === 'tower') baseBreak(a, t, stage, i.kind === 'core');
  if (t.hp <= 0) fell(a, t, i, src, from);
  return dmg;
}

/** 본진·포탑이 한 단계 무너질 때 (모습은 citadel.ts 가 체력을 보고 바꾼다) */
function baseBreak(a: ArenaState, t: UnitState, from: number, core: boolean): void {
  const to = baseStage(t.hp, t.stats.maxHp);
  if (to <= from || to > 3) return;
  if (!core) { explosionFx(a.b, { x: t.pos.x, y: t.pos.y + 14 }, 60, '#ffb35a'); return; } // 포탑은 자주 무너지니 알림 글 없이
  say(a, `${BASE_NAME[t.side]} ${['외벽이 무너졌습니다', '탑이 꺾였습니다', '핵이 드러났습니다'][to - 1]}`, other(t.side));
  explosionFx(a.b, { x: t.pos.x + (to - 2) * 40, y: t.pos.y + 30 }, 120, '#ffb35a');
  a.b.shake = Math.max(a.b.shake, 0.5 + to * 0.15);
}

function fell(a: ArenaState, t: UnitState, i: UnitInfo, src: HeroSt | null, from: HitFrom): void {
  const b = a.b, foes = a.heroes.filter((h) => h.side !== t.side);
  deathFx(b, t.pos, t.radius, i.kind === 'hero' && i.hero !== null ? a.heroes[i.hero].def.color : '#c9c2b2', unitById.get(t.defId));
  if (i.kind === 'wraith') return;
  if (i.kind === 'melee' || i.kind === 'ranged' || i.kind === 'siege') {
    a.fallen.push({ pos: { ...t.pos }, at: b.time });
    const near = foes.filter((h) => { const u = bodyOf(a, h); return u && d2(u.pos, t.pos) < XP_RANGE * XP_RANGE; });
    // 여럿이 나누면 한 사람 몫은 줄지만 합은 조금 는다
    const share = near.length ? i.xp * (1 + 0.25 * (near.length - 1)) / near.length : 0;
    for (const h of near) give(a, h, share, src === h ? i.gold : i.gold * 0.35);
    if (src && src.side !== t.side) { src.cs++; if (src.me) pop(a, t.pos, `+${i.gold}`, 'gold'); }
    return;
  }
  if (i.kind === 'tower') {
    explosionFx(b, t.pos, 130, '#ffb35a');
    for (const h of foes) give(a, h, 60, 130);
    say(a, `${t.side === 'enemy' ? '적' : '아군'} ${i.tier === 0 ? '바깥' : '안쪽'} 포탑이 무너졌습니다`, other(t.side));
    sound(b, t.side === 'enemy' ? 'captureWin' : 'captureLose');
    return;
  }
  if (i.kind === 'core') {
    a.winner = other(t.side);
    b.outcome = a.winner === 'player' ? 'victory' : 'defeat';
    explosionFx(b, t.pos, 240, '#ffb35a');
    return;
  }
  const v = i.hero !== null ? a.heroes[i.hero] : null;
  if (!v) return;
  v.deaths++; v.uid = null;
  v.respawnFor = 6 + v.level * 2.2 + Math.min(12, b.time / 60);
  v.respawnAt = b.time + v.respawnFor;
  v.spinUntil = v.brandUntil = v.beamUntil = v.skyUntil = 0;
  // 막타가 병사·포탑이어도 방금 때린 적 영웅이 있으면 그 영웅의 처치로 친다
  const recent = [...v.hurtBy].filter(([, at]) => b.time - at < 8).sort((p, q) => q[1] - p[1]);
  const killer = src ?? (recent.length ? a.heroes[recent[0][0]] : null);
  v.hurtBy.clear();
  const worth = Math.max(100, 190 + 22 * (v.level - (killer?.level ?? v.level)));
  if (killer) {
    killer.kills++;
    const first = !a.firstBlood; a.firstBlood = true;
    give(a, killer, 60 + 22 * v.level, worth + (first ? 80 : 0));
    if (killer.me) pop(a, t.pos, `+${worth + (first ? 80 : 0)}`, 'gold', true);
    for (const [id] of recent) if (id !== killer.id) { a.heroes[id].assists++; give(a, a.heroes[id], 40 + 14 * v.level, worth * 0.5); }
    say(a, `${first ? '첫 처치! ' : ''}${tag(killer)} → ${tag(v)}`, killer.side);
  } else say(a, `${tag(v)} 쓰러짐${from.uid !== null && a.info.get(from.uid)?.kind === 'tower' ? ' (포탑)' : ''}`, other(v.side));
  sound(b, v.side === 'enemy' ? 'captureWin' : 'captureLose');
}
export const tag = (h: HeroSt): string => (h.me ? `${h.def.name}(나)` : h.side === 'player' ? h.def.name : `적 ${h.def.name}`);

export function slow(a: ArenaState, u: UnitState, by: number, sec: number): void {
  const k = kindOf(a, u);
  if (k === 'tower' || k === 'core') return;
  const f = 1 - by;
  if (a.b.time < u.slowUntil && u.slowFactor < f) return; // 더 센 묶임은 덮어쓰지 않는다
  u.slowFactor = f; u.slowUntil = a.b.time + sec;
}

function blast(a: ArenaState, side: Side, pos: Vec2, r: number, dmg: number, from: HitFrom, each?: (u: UnitState) => void): number {
  let n = 0;
  for (const u of [...living(a, other(side))]) {
    if (d2(u.pos, pos) > (r + u.radius) ** 2) continue;
    hurt(a, u, dmg, from); n++;
    if (u.hp > 0) each?.(u);
  }
  return n;
}

/* ───────────── 평타 ───────────── */

export const reach = (u: UnitState, t: UnitState): number => u.stats.attackRange + t.radius + u.radius;
export const inReach = (u: UnitState, t: UnitState): boolean => d2(u.pos, t.pos) <= reach(u, t) ** 2;

const SHOT: Record<string, SoundKind> = {
  bullet: 'shotLight', tracer: 'shotLight', shell: 'shotHeavy', grenade: 'shotHeavy', rail: 'shotRail', beam: 'shotBeam', missile: 'shotMissile',
};

/** 휘두르거나 쏜다. 쏠 수 없으면 false */
export function strike(a: ArenaState, u: UnitState, t: UnitState): boolean {
  const def = unitById.get(u.defId), b = a.b, i = a.info.get(u.uid);
  if (!def || !i || u.cooldown > 0 || stunned(a, u) || inSky(a, u) || guarded(a, t) || !inReach(u, t)) return false;
  const dir = Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x);
  u.facing = u.turretAngle = dir;
  u.cooldown = u.stats.attackCooldown;
  u.recoil = 1; u.targetUid = t.uid;
  let dmg = u.stats.attackDamage;
  if (i.kind === 'tower') {
    // 포탑: 같은 상대를 이어 때릴수록 아프다
    i.ramp = i.rampUid === t.uid ? Math.min(4, (i.ramp ?? 0) + 1) : 0; i.rampUid = t.uid;
    const k = kindOf(a, t);
    if (k === 'hero') dmg *= 1 + 0.35 * i.ramp;
  }
  if (def.projectile.cleave || def.projectile.speed <= 0 && def.projectile.style !== 'beam') {
    u.swingAt = b.time;
    attackSound(b, def, 'slash', u.pos, true);
    a.swings.push({ at: b.time + 0.2, uid: u.uid, target: t.uid, dmg });
    return true;
  }
  u.muzzleFlash = 0.06;
  const barrel = u.radius + 4, from = { x: u.pos.x + Math.cos(dir) * barrel, y: u.pos.y + Math.sin(dir) * barrel };
  const p: ProjectileState = {
    id: b.nextId++, ownerUid: u.uid, side: u.side, from, pos: { ...from }, target: { ...t.pos }, targetUid: t.uid, targetPointId: null,
    damage: dmg, siegeMultiplier: 1, def: { ...def.projectile, speed: Math.max(560, def.projectile.speed) }, progress: def.projectile.style === 'beam' ? 1 : 0, trail: [], impacted: false, fade: 0,
  };
  b.projectiles.push(p);
  attackSound(b, def, SHOT[def.projectile.style] ?? 'shotLight', from, false, def.projectile.style);
  return true;
}

export function updateSwings(a: ArenaState): void {
  const b = a.b;
  a.swings = a.swings.filter((w) => {
    if (b.time < w.at) return true;
    const u = unitOf(a, w.uid), t = unitOf(a, w.target);
    if (!u) return false;
    const def = unitById.get(u.defId), i = a.info.get(u.uid), pj = def?.projectile;
    if (!def || !i || !pj) return false;
    const src: HitFrom = { hero: i.hero, uid: u.uid, basic: true };
    const tip = { x: u.pos.x + Math.cos(u.facing) * u.stats.attackRange * 0.8, y: u.pos.y + Math.sin(u.facing) * u.stats.attackRange * 0.8 };
    // 벨로의 평타는 앞쪽 반원을 휩쓴다: 노린 적은 온전히, 곁의 적은 절반
    if (i.kind === 'hero') {
      for (const e of [...living(a, other(u.side))]) {
        if (e === t) continue;
        const da = Math.atan2(e.pos.y - u.pos.y, e.pos.x - u.pos.x) - u.facing;
        if (d2(e.pos, u.pos) < (u.stats.attackRange + 24 + e.radius) ** 2 && Math.cos(da) > 0.3) hurt(a, e, w.dmg * 0.5, src);
      }
    }
    if (t && d2(t.pos, u.pos) < (reach(u, t) + 40) ** 2) {
      hurt(a, t, w.dmg, src);
      hitSound(b, def, pj.style, unitById.get(t.defId) ?? 'metal', t.pos, w.dmg); heavyMark(b, u, t, u.pos, w.dmg);
      emit(b, 'spark', t.pos, pj.color ?? '#ffb347', { count: 5, speed: 130, life: 0.25, size: 2.2 });
    } else emit(b, 'spark', tip, pj.color ?? '#ffb347', { count: 3, speed: 90, life: 0.2, size: 2 });
    return false;
  });
}

export function updateShots(a: ArenaState, dt: number): void {
  const b = a.b, keep: ProjectileState[] = [];
  for (const p of b.projectiles) {
    if (p.impacted) { p.fade -= dt; if (p.fade > 0) keep.push(p); continue; }
    const t = unitOf(a, p.targetUid);
    if (t) p.target = { ...t.pos }; // 평타는 따라간다 (걸어서 피하는 것은 스킬만)
    const left = Math.max(1, dist(p.pos, p.target)), go = p.def.speed * dt;
    p.trail.push({ ...p.pos }); if (p.trail.length > (p.def.trailLength ?? 8)) p.trail.shift();
    if (p.progress < 1 && go < left) {
      p.pos.x += (p.target.x - p.pos.x) * go / left; p.pos.y += (p.target.y - p.pos.y) * go / left;
      const total = dist(p.from, p.pos) + (left - go);
      p.progress = Math.min(0.999, dist(p.from, p.pos) / Math.max(1, total));
      keep.push(p); continue;
    }
    p.pos = { ...p.target }; p.progress = 1; p.impacted = true;
    const i = a.info.get(p.ownerUid), src: HitFrom = { hero: i?.hero ?? null, uid: p.ownerUid, basic: true };
    const splash = i?.splash ?? 0;
    if (t) { hurt(a, t, p.damage, src); hitSound(b, undefined, p.def.style, unitById.get(t.defId) ?? 'metal', t.pos, p.damage); }
    if (splash > 0) for (const e of [...living(a, other(p.side))]) if (e !== t && d2(e.pos, p.pos) < (splash + e.radius) ** 2) hurt(a, e, p.damage * 0.5, src);
    hitFx(b, p.pos, p.def.color ?? '#ffe0a0', splash > 0);
    if (p.def.style === 'beam' || p.def.style === 'rail') { p.fade = 0.14; keep.push(p); }
  }
  b.projectiles = keep;
}

/* ───────────── 스킬 ───────────── */

function startFx(a: ArenaState, h: HeroSt, u: UnitState, effect: Effect, pos: Vec2, dir: number, skill: string, more: Partial<FxInfo> & { follow?: boolean; ult?: boolean }): ActiveEffectState {
  const e: ActiveEffectState = {
    id: a.b.nextId++, effect, side: h.side, pos: { ...pos }, dir, elapsed: 0, ticks: 0, hp: 0, scale: 1, done: false, sourceSkillId: skill,
    ...(more.follow ? { fromUid: u.uid } : {}), ...(more.ult ? { ult: true as const, owner: 'player' as const } : {}),
  };
  a.b.effects.push(e);
  a.fx.set(e.id, { hero: h.id, uid: u.uid, dmg: more.dmg ?? 0, slow: more.slow, slowFor: more.slowFor, stun: more.stun, hit: new Set(), next: 0 });
  return e;
}

/** 바위에 막히지 않는 곳까지만 뛴다 */
function leap(a: ArenaState, u: UnitState, to: Vec2): Vec2 {
  const nav = navOf(ARENA_MISSION), from = { ...u.pos };
  let at = { ...from };
  for (let k = 20; k >= 1; k--) {
    const p = { x: from.x + (to.x - from.x) * k / 20, y: from.y + (to.y - from.y) * k / 20 };
    if (p.x > 40 && p.y > 40 && p.x < MAP_W - 40 && p.y < MAP_H - 40 && !(nav && blockedAt(nav, p))) { at = p; break; }
  }
  u.pos = at; u.leapFrom = from; u.leapAt = a.b.time;
  sound(a.b, 'thrust', from);
  emit(a.b, 'smoke', from, '#9fb4c0', { count: 6, speed: 60, life: 0.8, size: u.radius, drag: 1.5 });
  return at;
}

export function canCast(a: ArenaState, h: HeroSt, i: number): boolean {
  const u = bodyOf(a, h);
  return !!u && !a.winner && skillOpen(h, i) && h.cds[i] <= 0 && !stunned(a, u) && !inSky(a, u);
}

/** 스킬을 쓴다. at 은 노린 땅 (self 는 무시) */
export function cast(a: ArenaState, h: HeroSt, i: number, at: Vec2): boolean {
  const u = bodyOf(a, h);
  if (!u || !canCast(a, h, i)) return false;
  const sk = h.def.skills[i], b = a.b, m = skillMul(h), D = sk.dmg * m;
  let dx = at.x - u.pos.x, dy = at.y - u.pos.y;
  let len = Math.hypot(dx, dy);
  if (len < 1) { dx = Math.cos(u.facing); dy = Math.sin(u.facing); len = 1; }
  const dir = Math.atan2(dy, dx), far = Math.min(len, sk.range);
  const p = { x: u.pos.x + Math.cos(dir) * far, y: u.pos.y + Math.sin(dir) * far };
  if (sk.aim !== 'self') u.facing = u.turretAngle = dir;
  h.cds[i] = sk.cd;
  u.cast = { id: i === 3 ? 'ult' : sk.icon, at: b.time };
  if (i === 3) { sound(b, 'ult'); say(a, `${tag(h)}: ${sk.name}`, h.side); } else sound(b, 'skill', u.pos);
  switch (sk.id) {
    case 'leap': case 'dive': {
      const to = leap(a, u, p);
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.42 }, to, dir, sk.icon, { dmg: D, slow: 0.4, slowFor: 1 });
      break;
    }
    case 'spin':
      h.spinUntil = b.time + 3;
      startFx(a, h, u, { kind: 'zone', radius: sk.size, duration: 3, tickInterval: 0.3, damagePerTick: D, spin: true }, u.pos, dir, sk.icon, { dmg: D, follow: true });
      break;
    case 'wave':
      startFx(a, h, u, { kind: 'beam', width: sk.size, length: sk.range, damagePerSecond: D, duration: 0.4, wave: true }, u.pos, dir, sk.icon, { dmg: D });
      break;
    case 'brand':
      h.brandUntil = b.time + 8;
      // 전용 연출(검이 꽂히는 그림)은 원작이 '내 사령관' 몸을 찾아 그리므로 내 영웅일 때만 쓴다
      startFx(a, h, u, { kind: 'zone', radius: sk.size, duration: 8, tickInterval: 0.5, damagePerTick: D }, u.pos, dir, 'ult_velo', { dmg: D, ult: h.me });
      break;
    case 'unibeam':
      h.beamUntil = b.time + 1.6;
      startFx(a, h, u, { kind: 'beam', width: sk.size, length: sk.range, damagePerSecond: D, duration: 1.6 }, u.pos, dir, sk.icon, { dmg: D, follow: true });
      break;
    case 'swarm':
      startFx(a, h, u, { kind: 'bombardment', shells: 10, interval: 0.09, spread: sk.size, shellRadius: 52, damagePerShell: D }, p, dir, sk.icon, { dmg: D });
      break;
    case 'sky':
      h.skyUntil = b.time + 5;
      u.skyFrom = b.time; u.skyUntil = b.time + 5;
      startFx(a, h, u, { kind: 'bombardment', shells: 26, interval: 0.18, spread: sk.size, shellRadius: 60, damagePerShell: D }, u.pos, dir, 'lnx_swarm', { dmg: D });
      break;
    case 'toll':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.55 }, p, dir, sk.icon, { dmg: D });
      break;
    case 'chains':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.4 }, p, dir, sk.icon, { dmg: D, stun: 1.2 });
      break;
    case 'ashfall':
      startFx(a, h, u, { kind: 'bombardment', shells: 8, interval: 0.14, spread: sk.size, shellRadius: 60, damagePerShell: D }, p, dir, sk.icon, { dmg: D, slow: 0.3, slowFor: 1.2 });
      break;
    case 'march': {
      const near = a.fallen.filter((f) => b.time - f.at < FALLEN_KEEP && d2(f.pos, u.pos) < sk.range ** 2).slice(-8);
      while (near.length < 4) { const w = rand(b) * Math.PI * 2; near.push({ pos: { x: u.pos.x + Math.cos(w) * 60, y: u.pos.y + Math.sin(w) * 60 }, at: b.time }); }
      a.fallen = a.fallen.filter((f) => !near.includes(f));
      const uids: number[] = [];
      for (const f of near) {
        const w = addUnit(a, 'cha_wraith', h.side, h.side === 'player' ? 'allyAI' : 'enemyAI', f.pos, { kind: 'wraith', hero: h.id, armor: 10, xp: 0, gold: 0, splash: 0 },
          { hp: 260 + 45 * h.level, atk: 22 + 4 * h.level, cd: 0.8, range: 40, speed: 150, body: 11 });
        w.expireAt = b.time + 10; w.echo = true; uids.push(w.uid);
        emit(b, 'ember', f.pos, h.def.color, { count: 8, speed: 60, life: 0.9, size: 2.6 });
      }
      if (h.me) (b.ultRuns ??= []).push({ kind: 'deadMarch', who: 'player', uids, until: b.time + 10, burst: 0 });
      break;
    }
  }
  return true;
}

export function updateFx(a: ArenaState, dt: number): void {
  const b = a.b;
  for (const e of [...b.effects]) {
    const x = a.fx.get(e.id), k = e.effect;
    if (!x) { e.done = true; continue; }
    e.elapsed += dt;
    const h = a.heroes[x.hero], from: HitFrom = { hero: x.hero, uid: x.uid };
    const mark = (u: UnitState) => { if (x.stun) { u.slowFactor = 0; u.slowUntil = b.time + (kindOf(a, u) === 'tower' || kindOf(a, u) === 'core' ? 0 : x.stun); } else if (x.slow) slow(a, u, x.slow, x.slowFor ?? 1); };
    if (e.fromUid !== undefined) { const o = unitOf(a, e.fromUid); if (o) { e.pos.x = o.pos.x; e.pos.y = o.pos.y; } else { e.done = true; continue; } }
    if (k.kind === 'damageArea') {
      if (e.elapsed < (k.delay ?? 0)) continue;
      blast(a, e.side, e.pos, k.radius, x.dmg, from, mark);
      explosionFx(b, e.pos, k.radius, h.def.color);
      e.done = true;
    } else if (k.kind === 'bombardment') {
      while (e.ticks < k.shells && e.elapsed >= e.ticks * k.interval) {
        const w = rand(b) * Math.PI * 2, r = Math.sqrt(rand(b)) * k.spread, body = unitOf(a, x.uid);
        if (body) startFx(a, h, body, { kind: 'damageArea', radius: k.shellRadius, damage: x.dmg, delay: 0.55 }, { x: e.pos.x + Math.cos(w) * r, y: e.pos.y + Math.sin(w) * r }, 0, e.sourceSkillId ?? '', { dmg: x.dmg, slow: x.slow, slowFor: x.slowFor });
        e.ticks++;
      }
      if (e.ticks >= k.shells) e.done = true;
    } else if (k.kind === 'zone') {
      while (e.elapsed >= (e.ticks + 1) * k.tickInterval && e.ticks * k.tickInterval < k.duration - 1e-6) { e.ticks++; blast(a, e.side, e.pos, k.radius, x.dmg, from); }
      if (e.elapsed >= k.duration) e.done = true;
    } else if (k.kind === 'beam') {
      const cx = Math.cos(e.dir), cy = Math.sin(e.dir), wave = !!k.wave;
      const tick = !wave && e.elapsed >= x.next;
      if (tick) x.next += 0.2;
      if (wave || tick) for (const u of [...living(a, other(e.side))]) {
        const rx = u.pos.x - e.pos.x, ry = u.pos.y - e.pos.y, along = rx * cx + ry * cy, side = Math.abs(ry * cx - rx * cy);
        const lim = wave ? k.length * Math.min(1, e.elapsed / k.duration) : k.length;
        if (along < -u.radius || along > lim + u.radius || side > k.width / 2 + u.radius || (wave && x.hit.has(u.uid))) continue;
        x.hit.add(u.uid); hurt(a, u, x.dmg, from);
        emit(b, 'spark', u.pos, h.def.color, { count: 3, speed: 120, life: 0.25, size: 2.2 });
      }
      if (e.elapsed >= k.duration) e.done = true;
    } else e.done = true;
  }
  if (b.effects.some((e) => e.done)) { for (const e of b.effects) if (e.done) a.fx.delete(e.id); b.effects = b.effects.filter((e) => !e.done); }
}

/* ───────────── 병력 만들기 ───────────── */

export interface Body { hp: number; atk: number; cd: number; range: number; speed: number; body: number }
export function addUnit(a: ArenaState, defId: string, side: Side, ctl: Controller, pos: Vec2, info: UnitInfo, s: Body): UnitState {
  const u = spawnUnit(a.b, defId, side, ctl, pos);
  if (!u) throw new Error(`아레나 병력 없음: ${defId}`);
  u.stats = { ...u.stats, maxHp: s.hp, maxShield: undefined, shieldRegen: undefined, attackDamage: s.atk, attackCooldown: s.cd, attackRange: s.range, moveSpeed: s.speed };
  u.hp = s.hp; u.shield = 0; u.radius = s.body; u.veiledUntil = undefined;
  a.info.set(u.uid, info);
  return u;
}

export function spawnHero(a: ArenaState, h: HeroSt): void {
  const c = CORE_POS[h.side], k = a.heroes.filter((x) => x.side === h.side).indexOf(h);
  const pos = { x: c.x + (h.side === 'player' ? 1 : -1) * 110, y: c.y + (k - 1) * 90 };
  const ctl: Controller = h.me ? 'player' : h.side === 'player' ? 'allyAI' : 'enemyAI';
  const u = addUnit(a, h.def.unitId, h.side, ctl, pos, { kind: 'hero', hero: h.id, armor: heroArmor(h), xp: 0, gold: 0, splash: h.def.splash },
    { hp: heroHp(h), atk: heroAtk(h), cd: h.def.atkCd, range: h.def.range, speed: h.def.speed, body: h.def.body });
  h.uid = u.uid; h.respawnAt = 0; h.hurtBy.clear(); h.brain.mode = 'lane';
  if (h.me && a.b.heroes?.player) a.b.heroes.player.uid = u.uid;
  refreshHero(a, h);
  emit(a.b, 'ring', pos, h.def.color, { life: 0.8, size: 70 });
}

export const atFountain = (a: ArenaState, h: HeroSt): boolean => { const u = bodyOf(a, h); return !!u && d2(u.pos, CORE_POS[h.side]) < FOUNTAIN_R ** 2; };
export const newHero = (id: number, key: HeroKey, side: Side, me: boolean, ai: boolean): HeroSt => ({
  id, def: HEROES[key], side, me, ai, uid: null, level: 1, xp: 0, gold: 0, atkBuy: 0, defBuy: 0, kills: 0, deaths: 0, assists: 0, cs: 0, dealt: 0, taken: 0,
  respawnAt: 0, respawnFor: 0, cds: [0, 0, 0, 0], move: { x: 0, y: 0 }, attack: false, focus: null, spinUntil: 0, brandUntil: 0, beamUntil: 0, skyUntil: 0,
  hurtBy: new Map(), lastHurt: -99, lastHit: -99, brain: { mode: 'lane', think: 0, strafe: 1, dodge: 0, castAt: 0 },
});
