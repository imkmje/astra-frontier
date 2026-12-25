/**
 * 5.114 시구르 (서리족 · 얼음숲 나무꾼, 영웅형).
 * - 고유 장치 「도끼 던지기」(axeThrow): 누른 곳에 큰 도끼를 던져 꽂는다. 다시 누르면(조준 없음) 도끼가 시구르에게 곧장 돌아오며 길의 적을 모두 벤다.
 *    · 꽂혀 있는 동안: 둘레(fieldRadius)의 적이 느려지고 조금씩 얼어 다친다. 시구르는 맨손이라 공격력이 줄지만 빨라진다.
 *    · 되부르기: 돌아오는 도끼가 폭 width 안의 적을 한 번씩 베고 얼린다. 손에 잡히면 잠깐 공격력이 오른다. 그때부터 다시 찬다.
 * - 패시브 「나이테」: 돌아오는 도끼가 적을 벨 때마다 +1. 나이테마다 공격력이 오르고 단단해진다. 오래 못 베면 하나씩 준다.
 * - 교리 (패시브 대신): 쌍도끼(twin) · 뿌리내린 도끼(root) · 통나무 팔(fist).
 * - 스킬: 장작 패기(chop) · 나무 쓰러뜨리기(treeFall) · 나무꾼의 호통(axeRoar). 궁극기 「천년목」(greatTree). 부관 「쓰러지는 나무」(treeFall).
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, applyChill, damageUnit, dist2, taunt } from './combat';
import { keyedBuff } from './fear';
import { addShake, emit, sound } from './fx';
import { heroUnit } from './hero';
import { mechanicOf, mstate } from './mechanics';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, ThrownAxe, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type AxeMech = Extract<CommanderMechanic, { type: 'axeThrow' }>;
type TreeRun = Extract<UltRun, { kind: 'greatTree' }>;

export const SG_HERO = 'sg_hero';
export const ICE = '#9fdcff';
/** 날아가는 빠르기 · 돌아오는 빠르기 (초당 거리) */
export const FLY = 900;
export const BACK = 1000;
/** 맨손: 공격력 · 이동 속도 */
export const BARE = { attack: -0.35, move: 0.2 };
/** 나이테: 한 줄이 식기까지 · 하나마다 받는 피해 */
export const RING = { hold: 10, step: 4, guard: 0.012 };
/** 쌍도끼: 둘째 도끼가 옆으로 벌어지는 거리 · 도끼마다 피해 */
export const TWIN = { gap: 130, power: 0.7 };
/** 뿌리내린 도끼: 둘레 · 초당 피해 · 느려짐 · 되부르기 피해 · 꽂혀 있는 시간 */
export const ROOT = { radius: 1.45, dps: 2.4, slow: 0.45, back: 0.5, stay: 40 };
/** 통나무 팔: 맨손일 때 */
export const FIST = { attack: 0.1, cooldown: -0.35, mend: 0.012 };
const RINGS = 'sgRings';
const FX_LIFE = 3;

export type SgDoc = 'twin' | 'root' | 'fist';
const DOC_OF: Record<string, SgDoc> = { sg_docTwin: 'twin', sg_docRoot: 'root', sg_docFist: 'fist' };
export const sgDocOf = (s: BattleState, who: MechanicOwner): SgDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'sigur' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function axeMech(s: BattleState, who: MechanicOwner): AxeMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'axeThrow' ? m : null;
}
const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState) => tagsOf(u).includes('boss');
const isFixed = (u: UnitState) => tagsOf(u).includes('structure') || (unitById.get(u.defId)?.stats.moveSpeed ?? 0) <= 0;
const foesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !u.riftHeld);
const within = (u: UnitState, p: Vec2, r: number): boolean => dist2(u.pos, p) <= (r + u.radius) ** 2;
function pushFx(s: BattleState, f: NonNullable<BattleState['axeFx']>[number]): void {
  const list = (s.axeFx ??= []);
  list.push(f);
  if (list.length > 30) list.shift();
}
export function trimAxeFx(s: BattleState): void {
  if (s.axeFx?.length && s.time - s.axeFx[0].at > FX_LIFE) s.axeFx = s.axeFx.filter((f) => s.time - f.at <= FX_LIFE);
}
/** 점에서 선분까지의 거리 제곱 */
export function segDist2(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return (p.x - a.x - dx * t) ** 2 + (p.y - a.y - dy * t) ** 2;
}
/** 얼리기: 보스는 짧게, 시설은 그대로 */
function freeze(s: BattleState, u: UnitState, sec: number): void {
  if (u.hp <= 0 || isFixed(u)) return;
  const t = isBoss(u) ? sec * 0.25 : sec;
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + t); u.cooldown = Math.max(u.cooldown, t); u.vel.x = 0; u.vel.y = 0;
  applyChill(s, u, 0.1);
}
function slow(s: BattleState, u: UnitState, f: number, sec: number): void {
  if (isFixed(u) || (s.time < u.slowUntil && u.slowFactor <= f)) return;
  u.slowFactor = f; u.slowUntil = s.time + sec;
}
/** 시구르가 자란 만큼 도끼도 세진다. 맨손이라 줄어든 몫은 되돌려 센다 */
const growth = (h: UnitState | undefined): number => { const base = unitById.get(SG_HERO)?.stats.attackDamage; return h && base ? Math.max(1, Math.min(2.2, h.stats.attackDamage / base + (h.buffs.some((b) => b.key === 'sgBare' && b.modifiers[0].value < 0) ? -BARE.attack : 0))) : 1; };

/* ───────────── 도끼 ───────────── */

export const axesOf = (s: BattleState, who: MechanicOwner = 'player'): ThrownAxe[] => mstate(s, who).axes ?? [];
export const axeOut = (s: BattleState, who: MechanicOwner = 'player'): boolean => axesOf(s, who).length > 0;
/** 모두 꽂혀 있어 되부를 수 있는가 */
export const axeSet = (s: BattleState, who: MechanicOwner = 'player'): boolean => { const a = axesOf(s, who); return a.length > 0 && a.every((x) => x.phase === 'set'); };
export const fieldRadius = (s: BattleState, m: AxeMech, who: MechanicOwner): number => m.fieldRadius * (sgDocOf(s, who) === 'root' ? ROOT.radius : 1);
export function axeValid(s: BattleState, pos: Vec2, who: MechanicOwner): boolean {
  const m = axeMech(s, who), h = heroUnit(s, who);
  return !!m && !!h && !axeOut(s, who) && mstate(s, who).charge >= 1 && dist2(h.pos, pos) <= (m.maxDistance + 10) ** 2;
}

/** 던지기 (누른 곳) · 이미 꽂혀 있으면 되부르기 */
export function useAxe(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): { ok: true; did: 'throw' | 'recall' } | { ok: false; reason: 'none' | 'charge' | 'noTitan' | 'range' } {
  const m = axeMech(s, who), st = mstate(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const h = heroUnit(s, who);
  if (!h) return { ok: false, reason: 'noTitan' };
  if (axeOut(s, who)) return recallAxe(s, who) ? { ok: true, did: 'recall' } : { ok: false, reason: 'charge' };
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  if (!axeValid(s, pos, who)) return { ok: false, reason: 'range' };
  st.charge = 0;
  const from = { ...h.pos }, twin = sgDocOf(s, who) === 'twin';
  const a = Math.atan2(pos.y - from.y, pos.x - from.x), spots = twin
    ? [-1, 1].map((k) => ({ x: pos.x - Math.sin(a) * k * TWIN.gap / 2, y: pos.y + Math.cos(a) * k * TWIN.gap / 2 })) : [{ ...pos }];
  st.axes = spots.map((p, i) => ({ id: i, phase: 'fly', x: from.x, y: from.y, fx: from.x, fy: from.y, tx: p.x, ty: p.y, start: s.time, at: s.time + Math.max(0.2, Math.hypot(p.x - from.x, p.y - from.y) / FLY), next: 0, until: 0, hit: [] }));
  h.facing = a;
  pushFx(s, { kind: 'throw', at: s.time, x: from.x, y: from.y, x2: pos.x, y2: pos.y, r: m.radius });
  sound(s, 'toss', from);
  return { ok: true, did: 'throw' };
}
/** 되부르기: 꽂힌 도끼가 모두 뽑혀 돌아온다 */
export function recallAxe(s: BattleState, who: MechanicOwner): boolean {
  const h = heroUnit(s, who), list = axesOf(s, who).filter((a) => a.phase === 'set');
  if (!h || !list.length) return false;
  for (const a of list) { a.phase = 'back'; a.start = s.time; a.fx = a.x; a.fy = a.y; a.hit = []; pushFx(s, { kind: 'pull', at: s.time, x: a.x, y: a.y, x2: h.pos.x, y2: h.pos.y, r: 60 }); }
  sound(s, 'leap', h.pos);
  return true;
}
function applyRings(s: BattleState, h: UnitState, m: AxeMech, n: number): void {
  if (n <= 0 && !h.buffs.some((b) => b.key === RINGS)) return;
  h.buffs = h.buffs.filter((b) => b.key !== RINGS);
  if (n > 0) h.buffs.push({ key: RINGS, until: 1e9, modifiers: [{ stat: 'attackDamage', op: 'mul', value: m.ringAttack * n }, { stat: 'damageTaken', op: 'mul', value: -RING.guard * n }] });
  const def = unitById.get(h.defId);
  if (def) refreshUnitStats(h, def, s.modifiers[h.controller], s.time);
}

/** 한 틱 (mechanics) */
export function updateAxes(s: BattleState, ctx: BattleCtx, m: AxeMech, dt: number, who: MechanicOwner): void {
  const st = mstate(s, who), h = heroUnit(s, who), doc = sgDocOf(s, who);
  updateTrees(s, ctx, who);
  if (h) h.bareHands = axeOut(s, who) || undefined;
  // 나이테: 오래 못 베면 하나씩 준다. 다시 나온 뒤에도 이어진다
  if ((st.rings ?? 0) > 0 && s.time >= (st.ringCool ?? 0)) { st.rings!--; st.ringCool = s.time + RING.step; if (h) applyRings(s, h, m, st.rings!); }
  if (h && (st.rings ?? 0) > 0 && !h.buffs.some((b) => b.key === RINGS)) applyRings(s, h, m, st.rings!);
  if (!axeOut(s, who)) { if (st.charge < 1) st.charge = Math.min(1, st.charge + dt / m.recharge); return; }
  // 주인이 쓰러지면 도끼도 사라지고, 다시 나올 때 손에 들려 있다
  if (!h) { st.axes = undefined; return; }
  const power = (doc === 'twin' ? TWIN.power : 1) * growth(h);
  for (const a of st.axes!) {
    if (a.phase === 'fly') {
      const k = Math.min(1, (s.time - a.start) / Math.max(0.01, a.at - a.start));
      a.x = a.fx + (a.tx - a.fx) * k; a.y = a.fy + (a.ty - a.fy) * k;
      if (k < 1) continue;
      a.phase = 'set'; a.start = s.time; a.next = s.time + 0.5; a.until = s.time + (doc === 'root' ? ROOT.stay : m.stay);
      for (const u of foesOf(s)) if (within(u, a, m.radius)) { damageUnit(s, ctx, u, m.damage * power, h.uid, 5); slow(s, u, 0.5, 1.2); }
      pushFx(s, { kind: 'land', at: s.time, x: a.x, y: a.y, r: m.radius });
      addShake(s, 0.1); sound(s, 'slam', a);
    } else if (a.phase === 'set') {
      if (s.time + 1e-6 >= a.next) {
        a.next += 0.5;
        const r = fieldRadius(s, m, who), dps = m.fieldDps * (doc === 'root' ? ROOT.dps : 1), f = 1 - (doc === 'root' ? ROOT.slow : m.fieldSlow);
        for (const u of foesOf(s)) if (within(u, a, r)) { damageUnit(s, ctx, u, dps * 0.5 * growth(h), h.uid, 99); slow(s, u, isBoss(u) ? 1 - (1 - f) / 2 : f, 0.8); }
      }
    } else {
      const d = Math.hypot(h.pos.x - a.x, h.pos.y - a.y), go = BACK * dt, from = { x: a.x, y: a.y }, home = go >= d - 8;
      if (home) { a.x = h.pos.x; a.y = h.pos.y; } else { a.x += (h.pos.x - a.x) / d * go; a.y += (h.pos.y - a.y) / d * go; }
      for (const u of foesOf(s)) {
        if (a.hit.includes(u.uid) || segDist2(u.pos, from, a) > (m.width + u.radius) ** 2) continue;
        a.hit.push(u.uid);
        damageUnit(s, ctx, u, m.backDamage * power * (doc === 'root' ? ROOT.back : 1), h.uid, 5);
        freeze(s, u, m.freeze);
        emit(s, 'spark', u.pos, ICE, { count: 6, speed: 130, life: 0.4, size: 2.2 });
      }
      if (home) a.phase = 'done';
    }
  }
  // 오래 두면 저절로 돌아온다
  if (axeSet(s, who) && st.axes!.every((a) => s.time >= a.until)) recallAxe(s, who);
  const done = st.axes!.filter((a) => a.phase === 'done');
  if (done.length) {
    const n = done.reduce((v, a) => v + a.hit.length, 0);
    st.axes = st.axes!.filter((a) => a.phase !== 'done');
    if (!doc && n > 0) { st.rings = Math.min(m.maxRings, (st.rings ?? 0) + n); st.ringCool = s.time + RING.hold; applyRings(s, h, m, st.rings); }
    st.axeCuts = (st.axeCuts ?? 0) + n; st.axeBest = Math.max(st.axeBest ?? 0, n);
    keyedBuff(s, h, 'sgCatch', m.catchSec, [{ stat: 'attackDamage', op: 'mul', value: m.catchAttack }]);
    pushFx(s, { kind: 'catch', at: s.time, x: h.pos.x, y: h.pos.y, r: 60, uid: h.uid, k: n });
    addShake(s, 0.07); sound(s, 'swing', h.pos);
    if (!st.axes.length) st.axes = undefined;
  } else if (doc === 'fist') {
    keyedBuff(s, h, 'sgBare', 0.3, [{ stat: 'attackDamage', op: 'mul', value: FIST.attack }, { stat: 'attackCooldown', op: 'mul', value: FIST.cooldown }, { stat: 'moveSpeed', op: 'mul', value: BARE.move }]);
    if (h.hp < h.stats.maxHp) h.hp = Math.min(h.stats.maxHp, h.hp + h.stats.maxHp * FIST.mend * dt);
  } else keyedBuff(s, h, 'sgBare', 0.3, [{ stat: 'attackDamage', op: 'mul', value: BARE.attack }, { stat: 'moveSpeed', op: 'mul', value: BARE.move }]);
}

/* ───────────── 스킬 ───────────── */

/** 장작 패기: 시구르 앞을 내려찍는다. 도끼가 꽂혀 있으면 꽂힌 자리에서 얼음이 쪼개져 솟는다 */
export function chop(s: BattleState, ctx: BattleCtx, h: UnitState, e: Extract<Effect, { kind: 'chop' }>, who: MechanicOwner, scale: number): void {
  const out = axesOf(s, who).filter((a) => a.phase === 'set');
  let spots: Vec2[] = out.map((a) => ({ x: a.x, y: a.y }));
  if (!spots.length) {
    let near: UnitState | null = null, bd = (e.reach + 60) ** 2;
    for (const u of foesOf(s)) { const d = dist2(u.pos, h.pos); if (d < bd) { bd = d; near = u; } }
    const a = near ? Math.atan2(near.pos.y - h.pos.y, near.pos.x - h.pos.x) : h.facing, d = near ? Math.min(e.reach, Math.sqrt(bd)) : e.reach * 0.7;
    h.facing = a; spots = [{ x: h.pos.x + Math.cos(a) * d, y: h.pos.y + Math.sin(a) * d }];
  }
  const done = new Set<number>();
  for (const p of spots) {
    for (const u of foesOf(s)) {
      if (done.has(u.uid) || !within(u, p, e.radius)) continue;
      done.add(u.uid);
      // 이미 언 적은 장작처럼 쪼개진다
      const cold = s.time < u.slowUntil && u.slowFactor <= 0.05;
      damageUnit(s, ctx, u, e.damage * scale * growth(h) * (cold ? e.split : 1), h.uid, 8);
      if (out.length) freeze(s, u, e.freeze);
    }
    pushFx(s, { kind: 'chop', at: s.time, x: p.x, y: p.y, x2: h.pos.x, y2: h.pos.y, r: e.radius, k: out.length ? 1 : 0, uid: h.uid });
    sound(s, 'slam', p);
  }
  addShake(s, 0.12);
}
/** 나무 쓰러뜨리기: pos 에서 언 나무가 솟았다가 dir 쪽으로 쓰러진다. drop 이면 누른 곳이 나무 한가운데 (부관) */
export function treeFall(s: BattleState, pos: Vec2, dir: number, e: Extract<Effect, { kind: 'treeFall' }>, scale: number, who: MechanicOwner): void {
  const c = Math.cos(dir), n = Math.sin(dir), back = e.drop ? -e.length / 2 : 40, x = pos.x + c * back, y = pos.y + n * back;
  (s.trees ??= []).push({ who, x, y, dir, len: e.length, width: e.width, start: s.time, fall: s.time + e.delay, until: s.time + e.delay + e.duration, damage: e.damage * scale, stun: e.stun, slow: e.slow, hit: false });
  sound(s, 'toss', pos);
}
function updateTrees(s: BattleState, ctx: BattleCtx, who: MechanicOwner): void {
  if (!s.trees?.length) return;
  for (const t of s.trees) if (t.who === who) stepTree(s, ctx, t);
  s.trees = s.trees.filter((t) => s.time < t.until + 1);
}
/** 부관이 쓴 나무: 주력의 장치가 도끼가 아니어도 쓰러진다 */
export function updateLooseTrees(s: BattleState, ctx: BattleCtx): void {
  if (!s.trees?.length) return;
  for (const who of ['player', 'allyAI'] as const) if (!axeMech(s, who)) updateTrees(s, ctx, who);
}
function stepTree(s: BattleState, ctx: BattleCtx, t: NonNullable<BattleState['trees']>[number]): void {
  if (s.time < t.fall || s.time > t.until) return;
  const end = { x: t.x + Math.cos(t.dir) * t.len, y: t.y + Math.sin(t.dir) * t.len };
  const h = axeMech(s, t.who) ? heroUnit(s, t.who) : undefined;
  for (const u of foesOf(s)) {
    if (segDist2(u.pos, t, end) > (t.width / 2 + u.radius) ** 2) continue;
    if (!t.hit) { damageUnit(s, ctx, u, t.damage * growth(h), h?.uid ?? null, 6); freeze(s, u, t.stun); }
    else slow(s, u, isBoss(u) ? 1 - t.slow / 2 : 1 - t.slow, 0.4);
  }
  if (!t.hit) { t.hit = true; addShake(s, 0.18); sound(s, 'boomBig', { x: (t.x + end.x) / 2, y: (t.y + end.y) / 2 }); }
}
/** 나무꾼의 호통: 둘레의 적이 시구르를 노린다. 시구르는 잠깐 단단해진다 */
export function axeRoar(s: BattleState, h: UnitState, e: Extract<Effect, { kind: 'axeRoar' }>): void {
  for (const u of foesOf(s)) if (within(u, h.pos, e.radius) && !isFixed(u)) { taunt(s, u, h, isBoss(u) ? e.sec * 0.5 : e.sec); applyChill(s, u, 0.12); }
  keyedBuff(s, h, 'sgRoar', e.duration, [{ stat: 'damageTaken', op: 'mul', value: -e.guard }]);
  h.hp = Math.min(h.stats.maxHp, h.hp + h.stats.maxHp * e.heal);
  pushFx(s, { kind: 'roar', at: s.time, x: h.pos.x, y: h.pos.y, r: e.radius, uid: h.uid, k: e.duration });
  addShake(s, 0.08); sound(s, 'wave', h.pos);
}

/* ───────────── 궁극기 「천년목」 ───────────── */

/** 세 번 찍는 때 (시작부터) · 넘어가기 시작 · 땅에 닿음 */
export const TREE_CHOPS = [0.55, 1, 1.45] as const;
export const TREE_FALL = 1.65;
export const TREE_LAND = 2.55;
/** 쓰러진 줄기가 밑동부터 깨져 나가는 토막 수와 사이 */
export const TREE_BREAK = { n: 6, every: 0.18, from: 3.3 };

export function startGreatTree(s: BattleState, sp: Extract<UltSpecial, { kind: 'greatTree' }>, pos: Vec2, who: MechanicOwner): void {
  const h = heroUnit(s, who);
  if (!h) return;
  const dx = pos.x - h.pos.x, dy = pos.y - h.pos.y, dir = Math.hypot(dx, dy) > 5 ? Math.atan2(dy, dx) : h.facing;
  h.facing = dir;
  // 밑동은 시구르 바로 앞
  (s.ultRuns ??= []).push({ kind: 'greatTree', who, uid: h.uid, x: h.pos.x + Math.cos(dir) * 50, y: h.pos.y + Math.sin(dir) * 50, dir, start: s.time, until: s.time + TREE_BREAK.from + TREE_BREAK.n * TREE_BREAK.every + 1.2, n: 0, len: sp.length, width: sp.width, damage: sp.damage, freeze: sp.freeze, shard: sp.shard });
  sound(s, 'ult', h.pos);
}
export function stepGreatTree(s: BattleState, ctx: BattleCtx, r: TreeRun): boolean {
  const t = s.time - r.start, h = s.units.find((u) => u.uid === r.uid && u.hp > 0), c = Math.cos(r.dir), n = Math.sin(r.dir), k = growth(h);
  // n: 0~2 찍기 · 3 닿음 · 4~ 토막
  while (r.n < 3 && t >= TREE_CHOPS[r.n]) {
    r.n++;
    for (const u of foesOf(s)) if (within(u, r, 150)) { damageUnit(s, ctx, u, r.shard * 0.5 * k, r.uid, 6); slow(s, u, 0.5, 1); }
    addShake(s, 0.12 + r.n * 0.04); sound(s, 'slam', r);
  }
  if (r.n === 3 && t >= TREE_LAND) {
    r.n = 4;
    const end = { x: r.x + c * r.len, y: r.y + n * r.len };
    for (const u of foesOf(s)) if (segDist2(u.pos, r, end) <= (r.width / 2 + u.radius) ** 2) { damageUnit(s, ctx, u, r.damage * k, r.uid, 12); freeze(s, u, r.freeze); }
    addShake(s, 0.6); sound(s, 'boomBig', { x: r.x + c * r.len * 0.5, y: r.y + n * r.len * 0.5 });
  }
  while (r.n >= 4 && r.n < 4 + TREE_BREAK.n && t >= TREE_BREAK.from + (r.n - 4) * TREE_BREAK.every) {
    const d = (r.n - 4 + 0.5) / TREE_BREAK.n * r.len, p = { x: r.x + c * d, y: r.y + n * d };
    r.n++;
    for (const u of foesOf(s)) if (within(u, p, r.width * 0.9)) damageUnit(s, ctx, u, r.shard * k, r.uid, 8);
    addShake(s, 0.12); sound(s, 'boomSmall', p);
  }
  return s.time < r.until;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 되부르면 벨 수 있는 적의 수 */
export function recallCount(s: BattleState, m: AxeMech, h: UnitState, who: MechanicOwner): number {
  const got = new Set<number>();
  for (const a of axesOf(s, who)) for (const u of foesOf(s)) if (segDist2(u.pos, a, h.pos) <= (m.width + u.radius) ** 2) got.add(u.uid);
  return got.size;
}
export function planAxe(s: BattleState, who: MechanicOwner): boolean {
  const m = axeMech(s, who), h = heroUnit(s, who);
  if (!m || !h) return false;
  if (axeOut(s, who)) {
    if (!axeSet(s, who)) return false;
    const a = axesOf(s, who)[0], held = s.time - a.start, n = recallCount(s, m, h, who), doc = sgDocOf(s, who);
    // 뿌리내린 도끼·통나무 팔은 오래 둔다. 둘레에 적이 없으면 거둔다
    if (doc === 'root' || doc === 'fist') { const busy = foesOf(s).some((u) => within(u, a, doc === 'root' ? fieldRadius(s, m, who) : 400)); return !busy && held > 4 ? useAxe(s, a, who).ok : false; }
    return n >= 3 || (n >= 1 && held > 3) || held > 8 ? useAxe(s, a, who).ok : false;
  }
  if (mstate(s, who).charge < 1) return false;
  let best: Vec2 | null = null, bs = 0;
  const near = foesOf(s).filter((u) => dist2(u.pos, h.pos) <= m.maxDistance ** 2);
  for (const u of near) {
    // 무리 너머에 꽂을수록 돌아올 때 많이 벤다
    const d = Math.sqrt(dist2(u.pos, h.pos)), go = Math.min(m.maxDistance, d + 40), k = d > 1 ? go / d : 1, p = { x: h.pos.x + (u.pos.x - h.pos.x) * k, y: h.pos.y + (u.pos.y - h.pos.y) * k };
    const v = near.filter((o) => segDist2(o.pos, h.pos, p) <= (m.width + o.radius) ** 2).length + near.filter((o) => within(o, p, m.radius)).length;
    if (v > bs) { bs = v; best = p; }
  }
  return best && bs >= 2 ? useAxe(s, best, who).ok : false;
}
