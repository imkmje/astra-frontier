/**
 * 마렌 교리 (플레이어 주력만). 기본 패시브 「물장구 박자」는 수정자뿐이라 교리를 끼우면 저절로 꺼진다.
 * - 맑은 샘 (mar_docCurrent): 물보라 샘의 물보라가 적을 치고 밀어내는 대신 안의 내 병력을 고친다(최대 체력의 CLEAR_HEAL).
 *   느려짐·빨라짐은 그대로. 그 대신 물보라 피해·밀어내기가 없다.
 * - 소용돌이 (mar_docTide): 물보라가 적을 가운데로 끌어당기고(WHIRL_PULL) 피해 × WHIRL_DMG. 그 대신 샘 안의 내 병력이 빨라지지 않는다.
 * - 물길 (mar_docDeep): 마렌의 병력이 달려간 자리(WET_CELL 칸)에 물길이 WET_LIFE 초 남는다. 물길 위의 마렌 병력은 빨라지고,
 *   물길에 들어선 적은 느려진다. 그 대신 물보라 샘 충전이 느리다(수정자 mechCharge).
 */
import { unitById } from '../data/registry';
import { emit } from './fx';
import { keyedBuff } from './fear';
import type { BattleState, MechanicOwner, UnitState } from './types';

export type MarDoc = 'clear' | 'whirl' | 'stream';
const DOC_OF: Record<string, MarDoc> = { mar_docCurrent: 'clear', mar_docTide: 'whirl', mar_docDeep: 'stream' };
/** 지금 끼운 마렌 교리 (주력이 마렌이 아니거나 기본 패시브면 null) */
export function marDoctrine(s: BattleState): MarDoc | null {
  if (s.loadout.mainCommanderId !== 'maren') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
const docOf = (s: BattleState, who: MechanicOwner): MarDoc | null => (who === 'player' ? marDoctrine(s) : null);
const MAR_IDS = new Set(['mar_diver', 'mar_skiff', 'mar_spout', 'mar_serpent']);
const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];

/* ── 맑은 샘 ── */
export const CLEAR_HEAL = 0.06;
/* ── 소용돌이 ── */
export const WHIRL_PULL = 45;
export const WHIRL_DMG = 1.4;
/* ── 물길 ── */
export const WET_CELL = 50;
export const WET_LIFE = 4;
export const WET_SPEED = 0.2;
export const WET_ATK = 0.12;
export const WET_SLOW = 0.25;
export const WET_KEY = 'marWet';
/** 0.25초 사이에 이만큼 넘게 움직이면 물길을 남긴다 */
const WET_MOVE = 4;
const cellKey = (x: number, y: number): number => Math.floor(x / WET_CELL) + Math.floor(y / WET_CELL) * 4096;

/** 물보라가 적에게 하는 일: 밀어내기(기본) · 끌어당기기(소용돌이) · 없음(맑은 샘) */
export function marPulseMode(s: BattleState, who: MechanicOwner): 'push' | 'pull' | 'none' {
  const d = docOf(s, who);
  return d === 'clear' ? 'none' : d === 'whirl' ? 'pull' : 'push';
}
/** 물보라 피해 배율 */
export const marPulseMul = (s: BattleState, who: MechanicOwner): number => (docOf(s, who) === 'whirl' ? WHIRL_DMG : 1);
/** 샘 안의 내 병력이 빨라지는가 (소용돌이: 아니다) */
export const marAllyBuff = (s: BattleState, who: MechanicOwner): boolean => docOf(s, who) !== 'whirl';

/** 맑은 샘: 물보라가 터질 때 안의 내 병력 하나를 고친다 (mechanics.updateSpring). power = 숙련 「센 물살」로 세진 배율 */
export function marPulseAlly(s: BattleState, who: MechanicOwner, u: UnitState, power = 1): void {
  if (docOf(s, who) !== 'clear' || u.hp <= 0 || u.hp >= u.stats.maxHp || tagsOf(u).includes('structure')) return;
  u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * CLEAR_HEAL * power);
  emit(s, 'spark', u.pos, '#c8fff0', { count: 3, speed: 40, life: 0.6, size: 2.4, dir: -Math.PI / 2, spread: 0.8 });
}

/** 물보라가 터질 때 (그림): 소용돌이는 가장자리에서 가운데로 감겨 드는 물방울, 맑은 샘은 맑은 물빛 고리 */
export function marPulseFx(s: BattleState, who: MechanicOwner, e: { x: number; y: number }, R: number): void {
  const d = docOf(s, who);
  if (d === 'whirl') {
    for (let i = 0; i < 10; i++) {
      const a = i * 0.628 + s.time * 2;
      emit(s, 'spark', { x: e.x + Math.cos(a) * R * 0.85, y: e.y + Math.sin(a) * R * 0.85 }, i % 2 ? '#38c8ff' : '#e6fbff', { count: 1, speed: 160, life: 0.55, size: 2.8, dir: a + Math.PI + 0.5, spread: 0.1 });
    }
  } else if (d === 'clear') {
    emit(s, 'ring', e, '#c8fff0', { life: 0.9, size: R * 1.6 });
  }
}

/** 물길: 0.25초마다 (mechanics, 물보라 샘 틱 곁에서) */
export function marTick(s: BattleState, dt: number): void {
  if (marDoctrine(s) !== 'stream') return;
  if (Math.floor(s.time * 4) === Math.floor((s.time - dt) * 4)) return;
  const wet = (s.marWet ??= {});
  // 1) 달려간 자리에 물길
  for (const u of s.units) {
    if (u.hp <= 0 || u.controller !== 'player' || !MAR_IDS.has(u.defId) || u.riftHeld) continue;
    const moved = u.marLX === undefined ? 0 : Math.hypot(u.pos.x - u.marLX, u.pos.y - (u.marLY ?? u.pos.y));
    u.marLX = u.pos.x; u.marLY = u.pos.y;
    if (moved > WET_MOVE) {
      const k = cellKey(u.pos.x, u.pos.y);
      if (!(k in wet)) emit(s, 'spark', u.pos, '#bfeeff', { count: 2, speed: 30, life: 0.4, size: 2 });
      wet[k] = s.time + WET_LIFE;
    }
  }
  // 2) 마른 칸은 지운다
  let any = false;
  for (const k in wet) { if (wet[k] <= s.time) delete wet[k]; else any = true; }
  if (!any) return;
  // 3) 물길 위: 마렌 병력은 빨라지고, 적은 느려진다
  for (const u of s.units) {
    if (u.hp <= 0 || u.riftHeld) continue;
    const until = wet[cellKey(u.pos.x, u.pos.y)];
    if (until === undefined) continue;
    if (u.controller === 'player') {
      if (MAR_IDS.has(u.defId)) keyedBuff(s, u, WET_KEY, 0.35, [{ stat: 'moveSpeed', op: 'mul', value: WET_SPEED }, { stat: 'attackCooldown', op: 'mul', value: -WET_ATK }]);
      continue;
    }
    if (u.side !== 'enemy' || u.stats.moveSpeed <= 0 || tagsOf(u).includes('air')) continue;
    const cur = s.time < u.slowUntil ? u.slowFactor : 1;
    if (cur <= 1 - WET_SLOW) continue;
    u.slowFactor = 1 - WET_SLOW; u.slowUntil = s.time + 0.35;
  }
}

/** 그림 (renderer 의 바닥 층, 월드 좌표): 물길 = 칸마다 옅은 물빛 웅덩이 (마르기 직전 옅어진다) */
export function drawMarenDoc(ctx: CanvasRenderingContext2D, s: BattleState, px: (n: number) => number, t: number): void {
  const wet = s.marWet;
  if (!wet || marDoctrine(s) !== 'stream') return;
  ctx.save();
  ctx.fillStyle = '#38c8ff';
  ctx.strokeStyle = '#d8f6ff'; ctx.lineWidth = px(1.2);
  let n = 0;
  for (const key in wet) {
    if (n++ > 260) break;
    const left = wet[key] - s.time;
    if (left <= 0) continue;
    const k = Number(key);
    const cx = ((k % 4096) + 0.5) * WET_CELL, cy = (Math.floor(k / 4096) + 0.5) * WET_CELL;
    const f = Math.min(1, left / 1.2);
    ctx.globalAlpha = 0.2 * f;
    ctx.beginPath(); ctx.arc(cx, cy, WET_CELL * 0.72, 0, Math.PI * 2); ctx.fill();
    // 잔물결 한 겹
    const p = (t * 0.7 + (k % 7) / 7) % 1;
    ctx.globalAlpha = 0.35 * f * (1 - p);
    ctx.beginPath(); ctx.arc(cx, cy, WET_CELL * (0.15 + 0.5 * p), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}
