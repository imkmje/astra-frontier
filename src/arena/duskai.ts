/** 컴퓨터가 베스페르를 다루는 법과 피하는 법. ai.ts 가 부른다 */
import type { UnitState, Vec2 } from '../engine/types';
import { CHARGE, SUNSET, SWEEP, lasting, ripe, type Dusk } from './dusk';
import type { ArenaSkill } from './heroes';
import { cocoonOf } from './links';
import { bodyOf, dist, type ArenaState, type HeroSt } from './rules';

interface Foe { h: HeroSt; u: UnitState; d: number }
/** 지금 싸움의 모습: 노린 적 · 곁의 적 · 닿는 적 · 달아나는 중인가 · 노린 적의 남은 체력 몫 · 노린 적이 포탑 곁인가 · 앞을 내다본 자리 */
export interface Sight { t: Foe; near: Foe[]; hit: Foe[]; fleeing: boolean; thin: number; tower: boolean; lead: (u: UnitState, late: number) => Vec2 }

/** 지금 이 스킬을 쓸 만하면 겨눌 자리를, 아니면 null 을 돌려준다 */
export function duskAim(a: ArenaState, h: HeroSt, u: UnitState, s: ArenaSkill, v: Sight): Vec2 | null {
  const now = a.b.time, hp = u.hp / u.stats.maxHp, mates = a.heroes.map((o) => (o.side === h.side ? bodyOf(a, o) : null)).filter((x): x is UnitState => !!x), pals = (r: number) => mates.filter((m) => dist(m.pos, u.pos) < r), { t, near, hit, fleeing, thin } = v;
  switch (s.id) {
    // 돌진: 이길 만한 싸움에 끼어들 때. 노을이 차 있으면 붙은 적도 번쩍임으로 묶는다
    case 'mirrorcharge': {
      if (fleeing || t.d > s.range * 0.95 || t.d < (ripe(h) ? 0 : 95) || hp < 0.4 || v.tower && thin > 0.3) return null;
      if (near.filter((f) => dist(f.u.pos, t.u.pos) < 280).length > pals(480).length + (thin < 0.5 ? 1 : 0)) return null;
      return v.lead(t.u, t.d / CHARGE.fly);
    }
    // 훑기: 여럿이 드는 쪽. 노을이면 둘레를 본다
    case 'dusksweep': {
      if (ripe(h)) return near[0].d < SWEEP.wave * 0.85 ? { ...near[0].u.pos } : null; const f = hit.filter((x) => x.d < s.range * 0.98).sort((p, q) => p.d - q.d)[0]; return f ? v.lead(f.u, SWEEP.late) : null;
    }
    // 마지막 빛: 곁의 누군가 맞고 있을 때. 여럿이면 일찍, 혼자면 맞붙은 뒤에
    case 'lastlight': {
      const l = pals(s.size).filter((m) => now - (m.hurtAt ?? -99) < 1 && !cocoonOf(a, m)?.dusk), low = Math.min(1, ...l.map((m) => m.hp / m.stats.maxHp)); if (!l.length || t.d > 380) return null; return low < (l.length > 1 ? 0.88 : 0.76) || l.length > 1 && t.d < 170 || fleeing ? { ...u.pos } : null;
    }
    // 일몰: 뭉친 적에게, 또는 끝낼 만한 적에게
    case 'sunset': {
      const c = hit.map((f) => ({ f, n: near.filter((q) => dist(q.u.pos, f.u.pos) < s.size * 0.85).length })).sort((p, q) => q.n - p.n)[0]; if (!c || c.f.d > s.range + s.size * 0.35) return null;
      if (c.n < (thin < 0.6 || fleeing || hp < 0.5 || pals(420).length > 1 ? 1 : 2)) return null; if (c.n < 2 && thin < 0.6) return v.lead(t.u, SUNSET.late); const g = near.filter((q) => dist(q.u.pos, c.f.u.pos) < s.size * 0.85), x = g.reduce((n, q) => n + q.u.pos.x, 0) / g.length, y = g.reduce((n, q) => n + q.u.pos.y, 0) / g.length; return { x, y };
    }
  }
  return null;
}
/** 적 베스페르의 것을 피할 쪽(라디안). 피할 것이 없으면 null */
export function dodgeDusk(a: ArenaState, h: HeroSt, u: UnitState, p: Dusk, hp: number): number | null {
  if (!lasting(a, p)) return null; const l = dist(p.pos, u.pos), out = l < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x);
  if (p.kind === 'sunset') { const left = p.until - a.b.time; return l > p.r + u.radius + 14 || h.def.melee && hp > 0.75 && left > 1.6 && l > 130 ? null : out; }
  if (p.kind === 'wrap') return p.until - a.b.time < 0.7 && l < p.r + u.radius + 10 && (!h.def.melee || hp < 0.5) ? out : null;
  if (p.kind === 'sweep') return a.b.time > p.at && p.up && !p.met.includes(u.uid) && l > SWEEP.wave * 0.6 && l < SWEEP.wave + 20 ? out : null;
  if (p.kind !== 'charge') return null;
  const rx = u.pos.x - p.to.x, ry = u.pos.y - p.to.y, al = rx * Math.cos(p.dir) + ry * Math.sin(p.dir), off = ry * Math.cos(p.dir) - rx * Math.sin(p.dir);
  return al < 0 || al > p.r || Math.abs(off) > CHARGE.wide + u.radius + 12 ? null : p.dir + (off >= 0 ? 1 : -1) * Math.PI / 2;
}
