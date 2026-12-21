/**
 * 모르간 교리 (플레이어 주력만, AI 아군 모르간은 기본 패시브 「야전 축성」).
 * - 지뢰 매설 (mg_docSupply): 멈춰 선 전투 공병이 LAY_EVERY 초마다 곁에 지뢰를 묻는다 (지도 위 MINE_CAP 개까지, 넘치면 오래된 것부터 사라짐).
 *   묻고 MINE_ARM 초 뒤부터, 지상 적이 밟으면 터져 둘레 MINE_R 에 MINE_DMG 피해, MINE_SLOW_SEC 초 동안 MINE_SLOW 느리게.
 *   대가: 공병 수리량 -50% (교리 수정자).
 * - 자주 포대 (mg_docSapper): 야전 축조로 다 지은 포대가 궤도 차대에 얹혀 병력처럼 움직이고 명령을 받는다 (mrg_mobileBattery).
 * - 야전 수리소 (mg_docBunker): 야전 축조로 다 지은 것이 포대가 아니라 수리소가 된다 (mrg_depot, 쏘지 않음).
 *   수리소 둘레 DEPOT_R 의 아군 병력·시설은 초당 최대 체력의 DEPOT_HEAL 씩 고쳐지고 공격 속도 +DEPOT_HASTE (수리소끼리 겹치지 않음).
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageArea, dist2 } from './combat';
import { emit, explosionFx, sound } from './fx';
import { randRange } from './rng';
import { keyedBuff } from './fear';
import type { BattleState, Id, MechanicOwner, UnitState } from './types';

export type MgDoc = 'mine' | 'mobile' | 'depot';
const DOC_OF: Record<string, MgDoc> = { mg_docSupply: 'mine', mg_docSapper: 'mobile', mg_docBunker: 'depot' };
/** 지금 끼운 모르간 교리 (주력이 모르간이 아니거나 기본 패시브면 null) */
export function mgDoctrine(s: BattleState): MgDoc | null {
  if (s.loadout.mainCommanderId !== 'morgan') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
export const mgDocOf = (s: BattleState, who: MechanicOwner): MgDoc | null => (who === 'player' ? mgDoctrine(s) : null);

export const ENGINEER_ID = 'mrg_engineer';
export const MOBILE_ID = 'mrg_mobileBattery';
export const DEPOT_ID = 'mrg_depot';
export const MG_COLOR = '#7ee08a';

/** 야전 축조가 다 지어지면 세울 것 · 그 조종 주체 */
export function builtOf(s: BattleState, who: MechanicOwner, batteryId: Id): { id: Id; controller: 'player' | 'defense' } {
  const d = mgDocOf(s, who);
  if (d === 'mobile') return { id: MOBILE_ID, controller: 'player' };
  if (d === 'depot') return { id: DEPOT_ID, controller: 'defense' };
  return { id: batteryId, controller: 'defense' };
}

/* ── 지뢰 매설 ── */
export const LAY_EVERY = 4;
export const LAY_STILL = 1.5;
export const MINE_CAP = 16;
export const MINE_ARM = 1;
export const MINE_TRIP = 24;
export const MINE_R = 70;
export const MINE_DMG = 80;
export const MINE_SLOW = 0.4;
export const MINE_SLOW_SEC = 2;

const isAir = (u: UnitState) => !!unitById.get(u.defId)?.tags.includes('air');

/** 공병 u 가 곁에 지뢰를 묻는다 */
export function layMine(s: BattleState, u: UnitState): void {
  const a = randRange(s, 0, Math.PI * 2), r = randRange(s, 30, 70);
  const mines = (s.mgMines ??= []);
  mines.push({ x: u.pos.x + Math.cos(a) * r, y: u.pos.y + Math.sin(a) * r, at: s.time + MINE_ARM, born: s.time });
  while (mines.length > MINE_CAP) mines.shift();
  emit(s, 'debris', { x: u.pos.x + Math.cos(a) * r, y: u.pos.y + Math.sin(a) * r }, '#6b5f48', { count: 4, speed: 40, life: 0.4, size: 2 });
}

function updateMines(s: BattleState, ctx: BattleCtx): void {
  const next = (s.mgLay ??= {});
  for (const u of s.units) {
    if (u.controller !== 'player' || u.hp <= 0 || u.defId !== ENGINEER_ID || u.echo) continue;
    if (u.stillFor < LAY_STILL) continue;
    if ((next[u.uid] ?? 0) > s.time) continue;
    next[u.uid] = s.time + LAY_EVERY;
    layMine(s, u);
  }
  const mines = s.mgMines;
  if (!mines?.length) return;
  for (let i = 0; i < mines.length; i++) {
    const m = mines[i];
    if (m.at > s.time) continue;
    let trip = false;
    for (const e of s.units) {
      if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld || isAir(e)) continue;
      const r = MINE_TRIP + e.radius;
      if ((e.pos.x - m.x) ** 2 + (e.pos.y - m.y) ** 2 <= r * r) { trip = true; break; }
    }
    if (!trip) continue;
    mines.splice(i--, 1);
    const at = { x: m.x, y: m.y };
    damageArea(s, ctx, 'player', at, MINE_R, MINE_DMG, 1);
    for (const e of s.units) {
      if (e.side !== 'enemy' || e.hp <= 0 || isAir(e)) continue;
      if (dist2(e.pos, at) > (MINE_R + e.radius) ** 2) continue;
      if (!(s.time < e.slowUntil && e.slowFactor <= 1 - MINE_SLOW)) { e.slowFactor = 1 - MINE_SLOW; e.slowUntil = s.time + MINE_SLOW_SEC; }
    }
    explosionFx(s, at, MINE_R, '#ffb45a');
    sound(s, 'boomSmall', at);
    s.mgMineHits = (s.mgMineHits ?? 0) + 1;
  }
}

/* ── 야전 수리소 ── */
export const DEPOT_R = 220;
export const DEPOT_HEAL = 0.04;
/** 수리소 둘레 아군 공격 속도 + (재보급) */
export const DEPOT_HASTE = 0.15;
export const DEPOT_KEY = 'mgDepot';
const DEPOT_MODS = [{ stat: 'attackCooldown' as const, op: 'mul' as const, value: -DEPOT_HASTE }];

function updateDepots(s: BattleState, dt: number): void {
  const depots = s.units.filter((u) => u.defId === DEPOT_ID && u.hp > 0 && u.side === 'player');
  if (!depots.length) return;
  const r2 = DEPOT_R * DEPOT_R;
  const pulse = Math.floor(s.time / 1.5) !== Math.floor((s.time - dt) / 1.5);
  const restock = Math.floor(s.time * 4) !== Math.floor((s.time - dt) * 4);
  for (const u of s.units) {
    if (u.side !== 'player' || u.hp <= 0 || u.defId === DEPOT_ID) continue;
    const d = depots.find((p) => dist2(p.pos, u.pos) <= r2);
    if (!d) continue;
    if (restock) keyedBuff(s, u, DEPOT_KEY, 0.6, DEPOT_MODS);
    if (u.hp >= u.stats.maxHp) continue;
    u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * DEPOT_HEAL * dt);
    if (Math.floor(s.time / 0.5) !== Math.floor((s.time - dt) / 0.5)) emit(s, 'ember', u.pos, '#7dffb0', { count: 1, speed: 30, life: 0.6, size: 2 });
  }
  if (pulse) for (const d of depots) emit(s, 'ring', d.pos, MG_COLOR, { life: 1.1, size: DEPOT_R * 2 });
}

/** 매 틱 (mechanics 의 야전 축조 자리에서, 주력 모르간만) */
export function updateMorganDoc(s: BattleState, ctx: BattleCtx, dt: number): void {
  const d = mgDoctrine(s);
  if (d === 'mine') updateMines(s, ctx);
  else if (d === 'depot') updateDepots(s, dt);
}
