/**
 * 5.22 볼코바 (강철 · 군집 의식 연구자).
 * - 흩어진 몸: drone 스탯이 있는 병력은 드론이 따라다니며, 병력이 노리는 적을 DRONE_EVERY 초마다 레이저로 함께 쏜다
 *   (드론마다 DRONE_HIT 피해, 장갑 DRONE_PIERCE 무시). 드론은 실제 유닛이 아니라 병력에 붙은 숫자다 (가볍게).
 * - 고유 장치 「집결」: 아군 곁의 한 곳에 모든 드론이 모여 구조체 하나가 된다. 크기 = 드론 수 ÷ SWARM_REF × power.
 *   모여 있는 동안 그 쪽 병력의 드론은 쏘지 않고, 구조체가 흩어지거나 부서지면 돌아온다.
 * - 궁극기 「군집 폭풍」: 동안 드론 사격 mul 배, 그리고 드론 떼가 내 병력 곁에 보이는 적들에게 흩어져 날아가 쏜다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { emit, sound } from './fx';
import { mechanicOf, mstate, ownerOf } from './mechanics';
import { rand } from './rng';
import { spawnUnit } from './spawn';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, MechanicOwner, Side, UnitState, Vec2 } from './types';

export type SwarmMech = Extract<CommanderMechanic, { type: 'droneSwarm' }>;

/** 드론 한 기가 한 번에 주는 피해 · 무시하는 장갑 · 쏘는 간격(초) */
export const DRONE_HIT = 5;
export const DRONE_PIERCE = 3;
export const DRONE_EVERY = 1;
/** 병력이 노리는 적이 사거리 + 이만큼 안이면 드론도 닿는다 */
export const DRONE_REACH = 80;
/** 구조체 크기의 기준 드론 수 (이 수일 때 데이터 그대로) */
export const SWARM_REF = 12;
export const SWARM_KEY = 'swarmSize';
export const DRONE_COLOR = '#5fe3ff';
const ZAP_LIFE = 0.18;
const ZAP_MAX = 90;

export function swarmMech(s: BattleState, who: MechanicOwner): SwarmMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'droneSwarm' ? m : null;
}

/** 지금 모여 있는 구조체 (없으면 null, 사라졌으면 상태를 지운다) */
export function swarmUnit(s: BattleState, who: MechanicOwner): UnitState | null {
  if (who === 'allyAI' && !s.ally) return null;
  const st = mstate(s, who);
  if (st.swarmUid === undefined) return null;
  const u = s.units.find((x) => x.uid === st.swarmUid);
  if (u && u.hp > 0) return u;
  st.swarmUid = undefined;
  st.swarmDrones = undefined;
  return null;
}

/** who 병력에 붙은 드론 수 (구조체는 빼고) */
export function droneCount(s: BattleState, who: MechanicOwner): number {
  let n = 0;
  for (const u of s.units) if (u.controller === who && u.hp > 0 && u.stats.drone) n += Math.floor(u.stats.drone);
  return n;
}

/** 이 병력의 드론이 지금 붙어 있는가 (집결 중이면 떠나 있다) */
export function dronesHome(s: BattleState, u: UnitState): boolean {
  if (!u.stats.drone) return false;
  const own = ownerOf(u);
  return !own || !swarmUnit(s, own);
}

/** 군집 폭풍 배율 (궁극기 동안 그 쪽 병력만) */
export function stormMul(s: BattleState, who: MechanicOwner | null): number {
  const st = s.droneStorm;
  return st && who === st.owner && s.time < st.until ? st.mul : 1;
}

/** 레이저 선 하나 (그림 전용) */
export function zap(s: BattleState, a: Vec2, b: Vec2, big = false, uid?: number): void {
  const z = (s.droneZaps ??= []);
  if (z.length >= ZAP_MAX) return;
  z.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, at: s.time, ...(big ? { big } : {}), ...(uid !== undefined ? { u: uid } : {}) });
}

/** 매 틱 (simulation.step): DRONE_EVERY 초마다 병력의 드론이 쏜다. 절반씩 엇갈려 쏜다 (uid 홀짝) */
export function updateDrones(s: BattleState, ctx: BattleCtx, units: Map<number, UnitState>): void {
  if (s.droneZaps?.length) s.droneZaps = s.droneZaps.filter((z) => s.time - z.at < ZAP_LIFE);
  if (s.droneNext !== undefined && s.time < s.droneNext) return;
  const half = DRONE_EVERY / 2;
  s.droneNext = s.time + half;
  const parity = Math.round(s.time / half) % 2;
  const away = { player: !!swarmUnit(s, 'player'), allyAI: !!swarmUnit(s, 'allyAI') };
  for (const u of s.units) {
    const n = u.stats.drone;
    if (!n || u.hp <= 0 || u.uid % 2 !== parity || u.targetUid === null || u.riftHeld) continue;
    const own = ownerOf(u);
    if (own && away[own]) continue;
    const t = units.get(u.targetUid);
    if (!t || t.hp <= 0 || t.side === u.side) continue;
    const reach = u.stats.attackRange + DRONE_REACH + t.radius;
    if (dist2(u.pos, t.pos) > reach * reach) continue;
    damageUnit(s, ctx, t, DRONE_HIT * n * stormMul(s, own), u.uid, DRONE_PIERCE);
    zap(s, u.pos, t.pos, false, u.uid);
  }
}

/** 집결: who 의 모든 드론이 pos 에 모여 구조체가 된다 */
export function assembleSwarm(s: BattleState, m: Pick<SwarmMech, 'unitId' | 'duration' | 'minDrones' | 'maxDrones' | 'power'>, pos: Vec2, who: MechanicOwner): UnitState | null {
  if (swarmUnit(s, who)) return null;
  const def = unitById.get(m.unitId);
  if (!def) return null;
  const count = droneCount(s, who);
  const n = Math.max(m.minDrones, Math.min(m.maxDrones, count));
  // 드론이 날아가는 선 (병력에서 모이는 곳으로)
  let shown = 0;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || !u.stats.drone || shown >= 24) continue;
    zap(s, u.pos, pos, false, u.uid); shown++;
  }
  const c = spawnUnit(s, m.unitId, 'player', who, pos);
  if (!c) return null;
  const f = swarmScale(n, m.power);
  c.buffs.push({ key: SWARM_KEY, until: 1e9, modifiers: [
    { stat: 'maxHp', op: 'mul', value: f - 1 },
    { stat: 'attackDamage', op: 'mul', value: f - 1 },
  ] });
  refreshUnitStats(c, def, s.modifiers[who], s.time);
  c.hp = c.stats.maxHp;
  c.radius = def.visual.size * Math.max(0.85, Math.min(1.5, Math.sqrt(f)));
  c.expireAt = s.time + m.duration;
  const st = mstate(s, who);
  st.swarmUid = c.uid;
  st.swarmDrones = n;
  emit(s, 'ring', pos, DRONE_COLOR, { life: 0.7, size: 140 });
  emit(s, 'spark', pos, DRONE_COLOR, { count: 18, speed: 160, life: 0.6, size: 2.6, drag: 2 });
  emit(s, 'flash', pos, '#dffaff', { life: 0.2, size: 90 });
  sound(s, 'boomSmall', pos);
  return c;
}

/** 드론 n 기 구조체의 크기 배율 (체력·공격력) */
export const swarmScale = (n: number, power = 1): number => (n / SWARM_REF) * power;

/** 궁극기 시작: 폭풍을 건다 */
export function startDroneStorm(s: BattleState, duration: number, mul: number, owner: MechanicOwner): void {
  s.droneStorm = { until: s.time + duration, mul, owner };
}

/**
 * 군집 폭풍 한 차례: owner 병력 곁(reach)에 보이는 적에게 bolts 발이 흩어져 날아간다.
 * 서로 다른 적부터 고르고, 적이 모자라면 다시 돈다. 돌려주는 값 = 맞힌 발 수
 */
export function stormVolley(s: BattleState, ctx: BattleCtx, owner: MechanicOwner, side: Side, bolts: number, dmg: number, reach: number,
  bossK: (u: UnitState) => number): number {
  const mine = s.units.filter((u) => u.controller === owner && u.hp > 0);
  if (!mine.length) return 0;
  const r2 = reach * reach;
  const foes: UnitState[] = [];
  for (const e of s.units) {
    if (e.side === side || e.hp <= 0 || e.riftHeld) continue;
    if (e.veiledUntil !== undefined && e.veiledUntil > s.time && !(e.exposedUntil !== undefined && e.exposedUntil > s.time)) continue;
    if (mine.some((u) => dist2(u.pos, e.pos) <= r2)) foes.push(e);
  }
  if (!foes.length) return 0;
  // 섞어서 앞에서부터 (서로 다른 적 먼저)
  for (let i = foes.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [foes[i], foes[j]] = [foes[j], foes[i]]; }
  let hit = 0;
  for (let i = 0; i < bolts; i++) {
    const t = foes[i % foes.length];
    if (t.hp <= 0) continue;
    const from = mine[Math.floor(rand(s) * mine.length)];
    zap(s, from.pos, t.pos, true, from.uid);
    damageUnit(s, ctx, t, dmg * bossK(t), from.uid, DRONE_PIERCE);
    hit++;
  }
  return hit;
}
