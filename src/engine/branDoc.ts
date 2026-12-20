/**
 * 5.29 브란 교리 (플레이어 주력만, 조종석 직결 대신). 거신 '무쇠 어미'를 쓰는 방식이 바뀐다.
 *  짓밟기 — 거신이 걸어가는 동안 발밑(몸 둘레 STOMP_REACH)의 작은 적(보스·시설·중장갑·비행 제외)을 밟는다.
 *           피해 STOMP_DMG(거신이 친 것으로 셈해 단계 경험도 오른다), STOMP_STUN 초 넘어지고 옆으로 밀려난다.
 *           한 적은 STOMP_AGAIN 초에 한 번만(밀어 내기는 늘). 서 있으면 밟지 않는다('이동' 명령으로 무리에 막혀 있으면 밟는다).
 *           싸우는 중 곁(CHARGE_SEEK)에 작은 적이 CHARGE_MIN 기 이상 모이면 CHARGE_EVERY 초마다 그쪽으로 CHARGE_DIST 내디디며 길 위를 밟는다.
 *  긴급 탈출 — 거신이 쓰러지면 조종석(brn_pod)이 튀어나와 기지로 달린다. 기지에 닿거나 EJECT_SURVIVE 초 버티면
 *           남은 부활 대기가 EJECT_KEEP 배로 준다. 조종석이 부서지면 평소대로 기다린다.
 *  어미의 방패 — 거신 곁(SHIELD_R)의 내 병력이 받는 피해 중 SHIELD_SHARE 를 거신이 대신 받는다(거신 장갑은 무시, 받는 피해 배율은 적용).
 *           그 대신 거신 최대 체력 +12% (데이터 쪽 수정자).
 * 기본 패시브(조종석 직결)는 수정자뿐이라 교리를 끼우면 저절로 꺼진다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit } from './combat';
import { emit, sound } from './fx';
import { heroState, heroUnit } from './hero';
import { navOf, blockedAt } from './nav';
import { spawnUnit } from './spawn';
import type { BattleState, UnitState, Vec2 } from './types';

export const DOC_STOMP = 'brn_docCrew';
export const DOC_EJECT = 'brn_docRampage';
export const DOC_SHIELD = 'brn_docBond';
export const BRN_HERO = 'brn_colossus';
export const BRN_POD = 'brn_pod';
export const BRN_COLOR = '#e8b04a';

/** 짓밟기: 판정 간격(초) · 그동안 이만큼은 걸어야 밟는다 · 몸 둘레에서 더 닿는 거리 · 피해 · 넘어짐(초) · 밀어내는 거리 · 같은 적을 다시 밟기까지(초) */
export const STOMP_EVERY = 0.25;
export const STOMP_MOVE = 4;
export const STOMP_REACH = 22;
export const STOMP_DMG = 40;
export const STOMP_STUN = 0.6;
export const STOMP_PUSH = 18;
export const STOMP_AGAIN = 1.2;
/** 싸우는 중 돌진: 간격(초) · 몸 둘레에서 찾는 거리 · 이만큼 모여 있어야 · 내딛는 거리 */
export const CHARGE_EVERY = 4;
export const CHARGE_SEEK = 150;
export const CHARGE_MIN = 2;
export const CHARGE_DIST = 110;
/** 긴급 탈출: 무적(초) · 버티면 되는 시간(초) · 기지에서 이만큼 안에 닿으면 · 남은 부활 대기에 곱하는 값 · 튀어나오는 거리 */
export const EJECT_GUARD = 1;
export const EJECT_SURVIVE = 12;
export const EJECT_HOME = 110;
export const EJECT_KEEP = 0.35;
export const EJECT_HOP = 70;
/** 어미의 방패: 거신 둘레 · 대신 받는 몫 */
export const SHIELD_R = 230;
export const SHIELD_SHARE = 0.3;

export type BrnDoc = 'stomp' | 'eject' | 'shield';
const DOC_OF: Record<string, BrnDoc> = { [DOC_STOMP]: 'stomp', [DOC_EJECT]: 'eject', [DOC_SHIELD]: 'shield' };
export function brnDoctrine(s: BattleState): BrnDoc | null {
  return s.loadout.mainCommanderId === 'bran' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}

function docState(s: BattleState): NonNullable<BattleState['brnDoc']> {
  return (s.brnDoc ??= { heroUid: null, next: 0, hit: {}, stomps: 0, saved: 0, shared: 0 });
}

/** 밟을 수 있는 작은 적인가 */
export function stompable(u: UnitState): boolean {
  if (u.side !== 'enemy' || u.hp <= 0) return false;
  const def = unitById.get(u.defId);
  if (!def || def.stats.moveSpeed <= 0) return false;
  return !def.tags.some((t) => t === 'boss' || t === 'structure' || t === 'heavy' || t === 'air');
}

function basePoint(ctx: BattleCtx) {
  return ctx.mission.map.points.find((p) => p.kind === 'playerBase');
}

/** 한 틱 (updateHeroes 다음에 부른다) */
export function updateBranDoc(s: BattleState, ctx: BattleCtx): void {
  const doc = brnDoctrine(s);
  if (!doc) return;
  const st = docState(s);
  const h = heroUnit(s, 'player');
  if (doc === 'eject') updateEject(s, ctx, st, h);
  if (h) { st.heroUid = h.uid; st.lastPos = { x: h.pos.x, y: h.pos.y }; }
  else st.heroUid = null;
  if (doc === 'stomp' && h) updateStomp(s, ctx, st, h);
}

/* ───────────── 짓밟기 ───────────── */

function updateStomp(s: BattleState, ctx: BattleCtx, st: NonNullable<BattleState['brnDoc']>, h: UnitState): void {
  if (s.time >= (st.chargeAt ?? 0) && tryCharge(s, ctx, st, h)) return;
  if (s.time < st.next) return;
  const from = st.stepFrom;
  st.next = s.time + STOMP_EVERY;
  st.stepFrom = { x: h.pos.x, y: h.pos.y };
  // 걷는 중: 실제로 움직였거나, '이동' 명령을 받고 아직 닿지 않았다 (무리에 막혀 서 있어도 밟아 헤치고 나간다)
  const moved = !!from && (h.pos.x - from.x) ** 2 + (h.pos.y - from.y) ** 2 >= STOMP_MOVE * STOMP_MOVE;
  const pushing = h.order.type === 'move' && (h.order.pos.x - h.pos.x) ** 2 + (h.order.pos.y - h.pos.y) ** 2 > 40 * 40;
  if (!moved && !pushing) return;
  stompAlong(s, ctx, st, h, h.pos, h.pos);
}

/**
 * 싸우는 중 돌진: 곁(CHARGE_SEEK)에 작은 적이 CHARGE_MIN 기 이상 있으면 그 한가운데를 향해 CHARGE_DIST 만큼 내디디며
 * 지나간 길 위의 작은 적을 모두 밟는다. 그냥 '이동' 명령을 받아 걷는 중이거나 귀환 집중 중이면 하지 않는다.
 */
function tryCharge(s: BattleState, ctx: BattleCtx, st: NonNullable<BattleState['brnDoc']>, h: UnitState): boolean {
  if (h.order.type === 'move' || (h.channelUntil !== undefined && h.channelUntil > s.time) || s.time < h.slowUntil && h.slowFactor <= 0) return false;
  const seek = h.radius + CHARGE_SEEK;
  let x = 0, y = 0, n = 0;
  for (const u of s.units) {
    if (!stompable(u)) continue;
    if ((u.pos.x - h.pos.x) ** 2 + (u.pos.y - h.pos.y) ** 2 > (seek + u.radius) ** 2) continue;
    x += u.pos.x; y += u.pos.y; n++;
  }
  if (n < CHARGE_MIN) return false;
  st.chargeAt = s.time + CHARGE_EVERY;
  const cx = x / n - h.pos.x, cy = y / n - h.pos.y;
  const len = Math.hypot(cx, cy);
  const a = len > 1 ? Math.atan2(cy, cx) : h.facing;
  const dist = Math.min(CHARGE_DIST, len + h.radius * 0.6);
  const nav = navOf(ctx.mission);
  const from = { x: h.pos.x, y: h.pos.y };
  let to = { ...from };
  for (let k = 1; k <= 10; k++) {
    const p = { x: from.x + Math.cos(a) * dist * (k / 10), y: from.y + Math.sin(a) * dist * (k / 10) };
    if (nav && blockedAt(nav, p)) break;
    to = p;
  }
  h.pos = to; h.vel.x = 0; h.vel.y = 0; h.path = undefined;
  h.leapFrom = from; h.leapAt = s.time;
  h.facing = a; h.turretAngle = a;
  st.charges = (st.charges ?? 0) + 1;
  stompAlong(s, ctx, st, h, from, to);
  emit(s, 'smoke', from, '#8a7a62', { count: 5, speed: 60, life: 0.7, size: h.radius * 0.6, drag: 1.5 });
  sound(s, 'boomSmall', to);
  return true;
}

/** 거신 발밑(from→to 길 둘레 몸 반지름 + STOMP_REACH)의 작은 적을 밟는다 */
function stompAlong(s: BattleState, ctx: BattleCtx, st: NonNullable<BattleState['brnDoc']>, h: UnitState, from: Vec2, to: Vec2): void {
  const reach = h.radius + STOMP_REACH;
  const nav = navOf(ctx.mission);
  const { width, height } = ctx.mission.map;
  const sx = to.x - from.x, sy = to.y - from.y, sl = sx * sx + sy * sy;
  let n = 0;
  for (const u of s.units) {
    if (!stompable(u)) continue;
    // 길 위에서 가장 가까운 점
    const k = sl > 0 ? Math.max(0, Math.min(1, ((u.pos.x - from.x) * sx + (u.pos.y - from.y) * sy) / sl)) : 0;
    const px = from.x + sx * k, py = from.y + sy * k;
    const dx = u.pos.x - px, dy = u.pos.y - py;
    const d = Math.hypot(dx, dy);
    if (d > reach + u.radius) continue;
    // 밟는 피해·넘어짐은 한 적에게 STOMP_AGAIN 초에 한 번. 밀어 내기는 늘 (거신이 무리를 헤치고 지나가게)
    if ((st.hit[u.uid] ?? -99) + STOMP_AGAIN <= s.time) {
      st.hit[u.uid] = s.time;
      n++;
      damageUnit(s, ctx, u, STOMP_DMG, h.uid);
      emit(s, 'debris', u.pos, '#6b5a44', { count: 3, speed: 120, life: 0.45, size: 2.6 });
      if (u.hp <= 0) continue;
      u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + STOMP_STUN);
      u.cooldown = Math.max(u.cooldown, STOMP_STUN);
      u.popAt = s.time;
    }
    // 길 바깥쪽으로 밀어 낸다 (길 한가운데에 있으면 uid 로 좌우를 정한다)
    const ux = d > 0.5 ? dx / d : (sl > 0 ? -sy / Math.sqrt(sl) : Math.cos(u.uid)) * (u.uid % 2 ? 1 : -1);
    const uy = d > 0.5 ? dy / d : (sl > 0 ? sx / Math.sqrt(sl) : Math.sin(u.uid)) * (u.uid % 2 ? 1 : -1);
    const push = Math.max(STOMP_PUSH, reach + u.radius - d);
    const p2 = { x: Math.max(4, Math.min(width - 4, u.pos.x + ux * push)), y: Math.max(4, Math.min(height - 4, u.pos.y + uy * push)) };
    if (nav && blockedAt(nav, p2)) continue;
    u.pos = p2; u.path = undefined; u.vel.x = 0; u.vel.y = 0;
  }
  if (n) {
    st.stomps += n;
    emit(s, 'ring', to, BRN_COLOR, { life: 0.3, size: reach * 2 });
    emit(s, 'debris', to, '#6b5a44', { count: 4, speed: 150, life: 0.5, size: 3 });
    if (n >= 3) sound(s, 'boomSmall', to);
  }
  // 오래된 기록은 가끔 비운다
  if (s.time - (st.pruneAt ?? 0) > 10) {
    st.pruneAt = s.time;
    for (const key of Object.keys(st.hit)) if (st.hit[+key] + STOMP_AGAIN < s.time) delete st.hit[+key];
  }
}

/* ───────────── 긴급 탈출 ───────────── */

/** 지금 달리는 조종석 */
export function livePod(s: BattleState): UnitState | undefined {
  const p = s.brnDoc?.pod;
  return p ? s.units.find((u) => u.uid === p.uid && u.hp > 0) : undefined;
}

function updateEject(s: BattleState, ctx: BattleCtx, st: NonNullable<BattleState['brnDoc']>, h: UnitState | undefined): void {
  const hs = heroState(s, 'player');
  // 거신이 방금 쓰러졌다 → 조종석이 튀어나온다
  if (!h && st.heroUid !== null && st.lastPos && hs && !hs.evacuated && hs.respawnAt !== null) ejectPod(s, ctx, st, st.lastPos);
  const pod = st.pod;
  if (!pod) return;
  const u = livePod(s);
  if (!u) { st.pod = undefined; return; } // 부서졌다: 평소대로 기다린다
  const b = basePoint(ctx);
  const home = b ? (u.pos.x - b.pos.x) ** 2 + (u.pos.y - b.pos.y) ** 2 <= (b.radius + EJECT_HOME) ** 2 : false;
  if (home || s.time >= pod.until) {
    st.pod = undefined;
    st.saved++;
    u.expireAt = s.time;
    if (hs && hs.respawnAt !== null && hs.respawnAt > s.time) hs.respawnAt = s.time + (hs.respawnAt - s.time) * EJECT_KEEP;
    emit(s, 'ring', u.pos, BRN_COLOR, { life: 0.8, size: 90 });
    emit(s, 'spark', u.pos, '#ffd48a', { count: 12, speed: 150, life: 0.5, size: 2.6, drag: 2 });
    sound(s, 'ready', u.pos);
    return;
  }
  // 기지로 달린다 (다른 명령을 받아도 다시 기지로)
  if (b && (u.order.type !== 'move' || (u.order.pos.x - b.pos.x) ** 2 + (u.order.pos.y - b.pos.y) ** 2 > 1)) {
    u.order = { type: 'move', pos: { x: b.pos.x, y: b.pos.y } };
    u.targetUid = null;
  }
}

function ejectPod(s: BattleState, ctx: BattleCtx, st: NonNullable<BattleState['brnDoc']>, at: Vec2): void {
  const b = basePoint(ctx);
  const a = b ? Math.atan2(b.pos.y - at.y, b.pos.x - at.x) : 0;
  const nav = navOf(ctx.mission);
  let to = { x: at.x + Math.cos(a) * EJECT_HOP, y: at.y + Math.sin(a) * EJECT_HOP };
  if (nav && blockedAt(nav, to)) to = { ...at };
  const u = spawnUnit(s, BRN_POD, 'player', 'player', to, b ? { type: 'move', pos: { ...b.pos } } : { type: 'idle' });
  if (!u) return;
  u.invulnUntil = s.time + EJECT_GUARD;
  u.leapFrom = { ...at }; u.leapAt = s.time;
  u.facing = a; u.turretAngle = a;
  st.pod = { uid: u.uid, until: s.time + EJECT_SURVIVE };
  emit(s, 'flash', at, '#ffd48a', { life: 0.3, size: 60 });
  emit(s, 'spark', at, BRN_COLOR, { count: 14, speed: 200, life: 0.5, size: 2.8, drag: 2 });
  emit(s, 'smoke', at, '#9fb4c0', { count: 6, speed: 70, life: 0.9, size: 14, drag: 1.5 });
  sound(s, 'thrust', at);
}

/* ───────────── 어미의 방패 ───────────── */

let heroCache: { s: BattleState | null; t: number; u: UnitState | undefined } = { s: null, t: -1, u: undefined };

/**
 * combat.damageUnit 에서 장갑·방어막 전에 부른다: 거신 곁의 내 병력이 받을 피해 중 SHIELD_SHARE 를 거신이 대신 받는다.
 * 돌려주는 값 = 병력이 받을 나머지 피해
 */
export function motherShield(s: BattleState, ctx: BattleCtx, u: UnitState, dmg: number): number {
  if (dmg <= 0 || u.side !== 'player' || u.controller !== 'player' || u.defId === BRN_HERO || u.defId === BRN_POD) return dmg;
  if (heroCache.s !== s || heroCache.t !== s.time) heroCache = { s, t: s.time, u: heroUnit(s, 'player') };
  const h = heroCache.u;
  if (!h || h.hp <= 0) return dmg;
  const r = SHIELD_R + u.radius;
  if ((u.pos.x - h.pos.x) ** 2 + (u.pos.y - h.pos.y) ** 2 > r * r) return dmg;
  const take = dmg * SHIELD_SHARE;
  const st = docState(s);
  st.shared += take;
  damageUnit(s, ctx, h, take, null, 1e9);
  if (s.time - (st.fxAt ?? -9) > 0.15) {
    st.fxAt = s.time;
    for (let k = 1; k <= 2; k++) emit(s, 'ember', { x: u.pos.x + (h.pos.x - u.pos.x) * k / 3, y: u.pos.y + (h.pos.y - u.pos.y) * k / 3 }, BRN_COLOR, { life: 0.35, size: 2.6 });
    emit(s, 'ring', u.pos, BRN_COLOR, { life: 0.25, size: u.radius * 2.6 });
  }
  return dmg - take;
}
