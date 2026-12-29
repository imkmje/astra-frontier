/** 컴퓨터가 칼릭스를 다루는 법과 피하는 법. ai.ts 가 부른다 */
import type { UnitState, Vec2 } from '../engine/types';
import { LEARN, MEMO, SLAB, bandOn, kept, learned, type Annal } from './annal';
import type { Sight } from './duskai';
import type { ArenaSkill } from './heroes';
import { bodyOf, dist, type ArenaState, type HeroSt } from './rules';

/** 지금 이 스킬을 쓸 만하면 겨눌 자리를, 아니면 null 을 돌려준다 */
export function annalAim(a: ArenaState, h: HeroSt, u: UnitState, s: ArenaSkill, v: Sight): Vec2 | null {
  const now = a.b.time, hp = u.hp / u.stats.maxHp, pals = (r: number) => a.heroes.map((o) => (o.side === h.side ? bodyOf(a, o) : null)).filter((x): x is UnitState => !!x && dist(x.pos, u.pos) < r), { t, near, fleeing, thin } = v;
  switch (s.id) {
    // 탁본: 익힌 적이 닿으면 먼저 묶는다. 여럿이 한 자리에 있으면 그쪽
    case 'rubbing': {
      const l = near.filter((f) => f.d < s.range + s.size * 0.5); if (!l.length) return null;
      const w = (f: (typeof l)[number]) => (learned(h, f.h) ? 1.6 : 0) + l.filter((q) => dist(q.u.pos, f.u.pos) < s.size).length + (f === t ? 0.6 : 0) - f.d / 900; return v.lead(l.sort((p, q) => w(q) - w(p))[0].u, SLAB.late);
    }
    // 주석: 익힌 적이나 가장 아프게 때리는 적에게. 이미 감긴 적은 거른다
    case 'annotate': {
      const l = near.filter((f) => f.d < s.range * 0.92 && !bandOn(a, f.u.uid)); if (!l.length) return null; const w = (f: (typeof l)[number]) => (learned(h, f.h) ? 2 : 0) + f.u.stats.attackDamage / 90 + (f === t ? 0.8 : 0) - f.d / 420; const f = l.sort((p, q) => w(q) - w(p))[0]; return v.lead(f.u, 0.12 + f.d / MEMO.fly);
    }
    // 옛 기록: 곁의 누군가 맞고 있을 때. 여럿이면 일찍
    case 'oldslabs': {
      const l = pals(s.size).filter((m) => now - (m.hurtAt ?? -99) < 1), low = Math.min(1, ...l.map((m) => m.hp / m.stats.maxHp)); if (!l.length || t.d > 420) return null; return low < 0.85 || near.length > 1 || l.length > 1 || fleeing ? { ...u.pos } : null;
    }
    // 천 년의 기록: 곧 익힐 적까지 셈해서 둘은 될 때, 또는 끝낼 만한 싸움에
    case 'thousandyears': {
      const n = near.filter((f) => f.d < 560 && h.annal.lines[f.h.id] + 3 >= LEARN.full).length, m = pals(560).length; if (fleeing && hp < 0.25 || t.d > 460) return null; return n > 1 || n > 0 && (m > 1 || thin < 0.6 || hp < 0.6) ? { ...u.pos } : null;
    }
  }
  return null;
}
/** 적 칼릭스의 것을 피할 쪽(라디안). 피할 것이 없으면 null */
export function dodgeAnnal(a: ArenaState, h: HeroSt, u: UnitState, p: Annal): number | null {
  if (!kept(a, p)) return null; const l = dist(p.pos, u.pos);
  if (p.kind === 'slab' || p.kind === 'ray') return l > p.r + u.radius + 8 ? null : l < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x);
  if (p.kind !== 'memo') return null; const x = u.pos.x - p.to.x, y = u.pos.y - p.to.y, al = x * Math.cos(p.dir) + y * Math.sin(p.dir), off = y * Math.cos(p.dir) - x * Math.sin(p.dir);
  return al < 60 || al > p.r || Math.abs(off) > MEMO.wide + u.radius + 10 ? null : p.dir + (off >= 0 ? 1 : -1) * Math.PI / 2;
}
