/**
 * 헬리아 교리 (플레이어 주력만, AI 아군 헬리아는 기본 패시브 「광휘」).
 * 기본 패시브는 수정자(보호막 +15)뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 「집광 렌즈」 빛의 원이 하는 일을 바꾼다 (mechanics.updateLens).
 * - hel_docBurn: 한낮 진지 — 빛의 원이 한자리에 머물수록 넓어진다. 처음(옮긴 직후) 반지름 CAMP_MIN 배, CAMP_EVERY 초마다 CAMP_STEP 씩
 *   CAMP_MAX 배까지. 옮기면 다시 좁아진다.
 * - hel_docHalo: 타오르는 초점 — 빛을 한 점에 모아 내 병력이 아니라 원 안의 적을 태운다(초당 BURN_DPS, 보스 절반). 반지름 BURN_R 배,
 *   충전 BURN_RECHARGE 배(자주 옮긴다). 내 병력은 원 안에서 강해지지 않는다.
 * - hel_docZenith: 행군하는 빛 — 렌즈를 옮길 수 없는 대신 내 병력 무리(싸우는 병력이 셋 이상이면 그 무리, 아니면 병력 전체)의 가운데를
 *   초당 MARCH_SPEED 로 따라다닌다. 반지름 MARCH_R 배.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { emit } from './fx';
import type { BattleState, MechanicOwner, MechanicState, UnitState, Vec2 } from './types';

export const DOC_CAMP = 'hel_docBurn';
export const DOC_BURN = 'hel_docHalo';
export const DOC_MARCH = 'hel_docZenith';

export type HelDoc = 'camp' | 'burn' | 'march';
const DOC_OF: Record<string, HelDoc> = { 'hel_docBurn': 'camp', 'hel_docHalo': 'burn', 'hel_docZenith': 'march' };
/** 지금 끼운 헬리아 교리 (주력이 헬리아가 아니거나 기본 패시브면 null) */
export function helDoctrine(s: BattleState): HelDoc | null {
  return s.loadout.mainCommanderId === 'helia' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const helDocOf = (s: BattleState, who: MechanicOwner): HelDoc | null => (who === 'player' ? helDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* 수치 */
export const CAMP_MIN = 0.6;
export const CAMP_STEP = 0.1;
export const CAMP_EVERY = 10;
export const CAMP_MAX = 1.4;
export const BURN_R = 0.65;
export const BURN_DPS = 30;
export const BURN_RECHARGE = 0.45;
export const MARCH_R = 0.75;
export const MARCH_SPEED = 90;
const MARCH_FIGHT = 320;

/** 이 교리에서 빛의 원 반지름 */
export function lensRadius(s: BattleState, who: MechanicOwner, base: number): number {
  const d = helDocOf(s, who);
  if (d === 'camp') {
    const stay = Math.max(0, s.time - (s.mechanic.lensAt ?? 0));
    return base * Math.min(CAMP_MAX, CAMP_MIN + CAMP_STEP * Math.floor(stay / CAMP_EVERY));
  }
  return d === 'burn' ? base * BURN_R : d === 'march' ? base * MARCH_R : base;
}

/** 조준 미리보기: 옮긴 직후의 반지름 */
export function lensAimRadius(s: BattleState, who: MechanicOwner, base: number): number {
  const d = helDocOf(s, who);
  return d === 'camp' ? base * CAMP_MIN : d === 'burn' ? base * BURN_R : d === 'march' ? base * MARCH_R : base;
}

/** 렌즈 충전 시간 배율 */
export const lensRechargeMul = (s: BattleState, who: MechanicOwner): number => (helDocOf(s, who) === 'burn' ? BURN_RECHARGE : 1);
/** 원 안의 내 병력이 강해지는가 (타오르는 초점은 아니다) */
export const lensBuffs = (s: BattleState, who: MechanicOwner): boolean => helDocOf(s, who) !== 'burn';
/** 렌즈를 손으로 옮길 수 있는가 (행군하는 빛은 아니다) */
export const lensMovable = (s: BattleState, who: MechanicOwner): boolean => helDocOf(s, who) !== 'march';

/** 렌즈를 옮겼다 (한낮 진지: 다시 좁아진다) */
export function lensMoved(s: BattleState, st: MechanicState, who: MechanicOwner): void {
  st.lensAt = s.time;
  const d = helDocOf(s, who);
  if (d) tally(s, d);
}

/** 매 틱 (mechanics.updateLens): 행군하는 빛은 무리를 따라가고, 다른 교리는 반지름만 다시 잰다. 반지름을 돌려준다 */
export function lensTick(s: BattleState, st: MechanicState, who: MechanicOwner, base: number, dt: number): number {
  const d = helDocOf(s, who);
  if (d === 'march' && st.lens) {
    const to = marchTarget(s, who);
    if (to) {
      const dx = to.x - st.lens.x, dy = to.y - st.lens.y, l = Math.hypot(dx, dy);
      const k = l > 1 ? Math.min(1, (MARCH_SPEED * dt) / l) : 0;
      if (k > 0) st.lens = { x: st.lens.x + dx * k, y: st.lens.y + dy * k };
    }
  }
  const R = lensRadius(s, who, base);
  if (d) st.lensR = R; else if (st.lensR !== undefined) st.lensR = undefined;
  if (d === 'march') st.lensFollow = true;
  return R;
}

/** 행군하는 빛이 따라갈 곳: 싸우는 병력이 셋 이상이면 그 가운데, 아니면 움직이는 병력 전체 가운데 */
export function marchTarget(s: BattleState, who: MechanicOwner): Vec2 | null {
  const mine: UnitState[] = [];
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || u.echo) continue;
    const def = unitById.get(u.defId);
    if (!def || def.stats.moveSpeed <= 0 || def.tags.includes('structure')) continue;
    mine.push(u);
  }
  if (!mine.length) return null;
  const r2 = MARCH_FIGHT * MARCH_FIGHT;
  const fighting = mine.filter((u) => s.units.some((e) => e.side === 'enemy' && e.hp > 0 && dist2(e.pos, u.pos) <= r2));
  const list = fighting.length >= 3 ? fighting : mine;
  let x = 0, y = 0;
  for (const u of list) { x += u.pos.x; y += u.pos.y; }
  return { x: x / list.length, y: y / list.length };
}

/** 타오르는 초점: 0.25초마다 원 안의 적을 태운다. power = 숙련 「광휘 증폭」으로 세진 배율 */
export function burnLens(s: BattleState, ctx: BattleCtx, L: Vec2, R: number, power = 1): void {
  const r2 = R * R;
  let n = 0;
  for (const e of [...s.units]) {
    if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld || dist2(e.pos, L) > r2) continue;
    const boss = unitById.get(e.defId)?.tags.includes('boss');
    damageUnit(s, ctx, e, BURN_DPS * power * 0.25 * (boss ? 0.5 : 1), null, 99);
    if (n++ < 10 && Math.floor(s.time * 4) % 2 === 0) emit(s, 'ember', e.pos, '#ffcf5a', { count: 1, speed: 40, life: 0.5, size: 2.4, dir: -Math.PI / 2, spread: 0.6 });
  }
  if (n) tally(s, 'burnTicks');
}

/** 봇·자동: 교리에 맞춰 렌즈를 옮길 곳 (옮기지 않으면 null). 행군하는 빛은 늘 null */
export function lensSpot(s: BattleState, who: MechanicOwner, st: MechanicState, base: number): Vec2 | null {
  const d = helDocOf(s, who);
  const mine = s.units.filter((u) => u.controller === who && u.hp > 0 && !u.echo);
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0);
  const near = (p: Vec2, r: number) => foes.some((e) => dist2(e.pos, p) <= r * r);
  if (d === 'burn') {
    // 적이 가장 많이 걸리는 곳 (내 병력 곁의 적 가운데, 둘 이상)
    const R = base * BURN_R, r2 = R * R;
    let best: Vec2 | null = null, n = 1;
    for (const e of foes) {
      if (!mine.some((u) => dist2(u.pos, e.pos) <= 400 * 400)) continue;
      const k = foes.reduce((a, o) => a + (dist2(o.pos, e.pos) <= r2 ? 1 : 0), 0);
      if (k > n) { n = k; best = e.pos; }
    }
    return best;
  }
  if (d === 'camp') {
    // 싸우는 무리의 절반 넘게 이미 원 안이면 옮기지 않는다 (머물수록 넓어지므로)
    const fighting = mine.filter((u) => near(u.pos, 320));
    if (fighting.length < 3) return null;
    const R = st.lensR ?? base, L = st.lens;
    if (L && fighting.filter((u) => dist2(u.pos, L) <= R * R).length * 2 > fighting.length) return null;
    let x = 0, y = 0;
    for (const u of fighting) { x += u.pos.x; y += u.pos.y; }
    return { x: x / fighting.length, y: y / fighting.length };
  }
  return null;
}
