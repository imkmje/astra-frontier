/**
 * 아레나 컴퓨터 영웅의 판단.
 * 0.2초마다 한 번씩 정한다: 물러날까 → 바닥 예고를 피할까 → 싸울까 → 포탑을 칠까 → 병사를 잡을까 → 줄을 따라갈까.
 * 사람처럼 틈이 있도록 스킬은 생각한 뒤 조금 늦게 쓰고, 예고를 늘 피하지는 못한다.
 */
import { clearLine, findPath, navOf } from '../engine/nav';
import { rand } from '../engine/rng';
import type { UnitState, Vec2 } from '../engine/types';
import { ARENA_MISSION, CORE_POS, LANE_Y, MAP_H, dirOf } from './map';
import {
  BUY_MAX, atFountain, bodyOf, buy, canCast, cast, d2, dist, guarded, heroOf, inReach, inSky, kindOf, living, other, stunned, towersOf, unitOf,
  type ArenaState, type HeroSt,
} from './rules';

const THINK = 0.2;
const soldier = (k: string) => k === 'melee' || k === 'ranged' || k === 'siege' || k === 'wraith';

/** 싸움 힘: 남은 체력과 레벨 */
const might = (h: HeroSt, u: UnitState): number => (u.hp / 900) * (1 + 0.12 * h.level) * (h.cds[3] <= 0 && h.level >= 5 ? 1.25 : 1);

/** 이 자리가 적 포탑 아래인가 (pad 만큼 여유) */
export function enemyTowerAt(a: ArenaState, h: HeroSt, p: Vec2, pad = 30): UnitState | null {
  for (const t of towersOf(a, other(h.side))) if (dist(t.pos, p) < t.stats.attackRange + t.radius + pad) return t;
  const c = a.cores[other(h.side)];
  return c.hp > 0 && dist(c.pos, p) < c.stats.attackRange + c.radius + pad ? c : null;
}
/** 우리 병사가 포탑의 눈길을 끌고 있나 */
function shielded(a: ArenaState, h: HeroSt, t: UnitState): boolean {
  let n = 0;
  // 적 영웅이 쓰러져 비었을 때는 더 과감하게
  const gap = a.heroes.filter((x) => x.side === h.side && x.uid !== null).length - a.heroes.filter((x) => x.side !== h.side && x.uid !== null).length;
  for (const u of a.b.units) if (u.side === h.side && u.hp > 60 && soldier(kindOf(a, u)) && d2(u.pos, t.pos) < (t.stats.attackRange + t.radius) ** 2) n++;
  return n >= (gap > 0 ? 1 : 2) && t.targetUid !== h.uid;
}

export function think(a: ArenaState, h: HeroSt): void {
  const u = bodyOf(a, h), b = a.b, br = h.brain;
  if (!u) return;
  if (b.time < br.think) return;
  br.think = b.time + THINK * (0.8 + rand(b) * 0.4);
  if (rand(b) < 0.12) br.strafe = -br.strafe;
  h.attack = false; h.focus = null; h.move = { x: 0, y: 0 };
  while (h.atkBuy + h.defBuy < BUY_MAX * 2 && (buy(a, h, h.atkBuy <= h.defBuy ? 'atk' : 'def') || buy(a, h, 'def'))) { /* 돈이 닿는 만큼 강화 */ }
  if (stunned(a, u) || inSky(a, u)) return;

  const side = h.side, dir = dirOf(side), foeSide = other(side), hp = u.hp / u.stats.maxHp;
  const home = CORE_POS[side];
  const go = (to: Vec2, stop = 12) => {
    // 바위가 가로막으면 길을 찾아 돌아간다
    const nav = navOf(ARENA_MISSION), p = nav && !clearLine(nav, u.pos, to) ? findPath(nav, u.pos, to)?.find((v) => dist(v, u.pos) > 24) ?? to : to;
    const l = dist(u.pos, p); h.move = l < stop ? { x: 0, y: 0 } : { x: (p.x - u.pos.x) / l, y: (p.y - u.pos.y) / l }; };
  const away = (p: Vec2, home = 0.6) => {
    let x = u.pos.x - p.x, y = u.pos.y - p.y; const l = Math.hypot(x, y) || 1;
    x = x / l - dir * home; y = y / l + (LANE_Y - u.pos.y) / 600; const m = Math.hypot(x, y) || 1;
    h.move = { x: x / m, y: y / m };
  };

  const foes: Array<{ h: HeroSt; u: UnitState; d: number }> = [], pals: Array<{ h: HeroSt; u: UnitState; d: number }> = [];
  for (const x of a.heroes) {
    const o = bodyOf(a, x); if (!o || x === h || inSky(a, o)) continue;
    (x.side === side ? pals : foes).push({ h: x, u: o, d: dist(o.pos, u.pos) });
  }
  foes.sort((p, q) => p.d - q.d);
  const near = foes.filter((f) => f.d < 560);
  const danger = near.reduce((s, f) => s + might(f.h, f.u), 0);
  const power = might(h, u) + pals.filter((p) => p.d < 480).reduce((s, p) => s + might(p.h, p.u), 0);
  const tower = enemyTowerAt(a, h, u.pos, 20);

  /* 1. 물러남: 체력이 바닥이거나, 다쳤는데 수가 밀릴 때. 샘에서 거의 다 차야 다시 나간다 */
  const finish = near.find((f) => f.d < 260 && f.u.hp < 160 + 30 * h.level && hp > 0.2);
  if (br.mode === 'retreat') { if (hp > 0.88) br.mode = 'lane'; }
  else if (!finish && (hp < 0.24 || (hp < 0.4 && danger > power * 1.2))) br.mode = 'retreat';
  if (br.mode === 'retreat') {
    if (atFountain(a, h)) { go({ x: home.x + dir * 70, y: home.y + (h.id % 3 - 1) * 60 }, 20); return; }
    const chaser = near[0];
    if (chaser && chaser.d < 300) {
      // 쫓기면 뛰어서 벗어나거나 묶는다
      const esc = h.def.skills.findIndex((s) => s.id === 'dive' || s.id === 'leap');
      if (esc >= 0 && canCast(a, h, esc)) cast(a, h, esc, { x: u.pos.x - dir * 300, y: u.pos.y + (LANE_Y - u.pos.y) * 0.3 });
      else useSkills(a, h, u, near, true);
    }
    go({ x: home.x, y: home.y + (u.pos.x * dir > (home.x + dir * 500) * dir ? (h.id % 3 - 1) * 40 : 0) });
    return;
  }

  /* 2. 바닥 예고 피하기: 볼 때마다가 아니라 효과마다 한 번 주사위를 굴린 셈 */
  for (const e of b.effects) {
    if (e.side === side || e.done) continue;
    const k = e.effect;
    const r = k.kind === 'damageArea' ? k.radius : k.kind === 'zone' ? k.radius : 0;
    if (r > 0 && d2(e.pos, u.pos) < (r + u.radius) ** 2) {
      if (k.kind === 'zone' && h.def.melee && hp > 0.5 && !k.spin) continue;
      if ((e.id * 7 + h.id * 13) % 10 < 6) {
        const l = dist(e.pos, u.pos) || 1, ang = l < 6 ? br.strafe * Math.PI / 2 : Math.atan2(u.pos.y - e.pos.y, u.pos.x - e.pos.x);
        h.move = { x: Math.cos(ang), y: Math.sin(ang) };
        useSkills(a, h, u, near, false);
        return;
      }
    }
    if (k.kind === 'beam' && !k.wave) {
      const cx = Math.cos(e.dir), cy = Math.sin(e.dir), rx = u.pos.x - e.pos.x, ry = u.pos.y - e.pos.y, off = ry * cx - rx * cy;
      if (rx * cx + ry * cy > 0 && rx * cx + ry * cy < k.length + 20 && Math.abs(off) < k.width / 2 + u.radius + 6) {
        const s = off >= 0 ? 1 : -1; h.move = { x: -cy * s, y: cx * s }; return;
      }
    }
  }

  /* 3. 적 포탑 아래에 홀로 있으면 나온다 */
  if (tower && !(finish && hp > 0.55) && (!shielded(a, h, tower) || (tower.targetUid === h.uid && hp < 0.8))) { away(tower.pos, 1.2); return; }

  /* 4. 싸움: 이길 만하고, 적 포탑 아래로 끌려가지 않을 때 */
  const okAt = (p: Vec2) => { const t = enemyTowerAt(a, h, p, -20); return !t || shielded(a, h, t); };
  const prey = near.filter((f) => f.d < 430 && (okAt(f.u.pos) || (f === finish && hp > 0.6))).sort((p, q) => (p.u.hp + p.d * 1.6) - (q.u.hp + q.d * 1.6))[0];
  const brave = power > danger * (h.def.melee ? 0.82 : 0.78) || !!finish;
  if (prey) useSkills(a, h, u, near, false);
  if (prey && brave) {
    h.attack = true; h.focus = prey.u.uid;
    const want = u.stats.attackRange + prey.u.radius + u.radius;
    if (h.def.melee || prey.d > want - 6) { if (prey.d > want * 0.8) go(prey.u.pos, 4); }
    else {
      // 멀리서 쏘는 영웅은 거리를 벌리며 옆걸음
      const close = near[0], keep = h.def.key === 'lennox' ? 170 : 110;
      if (close.d < keep) away(close.u.pos, 0.35);
      else { const w = Math.atan2(prey.u.pos.y - u.pos.y, prey.u.pos.x - u.pos.x) + Math.PI / 2 * br.strafe; h.move = { x: Math.cos(w) * 0.55, y: Math.sin(w) * 0.55 }; }
    }
    return;
  }
  if (prey && !brave && prey.d < 330) { away(prey.u.pos, 0.9); if (inReach(u, prey.u)) { h.attack = true; h.focus = prey.u.uid; } return; }

  /* 5. 건물 치기: 우리 병사가 앞에 있을 때만 */
  for (const t of [...towersOf(a, foeSide), a.cores[foeSide]]) {
    if (t.hp <= 0 || guarded(a, t) || dist(t.pos, u.pos) > 480 || !shielded(a, h, t)) continue;
    h.attack = true; h.focus = t.uid;
    if (!inReach(u, t)) go(t.pos);
    return;
  }

  /* 6. 병사 잡기: 곧 쓰러질 병사부터 */
  let best: UnitState | null = null, score = Infinity;
  for (const m of living(a, foeSide)) {
    if (!soldier(kindOf(a, m))) continue;
    const dd = dist(m.pos, u.pos); if (dd > 380 || !okAt(m.pos)) continue;
    const s = dd + m.hp * 0.6; if (s < score) { score = s; best = m; }
  }
  if (best) {
    h.attack = true; h.focus = best.uid;
    if (!inReach(u, best)) go(best.pos); else if (!h.def.melee && dist(best.pos, u.pos) < 90) away(best.pos, 0.6);
    sweep(a, h, u);
    return;
  }

  /* 7. 줄 따라가기: 우리 병사 바로 뒤. 병사가 없으면 우리 포탑 앞에서 기다린다 */
  const mine = towersOf(a, side).map((t) => t.pos.x * dir);
  let front = (mine.length ? Math.max(...mine) : home.x * dir) + 90;
  for (const m of a.b.units) if (m.side === side && soldier(kindOf(a, m))) front = Math.max(front, m.pos.x * dir - (h.def.melee ? 30 : 110));
  let gx = front * dir;
  // 병사 없이 적 포탑 앞을 어슬렁거리지 않는다
  for (const t of [...towersOf(a, foeSide), a.cores[foeSide]]) if (t.hp > 0 && !shielded(a, h, t)) { const lim = t.pos.x * dir - t.stats.attackRange - t.radius - 60; if (gx * dir > lim) gx = lim * dir; }
  go({ x: gx, y: Math.max(120, Math.min(MAP_H - 120, LANE_Y + (h.id % 3 - 1) * 95)) }, 26);
}

/** 앞날을 조금 내다본 자리 (완벽하게 맞히지는 않는다) */
const lead = (a: ArenaState, t: UnitState, sec: number): Vec2 => {
  const k = 0.35 + rand(a.b) * 0.6;
  return { x: t.pos.x + t.vel.x * sec * k + (rand(a.b) - 0.5) * 36, y: t.pos.y + t.vel.y * sec * k + (rand(a.b) - 0.5) * 36 };
};

/** 적 영웅에게 스킬. 한 번 쓰면 잠깐 쉰다 */
function useSkills(a: ArenaState, h: HeroSt, u: UnitState, near: Array<{ h: HeroSt; u: UnitState; d: number }>, fleeing: boolean): void {
  const b = a.b, br = h.brain;
  if (b.time < br.castAt || !near.length) return;
  const done = () => { br.castAt = b.time + 0.55 + rand(b) * 0.7; };
  const weak = [...near].sort((p, q) => p.u.hp - q.u.hp);
  for (const i of [3, 0, 1, 2]) {
    if (!canCast(a, h, i)) continue;
    const s = h.def.skills[i];
    const hit = near.filter((f) => f.d < s.range + (s.aim === 'point' ? s.size * 0.5 : 0));
    if (!hit.length) continue;
    const t = weak.find((f) => hit.includes(f)) ?? hit[0];
    switch (s.id) {
      case 'brand': case 'sky': if (hit.filter((f) => f.d < s.range * 0.75).length < (t.u.hp / t.u.stats.maxHp < 0.5 ? 1 : 2)) continue; break;
      case 'march': if (t.d > 330) continue; break;
      case 'spin': if (t.d > 85) continue; break;
      case 'leap': case 'dive': {
        if (fleeing) continue;
        // 뛰어드는 스킬은 끝낼 수 있거나 우리가 우세할 때만, 포탑 아래로는 안 뛴다
        const good = t.u.hp / t.u.stats.maxHp < (s.id === 'leap' ? 0.7 : 0.3) && u.hp / u.stats.maxHp > 0.45;
        if (!good || t.d < 90 || enemyTowerAt(a, h, t.u.pos, 0)) continue;
        break;
      }
    }
    if (cast(a, h, i, s.aim === 'self' ? u.pos : lead(a, t.u, 0.5))) { done(); return; }
  }
}

/** 병사가 뭉쳐 있으면 범위 스킬로 쓸어 담는다 (뛰어드는 스킬과 궁극기는 아낀다) */
function sweep(a: ArenaState, h: HeroSt, u: UnitState): void {
  const b = a.b, br = h.brain;
  if (b.time < br.castAt || rand(b) > 0.25) return;
  const mob = a.b.units.filter((m) => m.side !== h.side && m.hp > 0 && soldier(kindOf(a, m)));
  for (const i of [0, 1, 2]) {
    const s = h.def.skills[i];
    if (!canCast(a, h, i) || s.id === 'leap' || s.id === 'dive' || s.id === 'chains') continue;
    let best: UnitState | null = null, n = 2;
    if (s.aim === 'self') n = mob.filter((m) => dist(m.pos, u.pos) < s.size).length;
    else for (const c of mob) {
      if (dist(c.pos, u.pos) > s.range) continue;
      const k = mob.filter((m) => dist(m.pos, c.pos) < (s.aim === 'dir' ? 90 : s.size)).length;
      if (k > n) { n = k; best = c; }
    }
    if (n >= 3 && (s.aim === 'self' || best) && cast(a, h, i, best ? best.pos : u.pos)) { br.castAt = b.time + 1.6 + rand(b) * 1.4; return; }
  }
}

/** 손을 대신해 고를 상대: 영웅 → 약한 병사 → 건물 (사람이 공격 단추를 누를 때) */
export function pickTarget(a: ArenaState, h: HeroSt, u: UnitState, extra: number): UnitState | null {
  const f = unitOf(a, h.focus);
  if (f && h.ai) return f;
  let best: UnitState | null = null, score = Infinity;
  for (const t of living(a, other(h.side))) {
    if (guarded(a, t)) continue;
    const gap = dist(t.pos, u.pos) - t.radius - u.radius - u.stats.attackRange;
    if (gap > extra) continue;
    const s = (heroOf(a, t) ? 0 : soldier(kindOf(a, t)) ? 1000 : 2000) + Math.max(0, gap) * 4 + (t.hp / t.stats.maxHp) * 120;
    if (s < score) { score = s; best = t; }
  }
  return best;
}
