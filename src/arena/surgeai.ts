/** 컴퓨터가 라훈을 다루는 법과 피하는 법. ai.ts 가 부른다 */
import type { UnitState, Vec2 } from '../engine/types';
import type { Sight } from './duskai';
import { segD2 } from './ground';
import type { ArenaSkill } from './heroes';
import { clearPath } from './links';
import { DASH, JAVELIN, PACE, THUNDER, clapOf, runOf, type Surge } from './surge';
import { bodyOf, canCast, cast, dist, guarded, inSky, seen, type ArenaState, type HeroSt } from './rules';

const ang = (p: Vec2, q: Vec2): number => Math.atan2(q.y - p.y, q.x - p.x);
const pals = (a: ArenaState, h: HeroSt, p: Vec2, r: number): number => a.heroes.filter((o) => { const m = o !== h && o.side === h.side ? bodyOf(a, o) : null; return !!m && dist(m.pos, p) < r; }).length;

/** 지금 이 스킬을 쓸 만하면 겨눌 자리를, 아니면 null 을 돌려준다 */
export function surgeAim(a: ArenaState, h: HeroSt, u: UnitState, s: ArenaSkill, v: Sight): Vec2 | null {
  const { t, near, fleeing, thin } = v, hp = u.hp / u.stats.maxHp, odds = near.filter((f) => dist(f.u.pos, t.u.pos) < 300).length - pals(a, h, u.pos, 480) - 1;
  switch (s.id) {
    // 투창: 닿기만 하면. 맞히면 기세가 가득 차니 싸움을 여는 데도 쓴다
    case 'javelin': return t.d > s.range * 0.92 ? null : v.lead(t.u, JAVELIN.late + t.d / JAVELIN.fly);
    // 번개 걸음: 이길 만할 때 적을 꿰뚫고 옆 뒤로 빠진다. 포탑 아래로는 끝낼 적이 있을 때만. 달아날 때는 물러남 판단이 쓴다
    case 'boltstep': {
      if (fleeing || t.d < 110 || t.d > s.range || hp < 0.45 || v.tower && thin > 0.2 || odds > 0 && thin > 0.35 || thin > (h.surge.n > 4 || odds < 0 ? 0.9 : 0.6)) return null;
      const w = ang(u.pos, t.u.pos) + h.brain.strafe * 0.14, l = Math.min(s.range, t.d + 70), at = { x: u.pos.x + Math.cos(w) * l, y: u.pos.y + Math.sin(w) * l }; return clearPath(at) ? at : null;
    }
    // 질주: 둘 넘게 스칠 수 있거나, 우세한 하나를 몰아칠 때. 쫓기면 달아나는 데 쓴다 (모는 것은 steerSurge)
    case 'galedash': {
      if (runOf(a, h)) return null; if (fleeing || hp < 0.32) return near[0].d < 320 ? { ...u.pos } : null; if (v.tower && thin > 0.25) return null;
      const n = near.filter((f) => f.d < 340).length; return n > 1 && odds < 1 || n > 0 && t.d < 260 && odds < 1 && (thin < 0.9 || hp > 0.7) ? { ...u.pos } : null;
    }
    // 궁극기: 둘이 모였거나, 체력이 적은 적을 끝낼 때. 적 포탑 아래에는 함부로 내려앉지 않는다
    case 'thunderbody': {
      const l = near.filter((f) => f.d < s.range + 120 && !guarded(a, f.u)); if (!l.length) return null;
      const c = l.map((f) => ({ f, g: l.filter((q) => dist(q.u.pos, f.u.pos) < s.size * 0.8) })).sort((p, q) => q.g.length - p.g.length || p.f.u.hp - q.f.u.hp)[0], low = Math.min(...c.g.map((f) => f.u.hp / f.u.stats.maxHp));
      if (!(c.g.length > 1 && (low < 0.75 || pals(a, h, u.pos, 520) > 0 || hp < 0.45) || low < 0.4) || v.tower && low > 0.22 || odds > 1) return null;
      return { x: c.g.reduce((n, f) => n + f.u.pos.x, 0) / c.g.length, y: c.g.reduce((n, f) => n + f.u.pos.y, 0) / c.g.length };
    }
  }
  return null;
}

/** 질주를 몰 때: 이만큼 모으면 터뜨린다 · 남은 시간이 이보다 적으면 터뜨린다 · 벼락이 닿는다고 보는 몫. 기세를 쌓으려고 비껴 다가가는 거리와 각 · 맞붙어 도는 빠르기 */
export const RIDE = { ripe: 5, last: 0.45, in: 0.86, from: 190, to: 560, lean: 0.55, orbit: 0.62 };
/** 걸음마다: 질주하는 동안에는 직접 몰고, 평소에는 멈춰 서지 않는다. think 가 부른다 */
export function steerSurge(a: ArenaState, h: HeroSt): void {
  const u = bodyOf(a, h); if (!u || inSky(a, u) || a.winner) return; const now = a.b.time, R = runOf(a, h), home = h.brain.mode === 'retreat', hp = u.hp / u.stats.maxHp;
  const near = a.heroes.flatMap((o) => { const v = o.side !== h.side ? bodyOf(a, o) : null; return v && !guarded(a, v) && seen(a, h.side, v) && dist(v.pos, u.pos) < 560 ? [{ v, d: dist(v.pos, u.pos) }] : []; }).sort((p, q) => p.d - q.d), f = near[0];
  if (R) {
    if (!f) return; const inside = near.filter((x) => x.d < R.r * RIDE.in + x.v.radius), left = R.until - now, set = (w: number) => { h.move = { x: Math.cos(w), y: Math.sin(w) }; };
    const kill = inside.some((x) => x.v.hp < R.dmg * clapOf(R.n) * 0.6), press = () => { if (canCast(a, h, 2) && cast(a, h, 2, u.pos)) h.brain.castAt = Math.max(h.brain.castAt, now + 0.15); };
    if (home || hp < 0.3) { if (f.d < 105 && R.n > 0) press(); return; } // 달아나는 중: 바짝 붙은 적만 묶고 그대로 달린다
    if (inside.length && (kill || R.n >= (inside.length > 1 ? RIDE.ripe - 1 : RIDE.ripe) || left < RIDE.last)) { press(); return; }
    // 아직 스치지 않은 적을 꿰뚫고 지나가고, 다 스쳤으면 곁을 맴돈다
    const due = near.filter((x) => x.d < 420 && now >= (R.hits.find((q) => q[0] === x.v.uid)?.[1] ?? -9) + DASH.again - 0.25), x = due[0] ?? f, w = ang(u.pos, x.v.pos);
    if (left < RIDE.last + 0.35) set(ang(u.pos, f.v.pos)); else if (due.length && x.d > 26) set(w + h.brain.strafe * Math.min(0.3, 14 / x.d)); else if (!due.length) set(x.d < 90 ? w + Math.PI + h.brain.strafe * 0.7 : w + h.brain.strafe * 1.1);
    h.attack = true; h.focus = f.v.uid; return;
  }
  // 평소: 적에게 곧장 가지 않고 비껴 다가가며 기세를 모으고, 맞붙으면 둘레를 돌며 친다
  if (home || !f || now < h.holdUntil || h.surge.n >= PACE.most && f.d > RIDE.from) return; const w = ang(u.pos, f.v.pos), m = Math.hypot(h.move.x, h.move.y);
  if (f.d > RIDE.from && f.d < RIDE.to && m > 0.5 && (h.move.x * Math.cos(w) + h.move.y * Math.sin(w)) / m > 0.75) { const q = w + h.brain.strafe * RIDE.lean; if (clearPath({ x: u.pos.x + Math.cos(q) * 70, y: u.pos.y + Math.sin(q) * 70 })) h.move = { x: Math.cos(q) * m, y: Math.sin(q) * m }; }
  else if (h.attack && h.focus === f.v.uid && m < 0.1 && f.d < u.stats.attackRange + f.v.radius + 20) {
    const q = w + h.brain.strafe * (Math.PI / 2 + (f.d < u.stats.attackRange * 0.7 ? 0.35 : f.d > u.stats.attackRange * 0.92 ? -0.35 : 0)); if (clearPath({ x: u.pos.x + Math.cos(q) * 40, y: u.pos.y + Math.sin(q) * 40 })) h.move = { x: Math.cos(q) * RIDE.orbit, y: Math.sin(q) * RIDE.orbit };
  }
}

/** 적 라훈의 것을 피할 쪽(라디안). 피할 것이 없으면 null */
export function dodgeSurge(a: ArenaState, h: HeroSt, u: UnitState, p: Surge): number | null {
  if (p.gone) return null; const now = a.b.time, l = dist(p.pos, u.pos), out = l < 6 ? h.brain.strafe * Math.PI / 2 : ang(p.pos, u.pos);
  const aside = (): number => { const off = (u.pos.y - p.pos.y) * Math.cos(p.dir) - (u.pos.x - p.pos.x) * Math.sin(p.dir); return p.dir + (Math.abs(off) < 2 ? h.brain.strafe : off >= 0 ? 1 : -1) * Math.PI / 2; };
  if (p.kind === 'spear') return segD2(u.pos, p.pos, p.to) > (p.r + u.radius + 8) ** 2 ? null : aside();
  if (p.kind === 'trail') return segD2(u.pos, p.pos, p.to) > (p.r + u.radius + 4) ** 2 || h.def.melee && p.until - now < 1 ? null : aside();
  if (p.kind === 'run') return p.n < 3 || l > p.r + u.radius + 30 || h.def.melee && u.hp > u.stats.maxHp * 0.7 && p.n < 6 ? null : out;
  return p.kind === 'bolts' && l < THUNDER.r + u.radius + 20 ? out : null;
}
