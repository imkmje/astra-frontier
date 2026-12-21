/**
 * 4.77 자르칸 — 맨주먹의 투사 (군체/공생 기원 영웅형).
 *
 *  · 투지: 영웅 주먹이 적에게 닿을 때마다 +1 (최대 furyMax). decayAfter 초 동안 못 때리면 초당 decayRate 씩 줄어든다.
 *          투지 furyStep 마다 공격 속도 +furySpeed (영웅 버프 BRAWL_FURY).
 *  · 연속기: 주먹을 셀 때 comboEvery 번째(외형 2단계부터 comboFast 번째)는 어퍼컷 — 피해 × uppercutMul, 맞은 적은 uppercutStun 초 기절하고 잠깐 떠오른다.
 *  · 권풍(외형 3단계): 주먹마다 맞은 적 뒤로 짧은 충격파 (반지름 waveRadius, 주먹 피해 × waveMul). 이미 맞은 적은 다시 맞지 않는다.
 *  · 잡아 던지기 (버튼, 조준 없음): 곁의 가장 큰 비보스 적을 잡아 적이 많이 모인 쪽으로 던진다.
 *          떨어진 곳 둘레에 피해 + 기절. 보스는 못 던지고 그 자리에 메친다(큰 피해 + 짧은 기절).
 *          던진 적은 0.45초 동안 날아가고(화면은 leapFrom 포물선), 떨어지는 순간 피해가 들어간다.
 *
 * 주먹 처리는 combat.cleave 가 부른다 (brawlSwing → 피해 → brawlLanded).
 * 순환 import 를 피하려고 mechanics.ts 의 mechanicOf·mstate 는 함수 안에서만 쓴다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { emit, sound } from './fx';
import { heroTier } from './hero';
import { mechanicOf, mstate } from './mechanics';
import { blockedAt, navOf } from './nav';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, MechanicOwner, StatModifier, UnitState, Vec2 } from './types';
import { BURST_AT, counterTaunt, docTrail, furyBurst, furyStepMods, furyStepsOf, zrkDocOf } from './zarkanDoc';

export type BrawlMech = Extract<CommanderMechanic, { type: 'brawl' }>;
export const BRAWL_COLOR = '#ff4d5e';
/** 투지 공격 속도 버프 키 */
export const BRAWL_FURY = 'brawlFury';
/** 던진 적이 날아가는 시간 (화면의 leapFrom 포물선 0.45초와 맞춘다) */
export const THROW_FLIGHT = 0.45;
/** 보스·큰 적은 기절이 짧다 */
const BOSS_STUN = 0.4;

const ownerOfUnit = (u: UnitState): MechanicOwner | null => (u.controller === 'player' || u.controller === 'allyAI' ? u.controller : null);

/** 이 유닛이 자르칸 영웅이면 그 주인과 장치 */
export function brawlHeroOf(s: BattleState, u: UnitState): { who: MechanicOwner; m: BrawlMech } | null {
  const who = ownerOfUnit(u);
  if (!who) return null;
  const m = mechanicOf(s, who);
  if (m?.type !== 'brawl' || m.heroId !== u.defId) return null;
  return { who, m };
}

/** 살아 있는 자르칸 영웅 */
export function brawlHero(s: BattleState, m: Pick<BrawlMech, 'heroId'>, who: MechanicOwner = 'player'): UnitState | undefined {
  return s.units.find((u) => u.defId === m.heroId && u.controller === who && u.hp > 0);
}

/** 지금 외형 단계 (hero.ts 의 heroTier) */
function tierOf(s: BattleState, who: MechanicOwner): number {
  return heroTier(s.heroes?.[who]?.rank ?? 0);
}

/** 지금 몇 번째 주먹마다 어퍼컷인가 (2단계부터 짧아진다) */
export function comboEveryOf(s: BattleState, m: BrawlMech, who: MechanicOwner): number {
  return tierOf(s, who) >= 2 ? m.comboFast : m.comboEvery;
}

/** 버튼·안내용 지금 상태 */
export function brawlOf(s: BattleState, who: MechanicOwner = 'player'): { fury: number; max: number; wait: number; combo: number; every: number } {
  const m = mechanicOf(s, who);
  const st = mstate(s, who);
  if (m?.type !== 'brawl') return { fury: 0, max: 1, wait: 0, combo: 0, every: 4 };
  return { fury: Math.floor(st.fury ?? 0), max: m.furyMax, wait: Math.max(0, (st.grabReadyAt ?? 0) - s.time), combo: st.combo ?? 0, every: comboEveryOf(s, m, who) };
}

/** 투지 n 에 맞는 공격 속도 배율 수정자 (공격 속도 +x% = 대기 × 1/(1+x)) */
export function furyModifiers(m: BrawlMech, fury: number): StatModifier[] {
  const steps = Math.floor(Math.max(0, fury) / m.furyStep);
  if (steps <= 0) return [];
  return [{ stat: 'attackCooldown', op: 'mul', value: 1 / (1 + m.furySpeed * steps) - 1 }];
}

/** 투지 단계가 바뀌었으면 영웅의 공격 속도 버프를 다시 건다 */
function applyFury(s: BattleState, h: UnitState, m: BrawlMech, fury: number): void {
  const want = Math.floor(Math.max(0, fury) / m.furyStep);
  const cur = h.buffs.find((b) => b.key === BRAWL_FURY);
  const had = cur ? furyStepsOf(cur.modifiers, m.furySpeed) : 0;
  if (want === had) return;
  h.buffs = h.buffs.filter((b) => b.key !== BRAWL_FURY);
  // 자르칸 「맞받아치기」 교리: 투지가 공격 속도 대신 받는 피해를 줄인다
  const who = h.controller === 'allyAI' ? 'allyAI' : 'player';
  if (want > 0) h.buffs.push({ key: BRAWL_FURY, until: 1e9, modifiers: furyStepMods(zrkDocOf(s, who), want, m.furySpeed) });
  const def = unitById.get(h.defId);
  if (def) refreshUnitStats(h, def, s.modifiers[h.controller], s.time);
}

/** 투지를 바꾼다 (0 ~ furyMax) */
export function setFury(s: BattleState, who: MechanicOwner, value: number): void {
  const m = mechanicOf(s, who);
  if (m?.type !== 'brawl') return;
  const st = mstate(s, who);
  st.fury = Math.max(0, Math.min(m.furyMax, value));
  const h = brawlHero(s, m, who);
  if (h) applyFury(s, h, m, st.fury);
}

/** 투지를 n 만큼 올린다 (맞받아치기 교리: 맞을 때). 못 때린 시간도 새로 센다 */
export function addFury(s: BattleState, who: MechanicOwner, n: number): void {
  const m = mechanicOf(s, who);
  if (m?.type !== 'brawl') return;
  const st = mstate(s, who);
  st.furyAt = s.time;
  setFury(s, who, (st.fury ?? 0) + n);
}

/* ───────────── 주먹 (combat.cleave 가 부른다) ───────────── */

export interface BrawlSwing { who: MechanicOwner; m: BrawlMech; uppercut: boolean; mul: number }

/** 주먹 하나를 내지르기 직전: 연속기 수를 세고, 이번 주먹이 어퍼컷인지 정한다. 자르칸 영웅이 아니면 null */
export function brawlSwing(s: BattleState, u: UnitState): BrawlSwing | null {
  const b = brawlHeroOf(s, u);
  if (!b) return null;
  const st = mstate(s, b.who);
  const n = (st.combo ?? 0) + 1;
  const every = comboEveryOf(s, b.m, b.who);
  const uppercut = n >= every;
  st.combo = uppercut ? 0 : n;
  return { who: b.who, m: b.m, uppercut, mul: uppercut ? b.m.uppercutMul : 1 };
}

/** 주먹이 닿은 뒤: 투지 +1, 어퍼컷 기절·띄우기, 3단계 권풍 */
export function brawlLanded(s: BattleState, ctx: BattleCtx, u: UnitState, sw: BrawlSwing, hit: UnitState[], dir: number, punch: number): void {
  const { who, m } = sw;
  const st = mstate(s, who);
  if (hit.length) {
    st.furyAt = s.time;
    const before = st.fury ?? 0;
    st.fury = Math.min(m.furyMax, before + 1);
    if (Math.floor(st.fury / m.furyStep) !== Math.floor(before / m.furyStep)) {
      applyFury(s, u, m, st.fury);
      emit(s, 'ring', u.pos, BRAWL_COLOR, { life: 0.35, size: u.radius * 3 });
    }
    // 자르칸 「투지 폭발」 교리: 투지가 BURST_AT 의 배수(20 · 40)에 이를 때마다 터진다 (투지는 그대로)
    if (Math.floor(st.fury / BURST_AT) > Math.floor(before / BURST_AT) && zrkDocOf(s, who) === 'burst') furyBurst(s, ctx, u);
  }
  if (sw.uppercut) {
    for (const e of hit) {
      if (e.hp <= 0) continue;
      const big = unitById.get(e.defId)?.tags.some((t) => t === 'boss' || t === 'structure') ?? false;
      const sec = m.uppercutStun * (big ? BOSS_STUN : 1);
      e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + sec);
      e.cooldown = Math.max(e.cooldown, sec);
      if (!big && e.stats.moveSpeed > 0) e.popAt = s.time;
      emit(s, 'spark', e.pos, '#ffd0d4', { count: 8, speed: 170, life: 0.3, size: 2.6, dir: -Math.PI / 2, spread: 1.6 });
    }
    if (hit.length) {
      emit(s, 'ring', hit[0].pos, BRAWL_COLOR, { life: 0.4, size: 46 });
      sound(s, 'boomSmall', u.pos);
    }
    if (zrkDocOf(s, who) === 'counter') counterTaunt(s, u, hit); // 자르칸 「맞받아치기」 교리
  }
  // 4.77 권풍: 맞은 적 뒤쪽으로 주먹 바람이 튄다
  if (tierOf(s, who) >= 3 && m.waveRadius > 0) {
    const from = hit[0]?.pos ?? { x: u.pos.x + Math.cos(dir) * (u.stats.attackRange + u.radius), y: u.pos.y + Math.sin(dir) * (u.stats.attackRange + u.radius) };
    const c = { x: from.x + Math.cos(dir) * m.waveRadius, y: from.y + Math.sin(dir) * m.waveRadius };
    const done = new Set(hit.map((e) => e.uid));
    for (const e of s.units) {
      if (e.side === u.side || e.hp <= 0 || done.has(e.uid)) continue;
      if (dist2(e.pos, c) > (m.waveRadius + e.radius) ** 2) continue;
      damageUnit(s, ctx, e, punch * m.waveMul, u.uid);
    }
    emit(s, 'ring', c, BRAWL_COLOR, { life: 0.25, size: m.waveRadius * 1.6 });
    emit(s, 'smoke', c, '#c9a7a0', { count: 2, speed: 90, life: 0.4, size: 7, dir, spread: 0.9, drag: 3 });
  }
}

/* ───────────── 잡아 던지기 ───────────── */

/** 잡을 적: 곁(grabRange)의 비보스·움직이는 적 가운데 최대 체력이 가장 큰 것. 없으면 곁의 보스(메치기) */
export function grabPick(s: BattleState, hero: UnitState, m: Pick<BrawlMech, 'grabRange'>): { foe: UnitState; slam: boolean } | null {
  let best: UnitState | undefined, bs = -1, boss: UnitState | undefined, bb = -1;
  for (const e of s.units) {
    if (e.side === hero.side || e.hp <= 0) continue;
    if (dist2(e.pos, hero.pos) > (m.grabRange + e.radius + hero.radius) ** 2) continue;
    const def = unitById.get(e.defId);
    if (!def || def.tags.includes('structure')) continue;
    if (def.tags.includes('boss') || def.tags.includes('train') || e.stats.moveSpeed <= 0) {
      if (def.tags.includes('boss') && e.stats.maxHp > bb) { bb = e.stats.maxHp; boss = e; }
      continue;
    }
    if (e.stats.maxHp > bs) { bs = e.stats.maxHp; best = e; }
  }
  if (best) return { foe: best, slam: false };
  if (boss) return { foe: boss, slam: true };
  return null;
}

/** 던질 쪽: aim 이 있으면 그쪽, 없으면 영웅 둘레 throwDist 에서 적이 가장 많이 모인 방향 (없으면 영웅 → 잡은 적 방향) */
export function throwDir(s: BattleState, hero: UnitState, foe: UnitState, m: Pick<BrawlMech, 'throwDist' | 'throwRadius'>, aim?: Vec2): number {
  if (aim && dist2(aim, hero.pos) > 400) return Math.atan2(aim.y - hero.pos.y, aim.x - hero.pos.x);
  let best = Math.atan2(foe.pos.y - hero.pos.y, foe.pos.x - hero.pos.x), bn = 0;
  const r2 = (m.throwRadius * 1.1) ** 2;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const p = { x: hero.pos.x + Math.cos(a) * m.throwDist, y: hero.pos.y + Math.sin(a) * m.throwDist };
    let n = 0;
    for (const e of s.units) {
      if (e.side === hero.side || e.hp <= 0 || e === foe) continue;
      if (dist2(e.pos, p) <= r2) n += unitById.get(e.defId)?.tags.includes('boss') ? 3 : 1;
    }
    if (n > bn) { bn = n; best = a; }
  }
  return best;
}

/** 잡아 던지기. aim 을 주면 그쪽으로 (화면 버튼은 조준 없이 적이 많은 쪽) */
export function useGrab(s: BattleState, who: MechanicOwner = 'player', aim?: Vec2): { ok: true; slam: boolean; uid: number } | { ok: false; reason: 'none' | 'noTitan' | 'charge' | 'noTarget' } {
  const m = mechanicOf(s, who);
  if (m?.type !== 'brawl') return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  const hero = brawlHero(s, m, who);
  if (!hero) return { ok: false, reason: 'noTitan' };
  if (s.time < (st.grabReadyAt ?? 0)) return { ok: false, reason: 'charge' };
  const pick = grabPick(s, hero, m);
  if (!pick) return { ok: false, reason: 'noTarget' };
  const { foe, slam } = pick;
  st.grabReadyAt = s.time + m.cooldown;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  const face = Math.atan2(foe.pos.y - hero.pos.y, foe.pos.x - hero.pos.x);
  hero.facing = face; hero.turretAngle = face; hero.recoil = 1;
  hero.cooldown = Math.max(hero.cooldown, 0.35);
  if (slam) {
    // 보스는 못 던진다: 그 자리에 메친다 (피해는 다음 틱 updateBrawl 에서, 전장 정보와 함께)
    foe.slowFactor = 0; foe.slowUntil = Math.max(foe.slowUntil, s.time + m.slamStun);
    foe.cooldown = Math.max(foe.cooldown, m.slamStun);
    (st.throws ??= []).push({ uid: foe.uid, x: foe.pos.x, y: foe.pos.y, at: -1, slam: true });
    sound(s, 'thrust', hero.pos);
    return { ok: true, slam: true, uid: foe.uid };
  }
  const a = throwDir(s, hero, foe, m, aim);
  // 날아가는 동안 꼼짝 못 한다. 실제로 옮기는 일은 다음 틱(updateBrawl, 막힌 곳 확인)에서
  const fly = THROW_FLIGHT + m.throwStun;
  foe.slowFactor = 0; foe.slowUntil = Math.max(foe.slowUntil, s.time + fly);
  foe.cooldown = Math.max(foe.cooldown, fly);
  (st.throws ??= []).push({ uid: foe.uid, x: hero.pos.x + Math.cos(a) * m.throwDist, y: hero.pos.y + Math.sin(a) * m.throwDist, at: -1 });
  emit(s, 'spark', foe.pos, '#ffd0d4', { count: 10, speed: 140, life: 0.35, size: 2.6 });
  sound(s, 'thrust', hero.pos);
  return { ok: true, slam: false, uid: foe.uid };
}

/** 던진 자리: 막힌 곳이면 영웅 쪽으로 물러나며 처음 비어 있는 곳 */
function landingOf(ctx: BattleCtx, from: Vec2, to: Vec2): Vec2 {
  const { width, height } = ctx.mission.map;
  const nav = navOf(ctx.mission);
  for (let i = 0; i <= 12; i++) {
    const k = 1 - i / 12;
    const p = { x: Math.max(8, Math.min(width - 8, from.x + (to.x - from.x) * k)), y: Math.max(8, Math.min(height - 8, from.y + (to.y - from.y) * k)) };
    if (!nav || !blockedAt(nav, p)) return p;
  }
  return { ...from };
}

/* ───────────── 매 틱 ───────────── */

export function updateBrawl(s: BattleState, ctx: BattleCtx, m: BrawlMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  const h = brawlHero(s, m, who);
  // 투지: 한동안 못 때리면 줄어든다. 영웅이 쓰러지면 연속기는 처음부터
  if (!h) st.combo = 0;
  const fury = st.fury ?? 0;
  if (fury > 0 && s.time - (st.furyAt ?? -1e9) > m.decayAfter) {
    st.fury = Math.max(0, fury - m.decayRate * dt);
    if (h && Math.floor(st.fury / m.furyStep) !== Math.floor(fury / m.furyStep)) applyFury(s, h, m, st.fury);
  }
  // 다시 나온 영웅에게도 지금 투지만큼 버프를 건다
  if (h && !h.buffs.some((b) => b.key === BRAWL_FURY) && (st.fury ?? 0) >= m.furyStep) applyFury(s, h, m, st.fury ?? 0);
  if (h && who === 'player') docTrail(s, h, st.fury ?? 0); // 자르칸 교리 그림 (방어 고리·폭주 불티)
  // 던진 적: 날려 보내고, 떨어지는 순간 둘레를 친다
  if (!st.throws?.length) return;
  st.throws = st.throws.filter((t) => {
    const foe = s.units.find((u) => u.uid === t.uid && u.hp > 0);
    if (t.slam) {
      if (!foe) return false;
      damageUnit(s, ctx, foe, m.slamDamage, h?.uid ?? null, 999);
      emit(s, 'ring', foe.pos, BRAWL_COLOR, { life: 0.6, size: foe.radius * 4 });
      emit(s, 'debris', foe.pos, '#7a5a4a', { count: 16, speed: 200, life: 0.8, size: 4 });
      s.shake = Math.min(1, s.shake + (who === 'player' ? 0.35 : 0.15));
      sound(s, 'boomBig', foe.pos);
      return false;
    }
    if (t.at < 0) {
      if (!foe) return false;
      const from = { ...foe.pos };
      const to = landingOf(ctx, h?.pos ?? from, { x: t.x, y: t.y });
      foe.pos = to; foe.path = undefined; foe.vel.x = 0; foe.vel.y = 0;
      foe.leapFrom = from; foe.leapAt = s.time;
      t.x = to.x; t.y = to.y; t.at = s.time + THROW_FLIGHT;
      return true;
    }
    if (s.time < t.at) return true;
    const c = { x: t.x, y: t.y };
    for (const e of s.units) {
      if (e.side !== 'enemy' || e.hp <= 0) continue;
      if (dist2(e.pos, c) > (m.throwRadius + e.radius) ** 2) continue;
      const boss = unitById.get(e.defId)?.tags.includes('boss');
      damageUnit(s, ctx, e, m.throwDamage, h?.uid ?? null);
      const sec = m.throwStun * (boss ? BOSS_STUN : 1);
      e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + sec);
      e.cooldown = Math.max(e.cooldown, sec);
    }
    emit(s, 'ring', c, BRAWL_COLOR, { life: 0.6, size: m.throwRadius * 2 });
    emit(s, 'debris', c, '#7a5a4a', { count: 18, speed: 220, life: 0.9, size: 4 });
    emit(s, 'smoke', c, '#8a7468', { count: 6, speed: 90, life: 1.1, size: 16, drag: 1.5 });
    s.shake = Math.min(1, s.shake + (who === 'player' ? 0.35 : 0.15));
    sound(s, 'boomBig', c);
    return false;
  });
}
