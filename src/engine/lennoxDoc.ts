/**
 * 레녹스 교리 (플레이어 주력만, AI 아군 레녹스는 기본 패시브 「가슴 반응로」).
 * - 과열 운전 (lnx_docSquad): 과부하 폭주가 저절로 끝나지 않는다. 켜 둔 동안 열이 HEAT_SEC 초에 걸쳐 차오르고,
 *   열만큼 폭주 세기(공격력·공격 속도만)가 HEAT_K0 → HEAT_K1 배로 커진다. 다시 누르면 식히기: 그때 열만큼만 과열(최대 overheat 초)하고
 *   열만큼 체력을 고친다(VENT_HEAL). 가슴 반응로(스스로 고침)가 없는 대신이다.
 *   열이 가득 차면 강화복이 STALL_SEC 초 동안 멈춰 서고(움직이지도 쏘지도 못함), 그 뒤 온전한 과열.
 * - 무인 편대 (lnx_docShowoff): 강화복 곁을 무인기 WING 기가 따라다니며 강화복이 노리는 적을 함께 쏜다
 *   (볼코바 드론 규칙·그림을 그대로 쓴다: drone 스탯). 폭주 동안은 WING_OD 기가 더 붙는다.
 * - 낙하 충격 (lnx_docTeam): 강화복이 날아가 내려앉을 때(추진 강하)·다시 출격할 때·귀환할 때 둘레를 내려찍는다
 *   (DROP_R 안 적에게 DROP_DMG, DROP_PUSH 밀쳐내고 DROP_STUN 초 묶음, 보스는 피해만). 내려앉은 뒤 LAND_SEC 초 동안 받는 피해 -LAND_GUARD.
 *   (밀쳐내기를 70 으로 하면 요람 작전에서 기지로 가는 굴착기를 흩어 놓아 기지가 크게 깎였다 — 봇 대전. 35 로 줄였다)
 *   다시 출격할 때는 기지가 아니라 싸우고 있는 내 병력(기지에서 가장 가까운) 곁으로 곧장 떨어진다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2, knockBack } from './combat';
import { addShake, emit, sound } from './fx';
import { refreshUnitStats } from './stats';
import type { BattleState, StatModifier, UnitState, Vec2 } from './types';

export type LxDoc = 'heat' | 'wing' | 'drop';
const DOC_OF: Record<string, LxDoc> = { lnx_docSquad: 'heat', lnx_docShowoff: 'wing', lnx_docTeam: 'drop' };
/** 지금 끼운 레녹스 교리 (주력이 레녹스가 아니거나 기본 패시브면 null) */
export function lxDoctrine(s: BattleState): LxDoc | null {
  if (s.loadout.mainCommanderId !== 'lennox') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
/** who 쪽 레녹스에 교리가 걸리는가 (주력만) */
export const lxDocOf = (s: BattleState, who: string): LxDoc | null => (who === 'player' ? lxDoctrine(s) : null);

/* ── 과열 운전 ── */
/** 열이 가득 차기까지(초) */
export const HEAT_SEC = 16;
/** 폭주 세기: 막 켰을 때 · 열이 가득 찼을 때 (기본 폭주 = 1) */
export const HEAT_K0 = 0.6;
export const HEAT_K1 = 1.7;
/** 열이 가득 차면 멈춰 서는 시간(초) */
export const STALL_SEC = 3;
/** 식히기 과열은 적어도 이만큼(초) */
export const VENT_MIN = 1;
/** 식힐 때 냉각수가 돌며 고치는 양: 최대 체력 × 이 값 × 열 (멈춰 섰을 때는 없음) */
export const VENT_HEAL = 0.2;
export const HEAT_COLOR = '#ff7a3a';

/** 열(0~1) → 폭주 세기 배율 */
export const heatK = (h: number): number => HEAT_K0 + (HEAT_K1 - HEAT_K0) * Math.max(0, Math.min(1, h));
/** 폭주 수정자 가운데 공격(공격력·공격 속도)에만 세기를 곱한다. 이동 속도·장갑은 그대로
 *  (이동까지 세지면 강화복이 병력을 두고 혼자 너무 깊이 들어가 쓰러진다 — 봇 대전에서 확인) */
const SCALED = new Set(['attackDamage', 'attackCooldown']);
export const scaleMods = (mods: StatModifier[], k: number): StatModifier[] => mods.map((m) => (SCALED.has(m.stat) ? { ...m, value: m.value * k } : m));

/** 열이 가득 차 멈춰 선다: 움직이지도 쏘지도 못한다 */
export function stallSuit(s: BattleState, u: UnitState): void {
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + STALL_SEC);
  u.cooldown = Math.max(u.cooldown, STALL_SEC);
  u.channelUntil = s.time + STALL_SEC;
  u.order = { type: 'idle' }; u.targetUid = null;
  emit(s, 'flash', u.pos, '#ffd2a8', { life: 0.25, size: u.radius * 5 });
  emit(s, 'spark', u.pos, HEAT_COLOR, { count: 22, speed: 220, life: 0.6, size: 3, drag: 2 });
  emit(s, 'smoke', u.pos, '#6d6f73', { count: 14, speed: 70, life: 1.8, size: u.radius * 1.6, drag: 1 });
  sound(s, 'boomSmall', u.pos);
}

/* ── 무인 편대 ── */
export const WING = 4;
export const WING_OD = 4;
export const WING_KEY = 'lxWing';
/** 강화복에 붙은 편대 수를 맞춘다 (바뀔 때만 다시 계산) */
export function setWing(s: BattleState, u: UnitState, n: number): void {
  const have = u.buffs.find((b) => b.key === WING_KEY);
  if (have && have.modifiers[0]?.value === n) return;
  u.buffs = u.buffs.filter((b) => b.key !== WING_KEY);
  u.buffs.push({ key: WING_KEY, until: 1e9, modifiers: [{ stat: 'drone', op: 'add', value: n }] });
  const def = unitById.get(u.defId);
  if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  if (have && n > (have.modifiers[0]?.value ?? 0)) emit(s, 'ring', u.pos, '#5fe3ff', { life: 0.4, size: u.radius * 5 });
}

/* ── 낙하 충격 ── */
export const DROP_R = 120;
export const DROP_DMG = 90;
export const DROP_PUSH = 35;
export const DROP_STUN = 0.8;
export const DROP_PIERCE = 4;
/** 내려앉은 뒤 LAND_SEC 초 동안 받는 피해 -LAND_GUARD */
export const LAND_SEC = 3;
export const LAND_GUARD = 0.4;
export const LAND_KEY = 'lxLand';

const isBoss = (u: UnitState) => !!unitById.get(u.defId)?.tags.includes('boss');

/** 날아가는 그림(0.45초)이 끝날 즈음 내려찍는다 */
export const DROP_DELAY = 0.4;

/** 강화복이 at 에 내려앉는다: DROP_DELAY 초 뒤 충격 (landSuitDrops 가 터뜨린다) */
export function queueDrop(s: BattleState, hero: UnitState, at: Vec2): void {
  (s.lxDrops ??= []).push({ at: s.time + DROP_DELAY, x: at.x, y: at.y, uid: hero.uid });
}

/** 때가 된 낙하 충격을 터뜨린다 (mechanics.updateOverdrive 에서 매 틱) */
export function landSuitDrops(s: BattleState, ctx: BattleCtx): void {
  const q = s.lxDrops;
  if (!q?.length) return;
  for (let i = 0; i < q.length; i++) {
    const d = q[i];
    if (d.at > s.time) continue;
    q.splice(i--, 1);
    const hero = s.units.find((u) => u.uid === d.uid && u.hp > 0);
    if (hero) dropShock(s, ctx, hero, { x: d.x, y: d.y });
  }
}

/** 강화복이 at 에 내려찍는다. 돌려주는 값 = 맞힌 적 수 */
export function dropShock(s: BattleState, ctx: BattleCtx, hero: UnitState, at: Vec2): number {
  let hit = 0;
  // 내려앉은 직후 잠깐 충격 흡수
  hero.buffs = hero.buffs.filter((b) => b.key !== LAND_KEY);
  hero.buffs.push({ key: LAND_KEY, until: s.time + LAND_SEC, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -LAND_GUARD }] });
  const hd = unitById.get(hero.defId);
  if (hd) refreshUnitStats(hero, hd, s.modifiers[hero.controller], s.time);
  for (const e of s.units) {
    if (e.side === hero.side || e.hp <= 0 || e.riftHeld) continue;
    const r = DROP_R + e.radius;
    if (dist2(e.pos, at) > r * r) continue;
    damageUnit(s, ctx, e, DROP_DMG, hero.uid, DROP_PIERCE);
    hit++;
    if (e.hp <= 0 || isBoss(e) || e.stats.moveSpeed <= 0) continue;
    e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + DROP_STUN);
    e.cooldown = Math.max(e.cooldown, DROP_STUN);
    knockBack(s, ctx, e, at, DROP_PUSH);
  }
  emit(s, 'ring', at, '#62e0d0', { life: 0.5, size: DROP_R * 2 });
  emit(s, 'ring', at, '#e6fffb', { life: 0.25, size: DROP_R * 1.2 });
  emit(s, 'debris', at, '#8a8f96', { count: 14, speed: 180, life: 0.7, size: 3.5 });
  emit(s, 'flash', at, '#dffffa', { life: 0.15, size: DROP_R * 0.8 });
  addShake(s, 0.3);
  sound(s, 'boomBig', at);
  return hit;
}

/**
 * 다시 출격할 곳: 적과 싸우고 있는 내 병력(강화복 제외) 가운데 기지에서 가장 가까운 병력 곁
 * (기지 앞 DROP_MIN_FROM_BASE 안이면 그냥 기지 앞에 나온다). 없으면 null
 */
export const DROP_MIN_FROM_BASE = 250;
export function dropPoint(s: BattleState, base: Vec2, heroUid: number): Vec2 | null {
  let best: UnitState | null = null, bd = Infinity;
  for (const u of s.units) {
    if (u.controller !== 'player' || u.hp <= 0 || u.uid === heroUid || u.targetUid === null || u.riftHeld || u.echo) continue;
    if (unitById.get(u.defId)?.tags.includes('structure')) continue;
    const d = dist2(u.pos, base);
    if (d < bd) { bd = d; best = u; }
  }
  if (!best || bd < DROP_MIN_FROM_BASE ** 2) return null;
  return { x: best.pos.x, y: best.pos.y };
}
