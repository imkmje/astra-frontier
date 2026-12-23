/**
 * 미로 교리 (플레이어 주력만, AI 아군 미로는 기본 패시브 「틈새 걸음」).
 * 기본 패시브는 수정자뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 틈 덫이 삼킨 적을 다루는 방식을 바꾼다 (rift.updateRift).
 * - 돌려보내기 (mr_docLure): 삼킨 적을 출구가 아니라 덫에서 기지 반대쪽으로 BACK_DIST 떨어진 곳에 뱉는다.
 *   더 오래(BACK_DAZE 초) 어지럽고, 나온 뒤 한동안 받는 피해 +BACK_REND. 적이 내 사격장으로 오지 않는 대신 먼 길을 다시 걸어와야 한다.
 * - 떠도는 덫 (mr_docMirror): 틈 정찰기마다 작은 틈을 싣고 다니며 ROAM_CD 초마다 가까운(ROAM_REACH) 적 하나를 삼켜 출구로 보낸다.
 *   대신 땅에 놓는 덫은 ROAM_TRAPS 개까지.
 * - 모아 뱉기 (mr_docLabyrinth): 삼킨 적을 곧바로 내보내지 않고 HOARD_N 마리가 모이거나 처음 삼킨 지 HOARD_WAIT 초가 지나면
 *   한꺼번에 출구로 뱉는다. 좁은 틈에 짓눌려 함께 나온 수 × HOARD_PER (최대 HOARD_CAP) 만큼 최대 체력을 잃는다.
 */
import type { BattleCtx } from './combat';
import { blockedAt, navOf } from './nav';
import type { BattleState, MechanicOwner, UnitState, Vec2 } from './types';

export const DOC_BACK = 'mr_docLure';
export const DOC_ROAM = 'mr_docMirror';
export const DOC_HOARD = 'mr_docLabyrinth';

export type MrDoc = 'back' | 'roam' | 'hoard';
const DOC_OF: Record<string, MrDoc> = { [DOC_BACK]: 'back', [DOC_ROAM]: 'roam', [DOC_HOARD]: 'hoard' };
/** 지금 끼운 미로 교리 (주력이 미로가 아니거나 기본 패시브면 null) */
export function mrDoctrine(s: BattleState): MrDoc | null {
  return s.loadout.mainCommanderId === 'miro' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const mrDocOf = (s: BattleState, who: MechanicOwner): MrDoc | null => (who === 'player' ? mrDoctrine(s) : null);

export function mrTally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* ── 돌려보내기 ── */
export const BACK_DIST = 480;
export const BACK_DAZE = 2.5;
/** 뱉어 낸 적은 이만큼(초) 틈에 짓눌려 받는 피해가 는다 */
export const BACK_REND_SEC = 15;
export const BACK_REND = 0.5;

/** 덫 자리에서 기지 반대쪽으로 BACK_DIST (막힌 곳이면 덜 간다) */
export function backSpot(ctx: BattleCtx, from: Vec2, u: UnitState): Vec2 {
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? { x: 0, y: ctx.mission.map.height / 2 };
  const { width, height } = ctx.mission.map;
  const nav = navOf(ctx.mission);
  const a = Math.atan2(from.y - base.y, from.x - base.x) + (((u.uid * 37) % 100) / 100 - 0.5) * 0.5;
  for (const k of [1, 0.75, 0.5, 0.25]) {
    const p = { x: Math.max(10, Math.min(width - 10, from.x + Math.cos(a) * BACK_DIST * k)), y: Math.max(10, Math.min(height - 10, from.y + Math.sin(a) * BACK_DIST * k)) };
    if (!nav || !blockedAt(nav, p)) return p;
  }
  return { ...from };
}

/* ── 떠도는 덫 ── */
export const ROAM_UNIT = 'mr_scout';
export const ROAM_CD = 12;
export const ROAM_REACH = 150;
export const ROAM_TRAPS = 2;

/** 정찰기가 삼킬 적: 닿는 곳(ROAM_REACH)의 삼킬 수 있는 적 가운데 가장 가까운 것 */
export function roamPick(s: BattleState, scout: UnitState, ok: (e: UnitState) => boolean): UnitState | null {
  let best: UnitState | null = null, bd = Infinity;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || !ok(e)) continue;
    const d = (e.pos.x - scout.pos.x) ** 2 + (e.pos.y - scout.pos.y) ** 2;
    if (d > (ROAM_REACH + e.radius) ** 2 || d >= bd) continue;
    bd = d; best = e;
  }
  return best;
}
export const isRoamScout = (u: UnitState, who: MechanicOwner) => u.defId === ROAM_UNIT && u.controller === who && u.hp > 0;

/* ── 모아 뱉기 ── */
export const HOARD_N = 6;
export const HOARD_WAIT = 8;
export const HOARD_PER = 0.05;
export const HOARD_CAP = 0.3;

/** 함께 나온 수에 따라 잃는 최대 체력 비율 */
export const hoardLoss = (n: number): number => Math.min(HOARD_CAP, HOARD_PER * n);

/** 지금 한꺼번에 뱉을 때인가 */
export function hoardReady(s: BattleState, held: UnitState[]): boolean {
  if (!held.length) return false;
  if (held.length >= HOARD_N) return true;
  const first = Math.min(...held.map((u) => u.riftHeld?.since ?? s.time));
  return s.time >= first + HOARD_WAIT;
}
