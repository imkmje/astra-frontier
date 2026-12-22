/**
 * 크쉬르 교리 (플레이어 주력만, AI 아군 크쉬르는 기본 패시브 「덮침」).
 * 셋 다 덮침(잠복 첫 공격 +30% 더, 모두 +60%)을 내려놓아 잠복 첫 공격은 기원 특성만큼(+30%). 숨는 방식이 바뀐다.
 * - 숨 고르기 (ksh_docRush): 크쉬르 병력이 REST_AFTER 초만 가만히 있어도 숨고(기본 2초), 숨어 있는 동안 초당 최대 체력의 REST_REGEN 씩 아문다.
 * - 연이은 사냥 (ksh_docHunger): 크쉬르 병력이 적을 쓰러뜨리면 그 자리에서 곧바로 다시 땅속에 숨어 다음 공격도 매복 일격이 된다.
 * - 사냥터 (ksh_docDeep): 매복 표식 자리가 GROUND_SEC 초 동안 사냥터(반지름 GROUND_R)로 남는다.
 *   사냥터 안의 크쉬르 병력은 GROUND_AFTER 초만 멈춰도 숨고, 공격한 뒤에도 곧 다시 숨는다.
 */
import { burrowUnit, BURROW_AFTER, AMBUSH_COLOR } from './deep';
import { emit } from './fx';
import type { BattleState, MechanicOwner, UnitState, Vec2 } from './types';

export type KshDoc = 'rest' | 'chain' | 'ground';
const DOC_OF: Record<string, KshDoc> = { ksh_docRush: 'rest', ksh_docHunger: 'chain', ksh_docDeep: 'ground' };
export function kshDoctrine(s: BattleState): KshDoc | null {
  if (s.loadout.mainCommanderId !== 'kshir') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
const isKsh = (u: UnitState | undefined) => !!u && u.controller === 'player' && u.defId.startsWith('ksh_');

/* ── 숨 고르기 ── */
export const REST_AFTER = 1;
export const REST_REGEN = 0.03;

/* ── 사냥터 ── */
export const GROUND_SEC = 20;
export const GROUND_R = 230;
export const GROUND_AFTER = 0.6;
const inGround = (s: BattleState, p: Vec2) => !!s.kshGrounds?.some((g) => g.until > s.time && (p.x - g.x) ** 2 + (p.y - g.y) ** 2 <= g.r * g.r);
/** deep.markAmbush: 매복 표식 자리가 사냥터로 남는다 */
export function onMark(s: BattleState, pos: Vec2, who: MechanicOwner): void {
  if (who !== 'player' || kshDoctrine(s) !== 'ground') return;
  const g = (s.kshGrounds ??= []).filter((x) => x.until > s.time);
  g.push({ x: pos.x, y: pos.y, r: GROUND_R, until: s.time + GROUND_SEC });
  s.kshGrounds = g;
}

// deep.ts 와 서로 불러오므로 BURROW_AFTER 는 함수 안에서만 읽는다
let PLAIN: { still: number; fire: number } | null = null;
const REST = { still: REST_AFTER, fire: REST_AFTER };
/** 사냥터: 쏜 뒤 기다리지 않는다 (매복 일격 뒤 드러나 있는 1.2초만) */
const GROUND = { still: GROUND_AFTER, fire: 0 };
/** deep.updateBurrow: 숨기까지 멈춰 있어야 하는 시간(still)과 쏜 뒤 기다리는 시간(fire) */
export function burrowAfter(s: BattleState, u: UnitState): { still: number; fire: number } {
  PLAIN ??= { still: BURROW_AFTER, fire: BURROW_AFTER };
  if (u.controller !== 'player' || !isKsh(u)) return PLAIN;
  const d = kshDoctrine(s);
  if (d === 'rest') return REST;
  if (d === 'ground' && inGround(s, u.pos)) return GROUND;
  return PLAIN;
}

/* ── 연이은 사냥 ── */
/** 쓰러뜨린 뒤 이 초 안의 다음 공격은 (움직여 드러났어도) 매복 일격 */
export const POUNCE_SEC = 6;
/** deep.ambushStrike: 드러난 채 치는 공격이 아직 덮침인가 (한 번 쓰고 지운다) */
export function pounceStrike(s: BattleState, u: UnitState): { mul: number; stun: number } | null {
  if (u.kshPounce === undefined) return null;
  const ok = s.time <= u.kshPounce;
  u.kshPounce = undefined;
  if (!ok) return null;
  emit(s, 'debris', u.pos, AMBUSH_COLOR, { count: 6, speed: 120, life: 0.45, size: 2.6 });
  emit(s, 'ring', u.pos, AMBUSH_COLOR, { life: 0.35, size: u.radius * 3 });
  return { mul: 1 + (u.stats.burrow ?? 0), stun: 0 };
}

/** combat.onUnitKilled: 크쉬르 병력이 적을 쓰러뜨리면 곧바로 다시 숨는다 */
export function chainKill(s: BattleState, victim: UnitState): void {
  if (kshDoctrine(s) !== 'chain' || victim.lastAttacker === null) return;
  const k = s.units.find((x) => x.uid === victim.lastAttacker);
  if (!k || k.hp <= 0 || !isKsh(k) || k.tunnelTo || k.burrowed) return;
  k.exposedUntil = 0;
  k.firedAt = s.time - BURROW_AFTER;
  k.stillFor = Math.max(k.stillFor, BURROW_AFTER);
  burrowUnit(s, k);
  k.kshPounce = s.time + POUNCE_SEC; // 다음 적에게 다가가느라 드러나도 한동안은 매복 일격
  emit(s, 'ring', k.pos, AMBUSH_COLOR, { life: 0.4, size: k.radius * 2.4 });
}

/** 매 틱: 숨 고르기 아묾 · 사냥터 정리 */
export function updateKshirDoc(s: BattleState, dt: number): void {
  const d = kshDoctrine(s);
  if (d === 'rest') {
    for (const u of s.units) {
      if (!u.burrowed || u.hp <= 0 || u.hp >= u.stats.maxHp || !isKsh(u)) continue;
      u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * REST_REGEN * dt);
    }
  } else if (d === 'ground' && s.kshGrounds?.length && s.kshGrounds.some((g) => g.until <= s.time)) {
    s.kshGrounds = s.kshGrounds.filter((g) => g.until > s.time);
  }
}

/* ── 화면 (renderer.renderScreenOverlay): 사냥터 테두리 (사라지기 전 3초는 옅어진다) ── */
type Project = (x: number, y: number, h: number) => { x: number; y: number } | null;
export function drawKshirDoc(ctx: CanvasRenderingContext2D, s: BattleState, vw: number, vh: number, project: Project): void {
  if (kshDoctrine(s) !== 'ground' || !s.kshGrounds?.length) return;
  ctx.save();
  ctx.strokeStyle = AMBUSH_COLOR;
  for (const g of s.kshGrounds) {
    const left = g.until - s.time;
    if (left <= 0) continue;
    const c = project(g.x, g.y, 0.1);
    if (!c || c.x < -400 || c.y < -400 || c.x > vw + 400 || c.y > vh + 400) continue;
    const ex = project(g.x + g.r, g.y, 0.1), ey = project(g.x, g.y + g.r, 0.1);
    if (!ex || !ey) continue;
    const rx = Math.hypot(ex.x - c.x, ex.y - c.y), ry = Math.hypot(ey.x - c.x, ey.y - c.y);
    const fade = Math.min(1, left / 3);
    ctx.globalAlpha = 0.45 * fade; ctx.lineWidth = 2;
    ctx.setLineDash([14, 10]); ctx.lineDashOffset = s.time * 10;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    // 안쪽에서 바깥으로 천천히 번지는 고리
    const w = (s.time * 0.5) % 1;
    ctx.globalAlpha = 0.25 * fade * (1 - w); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * w, ry * w, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}
