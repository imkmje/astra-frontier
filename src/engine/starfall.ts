/**
 * 5.133 외전 「별 줍는 밤」의 규칙.
 * - 별똥별(MissionDef.starfall): 정한 간격마다 별이 몇 개씩 떨어진다. 떨어질 자리에 붉은 예고 원이 뜨고, 맞으면 편을 가리지 않고 다친다.
 *   식은 자리에 별 조각이 흩어진다. 줍는 규칙은 보급 상자와 같다 (sideOps.ts).
 * - 조각을 노리는 차량(MissionDef.thieves): 가까운 조각을 싣고 등장 지점으로 달아난다. 부수면 실은 조각이 도로 쏟아진다.
 */
import { damageArea, type BattleCtx } from './combat';
import { startEffect } from './effects';
import { addShake, emit, sound } from './fx';
import { blockedAt, navOf } from './nav';
import { radioOnce } from './radio';
import { rand, randRange } from './rng';
import { dropCrates } from './sideOps';
import { pushFx } from './stars';
import type { BattleState, UnitState, Vec2 } from './types';

/** 떨어지는 빛줄기가 보이는 시간 (착지 직전) */
const STREAK = 0.9;
/** 기지에서 이만큼은 떨어진 곳에만 */
const BASE_CLEAR = 340;
const EDGE = 110;
/** 셋 중 하나는 내 부대 근처를 노린다 */
const NEAR_ARMY = 0.34;
/** 건물에는 피해를 줄여 준다 */
const STRUCTURE_MUL = 0.4;
/** 이만큼 실으면 달아난다 */
export const THIEF_LOAD = 120;
const THIEF_PICK = 46;
const THIEF_SLOW = 0.68;
const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

function landing(s: BattleState, ctx: BattleCtx, radius: number): Vec2 | null {
  const { width, height, points } = ctx.mission.map, nav = navOf(ctx.mission);
  const base = points.find((p) => p.kind === 'playerBase')?.pos;
  const army = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.stats.moveSpeed > 0);
  for (let i = 0; i < 24; i++) {
    const near = i < 6 && army.length > 0 && rand(s) < NEAR_ARMY ? army[Math.floor(rand(s) * army.length)].pos : null;
    const p = near
      ? { x: near.x + randRange(s, -170, 170), y: near.y + randRange(s, -170, 170) }
      : { x: randRange(s, EDGE, width - EDGE), y: randRange(s, EDGE, height - EDGE) };
    if (p.x < EDGE || p.y < EDGE || p.x > width - EDGE || p.y > height - EDGE) continue;
    if (base && d2(p, base) < (BASE_CLEAR + radius) ** 2) continue;
    if (nav && blockedAt(nav, p)) continue;
    if (s.falling?.some((f) => d2(f.pos, p) < (f.r + radius) ** 2)) continue;
    return p;
  }
  return null;
}

function callStar(s: BattleState, ctx: BattleCtx, r: number, damage: number, amount: number, wait: number, warn: number): void {
  const pos = landing(s, ctx, r);
  if (pos) (s.falling ??= []).push({ pos, r, damage, amount, warnAt: s.time + wait, at: s.time + wait + warn });
}

export function updateStarfall(s: BattleState, ctx: BattleCtx): void {
  const f = ctx.mission.starfall;
  if (!f || s.outcome !== 'running') return;
  if (s.starNext === undefined) { s.starNext = f.start; s.starBig = 0; }
  if (s.time >= s.starNext) {
    s.starNext += f.interval;
    for (let i = 0; i < f.count; i++) callStar(s, ctx, f.radius, f.damage, f.amount, i * 0.7, f.warn);
  }
  const big = f.big, next = big?.at[s.starBig ?? 0];
  if (big && next !== undefined && s.time >= next) {
    s.starBig = (s.starBig ?? 0) + 1;
    callStar(s, ctx, big.radius, big.damage, big.amount, 0, f.warn + 2);
  }
  if (!s.falling?.length) return;
  for (const k of s.falling) {
    if (!k.warned && s.time >= k.warnAt) {
      k.warned = true;
      startEffect(s, { kind: 'damageArea', radius: k.r, damage: k.damage, delay: k.at - s.time, siegeMultiplier: STRUCTURE_MUL }, 'enemy', k.pos, 0, 1).plain = true; // 포탄은 그리지 않는다 (빛줄기는 아래에서 따로)
      if (k.r > f.radius) sound(s, 'warn', k.pos);
      radioOnce(s, 'star_first', '하나', '저기 붉은 원이 별이 떨어질 자리예요! 「피하기」를 누르면 한꺼번에 비켜설 수 있어요.', 'warn');
    }
    if (!k.shown && s.time >= k.at - STREAK) { k.shown = true; pushFx(s, { x: k.pos.x, y: k.pos.y, at: s.time, kind: 'meteor', r: k.r, land: k.at - s.time }); }
    if (s.time >= k.at) {
      k.done = true;
      damageArea(s, ctx, 'player', { ...k.pos }, k.r, k.damage, 0); // 적도 같은 별에 맞는다
      dropCrates(s, k.pos, k.amount);
      emit(s, 'flash', k.pos, '#cfe4ff', { life: 0.3, size: k.r * 1.3 });
      if (k.r > f.radius) { sound(s, 'boomBig', k.pos); addShake(s, 0.12); } else sound(s, 'boomSmall', k.pos);
    }
  }
  s.falling = s.falling.filter((k) => !k.done);
}

/** 조각을 노리는 차량: 가까운 조각 → 싣기 → 가까운 등장 지점으로 달아나기 */
export function updateThieves(s: BattleState, ctx: BattleCtx): void {
  const ids = ctx.mission.thieves;
  if (!ids || s.outcome !== 'running') return;
  const exits = ctx.mission.map.points.filter((p) => p.kind === 'spawn');
  const go = (u: UnitState, pos: Vec2) => {
    if (u.order.type !== 'move' || d2(u.order.pos, pos) > 1) { u.order = { type: 'move', pos: { ...pos } }; u.path = undefined; }
  };
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || !ids.includes(u.defId)) continue;
    const load = u.carry ?? 0;
    let best: NonNullable<BattleState['crates']>[number] | null = null;
    if (load < THIEF_LOAD) for (const c of s.crates ?? []) if (!best || d2(c.pos, u.pos) < d2(best.pos, u.pos)) best = c;
    if (load > 0) {
      if (s.time >= u.slowUntil || u.slowFactor > THIEF_SLOW) { u.slowFactor = THIEF_SLOW; u.slowUntil = s.time + 0.3; }
      if (Math.floor(s.time * 4) !== Math.floor((s.time - 1 / 30) * 4)) emit(s, 'spark', u.pos, '#ffe9a8', { count: 3, speed: 50, life: 0.7, size: 3, dir: -Math.PI / 2, spread: 1 });
    }
    if (best && (load === 0 || d2(best.pos, u.pos) < 260 ** 2)) {
      if (d2(best.pos, u.pos) <= (THIEF_PICK + u.radius) ** 2) {
        const taken = best;
        u.carry = load + taken.amount;
        s.crates = s.crates!.filter((c) => c !== taken);
        emit(s, 'ring', u.pos, '#ff9d6b', { life: 0.4, size: 40 });
        radioOnce(s, 'thief_first', '룩', '강습 수송차가 별 조각을 싣고 달아납니다. 부수면 실은 조각을 도로 쏟아 냅니다.', 'warn');
      } else go(u, best.pos);
      continue;
    }
    if (load > 0 && exits.length) {
      const out = exits.reduce((a, b) => (d2(b.pos, u.pos) < d2(a.pos, u.pos) ? b : a));
      if (d2(out.pos, u.pos) < 90 ** 2) { s.haulLost = (s.haulLost ?? 0) + load; u.carry = 0; u.hp = 0; } // 싣고 전장을 빠져나갔다
      else go(u, out.pos);
    }
  }
}
