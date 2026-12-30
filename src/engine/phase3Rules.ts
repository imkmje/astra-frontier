/**
 * 5.11 페이즈 3 「땅 밑」 작전 규칙 셋 + 뿌리 보스 장치.
 *
 * - 땅속 길(MissionDef.tunnels): 입구 둘이 짝. 쓸 수 있는 편의 병력이 한쪽 입구 둘레에 들어서면(그리로 가라는 명령이거나,
 *   반대쪽 입구로 나가는 편이 목표에 훨씬 가까우면) 땅속으로 사라졌다가 travel 초 뒤 짝 입구로 나온다.
 *   지나는 동안은 노릴 수도 다칠 수도 없다. 나온 뒤 PASSAGE_REUSE 초 동안은 다시 들어가지 않는다(왕복 막기).
 *   웨이브에 tunnelId 를 주면 적이 그 길로 솟아 나온다.
 * - 무너지는 굴(MissionDef.collapses): 예고 원이 warn 초 깜빡인 뒤 안의 유닛(양편)이 피해를 입고, 그 자리는 blockFor 초 동안
 *   지나갈 수 없다(들어간 유닛을 바깥으로 밀어낸다). spawnWave 가 있으면 구멍에서 그 웨이브가 솟는다.
 * - 뿌리 번짐(UnitDef.creep): 뿌리 마디 둘레에 검붉은 원이 자란다. 그 위의 우리 병력은 초당 최대 체력의 일부를 잃고,
 *   'corrupted' 적은 회복한다(보스는 빼고). 원천이 쓰러지면 원이 몇 초에 걸쳐 걷힌다.
 * - 뿌리 보스 장치: 하위 마디 내뻗기(sprout) · 땅속에 잠겼다 솟으며 무너뜨리기(submerge) · 맥동(pulse).
 *
 * 상태는 BattleState.p3 하나에 모은다. 화면(renderer.drawPhase3)도 이것과 mission.tunnels 만 읽는다.
 * 위의 필드가 하나도 없는 작전은 p3 를 만들지 않는다 (예전 작전은 그대로).
 */
import { josa } from './josa';
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2, killUnit } from './combat';
import { sendUnderground } from './deep';
import { emit, sound } from './fx';
import { blockedAt, navOf, navWithHoles, type Nav } from './nav';
import { radioOnce } from './radio';
import { randRange } from './rng';
import { spawnUnit } from './spawn';
import type { BattleState, CollapseDef, Phase3State, TunnelDef, UnitDef, UnitState, Vec2 } from './types';

/** 땅속 길 기본 이동 시간(초) */
export const TUNNEL_TRAVEL = 3;
/** 나온 뒤 다시 들어가지 않는 시간(초) */
export const PASSAGE_REUSE = 4;
/** 번짐 피해·회복 간격(초) */
export const CREEP_TICK = 0.5;
export const CREEP_COLOR = '#7a1420';
export const HOLE_COLOR = '#ff3a2a';
export const TUNNEL_COLOR = '#b89a64';

type Phase3Hole = Phase3State['holes'][number];

const defOf = (u: UnitState) => unitById.get(u.defId);
const tagged = (u: UnitState, t: string) => !!defOf(u)?.tags.includes(t as never);

/** 이 작전에 땅 밑 규칙이 있는가 (없으면 아무것도 하지 않는다) */
const rootKit = new Map<string, boolean>();
/** 이 병종이 땅 밑 장치(번짐·내뻗기·잠기기·맥동)를 가졌는가 (병종별로 한 번만 계산) */
function hasRootKit(u: UnitState): boolean {
  let v = rootKit.get(u.defId);
  if (v === undefined) { const d = defOf(u); v = !!(d && (d.creep || d.sprout || d.submerge || d.pulse)); rootKit.set(u.defId, v); }
  return v;
}

function needsP3(s: BattleState, ctx: BattleCtx): boolean {
  return !!s.p3 || !!ctx.mission.tunnels?.length || !!ctx.mission.collapses?.length || s.units.some(hasRootKit);
}

export function p3Of(s: BattleState): Phase3State {
  return (s.p3 ??= { next: {}, holes: [], creeps: [], creepTickAt: 0 });
}

/** 매 틱 (지형 밀어내기 뒤): 땅속 길 · 무너지는 굴 · 번짐 · 보스 장치 */
export function updatePhase3(s: BattleState, ctx: BattleCtx, dt: number): void {
  if (s.outcome !== 'running' || !needsP3(s, ctx)) return;
  const st = p3Of(s);
  updateBossKit(s, ctx);
  updateCollapses(s, ctx, st);
  updateHoles(s, ctx, st);
  updateTunnels(s, ctx);
  updateCreep(s, ctx, st, dt);
}

/* ───────────── 땅속 길 ───────────── */

/** 땅속 길이 열려 있는가 (openAfter 목표를 이뤘는가) */
export function tunnelOpen(s: BattleState, t: TunnelDef): boolean {
  return !t.openAfter || s.objectiveCompletedAt[t.openAfter] !== undefined;
}

function sideOk(t: TunnelDef, u: UnitState): boolean {
  const side = t.side ?? 'player';
  return side === 'both' || side === u.side;
}

/** 땅속 길을 쓸 수 있는 병력: 걷는 병력 (시설·공중·보스·선로를 따르는 것·방어 시설 제외) */
function canPass(s: BattleState, u: UnitState): boolean {
  if (u.hp <= 0 || u.tunnelTo || u.controller === 'defense' || u.stats.moveSpeed <= 0 || u.siegeState !== 'mobile') return false;
  if (u.order.type === 'followPath' || s.time < (u.passageReadyAt ?? 0)) return false;
  const d = defOf(u);
  return !!d && !d.tags.includes('structure') && !d.tags.includes('air') && !d.tags.includes('boss');
}

/** 지금 가려는 곳 (없으면 null) */
function goalOf(s: BattleState, ctx: BattleCtx, u: UnitState): Vec2 | null {
  const o = u.order;
  if (o.type === 'move' || o.type === 'attackMove') return o.pos;
  if (o.type === 'attack') return s.units.find((t) => t.uid === o.targetUid)?.pos ?? null;
  if (o.type === 'advance') return o.via ?? ctx.pointDefs.get(o.pointId)?.pos ?? null;
  return null;
}

/** 입구 둘레에서 나올 자리 (병력마다 조금씩 다른 곳) */
function exitSpot(ctx: BattleCtx, at: Vec2, radius: number, uid: number): Vec2 {
  for (let k = 0; k < 6; k++) {
    const a = uid * 2.399 + k * 1.3;
    const d = radius * (0.35 + 0.1 * (uid % 4)) * (1 - k * 0.12);
    const p = { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d };
    if (!blocked(ctx, p)) return p;
  }
  return { x: at.x, y: at.y };
}

/** 땅속 길로 들여보낸다: travel 초 뒤 to 입구 둘레로 나온다 */
export function enterTunnel(s: BattleState, ctx: BattleCtx, u: UnitState, t: TunnelDef, to: Vec2): void {
  const travel = t.travel ?? TUNNEL_TRAVEL;
  sendUnderground(s, u, exitSpot(ctx, to, t.radius, u.uid), s.time + travel);
  u.passage = true;
  u.passageReadyAt = s.time + travel + PASSAGE_REUSE;
}

function updateTunnels(s: BattleState, ctx: BattleCtx): void {
  // 다 지나온 병력: 표시를 지운다 (나오는 것은 deep.updateBurrow 가 한다)
  for (const u of s.units) if (u.passage && !u.tunnelTo) u.passage = false;
  const list = ctx.mission.tunnels;
  if (!list?.length) return;
  for (const t of list) {
    if (!tunnelOpen(s, t)) continue;
    const r2 = t.radius * t.radius;
    for (const u of s.units) {
      if (!sideOk(t, u) || !canPass(s, u)) continue;
      const inA = dist2(u.pos, t.a) <= r2, inB = !inA && dist2(u.pos, t.b) <= r2;
      if (!inA && !inB) continue;
      const here = inA ? t.a : t.b, there = inA ? t.b : t.a;
      const goal = goalOf(s, ctx, u);
      if (!goal) continue;
      // 입구로 가라고 했다 → 건너가서 멈춘다
      const intoMouth = dist2(goal, here) <= r2;
      // 건너가는 편이 목표에 훨씬 가깝다 → 건너가서 하던 일을 잇는다
      const shortcut = Math.sqrt(dist2(there, goal)) + 200 < Math.sqrt(dist2(u.pos, goal));
      if (!intoMouth && !shortcut) continue;
      if (intoMouth) { u.order = { type: 'idle' }; u.post = undefined; u.targetUid = null; }
      enterTunnel(s, ctx, u, t, there);
      if (u.side === 'player') radioOnce(s, `tunnel:${t.id}`, '관제', `${josa(t.label ?? '땅속 길', '으로/로')} 들어갑니다. ${Math.round(t.travel ?? TUNNEL_TRAVEL)}초 뒤 반대쪽 입구로 나옵니다.`, 'info');
    }
  }
}

/** 웨이브 병력이 땅속 길로 솟아 나온다 (simulation.updateWaves 가 부른다) */
export function arriveByTunnel(s: BattleState, ctx: BattleCtx, u: UnitState, tunnelId: string): void {
  const t = ctx.mission.tunnels?.find((x) => x.id === tunnelId);
  if (!t) return;
  u.pos = { x: t.a.x + randRange(s, -10, 10), y: t.a.y + randRange(s, -10, 10) };
  enterTunnel(s, ctx, u, t, t.b);
}

/* ───────────── 무너지는 굴 ───────────── */

const collapseKey = (c: CollapseDef, i: number) => c.id ?? `c${i}`;

function resolvePos(ctx: BattleCtx, p: Vec2 | string): Vec2 | null {
  return typeof p === 'string' ? ctx.pointDefs.get(p)?.pos ?? null : p;
}

/** 예고 원을 띄운다 (warn 초 뒤 무너진다) */
export function startCollapse(s: BattleState, pos: Vec2, o: { radius: number; warn: number; damage: number; blockFor: number; hits?: 'both' | 'player'; spawnWave?: string; source?: number; follow?: number }): Phase3Hole {
  const st = p3Of(s);
  const h: Phase3Hole = {
    pos: { x: pos.x, y: pos.y }, radius: o.radius, warnAt: s.time, hitAt: s.time + o.warn, openUntil: s.time + o.warn + o.blockFor,
    damage: o.damage, hits: o.hits ?? 'both', hit: false, spawnWave: o.spawnWave, source: o.source, follow: o.follow,
  };
  st.holes.push(h);
  if (o.blockFor > 0) {
    emit(s, 'debris', pos, '#6a5a48', { count: 6, speed: 40, life: o.warn, size: 2.2 });
    sound(s, 'warn', pos);
  }
  return h;
}

function updateCollapses(s: BattleState, ctx: BattleCtx, st: Phase3State): void {
  const list = ctx.mission.collapses;
  if (!list?.length) return;
  list.forEach((c, i) => {
    const key = collapseKey(c, i);
    if (c.until && s.objectiveCompletedAt[c.until] !== undefined) return;
    let base = 0;
    if (c.after) {
      const done = s.objectiveCompletedAt[c.after];
      if (done === undefined) return;
      base = done;
    }
    if (st.next[key] === undefined) st.next[key] = base + (c.at ?? c.every ?? 0);
    if (s.time < st.next[key]) return;
    st.next[key] = c.every ? s.time + c.every : Infinity;
    const at = resolvePos(ctx, c.pos);
    if (!at) return;
    const sp = c.spread ?? 0;
    const pos = sp > 0 ? { x: at.x + randRange(s, -sp, sp), y: at.y + randRange(s, -sp, sp) } : at;
    let wave = c.spawnWave;
    if (wave && c.spawnTimes !== undefined) {
      const n = (st.spawned ??= {})[key] ?? 0;
      if (n >= c.spawnTimes) {
        wave = undefined;
        radioOnce(s, `hole_dry:${key}`, '관제', '무너진 구멍에서 더는 나오는 것이 없습니다. 남은 적을 정리하고 장치를 쥐십시오.', 'info');
      } else st.spawned[key] = n + 1;
    }
    startCollapse(s, pos, { radius: c.radius, warn: c.warn, damage: c.damage, blockFor: c.blockFor, hits: c.hits, spawnWave: wave });
    radioOnce(s, 'collapse_first', '관제', `땅이 갈라집니다! 붉은 원 안이 ${Math.round(c.warn)}초 뒤 무너집니다. 적이든 우리든 휩쓸립니다. 빠져나오십시오.`, 'warn');
  });
}

function updateHoles(s: BattleState, ctx: BattleCtx, st: Phase3State): void {
  if (!st.holes.length) return;
  for (const h of st.holes) {
    if (h.hit) continue;
    // 따라가는 원 (굴벌레 보스): 원천이 있는 자리로 옮긴다
    if (h.follow !== undefined) {
      const f = s.units.find((u) => u.uid === h.follow && u.hp > 0);
      if (f) h.pos = { x: f.pos.x, y: f.pos.y };
    }
    if (s.time < h.hitAt) continue;
    h.hit = true;
    collapseHit(s, ctx, h);
  }
  st.holes = st.holes.filter((h) => !h.hit || s.time < h.openUntil);
  pushOut(s, st);
}

function collapseHit(s: BattleState, ctx: BattleCtx, h: Phase3Hole): void {
  const pulse = h.openUntil <= h.hitAt;
  for (const u of s.units) {
    if (u.hp <= 0 || u.uid === h.source || u.tunnelTo) continue;
    if (h.hits === 'player' && u.side !== 'player') continue;
    if (dist2(u.pos, h.pos) > (h.radius + u.radius) ** 2) continue;
    // 굴이 무너지는 것은 하늘을 나는 것에 닿지 않는다
    if (!pulse && tagged(u, 'air')) continue;
    damageUnit(s, ctx, u, h.damage);
  }
  if (pulse) {
    emit(s, 'ring', h.pos, HOLE_COLOR, { life: 0.6, size: h.radius * 2 });
    emit(s, 'flash', h.pos, '#ff6a5a', { life: 0.3, size: h.radius * 0.8 });
    sound(s, 'boomBig', h.pos);
    s.shake = Math.max(s.shake, 0.5);
    return;
  }
  emit(s, 'debris', h.pos, '#5a4a3a', { count: 22, speed: 220, life: 1, size: 3.5 });
  emit(s, 'smoke', h.pos, '#2a2420', { count: 10, speed: 70, life: 2.2, size: h.radius * 0.5, drag: 1 });
  sound(s, 'boomBig', h.pos);
  s.shake = Math.max(s.shake, 0.6);
  if (h.spawnWave) spawnFromHole(s, ctx, h);
}

/** 구멍에서 웨이브(fromCollapse)가 솟는다: 웨이브 병력을 구멍 가장자리에 한꺼번에 */
function spawnFromHole(s: BattleState, ctx: BattleCtx, h: Phase3Hole): void {
  const w = ctx.mission.waves.find((x) => x.id === h.spawnWave);
  if (!w) return;
  const mul = s.waveMods?.count ?? 1;
  const ids = w.groups.flatMap((g) => Array.from({ length: Math.max(1, Math.round(g.count * mul)) }, () => g.unitId));
  if (s.waveStartedAt[w.id] === undefined) s.waveStartedAt[w.id] = s.time;
  // 웨이브 기계는 이 웨이브를 다 나온 것으로 본다 (다 쓰러뜨리면 격퇴로 센다)
  s.waveSpawned[w.id] = 1e9;
  const target = w.targetPointId ?? 'playerBase';
  ids.forEach((id, i) => {
    const a = (i / Math.max(1, ids.length)) * Math.PI * 2 + randRange(s, 0, 0.5);
    const p = { x: h.pos.x + Math.cos(a) * (h.radius + 18), y: h.pos.y + Math.sin(a) * (h.radius + 18) };
    const u = spawnUnit(s, id, 'enemy', 'enemyAI', p, { type: 'advance', pointId: target }, w.id);
    if (u) u.emergedAt = s.time;
  });
  radioOnce(s, `hole_wave:${w.id}`, '관제', '무너진 구멍에서 무언가 기어 나옵니다!', 'warn');
}

/** 열린 구멍 안의 걷는 병력을 가장자리 밖으로 밀어낸다 (선로를 따르는 것·땅속을 지나는 것·움직이지 않는 것 제외) */
function pushOut(s: BattleState, st: Phase3State): void {
  for (const h of st.holes) {
    if (!h.hit || h.openUntil <= h.hitAt) continue;
    for (const u of s.units) {
      if (u.hp <= 0 || u.tunnelTo || u.uid === h.source || u.order.type === 'followPath' || u.stats.moveSpeed <= 0 || tagged(u, 'air')) continue;
      const min = h.radius + u.radius * 0.6;
      const dx = u.pos.x - h.pos.x, dy = u.pos.y - h.pos.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 1;
      const nx = d2 > 0 ? dx / d : Math.cos(u.uid), ny = d2 > 0 ? dy / d : Math.sin(u.uid);
      u.pos.x = h.pos.x + nx * min;
      u.pos.y = h.pos.y + ny * min;
      // 정면으로 부딪치면 가장자리를 따라 미끄러진다 (바위와 같게)
      const sp = Math.hypot(u.vel.x, u.vel.y);
      if (sp > 0) {
        let tx = -ny, ty = nx;
        if (tx * u.vel.x + ty * u.vel.y < 0) { tx = -tx; ty = -ty; }
        u.pos.x += tx * sp / 30;
        u.pos.y += ty * sp / 30;
      }
    }
  }
}

/** (5.12) 지금 열려 막힌 구멍들 (길찾기가 바위처럼 돌아간다) */
export function openHoles(s: BattleState): Phase3Hole[] {
  const hs = s.p3?.holes;
  if (!hs?.length) return [];
  return hs.filter((h) => h.hit && h.openUntil > s.time && h.openUntil > h.hitAt);
}

let navMemo: { s: BattleState | null; t: number; nav: Nav | null } = { s: null, t: -1, nav: null };
/** (5.12) 지금 걷는 길찾기에 쓸 길판: 바위 + 열린 구멍. 같은 틱 안에서는 한 번만 만든다 */
export function navNow(s: BattleState, ctx: BattleCtx): Nav | null {
  if (!s.p3?.holes.length) return navOf(ctx.mission);
  if (navMemo.s === s && navMemo.t === s.time) return navMemo.nav;
  const nav = navWithHoles(ctx.mission, openHoles(s));
  navMemo = { s, t: s.time, nav };
  return nav;
}

/** 이 자리가 지금 무너져 막혀 있는가 */
export function holeAt(s: BattleState, p: Vec2): boolean {
  return !!s.p3?.holes.some((h) => h.hit && h.openUntil > s.time && h.openUntil > h.hitAt && dist2(p, h.pos) < h.radius * h.radius);
}

/* ───────────── 뿌리 번짐 ───────────── */

function updateCreep(s: BattleState, ctx: BattleCtx, st: Phase3State, dt: number): void {
  // 원천 찾기·자라기
  const seen = new Set<number>();
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    const c = defOf(u)?.creep;
    if (!c) continue;
    seen.add(u.uid);
    let e = st.creeps.find((x) => x.uid === u.uid);
    if (!e) {
      e = { uid: u.uid, x: u.pos.x, y: u.pos.y, r: 0, max: c.maxRadius, alive: true, drainPct: c.drainPct ?? 0.02, healPct: c.healPct ?? 0.02, grow: c.grow ?? 20, retract: c.retract ?? 4 };
      st.creeps.push(e);
    }
    e.x = u.pos.x; e.y = u.pos.y;
    const target = c.steps?.length
      ? c.maxRadius * c.steps.filter((h) => u.hp / u.stats.maxHp < h).length / c.steps.length
      : c.maxRadius;
    if (e.r < target) e.r = Math.min(target, e.r + (c.maxRadius / Math.max(0.1, e.grow)) * dt);
  }
  // 원천이 쓰러졌다: 걷힌다
  for (const e of st.creeps) {
    if (seen.has(e.uid)) continue;
    if (e.alive) { e.alive = false; emit(s, 'smoke', { x: e.x, y: e.y }, '#3a1418', { count: 6, speed: 40, life: 1.5, size: 30, drag: 1 }); }
    e.r = Math.max(0, e.r - (e.max / Math.max(0.1, e.retract)) * dt);
  }
  st.creeps = st.creeps.filter((e) => e.alive || e.r > 0);
  if (!st.creeps.length || s.time < st.creepTickAt) return;
  st.creepTickAt = s.time + CREEP_TICK;
  let drained = false;
  for (const u of s.units) {
    if (u.hp <= 0 || u.tunnelTo) continue;
    const player = u.side === 'player';
    if (player ? tagged(u, 'air') || tagged(u, 'structure') : !tagged(u, 'corrupted')) continue;
    const e = st.creeps.find((x) => x.r > 0 && dist2(u.pos, x) <= x.r * x.r);
    if (!e) continue;
    if (player) {
      const loss = u.stats.maxHp * e.drainPct * CREEP_TICK;
      if (u.hp - loss <= 0) killUnit(s, ctx, u);
      else { u.hp -= loss; u.hurtAt = s.time; }
      drained = true;
    } else if (u.hp < u.stats.maxHp && !tagged(u, 'boss')) {
      // 보스는 번짐으로 아물지 않는다 (큰 체력의 2% 는 초당 수백이라 쓰러뜨릴 수 없게 된다)
      u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * e.healPct * CREEP_TICK);
    }
  }
  if (drained) radioOnce(s, 'creep_first', '셀린', '검붉은 뿌리 위에 서 있으면 살이 빨려 나가요! 미친 무리는 그 위에서 오히려 아물고요. 뿌리 마디를 부수면 걷혀요.', 'warn');
}

/** 이 자리를 뿌리가 덮고 있는가 */
export function creepAt(s: BattleState, p: Vec2): boolean {
  return !!s.p3?.creeps.some((e) => e.r > 0 && dist2(p, e) <= e.r * e.r);
}

/* ───────────── 뿌리 보스 장치 ───────────── */

/** 보스 단계를 하나 지날 때마다 잠기기·맥동 간격이 이만큼 줄어든다 */
export const PHASE_HASTE = 0.85;
const haste = (u: UnitState) => Math.pow(PHASE_HASTE, u.phase ?? 0);

function updateBossKit(s: BattleState, ctx: BattleCtx): void {
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    const d = defOf(u);
    if (!d || !(d.sprout || d.submerge || d.pulse)) continue;
    if (d.sprout) updateSprout(s, ctx, u, d.sprout);
    if (d.submerge) updateSubmerge(s, u, d.submerge);
    if (d.pulse) updatePulse(s, u, d.pulse);
  }
}

type SproutDef = NonNullable<UnitDef['sprout']>;
type SubmergeDef = NonNullable<UnitDef['submerge']>;

/** 하위 마디를 둘레에 내뻗는다: every 초마다, 그리고 체력 비율(atHp)을 지날 때마다 */
function updateSprout(s: BattleState, ctx: BattleCtx, u: UnitState, sp: SproutDef): void {
  let n = 0;
  if (sp.every) {
    if (u.sproutAt === undefined) u.sproutAt = s.time + sp.every;
    if (s.time >= u.sproutAt) { u.sproutAt = s.time + sp.every; n += 1; }
  }
  if (sp.atHp?.length) {
    const passed = sp.atHp.filter((h) => u.hp / u.stats.maxHp < h).length;
    if (passed > (u.sproutStage ?? 0)) { n += sp.count * (passed - (u.sproutStage ?? 0)); u.sproutStage = passed; }
  }
  if (n <= 0) return;
  const alive = s.units.filter((x) => x.hp > 0 && x.sproutOf === u.uid).length;
  n = Math.min(n, (sp.maxAlive ?? 99) - alive);
  for (let i = 0; i < n; i++) {
    const a = randRange(s, 0, Math.PI * 2);
    const r = u.radius + 40 + randRange(s, 0.35, 1) * Math.max(0, sp.range - u.radius - 40);
    let p = { x: u.pos.x + Math.cos(a) * r, y: u.pos.y + Math.sin(a) * r };
    if (blocked(ctx, p)) p = { x: u.pos.x + Math.cos(a) * (u.radius + 40), y: u.pos.y + Math.sin(a) * (u.radius + 40) };
    const c = spawnUnit(s, sp.unitId, u.side, u.controller, p);
    if (!c) continue;
    c.sproutOf = u.uid;
    c.emergedAt = s.time;
    emit(s, 'debris', p, '#3a1418', { count: 10, speed: 120, life: 0.7, size: 3 });
    emit(s, 'ring', p, CREEP_COLOR, { life: 0.6, size: 60 });
  }
  sound(s, 'boomSmall', u.pos);
  radioOnce(s, `sprout:${u.defId}`, '관제', '뿌리가 새 마디를 내뻗었습니다. 마디를 끊으면 번짐이 걷힙니다.', 'warn');
}

/** 굴벌레 보스: 일정 간격으로 땅속에 잠겨 나아가다(노릴 수 없다) 솟을 때 둘레를 무너뜨린다 */
function updateSubmerge(s: BattleState, u: UnitState, m: SubmergeDef): void {
  if (u.submergeAt === undefined) u.submergeAt = s.time + m.every * 0.5;
  if (u.submergedUntil !== undefined) {
    if (s.time < u.submergedUntil) {
      u.veiledUntil = Math.max(u.veiledUntil ?? 0, s.time + 0.2); u.revealAt = 0; u.exposedUntil = 0;
      u.cooldown = Math.max(u.cooldown, 0.2);
      return;
    }
    // 솟는다
    u.submergedUntil = undefined;
    u.burrowed = false;
    u.emergedAt = s.time;
    u.veiledUntil = s.time; u.revealAt = undefined;
    u.submergeAt = s.time + m.every * haste(u);
    if (m.rest) {
      u.restUntil = s.time + m.rest;
      radioOnce(s, `rest:${u.defId}`, '관제', '표적이 솟아올라 숨을 고릅니다! 지금이 칠 때입니다.', 'good');
    }
    emit(s, 'debris', u.pos, '#4a3a2a', { count: 16, speed: 200, life: 0.8, size: 3.5 });
    return;
  }
  if (s.time < u.submergeAt) return;
  // 잠긴다
  u.submergedUntil = s.time + m.under;
  u.burrowed = true;
  u.veiledUntil = s.time + m.under; u.revealAt = 0; u.exposedUntil = 0;
  u.targetUid = null;
  emit(s, 'debris', u.pos, '#4a3a2a', { count: 12, speed: 140, life: 0.7, size: 3 });
  emit(s, 'smoke', u.pos, '#2a2018', { count: 5, speed: 40, life: 1.2, size: u.radius, drag: 2 });
  if (m.collapse) {
    // 솟을 자리(지금 땅 밑 자리를 따라가는 원)가 솟는 순간 무너진다
    const c = m.collapse;
    const warn = Math.min(c.warn, m.under);
    const h = startCollapse(s, u.pos, { radius: c.radius, warn: m.under, damage: c.damage, blockFor: c.blockFor ?? 4, hits: 'player', source: u.uid, follow: u.uid });
    // 예고는 솟기 warn 초 전부터 보인다 (화면은 warnAt 부터 그린다)
    h.warnAt = s.time + m.under - warn;
  }
  radioOnce(s, `submerge:${u.defId}`, '관제', '표적이 땅속으로 잠겼습니다! 지금은 노릴 수 없습니다. 솟아오르는 자리가 무너집니다. 붉은 원에서 떨어지십시오.', 'warn');
}

/** 맥동: 둘레 radius 안의 우리 병력을 warn 초 예고 뒤 친다 (구멍은 남지 않는다) */
function updatePulse(s: BattleState, u: UnitState, p: { every: number; warn: number; radius: number; damage: number }): void {
  if (u.pulseAt === undefined) u.pulseAt = s.time + p.every * 0.6;
  if (s.time < u.pulseAt) return;
  u.pulseAt = s.time + p.every * haste(u);
  startCollapse(s, u.pos, { radius: p.radius, warn: p.warn, damage: p.damage, blockFor: 0, hits: 'player', source: u.uid, follow: u.uid });
  emit(s, 'ring', u.pos, HOLE_COLOR, { life: p.warn, size: u.radius * 3 });
  radioOnce(s, `pulse:${u.defId}`, '관제', `심장이 부풉니다! ${p.warn}초 뒤 둘레를 칩니다. 원 밖으로 물러나십시오.`, 'warn');
}

/* ───────────── 공통 ───────────── */

function blocked(ctx: BattleCtx, p: Vec2): boolean {
  const { width, height } = ctx.mission.map;
  if (p.x < 10 || p.y < 10 || p.x > width - 10 || p.y > height - 10) return true;
  const n = navOf(ctx.mission);
  return !!n && blockedAt(n, p);
}

