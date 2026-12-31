/** 컴퓨터가 타래를 다루는 법과 타래에게서 벗어나는 법. ai.ts 가 부른다 */
import { clearLine, findPath, navOf } from '../engine/nav';
import type { UnitState, Vec2 } from '../engine/types';
import type { Sight } from './duskai';
import type { ArenaSkill } from './heroes';
import { ARENA_MISSION } from './map';
import { PULL, ROPE, STAKE, bitBy, live, ropeOf, ropesOn, wants, type Tow } from './tow';
import { bodyOf, canCast, cast, dist, heroOf, inReach, seen, towersOf, unitOf, type ArenaState, type HeroSt } from './rules';

/** 두뇌의 손잡이 (모의전으로 맞춘다): 적을 데려오려고 뒷걸음치는가 · 뒷걸음을 멈출 거리 */
export const TUG = { back: 1, near: 185 };
/** 서툰 정도: 손발이 맞는 만큼(team)만 줄을 써서 끌고, 못 겨눈 만큼(miss) 빗나간다 */
interface Knack { team: number; miss: number; dodge: number }
const bodies = (a: ArenaState, h: HeroSt, mine: boolean): Array<{ o: HeroSt; v: UnitState }> => a.heroes.flatMap((o) => { const v = o !== h && (o.side === h.side) === mine ? bodyOf(a, o) : null; return v && (mine || seen(a, h.side, v)) ? [{ o, v }] : []; });
const homeOf = (a: ArenaState, h: HeroSt, u: UnitState): Vec2 => [...towersOf(a, h.side), a.cores[h.side]].filter((t) => t.hp > 0).sort((p, q) => dist(p.pos, u.pos) - dist(q.pos, u.pos))[0]?.pos ?? a.cores[h.side].pos;

/** 끌어낼 우리 영웅: 적 곁에서 맞고 있고 체력이 얼마 남지 않았다. 사람은 허락한 때(wants)만 */
export function inPeril(a: ArenaState, h: HeroSt, u: UnitState): UnitState | null {
  const R = h.def.skills[0].range, foes = bodies(a, h, false), fromFoe = (p: Vec2) => Math.min(9999, ...foes.map((f) => dist(f.v.pos, p)));
  return bodies(a, h, true).filter(({ o, v }) => v.hp < v.stats.maxHp * 0.42 && a.b.time - o.lastHurt < 1.5 && wants(a, h, o, v) && dist(v.pos, u.pos) < R && dist(v.pos, u.pos) > 110 && fromFoe(v.pos) < 300 && fromFoe(v.pos) < fromFoe(u.pos) + 40).sort((p, q) => p.v.hp / p.v.stats.maxHp - q.v.hp / q.v.stats.maxHp)[0]?.v ?? null;
}

/** 지금 이 스킬을 쓸 만하면 겨눌 자리를, 아니면 null 을 돌려준다 */
export function towAim(a: ArenaState, h: HeroSt, u: UnitState, s: ArenaSkill, v: Sight): Vec2 | null {
  const hp = u.hp / u.stats.maxHp, { t, near, hit, fleeing, thin } = v, held = ropeOf(a, h), pals = bodies(a, h, true).filter((m) => dist(m.v.pos, u.pos) < 480), hauling = a.tows.some((p) => p.kind === 'haul' && p.hero === h.id && live(a, p));
  switch (s.id) {
    // 줄 걸기: 위험한 우리 편은 think 끝의 steerTow 가 먼저 본다. 적은 함께 칠 우리 편이 있거나 혼자 떨어져 있을 때 건다
    case 'hookline': {
      if (held || hauling || fleeing || hp < 0.35 || v.tower && t.d < 150) return null; const alone = near.filter((f) => dist(f.u.pos, t.u.pos) < 260).length <= pals.length + 1;
      const f = hit.filter((x) => x.d < s.range * 0.97 && (x.d > 90 || thin < 0.5) && !bitBy(a, h, x.u.uid)).sort((p, q) => p.u.hp - q.u.hp)[0]; return f && (alone || thin < 0.4) ? v.lead(f.u, 0.1 + f.d / 900) : null;
    }
    // 쇠뭉치: 반경 안에 있으면. 끌고 오는 중인 적은 다가올 때까지 조금 기다린다
    case 'ironswing': { const n = near.filter((f) => f.d < s.size * 0.92); if (!n.length) return null; return held && !held.mate && h.cds[1] <= 0 && !n.some((f) => f.u.uid === held.uid) && n.length < 2 && !fleeing ? null : { ...u.pos }; }
    // 말뚝: 줄에 걸린 적이 우리 쪽에 왔거나 줄이 곧 끝날 때 그 곁에. 줄이 없으면 붙은 적에게, 쫓길 때는 쫓는 적의 발밑에
    case 'groundstake': {
      if (hauling) return null; const f = held && !held.mate ? near.find((x) => x.u.uid === held.uid) : null;
      if (f) { if (f.d > s.range + 40 || !(held!.until - a.b.time < 1.1 || held!.drag > PULL.cap * 0.7 || f.d < 120)) return null; return v.lead(f.u, STAKE.late); }
      if (held?.mate) return null; if (t.d > s.range + s.size * 0.3) return null; return fleeing || t.d < 130 && h.cds[0] > 2.5 || thin < 0.25 ? v.lead(t.u, STAKE.late) : null;
    }
    // 모두 끌어내기: 둘 넘게 걸리거나, 우리 편이 함께 있고 끝낼 만하거나, 위험한 우리 편을 한꺼번에 빼낼 때
    case 'haulall': {
      if (hauling || hp < 0.3 && !fleeing) return null; const peril = bodies(a, h, true).filter((m) => m.v.hp < m.v.stats.maxHp * 0.45 && a.b.time - m.o.lastHurt < 1.5 && dist(m.v.pos, u.pos) < s.range && wants(a, h, m.o, m.v));
      const spots = [...near.filter((f) => f.d < s.range).map((f) => f.u), ...peril.map((m) => m.v)].map((c) => ({ c, foe: near.filter((f) => dist(f.u.pos, c.pos) < s.size * 0.8).length, save: peril.filter((m) => dist(m.v.pos, c.pos) < s.size * 0.8).length })).sort((p, q) => q.foe + q.save - p.foe - p.save)[0];
      if (!spots || spots.foe + spots.save < (pals.length && (thin < 0.6 || hp < 0.6) && spots.foe ? 1 : 2) || !pals.length && spots.foe > 1 && hp < 0.6) return null; return v.lead(spots.c, 0.5);
    }
  }
  return null;
}

/** 걸음의 마지막 손질: 위험한 우리 편에게 줄을 던지고, 건 뒤에는 그 사람을 데려갈 쪽으로 걷는다. think 가 걸음마다 부른다 */
export function steerTow(a: ArenaState, h: HeroSt, K: Knack): void {
  const u = bodyOf(a, h); if (!u) return; const now = a.b.time;
  if (h.def.key === 'tarae') {
    const held = ropeOf(a, h), haul = a.tows.find((p) => p.kind === 'haul' && p.hero === h.id && live(a, p));
    if (!held && !haul && now >= h.brain.castAt && canCast(a, h, 0)) { const m = inPeril(a, h, u); if (m && (h.id * 7 + Math.floor(now)) % 10 < 3 + K.team * 7 && cast(a, h, 0, m.pos)) { h.brain.castAt = now + 0.5; return; } }
    if (haul && now >= haul.at) { // 빼낼 사람이 있거나 물러나던 중이면 우리 쪽으로, 아니면 끌려온 적과 싸운다
      reach(a, h, u, haul.id); if (h.brain.mode === 'retreat' || a.tows.some((p) => p.kind === 'rope' && p.haul === haul.id && p.mate && !p.gone)) walk(h, u, homeOf(a, h, u)); return;
    }
    if (held && worth(a, h, u, held, K)) { reach(a, h, u, null); walk(h, u, homeOf(a, h, u)); return; }
  }
  // 말뚝에 매였다: 물러나려는데 이동 스킬이 없으면 말뚝을 친다
  if (!a.tows.length || (h.id * 3 + 1) % 10 >= K.dodge) return; const p = ropesOn(a, h.uid).find((x) => !x.mate && x.post !== null); if (!p || !(u.hp < u.stats.maxHp * 0.6 || h.brain.mode === 'retreat')) return;
  const post = unitOf(a, a.tows.find((q) => q.id === p.post)?.body ?? null); if (!post || dist(post.pos, u.pos) > u.stats.attackRange + 90) return; h.attack = true; h.focus = post.uid; if (inReach(u, post)) h.move = { x: 0, y: 0 }; else walk(h, u, post.pos);
}
/** 끌면서도 닿는 적은 친다 */
function reach(a: ArenaState, h: HeroSt, u: UnitState, haul: number | null): void { for (const p of a.tows) { if (p.kind !== 'rope' || p.hero !== h.id || p.mate || p.troop || p.haul !== haul || !live(a, p)) continue; const t = unitOf(a, p.uid); if (t && inReach(u, t)) { h.attack = true; h.focus = t.uid; return; } } }
function walk(h: HeroSt, u: UnitState, to: Vec2): void {
  const nav = navOf(ARENA_MISSION), p = nav && !clearLine(nav, u.pos, to) ? findPath(nav, u.pos, to)?.find((v) => dist(v, u.pos) > 24) ?? to : to, l = dist(u.pos, p); // 바위가 가로막으면 돌아간다
  if (dist(u.pos, to) > 40 && l > 1) h.move = { x: (p.x - u.pos.x) / l, y: (p.y - u.pos.y) / l };
}
/** 지금 뒤로 걸어 끌 만한가. 적은 데려와서 칠 수 있을 때, 우리 편은 적에게서 멀어질 때까지 */
function worth(a: ArenaState, h: HeroSt, u: UnitState, p: Tow, K: Knack): boolean {
  const t = unitOf(a, p.uid); if (!t || !TUG.back) return false; const foes = bodies(a, h, false);
  if (p.mate) return foes.some((f) => dist(f.v.pos, t.pos) < 420) || t.hp < t.stats.maxHp * 0.3;
  if ((h.id * 5 + p.id) % 10 >= 3 + K.team * 7 || p.drag > PULL.cap - 8 || a.info.get(t.uid)?.towed && a.info.get(t.uid)!.towed!.n > PULL.cap - 8) return false;
  // 스스로 다가오는 적은 그냥 맞는다. 멀찍이 선 적과 달아나는 적, 우리 포탑 앞으로 데려올 수 있는 적만 끈다. 가까워지면 멈춰 싸운다
  const d = dist(t.pos, u.pos), o = heroOf(a, t)!, off = (t.vel.x * (t.pos.x - u.pos.x) + t.vel.y * (t.pos.y - u.pos.y)) / Math.max(1, d), ours = towersOf(a, h.side).some((q) => q.hp > 0 && dist(q.pos, t.pos) < q.stats.attackRange + 200); return d > TUG.near && d < ROPE.snap - 25 && (!o.def.melee || off > 20 || ours);
}
/** 적 타래의 것을 피할 쪽(라디안). 피할 것이 없으면 null */
export function dodgeTow(a: ArenaState, h: HeroSt, u: UnitState, p: Tow): number | null {
  if (!live(a, p) || p.kind !== 'haul' && p.kind !== 'swing' && p.kind !== 'stake' || a.b.time >= p.at) return null; const l = dist(p.pos, u.pos); return l > p.r + u.radius + 8 ? null : l < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x);
}
