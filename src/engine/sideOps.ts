/**
 * 5.4 외전 작전 규칙.
 * - 열차 강도: 정한 병종(mission.loot)이 쓰러지면 보급 상자가 떨어지고, 내 병력·AI 아군이 지나가면 주워 haul 에 더한다.
 *   주운 양의 절반은 바로 자재로 들어온다. 상자는 CRATE_LIFE 초 뒤 사라지고, 가까운(CRATE_PULL) 병력 쪽으로 끌려간다.
 * - 진드기 대축제: 연속 처치(콤보)를 센다.
 * - 공통: mission.timeLimit 이 지나면 패배 (목표를 못 이뤘다).
 */
import type { BattleState, UnitState, Vec2 } from './types';
import type { BattleCtx } from './combat';
import { emit, sound } from './fx';
import { gain } from './economy';

export const CRATE_LIFE = 40;
export const CRATE_PICK = 50;
/** 이 거리 안에 내 병력이 있으면 상자가 그쪽으로 끌려간다 (초당 CRATE_PULL_SPEED) */
export const CRATE_PULL = 170;
export const CRATE_PULL_SPEED = 150;
/** 주운 보급품 중 바로 자재로 받는 몫 */
export const CRATE_ALLOY_SHARE = 0.5;

/** 상자(별 조각) 떨어뜨리기. 큰 값은 여러 개로 흩뿌린다 (주우러 다니는 맛) */
export function dropCrates(s: BattleState, pos: Vec2, v: number): void {
  const list = (s.crates ??= []);
  const n = Math.max(1, Math.min(6, Math.round(v / 60)));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + s.time;
    const r = n > 1 ? 26 + 10 * i : 0;
    list.push({ id: (s.crateSeq = (s.crateSeq ?? 0) + 1), pos: { x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r }, amount: Math.round(v / n), until: s.time + CRATE_LIFE });
  }
  emit(s, 'spark', pos, '#ffd36b', { count: 12, speed: 160, life: 0.6, size: 3, drag: 2 });
}

/** 모으는 것의 이름 (작전마다 다르다) */
export const haulName = (ctx: BattleCtx): string => ctx.mission.haulName ?? '보급품';

/** 적이 쓰러질 때: 상자 떨어뜨리기 · 콤보 세기 */
export function onSideKill(s: BattleState, ctx: BattleCtx, u: UnitState): void {
  const m = ctx.mission;
  const v = (m.loot?.[u.defId] ?? 0) + (u.carry ?? 0);
  if (v) { u.carry = 0; dropCrates(s, u.pos, v); }
  if (m.combo) {
    const c = (s.combo ??= { n: 0, best: 0, lastAt: -99 });
    c.n = s.time - c.lastAt <= m.combo.window ? c.n + 1 : 1;
    c.lastAt = s.time;
    if (c.n > c.best) c.best = c.n;
  }
}

/** 매 틱: 상자 줍기·사라짐, 콤보 끊김, 시간 제한 */
export function updateSideOps(s: BattleState, ctx: BattleCtx, dt: number): void {
  const m = ctx.mission;
  if (s.crates?.length) {
    const keep: NonNullable<BattleState['crates']> = [];
    for (const c of s.crates) {
      if (c.until <= s.time) { s.haulLost = (s.haulLost ?? 0) + c.amount; continue; }
      let near: UnitState | null = null, best = CRATE_PULL * CRATE_PULL;
      for (const u of s.units) {
        if (u.side !== 'player' || u.hp <= 0) continue;
        const d = (u.pos.x - c.pos.x) ** 2 + (u.pos.y - c.pos.y) ** 2;
        if (d < best) { best = d; near = u; }
      }
      if (!near) { keep.push(c); continue; }
      if (best > (CRATE_PICK + near.radius) ** 2) {
        // 가까운 병력 쪽으로 끌려간다
        const d = Math.sqrt(best), k = Math.min(1, (CRATE_PULL_SPEED * dt) / d);
        c.pos.x += (near.pos.x - c.pos.x) * k; c.pos.y += (near.pos.y - c.pos.y) * k;
        keep.push(c); continue;
      }
      s.haul = (s.haul ?? 0) + c.amount;
      gain(s, 'salvage', Math.round(c.amount * CRATE_ALLOY_SHARE), c.pos, `${haulName(ctx)} +${c.amount}`);
      emit(s, 'ring', c.pos, '#ffd36b', { life: 0.4, size: 40 });
      sound(s, 'ready');
    }
    s.crates = keep;
  }
  if (m.combo && s.combo && s.combo.n > 0 && s.time - s.combo.lastAt > m.combo.window) s.combo.n = 0;
  if (m.timeLimit && s.outcome === 'running' && s.time >= m.timeLimit) {
    s.outcome = 'defeat';
    s.endReason = '시간이 다 됐습니다';
  }
}

/** 지금 살아 있는 적 수가 상한에 닿았는가 (새 적을 잠시 미룬다) */
export function enemyCapped(s: BattleState, ctx: BattleCtx): boolean {
  const cap = ctx.mission.enemyCap;
  if (!cap) return false;
  let n = 0;
  for (const u of s.units) if (u.side === 'enemy' && u.hp > 0 && ++n >= cap) return true;
  return false;
}
