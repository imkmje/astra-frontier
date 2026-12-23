/**
 * 야누 교리 (플레이어 주력만, AI 아군 야누는 기본 패시브 「교대」).
 * 기본 패시브는 수정자(공격 속도 +6%)뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 쌍둥이가 일하는 방식을 바꾼다 (janu.ts 에서 부른다).
 * - 번갈아 서기 (jn_docBurst): 지친 몸(체력 TURN_BELOW 아래)은 숨은 몸이 넉넉하면(TURN_TWIN 이상) 혼자서 저절로 짝과 바뀐다
 *   (병력마다 TURN_GAP 초에 한 번, 저절로 바뀔 때는 파열 없음). 새로 나선 몸은 TURN_GUARD 초 덜 맞고, 그늘의 몸이면 STEP_BACK 물러선다.
 *   대신 층 바꾸기 버튼 충전이 TURN_RECHARGE 배 느리고, 숨은 몸이 거의 쉬지 못한다(회복 DASH_REST 배, 5.83).
 * - 파열 돌격 (jn_docLight): 층을 바꿀 때 빛의 층(근접) 몸은 곁(LEAP_RANGE)의 가장 가까운 적 바로 앞으로 뛰어들어 터지고,
 *   그늘의 층(원거리) 몸은 적에게서 STEP_BACK 물러나 선다. 파열 피해 +DASH_BURST, 충전 DASH_RECHARGE 배.
 *   대신 숨은 몸은 거의 쉬지 못한다(회복 DASH_REST 배).
 * - 겹친 몸 (jn_docShade): 숨은 몸이 다른 층에서 함께 싸운다. 앞에 선 몸이 겨눈 적을 숨은 몸의 무기로 함께 친다
 *   (숨은 몸 공격력의 TWIN_STRIKE, 숨은 몸의 공격 간격·사거리로). 앞에 선 몸이 받는 피해의 TWIN_SHARE 는 숨은 몸이 나눠 받는다.
 *   대신 숨은 몸은 쉬지 못하고(회복 없음), 층을 바꿔도 파열이 일지 않는다.
 */
import { unitById } from '../data/registry';
import { keyedBuff } from './fear';
import { emit } from './fx';
import { blockedAt, navOf } from './nav';
import { resolveUnitStats } from './stats';
import type { BattleState, MechanicOwner, UnitDef, UnitState, Vec2 } from './types';
import type { BattleCtx } from './combat';

export const DOC_TURN = 'jn_docBurst';
export const DOC_DASH = 'jn_docLight';
export const DOC_TWIN = 'jn_docShade';
const CYAN = '#7fe9ff';
const MAGENTA = '#ff6ad5';

export type JnDoc = 'turn' | 'dash' | 'twin';
const DOC_OF: Record<string, JnDoc> = { [DOC_TURN]: 'turn', [DOC_DASH]: 'dash', [DOC_TWIN]: 'twin' };
/** 지금 끼운 야누 교리 (주력이 야누가 아니거나 기본 패시브면 null) */
export function jnDoctrine(s: BattleState): JnDoc | null {
  return s.loadout.mainCommanderId === 'janu' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const jnDocOf = (s: BattleState, who: MechanicOwner | string): JnDoc | null => (who === 'player' ? jnDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* ── 번갈아 서기 ── */
export const TURN_BELOW = 0.25;
export const TURN_TWIN = 0.7;
export const TURN_GAP = 12;
export const TURN_RECHARGE = 1.25;
export const TURN_GUARD = 3;
export const TURN_GUARD_CUT = 0.15;

/** 저절로 짝과 바꿀 때인가 (twinReady 는 부르는 쪽이 본다) */
export function turnWanted(s: BattleState, u: UnitState): boolean {
  const tw = u.twin!;
  if (u.hp >= u.stats.maxHp * TURN_BELOW || tw.hp < tw.maxHp * TURN_TWIN) return false;
  return u.jnTurnAt === undefined || s.time - u.jnTurnAt >= TURN_GAP;
}
/** 혼자 바꾼 뒤: 그늘의 몸(원거리)이면 한 걸음 물러서고, 새로 나선 몸은 TURN_GUARD 초 동안 덜 맞는다 */
export function turned(s: BattleState, ctx: BattleCtx, u: UnitState): void {
  u.jnTurnAt = s.time;
  if (unitById.get(u.defId)?.phasePair?.layer === 'shade') dashMove(s, ctx, u, 'shade');
  keyedBuff(s, u, 'jnTurnGuard', TURN_GUARD, [{ stat: 'damageTaken', op: 'mul', value: -TURN_GUARD_CUT }]);
  tally(s, 'turn');
}

/* ── 파열 돌격 ── */
export const LEAP_RANGE = 200;
export const STEP_BACK = 70;
export const DASH_BURST = 15;
export const DASH_RECHARGE = 0.7;
export const DASH_REST = 1 / 3;

const blocked = (ctx: BattleCtx, p: Vec2): boolean => { const n = navOf(ctx.mission); return !!n && blockedAt(n, p); };

/** 층을 바꾼 바로 뒤 (파열 전): 빛의 몸은 적 앞으로 뛰어들고, 그늘의 몸은 물러선다 */
export function dashMove(s: BattleState, ctx: BattleCtx, u: UnitState, layer: 'light' | 'shade'): void {
  let foe: UnitState | null = null, bd = (layer === 'light' ? LEAP_RANGE : LEAP_RANGE * 0.8) ** 2;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld) continue;
    const d = (e.pos.x - u.pos.x) ** 2 + (e.pos.y - u.pos.y) ** 2;
    if (d < bd) { bd = d; foe = e; }
  }
  if (!foe) return;
  const dx = foe.pos.x - u.pos.x, dy = foe.pos.y - u.pos.y;
  const d = Math.sqrt(bd) || 1;
  const { width, height } = ctx.mission.map;
  let to: Vec2;
  if (layer === 'light') {
    const step = Math.max(0, d - (foe.radius + u.radius + 6));
    if (step < 10) return;
    to = { x: u.pos.x + (dx / d) * step, y: u.pos.y + (dy / d) * step };
  } else {
    to = { x: u.pos.x - (dx / d) * STEP_BACK, y: u.pos.y - (dy / d) * STEP_BACK };
  }
  to = { x: Math.max(4, Math.min(width - 4, to.x)), y: Math.max(4, Math.min(height - 4, to.y)) };
  if (blocked(ctx, to)) return;
  const from = { ...u.pos };
  const col = layer === 'light' ? CYAN : MAGENTA;
  const n = Math.max(2, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 30));
  for (let i = 1; i < n; i++) emit(s, 'ember', { x: from.x + (to.x - from.x) * i / n, y: from.y + (to.y - from.y) * i / n }, col, { life: 0.35, size: 2.6 });
  u.pos = to; u.path = undefined; u.vel.x = 0; u.vel.y = 0;
  if (layer === 'light') { u.targetUid = foe.uid; const a = Math.atan2(dy, dx); u.facing = a; u.turretAngle = a; }
  tally(s, layer === 'light' ? 'leap' : 'step');
}

/* ── 겹친 몸 ── */
export const TWIN_STRIKE = 0.4;
export const TWIN_SHARE = 0.3;

/** 숨은 몸의 공격력·간격·사거리 (지금 걸린 수정자로) */
function hiddenWeapon(s: BattleState, u: UnitState, def: UnitDef): { dmg: number; cd: number; range: number } {
  const st = resolveUnitStats(def, s.modifiers[u.controller] ?? [], 0).stats;
  return { dmg: st.attackDamage, cd: st.attackCooldown, range: st.attackRange };
}

/** 매 틱 (janu.updateJanu, 숨은 몸이 살아 숨어 있는 쌍둥이 병력마다): 숨은 몸이 앞에 선 몸의 표적을 함께 친다 */
export function twinStrike(s: BattleState, ctx: BattleCtx, u: UnitState, dt: number, hit: (t: UnitState, dmg: number) => void): void {
  u.jnStrikeCd = (u.jnStrikeCd ?? 0) - dt;
  if (u.jnStrikeCd > 0 || u.targetUid === null || u.targetUid === undefined) return;
  const def = unitById.get(u.twin!.defId);
  if (!def) return;
  const t = s.units.find((e) => e.uid === u.targetUid);
  if (!t || t.hp <= 0 || t.side === u.side || t.riftHeld) return;
  const w = hiddenWeapon(s, u, def);
  // 앞에 선 몸이 닿는 적이면 숨은 몸도 친다 (숨은 창병이 앞에 선 사수의 표적에 닿지 않아 한 번도 못 치던 문제)
  const reach = Math.max(w.range, u.stats.attackRange) + u.radius;
  if ((t.pos.x - u.pos.x) ** 2 + (t.pos.y - u.pos.y) ** 2 > (reach + t.radius) ** 2) return;
  u.jnStrikeCd = w.cd;
  hit(t, w.dmg * TWIN_STRIKE);
  const col = def.phasePair?.layer === 'light' ? CYAN : MAGENTA;
  emit(s, 'ember', { x: (u.pos.x + t.pos.x) / 2, y: (u.pos.y + t.pos.y) / 2 }, col, { life: 0.25, size: 2.2 });
  emit(s, 'spark', t.pos, col, { count: 2, speed: 70, life: 0.25, size: 2 });
  void ctx;
  tally(s, 'strike');
}

/** combat.damageUnit (쓰러짐 판정 전): 앞에 선 몸이 받는 피해 일부를 숨은 몸이 나눠 받는다. 남은 피해 */
export function twinShare(s: BattleState, u: UnitState, dmg: number): number {
  const tw = u.twin;
  if (!tw || tw.dead || tw.out !== undefined || tw.hp <= 0 || u.controller !== 'player' || u.echo || u.jnOutOf !== undefined) return dmg;
  if (jnDoctrine(s) !== 'twin') return dmg;
  const part = Math.min(tw.hp, dmg * TWIN_SHARE);
  tw.hp -= part;
  if (tw.hp <= 0.5) { tw.hp = 0; tw.dead = true; }
  return dmg - part;
}

/* ── 공통 ── */

/** 숨은 몸 회복 배율 */
export function jnRestMul(s: BattleState, who: MechanicOwner): number {
  const d = jnDocOf(s, who);
  return d === 'twin' ? 0 : d === 'dash' || d === 'turn' ? DASH_REST : 1;
}
/** 층 바꾸기 충전 시간 배율 */
export function jnRechargeMul(s: BattleState, who: MechanicOwner): number {
  const d = jnDocOf(s, who);
  return d === 'turn' ? TURN_RECHARGE : d === 'dash' ? DASH_RECHARGE : 1;
}
/** 파열 피해에 더할 몫 (겹친 몸이면 파열 없음: null) */
export function jnBurstAdd(s: BattleState, who: MechanicOwner): number | null {
  const d = jnDocOf(s, who);
  return d === 'twin' ? null : d === 'dash' ? DASH_BURST : 0;
}
