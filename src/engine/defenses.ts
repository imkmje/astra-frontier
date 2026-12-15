/**
 * 방어 시설 설치 (0.12.0).
 *
 * - [건설] 버튼 → 시설 고르기 → 지도를 눌러 자리를 정한다.
 * - 놓을 수 있는 곳: 기지 반경+BASE_REACH 안, 또는 아군이 가진 지점 반경+POINT_REACH 안. 지형 장애물 위·다른 시설 바로 옆은 안 된다.
 * - 비용은 놓는 순간 낸다. buildTime 뒤에 완성되어 controller 'defense' 유닛이 된다 (선택·이동 대상이 아님).
 * - 동시에 DEFENSE_LIMIT 개까지 (짓는 중 포함).
 */
import { defenses, unitById } from '../data/registry';
import { defenseIdsFor } from '../data/defenses';
import type { UnitDef } from './types';
import type { BattleCtx } from './combat';
import { emit, sound } from './fx';
import { radio } from './radio';
import { spawnUnit } from './spawn';
import { resolveGlobal } from './stats';
import type { BattleState, Id, Vec2 } from './types';

export const DEFENSE_LIMIT = 4;
const BASE_REACH = 380;
const POINT_REACH = 220;
const SPACING = 64;

/** 조준 모드에서 시설 n 번째를 고른 상태 = DEFENSE_SLOT_BASE - n */
export const DEFENSE_SLOT_BASE = -10;
export const defenseSlot = (index: number) => DEFENSE_SLOT_BASE - index;
/** (3.28) 이 전투에서 지을 수 있는 시설 (주력 사령관 기원별). 예전 이어 하기 저장에는 없으니 기본 목록 */
export function defenseListOf(s: BattleState): UnitDef[] {
  return (s.defenseIds ?? defenseIdsFor(undefined)).map((id) => unitById.get(id)).filter((d): d is UnitDef => !!d);
}
export const defenseAt = (slot: number | null, s: BattleState): Id | null =>
  slot !== null && slot <= DEFENSE_SLOT_BASE ? defenseListOf(s)[DEFENSE_SLOT_BASE - slot]?.id ?? null : null;

export function defenseCount(s: BattleState): number {
  // 스킬로 잠깐 불러낸 포탑(수명 있음)은 세지 않는다
  return s.units.filter((u) => u.controller === 'defense' && u.hp > 0 && unitById.get(u.defId)?.lifetime === undefined).length + s.builds.length;
}

export type PlaceResult = { ok: true } | { ok: false; reason: 'limit' | 'alloy' | 'ether' | 'range' | 'blocked' | 'crowded' };

function inside(p: Vec2, poly: Vec2[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]; const b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** 이 자리에 지을 수 있는가 (비용은 보지 않음) */
export function placementProblem(s: BattleState, ctx: BattleCtx, pos: Vec2): 'range' | 'blocked' | 'crowded' | null {
  const { width, height, terrain } = ctx.mission.map;
  if (pos.x < 20 || pos.y < 20 || pos.x > width - 20 || pos.y > height - 20) return 'range';
  const near = ctx.mission.map.points.some((p) => {
    if (p.kind === 'playerBase') return d2(p.pos, pos) <= (p.radius + BASE_REACH) ** 2;
    return s.points[p.id]?.owner === 'player' && d2(p.pos, pos) <= (p.radius + POINT_REACH) ** 2;
  });
  if (!near) return 'range';
  if (terrain.blockers.some((poly) => inside(pos, poly))) return 'blocked';
  // 기지 건물 위에는 짓지 않는다
  if (ctx.mission.map.points.some((p) => p.kind === 'playerBase' && d2(p.pos, pos) < (p.radius * 0.8) ** 2)) return 'blocked';
  const others = [...s.units.filter((u) => u.controller === 'defense' && u.hp > 0).map((u) => u.pos), ...s.builds.map((b) => b.pos)];
  if (others.some((o) => d2(o, pos) < SPACING ** 2)) return 'crowded';
  return null;
}

/** 방어 시설 값 (심연 등반 유물 「석공의 망치」 같은 defenseCost 수정자를 반영) */
export function defenseCostOf(s: BattleState, def: UnitDef): { alloy: number; ether: number } {
  const k = resolveGlobal('defenseCost', 1, s.modifiers.player);
  return { alloy: Math.round((def.cost.alloy ?? 0) * k), ether: Math.round((def.cost.ether ?? 0) * k) };
}

export function placeDefense(s: BattleState, ctx: BattleCtx, unitId: Id, pos: Vec2): PlaceResult {
  const def = unitById.get(unitId);
  if (!def || !defenses.some((d) => d.id === unitId)) return { ok: false, reason: 'range' };
  if (defenseCount(s) >= DEFENSE_LIMIT) return { ok: false, reason: 'limit' };
  const cost = defenseCostOf(s, def);
  if (s.resources.alloy < cost.alloy) return { ok: false, reason: 'alloy' };
  if (s.resources.ether < cost.ether) return { ok: false, reason: 'ether' };
  const bad = placementProblem(s, ctx, pos);
  if (bad) return { ok: false, reason: bad };
  s.resources.alloy -= cost.alloy;
  s.resources.ether -= cost.ether;
  s.builds.push({ unitId, pos: { x: pos.x, y: pos.y }, at: s.time + def.buildTime, total: def.buildTime });
  emit(s, 'ring', pos, ctx.theme.player, { life: 0.6, size: 40 });
  sound(s, 'ready');
  return { ok: true };
}

export function updateBuilds(s: BattleState, ctx: BattleCtx): void {
  if (!s.builds.length) return;
  const keep: typeof s.builds = [];
  for (const b of s.builds) {
    if (s.time < b.at) { keep.push(b); continue; }
    const u = spawnUnit(s, b.unitId, 'player', 'defense', b.pos);
    if (u) {
      u.facing = -Math.PI / 2;
      emit(s, 'ring', b.pos, ctx.theme.player, { life: 0.6, size: 50 });
      sound(s, 'ready');
      radio(s, '공병', `${unitById.get(b.unitId)?.name ?? '방어 시설'} 완성. 다가오는 적을 막겠습니다.`, 'good');
    }
  }
  s.builds = keep;
}
