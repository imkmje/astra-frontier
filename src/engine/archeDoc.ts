/**
 * 아르케 교리 (플레이어 주력만, AI 아군 아르케는 기본 패시브 「왕성한 번식」).
 * 기본 패시브는 수정자뿐이라 교리를 끼우면 저절로 꺼진다.
 * - 알 낳기 (arc_docTide): 쓰러진 내 생산 생체 병력(소환물·새끼 제외)이 그 자리에 알을 남긴다.
 *   EGG_HATCH 초 뒤 새끼 산란충(arc_spawnling) EGG_BROOD 마리가 깨어난다.
 *   알은 동시에 EGG_MAX 개까지, 알에서 깬 새끼는 동시에 HATCH_MAX 마리까지 (넘으면 알이 그냥 말라 버린다).
 * - 점막 전진 (arc_docCarapace): 둥지 점막이 다 넓어진 뒤에도 CREEP_MORE 초 동안 더 번져 처음 다 넓어진 크기의
 *   CREEP_MAX 배까지 넓어진다. 점막 위 내 병력은 공격 속도 +CREEP_ATK (이동·회복은 기본 점막 그대로).
 * - 여왕 개체 (arc_docBloom): 병력 상한이 QUEEN_CAP 배이고 생산한 산란충 떼(수명 있음)도 상한에 든다(simulation.armyCount).
 *   둥지마다 거느리는 새끼도 QUEEN_CAP 배(3 → 2). 내 생체 병력이 QUEEN_SIZE 배 크고
 *   체력·공격력 +35% (수정자는 데이터 쪽).
 */
import { unitById } from '../data/registry';
import { emit } from './fx';
import { randRange } from './rng';
import { spawnUnit } from './spawn';
import type { BattleState, CommanderMechanic, MechanicOwner, StatModifier, UnitState } from './types';

export type ArcDoc = 'egg' | 'creep' | 'queen';
const DOC_OF: Record<string, ArcDoc> = { arc_docTide: 'egg', arc_docCarapace: 'creep', arc_docBloom: 'queen' };
/** 지금 끼운 아르케 교리 (주력이 아르케가 아니거나 기본 패시브면 null) */
export function arcDoctrine(s: BattleState): ArcDoc | null {
  if (s.loadout.mainCommanderId !== 'arche') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
export const arcDocOf = (s: BattleState, who: MechanicOwner): ArcDoc | null => (who === 'player' ? arcDoctrine(s) : null);

export const ARC_EGG_COLOR = '#d8f29a';

/* ── 알 낳기 ── */
export const EGG_HATCH = 8;
export const EGG_BROOD = 2;
export const EGG_MAX = 6;
export const HATCH_MAX = 10;
export const EGG_UNIT = 'arc_spawnling';
/** 알에서 깬 새끼 표시 (parentUid 자리. 실제 uid 와 겹치지 않는 음수) */
export const EGG_PARENT = -2;

/** combat.onUnitKilled: 쓰러진 내 병력이 알을 남길지 */
export function layEgg(s: BattleState, u: UnitState): void {
  if (u.controller !== 'player' || u.echo || u.parentUid !== undefined || u.expireAt !== undefined) return;
  if (arcDoctrine(s) !== 'egg' || !s.buildable.includes(u.defId)) return;
  if (!unitById.get(u.defId)?.tags.includes('bio')) return;
  const eggs = (s.arcEggs ??= []);
  if (eggs.length >= EGG_MAX) return;
  eggs.push({ x: u.pos.x, y: u.pos.y, at: s.time + EGG_HATCH, born: s.time });
  emit(s, 'spark', u.pos, ARC_EGG_COLOR, { count: 4, speed: 40, life: 0.4, size: 2 });
}

/** 때가 된 알을 깨운다 (mechanics 의 둥지 갱신에서 매 틱) */
export function hatchEggs(s: BattleState): void {
  const eggs = s.arcEggs;
  if (!eggs?.length) return;
  let alive = -1;
  for (let i = 0; i < eggs.length; i++) {
    const e = eggs[i];
    if (e.at > s.time) continue;
    eggs.splice(i--, 1);
    if (alive < 0) alive = s.units.filter((x) => x.hp > 0 && x.parentUid === EGG_PARENT).length;
    const n = Math.max(0, Math.min(EGG_BROOD, HATCH_MAX - alive));
    for (let k = 0; k < n; k++) {
      const a = randRange(s, 0, Math.PI * 2);
      const c = spawnUnit(s, EGG_UNIT, 'player', 'player', { x: e.x + Math.cos(a) * 10, y: e.y + Math.sin(a) * 10 });
      if (c) { c.parentUid = EGG_PARENT; alive++; }
    }
    emit(s, 'ring', { x: e.x, y: e.y }, ARC_EGG_COLOR, { life: 0.4, size: 34 });
    emit(s, 'debris', { x: e.x, y: e.y }, '#c9b98a', { count: 6, speed: 70, life: 0.5, size: 2.5 });
    if (n > 0) emit(s, 'spark', { x: e.x, y: e.y }, ARC_EGG_COLOR, { count: 6, speed: 80, life: 0.4, size: 2.5 });
  }
}

/* ── 점막 전진 ── */
export const CREEP_MAX = 1.5;
export const CREEP_MORE = 60;
export const CREEP_ATK = 0.15;
const CREEP_ATK_MOD: StatModifier = { stat: 'attackCooldown', op: 'mul', value: -CREEP_ATK };

type NestMech = Extract<CommanderMechanic, { type: 'spawnNest' }>;
/**
 * 둥지 점막 반지름: 심은 뒤 creepGrow 초 동안 creepStart → creepRadius.
 * 점막 전진 교리면 그 뒤 CREEP_MORE 초 동안 creepRadius × CREEP_MAX 까지 더 번진다. (화면 renderer.drawCreep 도 이 함수를 쓴다)
 */
export function creepRadiusOf(m: NestMech, nest: { spawnedAt: number }, time: number, advance = false): number {
  const age = time - nest.spawnedAt;
  const k = m.creepGrow > 0 ? Math.min(1, Math.max(0, age / m.creepGrow)) : 1;
  const r = m.creepStart + (m.creepRadius - m.creepStart) * k;
  if (!advance) return r;
  const e = Math.min(1, Math.max(0, (age - m.creepGrow) / CREEP_MORE));
  return r + m.creepRadius * (CREEP_MAX - 1) * e;
}
/** 아직 넓어지는 중인가 (화면: 균사 끝이 테 밖까지 더듬는다) */
export function creepGrowing(m: NestMech, nest: { spawnedAt: number }, time: number, advance = false): boolean {
  return time - nest.spawnedAt < m.creepGrow + (advance ? CREEP_MORE : 0);
}
/** 점막 위 내 병력이 받는 수정자 */
export function creepMods(s: BattleState, m: NestMech, who: MechanicOwner): StatModifier[] {
  return arcDocOf(s, who) === 'creep' ? [...m.modifiers, CREEP_ATK_MOD] : m.modifiers;
}

/* ── 여왕 개체 ── */
export const QUEEN_CAP = 0.7;
export const QUEEN_SIZE = 1.5;
/** 둥지 하나가 거느리는 새끼 수 (여왕 개체면 QUEEN_CAP 배) */
export function nestBroodCap(s: BattleState, m: NestMech, who: MechanicOwner): number {
  return arcDocOf(s, who) === 'queen' ? Math.max(1, Math.round(m.broodPerNest * QUEEN_CAP)) : m.broodPerNest;
}
/** spawnUnit: 여왕 개체면 내 생체 병력이 크게 태어난다 */
export function queenSize(s: BattleState, u: UnitState, bio: boolean): void {
  if (bio && u.controller === 'player' && arcDoctrine(s) === 'queen') u.radius *= QUEEN_SIZE;
}
