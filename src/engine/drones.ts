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

/** 5.27 볼코바 교리 (플레이어 주력 병력만). 기본 패시브면 null */
export type VkDoc = 'escort' | 'hunt' | 'bomb';
const DOC_OF: Record<string, VkDoc> = { vk_docEscort: 'escort', vk_docSwarm: 'hunt', vk_docMend: 'bomb' };
export function vkDoctrine(s: BattleState): VkDoc | null {
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
/** 이 병력에 교리가 걸리는가 (플레이어 주력이 볼코바 교리를 끼웠을 때 그 쪽 병력만) */
function docOf(s: BattleState, u: UnitState): VkDoc | null {
  return u.controller === 'player' ? vkDoctrine(s) : null;
}

/** 요격망: 곁 병력이 받는 피해 중 이만큼을 드론이 대신 맞는다 · 드론 체력 · 부서지면 다시 생기기까지(초) */
export const ESCORT_SHARE = 0.5;
export const ESCORT_HP = 130;
export const ESCORT_BACK = 10;
/** 군집 사냥: 몰려간 드론의 피해 배율 · 병력에서 이만큼 안의 표적에만 몰려간다 */
export const HUNT_MUL = 1.3;
export const HUNT_RANGE = 450;
/** 자폭 드론: 적이 이만큼(병력 몸 가장자리부터) 붙으면 돌진 · 폭발 피해 · 반지름 · 다시 생기기까지(초) */
export const BOMB_TRIGGER = 60;
export const BOMB_DMG = 65;
export const BOMB_RADIUS = 55;
export const BOMB_BACK = 15;

/** 지금 살아 있는(부서지거나 터지지 않은) 드론 수. 다시 생길 때가 된 드론은 여기서 되살린다 */
export function dronesUp(s: BattleState, u: UnitState): number {
  const n = Math.floor(u.stats.drone ?? 0);
  if (!u.droneBack) return n;
  let down = 0;
  for (let i = 0; i < u.droneBack.length; i++) if (u.droneBack[i] > s.time) down++;
  return Math.max(0, n - down);
}
/** 드론 칸을 병력의 드론 수에 맞춘다 (교리 병력만) */
function slots(u: UnitState, n: number, hp: number): void {
  const back = (u.droneBack ??= []);
  while (back.length < n) back.push(0);
  if (back.length > n) back.length = n;
  if (hp > 0) {
    const h = (u.droneHp ??= []);
    while (h.length < n) h.push(hp);
    if (h.length > n) h.length = n;
  }
}

/**
 * 요격망 (combat.damageUnit 에서 장갑·방어막 전에 부른다): 살아 있는 드론 하나가 피해의 ESCORT_SHARE 를 대신 맞는다.
 * 드론 체력이 다하면 부서져 ESCORT_BACK 초 뒤 다시 생긴다. 돌려주는 값 = 병력이 받을 나머지 피해
 */
export function escortAbsorb(s: BattleState, u: UnitState, dmg: number): number {
  const h = u.droneHp, back = u.droneBack;
  if (!h || !back || dmg <= 0 || u.side !== 'player' || !dronesHome(s, u)) return dmg;
  for (let i = 0; i < h.length; i++) {
    if (back[i] > s.time) continue;
    if (h[i] <= 0) h[i] = ESCORT_HP;              // 다시 생긴 드론
    const take = Math.min(h[i], dmg * ESCORT_SHARE);
    h[i] -= take;
    if (h[i] <= 0.001) {
      h[i] = 0; back[i] = s.time + ESCORT_BACK;
      emit(s, 'spark', u.pos, DRONE_COLOR, { count: 8, speed: 110, life: 0.4, size: 2.2, drag: 2 });
      emit(s, 'flash', u.pos, '#dffaff', { life: 0.12, size: u.radius * 2.5 });
    } else if (s.time - (u.droneFxAt ?? -9) > 0.35) {
      u.droneFxAt = s.time;
      emit(s, 'ring', u.pos, DRONE_COLOR, { life: 0.25, size: u.radius * 2.6 });
    }
    return dmg - take;
  }
  return dmg;
}

const bossOf = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('boss');

/** 군집 사냥 표적: 지금 표적이 살아 있고 닿으면 그대로, 아니면 드론 병력이 노리는 적 중 보스 우선, 체력이 가장 높은 적 */
function huntTarget(s: BattleState, units: Map<number, UnitState>): UnitState | null {
  const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.stats.drone && !u.riftHeld);
  if (!mine.length) return null;
  const r2 = HUNT_RANGE * HUNT_RANGE;
  const near = (t: UnitState) => mine.some((u) => dist2(u.pos, t.pos) <= r2);
  const cur = s.droneHunt !== undefined ? units.get(s.droneHunt) : undefined;
  // 지금 표적을 이어 친다. 다만 보스가 아니면, 누군가 보스를 노리기 시작했을 때 보스로 갈아탄다
  const bossSeen = !!cur && !bossOf(cur) && mine.some((u) => { const t = u.targetUid !== null ? units.get(u.targetUid) : undefined; return !!t && t.hp > 0 && t.side !== u.side && bossOf(t); });
  if (cur && cur.hp > 0 && !cur.riftHeld && near(cur) && !bossSeen) return cur;
  let best: UnitState | null = null, bestBoss = false;
  for (const u of mine) {
    if (u.targetUid === null) continue;
    const t = units.get(u.targetUid);
    if (!t || t.hp <= 0 || t.side === u.side || t.riftHeld) continue;
    const reach = u.stats.attackRange + DRONE_REACH + t.radius;
    if (dist2(u.pos, t.pos) > reach * reach) continue;
    const b = bossOf(t);
    if (!best || (b && !bestBoss) || (b === bestBoss && (t.hp > best.hp || (t.hp === best.hp && t.uid < best.uid)))) { best = t; bestBoss = b; }
  }
  s.droneHunt = best?.uid;
  return best;
}

/** 자폭 드론: 병력 곁에 붙은 적 하나에게 드론 하나가 돌진해 터진다 */
function bombStrike(s: BattleState, ctx: BattleCtx, u: UnitState): void {
  const n = Math.floor(u.stats.drone ?? 0);
  slots(u, n, 0);
  const back = u.droneBack!;
  const i = back.findIndex((b) => b <= s.time);
  if (i < 0) return;
  let foe: UnitState | null = null, fd = Infinity;
  for (const e of s.units) {
    if (e.side === u.side || e.hp <= 0 || e.riftHeld) continue;
    const r = u.radius + e.radius + BOMB_TRIGGER;
    const d = dist2(u.pos, e.pos);
    if (d <= r * r && d < fd) { foe = e; fd = d; }
  }
  if (!foe) return;
  back[i] = s.time + BOMB_BACK;
  const at = { x: foe.pos.x, y: foe.pos.y };
  zap(s, u.pos, at, true, u.uid);
  const r2 = BOMB_RADIUS * BOMB_RADIUS;
  for (const e of s.units) {
    if (e.side === u.side || e.hp <= 0 || e.riftHeld) continue;
    const rr = BOMB_RADIUS + e.radius;
    if (dist2(at, e.pos) <= Math.max(r2, rr * rr)) damageUnit(s, ctx, e, BOMB_DMG, u.uid, DRONE_PIERCE);
  }
  emit(s, 'ring', at, DRONE_COLOR, { life: 0.35, size: BOMB_RADIUS * 1.2 });
  emit(s, 'spark', at, '#9ff0ff', { count: 8, speed: 140, life: 0.35, size: 2.2, drag: 2 });
  emit(s, 'flash', at, '#bff6ff', { life: 0.1, size: BOMB_RADIUS * 0.6 });
  sound(s, 'boomSmall', at);
}

/** 매 틱 (simulation.step): DRONE_EVERY 초마다 병력의 드론이 쏜다. 절반씩 엇갈려 쏜다 (uid 홀짝) */
export function updateDrones(s: BattleState, ctx: BattleCtx, units: Map<number, UnitState>): void {
  if (s.droneZaps?.length) s.droneZaps = s.droneZaps.filter((z) => s.time - z.at < ZAP_LIFE);
  if (s.droneNext !== undefined && s.time < s.droneNext) return;
  const half = DRONE_EVERY / 2;
  s.droneNext = s.time + half;
  const parity = Math.round(s.time / half) % 2;
  const away = { player: !!swarmUnit(s, 'player'), allyAI: !!swarmUnit(s, 'allyAI') };
  const vk = vkDoctrine(s);
  const hunt = vk === 'hunt' && !away.player ? huntTarget(s, units) : null;
  if (vk !== 'hunt') s.droneHunt = undefined;
  for (const u of s.units) {
    const n0 = u.stats.drone;
    if (!n0 || u.hp <= 0 || u.uid % 2 !== parity || u.riftHeld) continue;
    const own = ownerOf(u);
    if (own && away[own]) continue;
    const doc = docOf(s, u);
    const sm = stormMul(s, own);
    if (doc === 'escort' || doc === 'bomb') {
      slots(u, Math.floor(n0), doc === 'escort' ? ESCORT_HP : 0);
      if (doc === 'bomb') bombStrike(s, ctx, u);
      // 군집 폭풍 동안은 불어난 드론(배율 - 1)만큼 함께 쏜다
      if (sm <= 1) continue;
    }
    if (doc === 'hunt') {
      // 싸우고 있는 병력(표적이 닿는 곳에 있는)의 드론만 몰려간다
      if (!hunt || u.targetUid === null || dist2(u.pos, hunt.pos) > HUNT_RANGE * HUNT_RANGE) continue;
      const own0 = units.get(u.targetUid);
      const r0 = u.stats.attackRange + DRONE_REACH + (own0?.radius ?? 0);
      if (!own0 || own0.hp <= 0 || dist2(u.pos, own0.pos) > r0 * r0) continue;
      damageUnit(s, ctx, hunt, DRONE_HIT * HUNT_MUL * Math.floor(n0) * sm, u.uid, DRONE_PIERCE);
      zap(s, hunt.pos, hunt.pos, false, u.uid);
      continue;
    }
    if (u.targetUid === null) continue;
    const t = units.get(u.targetUid);
    if (!t || t.hp <= 0 || t.side === u.side) continue;
    const reach = u.stats.attackRange + DRONE_REACH + t.radius;
    if (dist2(u.pos, t.pos) > reach * reach) continue;
    const n = doc ? dronesUp(s, u) : n0;
    if (n <= 0) continue;
    damageUnit(s, ctx, t, DRONE_HIT * n * (doc ? sm - 1 : sm), u.uid, DRONE_PIERCE);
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
