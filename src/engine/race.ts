/**
 * 5.137 외전 「깃발 싸움」의 규칙 (MissionDef.race, 목표 'race').
 * - 깃발(relic 'flag')을 가진 쪽이 깃발 하나마다 초당 1점을 얻는다. 어느 쪽이든 goal 의 LATE 를 넘기면 그 뒤로는 두 배.
 * - 먼저 goal 에 닿는 쪽이 이긴다.
 * - 상대 부대는 기지로 오지 않고 깃발만 노린다. 차지한 깃발에는 몇 기만 남기고 나머지가 뭉쳐 다음 깃발로 간다.
 */
import type { BattleCtx } from './combat';
import { sound } from './fx';
import { radio, radioOnce } from './radio';
import type { BattleState, Id, MapPointDef, UnitState, Vec2 } from './types';

/** 막판(점수 두 배)이 시작되는 비율 */
export const LATE = 0.8;
export const LATE_MUL = 2;
/** 상대가 차지한 깃발에 남기는 병력 */
const GUARDS = 3;
/** 이만큼 모여야 다음 깃발로 떠난다 */
const SQUAD = 4;
const THINK = 2;
/** 내 깃발에서 저절로 빼내지 않는 병력 ([병력 보내기]) */
export const KEEP = 3;

const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const raceFlags = (ctx: BattleCtx): MapPointDef[] => ctx.mission.map.points.filter((p) => p.relic === 'flag');
export const heldBy = (s: BattleState, ctx: BattleCtx, side: 'player' | 'enemy'): number => raceFlags(ctx).filter((p) => s.points[p.id]?.owner === side).length;

export function updateRace(s: BattleState, ctx: BattleCtx, dt: number): void {
  const def = ctx.mission.race;
  if (!def || s.outcome !== 'running') return;
  const r = (s.race ??= { mine: 0, theirs: 0, late: false, lead: null, thinkAt: 0 });
  const mul = r.late ? LATE_MUL : 1, a = heldBy(s, ctx, 'player'), b = heldBy(s, ctx, 'enemy');
  r.mine = Math.min(def.goal, r.mine + a * mul * dt);
  r.theirs = Math.min(def.goal, r.theirs + b * mul * dt);
  if (!r.late && Math.max(r.mine, r.theirs) >= def.goal * LATE) {
    r.late = true;
    sound(s, 'warn');
    radio(s, '관제', '막판입니다. 지금부터 깃발 점수가 두 배로 오릅니다. 아직 뒤집을 수 있습니다.', 'warn');
  }
  // 앞선 쪽이 바뀌면 알린다 (10점 넘게 벌어졌을 때만, 엎치락뒤치락에 떠들지 않도록)
  const lead = r.mine - r.theirs > 10 ? 'player' : r.theirs - r.mine > 10 ? 'enemy' : r.lead;
  if (lead !== r.lead) {
    if (lead === 'enemy') radio(s, '하나', '점수가 뒤집혔어요! 상대가 앞서고 있어요!', 'warn');
    else if (r.lead === 'enemy') radio(s, '하나', '다시 우리가 앞서요! 이대로 지켜요!', 'good');
    r.lead = lead;
  }
  if (a === raceFlags(ctx).length) radioOnce(s, 'race_all', '룩', '깃발을 모두 가졌습니다. 상대는 이제 가장 얇은 곳을 칠 겁니다.', 'good');
  if (r.theirs >= def.goal && r.mine < def.goal) {
    s.outcome = 'defeat';
    s.endReason = `상대가 먼저 ${def.goal}점을 채웠습니다 (우리 ${Math.floor(r.mine)}점)`;
    return;
  }
  if (s.time >= r.thinkAt) { r.thinkAt = s.time + THINK; rivalThink(s, ctx); }
}

/** 상대 부대: 가진 깃발은 몇 기로 지키고, 남는 병력은 뭉쳐서 아직 못 가진 가장 가까운 깃발로 */
function rivalThink(s: BattleState, ctx: BattleCtx): void {
  const flags = raceFlags(ctx);
  const own = (p: MapPointDef) => s.points[p.id]?.owner === 'enemy';
  const at = new Map<Id, UnitState[]>();
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || u.stats.moveSpeed <= 0 || u.controller !== 'enemyAI' || u.order.type === 'followPath') continue;
    const goal = u.order.type === 'advance' ? flags.find((p) => u.order.type === 'advance' && p.id === u.order.pointId) : undefined;
    if (goal && !own(goal)) continue; // 가던 길을 간다
    const here = flags.find((p) => own(p) && d2(u.pos, p.pos) <= (p.radius + 70) ** 2);
    if (here) { at.set(here.id, [...(at.get(here.id) ?? []), u]); continue; }
    // 가는 동안 우리 편 깃발이 되었거나, 할 일이 없는 병력
    if (goal) { u.order = { type: 'attackMove', pos: { ...goal.pos } }; u.path = undefined; } else if (u.order.type !== 'attackMove') sendTo(s, [u], nearestLoose(s, flags, u.pos) ?? nearest(flags, u.pos));
  }
  for (const [, list] of at) {
    list.sort((a, b) => a.uid - b.uid);
    const spare = list.slice(GUARDS), from = list[0].pos, next = nearestLoose(s, flags, from);
    if (spare.length >= SQUAD && next) sendTo(s, spare, next);
    for (const u of next && spare.length >= SQUAD ? list.slice(0, GUARDS) : list) if (u.order.type === 'advance') { u.order = { type: 'idle' }; u.path = undefined; }
  }
}
function sendTo(_s: BattleState, units: UnitState[], p: MapPointDef | undefined): void {
  if (p) for (const u of units) { u.order = { type: 'advance', pointId: p.id }; u.path = undefined; }
}
const nearest = (l: MapPointDef[], from: Vec2): MapPointDef | undefined => [...l].sort((a, b) => d2(a.pos, from) - d2(b.pos, from))[0];
const nearestLoose = (s: BattleState, l: MapPointDef[], from: Vec2) => nearest(l.filter((p) => s.points[p.id]?.owner !== 'enemy'), from);

/** 우리 쪽이 갈 깃발: 빼앗기는 중인 내 깃발(가까우면) → 아직 못 가진 가장 가까운 깃발 → 상대가 가장 많이 몰린 깃발 */
export function raceSpot(s: BattleState, ctx: BattleCtx, from: Vec2): MapPointDef | null {
  const flags = raceFlags(ctx);
  if (!flags.length) return null;
  const foes = (p: MapPointDef) => s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && d2(u.pos, p.pos) < (p.radius + 260) ** 2).length;
  const loose = flags.filter((p) => s.points[p.id]?.owner !== 'player' || foes(p) >= 3);
  if (loose.length) return nearest(loose, from)!;
  return [...flags].sort((a, b) => foes(b) - foes(a) || d2(a.pos, from) - d2(b.pos, from))[0];
}

/** 5.180 「붙드는 자리」마다 남길 병력. 전체의 1/5 을 넘지 않는다 */
const HOLD_KEEP = 8;
/** 붙든 자리를 지키느라 그 자리에 서 있어야 하는 병력 (19장 「우리는 문이다」) */
export function holdKeepers(s: BattleState, ctx: BattleCtx, units: UnitState[]): Set<number> {
  const out = new Set<number>(), n = Math.min(HOLD_KEEP, Math.floor(units.length / 5));
  if (!ctx.mission.strain || n < 1) return out;
  for (const p of ctx.mission.map.points) {
    if (p.relic !== 'handhold' || s.points[p.id]?.owner !== 'player') continue;
    units.filter((u) => !out.has(u.uid) && d2(u.pos, p.pos) <= (p.radius + 220) ** 2).sort((a, b) => d2(a.pos, p.pos) - d2(b.pos, p.pos)).slice(0, n).forEach((u) => out.add(u.uid));
  }
  return out;
}

/** 깃발을 지키느라 그 자리에 서 있어야 하는 병력 (깃발마다 KEEP 기까지) */
export function flagKeepers(s: BattleState, ctx: BattleCtx, units: UnitState[]): Set<number> {
  const out = new Set<number>();
  for (const p of raceFlags(ctx)) {
    if (s.points[p.id]?.owner !== 'player') continue;
    units.filter((u) => d2(u.pos, p.pos) <= (p.radius + 90) ** 2).sort((a, b) => d2(a.pos, p.pos) - d2(b.pos, p.pos)).slice(0, KEEP).forEach((u) => out.add(u.uid));
  }
  return out;
}
