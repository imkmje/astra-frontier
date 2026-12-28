/**
 * 5.190 폭풍족: 기원 특성 「정전기」 + 타마르(폭풍 항해사).
 * - 정전기: 병력이 움직인 거리만큼 전기가 쌓인다. 싸우는 동안에도 조금씩 찬다. 가득 차면 다음 공격이 곁의 적 둘에게 번개로 옮겨붙는다.
 * - 고유 장치 「바람 부르기」(windCall): 가장 가까운 내 병력에게서 누른 쪽으로 바람길이 열린다.
 *    · 안의 아군은 빨라지고 전기가 두 배로 쌓인다. 안의 적은 느려진다
 * - 패시브 「바람 냄새」: 번개가 옮겨붙을 때마다 장치가 조금 빨리 찬다.
 * - 교리 (패시브 대신): 맞바람 · 끝없는 순항 · 폭풍의 눈.
 * - 스킬: 작살 세례 · 돛 펴기 · 회오리. 궁극기 「폭풍 전선」.
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2, hookPull, knockBack } from './combat';
import { keyedBuff } from './fear';
import { addShake, sound } from './fx';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import { updateTrails } from './dash';
import { feedRods, updateRods } from './rod';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, ProjectileState, StormFx, StormWind, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type WindMech = Extract<CommanderMechanic, { type: 'windCall' }>;
type FrontRun = Extract<UltRun, { kind: 'stormFront' }>;

/** 가득 차기까지 움직일 거리 · 싸우고 있을 때 저절로 차기까지 걸리는 초 */
export const STATIC = { travel: 180, fightSec: 9, range: 140, targets: 2, pierce: 3,
  /** 움직이지 않는 시설(번개 기둥)은 싸우는 동안 이 초마다 가득 찬다 */ standSec: 3 };
/** 바람길이 병력 뒤로 뻗는 길이 */
export const WIND_BACK = 130;
/** 바람 냄새: 번개 한 번에 앞당겨지는 초 · 1초에 앞당길 수 있는 한도 */
export const SCENT = { sec: 0.4, perSec: 1.2 };
/** 맞바람 교리: 1초에 밀려나는 거리 */
export const GALE = { speed: 34 };
/** 끝없는 순항 교리 */
export const CRUISE = { extra: 8, attack: 0.15 };
/** 폭풍의 눈 교리 */
export const EYE = { radius: 210, guard: 0.22, dps: 24, rim: 70 };
const FX_LIFE = 3;

export type TmDoc = 'gale' | 'cruise' | 'eye';
const DOC_OF: Record<string, TmDoc> = { tm_docGale: 'gale', tm_docCruise: 'cruise', tm_docEye: 'eye' };
export const tmDocOf = (s: BattleState, who: MechanicOwner): TmDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'tamar' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure');
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.side === 'player' && u.hp > 0 && !isStructure(u));
const alliesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'player' && u.hp > 0 && !isStructure(u));
const foesOf = (s: BattleState): UnitState[] => s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
const tickNow = (t: number, every: number, dt: number): boolean => Math.floor(t / every + 1e-6) !== Math.floor((t - dt) / every + 1e-6);
export function pushStorm(s: BattleState, f: StormFx): void {
  const list = (s.stormFx ??= []);
  list.push(f);
  if (list.length > 90) list.shift();
}
function slow(s: BattleState, e: UnitState, amount: number, sec: number): void {
  if (e.stats.moveSpeed <= 0 || (e.slowFactor === 0 && e.slowUntil > s.time)) return; // 기절한 적의 기절을 늘리지 않는다
  const k = 1 - amount * (isBoss(e) ? 0.5 : 1);
  e.slowFactor = Math.min(e.slowUntil > s.time ? e.slowFactor : 1, k);
  e.slowUntil = Math.max(e.slowUntil, s.time + sec);
}
function stun(s: BattleState, e: UnitState, sec: number): void {
  if (isBoss(e) || e.stats.moveSpeed <= 0) { slow(s, e, 0.4, sec); return; }
  e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + sec);
  e.cooldown = Math.max(e.cooldown, sec); e.vel.x = 0; e.vel.y = 0;
}

/* ───────────── 정전기 ───────────── */

/** 한 틱: 움직인 만큼, 싸우는 동안에는 시간만큼 전기가 쌓인다 */
export function updateStatic(s: BattleState, dt: number): void {
  for (const u of s.units) {
    if (!u.stats.static || u.hp <= 0) continue;
    const was = u.voltPos;
    if (!was) { u.voltPos = { x: u.pos.x, y: u.pos.y }; continue; }
    const moved = Math.min(20, Math.hypot(u.pos.x - was.x, u.pos.y - was.y)); // 순간 이동은 세지 않는다
    was.x = u.pos.x; was.y = u.pos.y;
    if ((u.volt ?? 0) >= 1) continue;
    const gain = (moved / STATIC.travel + (u.targetUid !== null ? dt / (u.stats.moveSpeed > 0 ? STATIC.fightSec : STATIC.standSec) : 0)) * (s.time < (u.windUntil ?? 0) ? 2 : 1);
    u.volt = Math.min(1, (u.volt ?? 0) + gain);
  }
}
/** 이 공격에 번개가 실리나 (실으면 전기를 쓴다). 피해에 곱할 비율을 돌려준다 */
export function takeVolt(u: UnitState): number | undefined {
  if (!u.stats.static || (u.volt ?? 0) < 1) return undefined;
  u.volt = 0;
  return u.stats.static;
}
/** 맞은 자리에서 곁의 적에게 번개가 튄다 */
export function voltArc(s: BattleState, ctx: BattleCtx, by: UnitState | undefined, side: UnitState['side'], at: Vec2, hit: ReadonlySet<number>, damage: number): number {
  const near = s.units.filter((e) => e.side !== side && e.hp > 0 && !e.riftHeld && !hit.has(e.uid) && dist2(e.pos, at) <= (STATIC.range + e.radius) ** 2)
    .sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at) || a.uid - b.uid).slice(0, STATIC.targets);
  for (const e of near) {
    pushStorm(s, { kind: 'arc', x: at.x, y: at.y, x2: e.pos.x, y2: e.pos.y, at: s.time, r: e.radius });
    damageUnit(s, ctx, e, damage, by?.uid ?? null, STATIC.pierce);
  }
  if (near.length) {
    sound(s, 'zap', at);
    if (side === 'player' && s.rods) feedRods(s, at, near.length);
    if (by?.side === 'player' && by.controller) scent(s, by.controller as MechanicOwner);
  }
  return near.length;
}
/** 탄이 닿았을 때 (combat.ts impact) */
export function voltImpact(s: BattleState, ctx: BattleCtx, by: UnitState | undefined, p: ProjectileState): void {
  const share = p.volt!;
  p.volt = undefined;
  voltArc(s, ctx, by, p.side, p.target, new Set(p.targetUid !== null ? [p.targetUid] : []), p.damage * share);
}
function scent(s: BattleState, who: MechanicOwner): void {
  const m = mechanicOf(s, who);
  if (m?.type !== 'windCall' || tmDocOf(s, who)) return;
  const st = mstate(s, who), sec = Math.floor(s.time);
  if (st.scentSec !== sec) { st.scentSec = sec; st.scentGot = 0; }
  const give = Math.min(SCENT.sec, SCENT.perSec - (st.scentGot ?? 0));
  if (give <= 0 || st.charge >= 1) return;
  st.scentGot = (st.scentGot ?? 0) + give;
  st.charge = Math.min(1, st.charge + give / m.recharge);
}

/* ───────────── 바람 부르기 ───────────── */

export function windMech(s: BattleState, who: MechanicOwner): WindMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'windCall' ? m : null;
}
/** 바람길 안인가. 폭풍의 눈이면 둥근 안쪽 */
export function inWind(w: StormWind, p: Vec2, pad = 0): boolean {
  if (w.eye) return dist2(p, w) <= (w.half + pad) ** 2;
  const dx = p.x - w.x, dy = p.y - w.y, c = Math.cos(w.ang), n = Math.sin(w.ang), f = dx * c + dy * n;
  return f >= -pad && f <= w.len + pad && Math.abs(-dx * n + dy * c) <= w.half + pad;
}
/** 누른 쪽으로 열릴 바람길: 가장 가까운 내 병력 조금 뒤에서 시작한다. 병력이 없으면 null */
export function windFrom(s: BattleState, to: Vec2, who: MechanicOwner = 'player'): { x: number; y: number; ang: number } | null {
  let best: UnitState | null = null, bd = Infinity;
  for (const u of troops(s, who)) { const d = dist2(u.pos, to); if (d < bd) { bd = d; best = u; } }
  if (!best) return null;
  let ang = Math.atan2(to.y - best.pos.y, to.x - best.pos.x);
  if (bd < 50 * 50) { // 병력 바로 위를 누르면 가까운 적 쪽으로
    let foe: UnitState | null = null, fd = Infinity;
    for (const e of foesOf(s)) { const d = dist2(e.pos, best.pos); if (d < fd) { fd = d; foe = e; } }
    ang = foe ? Math.atan2(foe.pos.y - best.pos.y, foe.pos.x - best.pos.x) : 0;
  }
  return { x: best.pos.x - Math.cos(ang) * WIND_BACK, y: best.pos.y - Math.sin(ang) * WIND_BACK, ang };
}
export const windValid = (s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean => {
  const m = windMech(s, who);
  return !!m && mstate(s, who).charge >= 1 && troops(s, who).length > 0 && nearFriendly(s, ctx, pos, m.maxDistance, who);
};
export function callWind(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player', shown?: { x: number; y: number; ang: number }): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = windMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  const lane = shown ?? windFrom(s, pos, who); // shown: 조준할 때 보인 길 그대로
  if (!lane || !windValid(s, ctx, pos, who)) return { ok: false, reason: 'noTarget' };
  const doc = tmDocOf(s, who), until = s.time + m.duration + (doc === 'cruise' ? CRUISE.extra : 0);
  (s.winds ??= []).push(doc === 'eye'
    ? { id: s.nextId++, who, x: pos.x, y: pos.y, ang: 0, len: 0, half: EYE.radius, at: s.time, until, speed: m.speed, slow: m.slow, eye: true }
    : { id: s.nextId++, who, x: lane.x, y: lane.y, ang: lane.ang, len: m.length, half: m.width / 2, at: s.time, until, speed: m.speed, slow: m.slow, ...(doc === 'gale' ? { push: GALE.speed } : doc === 'cruise' ? { attack: CRUISE.attack } : {}) });
  st.charge = 0;
  st.windsCalled = (st.windsCalled ?? 0) + 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  sound(s, 'wave', pos);
  return { ok: true };
}

/** 한 틱 (mechanics, 장치가 없어도): 정전기 · 바람길 · 떨어지는 작살 · 회오리 · 그림 정리 */
export function updateStorm(s: BattleState, ctx: BattleCtx, dt: number): void {
  updateStatic(s, dt);
  updateRods(s, ctx, dt);
  updateTrails(s, ctx);
  if (s.winds?.length) {
    s.winds = s.winds.filter((w) => w.until > s.time);
    const beat = tickNow(s.time, 0.25, dt);
    for (const w of s.winds) {
      if (beat) {
        for (const u of alliesOf(s)) if (inWind(w, u.pos, u.radius)) {
          u.windUntil = s.time + 0.4;
          keyedBuff(s, u, 'tmWind', 0.6, [{ stat: 'moveSpeed', op: 'mul', value: w.speed }, ...(w.attack ? [{ stat: 'attackDamage' as const, op: 'mul' as const, value: w.attack }] : []), ...(w.eye ? [{ stat: 'damageTaken' as const, op: 'mul' as const, value: -EYE.guard }] : [])]);
        }
        for (const e of foesOf(s)) {
          if (w.eye) { // 눈 둘레의 바람벽: 가장자리의 적이 다치고 느려진다
            const d = Math.sqrt(dist2(e.pos, w));
            if (Math.abs(d - w.half) <= EYE.rim / 2 + e.radius) { damageUnit(s, ctx, e, EYE.dps * 0.25, null, 6); slow(s, e, w.slow, 0.5); }
          } else if (inWind(w, e.pos, e.radius)) slow(s, e, w.slow, 0.5);
        }
      }
      if (w.push && tickNow(s.time, 0.5, dt)) for (const e of foesOf(s)) if (inWind(w, e.pos, e.radius))
        shove(s, ctx, e, w.ang, w.push * 0.5);
    }
    if (!s.winds.length) s.winds = undefined;
  }
  if (s.harpoons?.length) {
    const rest: typeof s.harpoons = [];
    for (const h of s.harpoons) {
      if (h.at > s.time + 1e-6) { rest.push(h); continue; }
      for (const e of foesOf(s)) if (dist2(e.pos, h) <= (h.r + e.radius) ** 2) {
        damageUnit(s, ctx, e, h.damage, null, 8);
        if (e.hp > 0) hookPull(s, ctx, e, h.to, h.pull, 12);
      }
      addShake(s, 0.03); sound(s, 'slam', h);
    }
    s.harpoons = rest.length ? rest : undefined;
  }
  if (s.twisters?.length) {
    s.twisters = s.twisters.filter((t) => t.until > s.time);
    for (const t of s.twisters) {
      t.x += Math.cos(t.ang) * t.speed * dt; t.y += Math.sin(t.ang) * t.speed * dt;
      const beat = tickNow(s.time, 0.5, dt);
      for (const e of foesOf(s)) {
        if (dist2(e.pos, t) > (t.r + e.radius) ** 2) continue;
        if (!t.held.includes(e.uid)) {
          t.held.push(e.uid);
          if (light(e)) { stun(s, e, t.lift); e.lofted = { from: s.time, until: s.time + t.lift }; pushStorm(s, { kind: 'lift', x: e.pos.x, y: e.pos.y, at: s.time, r: e.radius, k: t.lift, uid: e.uid }); }
        }
        if (beat) { damageUnit(s, ctx, e, t.dps * 0.5, null, 6); slow(s, e, t.slow, 0.8); }
      }
    }
    if (!s.twisters.length) s.twisters = undefined;
  }
  if (s.stormFx?.length && s.time - s.stormFx[0].at > FX_LIFE) s.stormFx = s.stormFx.filter((f) => s.time - f.at <= FX_LIFE);
}
/** 바람에 뜨는 몸: 시설·보스·중장갑·붙박이가 아닌 것 */
const light = (e: UnitState): boolean => { const t = tagsOf(e); return e.stats.moveSpeed > 0 && !t.includes('boss') && !t.includes('structure') && !t.includes('heavy') && !t.includes('train'); };
/** 바람 부는 쪽으로 민다 */
function shove(s: BattleState, ctx: BattleCtx, e: UnitState, ang: number, dist: number): void {
  const at = e.leapAt, from = e.leapFrom;
  knockBack(s, ctx, e, { x: e.pos.x - Math.cos(ang) * 40, y: e.pos.y - Math.sin(ang) * 40 }, dist);
  if (dist < 30) { e.leapAt = at; e.leapFrom = from; } // 조금씩 밀릴 때는 뛰는 모양을 내지 않는다
}

/* ───────────── 스킬 ───────────── */

/** 작살이 꽂히는 자리: 둘레에 하나씩, 마지막이 가운데 */
export function harpoonSpots(at: Vec2, radius: number, count: number): Vec2[] {
  return Array.from({ length: count }, (_, i) => {
    if (i === count - 1) return { x: at.x, y: at.y };
    const a = (i / (count - 1)) * Math.PI * 2 + 0.6;
    return { x: at.x + Math.cos(a) * radius * 0.6, y: at.y + Math.sin(a) * radius * 0.6 };
  });
}
export function harpoonRain(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'harpoonRain' }>, scale = 1): void {
  harpoonSpots(at, e.radius, e.count).forEach((p, i) => {
    const land = s.time + 0.35 + i * 0.12;
    (s.harpoons ??= []).push({ x: p.x, y: p.y, r: e.radius * 0.5, at: land, damage: e.damage * scale, pull: e.pull, to: { x: at.x, y: at.y } });
    pushStorm(s, { kind: 'harpoon', x: p.x, y: p.y, x2: at.x, y2: at.y, at: land, r: e.radius * 0.5, k: i });
  });
}
/** 돛 펴기: 전기가 가득 차고 보호막을 두른다 */
export function sailUp(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'sailUp' }>, scale = 1): void {
  for (const u of alliesOf(s)) {
    if (dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue;
    if (u.stats.static) u.volt = 1;
    keyedBuff(s, u, 'tmSail', e.duration, [{ stat: 'maxShield', op: 'add', value: e.shield * scale }, { stat: 'attackCooldown', op: 'mul', value: -e.haste }]);
    u.shield = Math.min(u.stats.maxShield ?? 0, u.shield + e.shield * scale);
    pushStorm(s, { kind: 'charge', x: u.pos.x, y: u.pos.y, at: s.time, r: u.radius, uid: u.uid });
  }
  pushStorm(s, { kind: 'sail', x: at.x, y: at.y, at: s.time, r: e.radius });
  sound(s, 'upgrade', at);
}
/** 회오리: 가장 가까운 내 병력에게서 멀어지는 쪽으로 천천히 나아간다 */
export function twister(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'twister' }>, scale = 1): void {
  let best: UnitState | null = null, bd = Infinity;
  for (const u of alliesOf(s)) { const d = dist2(u.pos, at); if (d < bd) { bd = d; best = u; } }
  const ang = best && bd > 1 ? Math.atan2(at.y - best.pos.y, at.x - best.pos.x) : 0;
  (s.twisters ??= []).push({ id: s.nextId++, x: at.x, y: at.y, ang, speed: e.speed, r: e.radius, at: s.time, until: s.time + e.duration, dps: e.dps * scale, slow: e.slow, lift: e.lift, held: [] });
  sound(s, 'wave', at);
}

/* ───────────── 궁극기 폭풍 전선 ───────────── */

/** 누른 곳을 가운데로 지나가는 넓은 폭풍 벽. 내 병력 쪽에서 적 쪽으로 훑는다 */
export function startStormFront(s: BattleState, sp: Extract<UltSpecial, { kind: 'stormFront' }>, pos: Vec2, who: MechanicOwner): void {
  const lane = windFrom(s, pos, who), ang = lane?.ang ?? 0;
  (s.ultRuns ??= []).push({
    kind: 'stormFront', who, x: pos.x - Math.cos(ang) * sp.reach * 0.5, y: pos.y - Math.sin(ang) * sp.reach * 0.5, ang, gone: 0, reach: sp.reach, half: sp.width / 2,
    start: s.time, until: s.time + sp.reach / sp.speed, speed: sp.speed, damage: sp.damage, push: sp.push, stun: sp.stun, bolt: sp.bolt, next: s.time + 0.5, hit: [], n: 0,
  });
  addShake(s, 0.12); sound(s, 'ult', pos);
}
export function stepStormFront(s: BattleState, ctx: BattleCtx, r: FrontRun): boolean {
  const c = Math.cos(r.ang), n = Math.sin(r.ang), was = r.gone;
  r.gone = Math.min(r.reach, r.speed * (s.time - r.start));
  const place = (p: Vec2) => { const dx = p.x - r.x, dy = p.y - r.y; return { f: dx * c + dy * n, l: Math.abs(-dx * n + dy * c) }; };
  for (const e of foesOf(s)) {
    if (r.hit.includes(e.uid)) continue;
    const q = place(e.pos);
    if (q.l > r.half + e.radius || q.f < was - 40 - e.radius || q.f > r.gone + e.radius) continue;
    r.hit.push(e.uid);
    damageUnit(s, ctx, e, r.damage, null, 10);
    if (e.hp > 0) { shove(s, ctx, e, r.ang, r.push); stun(s, e, r.stun); }
  }
  for (const u of alliesOf(s)) {
    const q = place(u.pos);
    if (q.l > r.half || q.f < was || q.f > r.gone) continue;
    if (u.stats.static) u.volt = 1;
    keyedBuff(s, u, 'tmFront', 10, [{ stat: 'moveSpeed', op: 'mul', value: 0.25 }, { stat: 'attackCooldown', op: 'mul', value: -0.15 }]);
  }
  // 벼락: 지나온 띠 안에서 가장 튼튼한 적에게
  if (s.time + 1e-6 >= r.next) {
    r.next += 0.4; r.n++;
    let best: UnitState | null = null;
    for (const e of foesOf(s)) { const q = place(e.pos); if (q.l <= r.half + 40 && q.f >= r.gone - 420 && q.f <= r.gone + 60 && (!best || e.hp > best.hp)) best = e; }
    if (best) {
      pushStorm(s, { kind: 'bolt', x: best.pos.x, y: best.pos.y, at: s.time, r: 46, k: r.n });
      damageUnit(s, ctx, best, r.bolt, null, 12); sound(s, 'zap', best.pos); addShake(s, 0.05);
    }
  }
  return r.gone < r.reach;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 병력 넷이 모였고 싸움이 가까우면 적 쪽으로, 멀면 가는 쪽으로 바람을 연다 */
export function planWind(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = windMech(s, who);
  if (!m || mstate(s, who).charge < 1 || s.winds?.some((w) => w.who === who)) return false;
  const mine = troops(s, who);
  if (mine.length < 4) return false;
  let best: { u: UnitState; e: UnitState } | null = null, bd = 420 * 420;
  for (const u of mine) for (const e of foesOf(s)) { const d = dist2(u.pos, e.pos); if (d < bd) { bd = d; best = { u, e }; } }
  if (!best || mine.filter((u) => dist2(u.pos, best!.u.pos) <= 220 ** 2).length < 3) return false;
  return callWind(s, ctx, tmDocOf(s, who) === 'eye' ? best.u.pos : best.e.pos, who).ok;
}
