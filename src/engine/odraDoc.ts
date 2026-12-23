/**
 * 오드라 교리 (플레이어 주력만, AI 아군 오드라는 기본 패시브 「굴의 품」).
 * 셋 다 굴의 품(체력 +12%·입구 곁 아묾 1%)을 내려놓고 굴 입구가 하는 일이 바뀐다.
 * - 굴 둥지 (odr_docTunnel): 내 굴 입구마다 HATCH_SEC 초에 한 번 굴벌레 1마리가 깨어 나온다 (깬 굴벌레는 모두 합쳐 HATCH_MAX 까지).
 * - 굴 기습 (odr_docShell): 땅속을 지나 나온 병력은 SURPRISE_SEC 초 안의 첫 공격이 매복 일격(+SURPRISE_BONUS, 기절 SURPRISE_STUN).
 *   굴을 건너는 시간이 TRAVEL_MUL 배. 체력 보너스는 일부(+9%, 수정자)만 남는다.
 * - 굴 요새 (odr_docBrood): 입구 곁 병력은 받는 피해 -FORT_GUARD, 초당 FORT_REGEN 아묾. 입구 체력 FORT_HP 배.
 *   입구가 적에게 부서지면 둘레(FALL_R) 땅이 꺼져 적에게 피해 FALL_DMG·기절 FALL_STUN.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageArea, dist2 } from './combat';
import { keyedBuff } from './fear';
import { emit, sound } from './fx';
import { mstate } from './mechanics';
import { randRange } from './rng';
import { spawnUnit } from './spawn';
import type { AuraDef, BattleState, MechanicOwner, UnitState } from './types';

export type OdrDoc = 'nest' | 'surprise' | 'fort';
const DOC_OF: Record<string, OdrDoc> = { odr_docTunnel: 'nest', odr_docShell: 'surprise', odr_docBrood: 'fort' };
export function odrDoctrine(s: BattleState): OdrDoc | null {
  if (s.loadout.mainCommanderId !== 'odra') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
export const odrDocOf = (s: BattleState, who: MechanicOwner): OdrDoc | null => (who === 'player' ? odrDoctrine(s) : null);

const ACID = '#d8c25a';
const ODR_IDS = ['odr_worm', 'odr_spitter', 'odr_digger', 'odr_eggsac'];
/** 플레이어가 판 입구인가 (AI 아군 오드라의 입구는 기본 그대로) */
const playerMouth = (s: BattleState, u: UnitState) => mstate(s, 'player').mouths?.includes(u.uid) ?? false;

/* ── 입구 곁 오라: 교리마다 다르다 ── */
export const FORT_GUARD = 0.25;
export const FORT_REGEN = 0.02;
const FORT_AURA: AuraDef = { id: 'odr_mouthAura', radius: 160, modifiers: [
  { stat: 'regen', op: 'add', value: FORT_REGEN, filter: { unitIds: ODR_IDS } },
  { stat: 'damageTaken', op: 'mul', value: -FORT_GUARD, filter: { unitIds: ODR_IDS } },
] };
/** auras.updateFormation: 굴 입구 오라 (굴 둥지·굴 기습은 아묾 없음, 굴 요새는 더 센 오라) */
export function mouthAura(s: BattleState, src: UnitState, a: AuraDef): AuraDef | null {
  if (a.id !== 'odr_mouthAura') return a;
  const d = odrDoctrine(s);
  if (!d || !playerMouth(s, src)) return a;
  return d === 'fort' ? FORT_AURA : null;
}

/* ── 굴 요새: 입구 체력 · 무너지는 땅 ── */
export const FORT_HP = 2;
export const FALL_R = 180;
export const FALL_DMG = 120;
export const FALL_STUN = 1;
/** deep.digMouth: 새 입구 */
export function onMouthDug(s: BattleState, mouth: UnitState, who: MechanicOwner): void {
  const d = odrDocOf(s, who);
  if (d === 'fort') {
    keyedBuff(s, mouth, 'odrFort', 1e6, [{ stat: 'maxHp', op: 'mul', value: FORT_HP - 1 }]);
    mouth.hp = mouth.stats.maxHp;
  }
  if (d === 'nest') mouth.odrHatchAt = s.time + HATCH_SEC;
}
/** combat.onUnitKilled: 굴 요새의 입구가 적에게 부서지면 둘레 땅이 꺼진다 (수명이 다해 무너진 것은 아니다) */
export function mouthFall(s: BattleState, ctx: BattleCtx, u: UnitState): void {
  if (u.defId !== 'odr_mouth' || odrDoctrine(s) !== 'fort' || !playerMouth(s, u)) return;
  if (u.expireAt !== undefined && s.time >= u.expireAt) return;
  damageArea(s, ctx, 'player', u.pos, FALL_R, FALL_DMG, 1);
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || dist2(e.pos, u.pos) > (FALL_R + e.radius) ** 2) continue;
    const boss = unitById.get(e.defId)?.tags.includes('boss');
    const t = FALL_STUN * (boss ? 0.4 : 1);
    e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + t);
    e.cooldown = Math.max(e.cooldown, t);
  }
  emit(s, 'ring', u.pos, ACID, { life: 0.7, size: FALL_R * 2 });
  emit(s, 'debris', u.pos, '#b89a64', { count: 22, speed: 200, life: 0.9, size: 3.6 });
  emit(s, 'smoke', u.pos, '#3a2e22', { count: 8, speed: 70, life: 1.4, size: 22, drag: 1 });
  s.shake = Math.min(1, s.shake + 0.3);
  sound(s, 'boomSmall', u.pos);
}

/* ── 굴 기습 ── */
export const SURPRISE_SEC = 5;
export const SURPRISE_BONUS = 0.4;
export const SURPRISE_STUN = 0.6;
export const TRAVEL_MUL = 0.5;
/** deep: 굴 건너는 시간 배율 */
export const travelMul = (s: BattleState, who: MechanicOwner): number => (odrDocOf(s, who) === 'surprise' ? TRAVEL_MUL : 1);
/** deep: 땅속에서 나온 병력 (굴 건너기·대이동·지반 붕락·입구에서 새로 나옴) */
export function onEmerge(s: BattleState, u: UnitState): void {
  if (u.controller !== 'player' || odrDoctrine(s) !== 'surprise') return;
  u.odrSurprise = s.time + SURPRISE_SEC;
}
/** deep.ambushStrike: 숨어 있지 않았어도 땅속에서 막 나왔으면 매복 일격 */
export function surpriseStrike(s: BattleState, u: UnitState): { mul: number; stun: number } | null {
  if (u.odrSurprise === undefined) return null;
  const ok = s.time <= u.odrSurprise;
  u.odrSurprise = undefined;
  if (!ok) return null;
  emit(s, 'ring', u.pos, ACID, { life: 0.35, size: u.radius * 3 });
  emit(s, 'debris', u.pos, '#b89a64', { count: 6, speed: 120, life: 0.45, size: 2.6 });
  return { mul: 1 + (u.stats.burrow ?? 0) + SURPRISE_BONUS, stun: SURPRISE_STUN };
}

/* ── 굴 둥지 ── */
export const HATCH_SEC = 8;
export const HATCH_MAX = 16;
/** 매 틱: 입구마다 굴벌레가 깬다 */
export function updateOdraDoc(s: BattleState): void {
  if (odrDoctrine(s) !== 'nest') return;
  const ids = mstate(s, 'player').mouths;
  if (!ids?.length) return;
  let alive = -1;
  for (const id of ids) {
    const m = s.units.find((u) => u.uid === id && u.hp > 0);
    if (!m) continue;
    if (m.odrHatchAt === undefined) { m.odrHatchAt = s.time + HATCH_SEC; continue; }
    if (s.time < m.odrHatchAt) continue;
    m.odrHatchAt = s.time + HATCH_SEC;
    if (alive < 0) alive = s.units.filter((u) => u.odrHatched && u.hp > 0 && u.controller === 'player').length;
    if (alive >= HATCH_MAX) continue;
    const a = randRange(s, 0, Math.PI * 2);
    const w = spawnUnit(s, 'odr_worm', 'player', 'player', { x: m.pos.x + Math.cos(a) * (m.radius + 14), y: m.pos.y + Math.sin(a) * (m.radius + 14) });
    if (!w) continue;
    alive++;
    w.odrHatched = true;
    w.gateAt = s.time; w.emergedAt = s.time;
    const goal = s.rally;
    if (goal) w.order = { type: 'attackMove', pos: { x: goal.x + randRange(s, -30, 30), y: goal.y + randRange(s, -30, 30) } };
    emit(s, 'ring', m.pos, ACID, { life: 0.6, size: m.radius * 3 });
    emit(s, 'spark', m.pos, '#f2e6a0', { count: 6, speed: 60, life: 0.5, size: 2.2 });
  }
}

/* ── 화면 (renderer.renderScreenOverlay): 굴 요새는 입구 곁 테두리, 굴 둥지는 다음 굴벌레까지 차오르는 고리 ── */
type Project = (x: number, y: number, h: number) => { x: number; y: number } | null;
export function drawOdraDoc(ctx: CanvasRenderingContext2D, s: BattleState, vw: number, vh: number, project: Project): void {
  const d = odrDoctrine(s);
  if (d !== 'fort' && d !== 'nest') return;
  const ids = mstate(s, 'player').mouths;
  if (!ids?.length) return;
  ctx.save();
  for (const id of ids) {
    const m = s.units.find((u) => u.uid === id && u.hp > 0);
    if (!m) continue;
    const c = project(m.pos.x, m.pos.y, 0.2);
    if (!c || c.x < -200 || c.y < -200 || c.x > vw + 200 || c.y > vh + 200) continue;
    const r = d === 'fort' ? 160 : m.radius + 12;
    const ex = project(m.pos.x + r, m.pos.y, 0.2), ey = project(m.pos.x, m.pos.y + r, 0.2);
    if (!ex || !ey) continue;
    const rx = Math.max(4, Math.hypot(ex.x - c.x, ex.y - c.y)), ry = Math.max(3, Math.hypot(ey.x - c.x, ey.y - c.y));
    if (d === 'fort') {
      // 입구 곁: 옅은 금빛 테두리가 천천히 돈다
      ctx.globalAlpha = 0.32; ctx.strokeStyle = ACID; ctx.lineWidth = 1.6;
      ctx.setLineDash([10, 8]); ctx.lineDashOffset = -s.time * 12;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    } else {
      // 다음 굴벌레까지: 입구 둘레의 고리가 차오른다
      const left = Math.max(0, (m.odrHatchAt ?? s.time) - s.time);
      const f = 1 - Math.min(1, left / HATCH_SEC);
      ctx.globalAlpha = 0.18; ctx.strokeStyle = ACID; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.7; ctx.strokeStyle = '#f2e6a0';
      ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();
}
