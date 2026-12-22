/**
 * 로건 교리 (플레이어 주력만, AI 아군 로건은 기본 패시브 「철벽 진형」).
 * - 방패 방벽 (lg_docUnbroken): 바위성채·방벽 수호병이 WALL_STILL 초 멈춰 서면 제 둘레에 방벽을 편다 (WALLERS).
 *   방벽은 적을 밀어내고 날아오는 탄을 막는다(보통 방벽 효과 그대로). 움직이면 걷히고,
 *   깨지면 한동안 다시 펴지 못한다. 방벽을 편 동안은 쏘지 못한다 (성채 주포 충전은 그대로).
 *   (처음엔 성채만 폈는데, 에테르가 모자란 작전에서 성채를 못 뽑으면 교리가 아무 일도 안 해 수호병도 펴게 했다 — 봇 대전)
 * - 성채 진격 (lg_docCounter): (성채 비용 -15%·이동 +50% 는 교리 수정자) 성채가 움직이고 있거나 멈춘 지 MARCH_LINGER 초가 안 됐으면 "진격 중".
 *   진격 중인 성채 둘레 MARCH_R 의 아군은 받는 피해 -MARCH_GUARD, 공격 속도 +MARCH_HASTE.
 *   주포는 진격 중에만 충전되고 그 대신 MARCH_CHARGE 배 빠르다. (성채 이동 속도는 교리 수정자)
 * - 전진 거점 (lg_docVanguard): 성채가 살아 있고 기지에서 FWD_MIN 넘게 나가 있으면
 *   새로 나온 병력이 기지 대신 성채 곁에 내려선다. 기지 둘레 FWD_GUARD 안에 적이 있으면 기지에서 나온다.
 *   (처음엔 생산 시간 +15% 를 대가로 걸었는데 기지가 비어 자주 무너져 걷고, 기지가 위험할 땐 기지에서 나오게 했다 — 봇 대전)
 */
import { dist2 } from './combat';
import { startEffect } from './effects';
import { keyedBuff } from './fear';
import { emit, sound } from './fx';
import { randRange } from './rng';
import { spawnUnit } from './spawn';
import type { ActiveEffectState, BattleState, Id, UnitState, Vec2 } from './types';

export type LgDoc = 'wall' | 'march' | 'forward';
const DOC_OF: Record<string, LgDoc> = { lg_docUnbroken: 'wall', lg_docCounter: 'march', lg_docVanguard: 'forward' };
/** 지금 끼운 로건 교리 (주력이 로건이 아니거나 기본 패시브면 null) */
export function lgDoctrine(s: BattleState): LgDoc | null {
  if (s.loadout.mainCommanderId !== 'logan') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}

export const CITADEL_ID = 'lgn_rockCitadel';
export const LG_COLOR = '#8ea8ff';
const citadels = (s: BattleState): UnitState[] => s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.defId === CITADEL_ID && !u.echo);
const moving = (u: UnitState) => u.vel.x * u.vel.x + u.vel.y * u.vel.y > 4;

/* ── 성채 방벽 ── */
export const WALL_STILL = 3;
/** 방벽을 펴는 병력: 바위성채는 크게, 방벽 수호병은 제 몸 둘레만 */
export const WALLERS: Record<string, { r: number; hp: number; rest: number }> = {
  [CITADEL_ID]: { r: 200, hp: 1500, rest: 25 },
  lgn_bulwarkGuard: { r: 60, hp: 300, rest: 20 },
};

/** 병력 uid → 편 방벽 (살아 있는 것만) */
function wallOf(s: BattleState, uid: number): ActiveEffectState | undefined {
  const id = s.lgWalls?.[uid];
  return id === undefined ? undefined : s.effects.find((e) => e.id === id && !e.done);
}

function updateWalls(s: BattleState): void {
  const walls = (s.lgWalls ??= {});
  const rest = (s.lgWallRest ??= {});
  const live = new Set<number>();
  for (const c of s.units) {
    const w0 = c.controller === 'player' && c.hp > 0 && !c.echo ? WALLERS[c.defId] : undefined;
    if (!w0) continue;
    live.add(c.uid);
    const w = walls[c.uid] !== undefined ? wallOf(s, c.uid) : undefined;
    if (w) {
      if (w.hp <= 0 || moving(c)) {
        // 깨졌거나 움직였다: 걷는다 (깨졌으면 한동안 다시 못 편다)
        if (w.hp <= 0) rest[c.uid] = s.time + w0.rest;
        w.done = true;
        delete walls[c.uid];
        emit(s, 'ring', w.pos, '#7fe8ff', { life: 0.45, size: w0.r * 2.2 });
        continue;
      }
      // 방벽을 편 동안은 쏘지 못한다
      c.cooldown = Math.max(c.cooldown, 0.2);
      continue;
    }
    if (walls[c.uid] !== undefined) delete walls[c.uid];
    if (c.stillFor < WALL_STILL || (rest[c.uid] ?? 0) > s.time) continue;
    const fx = startEffect(s, { kind: 'barrier', radius: w0.r, hp: w0.hp, duration: 1e6 }, 'player', c.pos, 0, 1, 'lgn_guardWall');
    walls[c.uid] = fx.id;
    emit(s, 'ring', c.pos, LG_COLOR, { life: 0.5, size: w0.r * 2 });
    if (c.defId === CITADEL_ID) {
      emit(s, 'spark', c.pos, '#c9d6ff', { count: 14, speed: 160, life: 0.5, size: 2.4 });
      sound(s, 'baseHit', c.pos);
    }
  }
  // 쓰러진 병력의 방벽은 걷는다
  for (const k of Object.keys(walls)) {
    const uid = Number(k);
    if (live.has(uid)) continue;
    const w = wallOf(s, uid);
    if (w) w.done = true;
    delete walls[uid];
  }
}

/** 방벽을 펴고 있는가 (시험용) */
export const wallUp = (s: BattleState, u: UnitState): boolean => !!wallOf(s, u.uid);

/* ── 성채 진격 ── */
export const MARCH_R = 220;
export const MARCH_GUARD = 0.2;
export const MARCH_HASTE = 0.15;
export const MARCH_LINGER = 5;
export const MARCH_CHARGE = 1.25;
export const MARCH_KEY = 'lgMarch';
const MARCH_MODS = [
  { stat: 'damageTaken' as const, op: 'mul' as const, value: -MARCH_GUARD },
  { stat: 'attackCooldown' as const, op: 'mul' as const, value: -MARCH_HASTE },
];

/** 성채가 진격 중인가 (움직이고 있거나 멈춘 지 MARCH_LINGER 초 안) */
export function marching(s: BattleState, c: UnitState): boolean {
  return moving(c) || s.time - (s.lgMoved?.[c.uid] ?? -1e9) < MARCH_LINGER;
}

function updateMarch(s: BattleState): void {
  const moved = (s.lgMoved ??= {});
  const list = citadels(s);
  for (const c of list) if (moving(c)) moved[c.uid] = s.time;
  // 0.25초마다 둘레 아군에게 짧게 건다 (오라처럼)
  if (Math.floor(s.time * 4) === Math.floor((s.time - 1 / 30) * 4)) return;
  for (const c of list) {
    if (!marching(s, c)) continue;
    const r2 = MARCH_R * MARCH_R;
    for (const u of s.units) {
      if (u.side !== 'player' || u.hp <= 0 || dist2(u.pos, c.pos) > r2) continue;
      keyedBuff(s, u, MARCH_KEY, 0.6, MARCH_MODS);
    }
  }
}

/** 성채 주포 충전에 걸리는 시간. Infinity 면 이번 틱은 충전하지 않는다 */
export function titanChargeTime(s: BattleState, base: number): number {
  if (lgDoctrine(s) !== 'march') return base;
  return citadels(s).some((c) => marching(s, c)) ? base / MARCH_CHARGE : Infinity;
}

/* ── 전진 거점 ── */
export const FWD_MIN = 400;
/** 기지 둘레 이 안에 적이 있으면 기지에서 나온다 */
export const FWD_GUARD = 350;

/** 새로 나온 병력을 성채 곁에 내린다. 내렸으면 true */
export function forwardDeploy(s: BattleState, unitId: Id, home?: Vec2): boolean {
  if (lgDoctrine(s) !== 'forward' || unitId === CITADEL_ID || !home) return false;
  let c: UnitState | null = null, best = -1;
  for (const u of citadels(s)) { const d = dist2(u.pos, home); if (d > best) { best = d; c = u; } }
  if (!c || best < FWD_MIN * FWD_MIN) return false;
  // 기지가 공격받고 있으면 기지에서 나온다 (기지를 비워 두지 않게)
  const g2 = FWD_GUARD * FWD_GUARD;
  if (s.units.some((e) => e.side === 'enemy' && e.hp > 0 && dist2(e.pos, home) < g2)) return false;
  // 성채 뒤쪽(기지 쪽) 반원에 내린다
  const back = Math.atan2(home.y - c.pos.y, home.x - c.pos.x);
  const a = back + randRange(s, -1.2, 1.2);
  const r = c.radius + 26 + randRange(s, 0, 30);
  const pos = { x: c.pos.x + Math.cos(a) * r, y: c.pos.y + Math.sin(a) * r };
  const u = spawnUnit(s, unitId, 'player', 'player', pos);
  if (!u) return false;
  u.post = { ...pos };
  if (s.rally) u.order = { type: 'attackMove', pos: { x: s.rally.x + randRange(s, -30, 30), y: s.rally.y + randRange(s, -30, 30) } }; // 집결지가 있으면 그리로
  emit(s, 'ring', pos, LG_COLOR, { life: 0.55, size: 46 });
  emit(s, 'flash', pos, '#e6ecff', { life: 0.15, size: 40 });
  emit(s, 'spark', pos, '#c9d6ff', { count: 8, speed: 90, life: 0.4, size: 2 });
  sound(s, 'ready', pos);
  return true;
}

/** 매 틱 (mechanics 의 성채 주포 자리에서, 주력 로건만) */
export function updateLoganDoc(s: BattleState): void {
  const d = lgDoctrine(s);
  if (d === 'wall') updateWalls(s);
  else if (d === 'march') updateMarch(s);
}

/** 화면용: 진격 중인 성채 */
export const marchingCitadels = (s: BattleState): UnitState[] => (lgDoctrine(s) === 'march' ? citadels(s).filter((c) => marching(s, c)) : []);
