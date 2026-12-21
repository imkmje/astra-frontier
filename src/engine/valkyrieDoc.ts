/**
 * 발키리 교리 (플레이어 주력만, AI 아군 발키리는 기본 패시브 「강하 돌입」).
 * 기본 패시브는 수정자뿐이라 교리를 끼우면 저절로 꺼진다. 새 규칙은 여기서 doctrineId 로 갈라 넣는다.
 *
 * - 궤도 회수 (vk_docOrbital): 드랍포드 병종이 체력 RECALL_AT 아래로 떨어질 피해를 받으면 쓰러지는 대신 궤도로 끌어올려진다.
 *   RECALL_AWAY 초 뒤 신호기(없으면 기지 앞)에 체력을 다 채워 다시 떨어진다. 한 병사는 RECALL_CD 초에 한 번만.
 * - 일제 강하 (vk_docVeteran): 생산한 드랍포드 병종이 하나씩 내리지 않고 궤도에 모인다.
 *   WAVE_N 기가 모이거나 첫 병력이 WAVE_WAIT 초 기다리면 한꺼번에 떨어지고, 함께 떨어진 병력은 WAVE_SEC 초 동안 빨라진다.
 * - 직격 강하 (vk_docSpear): 생산한 드랍포드가 신호기 둘레(STRIKE_SEEK)에서 적이 가장 많이 모인 곳 위로 떨어진다.
 *   착지 때 둘레 STRIKE_R 에 STRIKE_DMG 피해 · STRIKE_STUN 초 묶음(보스는 피해만). 내린 병력은 최대 체력의 STRIKE_SELF 를 잃은 채 시작한다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2, knockBack } from './combat';
import { addShake, emit, sound } from './fx';
import { randRange } from './rng';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, Id, UnitState, Vec2 } from './types';

export type VkDoc = 'recall' | 'wave' | 'strike';
export const DOC_RECALL = 'vk_docOrbital';
export const DOC_WAVE = 'vk_docVeteran';
export const DOC_STRIKE = 'vk_docSpear';
const DOC_OF: Record<string, VkDoc> = { [DOC_RECALL]: 'recall', [DOC_WAVE]: 'wave', [DOC_STRIKE]: 'strike' };
export const VK_COLOR = '#4fd1e8';

/** 지금 끼운 발키리 교리 (주력이 발키리가 아니거나 기본 패시브면 null) */
export function vkDoctrine(s: BattleState): VkDoc | null {
  if (s.loadout.mainCommanderId !== 'valkyrie07') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}

type BeaconMech = Extract<CommanderMechanic, { type: 'dropBeacon' }>;
const isPod = (id: Id) => unitById.get(id)?.deployMode === 'dropPod';
const isBoss = (u: UnitState) => !!unitById.get(u.defId)?.tags.includes('boss');

function basePos(ctx: BattleCtx, s: BattleState): Vec2 {
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  return base ? { x: base.pos.x + randRange(s, -40, 40), y: base.pos.y + base.radius + 30 } : { x: 0, y: 0 };
}
function beaconPos(s: BattleState, spread: number): Vec2 | null {
  const b = s.mechanic.beacon;
  return b ? { x: b.x + randRange(s, -spread, spread), y: b.y + randRange(s, -spread, spread) } : null;
}

/* ───────────── 궤도 회수 ───────────── */
/** 이 체력 비율 아래로 떨어질 피해를 받으면 끌어올린다 */
export const RECALL_AT = 0.3;
/** 궤도에 머무는 시간(초). 그 뒤 포드가 떨어지기 시작한다 */
export const RECALL_AWAY = 10;
/** 한 병사를 다시 끌어올리기까지(초, 끌어올린 때부터) */
export const RECALL_CD = 50;
export const RECALL_KEY = 'vkRecalled';

/**
 * damageUnit 에서 부른다: 체력이 RECALL_AT 아래로 떨어질 피해면 그 피해를 받지 않고 궤도로 끌어올린다. 처리했으면 true
 * (드랍포드 병종 · 플레이어가 생산·스킬로 낸 병력만. 시간 정해진 소환물·분신은 빼고, 대기 중인 병사도 빼고)
 */
export function recallCatch(s: BattleState, u: UnitState, dmg: number): boolean {
  if (u.controller !== 'player' || u.hp - dmg >= u.stats.maxHp * RECALL_AT) return false;
  if (u.expireAt !== undefined || u.echo || !isPod(u.defId)) return false;
  if (u.buffs.some((b) => b.key === RECALL_KEY && b.until > s.time)) return false;
  u.hp = 0; // 쓰러짐이 아니라 사라짐 (처치 보상·손실 규칙 없음)
  (s.vkOrbit ??= []).push({ unitId: u.defId, at: s.time + RECALL_AWAY, cd: s.time + RECALL_CD });
  s.vkStats = { ...(s.vkStats ?? {}), recalled: (s.vkStats?.recalled ?? 0) + 1 };
  // 끌어올리는 빛기둥
  emit(s, 'flash', u.pos, '#e8fbff', { life: 0.3, size: u.radius * 5 });
  emit(s, 'ring', u.pos, VK_COLOR, { life: 0.6, size: u.radius * 6 });
  emit(s, 'spark', u.pos, '#bff6ff', { count: 12, speed: 160, life: 0.6, size: 2.6, drag: 1.5 });
  sound(s, 'thrust', u.pos);
  return true;
}

/* ───────────── 일제 강하 ───────────── */
export const WAVE_N = 4;
export const WAVE_WAIT = 14;
/** 함께 떨어진 병력: 이 초 동안 공격 속도·이동 속도 */
export const WAVE_SEC = 12;
export const WAVE_ATK = 0.3;
export const WAVE_MOVE = 0.3;
/** 한꺼번에 떨어질 때 포드 사이 간격(초) */
export const WAVE_GAP = 0.12;
export const WAVE_KEY = 'vkWave';

/* ───────────── 직격 강하 ───────────── */
export const STRIKE_SEEK = 450;
export const STRIKE_R = 90;
export const STRIKE_DMG = 110;
export const STRIKE_STUN = 0.7;
export const STRIKE_PUSH = 25;
export const STRIKE_SELF = 0.25;

/** 신호기 둘레에서 적이 가장 많이 모인 자리 (없으면 null) */
export function strikeSpot(s: BattleState, at: Vec2): Vec2 | null {
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld && dist2(e.pos, at) <= STRIKE_SEEK * STRIKE_SEEK);
  let best: UnitState | null = null, n = 0;
  for (const e of foes) {
    let k = 0;
    for (const f of foes) if (dist2(f.pos, e.pos) <= STRIKE_R * STRIKE_R) k++;
    if (k > n) { n = k; best = e; }
  }
  return best ? { x: best.pos.x, y: best.pos.y } : null;
}

/**
 * tryDropProduced 에서 부른다 (드랍포드 병종을 생산했을 때). 처리했으면 true
 * 일제 강하: 궤도에 모은다(신호기가 없어도). 직격 강하: 신호기가 있으면 적 무리 위로.
 */
export function vkDropProduced(s: BattleState, m: BeaconMech, unitId: Id): boolean {
  const doc = vkDoctrine(s);
  if (doc === 'wave') {
    const h = (s.vkHold ??= { units: [], since: 0 });
    if (!h.units.length) h.since = s.time;
    h.units.push(unitId);
    return true;
  }
  if (doc === 'strike' && s.mechanic.beacon) {
    const b = s.mechanic.beacon;
    const spot = strikeSpot(s, b);
    const pos = spot ? { x: spot.x + randRange(s, -15, 15), y: spot.y + randRange(s, -15, 15) } : beaconPos(s, 40)!;
    s.drops.push({ unitId, pos, at: s.time + m.dropDelay, total: m.dropDelay, ...(spot ? { vk: 'strike' as const } : {}) });
    return true;
  }
  return false;
}

/** 매 틱 (landDrops 앞에서): 궤도에 올라간 병사를 다시 내리고, 모인 일제 강하를 떨어뜨린다 */
export function updateVkDoc(s: BattleState, ctx: BattleCtx, m: BeaconMech): void {
  const orbit = s.vkOrbit;
  if (orbit?.length) {
    for (let i = 0; i < orbit.length; i++) {
      const o = orbit[i];
      if (o.at > s.time) continue;
      orbit.splice(i--, 1);
      const pos = beaconPos(s, 40) ?? basePos(ctx, s);
      s.drops.push({ unitId: o.unitId, pos, at: s.time + m.dropDelay, total: m.dropDelay, vk: 'recall', cd: o.cd });
    }
  }
  const h = s.vkHold;
  if (h?.units.length && (h.units.length >= WAVE_N || s.time - h.since >= WAVE_WAIT)) {
    const b = s.mechanic.beacon;
    h.units.forEach((unitId, i) => {
      const pos = beaconPos(s, 70) ?? basePos(ctx, s);
      const t = m.dropDelay + i * WAVE_GAP;
      s.drops.push({ unitId, pos, at: s.time + t, total: t, vk: 'wave' });
    });
    if (b) emit(s, 'ring', b, VK_COLOR, { life: 1.2, size: 200 });
    sound(s, 'thrust', b ?? undefined);
    s.vkStats = { ...(s.vkStats ?? {}), waves: (s.vkStats?.waves ?? 0) + 1 };
    h.units = [];
  }
}

/** landDrops 에서 병력이 내린 직후 부른다 */
export function vkLanded(s: BattleState, ctx: BattleCtx, d: BattleState['drops'][number], u: UnitState): void {
  const def = unitById.get(u.defId);
  if (d.vk === 'recall') {
    u.buffs.push({ key: RECALL_KEY, until: d.cd ?? s.time + RECALL_CD - RECALL_AWAY, modifiers: [] });
    emit(s, 'ring', u.pos, '#e8fbff', { life: 0.5, size: u.radius * 5 });
    return;
  }
  if (d.vk === 'wave') {
    u.buffs.push({ key: WAVE_KEY, until: s.time + WAVE_SEC, modifiers: [
      { stat: 'attackCooldown', op: 'mul', value: -WAVE_ATK },
      { stat: 'moveSpeed', op: 'mul', value: WAVE_MOVE },
    ] });
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
    emit(s, 'spark', u.pos, VK_COLOR, { count: 6, speed: 120, life: 0.4, size: 2.4, drag: 2 });
    return;
  }
  if (d.vk === 'strike') {
    const at = u.pos;
    let hit = 0;
    for (const e of s.units) {
      if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld) continue;
      const r = STRIKE_R + e.radius;
      if (dist2(e.pos, at) > r * r) continue;
      damageUnit(s, ctx, e, STRIKE_DMG, u.uid, 3);
      hit++;
      if (e.hp <= 0 || isBoss(e) || e.stats.moveSpeed <= 0) continue;
      e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + STRIKE_STUN);
      e.cooldown = Math.max(e.cooldown, STRIKE_STUN);
      knockBack(s, ctx, e, at, STRIKE_PUSH);
    }
    u.hp = Math.max(1, u.hp - u.stats.maxHp * STRIKE_SELF);
    s.vkStats = { ...(s.vkStats ?? {}), strikes: (s.vkStats?.strikes ?? 0) + 1, struck: (s.vkStats?.struck ?? 0) + hit };
    emit(s, 'ring', at, '#ffb36b', { life: 0.55, size: STRIKE_R * 2 });
    emit(s, 'flash', at, '#fff0d8', { life: 0.18, size: STRIKE_R });
    emit(s, 'debris', at, '#8a8f96', { count: 12, speed: 200, life: 0.7, size: 3.2 });
    addShake(s, 0.2);
    sound(s, 'boomBig', at);
  }
}

/** 병력 상한에 궤도·대기 중인 병력도 센다 */
export function vkPending(s: BattleState): number {
  return (s.vkOrbit?.length ?? 0) + (s.vkHold?.units.length ?? 0);
}
