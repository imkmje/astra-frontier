/**
 * 베일 교리 (플레이어 주력만, AI 아군 베일은 기본 패시브 「접힌 걸음」).
 * 기본 패시브는 수정자뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 위상 관문을 쓰는 방식을 바꾼다 (mechanics.updateGates).
 * - 후송 관문 (vel_docShear): 앞 관문 곁(MEND_REACH)에서 체력이 MEND_LOW 아래로 떨어진 내 병력이 기지 관문으로 물러나
 *   관문 속에서 매초 MEND_HEAL 씩 회복하고(그동안 싸우지도 맞지도 않음), MEND_DONE 까지 차면 앞 관문으로 다시 나간다.
 *   한 병력은 MEND_CD 초에 한 번만, 관문 속에는 한꺼번에 MEND_MAX 기까지.
 *   대신 관문을 건넌 병력의 공격 속도 증가가 없다.
 * - 집결 도약 (vel_docVeil): 병력이 관문으로 걸어 들어가 건너지 않는다. 대신 앞 관문을 세우는 순간, 싸우고 있지 않은 먼 내 지상 병력
 *   (관문에서 LEAP_MIN 넘게 떨어지고 곁 LEAP_SAFE 에 적이 없는)이 모두 그곳으로 한꺼번에 건너가고, 관문 둘레(LEAP_R)의 적은
 *   LEAP_DMG 피해를 입고 LEAP_STUN 초 묶인다. 충전이 LEAP_RECHARGE 배 느리다.
 * - 수호기 관문 (vel_docMirage): 앞 관문을 땅에 세우지 않는다. 위상 수호기 하나가 걸어 다니는 앞 관문이 된다
 *   (장치로 고른 수호기, 없으면 기지에서 가장 먼 수호기). 관문 수호기는 받는 피해 -WARDEN_GUARD. 수호기가 없으면 앞 관문도 없다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { keyedBuff } from './fear';
import { emit, sound } from './fx';
import { blockedAt, navOf } from './nav';
import type { BattleState, MechanicOwner, MechanicState, UnitState, Vec2 } from './types';

export const DOC_MEND = 'vel_docShear';
export const DOC_LEAP = 'vel_docVeil';
export const DOC_WARDEN = 'vel_docMirage';
const GATE = '#7ff0ff';

export type VlDoc = 'mend' | 'leap' | 'warden';
const DOC_OF: Record<string, VlDoc> = { [DOC_MEND]: 'mend', [DOC_LEAP]: 'leap', [DOC_WARDEN]: 'warden' };
/** 지금 끼운 베일 교리 (주력이 베일이 아니거나 기본 패시브면 null) */
export function vlDoctrine(s: BattleState): VlDoc | null {
  return s.loadout.mainCommanderId === 'veil' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const vlDocOf = (s: BattleState, who: MechanicOwner): VlDoc | null => (who === 'player' ? vlDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}
const isAir = (u: UnitState) => unitById.get(u.defId)?.tags.includes('air') ?? false;
const groundMine = (u: UnitState, who: MechanicOwner) => u.controller === who && u.hp > 0 && !isAir(u) && u.stats.moveSpeed > 0;

/** 둘레 i 번째 자리 (막힌 곳이면 가운데) */
function ringSpot(ctx: BattleCtx, at: Vec2, i: number, r0: number): Vec2 {
  const nav = navOf(ctx.mission);
  const { width, height } = ctx.mission.map;
  const r = r0 + (i % 4) * 16;
  const a = i * 2.399;
  const p = { x: Math.max(8, Math.min(width - 8, at.x + Math.cos(a) * r)), y: Math.max(8, Math.min(height - 8, at.y + Math.sin(a) * r)) };
  return nav && blockedAt(nav, p) ? { ...at } : p;
}

/* ── 후송 관문 ── */
export const MEND_LOW = 0.25;
export const MEND_REACH = 260;
export const MEND_HEAL = 0.02;
/** 관문 속에 한꺼번에 들어가 있을 수 있는 병력 수 */
export const MEND_MAX = 2;
/** 한 병력이 다시 물러날 수 있을 때까지 (초) */
export const MEND_CD = 50;
export const MEND_DONE = 0.9;

function hold(u: UnitState): void {
  u.invulnUntil = 1e9; u.veiledUntil = 1e9; u.revealAt = 0;
  u.slowFactor = 0; u.slowUntil = 1e9; u.cooldown = 1e9;
  u.targetUid = null; u.targetPointId = null; u.chaseUid = null;
  u.path = undefined; u.vel.x = 0; u.vel.y = 0;
}
function unhold(s: BattleState, u: UnitState): void {
  u.vlMend = undefined;
  u.invulnUntil = s.time; u.veiledUntil = s.time; u.revealAt = undefined;
  u.slowUntil = s.time; u.slowFactor = 1; u.cooldown = 0;
}

function updateMend(s: BattleState, ctx: BattleCtx, gates: Vec2[], who: MechanicOwner, dt: number): void {
  const base = gates[0], front = gates[1];
  let n = 0;
  let inside = s.units.filter((u) => u.vlMend && u.hp > 0 && u.controller === who).length;
  for (const u of s.units) {
    if (!groundMine(u, who)) continue;
    if (u.vlMend) {
      u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * MEND_HEAL * dt);
      if (Math.round(s.time * 30 + u.uid) % 30 === 0) emit(s, 'spark', u.pos, '#bfffd8', { count: 2, speed: 40, life: 0.5, size: 2 });
      if (u.hp < u.stats.maxHp * MEND_DONE) continue;
      unhold(s, u);
      inside--;
      const to = front ? ringSpot(ctx, front, u.uid, 30) : u.pos;
      emit(s, 'ring', u.pos, GATE, { life: 0.35, size: u.radius * 2.4 });
      u.pos = { ...to }; u.path = undefined; u.gateAt = s.time;
      if (u.post) u.post = { ...to };
      emit(s, 'spark', u.pos, GATE, { count: 6, speed: 80, life: 0.4, size: 2.5 });
      continue;
    }
    if (!front || u.hp >= u.stats.maxHp * MEND_LOW || dist2(u.pos, front) > MEND_REACH * MEND_REACH || s.time < (u.vlMendAt ?? -1e9) + MEND_CD || inside >= MEND_MAX) continue;
    // 물러난다: 기지 관문 속으로
    emit(s, 'ring', u.pos, GATE, { life: 0.4, size: u.radius * 2.6 });
    emit(s, 'flash', u.pos, '#dffbff', { life: 0.12, size: u.radius * 2.5 });
    u.vlMend = true; u.vlMendAt = s.time; inside++;
    hold(u);
    u.pos = ringSpot(ctx, base, n++ + u.uid, 24);
    u.gateAt = s.time;
    tally(s, 'mend');
  }
}

/* ── 집결 도약 ── */
export const LEAP_RECHARGE = 1.25;
export const LEAP_MIN = 450;
export const LEAP_SAFE = 280;
export const LEAP_R = 150;
export const LEAP_DMG = 90;
export const LEAP_STUN = 0.5;

const enemyWithin = (s: BattleState, p: Vec2, r: number) => s.units.some((e) => e.side === 'enemy' && e.hp > 0 && dist2(e.pos, p) <= r * r);

/** 앞 관문을 세운 순간: 먼 병력을 모두 건네고, 관문 둘레의 적을 친다. 건넌 수 */
export function leapArmy(s: BattleState, ctx: BattleCtx, at: Vec2, who: MechanicOwner): number {
  let n = 0;
  for (const u of s.units) {
    if (!groundMine(u, who) || u.vlMend || u.riftHeld || u.tunnelTo) continue;
    if (dist2(u.pos, at) < LEAP_MIN * LEAP_MIN || enemyWithin(s, u.pos, LEAP_SAFE)) continue;
    emit(s, 'ring', u.pos, GATE, { life: 0.35, size: u.radius * 2.4 });
    const to = ringSpot(ctx, at, n, 40);
    u.leapFrom = { ...u.pos }; u.leapAt = s.time;
    u.pos = to; u.path = undefined; u.vel.x = 0; u.vel.y = 0; u.gateAt = s.time;
    if (u.post) u.post = { ...to };
    emit(s, 'spark', to, GATE, { count: 5, speed: 80, life: 0.4, size: 2.4 });
    n++;
  }
  let hit = 0;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || dist2(e.pos, at) > (LEAP_R + e.radius) ** 2) continue;
    damageUnit(s, ctx, e, LEAP_DMG, null);
    if (e.hp > 0 && e.stats.moveSpeed > 0 && !unitById.get(e.defId)?.tags.includes('boss')) {
      e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + LEAP_STUN);
      e.cooldown = Math.max(e.cooldown, LEAP_STUN);
    }
    hit++;
  }
  emit(s, 'flash', at, '#dffbff', { life: 0.25, size: LEAP_R });
  emit(s, 'ring', at, GATE, { life: 0.8, size: LEAP_R * 2 });
  emit(s, 'ring', at, '#c9a6ff', { life: 1.0, size: LEAP_R * 2.6 });
  sound(s, 'boomBig', at);
  tally(s, 'leap', n);
  tally(s, 'leapHit', hit);
  return n;
}

/* ── 수호기 관문 ── */
export const WARDEN_ID = 'vel_warden';
export const WARDEN_GUARD = 0.35;

/** 관문이 된 수호기 (장치로 고른 것, 없으면 기지 관문에서 가장 먼 것) */
export function gateWarden(s: BattleState, st: MechanicState, base: Vec2, who: MechanicOwner): UnitState | null {
  if (st.vlWarden !== undefined) {
    const w = s.units.find((u) => u.uid === st.vlWarden && u.hp > 0 && u.controller === who);
    if (w) return w;
    st.vlWarden = undefined;
  }
  let best: UnitState | null = null, bd = -1;
  for (const u of s.units) {
    if (u.defId !== WARDEN_ID || u.controller !== who || u.hp <= 0) continue;
    const d = dist2(u.pos, base);
    if (d > bd) { bd = d; best = u; }
  }
  return best;
}

/** 장치를 쓴 곳 가까이(400)의 수호기를 관문으로 고른다 */
export function pickWarden(s: BattleState, st: MechanicState, pos: Vec2, who: MechanicOwner): UnitState | null {
  let best: UnitState | null = null, bd = 400 * 400;
  for (const u of s.units) {
    if (u.defId !== WARDEN_ID || u.controller !== who || u.hp <= 0) continue;
    const d = dist2(u.pos, pos);
    if (d < bd) { bd = d; best = u; }
  }
  if (!best) return null;
  st.vlWarden = best.uid;
  emit(s, 'ring', best.pos, GATE, { life: 0.9, size: 140 });
  emit(s, 'spark', best.pos, GATE, { count: 14, speed: 120, life: 0.6, size: 3, drag: 2 });
  tally(s, 'pick');
  return best;
}

/**
 * 매 틱 (updateGates 처음에): 교리별 관문 처리. 'skip' 이면 걸어 들어가 건너기를 하지 않는다.
 * 수호기 관문은 st.gates 의 앞 관문 자리를 수호기 자리로 바꿔 둔다.
 */
export function veilGateTick(s: BattleState, ctx: BattleCtx, st: MechanicState, who: MechanicOwner, dt: number): 'skip' | null {
  const d = vlDocOf(s, who);
  if (!d || !st.gates?.length) return null;
  if (d === 'mend') { updateMend(s, ctx, st.gates, who, dt); return null; }
  if (d === 'leap') return 'skip';
  const w = gateWarden(s, st, st.gates[0], who);
  st.gates = w ? [st.gates[0], { x: w.pos.x, y: w.pos.y }] : [st.gates[0]];
  st.vlGateUid = w?.uid;
  if (w) {
    if (Math.round(s.time * 30) % 10 === 0) keyedBuff(s, w, 'vlGate', 0.5, [{ stat: 'damageTaken', op: 'mul', value: -WARDEN_GUARD }]);
    if (Math.round(s.time * 30) % 24 === 0) emit(s, 'ring', w.pos, GATE, { life: 0.6, size: w.radius * 4.2 });
  }
  return null;
}

/** 이 병력은 관문을 건너지 않는다 (관문이 된 수호기 · 후송 중) */
export function gateSkipUnit(s: BattleState, st: MechanicState, u: UnitState, who: MechanicOwner): boolean {
  if (u.vlMend) return true;
  return vlDocOf(s, who) === 'warden' && st.vlGateUid === u.uid;
}

/** 관문 충전 시간 배율 */
export const vlRechargeMul = (s: BattleState, who: MechanicOwner): number => (vlDocOf(s, who) === 'leap' ? LEAP_RECHARGE : 1);
/** 건넌 병력에 붙는 공격 속도 버프를 거는가 (「후송 관문」은 걸지 않는다) */
export const vlExitBuff = (s: BattleState, who: MechanicOwner): boolean => vlDocOf(s, who) !== 'mend';
