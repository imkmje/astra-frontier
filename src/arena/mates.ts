/**
 * 컴퓨터 영웅이 함께 움직이는 마음 (ai.ts 가 물어본다). 상태는 읽기만 하고 적지 않는다.
 *  - 돕기: 곁의 우리 영웅이 맞붙었는데 갈 만하면 함께 싸우러 간다
 *  - 몸 사리기: 우리 수가 모자란데 홀로면 우리 포탑 앞에서 기다린다. 하나씩 들어가 쓰러지지 않는다
 *  - 몰아치기: 적이 둘 넘게 비었으면 물건을 사러 가거나 흩어지지 않고 포탑을 친다
 * 정도는 솜씨의 손발(team)을 따른다: 쉬움과 보통의 적은 하지 않고, 조금 어려움은 조금, 우리 편 동료와 어려움은 제대로 한다.
 * 관문은 할 일이 따로 있고(gate.ts), 처치 수로 겨루는 규칙에서는 포탑이 뜻이 없으므로 몰아치지 않는다.
 */
import type { UnitState, Vec2 } from '../engine/types';
import { enemyTowerAt, might } from './ai';
import { CORE_POS, MAP, dirOf } from './map';
import { RULES } from './modes';
import { atFountain, bodyOf, dist, guarded, inSky, kindOf, other, seen, towersOf, type ArenaState, type HeroSt } from './rules';

export const MATES = {
  /** 손발이 이만큼은 맞아야 한다: 돕기와 몸 사리기 · 몰아치기 · 병사 없이 포탑을 치기 */ team: 0.3, dive: 0.5,
  /** 도우러 가는 거리: from + 손발 × more, 아무리 멀어도 most */ from: 300, more: 900, most: 850,
  /** 맞선 적의 힘에 견주어 우리 힘이 이만큼은 되어야 간다 */ worth: 0.85,
  /** 이 거리 안에 우리 편이 없으면 홀로다 · 이 안에 보이는 적은 모두 몰려오는 적으로 친다 */ lone: 520, gang: 750,
  /** 첫 적이 되살아나기까지 이만큼(초)은 남아야 몰아친다 · 병사 없이 포탑을 친다 */ left: 4, long: 6,
  /** 병사 없이 포탑을 칠 때 나와 짝의 체력 몫 */ fit: 0.55,
  /** 도우러 가기로, 또는 몸을 사리기로 한 마음을 이만큼(초)은 지킨다 */ keep: 1.2,
  /** 골드가 이만큼 쌓였으면 싸움이나 포탑보다 물건을 사러 가는 것이 먼저다 */ rich: 2200,
};
const up = (a: ArenaState, side: HeroSt['side']): HeroSt[] => a.heroes.filter((h) => h.side === side && h.uid !== null);

/** 도우러 갈 자리: 맞붙은 우리 영웅 곁의 적. 갈 곳이 없거나 가도 질 싸움이면 null */
export function rescue(a: ArenaState, h: HeroSt, u: UnitState, team: number): Vec2 | null {
  if (a.gate || team < MATES.team) return null;
  let to: Vec2 | null = null, best = Math.min(MATES.most, MATES.from + MATES.more * team); const now = a.b.time;
  for (const m of a.heroes) {
    const v = m !== h && m.side === h.side ? bodyOf(a, m) : null; if (!v || atFountain(a, m) || now - Math.max(m.lastHurt, m.lastHit) > 2) continue;
    const d = dist(v.pos, u.pos); if (d >= best) continue;
    const foes = a.heroes.flatMap((f) => { const e = f.side !== h.side ? bodyOf(a, f) : null; return e && !inSky(a, e) && seen(a, h.side, e) && dist(e.pos, v.pos) < 520 ? [{ f, e, d: dist(e.pos, v.pos) }] : []; }).sort((p, q) => p.d - q.d);
    if (!foes.length || foes[0].d > 380 || enemyTowerAt(a, h, foes[0].e.pos, 0)) continue;
    const ours = a.heroes.reduce((s, o) => { const w = o.side === h.side ? bodyOf(a, o) : null; return w && (o === h || dist(w.pos, v.pos) < 480) ? s + might(o, w) : s; }, 0);
    if (ours < foes.reduce((s, x) => s + might(x.f, x.e), 0) * MATES.worth) continue;
    best = d; to = foes[0].e.pos;
  }
  return to;
}

/** 우리 수가 모자란데 홀로일 때 넘지 않을 선 (진영 쪽에서 잰 x: pos.x × dir). 그럴 까닭이 없으면 null */
export function holdLine(a: ArenaState, h: HeroSt, u: UnitState, road: number, team: number): number | null {
  if (a.gate || team < MATES.team) return null;
  const short = up(a, other(h.side)).length - up(a, h.side).length;
  const seenBy = a.heroes.filter((f) => { const e = f.side !== h.side ? bodyOf(a, f) : null; return !!e && seen(a, h.side, e) && dist(e.pos, u.pos) < MATES.gang; }).length;
  if (short < (team < MATES.dive ? 2 : 1) && seenBy < 2) return null;
  if (a.heroes.some((m) => { const v = m !== h && m.side === h.side ? bodyOf(a, m) : null; return !!v && dist(v.pos, u.pos) < MATES.lone; })) return null;
  const dir = dirOf(h.side), mine = towersOf(a, h.side).filter((t) => { const r = a.info.get(t.uid)?.road; return r === undefined || r === road; }).map((t) => t.pos.x * dir);
  return mine.length ? Math.max(...mine) + 60 : CORE_POS[h.side].x * dir + 250;
}

/** 지금 몰아칠 때인가: 적이 비었고 우리는 둘 넘게 섰다 */
export function pressing(a: ArenaState, h: HeroSt, team: number): boolean {
  if (a.gate || RULES[a.rule].kills || team < MATES.team) return false;
  const us = up(a, h.side).length, down = a.heroes.filter((f) => f.side !== h.side && f.uid === null), foes = 3 - down.length;
  return us >= 2 && foes <= us - 2 && down.every((f) => f.respawnAt - a.b.time > MATES.left);
}
/** 함께 칠 건물: 남은 우리 편의 한가운데에서 가깝고 약한 것. 모두 같은 곳을 고른다 */
export function pressAt(a: ArenaState, side: HeroSt['side']): UnitState | null {
  const l = up(a, side).map((h) => bodyOf(a, h)!).filter(Boolean); if (!l.length) return null;
  const mid = { x: l.reduce((s, v) => s + v.pos.x, 0) / l.length, y: l.reduce((s, v) => s + v.pos.y, 0) / l.length };
  let best: UnitState | null = null, low = Infinity;
  for (const t of [...towersOf(a, other(side)), a.cores[other(side)]]) { if (t.hp <= 0 || guarded(a, t)) continue; const s = dist(t.pos, mid) + t.hp * 0.12; if (s < low) { low = s; best = t; } }
  return best;
}
/** 그 건물이 있는 길 (본진 앞 포탑과 본진은 지금 길 그대로) */
export const pressRoad = (a: ArenaState, t: UnitState | null, road: number): number => (MAP.roads.length > 1 && t ? a.info.get(t.uid)?.road ?? road : road);
/** 병사 없이도 본진을 칠 만한가 (포탑은 병사 없이는 거의 부서지지 않는다): 적이 모두 비었고, 되살아나기 전에 끝낼 틈이 있고, 성한 짝이 곁에 있다 */
export function canDive(a: ArenaState, h: HeroSt, u: UnitState, t: UnitState, team: number): boolean {
  if (kindOf(a, t) === 'tower' || team < MATES.dive || dist(t.pos, u.pos) > 700 || a.heroes.some((f) => f.side !== h.side && (f.uid !== null || f.respawnAt - a.b.time < MATES.long - 3 * (enemyTowerAt(a, h, u.pos, 0) ? 1 : 0)))) return false;
  const fit = (v: UnitState): boolean => v.hp > v.stats.maxHp * MATES.fit;
  return fit(u) && a.heroes.some((m) => { const v = m !== h && m.side === h.side ? bodyOf(a, m) : null; return !!v && fit(v) && dist(v.pos, u.pos) < 420; });
}
