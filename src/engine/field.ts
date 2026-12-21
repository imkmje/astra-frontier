/**
 * 5.6 모르간 고유 장치 「야전 축조」.
 * 고른 곳에 비계(frameId)를 세우면, 가까운 공병(engineerId)이 crew 기까지 걸어가 짓는다.
 * 곁(buildRange)에 붙은 공병 수 n 에 따라 초당 n^0.8 / buildTime 씩 지어진다 (1기 12초, 3기 약 5초).
 * 다 지으면 비계가 영구 야전 포대(batteryId)가 된다. 포대는 maxBatteries 개까지 (넘치면 가장 오래된 것이 해체).
 * 공병이 없으면 짓기가 멈추고, 비계가 부서지면 짓던 것은 사라진다. 짓는 중인 비계는 하나만.
 */
import { dist2 } from './combat';
import { emit, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { spawnUnit } from './spawn';
import { builtOf } from './morganDoc';
import type { BattleState, CommanderMechanic, MechanicOwner, UnitState, Vec2 } from './types';

export type FieldMech = Extract<CommanderMechanic, { type: 'fieldBuild' }>;
export const FIELD_COLOR = '#7ee08a';
/** 짓는 빠르기: 공병 n 기가 붙으면 n^CREW_EXP 배 */
export const CREW_EXP = 0.8;

const alive = (s: BattleState, uid: number | undefined) => (uid === undefined ? undefined : s.units.find((u) => u.uid === uid && u.hp > 0));

export function engineersOf(s: BattleState, m: FieldMech, who: MechanicOwner): UnitState[] {
  return s.units.filter((u) => u.controller === who && u.hp > 0 && u.defId === m.engineerId && !u.echo);
}

/** 짓는 중인 비계 (없으면 null) */
export function fieldSite(s: BattleState, who: MechanicOwner = 'player'): { frame: UnitState; progress: number; crew: number } | null {
  const st = mstate(s, who);
  const f = alive(s, st.site?.uid);
  return f && st.site ? { frame: f, progress: st.site.progress, crew: st.site.working ?? 0 } : null;
}

/** 살아 있는 야전 포대 (오래된 것부터) */
export function fieldBatteries(s: BattleState, who: MechanicOwner = 'player'): UnitState[] {
  const st = mstate(s, who);
  st.batteries = (st.batteries ?? []).filter((id) => alive(s, id));
  return st.batteries.map((id) => alive(s, id)!);
}

/** 비계를 세운다. 짓는 중인 비계가 있거나 공병이 하나도 없으면 null */
export function placeFrame(s: BattleState, m: FieldMech, pos: Vec2, who: MechanicOwner): UnitState | null {
  if (fieldSite(s, who) || !engineersOf(s, m, who).length) return null;
  const f = spawnUnit(s, m.frameId, 'player', 'defense', pos);
  if (!f) return null;
  mstate(s, who).site = { uid: f.uid, progress: 0, crew: [], working: 0 };
  emit(s, 'ring', pos, FIELD_COLOR, { life: 0.8, size: 90 });
  emit(s, 'debris', pos, '#9a9078', { count: 10, speed: 90, life: 0.6, size: 2.6 });
  sound(s, 'boomSmall', pos);
  return f;
}

/** 짓는 자리 둘레에 공병 i 가 설 곳 */
function crewSpot(frame: UnitState, i: number, gap: number): Vec2 {
  const a = i * 2.1 + 0.6;
  return { x: frame.pos.x + Math.cos(a) * gap, y: frame.pos.y + Math.sin(a) * gap };
}

export function updateFieldBuild(s: BattleState, m: FieldMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  if (!st.site) return;
  const frame = alive(s, st.site.uid);
  if (!frame) {
    // 비계가 부서졌다: 공병은 그 자리에 선다
    for (const id of st.site.crew) { const e = alive(s, id); if (e && e.order.type === 'move') e.order = { type: 'idle' }; }
    st.site = null;
    return;
  }
  // 일꾼: 살아 있는 일꾼은 그대로, 모자라면 가까운 공병부터 채운다
  const crew = st.site.crew.map((id) => alive(s, id)).filter((u): u is UnitState => !!u);
  if (crew.length < m.crew) {
    const taken = new Set(crew.map((u) => u.uid));
    const free = engineersOf(s, m, who).filter((u) => !taken.has(u.uid)).sort((a, b) => dist2(a.pos, frame.pos) - dist2(b.pos, frame.pos));
    crew.push(...free.slice(0, m.crew - crew.length));
  }
  st.site.crew = crew.map((u) => u.uid);
  let n = 0;
  crew.forEach((u, i) => {
    const reach = m.buildRange + frame.radius + u.radius;
    if (dist2(u.pos, frame.pos) <= reach * reach) {
      n++;
      u.targetUid = null;
      u.order = { type: 'idle' };
      u.post = { x: u.pos.x, y: u.pos.y };
      u.facing = Math.atan2(frame.pos.y - u.pos.y, frame.pos.x - u.pos.x);
      u.turretAngle = u.facing;
    } else if (u.order.type !== 'move' || dist2(u.order.pos, frame.pos) > reach * reach) {
      u.order = { type: 'move', pos: crewSpot(frame, i, frame.radius + u.radius + m.buildRange * 0.5) };
      u.path = undefined;
    }
  });
  st.site.working = n;
  if (n === 0) return;
  const before = st.site.progress;
  st.site.progress = Math.min(1, before + (dt * Math.pow(n, CREW_EXP)) / m.buildTime);
  // 비계도 지어지는 만큼 단단해진다 (처음 40% → 다 지으면 100%)
  frame.hp = Math.min(frame.stats.maxHp, frame.hp + frame.stats.maxHp * 0.6 * (st.site.progress - before));
  if (Math.floor(st.site.progress * 12) !== Math.floor(before * 12)) {
    emit(s, 'spark', frame.pos, '#ffd27a', { count: 4 + n * 2, speed: 80, life: 0.35, size: 2 });
  }
  if (st.site.progress < 1) return;
  // 완성: 비계를 걷고 포대를 세운다
  const pos = { x: frame.pos.x, y: frame.pos.y };
  frame.expireAt = s.time;
  frame.hp = 0;
  st.site = null;
  // 모르간 교리: 자주 포대(움직이는 포대) · 야전 수리소
  const built = builtOf(s, who, m.batteryId);
  const gun = spawnUnit(s, built.id, 'player', built.controller, pos);
  for (const u of crew) { u.order = { type: 'idle' }; u.post = { x: u.pos.x, y: u.pos.y }; }
  if (!gun) return;
  const list = fieldBatteries(s, who);
  st.batteries = [...list.map((u) => u.uid), gun.uid];
  while (st.batteries.length > m.maxBatteries) {
    const old = alive(s, st.batteries.shift());
    if (old) { old.expireAt = s.time; emit(s, 'debris', old.pos, '#9a9078', { count: 10, speed: 90, life: 0.7, size: 3 }); }
  }
  emit(s, 'ring', pos, FIELD_COLOR, { life: 0.7, size: 120 });
  emit(s, 'spark', pos, '#d9ffd9', { count: 16, speed: 150, life: 0.5, size: 2.6 });
  sound(s, 'ready', pos);
}

/** 화면 안내용: 짓는 빠르기 (초) */
export function buildSeconds(m: FieldMech, n: number): number { return n > 0 ? m.buildTime / Math.pow(n, CREW_EXP) : Infinity; }

/** 고를 수 있는 곳인가 (거리·막힘은 mechanics 가 본다): 짓는 중인 비계가 없고 공병이 있어야 */
export function canPlaceFrame(s: BattleState, who: MechanicOwner): boolean {
  const m = mechanicOf(s, who);
  return m?.type === 'fieldBuild' && !fieldSite(s, who) && engineersOf(s, m, who).length > 0;
}
