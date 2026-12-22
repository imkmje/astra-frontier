/**
 * 녹스 교리 (플레이어 주력만, AI 아군 녹스는 기본 패시브 「황혼의 막」).
 * 기본 패시브는 수정자(보호막 회복 +25%)뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 일식이 드리우는 방식을 바꾼다 (mechanics.updateEclipse).
 * - nox_docAmbush: 기나긴 밤 — 일식이 끝나지 않고 다음 일식을 드리울 때까지 그 자리에 남는다. 충전은 일식이 떠 있어도 찬다.
 *   대신 어둠의 반지름이 NIGHT_R 배로 좁다.
 * - nox_docUmbra: 새벽 섬광 — 일식이 DAWN_DUR 초로 짧고 충전이 DAWN_RECHARGE 배로 빠르다. 끝나는 순간 가둬 둔 햇빛이 터져
 *   원 안의 적에게 DAWN_DMG 피해(보스 절반)를 주고 DAWN_BLIND 초 동안 공격을 멈추게 한다.
 * - nox_docEclipse: 그늘 사냥 — 어둠이 땅이 아니라 적에게 드리운다. 놓은 곳 곁에서 가장 센 적(보스 > 중장갑 > 장갑 > 체력)을
 *   따라다니며, 안의 적은 사거리 감소에 더해 받는 피해 +HUNT_TAKEN. 반지름 HUNT_R 배. 대신 내 병력은 그 어둠에 숨지 못하고
 *   보호막 회복도 빨라지지 않는다 (궁극기 개기 일식은 그대로).
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { emit, sound } from './fx';
import { PERMANENT } from './mechanics';
import { refreshUnitStats } from './stats';
import type { BattleState, MechanicOwner, MechanicState, UnitState, Vec2 } from './types';

export const DOC_NIGHT = 'nox_docAmbush';
export const DOC_DAWN = 'nox_docUmbra';
export const DOC_HUNT = 'nox_docEclipse';
const COLOR = '#ffb04a';

export type NoxDoc = 'night' | 'dawn' | 'hunt';
const DOC_OF: Record<string, NoxDoc> = { 'nox_docAmbush': 'night', 'nox_docUmbra': 'dawn', 'nox_docEclipse': 'hunt' };
/** 지금 끼운 녹스 교리 (주력이 녹스가 아니거나 기본 패시브면 null) */
export function noxDoctrine(s: BattleState): NoxDoc | null {
  return s.loadout.mainCommanderId === 'nox' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const noxDocOf = (s: BattleState, who: MechanicOwner): NoxDoc | null => (who === 'player' ? noxDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* 수치 */
export const NIGHT_R = 0.85;
/** 기나긴 밤: 끝나지 않는 일식 (이만큼 뒤로 미뤄 둔다) */
export const NIGHT_LONG = 1e6;
export const DAWN_DUR = 7;
export const DAWN_RECHARGE = 0.76;
export const DAWN_DMG = 60;
export const DAWN_BLIND = 0.5;
export const HUNT_R = 0.8;
export const HUNT_TAKEN = 0.3;
/** 그늘 사냥: 놓은 곳에서 이만큼(반지름에 더해) 안의 적을 고른다 */
export const HUNT_PICK = 80;
const HUNT_KEY = 'noxHunt';

/** 이 교리에서 드리울 어둠의 반지름 */
export function noxRadius(s: BattleState, who: MechanicOwner, base: number): number {
  const d = noxDocOf(s, who);
  return d === 'night' ? base * NIGHT_R : d === 'hunt' ? base * HUNT_R : base;
}

/** 충전 시간 배율 */
export const noxRechargeMul = (s: BattleState, who: MechanicOwner): number => (noxDocOf(s, who) === 'dawn' ? DAWN_RECHARGE : 1);
/** 기나긴 밤: 일식이 떠 있어도 충전한다 */
export const noxAlwaysCharge = (s: BattleState, who: MechanicOwner): boolean => noxDocOf(s, who) === 'night';

/** 그늘 사냥이 따라갈 적: 놓은 곳 곁의 가장 센 적 */
export function huntPick(s: BattleState, pos: Vec2, radius: number): UnitState | undefined {
  const r2 = radius * radius;
  let best: UnitState | undefined, bs = -1;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || dist2(e.pos, pos) > r2) continue;
    const def = unitById.get(e.defId);
    if (!def || def.tags.includes('structure') || (def.stats.moveSpeed <= 0 && !def.tags.includes('boss'))) continue;
    const tier = def.tags.includes('boss') ? 3 : def.tags.includes('heavy') ? 2 : def.tags.includes('armored') ? 1 : 0;
    const score = tier * 1e6 + e.stats.maxHp;
    if (score > bs) { bs = score; best = e; }
  }
  return best;
}

/** 일식을 드리울 때 (mechanics.useMechanicAt): 교리에 맞춘 일식 상태 */
export function castEclipse(s: BattleState, who: MechanicOwner, pos: Vec2, baseR: number, duration: number): NonNullable<MechanicState['eclipse']> {
  const d = noxDocOf(s, who);
  const r = noxRadius(s, who, baseR);
  if (d === 'night') { tally(s, 'night'); return { x: pos.x, y: pos.y, until: s.time + NIGHT_LONG, from: s.time, r }; }
  if (d === 'dawn') { tally(s, 'dawn'); return { x: pos.x, y: pos.y, until: s.time + DAWN_DUR * (duration / 14), from: s.time, r }; }
  if (d === 'hunt') {
    const foe = huntPick(s, pos, r + HUNT_PICK);
    if (foe) {
      tally(s, 'hunt');
      emit(s, 'ring', foe.pos, COLOR, { life: 0.6, size: foe.radius * 5 });
      return { x: foe.pos.x, y: foe.pos.y, until: s.time + duration, from: s.time, r, follow: foe.uid };
    }
    return { x: pos.x, y: pos.y, until: s.time + duration, from: s.time, r };
  }
  return { x: pos.x, y: pos.y, until: s.time + duration };
}

/** 그늘 사냥: 매 틱 어둠이 따라가는 적에게 붙는다 (그 적이 쓰러지면 곁의 다음 적에게 옮겨 붙는다) */
export function followEclipse(s: BattleState, e: NonNullable<MechanicState['eclipse']>): void {
  if (e.follow === undefined) return;
  let foe = s.units.find((u) => u.uid === e.follow && u.hp > 0);
  if (!foe) {
    // 따라가던 적이 쓰러졌다: 곁의 가장 센 적에게 옮겨 붙는다. 없으면 그 자리에 남아 다음 적을 기다린다
    foe = huntPick(s, e, (e.r ?? 0) + HUNT_PICK);
    if (!foe) return;
    e.follow = foe.uid;
    emit(s, 'ring', foe.pos, COLOR, { life: 0.6, size: foe.radius * 5 });
  }
  e.x = foe.pos.x; e.y = foe.pos.y;
}

/** 그늘 사냥: 어둠(사냥 원) 안의 적은 받는 피해 + (0.25초마다) */
export function huntMark(s: BattleState, e: { x: number; y: number; r?: number } | null, R: number): void {
  const r2 = R * R;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0) continue;
    const inside = !!e && dist2(u.pos, e) <= r2;
    const has = u.buffs.some((b) => b.key === HUNT_KEY);
    if (inside === has) continue;
    if (inside) u.buffs.push({ key: HUNT_KEY, until: PERMANENT, modifiers: [{ stat: 'damageTaken', op: 'mul', value: HUNT_TAKEN }] });
    else u.buffs = u.buffs.filter((b) => b.key !== HUNT_KEY);
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
}

/** 새벽 섬광: 일식이 끝나는 순간 원 안의 적에게 피해와 눈멂 */
export function dawnBurst(s: BattleState, ctx: BattleCtx, e: { x: number; y: number }, R: number): number {
  let n = 0;
  for (const u of [...s.units]) {
    if (u.side !== 'enemy' || u.hp <= 0 || dist2(u.pos, e) > (R + u.radius) ** 2) continue;
    const boss = unitById.get(u.defId)?.tags.includes('boss');
    damageUnit(s, ctx, u, DAWN_DMG * (boss ? 0.5 : 1), null, 3);
    if (u.hp > 0 && !boss) u.cooldown = Math.max(u.cooldown, DAWN_BLIND);
    n++;
  }
  emit(s, 'flash', e, '#fff4d6', { life: 0.35, size: R * 1.2 });
  emit(s, 'ring', e, COLOR, { life: 0.7, size: R * 2 });
  emit(s, 'spark', e, '#ffe2a0', { count: 30, speed: 260, life: 0.7, size: 3, drag: 1.5 });
  s.shake = Math.min(1, s.shake + 0.2);
  sound(s, 'boomSmall', e);
  tally(s, 'dawnHit', n);
  return n;
}
