/**
 * 우르샤 교리 (플레이어 주력만, AI 아군 우르샤는 기본 패시브 「붙잡힘」).
 * 셋 다 붙잡힘(느려졌거나 묶인 적에게 피해 +25%)을 내려놓고, 붙잡는 방식이 바뀐다.
 * - 진창 깔기 (urs_docMire): MIRE_AFTER 초 넘게 가만히 선 우르샤 병력 발밑(MIRE_R)이 진창이 되어 그 안의 적이 MIRE_SLOW 느려진다.
 * - 끌어당기는 손 (urs_docReach): 우르샤 병력에게 맞은 적이 친 병력 쪽으로 PULL 만큼 끌려온다
 *   (큰 적은 절반, 보스·시설은 안 끌림, 한 적은 PULL_GAP 초에 한 번).
 * - 떠도는 촉수 (urs_docCrush): 심연 촉수가 감은 적이 쓰러지거나 풀리면 ROAM_WAIT 초 뒤 땅속으로 들어가
 *   둘레 ROAM_R 안의 다른 큰 적 곁에 다시 솟아 ROAM_BIND 초 감는다 (촉수가 살아 있는 동안 계속).
 */
import { unitById } from '../data/registry';
import { type BattleCtx, dist2, hookPull } from './combat';
import { bindUnit, grabTarget, TENTACLE_COLOR, DEEP_COLOR } from './deep';
import { emit, sound } from './fx';
import { blockedAt, navOf } from './nav';
import type { BattleState, ProjectileState, UnitState } from './types';

export type UrsDoc = 'mire' | 'pull' | 'roam';
const DOC_OF: Record<string, UrsDoc> = { urs_docMire: 'mire', urs_docReach: 'pull', urs_docCrush: 'roam' };
export function ursDoctrine(s: BattleState): UrsDoc | null {
  if (s.loadout.mainCommanderId !== 'ursha') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}

const URS_IDS = new Set(['urs_tendril', 'urs_inker', 'urs_bog', 'urs_eye', 'urs_tentacle']);
const isUrs = (u: UnitState | undefined) => !!u && u.controller === 'player' && URS_IDS.has(u.defId);
const tags = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];

/* ── 진창 깔기 ── */
export const MIRE_AFTER = 1.5;
export const MIRE_R = 90;
export const MIRE_SLOW = 0.35;
/** 진창을 까는 병력인가 (가만히 선 우르샤 병력, 감시안은 떠 있어 빼고) */
export const mireOn = (u: UnitState): boolean =>
  u.hp > 0 && isUrs(u) && u.defId !== 'urs_eye' && u.stillFor >= MIRE_AFTER && !u.tunnelTo;

/* ── 끌어당기는 손 ── */
export const PULL = 22;
export const PULL_GAP = 0.4;
/** combat.impact: 우르샤 병력의 탄이 맞은 적을 친 쪽으로 끈다 */
export function ursPullHit(s: BattleState, ctx: BattleCtx, units: Map<number, UnitState>, p: ProjectileState): void {
  if (p.targetUid === null || ursDoctrine(s) !== 'pull') return;
  const by = units.get(p.ownerUid);
  if (!isUrs(by)) return;
  const t = units.get(p.targetUid);
  if (!t || t.hp <= 0 || t.side !== 'enemy' || s.time < (t.ursPullAt ?? -1)) return;
  if (dist2(t.pos, p.target) > (t.radius + Math.max(10, p.def.splashRadius ?? 0)) ** 2) return;
  t.ursPullAt = s.time + PULL_GAP;
  const k = tags(t).includes('heavy') ? 0.5 : 1;
  const from = { ...t.pos };
  hookPull(s, ctx, t, by!.pos, PULL * k);
  if (t.pos.x !== from.x || t.pos.y !== from.y) emit(s, 'spark', from, TENTACLE_COLOR, { count: 2, speed: 50, life: 0.3, size: 2 });
}

/* ── 떠도는 촉수 ── */
export const ROAM_R = 450;
export const ROAM_WAIT = 1;
export const ROAM_BIND = 3;
const bound = (s: BattleState, u: UnitState) => u.hp > 0 && u.slowFactor === 0 && u.slowUntil > s.time;

function hop(s: BattleState, ctx: BattleCtx, t: UnitState, taken: Set<number>): boolean {
  const foe = grabTarget(s, t.pos, ROAM_R, taken);
  if (!foe) return false;
  const dx = t.pos.x - foe.pos.x, dy = t.pos.y - foe.pos.y, d = Math.hypot(dx, dy) || 1;
  const nav = navOf(ctx.mission);
  let to: { x: number; y: number } | null = null;
  for (const a of [0, 0.8, -0.8, 1.6, -1.6, Math.PI]) {
    const ang = Math.atan2(dy / d, dx / d) + a;
    const p = { x: foe.pos.x + Math.cos(ang) * (foe.radius + 50), y: foe.pos.y + Math.sin(ang) * (foe.radius + 50) };
    if (p.x < 4 || p.y < 4 || p.x > ctx.mission.map.width - 4 || p.y > ctx.mission.map.height - 4) continue;
    if (nav && blockedAt(nav, p)) continue;
    to = p; break;
  }
  if (!to) return false;
  // 빠진 자리와 솟는 자리에 흙, 그 사이에 옅은 물결 고리
  emit(s, 'debris', t.pos, DEEP_COLOR, { count: 8, speed: 110, life: 0.5, size: 2.8 });
  emit(s, 'ring', t.pos, TENTACLE_COLOR, { life: 0.5, size: 60 });
  const n = 4;
  for (let i = 1; i <= n; i++) emit(s, 'ring', { x: t.pos.x + (to.x - t.pos.x) * i / (n + 1), y: t.pos.y + (to.y - t.pos.y) * i / (n + 1) }, TENTACLE_COLOR, { life: 0.3 + i * 0.08, size: 26 });
  t.pos = to; t.vel.x = 0; t.vel.y = 0; t.path = undefined;
  t.leapFrom = undefined;
  t.emergedAt = s.time;
  bindUnit(s, foe, ROAM_BIND);
  t.targetUid = foe.uid;
  t.ursHeld = foe.uid;
  t.ursHops = (t.ursHops ?? 0) + 1;
  taken.add(foe.uid);
  emit(s, 'debris', to, DEEP_COLOR, { count: 12, speed: 150, life: 0.6, size: 3.2 });
  sound(s, 'boomSmall', to);
  return true;
}

/** 매 틱 (0.25초마다): 진창 · 떠도는 촉수 */
export function updateUrshaDoc(s: BattleState, ctx: BattleCtx, dt: number): void {
  const d = ursDoctrine(s);
  if (!d || d === 'pull') return;
  if (Math.floor(s.time * 4) === Math.floor((s.time - dt) * 4)) return;
  if (d === 'mire') {
    const f = 1 - MIRE_SLOW;
    for (const u of s.units) {
      if (!mireOn(u)) continue;
      for (const e of s.units) {
        if (e.side !== 'enemy' || e.hp <= 0 || e.stats.moveSpeed <= 0) continue;
        if (dist2(e.pos, u.pos) > (MIRE_R + e.radius) ** 2) continue;
        if (s.time < e.slowUntil && e.slowFactor <= f) continue;
        e.slowFactor = f; e.slowUntil = s.time + 0.4;
      }
    }
    return;
  }
  // 떠도는 촉수: 다른 촉수가 이미 감은 적은 빼고 고른다
  const tents = s.units.filter((u) => u.defId === 'urs_tentacle' && u.controller === 'player' && u.hp > 0);
  if (!tents.length) return;
  const taken = new Set<number>();
  // 감은 적은 따로 적어 둔다 (노리는 적은 싸우다 바뀌어, 풀린 적 곁에서 다시 솟곤 했다)
  for (const t of tents) {
    if (t.ursHeld === undefined && t.targetUid !== null) t.ursHeld = t.targetUid;
    const f = t.ursHeld !== undefined ? s.units.find((x) => x.uid === t.ursHeld) : undefined;
    if (f && bound(s, f)) taken.add(f.uid);
  }
  for (const t of tents) {
    const foe = t.ursHeld !== undefined ? s.units.find((x) => x.uid === t.ursHeld) : undefined;
    if (foe && bound(s, foe)) { t.ursHopAt = undefined; continue; }
    if (t.ursHopAt === undefined) { t.ursHopAt = s.time + ROAM_WAIT; continue; }
    if (s.time < t.ursHopAt) continue;
    // 풀린 적은 놓고 다른 적을 찾는다 (없으면 조금 뒤 다시)
    const skip = new Set(taken);
    if (foe && foe.hp > 0) skip.add(foe.uid);
    if (hop(s, ctx, t, skip)) { t.ursHopAt = undefined; for (const x of skip) taken.add(x); }
    else t.ursHopAt = s.time + 0.5;
  }
}

/* ── 화면 (renderer.renderScreenOverlay): 진창 깔기는 가만히 선 병력 발밑에 옅은 물결 고리 ── */
type Project = (x: number, y: number, h: number) => { x: number; y: number } | null;
export function drawUrshaDoc(ctx: CanvasRenderingContext2D, s: BattleState, vw: number, vh: number, project: Project): void {
  if (ursDoctrine(s) !== 'mire') return;
  ctx.save();
  ctx.strokeStyle = TENTACLE_COLOR;
  let n = 0;
  for (const u of s.units) {
    if (n > 60 || !mireOn(u)) continue;
    const c = project(u.pos.x, u.pos.y, 0.1);
    if (!c || c.x < -120 || c.y < -120 || c.x > vw + 120 || c.y > vh + 120) continue;
    const ex = project(u.pos.x + MIRE_R, u.pos.y, 0.1), ey = project(u.pos.x, u.pos.y + MIRE_R, 0.1);
    if (!ex || !ey) continue;
    const rx = Math.hypot(ex.x - c.x, ex.y - c.y), ry = Math.hypot(ey.x - c.x, ey.y - c.y);
    n++;
    // 바깥 테 + 안으로 천천히 번지는 물결 하나
    const w = ((s.time * 0.6 + u.uid * 0.37) % 1);
    ctx.globalAlpha = 0.3; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.4 * (1 - w); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * (0.35 + 0.65 * w), ry * (0.35 + 0.65 * w), 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}
