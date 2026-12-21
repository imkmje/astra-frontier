/**
 * 5.37 세실리아 (천인 · 거울 기사).
 * - 고유 장치 「거울판」(mirror): recharge 초마다 하나, maxCharges 개까지 모아 둔다. 누른 곳(내 병력 곁)에 키 큰 은빛 거울판을 세운다.
 *   동시에 maxPlates 장, duration 초 동안 선다. 금이 cracks 번 가면 깨진다. 거울판은 부술 수 있는 시설 유닛(cc_mirror)이고,
 *   엔진은 체력 대신 금을 센다(체력 막대는 남은 금을 보인다).
 *   · 거울판 둘레(guard) 안의 내 편을 노린 적 원거리 공격은 거울판으로 날아가 거울판이 대신 받고(금 1), 같은 피해를 쏜 적에게 되돌린다.
 *   · 근접으로 거울판을 친 적은 금 1을 내고, 눈부심(dazzle 초 동안 이동·공격 속도 -dazzleSlow)에 걸린다.
 *   · 내 편 원거리 공격이 거울판 둘레 안의 적을 맞히면 피해 +boost, bounceRange 안의 다른 적에게 한 번 튀어 bounceMul 피해
 *     (빛 기둥 성상은 mirrorSplit 갈래). 거울판마다 1초에 perSec 번까지.
 * - 거울 방패병: 받는 적 원거리 공격 피해의 rangedReflect 를 쏜 적에게 되돌린다.
 * - 스킬: 빛 모으기(거울판마다 3초 뒤 둘레 폭발) · 거울 닦기(금 회복, 시간 연장) · 눈부심(지점 둘레 적 공격 속도 감소).
 * - 궁극기 「만화경」: 정해진 시간 동안 내 편 모든 공격이 곁의 다른 적에게 한 번 튄다. 시작할 때 거울판 금을 모두 지운다.
 * 무작위를 쓰지 않는다 (가장 가까운 것부터, 같으면 uid 순).
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageArea, damageUnit, dist2 } from './combat';
import { keyedBuff } from './fear';
import { emit, sound } from './fx';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import { blockedAt, navOf } from './nav';
import { spawnUnit } from './spawn';
import { docPlate, fenceTick, shardBurst } from './ceciliaDoc';
import type { ActiveEffectState, BattleState, CommanderMechanic, Effect, MechanicOwner, MechanicState, MirrorPlate, StatModifier, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type MirrorMech = Extract<CommanderMechanic, { type: 'mirror' }>;
type KaleidoRun = Extract<UltRun, { kind: 'kaleidoscope' }>;

/** 거울판 유닛 */
export const MIRROR_ID = 'cc_mirror';
/** 은빛 · 푸른 흰빛 · 금테 */
export const MIRROR_SILVER = '#e8eef8';
export const MIRROR_LIGHT = '#cfe6ff';
export const MIRROR_GOLD = '#f2d27a';
/** 이 사거리 이상이면 원거리 공격으로 본다 (근접 휩쓸기 무기는 사거리와 상관없이 근접) */
export const RANGED_MIN = 100;
/** 눈부심 버프 이름 (근접으로 거울판을 친 적 · 눈부심 스킬) */
export const DAZZLE_KEY = 'ccDazzle';
export const GLARE_KEY = 'ccGlare';
/** 부관 스킬·장치가 없을 때 쓰는 기본 거울판 규칙 (세실리아 고유 장치와 같은 값) */
export const MIRROR_DEFAULT: MirrorMech = {
  type: 'mirror', name: '거울판', description: '', unitId: MIRROR_ID,
  recharge: 15, maxCharges: 2, maxPlates: 3, maxDistance: 500, duration: 30, cracks: 5,
  guard: 90, boost: 0.3, bounceRange: 300, bounceMul: 0.6, perSec: 4, dazzle: 2, dazzleSlow: 0.3,
};

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');

export function mirrorMech(s: BattleState, who: MechanicOwner): MirrorMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'mirror' ? m : null;
}

function pushFx(s: BattleState, f: NonNullable<BattleState['mirrorFx']>[number]): void {
  const list = (s.mirrorFx ??= []);
  list.push(f);
  if (list.length > 120) list.shift();
}

/* ───────────── 충전 (판결 기입·눈사태와 같은 모아 두기) ───────────── */

/** 모아 둔 거울판 수 */
export const mirrorCharges = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).mirrorCharges ?? 0;

function settle(st: MechanicState, max: number): void {
  let n = st.mirrorCharges ?? 0;
  while (st.charge >= 1 - 1e-9 && n < max) { n++; st.charge = Math.max(0, st.charge - 1); }
  if (n >= max) { n = max; st.charge = 1; }
  st.mirrorCharges = n;
}

/** 매 틱 (mechanics.updateMechanicsTick, 충전을 올린 뒤) */
export function updateMirrorMech(s: BattleState, m: MirrorMech, who: MechanicOwner): void {
  settle(mstate(s, who), m.maxCharges);
}

/* ───────────── 거울판 세우기 ───────────── */

/** 서 있는 거울판 (who 를 주면 그 쪽 것만, 오래된 것부터) */
export function platesOf(s: BattleState, who?: MechanicOwner): UnitState[] {
  if (!s.mirrorOn) return [];
  return s.units.filter((u) => u.mirror && u.hp > 0 && (who === undefined || u.mirror.who === who)).sort((a, b) => a.uid - b.uid);
}

/** 남은 금 (0 이면 깨진다) */
export const cracksLeft = (u: UnitState): number => (u.mirror ? Math.max(0, u.mirror.max - u.mirror.cracks) : 0);

/** 거울판을 깨뜨린다 (금이 다 갔거나, 넘쳐서 가장 오래된 것) */
function shatter(s: BattleState, u: UnitState, ctx: BattleCtx | null = null): void {
  if (u.hp <= 0) return;
  shardBurst(s, ctx, u); // 세실리아 「거울 파편」 교리: 깨지며 터진다
  u.hp = 0;
  u.expireAt = s.time;
  emit(s, 'spark', u.pos, MIRROR_SILVER, { count: 14, speed: 150, life: 0.6, size: 2.6 });
  emit(s, 'flash', u.pos, '#ffffff', { life: 0.12, size: 50 });
  pushFx(s, { ax: u.pos.x, ay: u.pos.y, bx: u.pos.x, by: u.pos.y, at: s.time, kind: 'shatter', r: 60 });
  sound(s, 'boomSmall', u.pos);
}

/** 거울판이 볼 쪽: 가장 가까운 적 (800 안), 없으면 내 기지 반대쪽 */
function faceOf(s: BattleState, ctx: BattleCtx | null, pos: Vec2): number {
  let best: UnitState | null = null, bd = 800 * 800;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0) continue;
    const d = dist2(e.pos, pos);
    if (d < bd || (d === bd && best && e.uid < best.uid)) { bd = d; best = e; }
  }
  if (best) return Math.atan2(best.pos.y - pos.y, best.pos.x - pos.x);
  const base = ctx?.mission.map.points.find((p) => p.kind === 'playerBase')?.pos;
  return base ? Math.atan2(pos.y - base.y, pos.x - base.x) : 0;
}

/** 거울판 하나를 세운다. 이 쪽 거울판이 maxPlates 를 넘으면 가장 오래된 것이 깨진다 */
export function placeMirror(s: BattleState, ctx: BattleCtx | null, pos: Vec2, who: MechanicOwner, m: MirrorMech, duration: number): UnitState | null {
  const u = spawnUnit(s, m.unitId, 'player', 'defense', pos);
  if (!u) return null;
  u.mirror = {
    who, cracks: 0, max: m.cracks, guard: m.guard, boost: m.boost, bounceRange: m.bounceRange, bounceMul: m.bounceMul,
    perSec: m.perSec, dazzle: m.dazzle, dazzleSlow: m.dazzleSlow, winAt: -99, winN: 0,
  };
  u.expireAt = s.time + duration;
  docPlate(s, u, who); // 세실리아 교리: 성벽(사라지지 않음) · 파편(짧게 서고 터짐) · 울타리(이어짐)
  u.facing = u.turretAngle = faceOf(s, ctx, pos);
  s.mirrorOn = true;
  const mine = platesOf(s, who);
  while (mine.length > m.maxPlates) shatter(s, mine.shift()!, ctx);
  const st = mstate(s, who);
  st.mirrorsPlaced = (st.mirrorsPlaced ?? 0) + 1;
  emit(s, 'ring', pos, MIRROR_LIGHT, { life: 0.7, size: m.guard * 2 });
  emit(s, 'flash', pos, '#ffffff', { life: 0.15, size: 60 });
  pushFx(s, { ax: pos.x, ay: pos.y, bx: pos.x, by: pos.y, at: s.time, kind: 'polish', r: m.guard });
  sound(s, 'shotBeam', pos);
  return u;
}

function blockedAtPos(ctx: BattleCtx, pos: Vec2): boolean {
  const n = navOf(ctx.mission);
  return !!n && blockedAt(n, pos);
}

/** 이곳에 거울판을 세울 수 있는가 (모아 둔 것이 있고, 내 병력 곁의 지나갈 수 있는 땅) */
export function mirrorValid(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean {
  const m = mirrorMech(s, who);
  if (!m || mirrorCharges(s, who) < 1) return false;
  return nearFriendly(s, ctx, pos, m.maxDistance, who) && !blockedAtPos(ctx, pos);
}

/** 장치: 누른 곳에 거울판 (모아 둔 것 하나) */
export function useMirror(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true; plate: UnitState } | { ok: false; reason: 'none' | 'charge' | 'range' } {
  const m = mirrorMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  if ((st.mirrorCharges ?? 0) < 1) return { ok: false, reason: 'charge' };
  if (!mirrorValid(s, ctx, pos, who)) return { ok: false, reason: 'range' };
  const u = placeMirror(s, ctx, pos, who, m, m.duration);
  if (!u) return { ok: false, reason: 'none' };
  if ((st.mirrorCharges ?? 0) >= m.maxCharges) st.charge = 0; // 가득 모였던 동안 멈춰 있던 충전을 다시 시작한다
  st.mirrorCharges = (st.mirrorCharges ?? 0) - 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  return { ok: true, plate: u };
}

/* ───────────── 규칙 (combat.ts 가 부른다) ───────────── */

/** 원거리 공격인가: 사거리 RANGED_MIN 이상이고 휩쓸기 무기가 아니다 */
export function isRanged(u: UnitState | undefined | null): boolean {
  if (!u || u.stats.attackRange < RANGED_MIN) return false;
  return !unitById.get(u.defId)?.projectile.cleave;
}

/** at 곁(guard + r) 가장 가까운 거울판 */
function plateNear(s: BattleState, at: Vec2, r: number, use: 'guard' | 'boost' = 'boost'): UnitState | null {
  let best: UnitState | null = null, bd = Infinity;
  for (const u of s.units) {
    const m = u.mirror;
    if (!m || u.hp <= 0) continue;
    if (use === 'guard' ? m.fence : m.boost <= 0) continue; // 세실리아 교리: 울타리는 대신 받지 않고, 성벽은 세게 하지 않는다
    const d = dist2(u.pos, at);
    if (d > (m.guard + r) ** 2) continue;
    if (d < bd || (d === bd && best && u.uid < best.uid)) { bd = d; best = u; }
  }
  return best;
}

/** 적의 원거리 공격이 거울판 곁의 내 편을 노리면, 그 공격을 받을 거울판 (fire 가 표적을 바꾼다) */
export function mirrorIntercept(s: BattleState, shooter: UnitState, target: UnitState): UnitState | null {
  if (!s.mirrorOn || shooter.side !== 'enemy' || target.side !== 'player' || target.mirror || !isRanged(shooter)) return null;
  return plateNear(s, target.pos, target.radius, 'guard');
}

/** 눈부심: sec 초 동안 이동 속도 -slow, 공격 속도 -slow (보스는 절반) */
export function dazzleUnit(s: BattleState, u: UnitState, sec: number, slow: number, key = DAZZLE_KEY, move = true): void {
  if (u.hp <= 0 || sec <= 0 || slow <= 0) return;
  const k = isBoss(u) ? slow * 0.5 : slow;
  const mods: StatModifier[] = [{ stat: 'attackCooldown', op: 'mul', value: 1 / (1 - k) - 1 }];
  if (move && u.stats.moveSpeed > 0) mods.push({ stat: 'moveSpeed', op: 'mul', value: -k });
  keyedBuff(s, u, key, sec, mods);
}

/** 눈부심이 걸려 있는가 (그림·시험용) */
export const dazzled = (s: BattleState, u: UnitState): boolean => u.buffs.some((b) => (b.key === DAZZLE_KEY || b.key === GLARE_KEY) && b.until > s.time);

/** 거울판이 맞았다 (combat.damageUnit 맨 앞). 체력은 깎지 않고 금을 센다 */
export function mirrorStruck(s: BattleState, ctx: BattleCtx, u: UnitState, raw: number, attackerUid: number | null): void {
  const m = u.mirror!;
  if (attackerUid === null || attackerUid < 0) return;
  const a = s.units.find((x) => x.uid === attackerUid);
  if (!a || a.side === u.side) return;
  m.cracks++;
  u.hitFlash = 0.12;
  if (isRanged(a)) {
    // 되돌림: 같은 피해를 쏜 적에게
    pushFx(s, { ax: u.pos.x, ay: u.pos.y, bx: a.pos.x, by: a.pos.y, at: s.time, kind: 'reflect', r: 0 });
    emit(s, 'flash', u.pos, '#ffffff', { life: 0.1, size: 34 });
    const st = mstate(s, m.who);
    st.mirrorReflects = (st.mirrorReflects ?? 0) + 1;
    if (a.hp > 0) damageUnit(s, ctx, a, raw, u.uid);
  } else {
    // 근접: 친 적은 눈이 부시다
    dazzleUnit(s, a, m.dazzle, m.dazzleSlow);
    pushFx(s, { ax: u.pos.x, ay: u.pos.y, bx: a.pos.x, by: a.pos.y, at: s.time, kind: 'dazzle', r: a.radius * 2.5 });
    emit(s, 'spark', a.pos, '#ffffff', { count: 6, speed: 90, life: 0.35, size: 2.2 });
  }
  if (m.cracks >= m.max) shatter(s, u, ctx);
  else syncHp(u);
}

/** 체력 막대 = 남은 금 (치유가 금을 메우지 못하게 매 틱 다시 맞춘다) */
function syncHp(u: UnitState): void {
  const m = u.mirror!;
  u.hp = Math.max(1, u.stats.maxHp * (1 - m.cracks / m.max));
}

/** 내 편 원거리 공격이 거울판 곁의 적을 맞힐 때 (피해를 주기 전): 받을 배율과 거울판 */
export interface MirrorHit { mul: number; plate: UnitState | null }
export function mirrorBoost(s: BattleState, owner: UnitState | undefined, t: UnitState): MirrorHit | null {
  if (!s.mirrorOn || t.side !== 'enemy' || !isRanged(owner)) return null;
  const plate = plateNear(s, t.pos, t.radius);
  return plate ? { mul: 1 + plate.mirror!.boost, plate } : null;
}

/** 범위 탄: 떨어진 곳이 거울판 곁이면 피해 +boost (튀지는 않는다) */
export function splashBoost(s: BattleState, owner: UnitState | undefined, at: Vec2): number {
  if (!s.mirrorOn || !isRanged(owner)) return 1;
  const plate = plateNear(s, at, 0);
  return plate ? 1 + plate.mirror!.boost : 1;
}

/** from 곁(range) 가까운 다른 적 n 기 (skip 제외) */
function nearestFoes(s: BattleState, from: Vec2, range: number, n: number, skip: Set<number>): UnitState[] {
  const list: Array<{ u: UnitState; d: number }> = [];
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld || skip.has(e.uid)) continue;
    const d = dist2(e.pos, from);
    if (d > (range + e.radius) ** 2) continue;
    list.push({ u: e, d });
  }
  list.sort((a, b) => a.d - b.d || a.u.uid - b.u.uid);
  return list.slice(0, n).map((x) => x.u);
}

/** 거울판에서 튀기: 맞힌 적 곁의 다른 적에게 (성상은 여러 갈래). 거울판마다 1초에 perSec 번까지 */
export function mirrorBounce(s: BattleState, ctx: BattleCtx, base: number, t: UnitState, hit: MirrorHit, owner: UnitState | undefined): void {
  const plate = hit.plate;
  if (!plate || plate.hp <= 0) return;
  const m = plate.mirror!;
  if (s.time - m.winAt >= 1) { m.winAt = s.time; m.winN = 0; }
  if (m.winN >= m.perSec) return;
  m.winN++;
  const n = Math.max(1, (owner && unitById.get(owner.defId)?.mirrorSplit) || 1);
  const list = nearestFoes(s, t.pos, m.bounceRange, n, new Set([t.uid]));
  if (!list.length) return;
  const st = mstate(s, m.who);
  st.mirrorBounces = (st.mirrorBounces ?? 0) + 1;
  for (const e of list) {
    pushFx(s, { ax: plate.pos.x, ay: plate.pos.y, bx: e.pos.x, by: e.pos.y, at: s.time, kind: 'bounce', r: n > 1 ? 1 : 0 });
    damageUnit(s, ctx, e, base * m.bounceMul, owner?.uid ?? plate.uid);
  }
}

/** 만화경: 내 편 공격 한 번이 맞힌 적 곁(range)의 다른 적 하나에게 튄다 */
export function kaleidoBounce(s: BattleState, ctx: BattleCtx, base: number, t: UnitState, byUid: number, skip?: Set<number>): void {
  const k = s.kaleido;
  if (!k || s.time >= k.until || base <= 0) return;
  const [e] = nearestFoes(s, t.pos, k.range, 1, skip ?? new Set([t.uid]));
  if (!e) return;
  pushFx(s, { ax: t.pos.x, ay: t.pos.y, bx: e.pos.x, by: e.pos.y, at: s.time, kind: 'kaleido', r: 0 });
  damageUnit(s, ctx, e, base * k.mul, byUid);
}

/** 거울 방패병: 받은 적 원거리 공격 피해의 일부를 쏜 적에게 */
export function shieldReflect(s: BattleState, ctx: BattleCtx, t: UnitState, shooter: UnitState | undefined, dmg: number): void {
  const k = unitById.get(t.defId)?.rangedReflect;
  if (!k || !shooter || shooter.hp <= 0 || shooter.side === t.side || !isRanged(shooter)) return;
  pushFx(s, { ax: t.pos.x, ay: t.pos.y, bx: shooter.pos.x, by: shooter.pos.y, at: s.time, kind: 'reflect', r: 1 });
  damageUnit(s, ctx, shooter, dmg * k, t.uid);
}

/* ───────────── 매 틱 ───────────── */

/** 매 틱 (장치가 없어도: 부관 스킬 거울판·만화경): 거울판 체력 맞추기 · 빛 모으기 터뜨리기 · 만화경 끝 */
export function updateMirrors(s: BattleState, ctx: BattleCtx): void {
  if (s.kaleido && s.time >= s.kaleido.until) s.kaleido = undefined;
  if (s.mirrorFx?.length && s.time - s.mirrorFx[0].at > 3) s.mirrorFx = s.mirrorFx.filter((f) => s.time - f.at <= 3);
  if (!s.mirrorOn) return;
  let any = false;
  for (const u of s.units) {
    const m = u.mirror;
    if (!m || u.hp <= 0) continue;
    if (u.expireAt !== undefined && s.time >= u.expireAt) continue;
    if (m.shardAt !== undefined && s.time >= m.shardAt) { shatter(s, u, ctx); continue; } // 「거울 파편」: 시간이 다하면 터진다
    any = true;
    syncHp(u);
    if (m.flareAt !== undefined && s.time >= m.flareAt && m.flare) {
      const f = m.flare;
      m.flareAt = undefined; m.flare = undefined;
      damageArea(s, ctx, 'player', u.pos, f.radius, f.damage, 1, u.uid);
      emit(s, 'flash', u.pos, '#ffffff', { life: 0.2, size: f.radius });
      emit(s, 'ring', u.pos, MIRROR_LIGHT, { life: 0.6, size: f.radius * 2 });
      pushFx(s, { ax: u.pos.x, ay: u.pos.y, bx: u.pos.x, by: u.pos.y, at: s.time, kind: 'flare', r: f.radius });
      sound(s, 'boomSmall', u.pos);
    }
  }
  s.mirrorOn = any;
  if (any) fenceTick(s, ctx); // 세실리아 「빛 울타리」 교리
}

/* ───────────── 스킬 효과 ───────────── */

/** 스킬 효과 한 번 (effects.run). 모두 한 틱에 끝난다 */
export function mirrorEffect(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, own: MechanicOwner | null): void {
  const e = fx.effect;
  fx.done = true;
  if (e.kind === 'glare') {
    for (const u of s.units) {
      if (u.side === fx.side || u.hp <= 0 || u.riftHeld) continue;
      if (dist2(u.pos, fx.pos) > (e.radius + u.radius) ** 2) continue;
      dazzleUnit(s, u, e.duration * fx.scale, e.slow, GLARE_KEY, false);
    }
    emit(s, 'flash', fx.pos, '#ffffff', { life: 0.25, size: e.radius * 1.4 });
    emit(s, 'ring', fx.pos, MIRROR_LIGHT, { life: 0.8, size: e.radius * 2 });
    pushFx(s, { ax: fx.pos.x, ay: fx.pos.y, bx: fx.pos.x, by: fx.pos.y, at: s.time, kind: 'glare', r: e.radius });
    sound(s, 'shotBeam', fx.pos);
    return;
  }
  if (!own) return;
  if (e.kind === 'mirrorFlare') {
    for (const u of platesOf(s, own)) {
      u.mirror!.flareAt = s.time + e.delay;
      u.mirror!.flare = { radius: e.radius, damage: e.damage * fx.scale };
      pushFx(s, { ax: u.pos.x, ay: u.pos.y, bx: u.pos.x, by: u.pos.y, at: s.time, kind: 'charge', r: e.radius });
    }
    return;
  }
  if (e.kind === 'mirrorPolish') {
    for (const u of platesOf(s, own)) {
      u.mirror!.cracks = 0;
      syncHp(u);
      if (u.expireAt !== undefined) u.expireAt += e.extend * fx.scale;
      emit(s, 'spark', u.pos, MIRROR_SILVER, { count: 8, speed: 60, life: 0.6, size: 2.2, dir: -Math.PI / 2, spread: 1 });
      pushFx(s, { ax: u.pos.x, ay: u.pos.y, bx: u.pos.x, by: u.pos.y, at: s.time, kind: 'polish', r: u.mirror!.guard });
    }
    return;
  }
  if (e.kind === 'mirrorPlace') {
    const m = mirrorMech(s, own) ?? MIRROR_DEFAULT;
    let at = fx.pos;
    if (blockedAtPos(ctx, at)) {
      // 바위 위를 눌렀으면 가장 가까운 내 병력 곁으로
      const near = s.units.filter((u) => u.controller === own && u.hp > 0).sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at) || a.uid - b.uid)[0];
      if (!near) return;
      at = { ...near.pos };
    }
    placeMirror(s, ctx, at, own, m, e.duration * fx.scale);
  }
}

/** 이 효과 종류가 세실리아 스킬인가 */
export const MIRROR_EFFECTS = new Set<Effect['kind']>(['mirrorFlare', 'mirrorPolish', 'glare', 'mirrorPlace']);

/* ───────────── 봇 ───────────── */

const foeWeight = (u: UnitState): number => (isBoss(u) || tagsOf(u).includes('heavy') ? 3 : 1);

/**
 * 거울판을 세울 곳: 적과 맞붙은 내 병력 가운데, 곁(450)에 적 원거리 병력이 가장 많은 쪽.
 * 그 병력에서 적 무리 쪽으로 60 앞. 이미 이 쪽 거울판이 160 안에 있으면 건너뛴다. 적 원거리가 없으면 적이 가장 많은 쪽
 */
export function mirrorSpot(s: BattleState, ctx: BattleCtx | null, who: MechanicOwner, need = 2): Vec2 | null {
  const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !u.riftHeld);
  if (!foes.length) return null;
  const plates = platesOf(s, who);
  let best: { u: UnitState; score: number; to: Vec2 } | null = null;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || u.mirror || u.stats.moveSpeed <= 0) continue;
    if (plates.some((p) => dist2(p.pos, u.pos) < 160 * 160)) continue;
    let sc = 0, cx = 0, cy = 0, w = 0;
    for (const f of foes) {
      const d = dist2(f.pos, u.pos);
      if (d > 450 * 450) continue;
      const k = isRanged(f) ? 2 * foeWeight(f) : d < 300 * 300 ? 0.5 * foeWeight(f) : 0;
      if (!k) continue;
      sc += k; cx += f.pos.x * k; cy += f.pos.y * k; w += k;
    }
    if (sc < need || !w) continue;
    if (!best || sc > best.score || (sc === best.score && u.uid < best.u.uid)) best = { u, score: sc, to: { x: cx / w, y: cy / w } };
  }
  if (!best) return null;
  const { u, to } = best;
  const dx = to.x - u.pos.x, dy = to.y - u.pos.y, d = Math.hypot(dx, dy) || 1;
  const at = { x: u.pos.x + (dx / d) * Math.min(60, d * 0.5), y: u.pos.y + (dy / d) * Math.min(60, d * 0.5) };
  if (ctx && blockedAtPos(ctx, at)) return { ...u.pos };
  return at;
}

/** 봇: 거울판이 있으면 적 원거리 병력이 많은 쪽 아군 앞에 세운다 (가득 모였으면 덜 몰려도) */
export function planMirror(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = mirrorMech(s, who);
  if (!m) return false;
  const n = mirrorCharges(s, who);
  if (n < 1) return false;
  const at = mirrorSpot(s, ctx, who, n >= m.maxCharges ? 2 : 4);
  if (!at) return false;
  return useMirror(s, ctx, at, who).ok;
}

/** 봇 스킬: 빛 모으기 — 내 거울판 둘레(radius)의 적이 모두 합쳐 넷 이상 */
export function flareWanted(s: BattleState, who: MechanicOwner, radius: number): boolean {
  let n = 0;
  for (const p of platesOf(s, who)) {
    if (p.mirror!.flareAt !== undefined) continue;
    for (const e of s.units) if (e.side === 'enemy' && e.hp > 0 && dist2(e.pos, p.pos) <= (radius + e.radius) ** 2) n += foeWeight(e);
  }
  return n >= 4;
}

/** 봇 스킬: 거울 닦기 — 금이 셋 넘게 갔거나 5초 안에 사라질 거울판 곁(300)에 적이 있을 때 (에테르를 병력에 먼저 쓰도록 아껴 쓴다) */
export function polishWanted(s: BattleState, who: MechanicOwner): boolean {
  for (const p of platesOf(s, who)) {
    const worn = p.mirror!.cracks >= 3 || (p.expireAt !== undefined && p.expireAt - s.time < 5);
    if (!worn) continue;
    if (s.units.some((e) => e.side === 'enemy' && e.hp > 0 && dist2(e.pos, p.pos) <= 300 * 300)) return true;
  }
  return false;
}

/* ───────────── 궁극기: 만화경 ───────────── */

export function startKaleido(s: BattleState, sp: Extract<UltSpecial, { kind: 'kaleidoscope' }>, who: MechanicOwner): KaleidoRun {
  const run: KaleidoRun = { kind: 'kaleidoscope', who: who === 'allyAI' ? 'allyAI' : 'player', start: s.time, until: s.time + sp.duration, range: sp.range, mul: sp.mul };
  (s.ultRuns ??= []).push(run);
  s.kaleido = { until: Math.max(run.until, s.kaleido?.until ?? 0), range: Math.max(sp.range, s.kaleido?.range ?? 0), mul: Math.max(sp.mul, s.kaleido?.mul ?? 0) };
  for (const u of platesOf(s, who)) {
    u.mirror!.cracks = 0;
    syncHp(u);
    pushFx(s, { ax: u.pos.x, ay: u.pos.y, bx: u.pos.x, by: u.pos.y, at: s.time, kind: 'polish', r: u.mirror!.guard });
  }
  s.flash = Math.max(s.flash, 0.35);
  sound(s, 'skill');
  return run;
}

/** 한 틱 (ultRun.step). 계속 돌면 true */
export function stepKaleido(s: BattleState, r: KaleidoRun): boolean {
  if (s.time >= r.until) return false;
  if (!s.kaleido || s.kaleido.until < r.until) s.kaleido = { until: r.until, range: r.range, mul: r.mul };
  return true;
}

/** 만화경이 걸려 있는가 */
export const kaleidoOn = (s: BattleState): boolean => !!s.kaleido && s.time < s.kaleido.until;

export type { MirrorPlate };
