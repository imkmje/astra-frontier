/**
 * 5.13 흐느끼는 종 (오연 — 망령 종지기).
 * - 충전이 차면 아군 곁에 장례 종을 세운다 (최대 maxBells 개, 넘치면 가장 오래된 종이 무너짐).
 * - 세워 둔 종을 누르면(또는 장치 단추) 종이 울려, 둘레(radius) 안의 적이 공포에 질려 fear 초 동안 달아난다.
 *   종마다 따로 ringCooldown 초를 쉰다. 종은 부술 수 있는 시설이다.
 */
import { dist2 } from './combat';
import { applyFear, FEAR_COLOR } from './fear';
import { emit, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { spawnUnit } from './spawn';
import { oyBellMech, oyFreeze, oyOnPlace } from './oyeonDoc';
import type { BattleState, CommanderMechanic, MechanicOwner, UnitState, Vec2 } from './types';

export type BellMech = Extract<CommanderMechanic, { type: 'wailingBell' }>;
export const BELL_COLOR = '#c8b27a';

function bellMech(s: BattleState, who: MechanicOwner): BellMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'wailingBell' ? oyBellMech(s, who, m) : null; // 오연 교리가 바꾼 수치
}

/** 서 있는 종 (무너진 종은 목록에서 지운다) */
export function liveBells(s: BattleState, who: MechanicOwner = 'player'): Array<{ unit: UnitState; readyAt: number }> {
  const st = mstate(s, who);
  const out: Array<{ unit: UnitState; readyAt: number }> = [];
  const keep: Array<{ uid: number; readyAt: number }> = [];
  for (const b of st.bells ?? []) {
    const u = s.units.find((x) => x.uid === b.uid && x.hp > 0);
    if (!u) continue;
    keep.push(b);
    out.push({ unit: u, readyAt: b.readyAt });
  }
  st.bells = keep;
  return out;
}

/** 지금 울릴 수 있는 종 */
export function readyBells(s: BattleState, who: MechanicOwner = 'player'): UnitState[] {
  return liveBells(s, who).filter((b) => b.readyAt <= s.time).map((b) => b.unit);
}

/** 이 유닛이 who 의 종인가 */
export function bellOwner(s: BattleState, uid: number): MechanicOwner | null {
  for (const who of ['player', 'allyAI'] as const) {
    if (mstate(s, who).bells?.some((b) => b.uid === uid)) return who;
  }
  return null;
}

/** 종을 세운다. 넘치면 가장 오래된 종이 무너진다 */
export function placeBell(s: BattleState, mech: BellMech, pos: Vec2, who: MechanicOwner): UnitState | null {
  const m = oyBellMech(s, who, mech); // 오연 교리: 종 수·반경이 바뀐다
  const bell = spawnUnit(s, m.bellId, 'player', 'defense', pos);
  if (!bell) return null;
  oyOnPlace(s, bell, who); // 「파수 종」·「상여 행렬」: 단단한 종
  const st = mstate(s, who);
  liveBells(s, who);
  // 막 세운 종은 곧바로 울릴 수 있다
  st.bells = [...(st.bells ?? []), { uid: bell.uid, readyAt: s.time }];
  while (st.bells.length > m.maxBells) {
    const old = st.bells.shift()!;
    const u = s.units.find((x) => x.uid === old.uid);
    if (u) { u.expireAt = s.time; emit(s, 'debris', u.pos, BELL_COLOR, { count: 10, speed: 90, life: 0.8, size: 3 }); }
  }
  emit(s, 'debris', pos, '#6a5a3a', { count: 12, speed: 120, life: 0.7, size: 3 });
  emit(s, 'ring', pos, BELL_COLOR, { life: 0.8, size: m.radius * 2 });
  sound(s, 'boomSmall', pos);
  return bell;
}

/** 종 하나를 울린다. 쉬는 중이면 false */
export function ringBell(s: BattleState, uid: number, who: MechanicOwner = 'player'): boolean {
  const m = bellMech(s, who);
  if (!m) return false;
  const st = mstate(s, who);
  const rec = st.bells?.find((b) => b.uid === uid);
  const bell = rec && s.units.find((u) => u.uid === uid && u.hp > 0);
  if (!rec || !bell || rec.readyAt > s.time) return false;
  rec.readyAt = s.time + m.ringCooldown;
  for (const u of s.units) {
    if (u.side === 'player' || u.hp <= 0) continue;
    if (dist2(u.pos, bell.pos) > (m.radius + u.radius) ** 2) continue;
    if (!oyFreeze(s, u, who)) applyFear(s, u, bell.pos, m.fear); // 「얼어붙는 종」: 달아나지 않고 얼어붙는다
  }
  emit(s, 'ring', bell.pos, FEAR_COLOR, { life: 0.9, size: m.radius * 2 });
  emit(s, 'ring', bell.pos, BELL_COLOR, { life: 1.3, size: m.radius * 2.6 });
  sound(s, 'boomSmall', bell.pos);
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  return true;
}

/** 울릴 수 있는 종을 모두 울린다. 울린 수 */
export function ringAll(s: BattleState, who: MechanicOwner = 'player'): number {
  let n = 0;
  for (const b of readyBells(s, who)) if (ringBell(s, b.uid, who)) n++;
  return n;
}

/** 이 종 둘레의 적 수 (AI 판단용) */
export function foesNearBell(s: BattleState, bell: UnitState, radius: number): number {
  let n = 0;
  for (const u of s.units) if (u.side !== 'player' && u.hp > 0 && dist2(u.pos, bell.pos) <= radius * radius) n++;
  return n;
}
