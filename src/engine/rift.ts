/**
 * 5.16 미로 (위상 · 틈 장난꾼).
 * - 틈 덫: 충전이 차면 아군 곁에 덫을 놓는다 (최대 maxTraps 개, 넘치면 가장 오래된 덫이 닫혀 사라진다).
 *   덫을 밟은 적은 삼켜져(보이지 않고 맞지 않으며 움직이지 못함) 잠깐 뒤 출구로 나와 daze 초 어지럽다.
 *   덫 하나는 capacity 마리를 삼키면 닫혀 reopen 초 뒤 다시 열린다.
 *   큰 적(중장갑·덩치 큰 적)·보스·경로를 따라가는 적(열차·요격·추격 표적)은 삼키지 않고 bigSlow 초 느려진다 (경로·집계를 깨지 않게).
 *   시설은 받지 않는다.
 * - 출구: 플레이어가 놓는 한 곳 (놓지 않았으면 집결지·기지 앞). 출구를 옮기면 lock 초 동안 내보내지 못하고 틈 속에 쌓아 둔다.
 * - 되돌리기·접힌 길·어지럼 파동 효과 (effects.ts 가 부른다).
 * - 5.21 궁극기 접힌 저편: 둘레의 적을 다른 차원으로 보냈다가(틈 속에 넣는 것과 같은 riftHeld) 정한 시간 뒤 출구(또는 제자리)로 돌려보낸다.
 *   돌아올 때 최대 체력 일부를 잃고, 그만큼 남지 않은 적은 쓰러진다. 돌려보내기는 장치와 상관없이 매 틱 updateBanished 가 맡는다.
 */
import { unitById } from '../data/registry';
import type { BattleCtx } from './combat';
import { dist2, killUnit } from './combat';
import { addTakenBuff, fearKind } from './fear';
import { emit, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { blockedAt, navOf } from './nav';
import { spawnUnit } from './spawn';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, UnitState, Vec2 } from './types';
import { BACK_DAZE, BACK_REND, BACK_REND_SEC, ROAM_CD, ROAM_TRAPS, backSpot, hoardLoss, hoardReady, isRoamScout, mrDocOf, mrTally, roamPick } from './miroDoc';

export type RiftMech = Extract<CommanderMechanic, { type: 'riftTrap' }>;
/** 위상 청록 · 틈 속 남빛 */
export const RIFT_COLOR = '#7fe9ff';
export const RIFT_DARK = '#15265a';
export const DAZE_COLOR = '#bff6ff';
/** 삼킨 적이 틈 속을 지나는 시간 (출구가 잠겨 있지 않을 때) */
export const RIFT_TRANSIT = 0.4;
/** 접힌 저편에 걸린 큰 적·보스의 받는 피해 버프 이름 */
export const BANISH_REND_KEY = 'banishRend';
/** 접힌 저편 소용돌이 연출 시간 (초) */
export const BANISH_FX_TIME = 1.4;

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
  const max = mrDocOf(s, who) === 'roam' ? ROAM_TRAPS : m.maxTraps; // 미로 「떠도는 덫」 교리: 땅에 놓는 덫이 적다
  while (st.traps.length > max) {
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
  s.units.filter((u) => u.hp > 0 && u.riftHeld?.who === who && !u.riftHeld.banish);

/** 적 하나를 삼킨다 (releaseAt: 틈 속에서 나올 수 있는 때) */
function swallow(s: BattleState, u: UnitState, who: MechanicOwner, at: Vec2, releaseAt = s.time + RIFT_TRANSIT): void {
  u.riftHeld = { who, releaseAt, trap: { x: at.x, y: at.y }, since: s.time };
  u.invulnUntil = Math.max(u.invulnUntil ?? 0, 1e9);
  u.veiledUntil = 1e9; u.revealAt = 0; u.exposedUntil = 0;
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, 1e9);
  u.cooldown = Math.max(u.cooldown, 1e9);
  u.targetUid = null; u.targetPointId = null; u.chaseUid = null;
  u.path = undefined; u.vel.x = 0; u.vel.y = 0;
  u.fearUntil = undefined; u.fearFrom = undefined;
  emit(s, 'flash', at, '#dffbff', { life: 0.15, size: u.radius * 3 });
  emit(s, 'ring', at, RIFT_COLOR, { life: 0.4, size: u.radius * 3 });
}

/** 출구 둘레 i 번째 자리 (고르게 흩어 놓는다. 막힌 곳이면 가운데로 당긴다) */
function exitSpot(ctx: BattleCtx, u: UnitState, at: Vec2, i: number): Vec2 {
  const nav = navOf(ctx.mission);
  const { width, height } = ctx.mission.map;
  for (const r of [26 + (i % 3) * 14, 18, 0]) {
    const a = i * 2.399 + u.uid * 0.7;
    const p = { x: Math.max(8, Math.min(width - 8, at.x + Math.cos(a) * r)), y: Math.max(8, Math.min(height - 8, at.y + Math.sin(a) * r)) };
    if (nav && blockedAt(nav, p) && r > 0) continue;
    return p;
  }
  return { ...at };
}

/** 틈 속의 적을 to 에 내려놓는다 (다시 보이고 맞고 움직인다) */
function unhold(s: BattleState, u: UnitState, to: Vec2): void {
  u.riftHeld = undefined;
  u.pos = to; u.path = undefined; u.vel.x = 0; u.vel.y = 0;
  u.invulnUntil = s.time; u.veiledUntil = s.time; u.revealAt = undefined;
  u.slowUntil = s.time; u.slowFactor = 1; u.cooldown = 0;
  // 지키던 자리가 있는 적(수비대)은 그 자리를 잊는다 (곧장 걸어 돌아가지 않게)
  if (u.post) u.post = { ...to };
  u.gateAt = s.time;
}

/** 틈 속의 적을 출구로 내보낸다 (i 번째: 둘레에 고르게 흩어 놓는다) */
function release(s: BattleState, ctx: BattleCtx, u: UnitState, at: Vec2, m: RiftMech, i: number): void {
  const to = exitSpot(ctx, u, at, i);
  unhold(s, u, to);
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
  const doc = mrDocOf(s, who);
  // 미로 「떠도는 덫」 교리: 틈 정찰기가 가까운 적 하나를 삼킨다
  if (doc === 'roam') roamSwallow(s, who);
  // 틈 속의 적: 잠겨 있지 않으면 출구로
  const held = heldFoes(s, who);
  if (!held.length) return;
  // 미로 「돌려보내기」 교리: 출구가 아니라 덫에서 기지 반대쪽 먼 곳으로 (출구가 잠겨 있어도)
  if (doc === 'back') { sendBackHeld(s, ctx, held); return; }
  if (exitLocked(s, who)) return;
  // 미로 「모아 뱉기」 교리: 모일 때까지 기다렸다 한꺼번에, 짓눌려 나온다
  if (doc === 'hoard' && !hoardReady(s, held)) return;
  const at = exitPos(s, ctx, who);
  let i = 0;
  const out: UnitState[] = [];
  for (const u of held) {
    if (u.riftHeld!.releaseAt > s.time && doc !== 'hoard') continue;
    release(s, ctx, u, at, m, i++);
    out.push(u);
  }
  if (i) {
    emit(s, 'ring', at, RIFT_COLOR, { life: 0.7, size: 90 });
    sound(s, 'boomSmall', at);
  }
  if (doc === 'hoard' && out.length) crushHoard(s, ctx, out, at);
}

/** 「돌려보내기」: 때가 된 적을 덫에서 기지 반대쪽으로 뱉는다 (더 오래 어지럽다) */
function sendBackHeld(s: BattleState, ctx: BattleCtx, held: UnitState[]): void {
  for (const u of held) {
    const h = u.riftHeld!;
    if (h.releaseAt > s.time) continue;
    const from = h.trap ?? { ...u.pos };
    const to = backSpot(ctx, from, u);
    unhold(s, u, to);
    dazeUnit(s, u, BACK_DAZE);
    addTakenBuff(s, u, 'mrBack', BACK_REND_SEC, BACK_REND);
    emit(s, 'flash', to, '#dffbff', { life: 0.15, size: u.radius * 3 });
    emit(s, 'ring', to, RIFT_DARK, { life: 0.6, size: u.radius * 3.4 });
    mrTally(s, 'sentBack');
  }
}

/** 「모아 뱉기」: 함께 나온 적이 짓눌려 최대 체력을 잃는다 (모자라면 쓰러진다) */
function crushHoard(s: BattleState, ctx: BattleCtx, out: UnitState[], at: Vec2): void {
  const loss = hoardLoss(out.length);
  for (const u of out) {
    const dmg = u.stats.maxHp * loss;
    if (u.hp <= dmg + 1e-6) killUnit(s, ctx, u);
    else { u.hp -= dmg; u.hitFlash = 0.12; }
  }
  mrTally(s, 'hoardOut', out.length);
  mrTally(s, 'hoardBursts');
  emit(s, 'flash', at, '#dffbff', { life: 0.3, size: 80 + out.length * 8 });
  emit(s, 'ring', at, RIFT_DARK, { life: 0.9, size: 100 + out.length * 12 });
  emit(s, 'spark', at, RIFT_COLOR, { count: Math.min(28, 6 + out.length * 3), speed: 180, life: 0.55, size: 2.6 });
  sound(s, 'boomBig', at);
}

/** 「떠도는 덫」: 쉬고 있지 않은 틈 정찰기마다 가까운 적 하나를 삼킨다 */
function roamSwallow(s: BattleState, who: MechanicOwner): void {
  const st = mstate(s, who);
  const pulse = Math.round(s.time * 30) % 40 === 0;
  for (const u of s.units) {
    if (!isRoamScout(u, who) || (u.mrRoamAt ?? 0) > s.time) continue;
    const e = roamPick(s, u, (x) => swallowKind(x) === 'swallow');
    if (!e) { if (pulse) emit(s, 'ring', u.pos, RIFT_COLOR, { life: 0.4, size: u.radius * 2.4 }); continue; }
    emit(s, 'spark', u.pos, RIFT_COLOR, { count: 4, speed: 140, life: 0.3, size: 2, dir: Math.atan2(e.pos.y - u.pos.y, e.pos.x - u.pos.x), spread: 0.2 });
    swallow(s, e, who, e.pos);
    if (who === 'player') st.riftSwallowed = (st.riftSwallowed ?? 0) + 1;
    u.mrRoamAt = s.time + ROAM_CD;
    mrTally(s, 'roam');
  }
}

/** 장치 주인이 사라져도(시험·저장 등) 틈 속에 갇힌 적이 영영 남지 않게: who 의 장치가 없으면 곧바로 풀어 준다 */
export function freeOrphans(s: BattleState): void {
  for (const u of s.units) {
    if (!u.riftHeld || u.hp <= 0 || u.riftHeld.banish) continue;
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

/* ───────────── 5.21 궁극기: 접힌 저편 ───────────── */

export type BanishEffect = Extract<Effect, { kind: 'banish' }>;

/** 접힌 저편이 이 적을 어떻게 다루는가: 보냄 / 큰 적(느려지고 더 아프게 맞음) / 받지 않음(시설·이미 틈 속) */
export function banishKind(s: BattleState, u: UnitState): 'banish' | 'big' | null {
  if (u.side !== 'enemy' || u.hp <= 0 || u.riftHeld) return null;
  const tags = tagsOf(u);
  if (tags.includes('structure') || u.stats.moveSpeed <= 0) return null;
  // 보스·큰 적, 그리고 사라지면 길·목표가 꼬이는 적(열차·땅속을 지나는 적·추격 표적)은 보내지 않는다
  if (tags.includes('boss') || tags.includes('train') || isBigFoe(u) || u.tunnelTo || u.submergedUntil !== undefined || s.chase?.uid === u.uid) return 'big';
  return 'banish';
}

/** AI 판단용: 이 자리 둘레(r)에 보낼 수 있는 적 수와 큰 적 수 */
export function banishable(s: BattleState, p: Vec2, r: number): { n: number; big: number } {
  let n = 0, big = 0;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || dist2(e.pos, p) > (r + e.radius) ** 2) continue;
    const k = banishKind(s, e);
    if (k === 'banish') n++; else if (k === 'big') big++;
  }
  return { n, big };
}

/** 접힌 저편: 둘레의 적을 보내고(가까운 순 max 기), 큰 적·보스는 느리게 하고 더 아프게 맞게 한다. 빨려 든 적의 자리(그림용)를 돌려준다 */
export function banishArea(s: BattleState, at: Vec2, e: BanishEffect, who: MechanicOwner): Array<{ x: number; y: number; r: number }> {
  const near: Array<{ u: UnitState; d: number }> = [];
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0) continue;
    const d = dist2(u.pos, at);
    if (d > (e.radius + u.radius) ** 2) continue;
    const k = banishKind(s, u);
    if (k === 'big') {
      riftSlow(s, u, e.bossSec, 1 - e.bossSlow);
      addTakenBuff(s, u, BANISH_REND_KEY, e.bossSec, e.bossTaken);
      emit(s, 'ring', u.pos, RIFT_DARK, { life: 0.8, size: u.radius * 3 });
    } else if (k === 'banish') near.push({ u, d });
  }
  near.sort((a, b) => a.d - b.d || a.u.uid - b.u.uid);
  const daze = riftMech(s, who)?.daze ?? e.daze;
  const pulled: Array<{ x: number; y: number; r: number }> = [];
  for (const { u } of near.slice(0, Math.max(0, Math.floor(e.max)))) {
    pulled.push({ x: u.pos.x, y: u.pos.y, r: u.radius });
    const from = { ...u.pos };
    swallow(s, u, who, u.pos, s.time + e.duration);
    u.riftHeld!.banish = { from, hpLoss: e.hpLoss, daze, toExit: u.order.type !== 'followPath' };
    emit(s, 'spark', from, RIFT_COLOR, { count: 3, speed: 60, life: 0.4, size: 2, dir: Math.atan2(at.y - from.y, at.x - from.x), spread: 0.5 });
  }
  if (who === 'player' && pulled.length) { const st = mstate(s, who); st.banished = (st.banished ?? 0) + pulled.length; }
  emit(s, 'flash', at, '#dffbff', { life: 0.3, size: e.radius * 0.8 });
  emit(s, 'ring', at, RIFT_COLOR, { life: 1.0, size: e.radius * 2.2 });
  emit(s, 'ring', at, RIFT_DARK, { life: 1.2, size: e.radius * 1.2 });
  sound(s, 'boomBig', at);
  return pulled;
}

/** 지금 다른 차원에 가 있는 적 (who 가 보낸 것. 생략하면 모두) */
export const banishedFoes = (s: BattleState, who?: MechanicOwner): UnitState[] =>
  s.units.filter((u) => u.hp > 0 && !!u.riftHeld?.banish && (who === undefined || u.riftHeld.who === who));

/** 매 틱 (장치와 상관없이): 때가 된 적을 출구(또는 제자리)로 돌려보낸다. 체력을 잃고, 모자라면 쓰러진다 */
export function updateBanished(s: BattleState, ctx: BattleCtx): void {
  let n = 0;
  const bursts = new Map<string, { at: Vec2; n: number }>();
  for (const u of s.units) {
    const h = u.riftHeld;
    if (!h?.banish || u.hp <= 0 || h.releaseAt > s.time) continue;
    const b = h.banish;
    const ex = b.toExit ? exitUnit(s, h.who) : null;
    const to = ex ? exitSpot(ctx, u, ex.pos, n) : { ...b.from };
    n++;
    unhold(s, u, to);
    if (ex) {
      const k = `${ex.uid}`;
      const g = bursts.get(k) ?? { at: { ...ex.pos }, n: 0 };
      g.n++; bursts.set(k, g);
    } else emit(s, 'ring', to, RIFT_COLOR, { life: 0.5, size: u.radius * 3.5 });
    emit(s, 'flash', to, '#dffbff', { life: 0.18, size: u.radius * 3 });
    const loss = u.stats.maxHp * b.hpLoss;
    if (u.hp <= loss + 1e-6) killUnit(s, ctx, u);
    else { u.hp -= loss; u.hitFlash = 0.12; dazeUnit(s, u, b.daze); }
  }
  if (!n) return;
  for (const g of bursts.values()) {
    emit(s, 'flash', g.at, '#dffbff', { life: 0.25, size: 90 });
    emit(s, 'ring', g.at, RIFT_COLOR, { life: 0.8, size: 120 + g.n * 6 });
    emit(s, 'spark', g.at, RIFT_COLOR, { count: Math.min(24, 6 + g.n * 2), speed: 160, life: 0.5, size: 2.5 });
  }
  sound(s, 'boomSmall', bursts.size ? [...bursts.values()][0].at : undefined);
}
