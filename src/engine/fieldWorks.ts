/**
 * 5.44 움직이는 전장: 거울탑의 빛길 · 이어지는 다리 · 빛바람 · 부서지는 벽.
 *
 * - 골짜기(terrain.chasms)와 문(terrain.gates: 다리·벽)은 걷는 병력을 막는다. 공중은 그냥 지나간다.
 *   다리는 장치(시설 'bridgeControl')를 우리가 차지하면 이어지고, 적이 빼앗으면 잠시 뒤 끊긴다.
 *   벽은 그 지점(kind 'waypoint' + hp)을 부수면 영영 열린다. 우리가 부수기로 정하기(markWall) 전에는 아무도 쏘지 않는다.
 * - 길찾기·밀어내기·설치 판정은 모두 ctx.mission.map.terrain.blockers 만 본다. 그래서 문이 열리고 닫힐 때마다
 *   「지금 막힌 것」만 담은 작전 사본으로 ctx.mission 을 바꿔 끼운다 (사본은 문 상태마다 하나씩만 만든다).
 *   원래 바위만 필요한 곳(3D 지형·그늘 판정)은 solidOf() 를 쓴다.
 * - 거울탑(시설 'mirror'): links 로 이어진 두 탑을 한쪽이 모두 가지면 사이에 빛길이 놓인다.
 * - 빛바람(MissionDef.winds): 예고 뒤 전장을 한 방향으로 훑는다. 바람이 오는 쪽에 바위나 벽이 있으면 피한다.
 *
 * 상태는 BattleState.fw 하나에 모은다. 위의 것이 하나도 없는 작전은 아무것도 하지 않는다.
 */
import { commanders, unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { keyedBuff } from './fear';
import { emit, sound } from './fx';
import { josa } from './josa';
import { radio } from './radio';
import { HERO_WEIGHT, PUSH_CAP, PUSH_LATE } from './push';
import type { BattleState, ColdDef, FieldGate, FieldWorksState, GiveBackDef, MapPointDef, MissionDef, StatModifier, StrainDef, UnitState, Vec2, WindDef, WindRun } from './types';

/** 빛길 절반 너비 · 초당 회복(최대 체력 비율) · 적 이동 속도 */
export const BEAM_HALF = 60;
export const BEAM_HEAL = 0.02;
export const BEAM_SLOW = -0.3;
export const BEAM_TICK = 0.5;
export const BEAM_KEY = 'mirrorSlow';
/** 적이 다리 장치를 빼앗은 뒤 다리가 걷히기까지(초) · 다리 위에 병력이 있으면 더 기다려 주는 시간 */
export const BRIDGE_WARN = 3;
export const BRIDGE_WAIT = 5;
/** 빛바람: 바람이 오는 쪽으로 이 거리 안에 바위가 있으면 피한다 · 기본 피해(최대 체력 비율) · 보스가 받는 비율 */
export const WIND_SHELTER = 230;
export const WIND_DAMAGE = 0.24;
export const WIND_BOSS = 0.04;
export const WIND_SWEEP = 5;

const SLOW_MODS: StatModifier[] = [{ stat: 'moveSpeed', op: 'mul', value: BEAM_SLOW }];
const WIND_FROM: Record<WindDef['from'], { d: Vec2; name: string }> = {
  north: { d: { x: 0, y: 1 }, name: '북쪽' }, south: { d: { x: 0, y: -1 }, name: '남쪽' },
  west: { d: { x: 1, y: 0 }, name: '서쪽' }, east: { d: { x: -1, y: 0 }, name: '동쪽' },
};
export const windDir = (w: Pick<WindDef, 'from'>): Vec2 => WIND_FROM[w.from].d;

export function inPolygon(p: Vec2, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** 문이 닫혔을 때 막는 자리. 다리는 두 끝과 너비에서 나온다 */
export function gatePoly(g: FieldGate): Vec2[] {
  if (g.kind === 'wall') return g.poly;
  const L = Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y) || 1, nx = (-(g.b.y - g.a.y) / L) * g.width / 2, ny = ((g.b.x - g.a.x) / L) * g.width / 2;
  return [{ x: g.a.x + nx, y: g.a.y + ny }, { x: g.b.x + nx, y: g.b.y + ny }, { x: g.b.x - nx, y: g.b.y - ny }, { x: g.a.x - nx, y: g.a.y - ny }];
}

/** 원래 바위 언덕만 (골짜기·문은 뺀다) */
export const solidOf = (m: MissionDef): Vec2[][] => m.map.terrain.solid ?? m.map.terrain.blockers;

/* ───────────── 지금 막힌 것만 담은 작전 사본 ───────────── */

const baseOf = new WeakMap<MissionDef, MissionDef>();
const variants = new WeakMap<MissionDef, Map<string, MissionDef>>();

/** open: 열린 문들의 id. 문도 골짜기도 없으면 원래 작전 그대로 */
export function fieldMission(mission: MissionDef, open: Readonly<Record<string, boolean>>): MissionDef {
  const base = baseOf.get(mission) ?? mission;
  const t = base.map.terrain;
  if (!t.chasms?.length && !t.gates?.length) return base;
  const key = (t.gates ?? []).filter((g) => open[g.id]).map((g) => g.id).join(',') || '-';
  let list = variants.get(base);
  if (!list) variants.set(base, list = new Map());
  let v = list.get(key);
  if (!v) {
    const shut = (t.gates ?? []).filter((g) => !open[g.id]).map(gatePoly);
    v = { ...base, map: { ...base.map, terrain: { ...t, solid: t.blockers, blockers: [...t.blockers, ...(t.chasms ?? []), ...shut], navKey: key } } };
    list.set(key, v); baseOf.set(v, base);
  }
  return v;
}

const fwOf = (s: BattleState): FieldWorksState => (s.fw ??= { open: {}, closing: {}, next: {}, winds: [], beamAt: 0 });

/** 문 상태에 맞는 작전으로 바꿔 끼운다 (전투를 만들 때와 매 틱 처음) */
export function syncField(s: BattleState, ctx: BattleCtx): void {
  const m = fieldMission(ctx.mission, s.fw?.open ?? {});
  if (m !== ctx.mission) ctx.mission = m;
}

export const gateOpen = (s: BattleState, id: string): boolean => !!s.fw?.open[id];

/* ───────────── 매 틱 ───────────── */

export function updateFieldWorks(s: BattleState, ctx: BattleCtx): void {
  const t = ctx.mission.map.terrain;
  if (t.gates?.length) updateGates(s, ctx, t.gates);
  syncField(s, ctx);
  if (ctx.mission.winds?.length) updateWinds(s, ctx, ctx.mission.winds);
  updateBeams(s, ctx);
  if (ctx.mission.strain) updateStrain(s, ctx, ctx.mission.strain);
  if (ctx.mission.cold) updateCold(s, ctx, ctx.mission.cold);
  if (ctx.mission.giveBack) updateGiveBack(s, ctx, ctx.mission.giveBack);
  if (ctx.mission.daylight) fwOf(s).lit = ctx.mission.map.points.filter((p) => p.relic === 'mirror' && s.points[p.id]?.owner === 'player').length;
}

/* ── 5.47 문 붙들기 ── */
export const HOLD_WARN = 30;
const TICK = 1 / 30;
/** 붙들 자리 가운데 우리 것이 아닌 곳 */
export const looseHolds = (s: BattleState, m: MissionDef): MapPointDef[] => m.map.points.filter((p) => p.relic === 'handhold' && s.points[p.id]?.owner !== 'player');

function updateStrain(s: BattleState, ctx: BattleCtx, d: StrainDef): void {
  const fw = fwOf(s), total = ctx.mission.map.points.filter((p) => p.relic === 'handhold').length;
  fw.held = total - looseHolds(s, ctx.mission).length;
  const boss = d.bossNeed && s.units.some((u) => u.side === 'enemy' && u.hp > 0 && unitById.get(u.defId)?.tags.includes('boss'));
  const need = boss ? d.bossNeed! : d.need;
  if (s.objectiveCompletedAt[d.after] === undefined) { fw.need = need; return; }
  if (fw.hold === undefined) {
    fw.hold = d.start;
    radio(s, '작전 본부', `문의 힘이 버티기 시작했습니다. 빛나는 자리를 ${need}곳 이상 붙들고 있으면 힘이 차고, 모자라면 빠집니다. 0이 되면 문을 놓칩니다.`, 'info');
  }
  if (need > (fw.need ?? need)) radio(s, '작전 본부', `손이 문을 움켜쥐었습니다. 이제 ${need}곳을 붙들어야 문이 버팁니다.`, 'warn');
  fw.need = need;
  fw.hold = Math.max(0, Math.min(100, fw.hold + TICK * (fw.held >= need ? d.rise * (fw.held - need + 1) : -d.fall * (need - fw.held))));
  if (fw.hold < HOLD_WARN && !fw.holdWarned) {
    fw.holdWarned = true; sound(s, 'warn', ctx.mission.map.points.find((p) => p.prop === 'gate')?.pos);
    radio(s, '작전 본부', '문이 버티는 힘이 얼마 남지 않았습니다. 빼앗긴 자리부터 되찾으십시오.', 'warn');
  } else if (fw.hold > HOLD_WARN + 20) fw.holdWarned = false;
  if (fw.hold <= 0 && s.outcome === 'running') { s.outcome = 'defeat'; s.endReason = '문을 붙들지 못했습니다. 빛나는 자리를 더 많이 지켜야 합니다.'; }
}

/* ── 5.48 추위와 온기 ── */
export const COLD_TICK = 0.5;
export const COLD_KEY = 'coldPlain';
export const THAW_KEY = 'thaw';
/** 추위: 이동 -15% · 공격 간격 +15% / 온기: 우리는 초당 1% 회복, 적은 장갑 -3 */
export const COLD_MODS: StatModifier[] = [{ stat: 'moveSpeed', op: 'mul', value: -0.15 }, { stat: 'attackCooldown', op: 'mul', value: 0.15 }];
export const WARM_HEAL = 0.01;
const THAW_MODS: StatModifier[] = [{ stat: 'armor', op: 'add', value: -3 }];
let frostIds: Set<string> | null = null;
/** 서리족은 추위를 타지 않는다 */
const frostborn = (id: string): boolean => (frostIds ??= new Set(commanders.filter((c) => c.origin === '서리').flatMap((c) => c.units.map((u) => u.id)))).has(id);

/** 지금 온기가 닿는 자리들 */
export function warmSpots(s: BattleState, m: MissionDef): Array<{ pos: Vec2; r: number }> {
  const c = m.cold; if (!c) return [];
  const out = m.map.points.flatMap((p) => {
    const r = p.kind === 'playerBase' ? c.base : s.points[p.id]?.owner !== 'player' ? 0 : p.relic === 'hearth' ? c.fire : p.relic === 'mirror' ? c.mirror ?? 0 : 0;
    return r ? [{ pos: p.pos, r }] : [];
  });
  const cv = s.convoy && !s.convoy.gone ? s.units.find((u) => u.uid === s.convoy!.uid && u.hp > 0) : undefined;
  if (cv) out.push({ pos: cv.pos, r: c.carrier });
  return out;
}

function updateCold(s: BattleState, ctx: BattleCtx, _c: ColdDef): void {
  const fw = fwOf(s);
  if (s.time < (fw.coldAt ?? 0)) return;
  fw.coldAt = s.time + COLD_TICK;
  if ((fw.given ?? 0) >= 50) return; // 해가 반쯤 깨어나면 추위가 물러난다
  const warm = warmSpots(s, ctx.mission);
  for (const u of s.units) {
    if (u.hp <= 0 || u.tunnelTo || u.controller === 'defense') continue;
    const near = warm.some((w) => dist2(w.pos, u.pos) <= (w.r + u.radius) ** 2);
    if (u.side === 'enemy') { if (near && !unitById.get(u.defId)?.tags.includes('boss')) keyedBuff(s, u, THAW_KEY, COLD_TICK + 0.3, THAW_MODS); continue; }
    if (near) { if (u.hp < u.stats.maxHp) u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * WARM_HEAL * COLD_TICK); } else if (!frostborn(u.defId)) keyedBuff(s, u, COLD_KEY, COLD_TICK + 0.3, COLD_MODS);
  }
}

/* ── 5.48 빛 돌려주기 ── */
/** 아직 켜지 못한 거울탑 */
export const darkMirrors = (s: BattleState, m: MissionDef): MapPointDef[] => (m.giveBack?.pointIds ?? []).filter((id) => s.points[id]?.owner !== 'player').flatMap((id) => m.map.points.find((p) => p.id === id) ?? []);

function updateGiveBack(s: BattleState, ctx: BattleCtx, d: GiveBackDef): void {
  if (s.objectiveCompletedAt[d.after] === undefined || s.outcome !== 'running') return;
  const fw = fwOf(s), n = d.pointIds.length, on = n - darkMirrors(s, ctx.mission).length;
  const was = fw.given ?? 0;
  fw.given = Math.min(100, was + TICK * (fw.calm ? (100 - d.calmAt) / d.calmSeconds : (d.calmAt / d.seconds) * (on / n)));
  while ((fw.givenSaid ?? 0) < d.said.length && fw.given >= d.said[fw.givenSaid ?? 0].at) { const l = d.said[fw.givenSaid ?? 0]; fw.givenSaid = (fw.givenSaid ?? 0) + 1; radio(s, l.who, l.text, l.tone ?? 'info'); }
  if (fw.calm || fw.given < d.calmAt) return;
  // 싸움이 멎는다: 식은 해의 조각들이 빛이 되어 돌아간다. 죽은 것이 아니므로 처치로 세지 않는다
  fw.calm = true;
  for (const u of s.units) if (u.side === 'enemy' && u.hp > 0) { emit(s, 'spark', u.pos, '#ffd98a', { count: 8, speed: 60, life: 1.6, size: 3 }); emit(s, 'ring', u.pos, '#ffe6b0', { life: 1, size: u.radius * 3 }); }
  s.units = s.units.filter((u) => u.side !== 'enemy'); s.projectiles = s.projectiles.filter((p) => p.side !== 'enemy');
  sound(s, 'captureWin'); s.flash = Math.max(s.flash, 0.5);
}

const walks = (u: UnitState) => u.hp > 0 && !u.tunnelTo && u.stats.moveSpeed > 0 && !unitById.get(u.defId)?.tags.includes('air');

function updateGates(s: BattleState, ctx: BattleCtx, gates: readonly FieldGate[]): void {
  for (const g of gates) {
    const pt = s.points[g.pointId], fw = fwOf(s);
    if (!pt) continue;
    if (g.kind === 'wall') {
      if (fw.open[g.id] || (pt.hp ?? 0) > 0) continue;
      fw.open[g.id] = true;
      const c = ctx.pointDefs.get(g.pointId)!;
      emit(s, 'debris', c.pos, '#8a7a66', { count: 30, speed: 240, life: 1.2, size: 4 });
      emit(s, 'smoke', c.pos, '#6a6056', { count: 12, speed: 80, life: 2.4, size: c.radius * 0.7, drag: 1 });
      sound(s, 'boomBig', c.pos); s.shake = Math.max(s.shake, 0.7);
      radio(s, '작전 본부', `${josa(c.label ?? '벽', '이/가')} 무너졌습니다. 지름길이 열렸습니다. 적도 이 길로 올 수 있습니다.`, 'warn');
      continue;
    }
    if (pt.owner === 'player') {
      delete fw.closing[g.id];
      if (fw.open[g.id]) continue;
      fw.open[g.id] = true;
      const mid = { x: (g.a.x + g.b.x) / 2, y: (g.a.y + g.b.y) / 2 };
      emit(s, 'ring', mid, ctx.theme.player, { life: 0.9, size: g.width * 1.6 });
      sound(s, 'captureWin');
      radio(s, '작전 본부', '다리가 이어졌습니다. 장치를 빼앗기면 다시 끊깁니다. 적도 이 다리로 건너옵니다.', 'good');
    } else if (pt.owner === 'enemy' && fw.open[g.id]) {
      const poly = gatePoly(g), on = s.units.filter((u) => walks(u) && inPolygon(u.pos, poly));
      if (fw.closing[g.id] === undefined) {
        fw.closing[g.id] = s.time + BRIDGE_WARN;
        radio(s, '작전 본부', `다리 장치를 빼앗겼습니다. ${BRIDGE_WARN}초 뒤 다리가 걷힙니다. 다리 위 병력을 빼십시오.`, 'warn');
      }
      if (s.time < fw.closing[g.id] || (on.length && s.time < fw.closing[g.id] + BRIDGE_WAIT)) continue;
      delete fw.closing[g.id]; fw.open[g.id] = false;
      // 끝까지 남은 병력은 가까운 쪽 둑으로 물러선다 (떨어져 죽지는 않는다)
      const L = Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y) || 1, dx = (g.b.x - g.a.x) / L, dy = (g.b.y - g.a.y) / L;
      for (const u of on) {
        const toB = dist2(u.pos, g.b) < dist2(u.pos, g.a), e = toB ? g.b : g.a, k = (toB ? 1 : -1) * (u.radius + 14);
        u.pos = { x: e.x + dx * k, y: e.y + dy * k }; u.path = undefined;
      }
      sound(s, 'captureLose');
    }
  }
}

/* ───────────── 벽 부수기로 정하기 ───────────── */

/** 이 자리에 아직 서 있는 벽 (없으면 null) */
export function wallAt(s: BattleState, ctx: BattleCtx, p: Vec2): MapPointDef | null {
  for (const g of ctx.mission.map.terrain.gates ?? []) {
    if (g.kind !== 'wall' || gateOpen(s, g.id)) continue;
    const pt = ctx.pointDefs.get(g.pointId);
    if (pt && (inPolygon(p, g.poly) || dist2(p, pt.pos) <= pt.radius * pt.radius)) return pt;
  }
  return null;
}

/** 벽을 부수기로 정한다: 그때부터 우리 병력이 적 시설처럼 쏜다 */
export function markWall(s: BattleState, ctx: BattleCtx, id: string): void {
  const st = s.points[id];
  if (!st || (st.hp ?? 0) <= 0 || st.owner === 'enemy') return;
  st.owner = 'enemy';
  radio(s, '작전 본부', `${josa(ctx.pointDefs.get(id)?.label ?? '벽', '을/를')} 부숩니다.`, 'info');
}

/* ───────────── 거울탑의 빛길 ───────────── */

export interface Beam { a: MapPointDef; b: MapPointDef; side: 'player' | 'enemy' }
/** 지금 놓인 빛길들. 이어진 두 탑을 한쪽이 모두 가졌을 때만 */
export function beamsOf(s: BattleState, ctx: Pick<BattleCtx, 'mission' | 'pointDefs'>): Beam[] {
  const out: Beam[] = [];
  for (const a of ctx.mission.map.points) {
    if (a.relic !== 'mirror') continue;
    const side = s.points[a.id]?.owner;
    if (!side) continue;
    for (const id of a.links ?? []) {
      const b = ctx.pointDefs.get(id);
      // 5.48 문·해 같은 큰 조형물에는 이어진 탑을 켠 쪽의 빛이 그대로 닿는다
      if (b && (b.prop ? side === 'player' : s.points[id]?.owner === side) && !out.some((x) => x.a === b && x.b === a)) out.push({ a, b, side });
    }
  }
  return out;
}

export function segDist2(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l));
  return (a.x + dx * t - p.x) ** 2 + (a.y + dy * t - p.y) ** 2;
}

function updateBeams(s: BattleState, ctx: BattleCtx): void {
  if (!ctx.mission.map.points.some((p) => p.relic === 'mirror')) return;
  const fw = fwOf(s);
  if (s.time < fw.beamAt) return;
  fw.beamAt = s.time + BEAM_TICK;
  const beams = beamsOf(s, ctx);
  if (!beams.length) return;
  for (const u of s.units) {
    if (u.hp <= 0 || u.tunnelTo || u.controller === 'defense') continue;
    const boss = !!unitById.get(u.defId)?.tags.includes('boss');
    if (boss) continue; // 보스에게는 어느 쪽으로도 듣지 않는다
    let mine = false, foe = false;
    for (const b of beams) if (segDist2(u.pos, b.a.pos, b.b.pos) <= (BEAM_HALF + u.radius) ** 2) { if (b.side === u.side) mine = true; else foe = true; }
    if (mine && u.hp < u.stats.maxHp) u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * BEAM_HEAL * BEAM_TICK);
    if (foe) keyedBuff(s, u, BEAM_KEY, BEAM_TICK + 0.3, SLOW_MODS);
  }
}

/* ───────────── 빛바람 ───────────── */

/** 바람 앞머리가 지금 어디인가 (바람 방향으로 잰 자리) */
export function windFront(w: WindRun, m: MissionDef, t: number): number {
  const d = windDir(w), span = Math.abs(d.x) * m.map.width + Math.abs(d.y) * m.map.height;
  const from = d.x + d.y > 0 ? 0 : -span;
  return from + span * ((t - w.hitAt) / WIND_SWEEP);
}

/** 바람이 오는 쪽 가까이에 바위나 서 있는 벽이 있는가 */
export function sheltered(s: BattleState, m: MissionDef, p: Vec2, d: Vec2): boolean {
  const walls = (m.map.terrain.gates ?? []).filter((g) => g.kind === 'wall' && !gateOpen(s, g.id)).map(gatePoly);
  const polys = [...solidOf(m), ...walls];
  for (let k = 0; k <= WIND_SHELTER; k += 14) {
    const q = { x: p.x - d.x * k, y: p.y - d.y * k };
    if (polys.some((poly) => inPolygon(q, poly))) return true;
  }
  return false;
}

function updateWinds(s: BattleState, ctx: BattleCtx, defs: readonly WindDef[]): void {
  const fw = fwOf(s);
  defs.forEach((w, i) => {
    const key = `w${i}`;
    let base = 0;
    if (w.after) { const done = s.objectiveCompletedAt[w.after]; if (done === undefined) return; base = done; }
    if (w.until && s.objectiveCompletedAt[w.until] !== undefined) return;
    fw.next[key] ??= base + w.at;
    if (s.time < fw.next[key]) return;
    fw.next[key] = w.every ? s.time + w.every : Infinity;
    fw.winds.push({ from: w.from, warnAt: s.time, hitAt: s.time + w.warn, damage: w.damage ?? WIND_DAMAGE });
    sound(s, 'warn');
    radio(s, '작전 본부', `${WIND_FROM[w.from].name}에서 빛바람이 옵니다. ${Math.round(w.warn)}초 안에 바위 뒤 푸른 그늘로 피하십시오. 적도 똑같이 다칩니다.`, 'warn');
  });
  for (const w of fw.winds) {
    if (s.time < w.hitAt) continue;
    const d = windDir(w), now = windFront(w, ctx.mission, s.time), was = w.last ?? -Infinity;
    for (const u of s.units) {
      if (u.hp <= 0 || u.tunnelTo || u.controller === 'defense' || u.stats.moveSpeed <= 0) continue;
      const at = u.pos.x * d.x + u.pos.y * d.y;
      if (at > now || at <= was || sheltered(s, ctx.mission, u.pos, d)) continue;
      const boss = unitById.get(u.defId)?.tags.includes('boss');
      damageUnit(s, ctx, u, u.stats.maxHp * (boss ? Math.min(WIND_BOSS, w.damage) : w.damage));
      emit(s, 'spark', u.pos, '#fff2c0', { count: 4, speed: 140, life: 0.4, size: 2.4 });
    }
    w.last = now;
  }
  if (fw.winds.some((w) => s.time > w.hitAt + WIND_SWEEP)) fw.winds = fw.winds.filter((w) => s.time <= w.hitAt + WIND_SWEEP);
}

/** 바람을 피할 그늘: 바위 하나가 드리우는 자리를 이루는 다각형들 (모두 같은 방향으로 돌아 한 번에 칠할 수 있다) */
export function shelterShapes(s: BattleState, m: MissionDef, d: Vec2): Vec2[][][] {
  const walls = (m.map.terrain.gates ?? []).filter((g) => g.kind === 'wall' && !gateOpen(s, g.id)).map(gatePoly);
  const area = (p: Vec2[]) => p.reduce((a, v, i) => { const w = p[(i + 1) % p.length]; return a + v.x * w.y - w.x * v.y; }, 0);
  const turn = (p: Vec2[]) => (area(p) < 0 ? [...p].reverse() : p);
  const move = (v: Vec2): Vec2 => ({ x: v.x + d.x * WIND_SHELTER, y: v.y + d.y * WIND_SHELTER });
  return [...solidOf(m), ...walls].map((poly) => [turn(poly.map(move)), ...poly.map((a, i) => { const b = poly[(i + 1) % poly.length]; return turn([a, b, move(b), move(a)]); })]);
}

/** 그늘의 바깥 테두리만 (다각형끼리 겹친 안쪽 선은 뺀다). 예고 하나에 한 번만 셈한다 */
const outlines = new WeakMap<WindRun, { key: string; segs: Array<[Vec2, Vec2]> }>();
export function shelterOutline(s: BattleState, m: MissionDef, w: WindRun): Array<[Vec2, Vec2]> {
  const key = Object.keys(s.fw?.open ?? {}).filter((id) => s.fw!.open[id]).join(','), had = outlines.get(w);
  if (had?.key === key) return had.segs;
  const segs: Array<[Vec2, Vec2]> = [], N = 8;
  for (const shapes of shelterShapes(s, m, windDir(w))) for (const poly of shapes) poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], L = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = (b.y - a.y) / L, ny = -(b.x - a.x) / L;
    for (let j = 0; j < N; j++) {
      const at = (t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }), c = at((j + 0.5) / N);
      // 선의 바깥쪽 한 걸음이 다른 조각 안이면 안쪽 선이다
      if (![-1, 1].every((k) => shapes.some((q) => inPolygon({ x: c.x + nx * k * 1.5, y: c.y + ny * k * 1.5 }, q)))) segs.push([at(j / N), at((j + 1) / N)]);
    }
  });
  outlines.set(w, { key, segs });
  return segs;
}

/** 이 작전에 나오는 움직이는 전장 요소 설명 (브리핑·전투 정보 창) */
export function fieldNotes(m: MissionDef): Array<{ name: string; desc: string }> {
  const g = m.map.terrain.gates ?? [], out: Array<{ name: string; desc: string }> = [];
  if (g.some((q) => q.kind === 'bridge')) out.push(FIELD_TEXT.bridge);
  if (m.map.points.some((p) => p.relic === 'mirror')) out.push(FIELD_TEXT.mirror);
  if (m.daylight) out.push({ name: '도시의 빛', desc: `차지한 거울탑 하나마다 도시가 밝아지고, 모든 적이 받는 피해가 ${Math.round(m.daylight * 100)}%씩 늘어납니다. 탑을 빼앗기면 그만큼 다시 어두워집니다.` });
  if (m.map.points.some((p) => p.relic === 'record')) out.push(FIELD_TEXT.record);
  if (m.strain) out.push({ name: '문 붙들기', desc: `문 둘레의 빛나는 자리를 ${m.strain.need}곳 이상 차지하고 있으면 문의 힘이 차오르고, 모자라면 빠집니다. 0이 되면 집니다.${m.strain.bossNeed ? ` 보스가 나와 있는 동안에는 ${m.strain.bossNeed}곳이 필요합니다.` : ''} 네 곳을 다 지키면 더 빨리 찹니다.` });
  if (m.cold) out.push({ name: '추위와 온기', desc: `해가 꺼진 땅은 몹시 춥습니다. 온기(${m.convoy ? '불씨를 든 기사 · ' : ''}기지${m.map.points.some((p) => p.relic === 'hearth') ? ' · 지핀 화톳불' : ''}${m.cold.mirror ? ' · 켠 거울탑' : ''} 둘레) 안에서는 내 병력이 초당 1% 회복하고 적의 장갑이 3 낮아집니다. 온기 밖에서는 내 병력의 이동과 공격이 15% 느려집니다. 서리족 병력은 추위를 타지 않습니다.` });
  if (m.giveBack) out.push({ name: '빛 돌려주기', desc: `거울탑을 이어 문의 빛을 해에게 돌려보냅니다. 켜 둔 탑이 많을수록 빨리 차고, 모두 빼앗기면 멈춥니다. 적을 다 쓰러뜨리지 않아도 빛을 다 돌려주면 이깁니다.` });
  if (m.torch) out.push({ name: '봉화 이어달리기', desc: `금빛 테두리가 뜬 봉화가 지금 차례입니다. 그 자리에 병력을 세우면 켜지고, 남은 시간이 늘어납니다(최대 ${m.torch.cap}초까지). 다음 봉화가 멀수록, 병력의 걸음이 느릴수록 더 많이 늘어납니다. 차례가 아닌 봉화는 켤 수 없고, 한 번 켠 봉화는 꺼지지 않습니다. 차례는 판마다 다르며 그다음 자리도 미리 나옵니다. 시간이 다 되기 전에 ${m.torch.need}곳을 켜면 이깁니다.` });
  if (m.push) out.push({ name: '수레 밀기', desc: `수레는 둘레의 원 안에 선 병력이 많은 쪽으로 구릅니다. 한쪽에서 ${PUSH_CAP}까지만 세고, 영웅은 ${HERO_WEIGHT}로 셉니다. 차이가 클수록 빨리 구르며, ${PUSH_LATE / 60}분이 지나면 두 배로 빨라집니다. 상대 쪽 끝까지 밀면 이기고, 우리 쪽 끝까지 밀리면 집니다. 수레 곁에서 쉬는 병력은 수레를 따라갑니다.` });
  if (m.race) out.push({ name: '깃발 점수', desc: `깃발을 차지한 쪽은 깃발 하나마다 초당 1점을 얻습니다. 먼저 ${m.race.goal}점을 채우는 쪽이 이깁니다. 어느 쪽이든 ${Math.round(m.race.goal * 0.8)}점을 넘기면 막판이 되어, 그 뒤로는 양쪽 점수가 두 배로 오릅니다. 상대는 기지가 아니라 깃발을 노립니다.` });
  if (g.some((q) => q.kind === 'wall')) out.push(FIELD_TEXT.wall);
  if (m.winds?.length) out.push(FIELD_TEXT.wind);
  return out;
}
export const FIELD_TEXT = {
  record: { name: '기록석', desc: '차지하면 선주가 남긴 기록이 깨어나고, 그 안에 머물던 선주의 메아리가 우리 편으로 나와 함께 싸웁니다.' },
  bridge: { name: '이어지는 다리', desc: `다리 장치를 차지하면 골짜기에 다리가 이어지고, 적이 빼앗으면 ${BRIDGE_WARN}초 뒤 끊깁니다. 이어진 다리는 적도 건넙니다.` },
  mirror: { name: '거울탑', desc: `이어진 두 탑을 모두 차지하면 사이에 빛길이 놓입니다. 빛길 위의 아군은 초당 체력 ${Math.round(BEAM_HEAL * 100)}%를 회복하고 적은 ${Math.round(-BEAM_SLOW * 100)}% 느려집니다(보스 제외). 적이 두 탑을 가지면 거꾸로 됩니다.` },
  wall: { name: '부서지는 벽', desc: '병력을 고르고 벽을 누르면 부숩니다. 지름길이 열리지만 적도 그 길로 옵니다. 부수지 않고 돌아가도 됩니다.' },
  wind: { name: '빛바람', desc: `예고 뒤 전장을 한 방향으로 훑으며 최대 체력의 ${Math.round(WIND_DAMAGE * 100)}%를 깎습니다. 예고 동안 보이는 푸른 그늘(바위 뒤)에 들어가면 다치지 않습니다. 적도 똑같이 다치고, 기지와 방어 시설은 무사합니다.` },
} as const;
