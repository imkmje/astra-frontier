/**
 * 케일(halvar) 교리 (플레이어 주력만). 기본 패시브 「긴 창」은 수정자뿐이라 교리를 끼우면 저절로 꺼진다.
 * - 창 울타리 (hlv_docWall): 창잡이·방패 전사가 BRACE_WAIT 초 제자리에 서 있으면 창을 박고 울타리를 친다.
 *   울타리를 친 병력은 받는 피해 -BRACE_TAKEN, 사거리 +BRACE_RANGE. 곁(BRACE_R)으로 다가온 적은 BRACE_SLOW 로 느려진다.
 *   움직이면 풀린다.
 * - 연속 돌격 (hlv_docHunt): 빙창 돌격으로 적을 하나라도 쓰러뜨리면 충전이 곧바로 다시 찬다 (잇달아 CHAIN_MAX 번까지).
 *   그 대신 돌격 충전이 CHAIN_SLOW 배로 느려지고, 돌격 뒤 몸을 지키는 효과가 없다.
 * - 마을의 부름 (hlv_docFrost): 창잡이를 공장에서 만들 수 없다. 그 대신 내 병력이 적을 CALL_KILLS 기 쓰러뜨릴 때마다
 *   창잡이 CALL_COUNT 기가 케일 곁(케일이 없으면 기지)으로 달려온다 (살아 있는 창잡이 CALL_CAP 기까지).
 *   쓰러뜨리지 못해도 CALL_EVERY 초마다 1기가 온다.
 */
import { emit, sound } from './fx';
import { unitById } from '../data/roster';
import { refreshUnitStats } from './stats';
import { spawnUnit } from './spawn';
import type { BattleCtx } from './combat';
import { blockedAt, navOf } from './nav';
import type { BattleState, CommanderMechanic, MechanicOwner, StatModifier, UnitState } from './types';

export type HlvDoc = 'brace' | 'chain' | 'call';
const DOC_OF: Record<string, HlvDoc> = { hlv_docWall: 'brace', hlv_docHunt: 'chain', hlv_docFrost: 'call' };
/** 지금 끼운 케일 교리 (주력이 케일이 아니거나 기본 패시브면 null) */
export function hlvDoctrine(s: BattleState): HlvDoc | null {
  if (s.loadout.mainCommanderId !== 'halvar') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
const ICE = '#7fb0ff';
const HERO = 'hlv_hero';
const SPEAR = 'hlv_spear';

/* ── 창 울타리 ── */
export const BRACE_UNITS = new Set([SPEAR, 'hlv_shield']);
export const BRACE_WAIT = 2;
export const BRACE_TAKEN = 0.2;
export const BRACE_RANGE = 0.3;
export const BRACE_R = 100;
export const BRACE_SLOW = 0.6;
const BRACE_KEY = 'hlvBrace';
const BRACE_MODS: StatModifier[] = [{ stat: 'damageTaken', op: 'mul', value: -BRACE_TAKEN }, { stat: 'attackRange', op: 'mul', value: BRACE_RANGE }];

/* ── 연속 돌격 ── */
export const CHAIN_MAX = 3;
/** 충전 배율 (15초 → 20초) */
export const CHAIN_SLOW = 20 / 15;

/* ── 마을의 부름 ── */
export const CALL_KILLS = 5;
export const CALL_COUNT = 3;
export const CALL_CAP = 18;
/** 적을 쓰러뜨리지 못해도 이만큼(초)마다 창잡이가 온다 */
export const CALL_EVERY = 5;
/** 전투를 열 때 함께 온 창잡이 */
export const CALL_FIRST = 4;

/** 연속 돌격: 돌격 충전이 느리고 돌격 뒤 몸을 지키지 않는 사본 */
const cache = new WeakMap<object, CommanderMechanic>();
export function hlvMechanic(s: BattleState, who: MechanicOwner, m: CommanderMechanic): CommanderMechanic {
  if (who !== 'player' || m.type !== 'phaseDash' || m.heroId !== HERO || hlvDoctrine(s) !== 'chain') return m;
  let v = cache.get(m);
  if (!v) { v = { ...m, recharge: m.recharge * CHAIN_SLOW, guard: undefined }; cache.set(m, v); }
  return v;
}

/** 전투를 시작할 때: 마을의 부름이면 창잡이를 생산 목록에서 뺀다 */
export function hlvInit(s: BattleState): void {
  if (hlvDoctrine(s) !== 'call') return;
  s.buildable = s.buildable.filter((id) => id !== SPEAR);
  s.auto.produceSet = s.auto.produceSet.filter((id) => id !== SPEAR);
}

/** 한 틱 */
export function updateHlvDoc(s: BattleState, ctx: BattleCtx, dt: number): void {
  const doc = hlvDoctrine(s);
  if (doc === 'call') {
    if (s.auto.produceSet.includes(SPEAR)) s.auto.produceSet = s.auto.produceSet.filter((id) => id !== SPEAR);
    if (s.hlvKills === undefined) { s.hlvKills = 0; callSpears(s, ctx, CALL_FIRST); }
    if (Math.floor(s.time / CALL_EVERY) !== Math.floor((s.time - dt) / CALL_EVERY)) callSpears(s, ctx, 1);
    return;
  }
  if (doc !== 'brace') return;
  if (Math.floor(s.time * 4) === Math.floor((s.time - dt) * 4)) return;
  const braced: UnitState[] = [];
  for (const u of s.units) {
    if (u.hp <= 0 || u.controller !== 'player' || !BRACE_UNITS.has(u.defId)) continue;
    const moving = u.vel.x * u.vel.x + u.vel.y * u.vel.y > 8 * 8;
    if (moving || u.hlvStillAt === undefined) u.hlvStillAt = s.time;
    const want = !moving && s.time - u.hlvStillAt >= BRACE_WAIT;
    if (want !== !!u.hlvBraced) {
      u.hlvBraced = want;
      if (want) {
        u.buffs.push({ key: BRACE_KEY, until: 1e9, modifiers: BRACE_MODS });
        emit(s, 'ring', u.pos, ICE, { life: 0.4, size: u.radius * 3 });
        emit(s, 'spark', u.pos, '#d6e8ff', { count: 3, speed: 60, life: 0.3, size: 2 });
      } else u.buffs = u.buffs.filter((b) => b.key !== BRACE_KEY);
      const def = unitById.get(u.defId);
      if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
    }
    if (want) braced.push(u);
  }
  if (!braced.length) return;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || e.stats.moveSpeed <= 0) continue;
    for (const b of braced) {
      const r = BRACE_R + e.radius;
      if ((e.pos.x - b.pos.x) ** 2 + (e.pos.y - b.pos.y) ** 2 > r * r) continue;
      const cur = s.time < e.slowUntil ? e.slowFactor : 1;
      if (cur > BRACE_SLOW) e.slowFactor = BRACE_SLOW;
      if (cur > 0) e.slowUntil = Math.max(e.slowUntil, s.time + 0.35);
      e.chilledUntil = Math.max(e.chilledUntil ?? 0, s.time + 0.35);
      break;
    }
  }
}

/** 연속 돌격: 돌격(kills 기 쓰러뜨림)이 끝난 뒤. 충전을 다시 채우면 true */
export function dashChain(s: BattleState, who: MechanicOwner, h: UnitState, kills: number): boolean {
  if (who !== 'player' || hlvDoctrine(s) !== 'chain') return false;
  const n = s.hlvChain ?? 0;
  if (kills <= 0 || n >= CHAIN_MAX) { s.hlvChain = 0; return false; }
  s.hlvChain = n + 1;
  s.hlvChainMax = Math.max(s.hlvChainMax ?? 0, s.hlvChain);
  s.mechanic.charge = 1;
  emit(s, 'flash', h.pos, '#e8f2ff', { life: 0.2, size: h.radius * 5 });
  emit(s, 'ring', h.pos, ICE, { life: 0.5, size: 70 + 20 * s.hlvChain });
  emit(s, 'spark', h.pos, '#ffffff', { count: 6, speed: 120, life: 0.35, size: 2.4 });
  sound(s, 'ready');
  return true;
}

/** 마을의 부름: 내 병력이 적(dead)을 쓰러뜨리면 센다. 다 차면 창잡이가 달려온다 */
export function callOnKill(s: BattleState, ctx: BattleCtx, dead: UnitState): void {
  if (hlvDoctrine(s) !== 'call') return;
  const uid = dead.lastAttacker;
  if (uid === undefined || uid === null || uid < 0) return;
  const a = s.units.find((x) => x.uid === uid);
  if (!a || a.controller !== 'player') return;
  s.hlvKills = (s.hlvKills ?? 0) + 1;
  if (s.hlvKills < CALL_KILLS) return;
  s.hlvKills -= CALL_KILLS;
  callSpears(s, ctx, CALL_COUNT);
}

/** 창잡이 want 기가 케일 곁(없으면 기지)으로 달려온다 */
function callSpears(s: BattleState, ctx: BattleCtx, want: number): void {
  const alive = s.units.filter((u) => u.hp > 0 && u.controller === 'player' && u.defId === SPEAR).length;
  const n = Math.min(want, CALL_CAP - alive);
  if (n <= 0) return;
  const hero = s.units.find((u) => u.defId === HERO && u.controller === 'player' && u.hp > 0);
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  const at = hero?.pos ?? base?.pos;
  if (!at) return;
  for (let i = 0; i < n; i++) {
    const ang = s.time * 1.7 + i * Math.PI;
    const q = { x: at.x + Math.cos(ang) * 36, y: at.y + Math.sin(ang) * 36 };
    const nav = navOf(ctx.mission);
    const p = nav && blockedAt(nav, q) ? { ...at } : q;
    const u = spawnUnit(s, SPEAR, 'player', 'player', p, { type: 'idle' });
    if (!u) continue;
    s.hlvCalled = (s.hlvCalled ?? 0) + 1;
    emit(s, 'ring', u.pos, ICE, { life: 0.5, size: 40 });
    emit(s, 'smoke', u.pos, '#e8f2ff', { count: 3, speed: 40, life: 0.6, size: 8, drag: 2 });
  }
  sound(s, 'ready', at);
}
