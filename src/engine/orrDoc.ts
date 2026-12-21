/**
 * 오르 교리 (플레이어 주력만, AI 아군 오르는 기본 패시브 「어긋난 시간」).
 * 기본 패시브는 수정자(공격 속도 +8%)뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 되감기 지대(mechanics.useMechanicAt 'rewind')가 하는 일을 바꾼다.
 * - 시간 고리 (orr_docStill): 지대를 펴면 바로 되감지 않고 그 자리에 LOOP_LIFE 초 동안 시간 고리를 남긴다.
 *   고리 안에서 쓰러질 내 병력(소환물·시설 제외)은 쓰러지지 않고 LOOP_BACK 초 전 체력(최소 LOOP_MIN)으로 되돌아간다.
 *   병력마다 고리 하나에 한 번, 고리마다 LOOP_MAX 기까지. 충전 LOOP_RECHARGE 배.
 * - 앞당긴 시간 (orr_docLattice): 지대 안 내 병력의 시간을 앞당긴다. 공격 대기가 곧바로 풀리고 HASTE_LIFE 초 동안 공격 속도·이동 속도가 빨라진다.
 *   끝나면 빌린 시간을 갚느라 DEBT_LIFE 초 동안 공격이 느려진다. 되감기·되살리기는 없다. 충전 HASTE_RECHARGE 배.
 * - 깨진 시간 (orr_docRewind): 쓰러진 오르 병력이 시간 파편으로 갈라진다(SHATTER). 분열체는 하나 더.
 *   대신 되감기 지대가 쓰러진 병력을 되살리지 못한다(살아 있는 병력만 되감는다).
 */
import { unitById } from '../data/registry';
import { keyedBuff } from './fear';
import { emit } from './fx';
import { spawnUnit } from './spawn';
import type { BattleState, Id, MechanicOwner, UnitState, Vec2 } from './types';

export const DOC_LOOP = 'orr_docStill';
export const DOC_HASTE = 'orr_docLattice';
export const DOC_SHATTER = 'orr_docRewind';
const COLOR = '#9ff6ff';
const GOLD = '#ffe9a8';

export type OrrDoc = 'loop' | 'haste' | 'shatter';
const DOC_OF: Record<string, OrrDoc> = { [DOC_LOOP]: 'loop', [DOC_HASTE]: 'haste', [DOC_SHATTER]: 'shatter' };
/** 지금 끼운 오르 교리 (주력이 오르가 아니거나 기본 패시브면 null) */
export function orrDoctrine(s: BattleState): OrrDoc | null {
  return s.loadout.mainCommanderId === 'orr' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const orrDocOf = (s: BattleState, who: MechanicOwner): OrrDoc | null => (who === 'player' ? orrDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

const plain = (u: UnitState): boolean => {
  const def = unitById.get(u.defId);
  return !!def && !u.echo && def.lifetime === undefined && u.parentUid === undefined && !def.tags.includes('structure') && def.stats.moveSpeed > 0;
};

/* ── 시간 고리 ── */
export const LOOP_LIFE = 10;
export const LOOP_BACK = 5;
export const LOOP_MIN = 0.3;
export const LOOP_MAX = 6;
export const LOOP_RECHARGE = 55 / 45;

/** 고리를 편다 */
export function openLoop(s: BattleState, pos: Vec2, radius: number): void {
  (s.orrLoops ??= []).push({ x: pos.x, y: pos.y, r: radius, until: s.time + LOOP_LIFE, left: LOOP_MAX, used: [] });
  emit(s, 'ring', pos, COLOR, { life: 1.0, size: radius * 2 });
  emit(s, 'flash', pos, COLOR, { life: 0.25, size: radius * 1.2 });
  tally(s, 'loop');
}

/** combat.damageUnit (쓰러짐 판정 전): 고리 안에서 쓰러질 병력을 LOOP_BACK 초 전 체력으로 되돌린다. 되돌렸으면 true */
export function loopCatch(s: BattleState, u: UnitState, dmg: number): boolean {
  if (u.hp - dmg > 0 || u.controller !== 'player' || !plain(u)) return false;
  const loop = s.orrLoops!.find((l) => l.until > s.time && l.left > 0 && !l.used.includes(u.uid) && (u.pos.x - l.x) ** 2 + (u.pos.y - l.y) ** 2 <= l.r * l.r);
  if (!loop) return false;
  // 그때 체력: 되감기 기록(0.5초마다)에서 LOOP_BACK 초 전 것
  const h = s.mechanic.hist ?? [];
  const want = s.time - LOOP_BACK;
  let snap = h[0];
  for (const e of h) if (e.t <= want + 0.01) snap = e;
  const was = snap?.u.find((x) => x[0] === u.uid)?.[4] ?? 0;
  loop.left--; loop.used.push(u.uid);
  u.hp = Math.min(u.stats.maxHp, Math.max(u.stats.maxHp * LOOP_MIN, was));
  u.invulnUntil = Math.max(u.invulnUntil ?? 0, s.time + 0.3);
  u.hitFlash = 0.12;
  emit(s, 'ring', u.pos, COLOR, { life: 0.5, size: u.radius * 4 });
  emit(s, 'spark', u.pos, COLOR, { count: 8, speed: 90, life: 0.45, size: 2.6, drag: 2 });
  tally(s, 'looped');
  return true;
}

/* ── 앞당긴 시간 ── */
export const HASTE_LIFE = 6;
export const HASTE_SPEED = 0.5;
export const HASTE_MOVE = 0.25;
export const DEBT_LIFE = 4;
export const DEBT_SLOW = 0.25;
export const HASTE_RECHARGE = 30 / 45;

/** 지대 안 내 병력 (앞당길 수 있는) */
export function hasteTargets(s: BattleState, pos: Vec2, radius: number, who: MechanicOwner): UnitState[] {
  return s.units.filter((u) => u.controller === who && u.hp > 0 && !u.echo && (u.pos.x - pos.x) ** 2 + (u.pos.y - pos.y) ** 2 <= (radius + u.radius) ** 2
    && !unitById.get(u.defId)?.tags.includes('structure'));
}

/** 앞당긴다: 공격 대기를 풀고 빨라지게. 앞당긴 수 */
export function hasteZone(s: BattleState, pos: Vec2, radius: number, who: MechanicOwner): number {
  const list = hasteTargets(s, pos, radius, who);
  for (const u of list) {
    u.cooldown = 0;
    keyedBuff(s, u, 'orrHaste', HASTE_LIFE, [{ stat: 'attackCooldown', op: 'mul', value: -HASTE_SPEED / (1 + HASTE_SPEED) }, { stat: 'moveSpeed', op: 'mul', value: HASTE_MOVE }]);
    u.orrDebtAt = s.time + HASTE_LIFE;
    emit(s, 'ember', u.pos, GOLD, { count: 3, speed: 60, life: 0.5, size: 2.4 });
  }
  emit(s, 'ring', pos, GOLD, { life: 0.8, size: radius * 2 });
  emit(s, 'flash', pos, GOLD, { life: 0.2, size: radius });
  tally(s, 'haste', list.length);
  return list.length;
}

/* ── 깨진 시간 ── */
/** 쓰러지면 더 갈라져 나오는 시간 파편 수 (분열체는 원래 2 에 더해) */
export const SHATTER: Record<Id, number> = { orr_shard: 1, orr_snare: 1, orr_anchor: 2, orr_colossus: 4 };
export const SHARDLING = 'orr_shardling';

/** combat.onUnitKilled: 쓰러진 오르 병력이 시간 파편으로 갈라진다 */
export function orrShatter(s: BattleState, u: UnitState, who: 'player' | 'allyAI'): void {
  if (who !== 'player' || orrDoctrine(s) !== 'shatter' || u.parentUid !== undefined) return;
  const n = SHATTER[u.defId] ?? 0;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.6;
    const c = spawnUnit(s, SHARDLING, u.side, who, { x: u.pos.x + Math.cos(a) * (u.radius + 10), y: u.pos.y + Math.sin(a) * (u.radius + 10) });
    if (c) c.parentUid = u.uid;
  }
  if (n) {
    emit(s, 'spark', u.pos, COLOR, { count: 6 + n * 2, speed: 140, life: 0.5, size: 2.6, drag: 2 });
    tally(s, 'shards', n);
  }
}

/* ── 공통 ── */

/** 매 틱 (mechanics.updateMechanicsTick 'rewind'): 고리 그림 · 빚 갚기 */
export function orrDocTick(s: BattleState, dt: number): void {
  if (s.orrLoops?.length) {
    s.orrLoops = s.orrLoops.filter((l) => l.until > s.time);
    if (Math.floor(s.time * 2) !== Math.floor((s.time - dt) * 2)) {
      for (const l of s.orrLoops) {
        emit(s, 'ring', { x: l.x, y: l.y }, COLOR, { life: 0.6, size: l.r * 2 });
        emit(s, 'ring', { x: l.x, y: l.y }, COLOR, { life: 0.6, size: l.r * 0.6 });
      }
    }
  }
  if (orrDoctrine(s) !== 'haste') return;
  for (const u of s.units) {
    if (u.orrDebtAt === undefined || u.orrDebtAt > s.time) continue;
    u.orrDebtAt = undefined;
    if (u.hp <= 0) continue;
    keyedBuff(s, u, 'orrDebt', DEBT_LIFE, [{ stat: 'attackCooldown', op: 'mul', value: DEBT_SLOW }]);
    emit(s, 'smoke', u.pos, '#6a7a99', { count: 2, speed: 20, life: 0.8, size: u.radius, drag: 1 });
  }
}

/** 되감기 충전 시간 배율 */
export function orrRechargeMul(s: BattleState, who: MechanicOwner): number {
  const d = orrDocOf(s, who);
  return d === 'loop' ? LOOP_RECHARGE : d === 'haste' ? HASTE_RECHARGE : 1;
}
