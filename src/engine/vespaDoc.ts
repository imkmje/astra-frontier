/**
 * 베스파 교리 (플레이어 주력만, AI 아군 베스파는 기본 패시브 「기생 흡수」).
 * - 생기 나누기 (ves_docSwarm): 베스파 병력이 빨아들인 체력이 자기 대신 곁(SHARE_R)에서 가장 다친(체력 비율이 가장 낮은)
 *   베스파 병력에게 간다 (자기가 가장 다쳤으면 자기). 흡수 세기는 데이터의 수정자(+SHARE_STEAL).
 * - 숙주 갈아타기 (ves_docGorge): 흡수가 없다. 쓰러진 내 베스파 병력(소환물·숙주 제외)의 기생체가 곁(HOP_R)의
 *   가장 단단한 작은 적(원래 최대 체력 HOP_CAP 이하, 보스·시설 제외)으로 옮아가 HOP_SEC 초 동안 그 몸을 빼앗는다. 동시에 HOP_MAX 기까지.
 * - 길들인 숙주 (ves_docHive): 흡수가 없다. 숙주 장악·군락 점령으로 빼앗은 숙주가 시간이 다해도 풀리지 않고 쓰러질 때까지 싸운다.
 *   한 번에 TAME_MAX 기까지 (넘으면 가장 오래된 숙주가 TAME_RELEASE 초 뒤 풀린다). 숙주 장악 충전이 TAME_RECHARGE 배 오래 걸린다.
 */
import { unitById } from '../data/registry';
import type { BattleCtx } from './combat';
import { emit } from './fx';
import { takeOver } from './mechanics';
import type { BattleState, MechanicOwner, UnitState } from './types';

export type VesDoc = 'share' | 'hop' | 'tame';
const DOC_OF: Record<string, VesDoc> = { ves_docSwarm: 'share', ves_docGorge: 'hop', ves_docHive: 'tame' };
export function vesDoctrine(s: BattleState): VesDoc | null {
  if (s.loadout.mainCommanderId !== 'vespa') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}

const VES_IDS = new Set(['ves_larva', 'ves_stinger', 'ves_host', 'ves_queen']);
export const isVesUnit = (u: UnitState): boolean => VES_IDS.has(u.defId);
const PINK = '#ff8fc8';

/* ── 생기 나누기 ── */
export const SHARE_R = 220;
export const SHARE_STEAL = 0.18;

/** drainHeal: 생기 나누기면 받을 병력을 바꾼다 (아니면 그대로) */
export function shareTarget(s: BattleState, u: UnitState): UnitState {
  if (u.controller !== 'player' || !isVesUnit(u) || vesDoctrine(s) !== 'share') return u;
  let best = u;
  let bestR = u.hp / Math.max(1, u.stats.maxHp);
  const r2 = SHARE_R * SHARE_R;
  for (const o of s.units) {
    if (o === u || o.controller !== 'player' || o.hp <= 0 || o.hp >= o.stats.maxHp || !isVesUnit(o)) continue;
    const dx = o.pos.x - u.pos.x, dy = o.pos.y - u.pos.y;
    if (dx * dx + dy * dy > r2) continue;
    const r = o.hp / Math.max(1, o.stats.maxHp);
    if (r < bestR) { bestR = r; best = o; }
  }
  if (best !== u && (s.vesShareFx ?? -1) <= s.time) {
    // 옅은 분홍 불빛이 건너간다 (너무 잦지 않게 0.15초에 한 번)
    s.vesShareFx = s.time + 0.15;
    const dx = best.pos.x - u.pos.x, dy = best.pos.y - u.pos.y;
    emit(s, 'ember', { x: u.pos.x + dx * 0.5, y: u.pos.y + dy * 0.5 }, PINK, { count: 1, speed: 10, life: 0.3, size: 2.2 });
    emit(s, 'spark', best.pos, '#ffd0e8', { count: 2, speed: 40, life: 0.35, size: 2 });
  }
  return best;
}

/* ── 숙주 갈아타기 ── */
export const HOP_R = 150;
export const HOP_CAP = 700;
export const HOP_SEC = 12;
export const HOP_MAX = 6;

/** combat.onUnitKilled: 쓰러진 내 베스파 병력에서 옮아갈 적 (없으면 null). 빼앗는 건 mechanics.takeOver */
export function hopTarget(s: BattleState, u: UnitState): UnitState | null {
  if (u.controller !== 'player' || u.echo || u.expireAt !== undefined || u.parentUid !== undefined || !isVesUnit(u)) return null;
  if (vesDoctrine(s) !== 'hop') return null;
  let live = 0;
  for (const o of s.units) if (o.hp > 0 && o.vesHost === 'hop') live++;
  if (live >= HOP_MAX) return null;
  let best: UnitState | null = null;
  const r2 = HOP_R * HOP_R;
  for (const o of s.units) {
    if (o.side !== 'enemy' || o.hp <= 0 || o.riftHeld) continue;
    const dx = o.pos.x - u.pos.x, dy = o.pos.y - u.pos.y;
    if (dx * dx + dy * dy > r2) continue;
    const def = unitById.get(o.defId);
    if (!def || def.tags.includes('boss') || def.tags.includes('structure') || def.tags.includes('train') || def.stats.maxHp > HOP_CAP) continue;
    if (!best || o.stats.maxHp > best.stats.maxHp) best = o;
  }
  if (best) {
    const dx = best.pos.x - u.pos.x, dy = best.pos.y - u.pos.y;
    for (let i = 1; i <= 3; i++) emit(s, 'ember', { x: u.pos.x + dx * i / 4, y: u.pos.y + dy * i / 4 }, PINK, { count: 1, speed: 15, life: 0.4, size: 2.4 });
  }
  return best;
}

/** combat.onUnitKilled: 숙주 갈아타기 */
export function vesHop(s: BattleState, ctx: BattleCtx, u: UnitState): void {
  const t = hopTarget(s, u);
  if (t) takeOver(s, ctx, [t], [], HOP_SEC, 'player', true);
}

/* ── 길들인 숙주 ── */
export const TAME_MAX = 4;
export const TAME_RELEASE = 2;
export const TAME_RECHARGE = 1.5;

/** 숙주 장악 충전 배율 */
export const hostRechargeMul = (s: BattleState, who: MechanicOwner): number => (who === 'player' && vesDoctrine(s) === 'tame' ? TAME_RECHARGE : 1);

/** mechanics.takeOver 가 숙주를 일으킨 뒤 (who = player 일 때): 갈아타기·길들인 숙주 표시 */
export function onHostTaken(s: BattleState, c: UnitState, hop: boolean): void {
  if (hop) { c.vesHost = 'hop'; return; }
  if (vesDoctrine(s) !== 'tame') return;
  c.vesHost = 'tame';
  c.expireAt = undefined;
  emit(s, 'ring', c.pos, PINK, { life: 1, size: c.radius * 4.5 });
  // 넘치면 가장 오래된 숙주부터 풀린다
  const tamed = s.units.filter((o) => o.hp > 0 && o.vesHost === 'tame' && o.expireAt === undefined);
  if (tamed.length <= TAME_MAX) return;
  tamed.sort((a, b) => a.spawnedAt - b.spawnedAt || a.uid - b.uid);
  for (const o of tamed.slice(0, tamed.length - TAME_MAX)) o.expireAt = s.time + TAME_RELEASE;
}
