/**
 * 카론 교리 (플레이어 주력만, AI 아군 카론은 기본 패시브 「망자의 무게」).
 * 기본 패시브는 수정자(잔향 파동 +10%, 카론 공격력 +8%)뿐이라 교리를 끼우면 저절로 꺼진다.
 * - 망령 무리 (cha_docHost): 곁에서 잔향 파동이 터져도 카론이 넋을 거두어 커지지 않는다. 그 대신 그 자리에서 수행 망령이
 *   HOST_LIFE 초 동안 일어나 싸운다 (한 번에 HOST_MAX 기까지). 카론은 늘 처음 크기.
 * - 넋 쏟기 (cha_docBone): 영혼 수확이 내 병력을 바치지 않는다. 그 대신 거둔 넋을 모두 쏟아 누른 곳 둘레(POUR_RADIUS)의 적에게
 *   넋 하나마다 넋 탄환(POUR_DAMAGE)을 날리고, 넋 하나마다 카론이 최대 체력 POUR_HEAL 만큼 되찾는다. 넋이 POUR_MIN 개 이상 있어야 쓰고, 쏟은 만큼 카론은 작아진다. 충전 POUR_RECHARGE 배.
 * - 꺼지지 않는 넋 (cha_docToll): 카론이 쓰러질 피해를 받을 때 넋이 UNDYING_MIN 개 이상이면 쓰러지지 않고 넋을 모두 태운다:
 *   넋 하나마다 최대 체력 UNDYING_HEAL 만큼 일어서고, 곁(UNDYING_RADIUS)의 적에게 넋 하나마다 UNDYING_DAMAGE 피해. UNDYING_CD 초에 한 번.
 *   또 카론 곁(GUARD_RADIUS)의 내 병력(카론 포함)은 넋 하나마다 받는 피해가 GUARD_PER 줄어든다(최대 GUARD_MAX).
 *   그 대신 정말 쓰러지면 넋을 절반이 아니라 모두 잃는다.
 * 넋 쏟기·꺼지지 않는 넋은 망자의 무게의 잔향 파동 +10% 는 그대로 둔다 (데이터 modifiers).
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageArea, damageUnit, dist2 } from './combat';
import { emit, sound } from './fx';
import { type HeroOwner, applySouls, heroState, heroUnit } from './hero';
import { blockedAt, navOf } from './nav';
import { spawnUnit } from './spawn';
import { refreshUnitStats } from './stats';
import type { BattleState, MechanicOwner, UnitState, Vec2 } from './types';

export const DOC_HOST = 'cha_docHost';
export const DOC_POUR = 'cha_docBone';
export const DOC_UNDYING = 'cha_docToll';
const ASH = '#b9a6ff';

export type ChaDoc = 'host' | 'pour' | 'undying';
const DOC_OF: Record<string, ChaDoc> = { cha_docHost: 'host', cha_docBone: 'pour', cha_docToll: 'undying' };
/** 지금 끼운 카론 교리 (주력이 카론이 아니거나 기본 패시브면 null) */
export function chaDoctrine(s: BattleState): ChaDoc | null {
  return s.loadout.mainCommanderId === 'charon' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const chaDocOf = (s: BattleState, who: MechanicOwner | HeroOwner): ChaDoc | null => (who === 'player' ? chaDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* ── 망령 무리 ── */
export const HOST_ID = 'cha_wraith';
export const HOST_LIFE = 8;
export const HOST_MAX = 6;

/** 「망령 무리」가 일으킨 망령 (살아 있는 것) */
export function hostWraiths(s: BattleState, who: HeroOwner): UnitState[] {
  return s.units.filter((u) => u.chaHost && u.hp > 0 && u.controller === who);
}

/** heroAbsorbPulse 대신: 파동이 터진 자리에서 망령 하나가 일어난다. 일어났으면 true */
export function raiseHost(s: BattleState, ctx: BattleCtx | null, who: HeroOwner, pos: Vec2, h: UnitState): boolean {
  const live = hostWraiths(s, who);
  if (live.length >= HOST_MAX) return false;
  const nav = ctx ? navOf(ctx.mission) : null;
  const at = nav && blockedAt(nav, pos) ? { ...h.pos } : { ...pos };
  const u = spawnUnit(s, HOST_ID, 'player', who, at, h.order.type === 'idle' ? { type: 'idle' } : { ...h.order });
  if (!u) return false;
  u.echo = true; // 쓰러져도 파동·무덤을 남기지 않는다 (망령이 망령을 부르지 않게)
  u.chaHost = true;
  u.expireAt = s.time + HOST_LIFE;
  u.facing = u.turretAngle = h.facing;
  emit(s, 'smoke', at, '#4b4458', { count: 6, speed: 40, life: 1, size: 12, drag: 1, dir: -Math.PI / 2, spread: 0.8 });
  emit(s, 'ring', at, ASH, { life: 0.6, size: u.radius * 5 });
  emit(s, 'ember', at, ASH, { count: 6, speed: 60, life: 0.7, size: 2.6, dir: -Math.PI / 2, spread: 0.7 });
  tally(s, 'host');
  return true;
}

/* ── 넋 쏟기 ── */
export const POUR_MIN = 3;
export const POUR_RADIUS = 240;
export const POUR_DAMAGE = 70;
export const POUR_RECHARGE = 0.8;
/** 쏟은 넋 하나마다 카론이 되찾는 체력 (작아진 뒤 최대 체력 비율) */
export const POUR_HEAL = 0.02;

/** 쏟을 넋 (이 쪽 카론이 거둔 넋 수) */
export const soulsOf = (s: BattleState, who: HeroOwner): number => heroState(s, who)?.souls ?? 0;

/** 넋 쏟기를 쓸 수 있는가 (넋 수만 본다. 사거리는 mechanics 가 본다) */
export const pourReady = (s: BattleState, who: HeroOwner): boolean => soulsOf(s, who) >= POUR_MIN;

/** 넋 쏟기 대상: pos 둘레의 적 (가까운 것부터) */
export function pourTargets(s: BattleState, pos: Vec2): UnitState[] {
  return s.units
    .filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld && dist2(e.pos, pos) <= (POUR_RADIUS + e.radius) ** 2)
    .sort((a, b) => dist2(a.pos, pos) - dist2(b.pos, pos) || a.uid - b.uid);
}

/** 넋을 모두 쏟는다: 넋 하나마다 탄환 하나, 둘레의 적을 차례로 돌며 맞힌다. 돌려주는 값 = 쏟은 넋 수 */
export function pourSouls(s: BattleState, ctx: BattleCtx, who: HeroOwner, h: UnitState, pos: Vec2): number {
  const st = heroState(s, who);
  const n = st?.souls ?? 0;
  if (!st || n < POUR_MIN) return 0;
  const foes = pourTargets(s, pos);
  if (!foes.length) return 0; // 맞을 적이 없으면 넋을 버리지 않는다
  for (let i = 0; i < n && foes.length; i++) {
    // 아직 서 있는 적에게만 차례로 (쓰러진 적에게 탄환을 버리지 않는다)
    const live = foes.filter((x) => x.hp > 0);
    if (!live.length) break;
    const e = live[i % live.length];
    damageUnit(s, ctx, e, POUR_DAMAGE, h.uid, 0);
    for (let k = 1; k <= 3; k++) emit(s, 'ember', { x: h.pos.x + (e.pos.x - h.pos.x) * k / 4, y: h.pos.y + (e.pos.y - h.pos.y) * k / 4 }, ASH, { life: 0.45, size: 3 });
    emit(s, 'spark', e.pos, '#e4dcff', { count: 4, speed: 110, life: 0.3, size: 2.4 });
  }
  st.souls = 0;
  applySouls(s, who, h, 0);
  h.hp = Math.min(h.stats.maxHp, h.hp + h.stats.maxHp * POUR_HEAL * n);
  emit(s, 'ring', pos, ASH, { life: 0.8, size: POUR_RADIUS * 2 });
  emit(s, 'flash', h.pos, '#d8ccff', { life: 0.3, size: h.radius * 4 });
  emit(s, 'smoke', h.pos, '#4b4458', { count: 10, speed: 70, life: 1.2, size: 16, drag: 1 });
  sound(s, 'slash', pos);
  tally(s, 'pour', n);
  return n;
}

/* ── 꺼지지 않는 넋 ── */
export const UNDYING_MIN = 4;
export const UNDYING_HEAL = 0.05;
export const UNDYING_RADIUS = 200;
export const UNDYING_DAMAGE = 14;
export const UNDYING_CD = 15;

/** damageUnit: 쓰러질 피해를 받는 카론이 넋을 태워 버틴다. 버텼으면 true (피해는 없던 것이 된다) */
export function undyingCatch(s: BattleState, ctx: BattleCtx, u: UnitState, dmg: number): boolean {
  if (u.hp - dmg > 0 || u.controller !== 'player' || chaDoctrine(s) !== 'undying') return false;
  const h = heroUnit(s, 'player');
  const st = heroState(s, 'player');
  if (!h || h !== u || !st) return false;
  const n = st.souls ?? 0;
  if (n < UNDYING_MIN || s.time < (st.chaUndyingAt ?? -1e9)) return false;
  st.chaUndyingAt = s.time + UNDYING_CD;
  st.souls = 0;
  applySouls(s, 'player', u, 0);
  u.hp = Math.max(1, u.stats.maxHp * Math.min(1, UNDYING_HEAL * n));
  u.invulnUntil = s.time + 0.6;
  u.hitFlash = 0.15;
  damageArea(s, ctx, 'player', u.pos, UNDYING_RADIUS, UNDYING_DAMAGE * n, 1, u.uid);
  emit(s, 'flash', u.pos, '#d8ccff', { life: 0.35, size: u.radius * 5 });
  emit(s, 'ring', u.pos, ASH, { life: 0.9, size: UNDYING_RADIUS * 2 });
  emit(s, 'ember', u.pos, ASH, { count: 14, speed: 140, life: 0.8, size: 3 });
  emit(s, 'smoke', u.pos, '#4b4458', { count: 10, speed: 80, life: 1.3, size: 18, drag: 1 });
  sound(s, 'duel', u.pos);
  tally(s, 'undying');
  return true;
}

/** 넋이 지키는 둘레 · 넋 하나마다 줄어드는 받는 피해 · 상한 · 다시 거는 간격 */
export const GUARD_RADIUS = 320;
export const GUARD_PER = 0.0075;
export const GUARD_MAX = 0.15;
const GUARD_KEY = 'chaGuard';
const GUARD_EVERY = 0.5;

/** 매 틱 (mechanics 충전 자리): 카론 곁의 내 병력이 넋 수만큼 덜 다친다 (GUARD_EVERY 마다 다시 건다) */
export function guardAura(s: BattleState, who: HeroOwner): void {
  const st = heroState(s, who);
  if (!st || s.time < (st.chaGuardAt ?? 0)) return;
  st.chaGuardAt = s.time + GUARD_EVERY;
  const h = heroUnit(s, who);
  const k = h ? Math.min(GUARD_MAX, GUARD_PER * (st.souls ?? 0)) : 0;
  if (!h || k <= 0) return;
  const until = s.time + GUARD_EVERY + 0.25;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || dist2(u.pos, h.pos) > GUARD_RADIUS * GUARD_RADIUS) continue;
    const b = u.buffs.find((x) => x.key === GUARD_KEY);
    if (b && b.modifiers[0].value === -k) { b.until = until; continue; }
    if (b) { b.modifiers = [{ stat: 'damageTaken', op: 'mul', value: -k }]; b.until = until; }
    else u.buffs.push({ key: GUARD_KEY, until, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -k }] });
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
}

/** hero.ts 쓰러진 순간: 남는 넋 (기본은 절반, 「꺼지지 않는 넋」은 모두 잃는다) */
export function soulsAfterDeath(s: BattleState, who: HeroOwner, souls: number): number {
  return chaDocOf(s, who) === 'undying' ? 0 : Math.floor(souls / 2);
}

/** 봇: 넋 쏟기 — 넋이 넉넉하고(8 이상, 카론이 위태로우면 POUR_MIN) 카론 곁에 적이 몰린 곳 */
export function pourSpot(s: BattleState, who: HeroOwner, castRange: number): Vec2 | null {
  const h = heroUnit(s, who);
  if (!h) return null;
  const souls = soulsOf(s, who);
  const danger = h.hp < h.stats.maxHp * 0.45;
  if (souls < (danger ? POUR_MIN : 10)) return null;
  const reach = castRange + h.radius;
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && dist2(e.pos, h.pos) <= reach * reach);
  let best: Vec2 | null = null, score = 0;
  for (const t of foes) {
    let k = 0;
    for (const e of foes) if (dist2(e.pos, t.pos) <= (POUR_RADIUS + e.radius) ** 2) { const tg = unitById.get(e.defId)?.tags ?? []; k += tg.includes('boss') ? 4 : tg.includes('heavy') ? 2 : 1; }
    if (k > score) { score = k; best = t.pos; }
  }
  return score >= (danger ? 1 : 3) && best ? { ...best } : null;
}
