/** 컴퓨터가 이르마를 다루는 법과 피하는 법. ai.ts 가 부른다 */
import type { UnitState, Vec2 } from '../engine/types';
import { CALL, ROD, SKY, SURGE, nearRods, rodsOf, type Bolt } from './bolt';
import { spotsOf } from './boltzone';
import type { Sight } from './duskai';
import type { ArenaSkill } from './heroes';
import { bodyOf, canCast, cast, dist, isTroop, kindOf, seen, type ArenaState, type HeroSt } from './rules';

/** 미리 세우기: 이 안에 적이 있어야 한다 · 적에게서 내 쪽으로 이만큼 당겨 세운다 · 이미 선 피뢰침이 이 안이면 더 세우지 않는다 · 곧 걷힐 것은 없는 셈 친다 */
export const SET = { see: 620, back: 90, near: 210, old: 4 };
/** 방전: 이만큼 모였으면 쓴다 · 파고드는 적으로 보는 거리 */
export const USE = { full: 3, rush: 190 };

/** 그 자리를 맡고 있는 피뢰침이 있나 */
const kept = (a: ArenaState, h: HeroSt, p: Vec2): boolean => rodsOf(a, h).some((q) => q.until - a.b.time > SET.old && dist(q.pos, p) < SET.near);
/** 적에게서 내 쪽으로 조금 당긴 자리. 너무 멀면 닿는 데까지 */
const inner = (u: UnitState, p: Vec2, range: number): Vec2 => { const d = dist(u.pos, p) || 1, k = Math.min(range, Math.max(60, d - SET.back)) / d; return { x: u.pos.x + (p.x - u.pos.x) * k, y: u.pos.y + (p.y - u.pos.y) * k }; };
/** 방전이 닿을 적 영웅과, 그 적에게 닿는 피뢰침에 모인 번개 */
const caught = (a: ArenaState, h: HeroSt, l: Sight['near']) => l.flatMap((f) => { const q = rodsOf(a, h).filter((p) => dist(p.pos, f.u.pos) <= SURGE.r + f.u.radius - 12); return q.length ? [{ f, n: Math.max(...q.map((p) => p.n)) }] : []; });

/** 지금 이 스킬을 쓸 만하면 겨눌 자리를, 아니면 null 을 돌려준다 */
export function boltAim(a: ArenaState, h: HeroSt, u: UnitState, s: ArenaSkill, v: Sight): Vec2 | null {
  const { t, near, fleeing, thin } = v, rush = near.find((f) => f.d < USE.rush && (f.h.def.melee || f.d < 110));
  switch (s.id) {
    // 피뢰침: 싸움이 벌어진 자리. 파고든 적이 있으면 그 곁에
    case 'boltrod': { const c = rush ?? t; if (c.d > s.range + 120) return null; const p = inner(u, c.u.pos, s.range); return kept(a, h, p) ? null : p; }
    // 벼락 예고: 파고드는 적에게는 내 바로 앞에, 묶였거나 느려진 적은 그 자리에, 그 밖에는 앞을 내다본다
    case 'boltcall': {
      if (rush && rush.d > 40) { const k = Math.max(0, 1 - Math.min(70, rush.u.stats.moveSpeed * CALL.late * 0.45) / rush.d); return { x: u.pos.x + (rush.u.pos.x - u.pos.x) * k, y: u.pos.y + (rush.u.pos.y - u.pos.y) * k }; }
      const l = near.filter((f) => f.d < s.range + 20); if (!l.length) return null; const still = l.find((f) => f.u.slowFactor < 0.7 && a.b.time < f.u.slowUntil - 0.3); if (still) return { ...still.u.pos };
      const w = (f: (typeof l)[number]) => l.filter((q) => dist(q.u.pos, f.u.pos) < s.size).length + (nearRods(a, h, f.u.pos, s.size).length ? 0.6 : 0) + (f === t ? 0.5 : 0); return v.lead(l.sort((p, q) => w(q) - w(p))[0].u, CALL.late);
    }
    // 방전: 번개가 넉넉히 모였거나, 둘이 걸리거나, 쫓기거나, 곧 쓰러질 적일 때
    case 'discharge': {
      const l = caught(a, h, near); if (!l.length) return null; const best = Math.max(...l.map((x) => x.n));
      return best >= USE.full || l.length > 1 && best > 1 || (fleeing || !!rush) && l.some((x) => x.f.d < 260) || thin < 0.22 && l.some((x) => x.f === t) ? { ...u.pos } : null;
    }
    // 하늘이 고른 자리: 둘이 보이거나, 하나라도 꺾을 만할 때. 쫓기면 살려고 쓴다
    case 'skypick': { const n = near.filter((f) => f.d < SKY.r - 40).length, hp = u.hp / u.stats.maxHp; return n > 1 || n === 1 && (thin < 0.6 || hp < 0.5) ? { ...u.pos } : null; }
  }
  return null;
}
/** 병사를 상대로 쓸 자리 (없으면 null). 병사 셋은 모여 있어야 한다 */
export function boltSweep(a: ArenaState, h: HeroSt, u: UnitState, s: ArenaSkill): Vec2 | null {
  const mob = a.b.units.filter((m) => m.side !== h.side && m.hp > 0 && isTroop(kindOf(a, m)) && seen(a, h.side, m)); if (mob.length < 3) return null;
  if (s.id === 'discharge') return mob.filter((m) => rodsOf(a, h).some((q) => q.n >= USE.full - 1 && dist(q.pos, m.pos) <= SURGE.r)).length >= 3 ? { ...u.pos } : null;
  if (s.id === 'skypick') return null; const r = s.id === 'boltrod' ? 150 : s.size; let best: UnitState | null = null, top = 2;
  for (const c of mob) { if (dist(c.pos, u.pos) > s.range) continue; const n = mob.filter((m) => dist(m.pos, c.pos) < r).length; if (n > top) { top = n; best = c; } }
  return !best || s.id === 'boltrod' && kept(a, h, best.pos) ? null : { ...best.pos };
}
/** 걸음의 마지막 손질: 적이 다가오는 길목에 피뢰침을 미리 세운다. think 가 걸음마다 부른다 */
export function steerBolt(a: ArenaState, h: HeroSt): void {
  const now = a.b.time; if (now < h.brain.castAt || !canCast(a, h, 0)) return; const u = bodyOf(a, h); if (!u) return;
  const see = a.b.units.filter((m) => m.side !== h.side && m.hp > 0 && (kindOf(a, m) === 'hero' || isTroop(kindOf(a, m))) && seen(a, h.side, m)).map((m) => ({ m, d: dist(m.pos, u.pos) - (kindOf(a, m) === 'hero' ? 160 : 0) })).filter((x) => x.d < SET.see).sort((p, q) => p.d - q.d || p.m.uid - q.m.uid)[0]; if (!see) return;
  const p = inner(u, see.m.pos, h.def.skills[0].range); if (!kept(a, h, p) && cast(a, h, 0, p)) h.brain.castAt = now + 0.35;
}
/** 이르마가 먼저 칠 적인가: 피뢰침 곁의 적을 치면 번개가 모인다 (ai.ts 가 과녁을 고를 때 본다) */
export const rodside = (a: ArenaState, h: HeroSt, p: Vec2): boolean => h.def.key === 'irma' && nearRods(a, h, p).some((q) => q.n < ROD.full);
/** 적 이르마의 것을 피할 쪽(라디안). 피할 것이 없으면 null */
export function dodgeBolt(a: ArenaState, h: HeroSt, u: UnitState, p: Bolt): number | null {
  const r = p.kind === 'surge' ? SURGE.r : p.r, s = spotsOf(a, p).map((c) => ({ c, l: dist(c, u.pos) })).filter((x) => x.l <= r + u.radius + 8).sort((x, y) => x.l - y.l)[0]; if (!s) return null;
  return s.l < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(u.pos.y - s.c.y, u.pos.x - s.c.x);
}
