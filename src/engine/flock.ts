/**
 * 5.110 누비 (공생 · 홀씨 배달부).
 * - 고유 장치 「홀씨 떼」(sporeFlock): 살아 있는 빛 홀씨 떼 하나가 늘 전장에 떠 있다. 지도를 누르면 그곳으로 날아간다.
 *    · 적 위에서는 둘레의 적을 깎으며 꽃가루를 모은다 (준 피해만큼, capacity 까지)
 *    · 적이 없는 아군 곁에서는 꽃가루를 풀어 다친 아군을 고친다
 *    · 꽃가루가 가득 찬 채로 불려 온 떼는 닿는 순간 한꺼번에 쏟아져 크게 고치고 공격력을 올린다
 * - 패시브 「받는 이 표시」: 홀씨가 묻은 적은 받는 피해가 는다.
 * - 교리 (패시브 대신): 두 갈래 배달 · 남기고 가는 씨앗 · 빠른 등기.
 * - 스킬: 씨앗 소포 · 순풍 · 재채기 가루. 궁극기 「하늘 가득한 답장」.
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { keyedBuff } from './fear';
import { addShake, emit, sound } from './fx';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import { dazeUnit } from './rift';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, SporeFlock, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type FlockMech = Extract<CommanderMechanic, { type: 'sporeFlock' }>;
type ReplyRun = Extract<UltRun, { kind: 'replySky' }>;

/** 받는 이 표시 */
export const MARK = { taken: 0.08, sec: 3 };
/** 두 갈래 배달: 한 떼의 세기 · 담는 양 */
export const TWIN = { power: 0.68, cap: 0.6 };
/** 남기고 가는 씨앗 */
export const LEFT_SEED = { fuse: 1.2, damage: 90, radius: 80 };
/** 빠른 등기: 빠르기 · 지나가며 주는 피해 */
export const EXPRESS = { speed: 1.6, damage: 60 };
/** 이만큼은 날아와야 배달로 친다 */
export const MIN_TRIP = 110;
/** 순풍을 받은 떼가 더 모으는 배율 */
export const WIND_GATHER = 1;
/** 다시 부르기까지 */
const RESEND = 0.6;
const FX_LIFE = 3, STEP = 0.5;

export type NbDoc = 'twin' | 'seed' | 'express';
const DOC_OF: Record<string, NbDoc> = { nb_docTwin: 'twin', nb_docSeed: 'seed', nb_docExpress: 'express' };
export const nbDocOf = (s: BattleState, who: MechanicOwner): NbDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'nubi' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function flockMech(s: BattleState, who: MechanicOwner): FlockMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'sporeFlock' ? m : null;
}
export const flocksOf = (s: BattleState, who: MechanicOwner = 'player'): SporeFlock[] => (s.flocks ?? []).filter((f) => f.who === who);
/** 가장 많이 모은 떼가 찬 정도 0~1 */
export const flockFill = (s: BattleState, who: MechanicOwner = 'player'): number => flocksOf(s, who).reduce((a, f) => Math.max(a, f.pollen / f.cap), 0);

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure');
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.side === 'player' && u.hp > 0 && !isStructure(u));
const alliesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'player' && u.hp > 0 && !isStructure(u));
const foesOf = (s: BattleState): UnitState[] => s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
const within = (u: UnitState, p: Vec2, r: number): boolean => dist2(u.pos, p) <= (r + u.radius) ** 2;
const tickNow = (t: number, every: number, dt: number): boolean => Math.floor(t / every + 1e-6) !== Math.floor((t - dt) / every + 1e-6);
/** 고치고, 실제로 찬 만큼을 돌려준다 */
const heal = (u: UnitState, n: number): number => { const h = u.hp; u.hp = Math.min(u.stats.maxHp, u.hp + n); return u.hp - h; };
const slow = (s: BattleState, e: UnitState, factor: number, sec: number): void => {
  if (e.stats.moveSpeed <= 0 || (e.slowFactor === 0 && e.slowUntil > s.time)) return; // 기절한 적의 기절을 늘리지 않는다
  e.slowFactor = Math.min(e.slowUntil > s.time ? e.slowFactor : 1, factor); e.slowUntil = Math.max(e.slowUntil, s.time + sec);
};
function pushFx(s: BattleState, f: NonNullable<BattleState['sporeFx']>[number]): void {
  const list = (s.sporeFx ??= []);
  list.push(f);
  if (list.length > 60) list.shift();
}

/* ───────────── 홀씨 떼 ───────────── */

/** 떼가 없으면 병력 곁에 띄운다 */
function ensureFlocks(s: BattleState, ctx: BattleCtx, m: FlockMech, who: MechanicOwner): void {
  const twin = nbDocOf(s, who) === 'twin', want = twin ? 2 : 1, have = flocksOf(s, who);
  if (have.length >= want) return;
  const mine = troops(s, who), base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos;
  const at = mine.length ? { x: mine.reduce((a, u) => a + u.pos.x, 0) / mine.length, y: mine.reduce((a, u) => a + u.pos.y, 0) / mine.length } : base;
  if (!at) return;
  for (let i = have.length; i < want; i++) {
    const p = { x: at.x + 40, y: at.y + (twin ? (i ? 45 : -45) : 0) };
    (s.flocks ??= []).push({ id: s.nextId++, who, x: p.x, y: p.y, tx: p.x, ty: p.y, sx: p.x, sy: p.y, moving: false, pollen: 0, cap: m.capacity * (twin ? TWIN.cap : 1), power: twin ? TWIN.power : 1, r: m.radius, sentAt: -9, at: s.time });
  }
}

export const flockValid = (s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean => {
  const m = flockMech(s, who);
  return !!m && pos.x >= 0 && pos.y >= 0 && pos.x <= ctx.mission.map.width && pos.y <= ctx.mission.map.height && nearFriendly(s, ctx, pos, m.maxDistance, who);
};

/** 떼를 보낸다. 두 갈래 배달이면 번갈아 간다 */
export function sendFlock(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = flockMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  ensureFlocks(s, ctx, m, who);
  const f = flocksOf(s, who).sort((a, b) => a.sentAt - b.sentAt || a.id - b.id)[0];
  if (!f || s.time - f.sentAt < RESEND) return { ok: false, reason: 'charge' };
  if (!flockValid(s, ctx, pos, who)) return { ok: false, reason: 'noTarget' };
  f.tx = pos.x; f.ty = pos.y; f.sx = f.x; f.sy = f.y; f.moving = true; f.sentAt = s.time; f.passed = [];
  const st = mstate(s, who);
  st.flocksSent = (st.flocksSent ?? 0) + 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  sound(s, 'wave', pos);
  return { ok: true };
}

/** 가득 찬 채로 아군에게 닿았다: 한꺼번에 쏟아진다 */
function deliver(s: BattleState, m: FlockMech, f: SporeFlock): void {
  const got = alliesOf(s).filter((u) => within(u, f, f.r));
  if (!got.length) return;
  for (const u of got) {
    heal(u, u.stats.maxHp * m.burstHeal * f.power);
    keyedBuff(s, u, 'nbGift', m.burstSec, [{ stat: 'attackDamage', op: 'mul', value: m.burstAttack }]);
    pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'gift', r: u.radius, k: 1, uid: u.uid });
  }
  f.pollen = 0;
  const st = mstate(s, f.who);
  st.deliveries = (st.deliveries ?? 0) + 1;
  pushFx(s, { x: f.x, y: f.y, at: s.time, kind: 'deliver', r: f.r, k: 1 });
  sound(s, 'upgrade', f);
}

/** 고유 장치 한 틱 (mechanics) */
export function updateFlock(s: BattleState, ctx: BattleCtx, m: FlockMech, dt: number, who: MechanicOwner): void {
  ensureFlocks(s, ctx, m, who);
  const doc = nbDocOf(s, who), beat = tickNow(s.time, STEP, dt), foes = foesOf(s);
  for (const f of flocksOf(s, who)) {
    const wind = (f.windUntil ?? -1) > s.time;
    if (f.moving) {
      const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy), go = m.speed * (doc === 'express' ? EXPRESS.speed : 1) * (wind ? 1.4 : 1) * dt;
      if (d <= go) { f.x = f.tx; f.y = f.ty; f.moving = false; } else { f.x += dx / d * go; f.y += dy / d * go; }
      if (doc === 'express') for (const e of foes) if (!f.passed?.includes(e.uid) && within(e, f, f.r * 0.6)) {
        (f.passed ??= []).push(e.uid); damageUnit(s, ctx, e, EXPRESS.damage, null, 9);
        pushFx(s, { x: e.pos.x, y: e.pos.y, at: s.time, kind: 'pass', r: e.radius, k: 1 });
      }
      if (!f.moving && f.pollen >= f.cap - 1e-6 && Math.hypot(f.x - f.sx, f.y - f.sy) >= MIN_TRIP) deliver(s, m, f);
    }
    // 남기고 가는 씨앗: 떼 안에 있던 적이 쓰러졌다
    if (doc === 'seed' && f.near?.length) {
      for (const q of f.near) if (!foes.some((e) => e.uid === q.uid)) (s.podSeeds ??= []).push({ x: q.x, y: q.y, at: s.time + LEFT_SEED.fuse, r: LEFT_SEED.radius, damage: LEFT_SEED.damage, born: s.time });
      f.near = undefined;
    }
    const over = foes.filter((e) => within(e, f, f.r));
    if (beat) {
      if (over.length) for (const e of over) {
        const h = e.hp + (e.shield ?? 0);
        damageUnit(s, ctx, e, m.dps * STEP * f.power, null, 9);
        const dealt = Math.max(0, h - Math.max(0, e.hp) - (e.shield ?? 0));
        f.pollen = Math.min(f.cap, f.pollen + dealt * (wind ? 1 + WIND_GATHER : 1));
        slow(s, e, isBoss(e) ? 1 - m.slow / 2 : 1 - m.slow, STEP + 0.3);
        if (!doc) keyedBuff(s, e, 'nbMark', MARK.sec, [{ stat: 'damageTaken', op: 'mul', value: MARK.taken }]);
      } else if (f.pollen > 0 && !f.moving) {
        const hurt = alliesOf(s).filter((u) => u.hp < u.stats.maxHp - 0.5 && within(u, f, f.r)).sort((a, b) => a.hp / a.stats.maxHp - b.hp / b.stats.maxHp || a.uid - b.uid);
        let pool = Math.min(f.pollen, m.heal * STEP);
        for (const u of hurt) {
          if (pool <= 0) break;
          const n = heal(u, Math.min(pool, u.stats.maxHp * 0.06)); pool -= n; f.pollen -= n; f.giveAt = s.time;
        }
      }
    }
    if (doc === 'seed') f.near = over.filter((e) => e.hp > 0).map((e) => ({ uid: e.uid, x: e.pos.x, y: e.pos.y }));
    if (over.length) f.eatAt = s.time;
  }
}

/** 한 틱 (mechanics, 장치가 없어도): 떨어지는 소포 · 싹 · 재채기 · 그림 정리 */
export function updateSpores(s: BattleState, ctx: BattleCtx, dt: number): void {
  if (s.podSeeds?.length) {
    const rest: typeof s.podSeeds = [];
    for (const p of s.podSeeds) {
      if (p.at > s.time + 1e-6) { rest.push(p); continue; }
      for (const e of foesOf(s)) if (within(e, p, p.r)) damageUnit(s, ctx, e, p.damage, null, 8);
      pushFx(s, { x: p.x, y: p.y, at: s.time, kind: p.sprout ? 'pod' : 'seed', r: p.r, k: 1 });
      if (p.sprout) (s.sprouts ??= []).push({ x: p.x, y: p.y, r: p.r, at: s.time, until: s.time + p.sprout.duration, dps: p.sprout.dps, slow: p.sprout.slow });
      addShake(s, p.sprout ? 0.08 : 0.03); sound(s, 'slam', p);
    }
    s.podSeeds = rest.length ? rest : undefined;
  }
  if (s.sprouts?.length) {
    s.sprouts = s.sprouts.filter((z) => z.until > s.time);
    if (tickNow(s.time, STEP, dt)) for (const z of s.sprouts) for (const e of foesOf(s)) if (within(e, z, z.r)) { damageUnit(s, ctx, e, z.dps * STEP, null, 9); slow(s, e, isBoss(e) ? 1 - z.slow / 2 : 1 - z.slow, STEP + 0.3); }
    if (!s.sprouts.length) s.sprouts = undefined;
  }
  if (s.sneezes?.length) {
    const rest: typeof s.sneezes = [];
    for (const z of s.sneezes) {
      const e = s.units.find((u) => u.uid === z.uid);
      if (!e || e.hp <= 0) continue;
      if (z.next <= s.time + 1e-6) {
        damageUnit(s, ctx, e, z.damage, null, 9);
        if (e.hp > 0) { if (isBoss(e)) slow(s, e, 0.7, z.stun * 2); else dazeUnit(s, e, z.stun); }
        pushFx(s, { x: e.pos.x, y: e.pos.y, at: s.time, kind: 'sneeze', r: e.radius, k: 1, uid: e.uid });
        z.left--; z.next += z.every;
      }
      if (z.left > 0) rest.push(z);
    }
    s.sneezes = rest.length ? rest : undefined;
  }
  if (s.sporeFx?.length && s.time - s.sporeFx[0].at > FX_LIFE) s.sporeFx = s.sporeFx.filter((f) => s.time - f.at <= FX_LIFE);
}

/* ───────────── 스킬 ───────────── */

export function podDrop(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'podDrop' }>, scale = 1): void {
  (s.podSeeds ??= []).push({ x: at.x, y: at.y, at: s.time + 0.6, born: s.time, r: e.radius, damage: e.damage * scale, sprout: { duration: e.duration, dps: e.dps * scale, slow: e.slow } });
}
/** 순풍: 아군이 빨라지고, 그 바람을 탄 홀씨 떼는 두 배로 모은다 */
export function tailwind(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'tailwind' }>): void {
  for (const u of alliesOf(s)) if (within(u, at, e.radius)) {
    keyedBuff(s, u, 'nbWind', e.duration, [{ stat: 'moveSpeed', op: 'mul', value: e.speed }, { stat: 'attackCooldown', op: 'mul', value: -e.haste }]);
    pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'breeze', r: u.radius, k: 1, uid: u.uid });
  }
  for (const f of s.flocks ?? []) f.windUntil = s.time + e.duration;
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'wind', r: e.radius, k: 1 });
  sound(s, 'wave', at);
}
export function sneezeDust(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'sneeze' }>, scale = 1): void {
  for (const f of foesOf(s)) {
    if (!within(f, at, e.radius)) continue;
    const have = s.sneezes?.find((z) => z.uid === f.uid);
    if (have) { have.left = e.times; continue; }
    (s.sneezes ??= []).push({ uid: f.uid, next: s.time + 0.3, left: e.times, every: e.every, stun: e.stun, damage: e.damage * scale });
  }
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'dust', r: e.radius, k: 1 });
  sound(s, 'wave', at);
}

/* ───────────── 궁극기 하늘 가득한 답장 ───────────── */

export function startReplySky(s: BattleState, sp: Extract<UltSpecial, { kind: 'replySky' }>, pos: Vec2, who: MechanicOwner): void {
  (s.ultRuns ??= []).push({ kind: 'replySky', who, x: pos.x, y: pos.y, r: sp.radius, start: s.time, until: s.time + sp.duration, next: s.time + STEP, dps: sp.dps, heal: sp.heal, burst: sp.burst });
  addShake(s, 0.08); sound(s, 'ult', pos);
}
export function stepReplySky(s: BattleState, ctx: BattleCtx, r: ReplyRun): boolean {
  const inside = () => foesOf(s).filter((e) => within(e, r, r.r));
  if (s.time + 1e-6 >= r.next) {
    r.next += STEP;
    for (const e of inside()) { damageUnit(s, ctx, e, r.dps * STEP, null, 9); slow(s, e, isBoss(e) ? 0.85 : 0.7, STEP + 0.3); }
    for (const u of alliesOf(s)) heal(u, u.stats.maxHp * r.heal * STEP);
  }
  if (s.time < r.until) return true;
  for (const e of inside()) damageUnit(s, ctx, e, r.burst, null, 10);
  for (const f of flocksOf(s, r.who)) f.pollen = f.cap;
  pushFx(s, { x: r.x, y: r.y, at: s.time, kind: 'bloom', r: r.r, k: 1 });
  emit(s, 'spark', r, '#ffd9c8', { count: 26, speed: 220, life: 0.8, size: 3 });
  addShake(s, 0.18); sound(s, 'slam', r);
  return false;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 가득 차면 다친 아군이 많은 곳으로, 아니면 가까운 적 무리 위로 */
export function planFlock(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = flockMech(s, who);
  if (!m) return false;
  const mine = troops(s, who), f = flocksOf(s, who).sort((a, b) => a.sentAt - b.sentAt || a.id - b.id)[0];
  if (!f || f.moving || s.time - f.sentAt < 1.5 || mine.length < 2) return false;
  const count = <T extends { pos: Vec2 }>(list: T[], p: Vec2, r: number) => list.filter((q) => dist2(q.pos, p) <= r * r).length;
  if (f.pollen >= f.cap - 1e-6) {
    const hurt = mine.filter((u) => dist2(u.pos, f) >= (MIN_TRIP + 10) ** 2);
    let best: UnitState | null = null, bs = 0;
    for (const u of hurt) { const n = mine.filter((q) => dist2(q.pos, u.pos) <= f.r ** 2).reduce((a, q) => a + 0.35 + (1 - q.hp / q.stats.maxHp), 0); if (n > bs) { bs = n; best = u; } }
    if (best && bs >= 0.7) return sendFlock(s, ctx, best.pos, who).ok;
    return false;
  }
  const foes = foesOf(s).filter((e) => mine.some((u) => dist2(u.pos, e.pos) <= 420 ** 2));
  let best: UnitState | null = null, bs = 0;
  for (const e of foes) { const n = count(foes, e.pos, f.r) + (isBoss(e) ? 2 : 0); if (n > bs) { bs = n; best = e; } }
  if (!best || (dist2(best.pos, f) <= (f.r * 0.6) ** 2)) return false;
  if (count(foes, f, f.r) >= bs) return false;
  return sendFlock(s, ctx, best.pos, who).ok;
}
