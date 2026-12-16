/**
 * 5.16 미로 (위상 · 틈 장난꾼).
 * - 틈 덫: 충전이 차면 아군 곁에 덫을 놓는다 (최대 maxTraps 개, 넘치면 가장 오래된 덫이 닫혀 사라진다).
 *   덫을 밟은 적은 삼켜져(보이지 않고 맞지 않으며 움직이지 못함) 잠깐 뒤 출구로 나와 daze 초 어지럽다.
 *   덫 하나는 capacity 마리를 삼키면 닫혀 reopen 초 뒤 다시 열린다.
 *   큰 적(중장갑·덩치 큰 적)·보스·경로를 따라가는 적(열차·요격·추격 표적)은 삼키지 않고 bigSlow 초 느려진다 (경로·집계를 깨지 않게).
 *   시설은 받지 않는다.
 * - 출구: 플레이어가 놓는 한 곳 (놓지 않았으면 집결지·기지 앞). 출구를 옮기면 lock 초 동안 내보내지 못하고 틈 속에 쌓아 둔다.
 * - 되돌리기·접힌 길·어지럼 파동·큰 미로 효과 (effects.ts 가 부른다), 헤매기 걸음 (simulation.updateUnitAI 가 부른다).
 */
import { unitById } from '../data/registry';
import type { BattleCtx } from './combat';
import { dist2 } from './combat';
import { fearKind, keyedBuff } from './fear';
import { emit, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { blockedAt, navOf } from './nav';
import { spawnUnit } from './spawn';
import type { BattleState, CommanderMechanic, MechanicOwner, UnitState, Vec2 } from './types';

export type RiftMech = Extract<CommanderMechanic, { type: 'riftTrap' }>;
/** 위상 청록 · 틈 속 남빛 */
export const RIFT_COLOR = '#7fe9ff';
export const RIFT_DARK = '#15265a';
export const DAZE_COLOR = '#bff6ff';
/** 삼킨 적이 틈 속을 지나는 시간 (출구가 잠겨 있지 않을 때) */
export const RIFT_TRANSIT = 0.4;
/** 큰 미로 안 내 병력 버프 이름 */
export const MAZE_GUARD_KEY = 'mazeGuard';

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];

export function riftMech(s: BattleState, who: MechanicOwner): RiftMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'riftTrap' ? m : null;
}

/** 큰 적: 중장갑이거나 덩치(반지름 20 이상)가 크다 */
export const isBigFoe = (u: UnitState): boolean => tagsOf(u).includes('heavy') || u.radius >= 20;

/** 덫이 이 적을 어떻게 다루는가: 삼킴 / 느려짐(큰 적·보스·경로 적) / 받지 않음(시설·이미 삼킨 적) */
export function swallowKind(u: UnitState): 'swallow' | 'slow' | null {
  if (u.hp <= 0 || u.riftHeld) return null;
  const k = fearKind(u);
  if (!k) return null;
  if (k === 'slow' || isBigFoe(u)) return 'slow';
  return 'swallow';
}

/** 지금 어지러운가 */
export const isDazed = (s: BattleState, u: UnitState): boolean => (u.dazedUntil ?? 0) > s.time;

/** 어지럽힌다: sec 초 움직이지도 쏘지도 못한다 */
export function dazeUnit(s: BattleState, u: UnitState, sec: number): void {
  if (u.hp <= 0 || sec <= 0 || u.stats.moveSpeed <= 0) return;
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + sec);
  u.cooldown = Math.max(u.cooldown, sec);
  u.dazedUntil = Math.max(u.dazedUntil ?? 0, s.time + sec);
  u.vel.x = 0; u.vel.y = 0;
  emit(s, 'ring', u.pos, DAZE_COLOR, { life: Math.min(1, sec), size: u.radius * 2.6 });
}

/** 느려진다 (덫·되돌리기가 큰 적에게). 이미 더 세게 느려졌으면 그대로 */
export function riftSlow(s: BattleState, u: UnitState, sec: number, factor = 0.5): void {
  if (u.stats.moveSpeed <= 0 || sec <= 0) return;
  if (!(s.time < u.slowUntil && u.slowFactor <= factor)) { u.slowFactor = factor; u.slowUntil = s.time + sec; }
}

/* ───────────── 덫 ───────────── */

/** 놓여 있는 덫 (없어진 덫은 목록에서 지운다) */
export function liveTraps(s: BattleState, who: MechanicOwner = 'player'): Array<{ unit: UnitState; readyAt: number; n: number }> {
  const st = mstate(s, who);
  const out: Array<{ unit: UnitState; readyAt: number; n: number }> = [];
  const keep: NonNullable<typeof st.traps> = [];
  for (const t of st.traps ?? []) {
    const u = s.units.find((x) => x.uid === t.uid && x.hp > 0);
    if (!u) continue;
    keep.push(t);
    out.push({ unit: u, readyAt: t.readyAt, n: t.n });
  }
  st.traps = keep;
  return out;
}

/** 열려 있는(삼킬 수 있는) 덫 수 */
export const openTraps = (s: BattleState, who: MechanicOwner = 'player'): number => liveTraps(s, who).filter((t) => t.readyAt <= s.time).length;

/** 덫·출구 유닛을 맞지 않고 적이 노리지 않게 만든다 */
function untouchable(u: UnitState): void {
  u.invulnUntil = 1e9; u.veiledUntil = 1e9; u.revealAt = 0;
}

/** 덫을 놓는다. 넘치면 가장 오래된 덫이 닫힌다 */
export function placeTrap(s: BattleState, m: RiftMech, pos: Vec2, who: MechanicOwner): UnitState | null {
  const trap = spawnUnit(s, m.trapId, 'player', 'defense', pos);
  if (!trap) return null;
  untouchable(trap);
  const st = mstate(s, who);
  liveTraps(s, who);
  st.traps = [...(st.traps ?? []), { uid: trap.uid, readyAt: s.time, n: 0 }];
  while (st.traps.length > m.maxTraps) {
    const old = st.traps.shift()!;
    const u = s.units.find((x) => x.uid === old.uid);
    if (u) { u.expireAt = s.time; emit(s, 'ring', u.pos, RIFT_COLOR, { life: 0.5, size: m.radius * 1.4 }); }
  }
  emit(s, 'ring', pos, RIFT_COLOR, { life: 0.7, size: m.radius * 2.4 });
  emit(s, 'spark', pos, RIFT_COLOR, { count: 8, speed: 90, life: 0.4, size: 2 });
  sound(s, 'ready', pos);
  return trap;
}

/* ───────────── 출구 ───────────── */

/** 놓지 않았을 때의 출구: 플레이어는 집결지(없으면 기지 앞), AI 아군은 기지 옆 */
export function defaultExit(s: BattleState, ctx: BattleCtx, who: MechanicOwner): Vec2 {
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  if (who === 'player' && s.rally) return { ...s.rally };
  if (!base) return { x: 100, y: 100 };
  if (who === 'allyAI') return { x: base.pos.x + base.radius * 0.4, y: base.pos.y - base.radius - 40 };
  const { width, height } = ctx.mission.map;
  const dx = width / 2 - base.pos.x, dy = height / 2 - base.pos.y;
  const len = Math.hypot(dx, dy) || 1;
  const d = base.radius + 70;
  return { x: base.pos.x + (dx / len) * d, y: base.pos.y + (dy / len) * d };
}

/** 놓아 둔 출구 유닛 (없으면 null) */
export function exitUnit(s: BattleState, who: MechanicOwner = 'player'): UnitState | null {
  const id = mstate(s, who).riftExit;
  return id === undefined ? null : s.units.find((u) => u.uid === id && u.hp > 0) ?? null;
}

/** 지금 출구 자리 */
export function exitPos(s: BattleState, ctx: BattleCtx, who: MechanicOwner = 'player'): Vec2 {
  return exitUnit(s, who)?.pos ?? defaultExit(s, ctx, who);
}

/** 출구가 잠겨 있는가 (옮긴 뒤 lock 초) */
export const exitLocked = (s: BattleState, who: MechanicOwner = 'player'): boolean => (mstate(s, who).riftLockUntil ?? 0) > s.time;

/** 출구를 놓거나 옮긴다. 옮기면 lock 초 동안 잠긴다 (그동안 삼킨 적은 틈 속에 쌓인다) */
export function placeExit(s: BattleState, m: RiftMech, pos: Vec2, who: MechanicOwner): UnitState | null {
  const st = mstate(s, who);
  const old = exitUnit(s, who);
  if (old) { old.expireAt = s.time; emit(s, 'ring', old.pos, RIFT_COLOR, { life: 0.5, size: 50 }); }
  const ex = spawnUnit(s, m.exitId, 'player', 'defense', pos);
  if (!ex) return null;
  untouchable(ex);
  st.riftExit = ex.uid;
  st.riftLockUntil = s.time + m.lock;
  emit(s, 'ring', pos, RIFT_COLOR, { life: 0.9, size: 120 });
  emit(s, 'flash', pos, '#dffbff', { life: 0.2, size: 60 });
  sound(s, 'ready', pos);
  return ex;
}

/** 지금 틈 속에 갇혀 있는 적 (who 의 덫이 삼킨 것) */
export const heldFoes = (s: BattleState, who: MechanicOwner = 'player'): UnitState[] =>
  s.units.filter((u) => u.hp > 0 && u.riftHeld?.who === who);

/** 적 하나를 삼킨다 */
function swallow(s: BattleState, u: UnitState, who: MechanicOwner, at: Vec2): void {
  u.riftHeld = { who, releaseAt: s.time + RIFT_TRANSIT };
  u.invulnUntil = Math.max(u.invulnUntil ?? 0, 1e9);
  u.veiledUntil = 1e9; u.revealAt = 0; u.exposedUntil = 0;
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, 1e9);
  u.cooldown = Math.max(u.cooldown, 1e9);
  u.targetUid = null; u.targetPointId = null; u.chaseUid = null;
  u.path = undefined; u.vel.x = 0; u.vel.y = 0;
  u.fearUntil = undefined; u.fearFrom = undefined; u.wanderUntil = undefined;
  emit(s, 'flash', at, '#dffbff', { life: 0.15, size: u.radius * 3 });
  emit(s, 'ring', at, RIFT_COLOR, { life: 0.4, size: u.radius * 3 });
}

/** 틈 속의 적을 출구로 내보낸다 (i 번째: 둘레에 고르게 흩어 놓는다) */
function release(s: BattleState, ctx: BattleCtx, u: UnitState, at: Vec2, m: RiftMech, i: number): void {
  const nav = navOf(ctx.mission);
  const { width, height } = ctx.mission.map;
  let to = { ...at };
  for (const r of [26 + (i % 3) * 14, 18, 0]) {
    const a = i * 2.399 + u.uid * 0.7;
    const p = { x: Math.max(8, Math.min(width - 8, at.x + Math.cos(a) * r)), y: Math.max(8, Math.min(height - 8, at.y + Math.sin(a) * r)) };
    if (nav && blockedAt(nav, p) && r > 0) continue;
    to = p; break;
  }
  u.riftHeld = undefined;
  u.pos = to; u.path = undefined; u.vel.x = 0; u.vel.y = 0;
  u.invulnUntil = s.time; u.veiledUntil = s.time; u.revealAt = undefined;
  u.slowUntil = s.time; u.slowFactor = 1; u.cooldown = 0;
  // 지키던 자리가 있는 적(수비대)은 그 자리를 잊는다 (곧장 걸어 돌아가지 않게)
  if (u.post) u.post = { ...to };
  u.gateAt = s.time;
  dazeUnit(s, u, m.daze);
  emit(s, 'flash', to, '#dffbff', { life: 0.15, size: u.radius * 3 });
}

/** 매 틱: 덫이 밟은 적을 삼키고, 다시 열고, 틈 속의 적을 출구로 내보낸다 */
export function updateRift(s: BattleState, ctx: BattleCtx, m: RiftMech, who: MechanicOwner): void {
  const st = mstate(s, who);
  const traps = liveTraps(s, who);
  const pulse = Math.round(s.time * 30) % 40 === 0;
  for (const t of traps) {
    const rec = st.traps!.find((x) => x.uid === t.unit.uid)!;
    if (rec.readyAt > s.time) continue;
    if (rec.n > 0 && rec.readyAt <= s.time && rec.n >= m.capacity) rec.n = 0;
    if (pulse) emit(s, 'ring', t.unit.pos, RIFT_COLOR, { life: 0.6, size: m.radius * 2 });
    for (const e of s.units) {
      if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld) continue;
      if (dist2(e.pos, t.unit.pos) > (m.radius + e.radius) ** 2) continue;
      const k = swallowKind(e);
      if (k === 'slow') { riftSlow(s, e, m.bigSlow); continue; }
      if (k !== 'swallow') continue;
      swallow(s, e, who, t.unit.pos);
      if (who === 'player') st.riftSwallowed = (st.riftSwallowed ?? 0) + 1;
      rec.n++;
      if (rec.n >= m.capacity) {
        // 배가 찼다: 닫히고 reopen 초 뒤 다시 열린다
        rec.readyAt = s.time + m.reopen;
        emit(s, 'ring', t.unit.pos, RIFT_DARK, { life: 0.8, size: m.radius * 2.6 });
        sound(s, 'boomSmall', t.unit.pos);
        break;
      }
    }
  }
  // 틈 속의 적: 잠겨 있지 않으면 출구로
  const held = heldFoes(s, who);
  if (!held.length || exitLocked(s, who)) return;
  const at = exitPos(s, ctx, who);
  let i = 0;
  for (const u of held) {
    if (u.riftHeld!.releaseAt > s.time) continue;
    release(s, ctx, u, at, m, i++);
  }
  if (i) {
    emit(s, 'ring', at, RIFT_COLOR, { life: 0.7, size: 90 });
    sound(s, 'boomSmall', at);
  }
}

/** 장치 주인이 사라져도(시험·저장 등) 틈 속에 갇힌 적이 영영 남지 않게: who 의 장치가 없으면 곧바로 풀어 준다 */
export function freeOrphans(s: BattleState): void {
  for (const u of s.units) {
    if (!u.riftHeld || u.hp <= 0) continue;
    if (riftMech(s, u.riftHeld.who)) continue;
    u.riftHeld = undefined;
    u.invulnUntil = s.time; u.veiledUntil = s.time; u.slowUntil = s.time; u.slowFactor = 1; u.cooldown = 0;
  }
}

/* ───────────── 스킬 효과 ───────────── */

/** 되돌리기: 반지름 안 적을 dir 쪽으로 distance 만큼 옮기고 어지럽힌다. 옮긴 수 */
export function sendBackArea(s: BattleState, ctx: BattleCtx, at: Vec2, dir: number, e: { radius: number; distance: number; daze: number; slow: number }, scale: number): number {
  const nav = navOf(ctx.mission);
  const { width, height } = ctx.mission.map;
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || u.riftHeld) continue;
    if (dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue;
    const k = swallowKind(u);
    if (k === 'slow') { riftSlow(s, u, e.slow * scale); continue; }
    if (k !== 'swallow') continue;
    const from = { ...u.pos };
    let moved = false;
    for (const f of [1, 0.75, 0.5]) {
      const a = dir + (((u.uid * 37) % 100) / 100 - 0.5) * 0.6;
      const to = { x: Math.max(8, Math.min(width - 8, u.pos.x + Math.cos(a) * e.distance * f)), y: Math.max(8, Math.min(height - 8, u.pos.y + Math.sin(a) * e.distance * f)) };
      if (nav && blockedAt(nav, to)) continue;
      u.pos = to; moved = true; break;
    }
    if (!moved) continue;
    n++;
    u.path = undefined; u.vel.x = 0; u.vel.y = 0;
    u.targetUid = null; u.chaseUid = null;
    u.leapFrom = from; u.leapAt = s.time;
    dazeUnit(s, u, e.daze * scale);
    emit(s, 'flash', from, '#dffbff', { life: 0.15, size: u.radius * 3 });
    emit(s, 'ring', u.pos, RIFT_COLOR, { life: 0.4, size: u.radius * 3 });
  }
  emit(s, 'ring', at, RIFT_COLOR, { life: 0.8, size: e.radius * 2 });
  sound(s, 'boomSmall', at);
  return n;
}

/** 어지럼 파동: 반지름 안 적을 어지럽힌다 (보스는 0.4배, 시설 제외). 맞은 수 */
export function dazeArea(s: BattleState, at: Vec2, radius: number, sec: number): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || u.riftHeld || u.stats.moveSpeed <= 0) continue;
    if (dist2(u.pos, at) > (radius + u.radius) ** 2) continue;
    dazeUnit(s, u, sec * (tagsOf(u).includes('boss') ? 0.4 : 1));
    n++;
  }
  emit(s, 'ring', at, DAZE_COLOR, { life: 0.7, size: radius * 2 });
  emit(s, 'ring', at, RIFT_COLOR, { life: 1.0, size: radius * 2.4 });
  return n;
}

/** 접힌 길의 끝점: 시작점에서 dir 쪽 length. 막힌 곳이면 조금씩 당긴다 */
export function foldEnd(ctx: BattleCtx, from: Vec2, dir: number, length: number): Vec2 {
  const nav = navOf(ctx.mission);
  const { width, height } = ctx.mission.map;
  for (const k of [1, 0.9, 0.8, 0.7, 0.6, 0.5]) {
    const p = { x: Math.max(10, Math.min(width - 10, from.x + Math.cos(dir) * length * k)), y: Math.max(10, Math.min(height - 10, from.y + Math.sin(dir) * length * k)) };
    if (!nav || !blockedAt(nav, p)) return p;
  }
  return { ...from };
}

/** 접힌 길 한 틱: 시작점에 들어선 내 병력(시설 제외)을 끝점으로 옮긴다. 옮긴 수 */
export function foldPathTick(s: BattleState, from: Vec2, to: Vec2, radius: number): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'player' || u.hp <= 0 || u.controller === 'defense' || u.stats.moveSpeed <= 0) continue;
    if (u.tunnelTo || (u.foldedAt ?? -99) > s.time - 2) continue;
    if (dist2(u.pos, from) > radius * radius) continue;
    const a = u.uid * 2.399;
    const p = { x: to.x + Math.cos(a) * 18, y: to.y + Math.sin(a) * 18 };
    emit(s, 'flash', u.pos, '#dffbff', { life: 0.12, size: u.radius * 2.5 });
    u.pos = p; u.path = undefined; u.vel.x = 0; u.vel.y = 0;
    u.foldedAt = s.time; u.gateAt = s.time;
    if (u.post) u.post = { ...p };
    emit(s, 'ring', p, RIFT_COLOR, { life: 0.35, size: u.radius * 2.6 });
    n++;
  }
  return n;
}

/** 큰 미로 한 틱: 안의 적은 헤매고(보스·경로 적은 느려짐), 안의 내 병력은 덜 다친다 */
export function mazeTick(s: BattleState, at: Vec2, radius: number, guard: number, hold: number): void {
  for (const u of s.units) {
    if (u.hp <= 0 || u.riftHeld) continue;
    if (dist2(u.pos, at) > (radius + u.radius) ** 2) continue;
    if (u.side === 'player') {
      if (u.controller === 'defense' && u.stats.moveSpeed <= 0 && tagsOf(u).includes('structure') && (u.invulnUntil ?? 0) > 1e8) continue;
      keyedBuff(s, u, MAZE_GUARD_KEY, hold, [{ stat: 'damageTaken', op: 'mul', value: -guard }]);
      continue;
    }
    const k = fearKind(u);
    if (!k) continue;
    if (k === 'slow') { riftSlow(s, u, hold); continue; }
    if ((u.wanderUntil ?? 0) <= s.time) {
      u.wanderDir = ((u.uid * 137 + Math.floor(s.time)) % 628) / 100;
      u.wanderTurn = s.time + 0.8 + (u.uid % 5) * 0.15;
      u.targetUid = null; u.targetPointId = null; u.chaseUid = null; u.path = undefined;
    }
    u.wanderUntil = s.time + hold;
  }
}

/** 지금 헤매는 중인가 */
export const isWandering = (s: BattleState, u: UnitState): boolean => (u.wanderUntil ?? 0) > s.time;

/** 헤매는 적의 한 걸음: 정한 쪽으로 천천히 걷다가 때때로(또는 막히면) 방향을 바꾼다 */
export function wanderStep(s: BattleState, ctx: BattleCtx, u: UnitState, speed: number, dt: number, air: boolean): void {
  if (s.time >= (u.wanderTurn ?? 0)) {
    u.wanderDir = (u.wanderDir ?? 0) + 1.3 + ((u.uid * 31 + Math.floor(s.time * 10)) % 200) / 100;
    u.wanderTurn = s.time + 0.9 + ((u.uid * 7) % 5) * 0.12;
  }
  u.targetUid = null; u.targetPointId = null;
  const nav = air ? null : navOf(ctx.mission);
  const { width, height } = ctx.mission.map;
  const v = speed * 0.55, look = Math.max(24, v * 0.6);
  for (const off of [0, 1.2, -1.2, 2.4, -2.4, Math.PI]) {
    const a = (u.wanderDir ?? 0) + off;
    const cx = Math.cos(a), cy = Math.sin(a);
    const p = { x: u.pos.x + cx * look, y: u.pos.y + cy * look };
    if (p.x < 10 || p.y < 10 || p.x > width - 10 || p.y > height - 10) continue;
    if (nav && blockedAt(nav, p)) continue;
    if (off !== 0) u.wanderDir = a;
    u.vel.x = cx * v; u.vel.y = cy * v;
    u.pos.x += cx * v * dt; u.pos.y += cy * v * dt;
    return;
  }
  u.vel.x = 0; u.vel.y = 0;
}

/** AI 판단용: 이 자리 둘레(r)에 삼킬 수 있는 적 수 */
export function swallowable(s: BattleState, p: Vec2, r: number): number {
  let n = 0;
  for (const e of s.units) if (e.side === 'enemy' && e.hp > 0 && !e.riftHeld && swallowKind(e) === 'swallow' && dist2(e.pos, p) <= r * r) n++;
  return n;
}

/** 덫을 밟으면 삼켜질 적인지 (화면·도움말용 숫자) */
export const trapStatus = (s: BattleState, who: MechanicOwner = 'player') => {
  const traps = liveTraps(s, who);
  return { total: traps.length, open: traps.filter((t) => t.readyAt <= s.time).length, held: heldFoes(s, who).length, locked: exitLocked(s, who) };
};
