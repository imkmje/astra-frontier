/**
 * 아이언클레드 교리 (플레이어 주력만, AI 아군 아이언클레드는 기본 패시브 「공성 교리」).
 * - 관측 사격 (ic_docArtillery): 경장갑 정찰차가 둘레 SPOT_R 의 적을 관측한다 (SPOT_HOLD 초 유지).
 *   공성 모드로 선 내 포대는 관측된 적을 사거리 + SPOT_REACH 까지 쏜다. (정찰차 공격력 감소는 교리 수정자)
 * - 급속 전개 (ic_docMobile): 공성 모드 전개·해제가 FAST_K 배 시간에 끝난다. 다 접으면 DASH_SEC 초 동안 이동 +DASH,
 *   다 펴면 곧바로 쏘고 그 첫 탄의 피해 +FIRST. 그 대신 공성 모드의 사거리 보너스가 RANGE_K 배.
 * - 탄막 사격 (ic_docBastion): 공성 모드로 선 포대의 포탄이 떨어진 자리에 BAR_SEC 초 동안 포연 지대(반지름 BAR_R)가 남아
 *   적을 BAR_SLOW 느리게 하고 0.5초마다 BAR_DMG 피해. 그 대신 공성 모드의 공격력 보너스가 없다.
 */
import { unitById } from '../data/registry';
import { dist2 } from './combat';
import { startEffect } from './effects';
import { keyedBuff } from './fear';
import { emit } from './fx';
import type { BattleState, StatModifier, UnitDef, UnitState, Vec2 } from './types';

export type IcDoc = 'spot' | 'fast' | 'barrage';
const DOC_OF: Record<string, IcDoc> = { ic_docArtillery: 'spot', ic_docMobile: 'fast', ic_docBastion: 'barrage' };
/** 지금 끼운 아이언클레드 교리 (주력이 아이언클레드가 아니거나 기본 패시브면 null) */
export function icDoctrine(s: BattleState): IcDoc | null {
  if (s.loadout.mainCommanderId !== 'ironclad') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
/** 이 병력에 교리가 걸리는가 (주력의 병력만) */
const icDocOf = (s: BattleState, u: UnitState | undefined): IcDoc | null => (u && u.controller === 'player' ? icDoctrine(s) : null);

export const SCOUT_ID = 'icl_scoutCar';
export const IC_COLOR = '#f0a03c';

/* ── 관측 사격 ── */
export const SPOT_R = 300;
export const SPOT_HOLD = 0.6;
export const SPOT_REACH = 140;

/** 관측된 적인가 */
export const spotted = (s: BattleState, t: UnitState): boolean => (t.spottedUntil ?? 0) > s.time;

/** 공성 중인 포대가 관측된 적을 노릴 때 더 닿는 거리 (combat.reachTo) */
export function spotReach(s: BattleState, u: UnitState, t: UnitState | null | undefined): number {
  if (!t || u.siegeState !== 'sieged' || !spotted(s, t)) return 0;
  return icDocOf(s, u) === 'spot' ? SPOT_REACH : 0;
}

/** 자동 공성 해제가 '아직 싸우는 중'으로 볼 거리에 더할 것 (관측된 먼 적을 쏘는 동안 풀리지 않게) */
export const spotExtra = (s: BattleState, u: UnitState): number => (icDocOf(s, u) === 'spot' ? SPOT_REACH : 0);

/** 공성 중인 포대: 사거리 안에 적이 없을 때 관측된 적 가운데 (사거리 + SPOT_REACH) 안에서 가장 가까운 것 */
export function findSpottedEnemy(s: BattleState, u: UnitState, range: number): UnitState | null {
  if (u.siegeState !== 'sieged' || icDocOf(s, u) !== 'spot') return null;
  let best: UnitState | null = null;
  let bestD = (range + SPOT_REACH) ** 2;
  for (const o of s.units) {
    if (o.side === u.side || o.hp <= 0 || o.riftHeld || !spotted(s, o)) continue;
    const d = dist2(o.pos, u.pos) - o.radius * o.radius;
    if (d < bestD) { bestD = d; best = o; }
  }
  return best;
}

function updateSpot(s: BattleState): void {
  // 0.25초마다
  if (Math.floor(s.time * 4) === Math.floor((s.time - 1 / 30) * 4)) return;
  const scouts = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.defId === SCOUT_ID);
  if (!scouts.length) return;
  const r2 = SPOT_R * SPOT_R;
  const until = s.time + SPOT_HOLD;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0) continue;
    if (!scouts.some((c) => dist2(c.pos, e.pos) <= r2)) continue;
    if (!spotted(s, e)) emit(s, 'ring', e.pos, IC_COLOR, { life: 0.35, size: e.radius * 3 });
    e.spottedUntil = until;
  }
}

/* ── 급속 전개 ── */
export const FAST_K = 0.25;
export const RANGE_K = 0.5;
export const DASH = 0.5;
export const DASH_SEC = 3;
export const FIRST = 1;
export const DASH_KEY = 'icDash';

/** 전개·해제 시간 배율 */
export function siegeTimeMul(s: BattleState, u: UnitState): number {
  return icDocOf(s, u) === 'fast' ? FAST_K : 1;
}

/** combat.fire: 펴고 난 첫 탄의 피해 배율 (한 번 쓰고 지운다) */
export function takeFirstShot(u: UnitState): number {
  if (!u.icFirst) return 1;
  u.icFirst = undefined;
  return 1 + FIRST;
}

/* ── 탄막 사격 ── */
export const BAR_R = 60;
export const BAR_SEC = 3;
export const BAR_SLOW = 0.3;
export const BAR_DMG = 6;

/** 공성 모드 수정자 (교리에 맞게 고친 것) */
export function siegeMods(s: BattleState, u: UnitState, def: UnitDef): StatModifier[] {
  const mods = def.siege?.modifiers ?? [];
  const d = icDocOf(s, u);
  if (d === 'fast') return mods.map((m) => (m.stat === 'attackRange' ? { ...m, value: m.value * RANGE_K } : m));
  if (d === 'barrage') return mods.filter((m) => m.stat !== 'attackDamage');
  return mods;
}

/** 공성 전환이 끝났다 (mechanics.updateSiege): 급속 전개의 질주·첫 탄 */
export function siegeSwitched(s: BattleState, u: UnitState, nowSieged: boolean): void {
  if (icDocOf(s, u) !== 'fast') return;
  if (nowSieged) {
    // 다 펴면 곧바로 쏠 수 있고, 그 첫 탄이 두 배 (쏠 때까지 남는다: takeFirstShot)
    u.icFirst = true;
    u.cooldown = 0;
    emit(s, 'spark', u.pos, '#ffd9a0', { count: 8, speed: 90, life: 0.4, size: 2 });
  } else {
    u.icFirst = undefined;
    keyedBuff(s, u, DASH_KEY, DASH_SEC, [{ stat: 'moveSpeed', op: 'mul', value: DASH }]);
    emit(s, 'smoke', u.pos, '#8a8478', { count: 5, speed: 50, life: 0.8, size: u.radius, drag: 1 });
  }
}

/** 포탄이 떨어졌다 (combat.impact): 공성 중인 포대의 탄이면 포연 지대 */
export function shellLanded(s: BattleState, owner: UnitState | undefined, at: Vec2): void {
  if (!owner || owner.siegeState !== 'sieged' || icDocOf(s, owner) !== 'barrage') return;
  if (!unitById.get(owner.defId)?.siege) return;
  startEffect(s, { kind: 'zone', radius: BAR_R, duration: BAR_SEC, tickInterval: 0.5, damagePerTick: BAR_DMG, slow: BAR_SLOW }, 'player', at, 0, 1, 'icl_carpetBombardment');
}

/** 매 틱 (mechanics 의 공성 진행 자리에서) */
export function updateIroncladDoc(s: BattleState): void {
  if (icDoctrine(s) === 'spot') updateSpot(s);
}
