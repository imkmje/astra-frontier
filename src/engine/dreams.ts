/**
 * 5.104 레테 (잔향 · 꿈지기).
 * - 고유 장치 「자장가」(lullaby): recharge 초마다 자장가가 하나, maxCharges 개까지. 버튼을 누르고 내 병력 곁의 땅을 누르면
 *   그 자리(radius)에 song 초 동안 자장가가 흐른다. 자장가 안에 DROWSE 초 머문 적은 sleep 초 동안 잠든다.
 *    · 잠든 적은 움직이지도 쏘지도 않는다. 곧바로 맞은 피해가 최대 체력의 WAKE 를 넘으면 깬다
 *    · 보스와 길을 따라가는 적은 잠들지 않고 '선잠'에 든다: 느려지고, 꿈에는 이어진다(메아리는 절반)
 *    · 깨어난 적은 GUARD 초 동안 다시 잠들지 않는다 (끝없이 묶어 두지 못하게)
 * - 패시브 「이어진 꿈」: 잠든 적 하나가 맞으면 다른 잠든 적(가까운 LINK_MAX 기까지)도 그 피해의 LINK 만큼 다친다. 이 피해로는 깨지 않는다.
 * - 교리 (패시브 대신): 깊은 잠 · 옮는 잠 · 가위눌림.
 * - 스킬: 속삭임 · 꿈 찢기 · 단잠. 궁극기 「아무도 깨지 않는 밤」.
 * 무작위를 쓰지 않는다. 잠은 적에게 붙는 상태(UnitState.dream)라, 부관이나 컴퓨터 아군이 걸어도 같은 규칙으로 돈다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageArea, damageUnit, dist2 } from './combat';
import { addTakenBuff, applyFear, fearKind } from './fear';
import { addShake, emit, sound } from './fx';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, MechanicState, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type DreamMech = Extract<CommanderMechanic, { type: 'lullaby' }>;
type NightRun = Extract<UltRun, { kind: 'longNight' }>;

export const MOON = '#b8c4ff';
export const PALE = '#eef0ff';
/** 자장가 안에서 이만큼 머물면 잠든다 */
export const DROWSE = 1;
/** 곧바로 맞은 피해가 최대 체력의 이만큼이면 깬다 */
export const WAKE = 0.3;
/** 깨어난 뒤 다시 잠들지 않는 시간 */
export const GUARD = 4;
/** 선잠: 느려지는 정도 · 메아리 배율 */
export const DOZE = { slow: 0.5, echo: 0.5 };
/** 이어진 꿈 */
export const LINK = 0.35;
export const LINK_MAX = 8;
/** 깊은 잠 교리: 맞아도 깨지 않고, 더 아프게 맞는다 */
export const DEEP_TAKEN = 0.25;
/** 옮는 잠 교리: 잠든 적이 쓰러지면 둘레의 깬 적에게 */
export const SPREAD = { radius: 210, n: 2, sec: 4 };
/** 가위눌림 교리: 깨는 순간 최대 체력 비례 피해와 공포 */
export const NIGHTMARE = { hp: 0.14, cap: 320, fear: 2.5 };
const TICK = 0.25;
const FX_LIFE = 3;

export type LtDoc = 'deep' | 'spread' | 'mare';
const DOC_OF: Record<string, LtDoc> = { lt_docDeep: 'deep', lt_docSpread: 'spread', lt_docMare: 'mare' };
export const ltDocOf = (s: BattleState, who: MechanicOwner): LtDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'lethe' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
/** 이어진 꿈이 도는가: 레테가 주력이거나 컴퓨터 아군일 때 (교리를 고르면 그 교리가 대신한다) */
const linkOn = (s: BattleState, who: MechanicOwner): boolean => ltDocOf(s, who) === null && mechanicOf(s, who)?.type === 'lullaby';

export function dreamMech(s: BattleState, who: MechanicOwner): DreamMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'lullaby' ? m : null;
}
export const songCharges = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).songCharges ?? 0;
export const dreaming = (u: UnitState): boolean => u.dream !== undefined && u.hp > 0;
/** 지금 잠들었거나 선잠에 든 적 */
export const sleepers = (s: BattleState): UnitState[] => (s.dreamOn ? s.units.filter(dreaming) : []);

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure');
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.hp > 0 && !isStructure(u));
const foesOf = (s: BattleState): UnitState[] => s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
const tickNow = (s: BattleState, every: number, dt: number): boolean => Math.floor(s.time / every) !== Math.floor((s.time - dt) / every);
function pushFx(s: BattleState, f: NonNullable<BattleState['dreamFx']>[number]): void {
  const list = (s.dreamFx ??= []);
  list.push(f);
  if (list.length > 96) list.shift();
}

/* ───────────── 재우기 · 깨우기 ───────────── */

/** 재운다. 돌려주는 값: 새로 잠들었는가. force: 방금 깬 적도 재운다 (궁극기) */
export function sleepUnit(s: BattleState, u: UnitState, sec: number, who: MechanicOwner, force = false): boolean {
  const kind = u.side === 'enemy' && !u.riftHeld ? fearKind(u) : null;
  if (!kind || sec <= 0) return false;
  if (u.dream) { u.dream.until = Math.max(u.dream.until, s.time + sec); return false; }
  if (!force && (u.dreamGuard ?? 0) > s.time) return false;
  s.dreamOn = true;
  u.dream = { from: s.time, until: s.time + sec, who, hurt: 0, doze: kind === 'slow' };
  u.drowsy = undefined;
  if (kind !== 'slow') { u.vel.x = 0; u.vel.y = 0; u.targetUid = null; u.chaseUid = null; }
  hold(s, u);
  if (ltDocOf(s, who) === 'deep') addTakenBuff(s, u, 'ltDeep', sec, DEEP_TAKEN);
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'sleep', r: u.radius });
  if (who === 'player') { const st = mstate(s, who); st.slept = (st.slept ?? 0) + 1; }
  return true;
}
/** 잠든 동안 매 틱 묶어 둔다 */
function hold(s: BattleState, u: UnitState): void {
  const slow = u.dream!.doze ? DOZE.slow : 0;
  if (!(s.time < u.slowUntil && u.slowFactor <= slow)) { u.slowFactor = slow; u.slowUntil = s.time + 0.12; }
  else if (u.slowFactor === slow) u.slowUntil = Math.max(u.slowUntil, s.time + 0.12);
  if (!u.dream!.doze) u.cooldown = Math.max(u.cooldown, 0.12);
}
function wake(s: BattleState, ctx: BattleCtx, u: UnitState): void {
  const d = u.dream;
  if (!d) return;
  u.dream = undefined;
  u.dreamGuard = s.time + GUARD;
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'wake', r: u.radius });
  if (ltDocOf(s, d.who) === 'mare' && u.hp > 0) {
    if (!d.doze) applyFear(s, u, nearestOf(s, u.pos), NIGHTMARE.fear);
    pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'mare', r: 50 });
    damageUnit(s, ctx, u, Math.min(NIGHTMARE.cap, u.stats.maxHp * NIGHTMARE.hp) * (isBoss(u) ? 0.5 : 1), null, 999);
  }
}
function nearestOf(s: BattleState, at: Vec2): Vec2 {
  let best: Vec2 = { x: at.x + 1, y: at.y }, bd = Infinity;
  for (const u of s.units) if (u.side === 'player' && u.hp > 0) { const d = dist2(u.pos, at); if (d < bd) { bd = d; best = u.pos; } }
  return best;
}

let echoing = false;
/** combat.damageUnit: 잠든 적이 실제로 dmg 만큼 다치기 직전. 깨울지 보고, 꿈으로 이어진 다른 적에게 메아리를 보낸다 */
export function dreamStruck(s: BattleState, ctx: BattleCtx, u: UnitState, dmg: number): void {
  const d = u.dream;
  if (!d) return;
  if (echoing) { if (u.hp - dmg <= 0) spreadSleep(s, u); return; }
  const real = Math.min(dmg, u.hp), night = s.ultRuns?.find((r): r is NightRun => r.kind === 'longNight' && dist2(r, u.pos) <= r.reach * r.reach);
  const k = Math.max(linkOn(s, d.who) ? LINK : 0, night ? night.echo : 0);
  if (k > 0 && real >= 1) {
    const others = sleepers(s).filter((e) => e !== u).sort((a, b) => dist2(a.pos, u.pos) - dist2(b.pos, u.pos)).slice(0, LINK_MAX);
    echoing = true;
    try {
      for (const e of others) {
        damageUnit(s, ctx, e, real * k * (e.dream!.doze ? DOZE.echo : 1), null, 999);
        const last = s.dreamFx?.[s.dreamFx.length - 1];
        // 그림은 드문드문: 같은 순간에 줄이 쏟아지지 않게
        if ((e.dreamEchoAt ?? 0) <= s.time && (!last || last.at !== s.time || s.dreamFx!.length < 60)) { e.dreamEchoAt = s.time + 0.35; pushFx(s, { x: u.pos.x, y: u.pos.y, tx: e.pos.x, ty: e.pos.y, at: s.time, kind: 'echo', r: e.radius }); }
      }
    } finally { echoing = false; }
  }
  if (u.hp - dmg <= 0) { spreadSleep(s, u); return; }
  if (d.doze || night || ltDocOf(s, d.who) === 'deep') return;
  d.hurt += dmg;
  if (d.hurt >= u.stats.maxHp * WAKE) d.until = s.time; // 이번 틱에 깬다 (updateDreams)
}
/** 「옮는 잠」: 잠든 적이 쓰러지면 가까운 깬 적 둘에게 잠이 옮는다 */
function spreadSleep(s: BattleState, u: UnitState): void {
  const who = u.dream!.who;
  if (ltDocOf(s, who) !== 'spread') return;
  const near = foesOf(s).filter((e) => e !== u && !e.dream && (e.dreamGuard ?? 0) <= s.time && fearKind(e) === 'fear' && dist2(e.pos, u.pos) <= SPREAD.radius ** 2)
    .sort((a, b) => dist2(a.pos, u.pos) - dist2(b.pos, u.pos)).slice(0, SPREAD.n);
  for (const e of near) if (sleepUnit(s, e, SPREAD.sec, who)) pushFx(s, { x: u.pos.x, y: u.pos.y, tx: e.pos.x, ty: e.pos.y, at: s.time, kind: 'echo', r: e.radius });
}
/** combat: 잠든 적을 더 아프게 치는 병력 (실 잣는 이) */
export function dreamBonus(s: BattleState, attackerUid: number): number {
  const by = s.units.find((x) => x.uid === attackerUid);
  return 1 + (by ? unitById.get(by.defId)?.dreamBonus ?? 0 : 0);
}

/* ───────────── 자장가 ───────────── */

export function songValid(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean {
  const m = dreamMech(s, who);
  if (!m || songCharges(s, who) < 1) return false;
  const { width, height } = ctx.mission.map;
  return pos.x >= 0 && pos.y >= 0 && pos.x <= width && pos.y <= height && nearFriendly(s, ctx, pos, m.maxDistance, who);
}
export function sing(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = dreamMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who), have = st.songCharges ?? 0;
  if (have < 1) return { ok: false, reason: 'charge' };
  if (!songValid(s, ctx, pos, who)) return { ok: false, reason: 'noTarget' };
  (st.songs ??= []).push({ x: pos.x, y: pos.y, r: m.radius, from: s.time, until: s.time + m.song, sleep: m.sleep });
  if (have >= m.maxCharges) st.charge = 0; // 가득 모였던 동안 멈춰 있던 충전을 다시 시작한다
  st.songCharges = have - 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  sound(s, 'suitShift', pos);
  return { ok: true };
}
function settle(st: MechanicState, max: number): void {
  let n = st.songCharges ?? 0;
  while (st.charge >= 1 - 1e-9 && n < max) { n++; st.charge = Math.max(0, st.charge - 1); }
  if (n >= max) { n = max; st.charge = 1; }
  st.songCharges = n;
}
/** 매 틱 (mechanics.updateMechanicsTick, 충전을 올린 뒤) */
export function updateSongs(s: BattleState, m: DreamMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  settle(st, m.maxCharges);
  if (st.songs?.length) {
    st.songs = st.songs.filter((g) => g.until > s.time);
    for (const e of foesOf(s)) {
      const g = st.songs.find((q) => dist2(q, e.pos) <= (q.r + e.radius * 0.5) ** 2);
      if (!g) { if (e.drowsy) e.drowsy = Math.max(0, e.drowsy - dt); continue; }
      if (e.dream || (e.dreamGuard ?? 0) > s.time) continue;
      e.drowsy = (e.drowsy ?? 0) + dt;
      if (e.drowsy >= DROWSE) sleepUnit(s, e, g.sleep, who);
    }
  }
  // 요람지기: 곁의 깬 적을 every 초마다 하나씩 재운다
  if (tickNow(s, TICK, dt)) for (const u of troops(s, who)) {
    const c = unitById.get(u.defId)?.cradle;
    if (!c || (u.cradleAt ?? 0) > s.time) continue;
    const e = foesOf(s).filter((f) => !f.dream && (f.dreamGuard ?? 0) <= s.time && fearKind(f) === 'fear' && dist2(f.pos, u.pos) <= c.radius ** 2).sort((a, b) => dist2(a.pos, u.pos) - dist2(b.pos, u.pos))[0];
    if (e && sleepUnit(s, e, c.sleep, who)) { u.cradleAt = s.time + c.every; pushFx(s, { x: u.pos.x, y: u.pos.y, tx: e.pos.x, ty: e.pos.y, at: s.time, kind: 'echo', r: e.radius }); }
  }
}
/** 매 틱, 누가 재웠든 한 번 (mechanics.updateMechanicsTick 끝) */
export function updateDreams(s: BattleState, ctx: BattleCtx): void {
  let any = false;
  for (const u of [...s.units]) {
    if (!u.dream || u.hp <= 0) continue;
    if (s.time >= u.dream.until) { wake(s, ctx, u); continue; }
    any = true;
    hold(s, u);
  }
  if (s.dreamFx?.length && s.time - s.dreamFx[0].at > FX_LIFE) s.dreamFx = s.dreamFx.filter((f) => s.time - f.at <= FX_LIFE);
  if (!any && !s.dreamFx?.length) s.dreamOn = false;
}

/* ───────────── 스킬 ───────────── */

/** 속삭임: 피해를 주고 곧바로 재운다 (피해를 먼저: 이 피해로는 깨지 않게) */
export function whisper(s: BattleState, ctx: BattleCtx, who: MechanicOwner, at: Vec2, e: Extract<Effect, { kind: 'whisper' }>, scale = 1): number {
  damageArea(s, ctx, 'player', at, e.radius, e.damage * scale, 1);
  let n = 0;
  for (const f of foesOf(s)) if (dist2(f.pos, at) <= (e.radius + f.radius) ** 2 && sleepUnit(s, f, e.sleep, who)) n++;
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'hush', r: e.radius });
  s.dreamOn = true;
  sound(s, 'suitShift', at);
  return n;
}
/** 꿈 찢기: 잠든 적 모두가 다친다. 깨지는 않는다 (이어진 꿈으로 불어나지도 않는다) */
export function tearDreams(s: BattleState, ctx: BattleCtx, damage: number, scale = 1): number {
  const list = sleepers(s);
  echoing = true;
  try { for (const u of list) { pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'tear', r: u.radius }); damageUnit(s, ctx, u, damage * scale, null, 6); } } finally { echoing = false; }
  if (list.length) { addShake(s, 0.06); sound(s, 'boomSmall', list[0].pos); }
  return list.length;
}
/** 단잠: 아군이 회복한다. 잠든 적이 많을수록 더 */
export function sweetRest(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'sweetRest' }>, scale = 1): number {
  const k = (e.heal + e.perDream * Math.min(e.maxDreams, sleepers(s).length)) * scale;
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'player' || u.hp <= 0 || isStructure(u) || u.hp >= u.stats.maxHp || dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue;
    u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * k); n++;
    emit(s, 'spark', u.pos, MOON, { count: 3, speed: 30, life: 0.7, size: 2 });
  }
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'rest', r: e.radius });
  s.dreamOn = true;
  sound(s, 'suitShift', at);
  return n;
}

/* ───────────── 궁극기 아무도 깨지 않는 밤 ───────────── */

export function startNight(s: BattleState, sp: Extract<UltSpecial, { kind: 'longNight' }>, pos: Vec2, who: MechanicOwner): void {
  (s.ultRuns ??= []).push({ kind: 'longNight', who, x: pos.x, y: pos.y, start: s.time, until: s.time + sp.duration, next: s.time + 1, reach: sp.reach, echo: sp.echo, damage: sp.damage, dawn: sp.dawn, bossMul: sp.bossMul });
  s.dreamOn = true;
  sound(s, 'boomBig', pos);
}
/** 한 틱 (ultRun.step). 계속 돌면 true */
export function stepNight(s: BattleState, ctx: BattleCtx, r: NightRun): boolean {
  const inside = foesOf(s).filter((e) => dist2(e.pos, r) <= r.reach * r.reach);
  if (s.time < r.until) {
    // 밤 안의 적은 모두 잠들고, 밤이 끝날 때까지 깨지 않는다
    for (const e of inside) sleepUnit(s, e, Math.max(0.3, r.until - s.time), r.who, true);
    if (s.time >= r.next) {
      r.next += 1;
      echoing = true;
      try { for (const e of inside) damageUnit(s, ctx, e, r.damage * (isBoss(e) ? r.bossMul : 1), null, 6); } finally { echoing = false; }
    }
    return true;
  }
  // 새벽: 한꺼번에 깬다
  echoing = true;
  try { damageArea(s, ctx, 'player', r, r.reach, r.dawn, 1, null, 6, r.bossMul); } finally { echoing = false; }
  pushFx(s, { x: r.x, y: r.y, at: s.time, kind: 'dawn', r: r.reach });
  addShake(s, 0.22);
  sound(s, 'boomBig', { x: r.x, y: r.y });
  return false;
}

/* ───────────── 컴퓨터가 쓰는 법 ───────────── */

/** 내 병력과 맞붙은 깬 적이 셋 넘게 모인 자리에 자장가를 놓는다 */
export function planLullaby(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = dreamMech(s, who);
  if (!m || songCharges(s, who) < 1) return false;
  const mine = troops(s, who), songs = mstate(s, who).songs ?? [];
  if (mine.length < 2) return false;
  const foes = foesOf(s).filter((f) => !f.dream && (f.dreamGuard ?? 0) <= s.time && fearKind(f) !== null && mine.some((u) => dist2(u.pos, f.pos) <= 330 * 330) && !songs.some((g) => dist2(g, f.pos) <= g.r * g.r));
  let best: Vec2 | null = null, bw = 0;
  for (const c of foes) {
    const near = foes.filter((f) => dist2(f.pos, c.pos) <= (m.radius * 0.8) ** 2);
    const w = near.reduce((a, f) => a + 1 + Math.min(2, f.stats.maxHp / 700), 0);
    if (w > bw) { bw = w; best = { x: near.reduce((a, f) => a + f.pos.x, 0) / near.length, y: near.reduce((a, f) => a + f.pos.y, 0) / near.length }; }
  }
  if (!best || bw < (songCharges(s, who) >= m.maxCharges ? 3.6 : 5)) return false;
  return sing(s, ctx, best, who).ok;
}
