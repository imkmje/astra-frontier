/**
 * 5.21 에반 (공생 · 잠식된 소대장).
 * - 잠식 탄: 에반의 병력(corrode 스탯)이 맞힌 적에게 잠식 겹이 쌓인다 (최대 CORRODE_MAX).
 *   가득 찬(10겹) 적은 누구에게 맞든 받는 피해 +CORRODE_VULN. CORRODE_DECAY 초 동안 다시 쌓이지 않으면 모두 사라진다. 보스도 쌓인다.
 * - 고유 장치 「결정화 연쇄」: 조준 없이 누른다. 잠식된 적이 모두 터져 겹 × perStack 피해를 받고,
 *   그 겹의 spreadRatio 만큼이 곁(spreadRadius)의 다른 적에게 번진다. 번진 겹은 이번에 터지지 않는다.
 * - 궁극기 「포자 폭풍의 기억」: 동안 잠식이 mul 배로 쌓이고, 잠식된 적이 쓰러지면 그 겹이 곁(pass)의 적에게 모두 옮는다.
 *   끝날 때 지도 위 잠식된 적이 모두 터진다 (결정화 연쇄와 같게).
 * - 5.28 교리 (플레이어 주력만, 잠식 탄 대신):
 *   표적 감염 — 잠식이 2배로 쌓이지만 한 번에 한 적에게만. 가득 찬 적이 쓰러지면 곁의 적 셋에게 잠식이 옮는다.
 *   포자 폭발 — 10겹이 차면 그 적이 터져 둘레에 피해, 잠식은 0. 가득 참 보너스(+15%)는 없다.
 *   숙주화 — 잠식이 가득 찬 채 쓰러진 적(보스·시설 제외)이 잠시 뒤 내 편 감염 병사로 일어난다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { addShake, emit, sound } from './fx';
import { PERMANENT, mechanicOf, mstate } from './mechanics';
import { spawnUnit } from './spawn';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, MechanicOwner, Side, UnitState } from './types';

export type ChainMech = Extract<CommanderMechanic, { type: 'crystalChain' }>;

/** 잠식 겹 상한 · 사라지기까지(초) · 가득 찬 적이 더 받는 피해 */
export const CORRODE_MAX = 10;
export const CORRODE_DECAY = 8;
export const CORRODE_VULN = 0.15;
/** 터질 때 보스가 받는 피해 배율 (보스 한 마리를 장치로 녹이지 않게) */
export const CORRODE_BOSS_MUL = 0.6;
/** 결정 호박빛 · 검은 갑각빛 */
export const AMBER = '#e0a040';
export const AMBER_LIGHT = '#ffd28a';

export function chainMech(s: BattleState, who: MechanicOwner): ChainMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'crystalChain' ? m : null;
}

/** 지금 쌓인 잠식 겹 (사라졌으면 0) */
export function corrodeStacks(s: BattleState, u: UnitState): number {
  const c = u.corrode;
  if (!c || c.n <= 0) return 0;
  if (s.time - c.at >= CORRODE_DECAY) { u.corrode = undefined; return 0; }
  return c.n;
}

/** 잠식이 가득 찼는가 (받는 피해 +15%) */
export const corrodeFull = (s: BattleState, u: UnitState): boolean => corrodeStacks(s, u) >= CORRODE_MAX - 1e-9;

/** 잠식 n 겹을 더 쌓는다 (최대 10). 사라질 때까지의 시간도 다시 센다 */
export function addCorrode(s: BattleState, u: UnitState, n: number): void {
  if (u.hp <= 0 || n <= 0) return;
  const before = corrodeStacks(s, u);
  const after = Math.min(CORRODE_MAX, before + n);
  u.corrode = { n: after, at: s.time };
  if (before < CORRODE_MAX - 1e-9 && after >= CORRODE_MAX - 1e-9) emit(s, 'spark', u.pos, AMBER, { count: 5, speed: 60, life: 0.4, size: 2.4 });
}

/** 포자 폭풍이 불고 있는가 */
export const stormOn = (s: BattleState): boolean => !!s.corrodeStorm && s.time < s.corrodeStorm.until;

/* ───────────── 5.28 교리 ───────────── */

export const DOC_SPRAY = 'ev_docSpray';
export const DOC_SPORE = 'ev_docSpore';
export const DOC_SHELL = 'ev_docShell';
/** 표적 감염: 표적에게 이만큼(초) 쌓지 못하면 다음에 맞힌 적으로 표적을 옮긴다 · 가득 찬 표적이 쓰러질 때 옮는 겹 · 받는 적 수 · 거리 */
export const SPRAY_SWITCH = 1.5;
export const SPRAY_PASS = 5;
export const SPRAY_PASS_N = 3;
export const SPRAY_PASS_R = 180;
/** 포자 폭발: 반지름 · 고정 피해 · 맞는 적 최대 체력 비례 · 보스가 받는 비례 피해 배율 */
export const SPORE_RADIUS = 80;
export const SPORE_FLAT = 8;
export const SPORE_PCT = 0.01;
export const SPORE_BOSS_MUL = 0.25;
/** 숙주화: 일어나기까지(초) · 서 있는 시간 · 동시에 최대 · 체력 · 강화 */
export const SHELL_DELAY = 1;
export const SHELL_LIFE = 20;
export const SHELL_MAX = 6;
export const SHELL_HP = 0.35;
export const SHELL_KEY = 'evHost';
export const SHELL_MODS = [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -0.45 }];
export const SPORE_COLOR = '#b8d050';
export const HOST_COLOR = '#c87a3a';

const docOf = (s: BattleState): string | undefined => s.loadout.doctrineId;

/** 표적 감염: 이 적에게 쌓아도 되는가 (아니면 쌓지 않는다). 가득 찬 적은 사라질 시간만 다시 센다 */
function sprayAllow(s: BattleState, u: UnitState): boolean {
  if (corrodeFull(s, u)) { u.corrode!.at = s.time; return false; }
  const m = s.evMark;
  if (m && m.uid === u.uid) { m.at = s.time; return true; }
  if (m && s.time - m.at < SPRAY_SWITCH) {
    const cur = s.units.find((x) => x.uid === m.uid);
    if (cur && cur.hp > 0 && !corrodeFull(s, cur)) return false;
  }
  s.evMark = { uid: u.uid, at: s.time };
  return true;
}

/** 지금 표적 감염의 표적 (그림이 읽는다) */
export function sprayMark(s: BattleState): UnitState | null {
  const m = s.evMark;
  if (!m || docOf(s) !== DOC_SPRAY) return null;
  const u = s.units.find((x) => x.uid === m.uid);
  return u && u.hp > 0 && !corrodeFull(s, u) && s.time - m.at < SPRAY_SWITCH + 0.5 ? u : null;
}

/** 포자 폭발: u 가 터지며 둘레(SPORE_RADIUS)의 적이 고정 + 최대 체력 비례 피해를 받는다. 잠식은 0 */
export function sporeBurst(s: BattleState, ctx: BattleCtx, u: UnitState): void {
  u.corrode = undefined;
  const at = { x: u.pos.x, y: u.pos.y };
  const r2 = SPORE_RADIUS * SPORE_RADIUS;
  const list = s.units.filter((e) => e.side === u.side && e.hp > 0 && dist2(e.pos, at) <= r2 + e.radius * e.radius);
  for (const e of list) {
    const pct = SPORE_PCT * (Number.isFinite(e.stats.maxHp) ? e.stats.maxHp : 0) * (isBoss(e) ? SPORE_BOSS_MUL : 1);
    damageUnit(s, ctx, e, SPORE_FLAT + pct, null, 4);
  }
  emit(s, 'ring', at, SPORE_COLOR, { life: 0.5, size: SPORE_RADIUS * 2 });
  emit(s, 'smoke', at, '#7a8a3a', { count: 7, speed: 90, life: 0.9, size: 12, drag: 1.5 });
  emit(s, 'spark', at, AMBER_LIGHT, { count: 8, speed: 160, life: 0.45, size: 2.6, drag: 2 });
  addShake(s, 0.06);
  sound(s, 'boomSmall');
  const st = mstate(s, 'player');
  st.sporeBursts = (st.sporeBursts ?? 0) + 1;
}

/** combat.damageUnit 이 부른다: 맞힌 쪽이 잠식 탄을 쏘면 겹을 쌓는다 (플레이어 주력의 교리에 따라 갈린다) */
export function corrodeOnHit(s: BattleState, ctx: BattleCtx, u: UnitState, attackerUid: number): void {
  if (u.hp <= 0) return;
  const a = s.units.find((x) => x.uid === attackerUid);
  const n = a?.stats.corrode;
  if (!n || a.side === u.side) return;
  const doc = a.controller === 'player' ? docOf(s) : undefined;
  if (doc === DOC_SPRAY && !sprayAllow(s, u)) return;
  addCorrode(s, u, n * (stormOn(s) ? s.corrodeStorm!.mul : 1));
  if (doc === DOC_SPORE && corrodeFull(s, u)) sporeBurst(s, ctx, u);
}

/** 받는 피해 배율 (가득 찼으면 1.15, 포자 폭발 교리면 없음) */
export const corrodeMul = (s: BattleState, u: UnitState): number =>
  (u.corrode && docOf(s) !== DOC_SPORE && corrodeFull(s, u) ? 1 + CORRODE_VULN : 1);

/** combat.onUnitKilled 가 부른다 (잠식이 남은 적이 쓰러졌을 때): 교리 규칙 → 포자 폭풍의 옮김 */
export function corrodeOnDeath(s: BattleState, u: UnitState): void {
  if (u.side !== 'enemy') return;
  const full = corrodeFull(s, u);
  const doc = docOf(s);
  if (full && doc === DOC_SPRAY) {
    // 가득 찬 적이 쓰러지면 가까운 적 셋에게 잠식이 옮는다
    if (s.evMark?.uid === u.uid) s.evMark = undefined;
    const r2 = SPRAY_PASS_R * SPRAY_PASS_R;
    const near = s.units.filter((e) => e !== u && e.side === u.side && e.hp > 0 && dist2(e.pos, u.pos) <= r2)
      .sort((p, q) => dist2(p.pos, u.pos) - dist2(q.pos, u.pos) || p.uid - q.uid).slice(0, SPRAY_PASS_N);
    for (const e of near) {
      addCorrode(s, e, SPRAY_PASS);
      emit(s, 'spark', u.pos, AMBER, { count: 3, speed: 260, life: 0.35, size: 2.4, dir: Math.atan2(e.pos.y - u.pos.y, e.pos.x - u.pos.x), spread: 0.15 });
      emit(s, 'ring', e.pos, AMBER_LIGHT, { life: 0.4, size: e.radius * 2.6 });
    }
    if (near.length) emit(s, 'ring', u.pos, AMBER, { life: 0.4, size: u.radius * 3 });
  }
  if (full && doc === DOC_SHELL) {
    const def = unitById.get(u.defId);
    if (def && !u.echo && !def.phases && !def.spawner && !def.tags.includes('boss') && !def.tags.includes('structure') && def.stats.moveSpeed > 0) {
      const q = (s.evHosts ??= []);
      q.push({ defId: u.defId, pos: { x: u.pos.x, y: u.pos.y }, at: s.time });
      if (q.length > 20) q.shift();
      emit(s, 'smoke', u.pos, '#6a4a2a', { count: 5, speed: 40, life: 1, size: u.radius, drag: 1 });
    }
  }
  if (s.corrodeStorm) corrodePassOn(s, u);
  else u.corrode = undefined;
}

/** 숙주화: 지금 서 있는 감염 병사 */
export function hostUnits(s: BattleState): UnitState[] {
  return s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.buffs.some((b) => b.key === SHELL_KEY));
}

/** 매 틱 (updateChain 이 부른다): 때가 된 숙주가 자리가 나는 대로 일어난다. 자리가 없으면 그 숙주는 흩어진다 */
function updateHosts(s: BattleState): void {
  const q = s.evHosts;
  if (!q?.length) return;
  let room = SHELL_MAX - hostUnits(s).length;
  while (q.length && s.time - q[0].at >= SHELL_DELAY) {
    const h = q.shift()!;
    if (room <= 0) continue;
    const c = spawnUnit(s, h.defId, 'player', 'player', h.pos);
    if (!c) continue;
    c.echo = true; c.infested = true; c.expireAt = s.time + SHELL_LIFE;
    c.buffs.push({ key: SHELL_KEY, until: PERMANENT, modifiers: SHELL_MODS });
    const def = unitById.get(c.defId);
    if (def) refreshUnitStats(c, def, s.modifiers.player, s.time);
    c.hp = c.stats.maxHp * SHELL_HP; c.shield = 0;
    room--;
    const st = mstate(s, 'player');
    st.hostsRaised = (st.hostsRaised ?? 0) + 1;
    emit(s, 'ring', h.pos, HOST_COLOR, { life: 0.6, size: c.radius * 3.4 });
    emit(s, 'spark', h.pos, AMBER, { count: 6, speed: 70, life: 0.5, size: 2.4 });
  }
}

const isBoss = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('boss');

/**
 * 잠식된 적(fromSide 의 적)을 모두 터뜨린다: 겹 × perStack 피해, 겹 × spreadRatio 가 곁(spreadRadius)의 다른 적에게 번진다.
 * 먼저 모두 터뜨린 뒤 번지므로, 번진 겹은 이번에 터지지 않는다. 돌려주는 값 = 터진 적 수
 */
export function detonateAll(
  s: BattleState, ctx: BattleCtx, fromSide: Side, perStack: number, spreadRadius: number, spreadRatio: number,
): number {
  const hit: Array<{ u: UnitState; n: number }> = [];
  for (const u of s.units) {
    if (u.side === fromSide || u.hp <= 0) continue;
    const n = corrodeStacks(s, u);
    if (n >= 1) hit.push({ u, n });
  }
  if (!hit.length) return 0;
  // 먼저 겹을 지운다 (터지는 피해에 +15% 가 다시 붙지 않게)
  for (const h of hit) h.u.corrode = undefined;
  for (const h of hit) {
    const dmg = Math.floor(h.n) * perStack * (isBoss(h.u) ? CORRODE_BOSS_MUL : 1);
    damageUnit(s, ctx, h.u, dmg, null, 6);
    emit(s, 'spark', h.u.pos, AMBER, { count: 4 + Math.floor(h.n / 2), speed: 120, life: 0.45, size: 2.6, drag: 2 });
    emit(s, 'ring', h.u.pos, AMBER_LIGHT, { life: 0.4, size: h.u.radius * 3 + h.n * 3 });
  }
  // 번짐: 터진 자리 곁의 다른 적에게 겹의 절반
  const r2 = spreadRadius * spreadRadius;
  for (const h of hit) {
    const give = Math.floor(h.n * spreadRatio);
    if (give <= 0) continue;
    for (const e of s.units) {
      if (e === h.u || e.side === fromSide || e.hp <= 0) continue;
      if (dist2(e.pos, h.u.pos) > r2 + e.radius * e.radius) continue;
      addCorrode(s, e, give);
    }
  }
  emit(s, 'flash', hit[0].u.pos, AMBER_LIGHT, { life: 0.2, size: 60 });
  addShake(s, Math.min(0.35, 0.08 + hit.length * 0.015));
  sound(s, hit.length >= 6 ? 'boomBig' : 'boomSmall');
  return hit.length;
}

/** 결정화 연쇄를 누른다 (조준 없음). 잠식된 적이 없으면 충전을 아낀다 */
export function releaseChain(s: BattleState, ctx: BattleCtx, who: MechanicOwner = 'player'): { ok: true; n: number } | { ok: false; reason: 'charge' | 'noTarget' | 'none' } {
  const m = chainMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  if (!corrodedFoes(s).length) return { ok: false, reason: 'noTarget' };
  const n = detonateAll(s, ctx, 'player', m.perStack, m.spreadRadius, m.spreadRatio);
  st.charge = 0;
  st.chainFullAt = undefined;
  st.chainBursts = (st.chainBursts ?? 0) + n;
  if (who === 'player') { st.uses = (st.uses ?? 0) + 1; sound(s, 'ready'); }
  return { ok: true, n };
}

/** 잠식된 적 (겹이 1 이상) */
export function corrodedFoes(s: BattleState, min = 1): UnitState[] {
  return s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && corrodeStacks(s, u) >= min);
}

/** 잠식 겹의 합 */
export const totalCorrode = (s: BattleState): number => corrodedFoes(s).reduce((a, u) => a + corrodeStacks(s, u), 0);

/** 매 틱 (장치 갱신): 잠식 탄이 전장에 있음을 알리고, 충전이 찬 때를 적어 둔다 */
export function updateChain(s: BattleState, who: MechanicOwner): void {
  s.corrodeOn = true;
  const st = mstate(s, who);
  if (st.charge >= 1 && st.chainFullAt === undefined) st.chainFullAt = s.time;
  if (s.corrodeStorm && s.time >= s.corrodeStorm.until + 1) s.corrodeStorm = undefined;
  if (who === 'player' && s.evHosts) updateHosts(s);
}

/** 포자 폭풍 동안 잠식된 적이 쓰러지면 그 겹을 곁의 적에게 모두 옮긴다 (combat.onUnitKilled 가 부른다) */
export function corrodePassOn(s: BattleState, u: UnitState): void {
  if (!stormOn(s) || u.side !== 'enemy') return;
  const n = corrodeStacks(s, u);
  u.corrode = undefined;
  if (n < 1) return;
  const R = s.corrodeStorm!.pass;
  let any = false;
  for (const e of s.units) {
    if (e === u || e.side !== u.side || e.hp <= 0) continue;
    if (dist2(e.pos, u.pos) > R * R + e.radius * e.radius) continue;
    addCorrode(s, e, n);
    any = true;
  }
  if (any) emit(s, 'smoke', u.pos, '#8a6a3a', { count: 4, speed: 60, life: 0.8, size: 8, drag: 1 });
}

/** 궁극기 시작: 폭풍을 건다 */
export function startStorm(s: BattleState, duration: number, mul: number, pass: number): void {
  s.corrodeOn = true;
  s.corrodeStorm = { until: s.time + duration, mul, pass };
}
