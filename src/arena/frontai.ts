/** 컴퓨터가 모스를 다루는 법과 피하는 법. ai.ts 가 부른다 */
import type { UnitState, Vec2 } from '../engine/types';
import type { Sight } from './duskai';
import { AHEAD, ROCK, aheadOf, live, mates, type Front } from './front';
import { WARN } from './frontzone';
import type { ArenaSkill } from './heroes';
import { bodyOf, canCast, cast, dist, seen, towersOf, type ArenaState, type HeroSt } from './rules';

/** 우리 영웅을 구하는 때: 컴퓨터 동료의 남은 체력 · 막 맞은 뒤의 시간 · 모스에게 남아 있어야 할 체력 · 적이 이 안에 있어야 한다 · 바꾼 뒤 적에게서 이만큼은 더 멀어져야 한다 */
export const SAVE = { hp: 0.4, hurt: 1, mine: 0.35, near: 320, gain: 60 };
const foesOf = (a: ArenaState, h: HeroSt): UnitState[] => a.heroes.flatMap((o) => { const v = o.side !== h.side ? bodyOf(a, o) : null; return v && seen(a, h.side, v) ? [v] : []; });
/** 적 포탑이나 본진이 닿는 자리인가 */
const shelled = (a: ArenaState, h: HeroSt, p: Vec2): boolean => { const s = h.side === 'player' ? 'enemy' : 'player'; return [...towersOf(a, s), a.cores[s]].some((t) => t.hp > 0 && dist(t.pos, p) <= t.stats.attackRange + t.radius + 50); };
/** 그 자리에 몰린 위험: 가까운 적일수록 크게 친다 */
const heat = (foes: UnitState[], p: Vec2): number => foes.reduce((n, f) => n + Math.max(0, 1 - Math.max(0, dist(f.pos, p) - f.stats.attackRange) / 320), 0);

/** 자리를 바꿔 구할 우리 영웅. 모스의 자리가 더 위험하면 바꾸지 않는다 */
export function rescue(a: ArenaState, h: HeroSt, u: UnitState): UnitState | null {
  if (u.hp < u.stats.maxHp * SAVE.mine || shelled(a, h, u.pos)) return null; const foes = foesOf(a, h); if (!foes.length) return null; const gap = (p: Vec2) => Math.min(...foes.map((f) => dist(f.pos, p)));
  return mates(a, h).filter(({ o, v }) => v.hp < v.stats.maxHp * (o.ai ? SAVE.hp : 1) && a.b.time - o.lastHurt < SAVE.hurt && gap(v.pos) < SAVE.near && gap(u.pos) > gap(v.pos) + SAVE.gain && heat(foes, u.pos) < heat(foes, v.pos) - 0.15)
    .sort((p, q) => p.v.hp / p.v.stats.maxHp - q.v.hp / q.v.stats.maxHp)[0]?.v ?? null; // 사람의 영웅은 mates 가 wants 로 이미 걸렀다
}
/** 지금 이 스킬을 쓸 만하면 겨눌 자리를, 아니면 null 을 돌려준다. 자리 바꾸기는 steerFront 가 따로 본다 */
export function frontAim(a: ArenaState, h: HeroSt, u: UnitState, s: ArenaSkill, v: Sight): Vec2 | null {
  const now = a.b.time, hp = u.hp / u.stats.maxHp, { t, near, fleeing } = v, pals = (r: number) => a.heroes.flatMap((o) => { const m = o !== h && o.side === h.side ? bodyOf(a, o) : null; return m && dist(m.pos, u.pos) < r ? [{ o, m }] : []; });
  switch (s.id) {
    // 바위: 여럿이 모인 자리, 우리 편에게 붙은 적부터
    case 'rockthrow': {
      const l = near.filter((f) => f.d < s.range + s.size * 0.5); if (!l.length) return null; const ours = pals(520);
      const w = (f: (typeof l)[number]) => l.filter((q) => dist(q.u.pos, f.u.pos) < s.size).length + (ours.some((m) => dist(m.m.pos, f.u.pos) < ROCK.r + 40) ? 0.7 : 0) + (f === t ? 0.6 : 0) - f.d / 900; return v.lead(l.sort((p, q) => w(q) - w(p))[0].u, ROCK.late);
    }
    // 이리 와: 둘이 들거나, 우리 편이 맞고 있거나, 물러나는 우리 편을 쫓는 적이 있을 때. 모스가 혼자이고 다쳤으면 아낀다
    case 'comeon': {
      const n = near.filter((f) => f.d < s.size * 0.9).length, ours = pals(480), hurt = ours.some((m) => now - m.o.lastHurt < 1.2 && m.m.hp < m.m.stats.maxHp * 0.75); if (!n || fleeing && hp < 0.3 || !ours.length && hp < 0.5) return null;
      return n > 1 || hurt || ours.length > 0 && hp > 0.5 ? { ...u.pos } : null;
    }
    // 모두의 앞에: 가까운 우리 편이 크게 맞고 있거나, 모스가 쓰러질 것 같을 때
    case 'infront': {
      const ours = pals(AHEAD.r * 0.9).filter((m) => now - m.o.lastHurt < 1.2), low = ours.filter((m) => m.m.hp < m.m.stats.maxHp * 0.6).length; if (t.d > 480) return null;
      return low > 0 && near.length > 0 || ours.length > 1 && near.length > 1 || hp < 0.32 && now - h.lastHurt < 1 && near.some((f) => f.d < AHEAD.blast) ? { ...u.pos } : null;
    }
  }
  return null;
}
/** 걸음의 마지막 손질: 위험한 우리 편이 있으면 곧바로 자리를 바꾼다. think 가 걸음마다 부른다. team: 손발이 맞는 정도 */
export function steerFront(a: ArenaState, h: HeroSt, team: number): void {
  const now = a.b.time; if (now < h.brain.castAt || !canCast(a, h, 1)) return; const u = bodyOf(a, h), v = u && rescue(a, h, u); if (!u || !v) return;
  if ((h.id * 7 + Math.floor(now)) % 10 < 3 + team * 7 && cast(a, h, 1, v.pos)) h.brain.castAt = now + 0.5;
}
/** 칠 까닭이 없는 모스인가: 쓰러지지 않는 동안에는 다른 이를 친다 (ai.ts 가 과녁을 고를 때 본다) */
export const unfallen = (a: ArenaState, o: HeroSt): boolean => o.def.key === 'mos' && !!aheadOf(a, o);
/** 적 모스의 것을 피할 쪽(라디안). 피할 것이 없으면 null */
export function dodgeFront(a: ArenaState, h: HeroSt, u: UnitState, p: Front): number | null {
  if (p.n || !live(a, p) || p.kind === 'trade' || p.kind === 'ahead' && p.until - a.b.time > WARN) return null; const r = p.kind === 'ahead' ? AHEAD.blast : p.r, l = dist(p.pos, u.pos);
  return l > r + u.radius + 8 ? null : l < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x);
}
