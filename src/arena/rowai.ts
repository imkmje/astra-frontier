/** 컴퓨터가 도르를 다루는 법과 피하는 법. ai.ts 가 부른다 */
import { clearLine, findPath, navOf } from '../engine/nav';
import type { UnitState, Vec2 } from '../engine/types';
import type { Sight } from './duskai';
import type { ArenaSkill } from './heroes';
import { ARENA_MISSION } from './map';
import { FURROW, STOMP, WALKGATE, SHOULDER, beside, going, haltRow, marchOf, type Row } from './row';
import { bodyOf, canCast, cast, dist, isTroop, kindOf, living, seen, type ArenaState, type HeroSt } from './rules';

/** 혼자일 때 우리 편 곁으로 돌아가기: 적이 이만큼 가까우면 · 이 거리 안의 우리 편에게 · 이만큼 붙을 때까지 · 끝낼 만한 적이면 혼자라도 쫓는 체력의 몫 */
export const BACK = { foe: 560, mate: 1000, near: 110, finish: 0.25 };
const ang = (p: Vec2, q: Vec2): number => Math.atan2(q.y - p.y, q.x - p.x);
/** 고른 쪽으로 뻗은 띠 안의 적 수 */
const along = (u: UnitState, near: Sight['near'], dir: number, l: number, half: number): number => near.filter((f) => { const x = f.u.pos.x - u.pos.x, y = f.u.pos.y - u.pos.y, al = x * Math.cos(dir) + y * Math.sin(dir); return al > -10 && al < l && Math.abs(y * Math.cos(dir) - x * Math.sin(dir)) < half + f.u.radius; }).length;

/** 지금 이 스킬을 쓸 만하면 겨눌 자리를, 아니면 null 을 돌려준다 */
export function rowAim(a: ArenaState, h: HeroSt, u: UnitState, s: ArenaSkill, v: Sight): Vec2 | null {
  const { t, near, fleeing, thin } = v, hp = u.hp / u.stats.maxHp, n = h.row.n, pals = a.heroes.filter((o) => { const m = o !== h && o.side === h.side ? bodyOf(a, o) : null; return !!m && dist(m.pos, u.pos) < 520; }).length;
  switch (s.id) {
    // 발 구르기: 닿는 적이 있을 때. 곁이 비었으면 조금 더 확실할 때만
    case 'rowstomp': return near.some((f) => f.d < s.size * (n ? 0.9 : 0.75)) ? { ...u.pos } : null;
    // 어깨 맞대기: 병사 둘은 줄에 서야 한다. 적 포탑 아래로는 밀고 들어가지 않는다. 쫓길 때는 바싹 붙은 적을 밀어 떼어 놓는다
    case 'shoulderline': {
      if (marchOf(a, h) || t.d > 210) return null; const men = beside(a, h, u).filter((m) => isTroop(kindOf(a, m))).length;
      if (fleeing) return t.d < 110 && men > 1 ? { ...t.u.pos } : null; const foes = near.filter((f) => f.d < 420).length; if (men < 2 || hp < 0.5 || v.tower && thin > 0.25 || foes > pals + 1 && thin > 0.3) return null;
      // 곁의 우리 영웅이 치는 적을 밀어내면 도리어 살려 보낸다: 우리 편이 쫓길 때 떼어 놓거나, 곁에 우리 영웅이 없을 때만 민다
      const saved = a.heroes.some((o) => { const m = o !== h && o.side === h.side ? bodyOf(a, o) : null; return !!m && m.hp < m.stats.maxHp * 0.5 && a.b.time - o.lastHurt < 1.2 && dist(m.pos, t.u.pos) < 190; }); if (pals && !saved) return null; return { ...t.u.pos }; // 나아가는 동안에는 물러날 수 없으니, 적이 더 많으면 밀고 들어가지 않는다
    }
    // 이랑 갈기: 한 줄로 가장 많이 꿰는 쪽
    case 'plowground': {
      const l = near.filter((f) => f.d < s.range * 0.9); if (!l.length) return null; const w = (f: (typeof l)[number]) => along(u, near, ang(u.pos, f.u.pos), s.range, FURROW.half) + (f === t ? 0.6 : 0) - f.d / 800, f = [...l].sort((p, q) => w(q) - w(p))[0]; return v.lead(f.u, FURROW.late + f.d / FURROW.fly);
    }
    // 성문: 둘을 밀 수 있거나, 우리 편이 함께 있어 끝낼 만하거나, 쫓기는 나와 우리 편에게서 적을 떼어 놓을 때
    case 'gatewalk': {
      const l = near.filter((f) => f.d < 400); if (!l.length) return null; const w = (f: (typeof l)[number]) => along(u, near, ang(u.pos, f.u.pos), 480, WALKGATE.half), f = [...l].sort((p, q) => w(q) - w(p) || p.d - q.d)[0], k = w(f);
      if (fleeing || hp < 0.35) return t.d < 300 ? { ...t.u.pos } : null; return k > 1 || k > 0 && pals + n > 1 && thin < 0.5 ? v.lead(f.u, WALKGATE.late * 0.6) : null;
    }
  }
  return null;
}
/** 도르가 제 힘을 얼마로 치나: 혼자면 약하므로 체력만 믿고 덤비지 않는다 */
export const timid = (h: HeroSt, pals: number): number => (h.def.key !== 'dor' || pals ? 1 : h.row.n > 1 ? 0.9 : 0.7);
/** 걸음이 가장 느리므로 물러날 마음도 그만큼 일찍 먹는다 (체력의 몫) */
export const early = (h: HeroSt): number => (h.def.key === 'dor' ? 0.06 : 0);
/** 줄을 이끄는 동안: 두뇌는 쉬므로 여기서 스킬을 쓰고, 버티기 어려우면 줄을 푼다 */
export const HALT = { hp: 0.42, more: 2 };
function onMarch(a: ArenaState, h: HeroSt, u: UnitState): void {
  const near = a.heroes.flatMap((o) => { const v = o.side !== h.side ? bodyOf(a, o) : null; return v && seen(a, h.side, v) && dist(v.pos, u.pos) < 420 ? [v] : []; }), pals = a.heroes.filter((o) => { const m = o !== h && o.side === h.side ? bodyOf(a, o) : null; return !!m && dist(m.pos, u.pos) < 480; }).length, hp = u.hp / u.stats.maxHp;
  if (hp < HALT.hp && near.length || near.length >= pals + HALT.more && hp < 0.7) { haltRow(a, h); return; } if (a.b.time < h.brain.castAt) return;
  const ids = h.def.skills.map((s) => s.id), st = ids.indexOf('rowstomp'), fu = ids.indexOf('plowground'), t = near.sort((p, q) => dist(p.pos, u.pos) - dist(q.pos, u.pos))[0]; if (!t) return; const d = dist(t.pos, u.pos);
  if (d < h.def.skills[st].size * 0.85 && canCast(a, h, st) && cast(a, h, st, u.pos)) h.brain.castAt = a.b.time + STOMP.late; else if (d < h.def.skills[fu].range * 0.8 && canCast(a, h, fu) && cast(a, h, fu, t.pos)) h.brain.castAt = a.b.time + FURROW.late;
}
/** 걸음의 마지막 손질: 적이 가까운데 곁에 아무도 없으면 가장 가까운 우리 병사나 영웅 곁으로 간다. think 가 걸음마다 부른다 */
export function steerRow(a: ArenaState, h: HeroSt): void {
  const u = bodyOf(a, h); if (u && marchOf(a, h)) { onMarch(a, h, u); return; } if (!u || h.brain.mode !== 'lane' || h.recallAt || h.row.n || marchOf(a, h) || a.b.time - (h.brain.duck?.at ?? -9) < 0.3) return;
  const foe = a.heroes.flatMap((o) => { const v = o.side !== h.side ? bodyOf(a, o) : null; return v && seen(a, h.side, v) ? [v] : []; }).sort((p, q) => dist(p.pos, u.pos) - dist(q.pos, u.pos))[0]; if (!foe) return; const d = dist(foe.pos, u.pos);
  if (d > BACK.foe || d < 200 && foe.hp < foe.stats.maxHp * BACK.finish) return;
  let to: Vec2 | null = null, best = BACK.mate; for (const m of living(a, h.side)) { const k = kindOf(a, m); if (m.uid === u.uid || k !== 'hero' && !isTroop(k)) continue; const l = dist(m.pos, u.pos); if (dist(m.pos, foe.pos) < d + 20 || (m.pos.x - u.pos.x) * (foe.pos.x - u.pos.x) + (m.pos.y - u.pos.y) * (foe.pos.y - u.pos.y) > 0) continue; /* 적 쪽에 있는 우리 편에게는 가지 않는다 */ if (l < best) { best = l; to = m.pos; } } if (!to || best < BACK.near) return;
  const nav = navOf(ARENA_MISSION), goal = to, p = nav && !clearLine(nav, u.pos, goal) ? findPath(nav, u.pos, goal)?.find((q) => dist(q, u.pos) > 24) ?? goal : goal, l = dist(u.pos, p); if (l > 1) h.move = { x: (p.x - u.pos.x) / l, y: (p.y - u.pos.y) / l };
}
/** 적 도르의 것을 피할 쪽(라디안). 피할 것이 없으면 null */
export function dodgeRow(a: ArenaState, h: HeroSt, u: UnitState, p: Row): number | null {
  if (!going(a, p)) return null; const now = a.b.time, x = u.pos.x - p.pos.x, y = u.pos.y - p.pos.y, C = Math.cos(p.dir), S = Math.sin(p.dir), al = x * C + y * S, off = y * C - x * S, aside = p.dir + (Math.abs(off) < 2 ? h.brain.strafe : off >= 0 ? 1 : -1) * Math.PI / 2;
  if (p.kind === 'stomp') return dist(p.pos, u.pos) > p.r + u.radius + 6 ? null : Math.atan2(y, x);
  if (p.kind === 'furrow') return now > p.at + 0.3 || al < -20 || al > p.r + 20 || Math.abs(off) > p.half + u.radius + 8 ? null : aside;
  if (p.kind === 'march') return now < p.at || al < 0 || al > SHOULDER.front + u.radius + 50 || Math.abs(off) > p.half + u.radius ? null : aside;
  // 성문: 앞길에서 옆으로 비킨다. 다 걸을 자리 곁이면 문이 닫히기 전에 벗어난다
  const left = p.far - p.run; if (al > -10 && al < left + 60 && al < 420 && Math.abs(off) < p.half + u.radius + 14) return aside;
  return p.until - now < 1.1 && Math.hypot(al - left - WALKGATE.front, off) < p.r + u.radius + 8 ? Math.atan2(off * C + (al - left - WALKGATE.front) * S, (al - left - WALKGATE.front) * C - off * S) : null;
}
