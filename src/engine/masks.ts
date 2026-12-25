/**
 * 5.113 무영 (망령 · 탈춤꾼, 영웅형).
 * - 고유 장치 「탈 바꾸기」(maskDance): 누르면 바로 다음 탈로 바꿔 쓴다. 차례는 늘 붉은 탈 → 검은 탈 → 흰 탈.
 *    · 쓰고 있는 동안: 무영 곁(radius)의 아군이 그 탈의 기운을 받는다 (붉은 탈 공격력 · 검은 탈 받는 피해 · 흰 탈 회복).
 *    · 바꿔 쓰는 순간: 새 탈이 한 번 터진다 (붉은 탈 피해 · 검은 탈 멈칫 · 흰 탈 회복).
 * - 패시브 「신명」: 탈을 바꿀 때마다 신명 +1. 신명마다 무영의 공격 속도와 이동 속도가 오르고, 오래 안 바꾸면 모두 식는다.
 * - 교리 (패시브 대신): 한 탈(one) · 잦은가락(quick) · 겹탈(double).
 * - 스킬: 맴돌기(whirl) · 탈 던지기(maskToss) · 추임새(maskReady). 궁극기 「탈놀이 한마당」(maskStage). 부관 「빌려 쓴 탈」(maskToss, face 'all').
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { keyedBuff } from './fear';
import { addShake, emit, sound } from './fx';
import { heroUnit } from './hero';
import { mechanicOf, mstate } from './mechanics';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type MaskMech = Extract<CommanderMechanic, { type: 'maskDance' }>;
type StageRun = Extract<UltRun, { kind: 'maskStage' }>;
export type MaskFace = 0 | 1 | 2;

export const MU_HERO = 'mu_hero';
export const MASK_NAME = ['붉은 탈', '검은 탈', '흰 탈'] as const;
export const MASK_COLOR = ['#e8503f', '#8fa6e6', '#f4ead2'] as const;
export const RED: MaskFace = 0;
export const BLACK: MaskFace = 1;
export const WHITE: MaskFace = 2;
/** 무영 자신은 탈의 기운을 이만큼 더 받는다 */
export const SELF_MUL = 1.6;
/** 한 탈: every 초마다 step 씩, 최대 max 까지 기운이 세진다 */
export const ONE = { every: 4, step: 0.12, max: 0.84 };
/** 잦은가락: 충전 배율 · 터지는 힘 */
export const QUICK = { recharge: 0.55, burst: 0.75 };
/** 겹탈: 바로 전 탈이 남는 몫 */
export const DOUBLE = 0.55;
const SPIRIT = 'muSpirit';
const FX_LIFE = 3;

export type MuDoc = 'one' | 'quick' | 'double';
const DOC_OF: Record<string, MuDoc> = { mu_docOne: 'one', mu_docQuick: 'quick', mu_docDouble: 'double' };
export const muDocOf = (s: BattleState, who: MechanicOwner): MuDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'muyoung' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function maskMech(s: BattleState, who: MechanicOwner): MaskMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'maskDance' ? m : null;
}
const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState) => tagsOf(u).includes('boss');
const isFixed = (u: UnitState) => tagsOf(u).includes('structure') || (unitById.get(u.defId)?.stats.moveSpeed ?? 0) <= 0;
const foesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !u.riftHeld);
const alliesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'player' && u.hp > 0);
const within = (u: UnitState, p: Vec2, r: number): boolean => dist2(u.pos, p) <= (r + u.radius) ** 2;
function pushFx(s: BattleState, f: NonNullable<BattleState['maskFx']>[number]): void {
  const list = (s.maskFx ??= []);
  list.push(f);
  if (list.length > 30) list.shift();
}
export function trimMaskFx(s: BattleState): void {
  if (s.maskFx?.length && s.time - s.maskFx[0].at > FX_LIFE) s.maskFx = s.maskFx.filter((f) => s.time - f.at <= FX_LIFE);
}

/* ───────────── 지금 쓴 탈 ───────────── */

/** 지금 상태 (없으면 붉은 탈부터) */
export function maskOf(s: BattleState, who: MechanicOwner = 'player'): NonNullable<ReturnType<typeof mstate>['mask']> {
  return (mstate(s, who).mask ??= { face: RED, since: s.time, spirit: 0, cool: 0 });
}
export const nextFace = (f: MaskFace): MaskFace => ((f + 1) % 3) as MaskFace;
export const maskRecharge = (s: BattleState, m: MaskMech, who: MechanicOwner): number => m.recharge * (muDocOf(s, who) === 'quick' ? QUICK.recharge : 1);
/** 한 탈 교리: 오래 쓴 만큼 세진 배율 */
export const wornMul = (s: BattleState, who: MechanicOwner = 'player'): number =>
  muDocOf(s, who) === 'one' ? 1 + Math.min(ONE.max, Math.floor((s.time - maskOf(s, who).since) / ONE.every) * ONE.step) : 1;

/** 무영이 자란 만큼 터지는 힘도 세진다 */
const growth = (h: UnitState | undefined): number => { const base = unitById.get(MU_HERO)?.stats.attackDamage; return h && base ? Math.max(1, h.stats.attackDamage / base) : 1; };

/** 탈의 기운: 곁의 아군에게 (짧은 버프를 틱마다 잇는다) */
function aura(s: BattleState, m: MaskMech, at: Vec2, radius: number, face: MaskFace, k: number, dt: number, me: number | null): void {
  // 배율이 달라지면 이름을 달리해야 새 값이 붙는다
  const step = Math.round(k * 100);
  for (const u of alliesOf(s)) {
    if (!within(u, at, radius)) continue;
    const mul = k * (u.uid === me ? SELF_MUL : 1);
    if (face === RED) keyedBuff(s, u, `muRed${step}`, 0.4, [{ stat: 'attackDamage', op: 'mul', value: m.attack * mul }]);
    else if (face === BLACK) keyedBuff(s, u, `muBlack${step}`, 0.4, [{ stat: 'damageTaken', op: 'mul', value: -m.guard * mul }]);
    else if (u.hp < u.stats.maxHp) u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * m.mend * mul * dt);
  }
}
/** 새 탈이 터지는 순간 */
function burst(s: BattleState, ctx: BattleCtx, m: MaskMech, at: Vec2, radius: number, face: MaskFace, k: number, h: UnitState | undefined): void {
  if (face === RED) for (const u of foesOf(s)) { if (within(u, at, radius)) damageUnit(s, ctx, u, m.burstDamage * k * growth(h), h?.uid ?? null, 4); }
  if (face === BLACK) for (const u of foesOf(s)) { if (within(u, at, radius)) stagger(s, u, m.burstStun * k); }
  if (face === WHITE) for (const u of alliesOf(s)) { if (within(u, at, radius)) u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * m.burstHeal * k); }
  pushFx(s, { kind: 'burst', at: s.time, x: at.x, y: at.y, r: radius, face });
  emit(s, 'spark', at, MASK_COLOR[face], { count: 12, speed: 150, life: 0.45, size: 2.4 });
}
function stagger(s: BattleState, u: UnitState, sec: number): void {
  if (isFixed(u)) return;
  const t = isBoss(u) ? sec * 0.3 : sec;
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + t); u.cooldown = Math.max(u.cooldown, t); u.vel.x = 0; u.vel.y = 0;
}

function applySpirit(s: BattleState, h: UnitState, m: MaskMech, n: number): void {
  const had = h.buffs.some((b) => b.key === SPIRIT);
  if (!had && n <= 0) return;
  h.buffs = h.buffs.filter((b) => b.key !== SPIRIT);
  if (n > 0) h.buffs.push({ key: SPIRIT, until: 1e9, modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -m.haste * n }, { stat: 'moveSpeed', op: 'mul', value: m.haste * 0.7 * n }] });
  const def = unitById.get(h.defId);
  if (def) refreshUnitStats(h, def, s.modifiers[h.controller], s.time);
}
function addSpirit(s: BattleState, m: MaskMech, h: UnitState, who: MechanicOwner, n: number): void {
  if (muDocOf(s, who)) return; // 교리는 패시브 대신
  const st = maskOf(s, who);
  st.spirit = Math.min(m.maxSpirit, st.spirit + n); st.cool = s.time + m.spiritSec;
  applySpirit(s, h, m, st.spirit);
}

/** 탈 바꾸기 (조준 없음) */
export function changeMask(s: BattleState, ctx: BattleCtx, who: MechanicOwner = 'player'): { ok: true; face: MaskFace } | { ok: false; reason: 'none' | 'charge' | 'noTitan' } {
  const m = maskMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const h = heroUnit(s, who), ms = mstate(s, who);
  if (!h) return { ok: false, reason: 'noTitan' };
  if (ms.charge < 1) return { ok: false, reason: 'charge' };
  const st = maskOf(s, who);
  ms.charge = 0;
  st.prev = st.face; st.face = nextFace(st.face); st.since = s.time; st.turns = (st.turns ?? 0) + 1;
  burst(s, ctx, m, h.pos, m.burstRadius, st.face, muDocOf(s, who) === 'quick' ? QUICK.burst : 1, h);
  addSpirit(s, m, h, who, 1);
  addShake(s, 0.05);
  sound(s, 'wave', h.pos);
  return { ok: true, face: st.face };
}

/** 한 틱 (mechanics) */
export function updateMasks(s: BattleState, ctx: BattleCtx, m: MaskMech, dt: number, who: MechanicOwner): void {
  const ms = mstate(s, who), st = maskOf(s, who), h = heroUnit(s, who);
  if (ms.charge < 1) ms.charge = Math.min(1, ms.charge + dt / maskRecharge(s, m, who));
  if (st.spirit > 0 && s.time >= st.cool) { st.spirit = 0; if (h) applySpirit(s, h, m, 0); }
  if (!h) { ms.whirl = undefined; return; }
  if (st.spirit > 0 && !h.buffs.some((b) => b.key === SPIRIT)) applySpirit(s, h, m, st.spirit); // 다시 나온 뒤에도 이어진다
  const w = ms.whirl;
  if (w) {
    keyedBuff(s, h, 'muWhirl', 0.3, [{ stat: 'damageTaken', op: 'mul', value: -0.3 }, { stat: 'moveSpeed', op: 'mul', value: 0.2 }]);
    if (s.time + 1e-6 >= w.next) { w.next += 0.5; for (const u of foesOf(s)) if (within(u, h.pos, w.radius)) damageUnit(s, ctx, u, w.dps * 0.5 * growth(h), h.uid, 3); }
    if (s.time >= w.until) ms.whirl = undefined;
  }
  // 한마당이 벌어진 동안에는 무대가 세 기운을 모두 나눠 준다
  if (s.ultRuns?.some((r) => r.kind === 'maskStage' && r.who === who)) return;
  aura(s, m, h.pos, m.radius, st.face, wornMul(s, who), dt, h.uid);
  if (muDocOf(s, who) === 'double' && st.prev !== undefined) aura(s, m, h.pos, m.radius, st.prev, DOUBLE, dt, h.uid);
}

/* ───────────── 스킬 ───────────── */

/** 맴돌기: 긴 소매를 펼치고 돈다. 도는 동안에도 걸어 다닌다 */
export function startWhirl(s: BattleState, h: UnitState, e: Extract<Effect, { kind: 'whirl' }>, who: MechanicOwner, scale: number): void {
  mstate(s, who).whirl = { start: s.time, until: s.time + e.duration, next: s.time, radius: e.radius, dps: e.dps * scale };
  pushFx(s, { kind: 'whirl', at: s.time, x: h.pos.x, y: h.pos.y, r: e.radius, face: maskOf(s, who).face, uid: h.uid });
  sound(s, 'leap', h.pos);
}
/** 탈 던지기: 지금 쓴 탈에 따라 달라진다. 'all' 은 세 탈을 한꺼번에 */
export function maskToss(s: BattleState, ctx: BattleCtx, pos: Vec2, e: Extract<Effect, { kind: 'maskToss' }>, scale: number, who: MechanicOwner): void {
  const h = maskMech(s, who) ? heroUnit(s, who) : undefined;
  const face = e.face === 'all' ? null : maskOf(s, who).face, does = (f: MaskFace) => face === null || face === f;
  for (const u of foesOf(s)) {
    if (!within(u, pos, e.radius)) continue;
    if (does(RED)) damageUnit(s, ctx, u, e.damage * scale * growth(h), h?.uid ?? null, 4);
    if (does(BLACK) && u.hp > 0) stagger(s, u, e.stun);
    if (face === WHITE && !isFixed(u)) { const f = isBoss(u) ? 0.8 : 0.6; if (!(s.time < u.slowUntil && u.slowFactor <= f)) { u.slowFactor = f; u.slowUntil = s.time + 3; } }
  }
  if (does(WHITE)) for (const u of alliesOf(s)) if (within(u, pos, e.radius)) u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * e.heal);
  const f = h?.pos ?? ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? pos;
  for (const k of face === null ? [0, 1, 2] as const : [face]) pushFx(s, { kind: 'toss', at: s.time, x: pos.x, y: pos.y, x2: f.x, y2: f.y, r: e.radius, face: k, k: face === null ? k + 1 : 0 });
  sound(s, 'toss', pos); addShake(s, 0.06);
}
/** 추임새: 바로 탈을 바꿀 수 있게 하고 신명을 돋운다 */
export function maskReady(s: BattleState, h: UnitState | undefined, e: Extract<Effect, { kind: 'maskReady' }>, who: MechanicOwner): void {
  const m = maskMech(s, who);
  if (!m) return;
  mstate(s, who).charge = 1;
  if (h) { addSpirit(s, m, h, who, e.spirit); pushFx(s, { kind: 'cheer', at: s.time, x: h.pos.x, y: h.pos.y, r: m.radius, face: maskOf(s, who).face }); }
}

/* ───────────── 궁극기 「탈놀이 한마당」 ───────────── */

export function startMaskStage(s: BattleState, sp: Extract<UltSpecial, { kind: 'maskStage' }>, who: MechanicOwner): void {
  const h = heroUnit(s, who);
  if (!h) return;
  (s.ultRuns ??= []).push({ kind: 'maskStage', who, uid: h.uid, x: h.pos.x, y: h.pos.y, start: s.time, last: s.time, until: s.time + sp.duration, next: s.time + 0.8, n: 0, every: sp.every, reach: sp.reach, power: sp.power });
  sound(s, 'ult', h.pos);
}
export function stepMaskStage(s: BattleState, ctx: BattleCtx, r: StageRun): boolean {
  const m = maskMech(s, r.who);
  if (!m) return false;
  const dt = Math.max(0, s.time - r.last); r.last = s.time;
  const h = s.units.find((u) => u.uid === r.uid && u.hp > 0);
  // 무대는 무영이 쓰러져도 끝까지 이어진다
  for (const f of [RED, BLACK, WHITE] as const) aura(s, m, r, r.reach, f, 1, dt, r.uid);
  while (s.time + 1e-6 >= r.next && r.next < r.until) {
    burst(s, ctx, m, r, r.reach, (r.n % 3) as MaskFace, r.power, h);
    r.n += 1; r.next += r.every;
    addShake(s, 0.1); sound(s, 'wave', r);
  }
  return s.time < r.until;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

export function planMask(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = maskMech(s, who), h = heroUnit(s, who);
  if (!m || !h || mstate(s, who).charge < 1) return false;
  const st = maskOf(s, who), near = foesOf(s).filter((u) => within(u, h.pos, 300)).length;
  if (!near && !(st.spirit > 0 && st.cool - s.time < 1.5)) return false;
  if (muDocOf(s, who) === 'one') {
    // 오래 쓸수록 좋다: 싸울 때는 붉은 탈, 곁이 많이 다쳤으면 흰 탈
    const mates = alliesOf(s).filter((u) => within(u, h.pos, m.radius)), hp = mates.reduce((a, u) => a + u.hp / u.stats.maxHp, 0) / Math.max(1, mates.length);
    const want = hp < 0.5 ? WHITE : RED;
    if (st.face === want || (st.face !== BLACK && s.time - st.since < 12)) return false;
  }
  return changeMask(s, ctx, who).ok;
}
