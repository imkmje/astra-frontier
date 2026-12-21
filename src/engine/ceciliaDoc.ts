/**
 * 세실리아 교리 (플레이어 주력만, AI 아군 세실리아는 기본 패시브 「곧은 빛」).
 * 기본 패시브는 수정자(궁수·성상 사거리 +6%)뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 거울판이 하는 일을 바꾼다 (mirror.ts 가 부른다).
 * - 거울 성벽 (cc_docShield): 거울판이 시간이 다해도 사라지지 않고 깨질 때까지 선다. 금 WALL_CRACKS 번, 지키는 둘레 WALL_GUARD.
 *   그 대신 내 편 원거리 공격을 세게 하거나 튕기지 않는다(지키기만 한다).
 * - 거울 파편 (cc_docArcher): 거울판이 SHARD_LIFE 초만 서고 금 SHARD_CRACKS 번이면 깨진다. 깨지거나 시간이 다하면 파편이 터져
 *   둘레(SHARD_RADIUS)의 적에게 SHARD_DAMAGE 피해와 눈부심(SHARD_DAZZLE 초). 충전이 SHARD_RECHARGE 배(15초 → 10초).
 * - 빛 울타리 (cc_docStatue): 거울판끼리(FENCE_RANGE 안) 빛줄기로 이어지고, 빛줄기에 닿은 적은 초당 FENCE_DPS 피해(장갑 무시)를 받고 느려진다.
 *   그 대신 거울판이 적 원거리 공격을 대신 받아 되돌리지 않는다.
 */
import { type BattleCtx, damageArea, damageUnit } from './combat';
import { emit, sound } from './fx';
import { mstate } from './mechanics';
import { MIRROR_LIGHT, MIRROR_SILVER, dazzleUnit, platesOf } from './mirror';
import type { BattleState, MechanicOwner, UnitState, Vec2 } from './types';

export const DOC_WALL = 'cc_docShield';
export const DOC_SHARD = 'cc_docArcher';
export const DOC_FENCE = 'cc_docStatue';

export type CcDoc = 'wall' | 'shard' | 'fence';
const DOC_OF: Record<string, CcDoc> = { cc_docShield: 'wall', cc_docArcher: 'shard', cc_docStatue: 'fence' };
/** 지금 끼운 세실리아 교리 (주력이 세실리아가 아니거나 기본 패시브면 null) */
export function ccDoctrine(s: BattleState): CcDoc | null {
  return s.loadout.mainCommanderId === 'cecilia' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const ccDocOf = (s: BattleState, who: MechanicOwner): CcDoc | null => (who === 'player' ? ccDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* ── 거울 성벽 ── */
export const WALL_CRACKS = 8;
export const WALL_GUARD = 130;

/* ── 거울 파편 ── */
export const SHARD_LIFE = 10;
export const SHARD_CRACKS = 2;
export const SHARD_RADIUS = 150;
export const SHARD_DAMAGE = 110;
export const SHARD_DAZZLE = 2;
export const SHARD_RECHARGE = 1.5;

/* ── 빛 울타리 ── */
export const FENCE_RANGE = 420;
export const FENCE_WIDTH = 24;
export const FENCE_DPS = 40;
export const FENCE_TICK = 0.25;
const FENCE_SLOW = 0.25;

/** placeMirror: 세운 거울판을 교리에 맞게 바꾼다 */
export function docPlate(s: BattleState, u: UnitState, who: MechanicOwner): void {
  const d = ccDocOf(s, who), m = u.mirror;
  if (!d || !m) return;
  if (d === 'wall') {
    m.max = WALL_CRACKS; m.guard = WALL_GUARD; m.boost = 0; m.bounceMul = 0;
    u.expireAt = undefined;
  } else if (d === 'shard') {
    m.max = SHARD_CRACKS;
    m.shardAt = s.time + SHARD_LIFE;
    u.expireAt = undefined;
  } else {
    m.fence = true;
  }
  tally(s, d);
}

/** 충전 시간 배율 (mechanics 충전에 곱한다: 클수록 빨리 찬다) */
export function ccRechargeMul(s: BattleState, who: MechanicOwner): number {
  return ccDocOf(s, who) === 'shard' ? SHARD_RECHARGE : 1;
}

/** 거울판이 깨졌다 (mirror.shatter): 파편 교리면 터진다 */
export function shardBurst(s: BattleState, ctx: BattleCtx | null, u: UnitState): void {
  const m = u.mirror;
  if (!m || m.shardAt === undefined || !ctx) return;
  m.shardAt = undefined;
  damageArea(s, ctx, 'player', u.pos, SHARD_RADIUS, SHARD_DAMAGE, 1, u.uid);
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || (e.pos.x - u.pos.x) ** 2 + (e.pos.y - u.pos.y) ** 2 > (SHARD_RADIUS + e.radius) ** 2) continue;
    dazzleUnit(s, e, SHARD_DAZZLE, m.dazzleSlow);
  }
  emit(s, 'flash', u.pos, '#ffffff', { life: 0.2, size: SHARD_RADIUS });
  emit(s, 'ring', u.pos, MIRROR_LIGHT, { life: 0.6, size: SHARD_RADIUS * 2 });
  emit(s, 'spark', u.pos, MIRROR_SILVER, { count: 18, speed: 220, life: 0.6, size: 2.6 });
  const list = (s.mirrorFx ??= []);
  list.push({ ax: u.pos.x, ay: u.pos.y, bx: u.pos.x, by: u.pos.y, at: s.time, kind: 'flare', r: SHARD_RADIUS });
  if (list.length > 120) list.shift();
  sound(s, 'boomSmall', u.pos);
  tally(s, 'burst');
}

/** 빛 울타리로 이어진 거울판 쌍 (그림도 이것을 읽는다) */
export function fencePairs(s: BattleState, who: MechanicOwner = 'player'): Array<[UnitState, UnitState]> {
  const ps = platesOf(s, who).filter((p) => p.mirror!.fence);
  const out: Array<[UnitState, UnitState]> = [];
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = ps[i], b = ps[j];
    if ((a.pos.x - b.pos.x) ** 2 + (a.pos.y - b.pos.y) ** 2 <= FENCE_RANGE * FENCE_RANGE) out.push([a, b]);
  }
  return out;
}

/** p 에서 선분 ab 까지 거리의 제곱 */
function segD2(p: Vec2, a: Vec2, b: Vec2): number {
  const vx = b.x - a.x, vy = b.y - a.y, L = vx * vx + vy * vy || 1;
  const k = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / L));
  const x = a.x + vx * k - p.x, y = a.y + vy * k - p.y;
  return x * x + y * y;
}

/** 매 틱 (mirror.updateMirrors): FENCE_TICK 마다 빛줄기에 닿은 적에게 피해. 돌려주는 값 = 맞은 적 수 */
export function fenceTick(s: BattleState, ctx: BattleCtx): number {
  if (ccDoctrine(s) !== 'fence') return 0;
  const st = mstate(s, 'player');
  if (s.time < (st.ccFenceAt ?? 0)) return 0;
  st.ccFenceAt = s.time + FENCE_TICK;
  const pairs = fencePairs(s);
  if (!pairs.length) return 0;
  let n = 0;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld) continue;
    if (!pairs.some(([a, b]) => segD2(e.pos, a.pos, b.pos) <= (FENCE_WIDTH + e.radius) ** 2)) continue;
    damageUnit(s, ctx, e, FENCE_DPS * FENCE_TICK, pairs[0][0].uid, 999);
    dazzleUnit(s, e, FENCE_TICK + 0.3, FENCE_SLOW);
    if ((n++ & 3) === 0) emit(s, 'spark', e.pos, '#ffffff', { count: 2, speed: 60, life: 0.25, size: 2 });
  }
  if (n) tally(s, 'fenceHit', n);
  return n;
}
