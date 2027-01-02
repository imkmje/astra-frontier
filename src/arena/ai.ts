/**
 * 아레나 컴퓨터 영웅의 판단.
 * 0.2초마다 한 번씩 정한다: 물러날까 → 바닥 예고를 피할까 → 싸울까 → 포탑을 칠까 → 병사를 잡을까 → 줄을 따라갈까.
 * 사람처럼 틈이 있도록 스킬은 생각한 뒤 조금 늦게 쓰고, 예고를 늘 피하지는 못한다.
 */
import { willRise } from './risen';
import { FINISH, finishing } from './finish';
import { blockedAt, clearLine, findPath, navOf } from '../engine/nav';
import { rand } from '../engine/rng';
import { plantsOf, segD2 } from './ground';
import { FOLD, LAYER, SIEGE, away as gone, marching, sieged } from './phase';
import { MOTHER, WALL, dronesAway, nestsOf, pupsOf, taunted, wallAt } from './hatch';
import { BLIGHT, MARCHING, blightOf, raisedOf, scrapsOf } from './relic';
import { WHIRL, rampartsOf, sheltered, soaked } from './tide';
import { DOUBLE, ECHO, GUNS, canSwap, doubleOf, echoOf, mended } from './orbit';
import { asleep, blowAt, blowR, canBlow, coming as brewing, craters, lasting, rested, ripeOf, drowsy, type Vigil } from './vigil';
import { FLOCK, HOURS, NOON, ahead, canPoint, coming as rising, dialOf, lasting as running, lit, type Errand } from './errand';
import { AWARD, BEAM, DOME, ICE, VEIL, coming as mustering, dyed, lasting as laid, type Muster } from './muster';
import { COMET, SIGN, STAKE, broken, coming as fated, inTri, kinds, lasting as hung, signs, staked, starsOf, type Fate } from './fate';
import { LIFT, aloft, canThrow, coming as nearing, liftOf, onRoad as onMarch, postOf, type Trek } from './trek';
import { AXE, FACES, MASK, canRecall, coming, eyeMul, isLine, nextFace, onLine, planted, type Rove } from './rove';
import { HUSK, hostsAt, husksOf } from './brood';
import { bellOf, feared, lensed, partingOf, skillNow } from './dread';
import { burnOf, heavier } from './elements';
import { coverOf, gateOpen, riftGap, riftWide, sentriesOf } from './outpost';
import { frontline } from './heroes';
import { rushMul } from './rush';
import { KNOT, clearPath, cocoonOf, hugged, shocked, wayHome } from './links';
import { dauntless, gateLead, gateMid, gateRest, gateRoad, prized, together } from './gate';
import type { UnitState, Vec2 } from '../engine/types';
import { HERE_R, gatherAt, orderFor } from './signals';
import { MATES, canDive, holdLine, pressAt, pressRoad, pressing, rescue } from './mates';
import { skywayPlan } from './skyway';
import { mirrorsPlan } from './mirrors';
import { ARENA_MISSION, CAMPS, CORE_POS, FOUNTAIN_R, HAVEN_POS, MAP, MAP_H, MAP_W, dirOf, laneY, roadOf } from './map';
import {
  PAL, foeSkill, atFountain, resting, trespass, autoBuy, bodyOf, canCast, preyOf, recall, seen, cast, d2, dist, guarded, heroOf, inReach, inSky, kindOf, living, other, stunned, towersOf, unitOf,
  type ArenaState, type HeroSt,
  nextUp, skillMul,
} from './rules';
import { dmgOf } from './grade';
import { TOWS, pegAhead } from './tow';
import { dodgeTow, steerTow, towAim } from './towai';
import { LINE, PUSH, RING, STONE, crossedBy, duelOf, endsOf, lineOf, meets, pending, postAhead, standing as bounded, type Bound } from './bound';
import { ANNALS } from './annal';
import { FRONTS } from './front';
import { dodgeFront, frontAim, steerFront, unfallen } from './frontai';
import { BOLTS } from './bolt';
import { boltAim, boltSweep, dodgeBolt, rodside, steerBolt } from './boltai';
import { ROWS } from './row';
import { SURGES } from './surge';
import { dodgeSurge, steerSurge, surgeAim } from './surgeai';
import { dodgeRow, early, rowAim, steerRow, timid } from './rowai';
import { annalAim, dodgeAnnal } from './annalai';
import { DUSKS } from './dusk';
import { DEFEND, defend, standAt, wayBack } from './defend';
import { dodgeDusk, duskAim } from './duskai';
import { drifting, sentencedBy } from './writ';
import { FRONT, WIND, blowing, charged, frontAt, windAt, type Gust } from './gust';
import { HUNT, THRUST, coming as aimed, has, type Hunt } from './hunt';

const skillOf = (a: ArenaState, h: HeroSt) => (h.side === 'enemy' ? foeSkill(a) : PAL);
const soldier = (k: string) => k === 'melee' || k === 'ranged' || k === 'siege' || k === 'wraith' || k === 'larva';

/** 싸움 힘: 남은 체력과 레벨 */
export const might = (h: HeroSt, u: UnitState): number => (u.hp / 900) * (1 + 0.12 * h.level) * (h.cds[3] <= 0 && h.level >= 5 ? 1.25 : 1);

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

/** 그 길을 지키는 건물인가 (본진 앞 포탑과 본진은 어느 길에나) */
const onRoad = (a: ArenaState, t: UnitState, road: number): boolean => { const r = a.info.get(t.uid)?.road; return r === undefined || r === road; };
/** 이 영웅이 서 있는 길. 숲이나 본진에 있으면 null */
const standing = (a: ArenaState, h: HeroSt): number | null => { const u = bodyOf(a, h); if (!u) return null; const r = roadOf(u.pos); return Math.abs(laneY(r, u.pos.x) - u.pos.y) < 230 ? r : null; };

/** 사람이 모는 우리 영웅이 밀리고 있으면 그 자리: 곁에 보이는 적 영웅이 둘 이상이거나, 다쳤는데 적이 붙었을 때 */
export function troubled(a: ArenaState, h: HeroSt): { h: HeroSt; u: UnitState } | null {
  for (const m of a.heroes) {
    if (m.ai || m === h || m.side !== h.side) continue; const u = bodyOf(a, m); if (!u || atFountain(a, m)) return null;
    const by = a.heroes.filter((f) => { const e = f.side !== h.side ? bodyOf(a, f) : null; return !!e && seen(a, h.side, e) && dist(e.pos, u.pos) < 480; }).length, us = a.heroes.filter((q) => q !== m && q !== h && q.side === h.side && (bodyOf(a, q) ? dist(bodyOf(a, q)!.pos, u.pos) < 480 : false)).length;
    return by > us + 1 || by > us && u.hp < u.stats.maxHp * 0.5 ? { h: m, u } : null;
  }
  return null;
}
/**
 * 길이 여럿일 때 지원 영웅과 짝을 짓는 마음 (점수). 지원의 힘은 곁의 우리 영웅에게서 나오는데, 한 길에 하나씩 서면 줄 곳이 없다.
 * seek 지원 영웅이 홀로 선 동료의 길로 가는 만큼 · join 둘이 선 길의 한 명이 홀로 선 지원 영웅에게 가는 만큼
 * · keep 따라온 지원 영웅을 두고 떠나지 않으려는 만큼. 빈 길에 적 영웅이 보이면 떠날 만큼만 둔다 (더 크면 빈 길의 포탑을 그냥 내주고, 없으면 짝이 빈 길을 오가며 쫓고 쫓긴다)
 */
const PAIR = { seek: 85, join: 45, keep: 25 };
/** 홀로 있는 지원 영웅이 제 힘을 낮춰 보는 몫: 체력은 남 못지않아도 혼자서는 일대일에서 셋에 둘은 진다 */
const ALONE = 0.7;
const aider = (h: HeroSt): boolean => h.def.cls === 'support';
/**
 * 어느 길로 갈까: 우리 편이 없는 길을 채우고, 우리 건물이 맞는 길을 지키고, 앞이 뚫린 길을 민다.
 * 지원 영웅은 홀로 길을 맡지 않고 동료 하나와 함께 다닌다. 12분이 지나면 흩어지지 않고 모여 민다.
 */
export function pickRoad(a: ArenaState, h: HeroSt): number {
  const t = a.b.time, br = h.brain, foe = other(h.side), late = t > 720 || !!a.gate && together(a);
  const hot = (u: UnitState) => t - (u.hurtAt ?? -99) < 4;
  const base = [a.cores[h.side], ...towersOf(a, h.side).filter((x) => a.info.get(x.uid)?.road === undefined)].some(hot);
  const told = a.gate && gateRoad(a, h); if (typeof told === 'number') return told;
  let best = br.road, top = -Infinity; const call = troubled(a, h);
  // 길이 여럿이면 우리 편 하나는 사람 곁을 지킨다: 지원 영웅이 있으면 그 영웅이, 없으면 사람과 가까운 쪽이 맡는다
  const man = a.heroes.find((m) => !m.ai && m !== h && m.side === h.side), helps = (q: HeroSt) => aider(q) && !!man && !aider(man), by = man && standing(a, man), beside = man && by !== null && by !== undefined && !a.heroes.some((q) => q !== h && q.ai && q.side === h.side && q.uid !== null && q.brain.road === by && (helps(h) !== helps(q) ? helps(q) : br.road !== by || q.id < h.id));
  const mates = a.heroes.filter((m) => m !== h && m.side === h.side && m.uid !== null), on = (m: HeroSt) => (m.ai ? m.brain.road : standing(a, m));
  MAP.roads.forEach((_, r) => {
    const mine = towersOf(a, h.side).filter((x) => a.info.get(x.uid)?.road === r), theirs = towersOf(a, foe).filter((x) => a.info.get(x.uid)?.road === r);
    let s = r === br.road ? 25 : 0;
    const there = mates.filter((m) => on(m) === r);
    for (const m of there) s += late ? 12 : beside && m === man ? 30 : -45;
    if (!late && beside && helps(h) && r === by) s += PAIR.seek; // 먼저 온 동료가 있어도 사람 곁은 지원 영웅의 몫이다
    // 지원 영웅은 홀로 선 동료 곁으로 간다. 셋 이상 몰리지는 않고, 사람 곁을 지키는 몫은 앞에서 정한 대로 둔다
    if (!late && there.length === 1 && !(beside && there[0] === man)) s += aider(h) ? (aider(there[0]) ? 0 : PAIR.seek) : !aider(there[0]) ? 0 : r === br.road ? PAIR.keep : mates.some((m) => m !== there[0] && on(m) === br.road) ? PAIR.join : 0;
    for (const f of a.heroes) { const u = f.side === foe ? bodyOf(a, f) : null; if (u && standing(a, f) === r && seen(a, h.side, u)) s += (u.pos.x * dirOf(h.side) < 1950 * dirOf(h.side)) ? 22 : 6; }
    if (mine.some(hot)) s += 60;
    if (call && standing(a, call.h) === r) s += 80; // 사람이 밀리는 길로 도우러 간다
    // 손발이 맞는 편은 그 길에 홀로 나온 다친 적을 덮치러 간다
    const lone = a.heroes.filter((f) => f.side === foe && standing(a, f) === r).map((f) => bodyOf(a, f)!).filter((u) => seen(a, h.side, u));
    if (lone.length === 1 && lone[0].hp < lone[0].stats.maxHp * 0.55) s += 40 * skillOf(a, h).team;
    if (base) s += 70 - mine.length * 30;
    s += (2 - theirs.length) * 14 - mine.length * 4;
    if (!theirs.length && !guarded(a, a.cores[foe])) s += 50; // 본진이 드러났으면 뚫린 길로 몰아친다
    if (s > top) { top = s; best = r; }
  });
  return best;
}

/** 신호에 따라 움직인다. 할 일을 했으면 true (싸움과 병사 잡기는 평소 판단에 맡긴다) */
function obey(a: ArenaState, h: HeroSt, u: UnitState, near: Array<{ u: UnitState; d: number }>, go: (p: Vec2, stop?: number) => void): boolean {
  const o = orderFor(a, h); if (!o) return false;
  if (o.kind === 'back') {
    // 가장 가까운 우리 포탑(없으면 본진) 뒤로. 쫓기면 뒤돌아 치지 않는다
    const dir = dirOf(h.side), mine = towersOf(a, h.side).sort((p, q) => d2(p.pos, u.pos) - d2(q.pos, u.pos))[0]?.pos ?? CORE_POS[h.side], safe = { x: mine.x - dir * 110, y: mine.y + (h.id % 3 - 1) * 60 };
    if ((u.pos.x - mine.x) * dir < -40 && !near.length) return false;
    go(safe, 40); return true;
  }
  if (o.kind === 'gather') { const p = gatherAt(a, o); if (dist(p, u.pos) < 260 || near.some((f) => f.d < 260)) return false; go({ x: p.x - dirOf(h.side) * 60, y: p.y + (h.id % 2 ? 60 : -60) }, 40); return true; }
  if (o.kind === 'here') {
    // 고른 자리로 가서 지킨다. 곁에 적이나 괴수가 있으면 평소처럼 싸우고, 없으면 자리를 뜨지 않는다
    const p = { x: o.pos.x - dirOf(h.side) * 30, y: o.pos.y + (h.id % 2 ? 45 : -45) }, d = dist(o.pos, u.pos);
    if (near.some((f) => f.d < 260)) return false;
    if (d > HERE_R) { go(p, 30); return true; }
    if (h.brain.hunt !== null || a.b.units.some((e) => e.side !== h.side && e.hp > 0 && dist(e.pos, u.pos) < 360 && kindOf(a, e) !== 'beast' && seen(a, h.side, e))) return false;
    go(p, 30); return true;
  }
  if (o.kind === 'push') { h.brain.road = o.road; h.brain.roadAt = o.until; }
  return false;
}

/** 메리디아: 해시계 안에 적이 있으면 바늘을 그쪽에 세운다. 이미 비추고 있거나 태엽을 감은 동안에는 그냥 돌게 둔다 */
function turnHand(a: ArenaState, h: HeroSt): void {
  if (!canPoint(a, h) || a.b.time < h.errand.wound || a.b.time < h.brain.castAt || !canCast(a, h, 0)) return; const p = dialOf(a, h)!; if (rising(a, p) || p.until - a.b.time < 0.8 || p.hold > a.b.time) return;
  const inside = (t: UnitState) => dist(t.pos, p.pos) < p.r + t.radius * 0.5, men = foes(a, h).filter(inside).sort((x, y) => x.hp - y.hp)[0], mob = men ? null : a.b.units.find((m) => m.side !== h.side && m.hp > 0 && soldier(kindOf(a, m)) && inside(m) && !lit(a, m, h.side));
  const t = men ?? mob; if (t) cast(a, h, 0, { x: t.pos.x + t.vel.x * 0.3, y: t.pos.y + t.vel.y * 0.3 });
}
/** 누비: 다친 우리 영웅에게 모은 꽃가루를 보내고, 그럴 일이 없으면 적 영웅이나 병사 줄에 보내 꽃가루를 모은다 */
function sendMail(a: ArenaState, h: HeroSt): void {
  const f = h.errand.flock, u = bodyOf(a, h); if (!f || !u || a.b.time < h.brain.castAt || !canCast(a, h, 0)) return; const R = h.def.skills[0].range, near = foes(a, h).filter((t) => dist(t.pos, u.pos) < R).sort((x, y) => dist(x.pos, u.pos) - dist(y.pos, u.pos))[0];
  let sick: UnitState | null = null, low = f.pollen < 0.25 ? 0 : 0.35 + 0.5 * f.pollen; for (const v of pals(a, h, u, R)) { const k = v.hp / v.stats.maxHp; if (k < low) { low = k; sick = v; } }
  if (sick) { cast(a, h, 0, sick.pos); return; } if (h.recallAt || f.mode !== 'home' && a.b.time < f.until - 0.3) return;
  if (near) { cast(a, h, 0, near.pos); return; } if (f.pollen > 0.95) return;
  const mob = a.b.units.filter((m) => m.side !== h.side && m.hp > 0 && soldier(kindOf(a, m)) && dist(m.pos, u.pos) < R && seen(a, h.side, m)); if (mob.length > 1) { const c = mob.sort((x, y) => dist(x.pos, u.pos) - dist(y.pos, u.pos))[Math.floor(mob.length / 2)]; cast(a, h, 0, c.pos); }
  else if (h.brain.hunt !== null) { const c = a.b.units.find((m) => m.hp > 0 && kindOf(a, m) === 'beast' && dist(m.pos, u.pos) < 260); if (c) cast(a, h, 0, c.pos); }
}

/** 비켜야 할 것이 없어, 마음을 바꿔도 급하지 않은 때인가 (decide 가 적고 think 가 읽는다) */
let calm = false;
/** 길을 찾아 정한 걸음인가 (바위를 이미 돌아가고 있으니 skirt 가 끼어들지 않는다) */
let led = false;
/** 급하지 않은 걸음에서 되돌아서려면 그 마음이 이만큼(초) 이어져야 한다 · 이만큼 서 있었으면 어디로든 바로 나선다 · 이 안에 적 영웅이 보이면 급한 때로 친다 */
export const STEADY = { turn: 0.4, fresh: 1, far: 430, /** 비켜난 쪽으로 되돌아가지 않는 동안 (초) */ duck: 0.7 };
/**
 * 제자리에서 떨지 않게: 두 생각이 엎치락뒤치락하면(병사를 따라갈까 물러날까) 0.2초마다 되돌아서는 대신 마음이 굳을 때까지 서서 본다.
 * 방금 비켜난 바닥 예고로 곧장 되돌아 들어가지도 않는다.
 * 적 영웅이 가깝거나, 피해를 입었거나, 포탑 곁이거나, 물러나는 중이거나, 닿는 것을 치는 동안에는 끼어들지 않는다.
 */
function steady(a: ArenaState, h: HeroSt): void {
  const u = bodyOf(a, h), br = h.brain, t = a.b.time, l = Math.hypot(h.move.x, h.move.y); if (!u || l < 0.08) return;
  const x = h.move.x / l, y = h.move.y / l, w = br.want, back = !!w && t - w.seen < STEADY.fresh && x * w.x + y * w.y < -0.3; br.want = { x, y, at: back ? t : w?.at ?? -9, seen: t };
  if (br.mode === 'retreat') return; if (!calm) { br.duck = { x, y, at: t }; return; }
  const again = !!br.duck && t - br.duck.at < STEADY.duck && x * br.duck.x + y * br.duck.y < -0.2; if (!again && (t - br.want.at >= STEADY.turn || t - h.lastHurt < 1)) return;
  if (a.heroes.some((f) => { const v = f.side !== h.side ? bodyOf(a, f) : null; return !!v && dist(v.pos, u.pos) < STEADY.far && seen(a, h.side, v); }) || enemyTowerAt(a, h, u.pos, 20)) return;
  const f = h.attack ? unitOf(a, h.focus) : null; if (f && inReach(u, f)) { if (again) h.move = { x: 0, y: 0 }; return; }
  h.move = { x: 0, y: 0 }; h.attack = false; // 공격하는 채로 서 있으면 몸이 저절로 상대에게 걸어간다
}

/** 비켜나거나 물러날 때는 길을 찾지 않고 곧장 걷는다. 그 앞이 바위나 싸움터 끝이면 가장 덜 꺾이는 트인 쪽으로 돈다 (포탑 아래에서 바위를 밀며 서 있지 않게) */
function skirt(a: ArenaState, h: HeroSt): void {
  const u = bodyOf(a, h), nav = navOf(ARENA_MISSION), l = Math.hypot(h.move.x, h.move.y); if (!u || !nav || l < 0.08) return;
  const shut = (g: number) => { for (const d of [14, 34]) { const p = { x: u.pos.x + Math.cos(g) * d, y: u.pos.y + Math.sin(g) * d }; if (p.x < 30 || p.y < 40 || p.x > MAP_W - 30 || p.y > MAP_H - 40 || blockedAt(nav, p)) return true; } return false; };
  const g = Math.atan2(h.move.y, h.move.x); if (!shut(g)) return;
  // 한번 돌기로 한 쪽으로 끝까지 돈다 (위로 한 번 아래로 한 번 번갈아 떨지 않게)
  const br = h.brain, t = a.b.time, on = br.skirt && t - br.skirt.at < 1.2 ? br.skirt.s : 0, turn = (s: number) => { for (let k = 1; k <= 6; k++) if (!shut(g + s * k * Math.PI / 8)) return k; return 99; };
  const p = turn(1), q = turn(-1), s = on && (on > 0 ? p : q) < 99 ? on : p === q ? (br.strafe > 0 ? 1 : -1) : p < q ? 1 : -1, k = s > 0 ? p : q; if (k > 6) return;
  br.skirt = { s, at: t }; h.move = { x: Math.cos(g + s * k * Math.PI / 8) * l, y: Math.sin(g + s * k * Math.PI / 8) * l };
}

export function think(a: ArenaState, h: HeroSt): void {
  const last = h.brain.think; calm = led = false; decide(a, h); if (h.brain.think !== last) { steady(a, h); if (!led) skirt(a, h); }
  // 하겐: 훈장이 있으면 싸움이 붙었거나 병사들과 함께 밀 때 곧바로 단다
  if (h.def.key === 'hagen' && h.muster.medals && a.b.time >= h.brain.castAt && canCast(a, h, 2)) {
    const u = bodyOf(a, h)!, close = (r: number) => a.heroes.some((f) => { const v = f.side !== h.side ? bodyOf(a, f) : null; return !!v && seen(a, h.side, v) && dist(v.pos, u.pos) < r; });
    const l = a.b.units.filter((m) => m.side === h.side && m.hp > 0 && soldier(kindOf(a, m)) && kindOf(a, m) !== 'larva' && kindOf(a, m) !== 'wraith' && dist(m.pos, u.pos) < AWARD.far).length;
    if (close(330) || l > 2 && h.attack && (h.muster.medals > 1 || close(620))) cast(a, h, 2, u.pos);
  }
  if (a.tows.length || h.def.key === 'tarae') steerTow(a, h, skillOf(a, h));
  if (h.def.key === 'mos') steerFront(a, h, skillOf(a, h).team);
  if (h.def.key === 'dor') steerRow(a, h);
  if (h.def.key === 'rahun') steerSurge(a, h);
  if (h.def.key === 'irma') steerBolt(a, h);
  if (h.def.key === 'meridia') turnHand(a, h); else if (h.def.key === 'nubi') sendMail(a, h);
  // 비아토르: 세워 둔 이정표가 가까우면 마저 걸어가 닿는다
  if (h.def.key !== 'viator') return; const u = bodyOf(a, h), p = u && postOf(a, h); if (!u || !p) return;
  const l = dist(p.pos, u.pos); if (l > 12 && l < 280) h.move = { x: (p.pos.x - u.pos.x) / l, y: (p.pos.y - u.pos.y) / l };
}
/**
 * 다쳐서 물러나던 길에 체력이 이만큼(hp) 돌아왔으면 귀환을 그만두고 싸움터로 돌아선다.
 * 쉼터가 이보다(far) 가깝거나, 귀환이 이보다(left초) 적게 남았거나, 살 돈이 이만큼(gold) 모였으면 마저 돌아가 채우고 사는 편이 낫다. calm: 마지막으로 맞고 지난 시간(초) · post: 본진이 위태로우면 이만큼만 차도 나선다
 */
export const WELL = { hp: 0.7, post: 0.6, far: 700, left: 2, gold: 900, calm: 1 };
/** 체력이 이 아래이고 이 시간(초) 안에 맞았으면 곧 쓰러질 수 있다: 궁극기를 더 좋은 때까지 아껴 둘 까닭이 없다 */
export const SINK = { hp: 0.5, hurt: 1.5 };
const sinking = (a: ArenaState, h: HeroSt, u: UnitState): boolean => u.hp < u.stats.maxHp * SINK.hp && a.b.time - h.lastHurt < SINK.hurt;
function decide(a: ArenaState, h: HeroSt): void {
  const u = bodyOf(a, h), b = a.b, br = h.brain, K = skillOf(a, h);
  if (!u) return;
  if (b.time < br.think) return;
  br.think = b.time + K.think * (0.8 + rand(b) * 0.4);
  if (rand(b) < 0.12) br.strafe = -br.strafe;
  h.attack = false; h.focus = null; h.move = { x: 0, y: 0 };
  if (atFountain(a, h)) { autoBuy(a, h); br.shop = false; }
  if (drifting(a, h)) { const v = sentencedBy(a, h) ?? [...preyOf(a, h.side)].filter((t) => heroOf(a, t) && !guarded(a, t) && seen(a, h.side, t)).sort((p, q) => d2(p.pos, u.pos) - d2(q.pos, u.pos))[0], l = v ? dist(v.pos, u.pos) : 0; if (v && l > 90) h.move = { x: (v.pos.x - u.pos.x) / l, y: (v.pos.y - u.pos.y) / l }; return; } // 제네시스: 떠서 적 쪽으로
  if (stunned(a, u) || feared(a, u) || taunted(a, u) || inSky(a, u) || b.time < h.holdUntil) return;

  if (MAP.roads.length > 1 && b.time >= br.roadAt) { br.roadAt = b.time + 4 + rand(b) * 3; br.road = pickRoad(a, h); }
  // 싸움에 이겨 적이 비었으면 모두 같은 건물로 몰아친다 (mates.ts)
  const press = pressing(a, h, K.team) && u.hp > u.stats.maxHp * 0.4, prize = press ? pressAt(a, h.side) : null; if (press && orderFor(a, h)?.kind !== 'push') br.road = pressRoad(a, prize, br.road);
  const road = MAP.roads.length > 1 ? br.road : 0, mid = a.gate ? gateMid(a, h, u.pos.x) ?? laneY(road, u.pos.x) : laneY(road, u.pos.x);

  const side = h.side, dir = dirOf(side), foeSide = other(side), hp = u.hp / u.stats.maxHp;
  const home = CORE_POS[side], rest = HAVEN_POS[side];
  let wary = false; // 싸우러 가는 길이 아니면 적 포탑의 사거리를 가로지르지 않고 둘레로 돌아간다
  const go = (to: Vec2, stop = 12) => {
    led = true;
    // 바위가 가로막으면 길을 찾아 돌아간다. 멈출지는 마지막 자리로만 정한다 (꺾이는 점에서 멈추면 바위 곁에 하염없이 선다)
    const nav = navOf(ARENA_MISSION), p = nav && !clearLine(nav, u.pos, to) ? findPath(nav, u.pos, to)?.find((v) => dist(v, u.pos) > 24) ?? to : to;
    const l = dist(u.pos, p), end = dist(u.pos, to); if (end < stop || l < 1) { h.move = { x: 0, y: 0 }; return; }
    // 다음에 생각할 때까지 걸을 길보다 가까우면 그만큼만 천천히: 지나쳤다가 되돌아오기를 되풀이하지 않는다
    const k = p === to ? Math.max(0.2, Math.min(1, end / Math.max(1, u.stats.moveSpeed * rushMul(a, h) * (br.think - b.time)))) : 1; h.move = { x: (p.x - u.pos.x) / l * k, y: (p.y - u.pos.y) / l * k };
    if (!wary) return; const next = { x: u.pos.x + h.move.x * 36, y: u.pos.y + h.move.y * 36 }, t = enemyTowerAt(a, h, next); if (!t || shielded(a, h, t) || dist(t.pos, next) >= dist(t.pos, u.pos)) return;
    if (enemyTowerAt(a, h, to) === t) { h.move = { x: 0, y: 0 }; return; } // 닿을 곳이 그 포탑 아래면 문턱에서 멈춘다
    const x = u.pos.x - t.pos.x, y = u.pos.y - t.pos.y, r = Math.hypot(x, y) || 1, s = h.move.x * -y + h.move.y * x >= 0 ? 1 : -1; led = false; h.move = { x: -y / r * s, y: x / r * s };
  };
  const away = (p: Vec2, home = 0.6) => {
    let x = u.pos.x - p.x, y = u.pos.y - p.y; const l = Math.hypot(x, y) || 1;
    x = x / l - dir * home; y = y / l + (mid - u.pos.y) / 600; const m = Math.hypot(x, y) || 1;
    h.move = { x: x / m, y: y / m };
  };

  const foes: Array<{ h: HeroSt; u: UnitState; d: number }> = [], pals: Array<{ h: HeroSt; u: UnitState; d: number }> = [];
  for (const x of a.heroes) {
    const o = bodyOf(a, x); if (!o || x === h || inSky(a, o) || gone(a, o)) continue;
    if (x.side !== side && (!seen(a, side, o) || trespass(side, o.pos) && dist(o.pos, u.pos) > 420)) continue; // 안 보이는 적은 모른다. 쉼터 안으로 멀리 물러난 적은 쫓지 않는다
    (x.side === side ? pals : foes).push({ h: x, u: o, d: dist(o.pos, u.pos) });
  }
  foes.sort((p, q) => p.d - q.d);
  const near = foes.filter((f) => f.d < 560);
  const danger = near.reduce((s, f) => s + might(f.h, f.u), 0);
  const solo = (aider(h) && !pals.some((p) => p.d < 480) ? ALONE : 1) * timid(h, pals.filter((p) => p.d < 480).length);
  const power = might(h, u) * solo + pals.filter((p) => p.d < 480).reduce((s, p) => s + might(p.h, p.u), 0);
  const tower = enemyTowerAt(a, h, u.pos, 20);

  // 물건을 사러 돌아가려는데 곁에서 싸움이 붙었으면 그만두고 간다
  if (br.shop && br.mode === 'retreat' && hp > 0.6 && h.gold < MATES.rich && !atFountain(a, h) && rescue(a, h, u, K.team)) { br.shop = false; br.mode = 'lane'; h.recallAt = 0; }
  // 다쳐서 물러나던 길에 체력이 넉넉히 돌아왔고 둘레가 이길 만하면 돌아선다
  if (br.mode === 'retreat' && !br.shop && hp > WELL.hp && h.gold < WELL.gold && dist(u.pos, rest) > WELL.far && !(h.recallAt && h.recallAt - b.time < WELL.left) && b.time - h.lastHurt > WELL.calm && danger < power * 0.9 && !tower) { br.mode = 'lane'; h.recallAt = 0; }
  // 본진이 위태로우면 하던 일을 두고 지키러 간다 (defend.ts). 내가 보낸 신호를 따르는 중이면 그쪽이 먼저다
  const post = orderFor(a, h) ? null : defend(a, h, u, K.team); if (post) { br.post = b.time; br.hunt = null; if (br.mode === 'retreat' && hp > WELL.post && (br.shop || atFountain(a, h) || post.end < DEFEND.last)) { br.mode = 'lane'; br.shop = false; } }
  // 귀환하는 중: 적이 다가오지 않으면 기다린다
  if (h.recallAt) { if (!near.length) return; h.recallAt = 0; }

  // 공성 모드: 물러나거나 적이 코앞에 붙거나 칠 것이 없으면 푼다
  if (sieged(a, h) && canCast(a, h, 1)) { const far = u.stats.attackRange + 40; if (br.mode === 'retreat' || hp < 0.45 || near[0] && near[0].d < (hp < 0.7 ? 170 : 130) || near.filter((e) => e.d < 260).length > 1 || ![...living(a, foeSide)].some((e) => dist(e.pos, u.pos) < far + e.radius && !guarded(a, e)) && !(a.cores[foeSide].hp > 0 && dist(a.cores[foeSide].pos, u.pos) < far + a.cores[foeSide].radius)) cast(a, h, 1, u.pos); }
  // 미로: 뛰어든 자리가 위험하면 떠난 자리로 돌아간다
  if (h.fold && b.time > h.fold.at + FOLD.wait && canCast(a, h, 2) && (hp < 0.45 || danger > power * 1.3) && h.fold.x * dir < u.pos.x * dir) { cast(a, h, 2, u.pos); return; }

  // 베일: 다쳤거나 밀리면 관문으로 돌아간다. 관문이 더 위험한 자리면 돌아가지 않는다
  const gate = gateOpen(a, h) ? h.post.gate! : null, safer = !!gate && !near.some((f) => dist(f.u.pos, gate) < 170) && !enemyTowerAt(a, h, gate, 0) && (!near.length || dist(near[0].u.pos, gate) > near[0].d + 60);
  if (gate && safer && canCast(a, h, 2) && b.time - gate.at > 0.7 && (hp < 0.6 && b.time - h.lastHurt < 1.5 || danger > power * 1.3 || !near.some((f) => f.d < 320 && f.u.hp / f.u.stats.maxHp < 0.5) && b.time > gate.until - 0.8 && danger > power)) { cast(a, h, 2, u.pos); return; }

  // 리엔: 다쳤거나 밀리면 분신이 선 자리로 옮겨 가고, 분신 곁의 약한 적은 바꿔 서서 끝낸다
  if (canSwap(a, h) && canCast(a, h, 2)) {
    const d = doubleOf(a, h)!, reach = dist(d.pos, u.pos) < DOUBLE.reach, calmer = reach && dist(d.pos, u.pos) > 60 && !near.some((f) => dist(f.u.pos, d.pos) < 170) && !enemyTowerAt(a, h, d.pos, 0) && (!near.length || dist(near[0].u.pos, d.pos) > near[0].d + 50);
    const weakBy = reach && hp > 0.45 && !enemyTowerAt(a, h, d.pos, 0) && foes.some((f) => f.u.hp / f.u.stats.maxHp < 0.35 && dist(f.u.pos, d.pos) < u.stats.attackRange && f.d > u.stats.attackRange + 50) && foes.filter((f) => dist(f.u.pos, d.pos) < 260).length < 2;
    if (calmer && (hp < 0.6 && b.time - h.lastHurt < 1.5 || danger > power * 1.3) || weakBy) { cast(a, h, 2, u.pos); return; }
  }

  // 시구르: 돌아올 길에 적 영웅이나 병사 셋이 걸치면, 또는 맨주먹으로 붙었으면 도끼를 되부른다
  if (canRecall(a, h) && canCast(a, h, 0)) {
    const x = planted(a, h)!, on = (m: UnitState) => segD2(m.pos, x.pos, u.pos) < (AXE.wide + m.radius) ** 2, mob = b.units.filter((m) => m.side !== side && m.hp > 0 && soldier(kindOf(a, m)) && on(m)).length;
    if (foes.some((f) => on(f.u)) || mob > 2 || b.time > x.at + 1.4 && near[0] && near[0].d < 130 || hp < 0.35) cast(a, h, 0, u.pos);
  }

  // 나디르: 띄운 적을 곁의 다른 적 위로, 없으면 우리 편 쪽으로 던진다. 다쳐서 쫓기면 멀리 내던진다. 떨어지기 직전까지 띄워 두었다가 던진다: 그만큼 오래 묶이고, 그사이 짓누르기가 더 아프다
  if (canThrow(a, h) && canCast(a, h, 0) && liftOf(a, h)!.until - b.time < Math.max(0.3, K.think * 1.3)) {
    const L = liftOf(a, h)!, far = (p: Vec2) => dist(p, L.pos), hit = foes.filter((f) => !L.uids.includes(f.u.uid) && far(f.u.pos) < LIFT.far + LIFT.land * 0.5).sort((p, q) => far(p.u.pos) - far(q.u.pos))[0], mate = pals.filter((f) => far(f.u.pos) < 700).sort((p, q) => far(p.u.pos) - far(q.u.pos))[0];
    const l = far(u.pos) || 1, flee = hp < 0.4 && l < 280;
    cast(a, h, 0, flee ? { x: L.pos.x + (L.pos.x - u.pos.x) / l * LIFT.far, y: L.pos.y + (L.pos.y - u.pos.y) / l * LIFT.far } : hit ? hit.u.pos : mate ? mate.u.pos : { x: L.pos.x + (u.pos.x - L.pos.x) * 0.45, y: L.pos.y + (u.pos.y - L.pos.y) * 0.45 });
  }

  // 벨켄: 화구에 적이 들었으면 터뜨린다. 가득 찼거나, 곧 빠져나가거나, 곧 꺼지거나, 쫓기거나, 그걸로 끝낼 만하면 바로
  if (canBlow(a, h) && canCast(a, h, 0)) {
    for (const p of ripeOf(a, h).sort((x, y) => y.press - x.press)) {
      const r = blowR(p), men = foes.filter((f) => dist(f.u.pos, p.pos) < r - 4), mob = b.units.filter((m) => m.side !== side && m.hp > 0 && (soldier(kindOf(a, m)) || kindOf(a, m) === 'beast' && h.brain.hunt !== null) && dist(m.pos, p.pos) < r).length;
      const slip = men.some((f) => { const l = dist(f.u.pos, p.pos), q = { x: f.u.pos.x + f.u.vel.x * 0.45, y: f.u.pos.y + f.u.vel.y * 0.45 }; return l > r * 0.45 && dist(q, p.pos) > r * 0.92; }), last = p.until - b.time < 0.8;
      if (!(p.press >= 1 ? men.length || mob > 1 : last ? men.length || mob : men.length && (p.press > 0.55 && slip || hp < 0.35 || men.some((f) => f.u.hp < 110 * p.press + 12 * h.level) || men.length > 1 && p.press > 0.75))) continue;
      if (cast(a, h, 0, p.pos)) break;
    }
  }

  if (a.bounds.length && trapped(a, h, u, near, hp)) return;
  /* 1. 물러남: 체력이 바닥이거나, 다쳤는데 수가 밀릴 때. 샘에서 거의 다 차야 다시 나간다 */
  const finish = near.find((f) => f.d < 260 && f.u.hp < 160 + 30 * h.level && hp > 0.2);
  if (br.mode === 'retreat' && br.shop && hp > 0.45 && orderFor(a, h)) { br.shop = false; br.mode = 'lane'; } // 물건을 사러 가다가도 신호를 받으면 그만둔다
  if (br.mode === 'retreat') { if (hp > 0.88 && !br.shop) br.mode = 'lane'; }
  else if (!finish && !(a.gate && dauntless(a, h)) && (hp < 0.24 + early(h) || (hp < 0.4 + early(h) && danger > power * 1.2))) br.mode = 'retreat';
  // 쉼터까지 쫓아온 적 앞에서는 맞는 동안 체력이 차지 않으므로 가만히 서 있지 않고 맞선다
  const cornered = atFountain(a, h) && !resting(a, h) && near.some((f) => f.d < 340);
  if (br.mode === 'retreat' && !cornered) {
    if (atFountain(a, h)) { go({ x: rest.x, y: rest.y + (h.id % 3 - 1) * 55 }, 20); return; }
    const chaser = near[0];
    if (!chaser && !tower && dist(u.pos, rest) > 700 && b.time - h.lastHurt > 2 && recall(a, h)) return;
    if (chaser && chaser.d < 300) {
      // 쫓기면 뛰어서 벗어나거나 묶는다
      const esc = h.def.skills.findIndex((s, i) => !(s.id === 'foldway' && h.fold && h.fold.x * dir > u.pos.x * dir) && !(s.id === 'phasegate' && gate && !safer) && (s.use === 'dash' || s.use === 'hide' || s.use === 'path' || s.id === 'shed') && canCast(a, h, i)); // 뛰거나, 숨거나, 달아날 길을 깐다
      if (esc >= 0 && canCast(a, h, esc)) cast(a, h, esc, h.def.skills[esc].id === 'tunnel' && wayHome(a, h, u) || { x: u.pos.x - dir * 300, y: u.pos.y + (mid - u.pos.y) * 0.3 });
      else useSkills(a, h, u, near, true);
    } else if (chaser && canCast(a, h, 3) && sinking(a, h, u)) useSkills(a, h, u, near, true); // 멀리서 쏘며 쫓아오는 적에게도 궁극기는 쓰고 물러난다
    // 멀리서는 길을 따라 물러나다가 본진 앞에서 쉼터로 꺾는다
    if (u.pos.x * dir > (home.x + dir * 500) * dir) go({ x: home.x + dir * 420, y: laneY(road, home.x + dir * 420) + (h.id % 3 - 1) * 40 }); else go(rest);
    return;
  }

  /* 2. 바닥 예고 피하기: 볼 때마다가 아니라 효과마다 한 번 주사위를 굴린 셈 */
  for (const e of b.effects) {
    if (e.side === side || e.done) continue;
    const k = e.effect;
    const r = k.kind === 'damageArea' || k.kind === 'starHammer' || k.kind === 'snowDrift' ? k.radius : k.kind === 'zone' ? k.radius : 0;
    if (r > 0 && d2(e.pos, u.pos) < (r + u.radius) ** 2) {
      if (k.kind === 'zone' && h.def.melee && hp > 0.5 && !k.spin) continue;
      if ((e.id * 7 + h.id * 13) % 10 < K.dodge) {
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

  // 태양과 포자 구름, 헬리아의 광선도 비킨다
  for (const g of a.glades) {
    if (g.side === side || g.kind === 'lens' || d2(g.pos, u.pos) >= (g.r + u.radius) ** 2 || g.kind === 'mist' && h.def.melee && hp > 0.5 || (g.id * 7 + h.id * 13) % 10 >= K.dodge) continue;
    const ang = dist(g.pos, u.pos) < 6 ? br.strafe * Math.PI / 2 : Math.atan2(u.pos.y - g.pos.y, u.pos.x - g.pos.x); h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 눈보라·기름·용광로·불기둥, 떨어질 얼음 창과 빛의 판
  for (const e of a.elems) {
    if (e.side === side || e.lit && e.kind !== 'storm' || e.kind === 'light' || e.kind === 'verdict' || e.kind === 'burst' || (e.kind === 'smelter' || e.kind === 'trail' || e.kind === 'oil') && h.def.melee && hp > 0.5 || (e.id * 7 + h.id * 13) % 10 >= K.dodge) continue;
    if (d2(e.pos, u.pos) >= (e.r + u.radius + (e.kind === 'storm' ? 50 : 6)) ** 2) continue;
    const ang = dist(e.pos, u.pos) < 6 ? br.strafe * Math.PI / 2 : Math.atan2(u.pos.y - e.pos.y, u.pos.x - e.pos.x); h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 떨어질 포탄, 접히는 자리, 찢어진 균열
  for (const p of a.posts) {
    if (p.side === side || p.gone || b.time >= p.until || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue;
    if (p.kind === 'rift') { const w = riftWide(a, p) + u.radius + 8; if (riftGap(p, u.pos) > w) continue; const cx = Math.cos(p.dir), cy = Math.sin(p.dir), s = (u.pos.y - p.pos.y) * cx - (u.pos.x - p.pos.x) * cy >= 0 ? 1 : -1; h.move = { x: -cy * s, y: cx * s }; useSkills(a, h, u, near, false); return; }
    if (p.kind !== 'rain' && p.kind !== 'shell' && p.kind !== 'fold' && p.kind !== 'big' || d2(p.pos, u.pos) >= (p.r + u.radius + 8) ** 2) continue;
    const ang = dist(p.pos, u.pos) < 6 ? br.strafe * Math.PI / 2 : Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x); h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 산성 비와 군집 폭풍, 솟을 둥지, 밀고 나올 격벽
  for (const p of a.hatch) {
    if (p.side === side || p.gone || b.time >= p.until || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; let from: Vec2 | null = null;
    if (p.kind === 'wall') { const [f, l] = wallAt(p, u.pos); if (p.until - b.time < 0.9 && f > -WALL.thick - 20 && f < 210 && Math.abs(l) < p.r + u.radius) from = { x: u.pos.x - Math.cos(p.dir) * 40, y: u.pos.y - Math.sin(p.dir) * 40 }; }
    else if ((p.kind === 'acid' || p.kind === 'birth' || p.kind === 'storm' && !(h.def.melee && hp > 0.5) || p.kind === 'hold' && p.until - b.time < 1.1) && d2(p.pos, u.pos) < (p.r + u.radius + 8) ** 2) from = p.pos;
    if (!from) continue; const ang = dist(from, u.pos) < 6 ? br.strafe * Math.PI / 2 : Math.atan2(u.pos.y - from.y, u.pos.x - from.x); h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 통곡과 포자, 쏟아지는 고철, 일어설 거인. 행렬은 옆으로 비켜난다
  for (const p of a.relics) {
    if (p.side === side || p.gone || b.time >= p.until || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; let ang: number | null = null;
    if (p.kind === 'march') { const cx = Math.cos(p.dir), cy = Math.sin(p.dir), x = u.pos.x - p.from.x, y = u.pos.y - p.from.y, al = x * cx + y * cy, off = y * cx - x * cy, half = 75 + u.radius + 14; if (al < -60 || al > p.r + 30 || Math.abs(off) > half || al < (p.pos.x - p.from.x) * cx + (p.pos.y - p.from.y) * cy - MARCHING.length / 2 - 30) continue; ang = p.dir + (off >= 0 ? 1 : -1) * Math.PI / 2; }
    else if ((p.kind === 'wail' || p.kind === 'nade' || p.kind === 'junk' || p.kind === 'titan' || p.kind === 'storm' && !(h.def.melee && hp > 0.5)) && d2(p.pos, u.pos) < (p.r + u.radius + 8) ** 2) ang = dist(p.pos, u.pos) < 6 ? br.strafe * Math.PI / 2 : Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x);
    if (ang === null) continue; h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 솟을 빙하와 닫힐 성소, 물줄기와 샘과 소용돌이, 자기장과 떨어지는 고철, 뒤집힐 자석. 얼음 성벽에는 붙어 서지 않는다
  for (const p of a.tides) {
    if (p.side === side || p.gone || b.time >= p.until || (p.id * 7 + h.id * 13) % 10 >= K.dodge && p.kind !== 'rampart') continue; let ang: number | null = null; const out = () => (dist(p.pos, u.pos) < 6 ? br.strafe * Math.PI / 2 : Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x));
    if (p.kind === 'jet') { if (soaked(p, u.pos, 40 + u.radius)) ang = p.dir + ((u.pos.y - p.pos.y) * Math.cos(p.dir) - (u.pos.x - p.pos.x) * Math.sin(p.dir) >= 0 ? 1 : -1) * Math.PI / 2; }
    else if (p.kind === 'rampart') { if (d2(p.pos, u.pos) < (p.r + u.radius + 26) ** 2) ang = out(); }
    else if ((p.kind === 'jail' && b.time < p.at || p.kind === 'sanctum' && p.until - b.time < 1.2 || p.kind === 'spring' && !(h.def.melee && hp > 0.6) || p.kind === 'whirl' || p.kind === 'pole' || p.kind === 'lumps' || p.kind === 'field' && !(h.def.melee && hp > 0.6)) && d2(p.pos, u.pos) < (p.r + u.radius + 8) ** 2) ang = out();
    if (ang === null) continue; h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 함선의 포탄이 떨어질 자리와 메아리가 울릴 자리
  for (const p of a.orbits) {
    if (p.side === side || p.gone || b.time >= p.until || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue;
    if (!(p.kind === 'salvo' || p.kind === 'shock' || p.kind === 'guns' || p.kind === 'burst' || p.kind === 'shroud' && !(h.def.melee && hp > 0.6)) || d2(p.pos, u.pos) >= (p.r + u.radius + 8) ** 2) continue;
    const ang = dist(p.pos, u.pos) < 6 ? br.strafe * Math.PI / 2 : Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x); h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 올가미와 던진 탈, 겨누는 선, 쓰러질 나무, 정오의 총구와 놀이판
  for (const p of a.roves) {
    if (p.side === side || p.gone || b.time >= p.until || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeRove(a, h, u, p, hp); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 내리칠 지팡이와 떠오를 자리, 짓누를 자리, 행렬이 지나는 길과 뒤집히는 하늘
  for (const p of a.treks) {
    if (p.side === side || p.gone || b.time >= p.until || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeTrek(a, h, u, p, hp); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 차오른 화구와 떨어질 돌, 솟을 화산, 자장가와 밤
  for (const p of a.vigils) {
    if (p.side === side || !lasting(a, p) || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeVigil(a, h, u, p, hp); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 떨어질 포탄과 고드름, 뛰어들 자리, 펼쳐질 장막과 쓸어 오는 불빛, 닫히는 밤
  for (const p of a.musters) {
    if (p.side === side || !laid(a, p) || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeMuster(a, h, u, p, hp); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 도는 볕과 차례로 치는 정오, 떨어질 볕과 소포, 재채기 가루, 내리는 답장, 머무는 홀씨 떼
  for (const p of a.errands) {
    if (p.side === side || !running(a, p) || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeErrand(a, h, u, p, hp); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 베스페르의 지는 해와 돌진, 곧 터질 빛
  for (const p of a.dusks) {
    if (p.side === side || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeDusk(a, h, u, p, hp); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 타래가 돌리는 쇠뭉치와 박을 말뚝, 줄이 나갈 자리
  for (const p of a.tows) {
    if (p.side === side || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeTow(a, h, u, p); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 칼릭스의 돌판이 떨어질 자리와 빛기둥, 날아오는 글자 띠
  for (const p of a.annals) {
    if (p.side === side || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeAnnal(a, h, u, p); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 모스의 바위가 떨어질 자리와 도발이 퍼질 자리, 「모두의 앞에」가 끝나며 터질 둘레
  for (const p of a.fronts) {
    if (p.side === side || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeFront(a, h, u, p); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 이르마의 벼락이 떨어질 표시와 터질 피뢰침
  for (const p of a.bolts) {
    if (p.side === side || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeBolt(a, h, u, p); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 도르가 구를 땅과 솟을 이랑, 밀고 오는 줄과 성문
  for (const p of a.rows) {
    if (p.side === side || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeRow(a, h, u, p); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 라훈의 창이 날아올 길과 남은 번개, 멈추면 터질 질주, 벼락이 오가는 자리
  for (const p of a.surges) {
    if (p.side === side || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeSurge(a, h, u, p); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 타마르의 작살이 쏟아질 자리와 회오리, 다가오는 폭풍 벽
  for (const p of a.gusts) {
    if (p.side === side || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeGust(a, h, u, p); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 도하의 창과 내리찍을 자리, 고인 산
  for (const p of a.hunts) {
    if (p.side === side || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeHunt(a, h, u, p, hp); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 아레의 선·돌·미는 벽·둥근 벽
  for (const p of a.bounds) {
    if (p.side === side || !bounded(a, p) || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeBound(a, h, u, p, hp); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  for (const o of a.heroes) {
    const f = o.side !== side ? o.errand.flock : null; if (!f || f.mode !== 'stay' || f.uid !== null || h.def.melee && hp > 0.5 || (o.id * 7 + h.id * 13 + Math.floor(f.until)) % 10 >= K.dodge || dist(f, u.pos) > FLOCK.r + u.radius + 6) continue;
    const ang = Math.atan2(u.pos.y - f.y, u.pos.x - f.x); h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  // 떨어질 별과 주사위, 던져진 폭탄과 동전, 이어진 별자리와 북극성
  for (const p of a.fates) {
    if (p.side === side || !hung(a, p) || (p.id * 7 + h.id * 13) % 10 >= K.dodge) continue; const ang = dodgeFate(a, h, u, p, hp); if (ang === null) continue;
    h.move = { x: Math.cos(ang), y: Math.sin(ang) }; useSkills(a, h, u, near, false); return;
  }
  for (const f of foes) {
    const r = f.h.dread.ray; if (!r || (f.h.id * 7 + h.id * 13 + Math.floor(r.at)) % 10 >= K.dodge) continue;
    const cx = Math.cos(r.dir), cy = Math.sin(r.dir), rx = u.pos.x - f.u.pos.x, ry = u.pos.y - f.u.pos.y, al = rx * cx + ry * cy, off = ry * cx - rx * cy;
    if (al > 0 && al < r.len + 20 && Math.abs(off) < r.w / 2 + u.radius + 30) { const s = off >= 0 ? 1 : -1; h.move = { x: -cy * s, y: cx * s }; return; }
  }

  calm = true;
  /* 3. 적 포탑 아래에 홀로 있으면 나온다. 적이 모두 비었고 짝이 있으면 병사 없이도 친다 */
  const dive = !!prize && canDive(a, h, u, prize, K.team) && (!tower || tower === prize);
  if (tower && !dive && !(finish && hp > 0.55) && (!shielded(a, h, tower) || (tower.targetUid === h.uid && hp < 0.8))) { away(tower.pos, 1.2); return; }

  /* 3-1. 내가 보낸 신호 */
  if (obey(a, h, u, near, go)) return;
  const pushing = orderFor(a, h)?.kind === 'push';
  if (a.gate && gateLead(a, h, u, near, go)) { useSkills(a, h, u, near, false); return; }

  /* 3-1-1. 본진을 지키러 간다: 걷기보다 귀환이 빠르면 귀환하고, 다 와서는 건물 앞에 서서 다가온 적을 친다 */
  const gap = post ? dist(post.at.pos, u.pos) : 0;
  if (post && gap > DEFEND.here && !near.some((f) => f.d < 260)) {
    const w = wayBack(a, h, u, post.at.pos); if (!near.length && !tower && w.port + DEFEND.port < w.walk && recall(a, h)) return;
    useSkills(a, h, u, near, false); go(standAt(h, post)); return;
  }

  /* 3-2. 홀로 있는데 적 여럿이 몰려온다: 다치기 전에 우리 포탑 앞으로 뛴다 */
  const told = orderFor(a, h), free = !told && gap <= DEFEND.here && hp > 0.45 && !near.some((f) => f.d < 330); // 신호를 따르는 중이면 그쪽이 먼저다
  // 도우러 나섰거나 몸을 사리기로 했으면 잠깐은 그 마음을 지킨다 (보였다 안 보였다 하는 적 하나에 갈팡질팡하지 않는다)
  let aid = free ? rescue(a, h, u, K.team) : null; if (aid) br.aid = { ...aid, at: b.time }; else if (free && br.aid && b.time - br.aid.at < MATES.keep && dist(br.aid, u.pos) > 120) aid = br.aid;
  if (aid && post && dist(aid, post.at.pos) > DEFEND.here) aid = null; // 지키는 중에는 건물 둘레의 싸움만 거든다
  let hold = told || aid || post ? null : holdLine(a, h, u, road, K.team); if (hold !== null) br.held = { x: hold, road, at: b.time }; else if (!told && !aid && !post && !press && br.held && br.held.road === road && b.time - br.held.at < MATES.keep) hold = br.held.x;
  if (hold !== null && !finish && u.pos.x * dir > hold + 60 && foes.reduce((s, f) => s + (f.d < MATES.gang ? might(f.h, f.u) : 0), 0) > power * (b.time - (br.ran ?? -9) < 1 ? 1 : 1.3)) {
    br.ran = b.time;
    useSkills(a, h, u, near, !!near[0] && near[0].d < 260); go({ x: hold * dir, y: laneY(road, hold * dir) + (h.id % 3 - 1) * 40 }); return;
  }

  /* 4. 싸움: 이길 만하고, 적 포탑 아래로 끌려가지 않을 때 */
  const okAt = (p: Vec2) => { const t = enemyTowerAt(a, h, p, -20); return !t || shielded(a, h, t); };
  // 적이 제 포탑 아래에 있어도, 내 사거리 끝에서 치면 포탑이 닿지 않는 자리인가 (멀리서 치는 영웅)
  const edge = (t: UnitState): Vec2 | null => { const d = dist(t.pos, u.pos) || 1, k = Math.max(0, d - (u.stats.attackRange + t.radius + u.radius - 8)) / d, p = { x: u.pos.x + (t.pos.x - u.pos.x) * k, y: u.pos.y + (t.pos.y - u.pos.y) * k }; return enemyTowerAt(a, h, p, u.radius + 14) ? null : p; };
  // 손발이 맞을수록 우리 편이 이미 노리는 적을 함께 노린다
  const want = (f: { h: HeroSt; u: UnitState; d: number }): number => f.u.hp + f.d * 1.6 - (pals.some((p) => p.d < 700 && p.h.focus === f.u.uid) ? 260 * K.team : 0) - (a.gate ? prized(a, f.h, f.u) : 0) + (okAt(f.u.pos) ? 0 : 200) + (unfallen(a, f.h) ? 900 : 0) - (rodside(a, h, f.u.pos) ? 180 : 0);
  const prey = near.filter((f) => f.d < 430 && (okAt(f.u.pos) || (f === finish && hp > 0.6) || K.team >= MATES.team && !!edge(f.u))).sort((p, q) => want(p) - want(q))[0];
  const brave = power > danger * (vanguard(h) ? 0.82 : 0.78) * K.brave / (pushing ? 1.25 : post ? (post.end < DEFEND.last ? DEFEND.bold : DEFEND.back) : 1) * (b.time - (br.bold ?? -9) < 1 ? 0.95 : 1.05) || !!finish || !!a.gate && dauntless(a, h);
  if (prey) useSkills(a, h, u, near, false);
  if (prey && brave) {
    h.attack = true; h.focus = prey.u.uid; br.bold = b.time;
    const rim = okAt(prey.u.pos) || prey === finish ? null : edge(prey.u); if (rim) { if (near[0].d < 110) away(near[0].u.pos, 0.6); else if (!inReach(u, prey.u)) go(rim, 4); return; } // 포탑 아래의 적은 포탑이 닿지 않는 자리에서만 친다
    const reach = u.stats.attackRange + prey.u.radius + u.radius;
    // 실라: 실에 번개가 흐르는 동안에는 적이 실라 둘레(90)에 들 만큼 다가선다
    if (weaving(a, h) && hp > 0.45 && near.filter((f) => f.d < 320).length <= pals.filter((p) => p.d < 480).length + 1) { if (prey.d > KNOT.near * 0.8) go(prey.u.pos, 4); }
    else if (vanguard(h) || prey.d > reach - 6) { if (prey.d > reach * 0.8) go(prey.u.pos, 4); }
    else {
      // 멀리서 쏘는 영웅은 거리를 벌리며 옆걸음
      const close = near[0], keep = (h.shade ? LAYER.range : h.def.range) > 200 ? 170 : 110;
      if (close.d < keep) away(close.u.pos, 0.35);
      else { const w = Math.atan2(prey.u.pos.y - u.pos.y, prey.u.pos.x - u.pos.x) + Math.PI / 2 * br.strafe; h.move = { x: Math.cos(w) * 0.55, y: Math.sin(w) * 0.55 }; }
    }
    return;
  }
  if (prey && !brave && prey.d < 330) { away(prey.u.pos, 0.9); if (inReach(u, prey.u)) { h.attack = true; h.focus = prey.u.uid; } return; }

  /* 4-0. 지키는 중: 건물을 치는 병사부터 걷어 내고, 없으면 건물 앞을 지킨다 */
  if (post && !aid) {
    const mob = post.mob.filter((m) => okAt(m.pos)).sort((p, q) => dist(p.pos, u.pos) + p.hp * 0.4 - dist(q.pos, u.pos) - q.hp * 0.4)[0];
    if (mob) { h.attack = true; h.focus = mob.uid; if (!inReach(u, mob)) go(mob.pos); else if (!vanguard(h) && dist(mob.pos, u.pos) < 90) away(mob.pos, 0.6); sweep(a, h, u); return; }
    go(standAt(h, post), 40); return;
  }

  /* 4-1. 관문에서 맡은 자리 */
  if (a.gate && gateRest(a, h, u, go)) return;

  /* 4-2. 곁의 우리 영웅이 맞붙었으면 함께 싸우러 간다. 수가 모자란데 홀로면 우리 포탑 앞까지 물러나 기다린다 */
  wary = true;
  if (aid) { go(aid, 40); return; }
  if (hold !== null && u.pos.x * dir > hold + 160) { go({ x: hold * dir, y: laneY(road, hold * dir) + (h.id % 3 - 1) * 60 }); return; }

  /* 5. 건물 치기: 우리 병사가 앞에 있을 때만 */
  if (dive && prize) { h.attack = true; h.focus = prize.uid; if (!inReach(u, prize)) go(prize.pos); return; }
  for (const t of [...towersOf(a, foeSide), a.cores[foeSide]]) {
    if (t.hp <= 0 || guarded(a, t) || dist(t.pos, u.pos) > 480 || !shielded(a, h, t)) continue;
    h.attack = true; h.focus = t.uid;
    if (!inReach(u, t)) go(t.pos);
    return;
  }

  /* 5-1. 별다리 (스텔라 브리지) */
  if (a.skyway && hold === null && skywayPlan(a, h, u, hp, danger > power * 1.25, go)) return;
  /* 5-1. 거울탑 (솔리스 스퀘어). 관문에서는 할 일이 따로 있어 포탑 관문에서만 간다 */
  if (a.mirrors && hold === null && (!a.gate || a.gate.kind === 'siege') && mirrorsPlan(a, h, hp, danger > power * 1.25, go)) return;

  /* 5-2. 가까이에서 밀리는 사람을 도우러 간다 */
  if (hp > 0.5 && !near.length) { const m = troubled(a, h); if (m && dist(m.u.pos, u.pos) < 1100 && !enemyTowerAt(a, h, m.u.pos, 0)) { go({ x: m.u.pos.x - dir * 50, y: m.u.pos.y }, 60); return; } }

  // 적이 모두 비었고 적의 본진이 드러났는데 그 곁이면, 물건도 괴수도 나중이다
  const bare = foes.length === 0 && !guarded(a, a.cores[foeSide]) && a.cores[foeSide].hp > 0 && dist(a.cores[foeSide].pos, u.pos) < 1000 && a.heroes.every((f) => f.side === side || f.uid === null);
  /* 6-0. 살 것(여섯 칸이 찼으면 벼릴 것)이 넉넉하고 둘레가 조용하면 돌아가 산다 */
  if (!near.length && (!press || h.gold > MATES.rich) && !told && a.gate?.kind !== 'giant' && !bare && h.gold > 1300 + (h.id % 3) * 120 && h.items.length < 7 && nextUp(a, h)?.from) { br.mode = 'retreat'; br.shop = true; return; }
  /* 6-1. 괴수 사냥 */
  if (bare && !told) br.hunt = null; else if (hunt(a, h, u, near.length, pals.length, hp, go, hold, near.filter((f) => f.d < CLOSE).length)) return; // 몸을 사리는 동안에는 그 선 너머의 괴수를 두고 간다
  wary = false;

  /* 6. 병사 잡기: 곧 쓰러질 병사부터 */
  let best: UnitState | null = null, score = Infinity;
  for (const m of living(a, foeSide)) {
    const k = kindOf(a, m), weed = k === 'plant'; // 적이 심은 식물도 뽑는다 (병사보다는 나중에)
    if ((!soldier(k) && !weed) || !seen(a, side, m)) continue;
    const dd = dist(m.pos, u.pos); if (dd > (weed ? 300 : 380) || !okAt(m.pos) || hold !== null && m.pos.x * dir > hold + 260) continue;
    const s = dd + m.hp * 0.6 + (weed ? 260 : 0) - (rodside(a, h, m.pos) ? 120 : 0); if (s < score) { score = s; best = m; }
  }
  if (best) {
    h.attack = true; h.focus = best.uid;
    if (!inReach(u, best)) go(best.pos); else if (!vanguard(h) && dist(best.pos, u.pos) < 90) away(best.pos, 0.6);
    sweep(a, h, u);
    return;
  }

  /* 7. 줄 따라가기: 우리 병사 바로 뒤. 병사가 없으면 우리 포탑 앞에서 기다린다 */
  const mine = towersOf(a, side).filter((t) => onRoad(a, t, road)).map((t) => t.pos.x * dir);
  let front = (mine.length ? Math.max(...mine) : home.x * dir) + 90;
  for (const m of a.b.units) if (m.side === side && soldier(kindOf(a, m)) && (a.info.get(m.uid)?.road ?? road) === road && !a.info.get(m.uid)?.march) front = Math.max(front, m.pos.x * dir - (vanguard(h) ? 30 : 110));
  if (hold !== null) front = Math.min(front, hold);
  let gx = front * dir;
  // 병사 없이 적 포탑 앞을 어슬렁거리지 않는다
  for (const t of [...towersOf(a, foeSide), a.cores[foeSide]]) if (t.hp > 0 && onRoad(a, t, road) && !shielded(a, h, t)) { const lim = t.pos.x * dir - t.stats.attackRange - t.radius - 60; if (gx * dir > lim) gx = lim * dir; }
  wary = true;
  const goal = { x: gx, y: Math.max(120, Math.min(MAP_H - 120, laneY(road, gx) + (h.id % 3 - 1) * 95)) };
  // 갈 길이 멀면 선로를 깔고 달린다
  const rail = h.def.skills.findIndex((s) => s.use === 'path');
  if (rail >= 0 && dist(goal, u.pos) > 650 && b.time >= br.castAt && canCast(a, h, rail) && cast(a, h, rail, goal)) br.castAt = b.time + 1;
  // 맞붙기에는 밀리는 적이 앞에 있으면 다가섰다 물러섰다 하지 않고, 떨어져 선 채 옆걸음으로 살핀다
  const foe = near[0]; if (foe && foe.d < STEADY.far && !brave && (goal.x - u.pos.x) * (foe.u.pos.x - u.pos.x) + (goal.y - u.pos.y) * (foe.u.pos.y - u.pos.y) > 0) {
    const l = foe.d || 1, s = br.strafe * STROLL.pace; h.move = { x: -(foe.u.pos.y - u.pos.y) / l * s, y: (foe.u.pos.x - u.pos.x) / l * s }; return;
  }
  // 다 와서 기다리는 동안에는 말뚝처럼 서 있지 않고 둘레를 천천히 거닌다 (가만히 서야 힘이 나는 루엔은 선다)
  const idle = !(foe && foe.d < STEADY.far) && h.def.key !== 'ruen' && dist(goal, u.pos) < STROLL.r + 40, step = idle ? stroll(b.time, h.id) : null, spot = step && { x: goal.x - dir * step.x, y: goal.y + step.y }, nav = navOf(ARENA_MISSION);
  // 거닐 자리가 바위 속이거나 우리 건물에 가로막히면 그냥 선다
  const walled = (p: Vec2) => [...towersOf(a, side), a.cores[side]].some((t) => { const x = p.x - u.pos.x, y = p.y - u.pos.y, k = Math.max(0, Math.min(1, ((t.pos.x - u.pos.x) * x + (t.pos.y - u.pos.y) * y) / (x * x + y * y || 1))); return dist(t.pos, { x: u.pos.x + x * k, y: u.pos.y + y * k }) < t.radius + u.radius + 8; });
  if (!spot || walled(spot) || nav && (blockedAt(nav, spot) || !clearLine(nav, u.pos, spot))) { go(goal, 26); return; } go(spot, 10); h.move = { x: h.move.x * STROLL.pace, y: h.move.y * STROLL.pace };
}
/** 기다리며 거닐기: 이만큼(초)마다 자리를 바꾸고 · 이 둘레 안에서(적 쪽으로는 나서지 않는다) · 이 빠르기로 */
const STROLL = { sec: 3.4, r: 60, pace: 0.45 };
function stroll(t: number, id: number): Vec2 { const n = Math.floor((t + id * 1.3) / STROLL.sec), k = Math.imul(n * 6 + id + 1, 0x9e3779b1) >>> 0; return { x: (k % 97) / 96 * STROLL.r * 0.7, y: ((k >>> 8) % 97 / 48 - 1) * STROLL.r }; }

/** 비켜 갈 쪽 (비킬 것이 아니면 null) */
function dodgeTrek(a: ArenaState, h: HeroSt, u: UnitState, p: Trek, hp: number): number | null {
  const brave = h.def.melee && hp > 0.55;
  if (p.kind === 'road') { if (brave || !onMarch(p, u.pos, u.radius + 14)) return null; return p.dir + ((u.pos.y - p.pos.y) * Math.cos(p.dir) - (u.pos.x - p.pos.x) * Math.sin(p.dir) >= 0 ? 1 : -1) * Math.PI / 2; }
  const hot = (p.kind === 'staff' || p.kind === 'lift' || p.kind === 'press' || p.kind === 'drop') && nearing(a, p) || p.kind === 'flip' && !brave;
  if (!hot || d2(p.pos, u.pos) >= (p.r + u.radius + 8) ** 2) return null;
  return dist(p.pos, u.pos) < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x);
}
function dodgeVigil(a: ArenaState, h: HeroSt, u: UnitState, p: Vigil, hp: number): number | null {
  const brave = h.def.melee && hp > 0.55, out = (c: Vec2) => (dist(c, u.pos) < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(u.pos.y - c.y, u.pos.x - c.x)), inside = (c: Vec2, r: number) => d2(c, u.pos) < (r + u.radius + 8) ** 2;
  // 떨어지는 돌과 용암은 하나하나 비킨다
  for (const f of p.falls) if (!f.hit && f.at - a.b.time < 0.75 && inside(f, f.r)) return out(f);
  const hot = p.kind === 'blow' || p.kind === 'hush' || p.kind === 'stoke' || p.kind === 'mount' && brewing(a, p) ? true : p.kind === 'vent' ? p.press > (brave ? 0.8 : 0.5) : p.kind === 'song' ? !rested(a, u) && !(brave && drowsy(a, u) < 0.3) : p.kind === 'night' ? !rested(a, u) || !brave : false;
  const r = p.kind === 'vent' ? blowR(p) : p.kind === 'mount' ? 120 : p.r; return hot && inside(p.pos, r) ? out(p.pos) : null;
}
function dodgeMuster(a: ArenaState, h: HeroSt, u: UnitState, p: Muster, hp: number): number | null {
  const now = a.b.time, brave = h.def.melee && hp > 0.55, out = (c: Vec2) => (dist(c, u.pos) < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(u.pos.y - c.y, u.pos.x - c.x)), inside = (c: Vec2, r: number) => d2(c, u.pos) < (r + u.radius + 8) ** 2;
  for (const f of p.falls) if (!f.hit && f.at - now < 0.6 && inside(f, f.r)) return out(f);
  if (p.kind === 'charge' || p.kind === 'atten' && !brave) return mustering(a, p) && inside(p.pos, p.kind === 'atten' ? 210 : p.r) ? out(p.pos) : null;
  if (p.kind === 'veil') { // 막 펼쳐질 때만 비켜선다. 펼쳐진 뒤에는 다쳤을 때만 돌아선다
    if (!mustering(a, p) && (brave || hp > 0.6) || segD2(u.pos, p.pos, p.to) >= (VEIL.wide + u.radius + 14) ** 2) return null;
    return p.dir + ((u.pos.x - p.pos.x) * Math.cos(p.dir) + (u.pos.y - p.pos.y) * Math.sin(p.dir) >= 0 ? 0 : Math.PI);
  }
  if (p.kind === 'beam') { const w = Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x) - p.dir, off = Math.atan2(Math.sin(w), Math.cos(w)); return p.uids.includes(u.uid) || !inside(p.pos, p.r) || off < 0 && !mustering(a, p) || Math.abs(off) > BEAM.arc + 0.15 || brave ? null : p.dir + off + Math.PI / 2 * (off > 0.2 ? 1 : -1); }
  // 밤: 닫히기 전이면 가까운 쪽으로 나가고, 닫힌 뒤에는 얼더라도 하늘이 내려앉기 한참 전에 나간다
  if (p.kind !== 'dome' || !inside(p.pos, p.r)) return null; const left = p.until - now; return mustering(a, p) || left > DOME.freeze + 0.8 && !brave ? out(p.pos) : null;
}
function dodgeErrand(a: ArenaState, h: HeroSt, u: UnitState, p: Errand, hp: number): number | null {
  const now = a.b.time, brave = h.def.melee && hp > 0.55, l = dist(p.pos, u.pos), out = l < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x); if (l > p.r + u.radius + 8) return null;
  if (p.kind === 'flare' || p.kind === 'pod') return rising(a, p) || p.kind === 'pod' && hp < 0.5 ? out : null;
  if (p.kind === 'sneeze' || p.kind === 'reply') return brave && !(p.kind === 'reply' && p.until - now < 1.2) ? null : out;
  // 해시계: 볕이 곧 덮칠 때만 비켜선다. 테가 가까우면 밖으로, 아니면 바늘이 지나간 뒤쪽으로
  if (p.kind === 'dial') { const gap = ahead(p.dir, out); return rising(a, p) || brave || gap > 1.1 && gap < Math.PI * 2 - 0.5 ? null : l > p.r * 0.5 ? out : out - Math.PI / 2; }
  // 열두 번의 정오: 차례를 읽는다. 다음 시각이 내 자리면 이미 친 쪽(시계 반대쪽)으로 돌고, 다 치기 전에 밖으로 나간다
  if (p.kind !== 'hours') return null; const next = NOON + p.n * Math.PI / 6, gap = ahead(next - HOURS.half, out), left = p.until - now;
  if (rising(a, p) || left < 1.5 || l > p.r * 0.7) return out; return gap < 1.3 ? out - Math.PI / 2 * 0.8 : out;
}
/** 라엘·리코의 것을 피할 쪽 (없으면 null) */
function dodgeFate(a: ArenaState, h: HeroSt, u: UnitState, p: Fate, hp: number): number | null {
  const now = a.b.time, brave = h.def.melee && hp > 0.55, out = (c: Vec2) => (dist(c, u.pos) < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(u.pos.y - c.y, u.pos.x - c.x)), inside = (c: Vec2, r: number) => d2(c, u.pos) < (r + u.radius + 8) ** 2;
  if (p.kind === 'pole' || p.kind === 'allin') { for (const f of p.falls) if (!f.hit && f.at - now < 0.7 && inside(f, f.r)) return out(f); return p.kind === 'pole' && !brave && inside(p.pos, p.r) ? out(p.pos) : null; }
  if (p.kind === 'play') return p.cards.includes('bomb') && p.n < 2 && inside(p.to, 85) ? out(p.to) : null;
  if (p.kind === 'star') { if (brave || hp > 0.6) return null; const o = a.heroes[p.hero], l = starsOf(a, o); if (l[0] !== p) return null; const s = signs(a, o); return s && inTri(u.pos, s.p, u.radius) ? out({ x: (s.p[0].x + s.p[1].x + s.p[2].x) / 3, y: (s.p[0].y + s.p[1].y + s.p[2].y) / 3 }) : null; }
  return (p.kind === 'fall' || p.kind === 'comet' || p.kind === 'stake') && fated(a, p) && inside(p.pos, p.r) ? out(p.pos) : null;
}
function dodgeGust(a: ArenaState, h: HeroSt, u: UnitState, p: Gust): number | null {
  if (!blowing(a, p)) return null;
  if (p.kind === 'rain' || p.kind === 'twister') { const l = dist(p.pos, u.pos); if (l > p.r + u.radius + 8) return null; return l < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x); }
  if (p.kind !== 'front' || p.met.includes(u.uid)) return null;
  // 벽은 천천히 온다: 가까운 쪽 끝으로 비켜선다. 한가운데라 늦었으면 싸움을 이어 간다
  const rx = u.pos.x - p.pos.x, ry = u.pos.y - p.pos.y, al = rx * Math.cos(p.dir) + ry * Math.sin(p.dir), off = ry * Math.cos(p.dir) - rx * Math.sin(p.dir), left = al - frontAt(a, p), out = p.r + u.radius + 12 - Math.abs(off), sec = left / FRONT.speed + Math.max(0, p.at - a.b.time);
  return left < -FRONT.thick || al > dist(p.pos, p.to) + FRONT.thick || out <= 0 || out > (sec + 0.4) * u.stats.moveSpeed ? null : p.dir + (off >= 0 ? 1 : -1) * Math.PI / 2;
}
function dodgeHunt(a: ArenaState, h: HeroSt, u: UnitState, p: Hunt, hp: number): number | null {
  const now = a.b.time; if (p.gone || now >= p.until) return null;
  if (p.kind === 'drop' || p.kind === 'acid') { const l = dist(p.pos, u.pos); if (l > p.r + u.radius + 8 || p.kind === 'drop' && !aimed(a, p) || p.kind === 'acid' && h.def.melee && hp > 0.55) return null; return l < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x); }
  // 곧게 오는 창: 옆으로 비켜선다
  if (p.kind !== 'thrust' && p.kind !== 'spear' || p.met || p.kind === 'thrust' && !aimed(a, p)) return null;
  const rx = u.pos.x - p.pos.x, ry = u.pos.y - p.pos.y, al = rx * Math.cos(p.dir) + ry * Math.sin(p.dir), off = ry * Math.cos(p.dir) - rx * Math.sin(p.dir);
  return al < 0 || al > p.r + u.radius || Math.abs(off) > (p.kind === 'spear' ? HUNT.wide : THRUST.wide) + u.radius + 10 ? null : p.dir + (off >= 0 ? 1 : -1) * Math.PI / 2;
}
/** 아레의 것을 비킨다. 다친 몸은 남은 선을 넘지 않고 제 쪽에 머문다 */
function dodgeBound(a: ArenaState, h: HeroSt, u: UnitState, p: Bound, hp: number): number | null {
  const x = u.pos.x - p.pos.x, y = u.pos.y - p.pos.y, C = Math.cos(p.dir), S = Math.sin(p.dir), al = x * C + y * S, off = y * C - x * S, soon = pending(a, p), out = (): number => (Math.hypot(x, y) < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(y, x)), mine = (al >= 0 ? p.dir : p.dir + Math.PI);
  if (p.kind === 'line') { if (Math.abs(off) > p.r + u.radius) return null; if (soon) return Math.abs(al) < LINE.wide + u.radius + 6 ? mine : null; const go = h.move.x * C + h.move.y * S; return hp < 0.5 && Math.abs(al) < 40 && go * al < 0 ? mine : null; }
  if (p.kind === 'stone') return soon && Math.hypot(x, y) < p.r + u.radius + 8 ? out() : null;
  if (p.kind === 'push') return al > -10 && al < PUSH.far + 40 && Math.abs(off) < p.r + u.radius + 6 ? p.dir + (off >= 0 ? 1 : -1) * Math.PI / 2 : null;
  return soon && Math.hypot(x, y) < p.r + u.radius && hp < 0.75 ? out() : null; // 자신 있으면 받아들인다
}
/** 아레의 둥근 벽에 갇혔나: 이길 만하지 않으면 뛰어 나가거나, 가장 가까운 기둥을 친다 */
function trapped(a: ArenaState, h: HeroSt, u: UnitState, near: Array<{ h: HeroSt; u: UnitState; d: number }>, hp: number): boolean {
  const p = duelOf(a, h); if (!p || p.hero === h.id) return false; const o = bodyOf(a, a.heroes[p.hero]); if (!o || o.hp / o.stats.maxHp < hp * 0.8 && hp > 0.35) return false;
  const w = Math.atan2(u.pos.y - o.pos.y, u.pos.x - o.pos.x), esc = h.def.skills.findIndex((s, i) => s.use === 'dash' && s.range > 130 && canCast(a, h, i));
  if (esc >= 0 && cast(a, h, esc, { x: p.pos.x + Math.cos(w) * (p.r + 90), y: p.pos.y + Math.sin(w) * (p.r + 90) })) return true;
  const post = a.b.units.filter((t) => t.hp > 0 && t.side !== h.side && a.info.get(t.uid)?.wall === p.id).sort((m, n) => dist(m.pos, u.pos) + m.hp * 60 - dist(n.pos, u.pos) - n.hp * 60)[0]; if (!post) return false;
  useSkills(a, h, u, near, false); h.attack = true; h.focus = post.uid; const l = dist(post.pos, u.pos) || 1; h.move = inReach(u, post) ? { x: 0, y: 0 } : { x: (post.pos.x - u.pos.x) / l, y: (post.pos.y - u.pos.y) / l }; return true;
}
/** 도하가 지금 노릴 괴수 자리: 아직 없는 전리품을 줄, 우리 쪽에 서 있는 가장 가까운 것 */
function prowl(a: ArenaState, h: HeroSt, u: UnitState): number {
  let best = -1, near = 1500; CAMPS.forEach((c, n) => { const l = dist(c.pos, u.pos); if (c.kind !== 'giant' && c.side === h.side && a.camps[n].left > 0 && !has(h, c.kind) && l < near) { near = l; best = n; } }); return best;
}
function dodgeRove(a: ArenaState, h: HeroSt, u: UnitState, p: Rove, hp: number): number | null {
  if (isLine(p.kind)) { if (!coming(a, p) || !onLine(p, u.pos, u.radius + 14)) return null; return p.dir + ((u.pos.y - p.pos.y) * Math.cos(p.dir) - (u.pos.x - p.pos.x) * Math.sin(p.dir) >= 0 ? 1 : -1) * Math.PI / 2; }
  const brave = h.def.melee && hp > 0.55, hot = (p.kind === 'lasso' || p.kind === 'ice' || p.kind === 'toss' && p.face !== 2) && coming(a, p) || p.kind === 'noon' && !brave || p.kind === 'revel' && !brave || p.kind === 'smoke' && !h.def.melee;
  if (!hot || d2(p.pos, u.pos) >= (p.r + u.radius + 8) ** 2) return null;
  return dist(p.pos, u.pos) < 6 ? h.brain.strafe * Math.PI / 2 : Math.atan2(u.pos.y - p.pos.y, u.pos.x - p.pos.x);
}

/** 괴수를 잡으러 나선 뒤에는 적 영웅이 이만큼 다가와야 그만둔다 (나설 때는 560 안에 아무도 없어야 한다. 같은 거리로 재면 그 언저리의 적 하나에 오락가락한다) */
const CLOSE = 470;
/**
 * 괴수를 잡으러 갈까. 줄마다 한 명(번호 2, 5)이 우리 쪽 작은 괴수를 맡고,
 * 거수는 둘 넘게 살아 있고 적이 비었거나 우리가 레벨로 앞설 때 함께 간다.
 */
function hunt(a: ArenaState, h: HeroSt, u: UnitState, near: number, pals: number, hp: number, go: (p: Vec2, stop?: number) => void, hold: number | null = null, close = near): boolean {
  const br = h.brain, up = (n: number) => a.camps[n].left > 0 && (hold === null || CAMPS[n].pos.x * dirOf(h.side) < hold + 160);
  if (br.hunt !== null && (!up(br.hunt) || (close > 0 && !(CAMPS[br.hunt].kind === 'giant' && (orderFor(a, h)?.kind === 'giant' && near < 2 || a.gate?.kind === 'giant'))) || hp < 0.35)) br.hunt = null;
  const asked = orderFor(a, h)?.kind === 'giant' || a.gate?.kind === 'giant';
  if (br.hunt === null && asked && near < 2) br.hunt = CAMPS.findIndex((c) => c.kind === 'giant');
  if (br.hunt === null && !near && hp > 0.7) {
    const mates = a.heroes.filter((x) => x.side === h.side && x.uid !== null), foes = a.heroes.filter((x) => x.side !== h.side && x.uid !== null);
    const lv = (l: HeroSt[]) => l.reduce((s, x) => s + x.level, 0);
    const giant = CAMPS.findIndex((c) => c.kind === 'giant');
    const trophy = h.def.key === 'doha' ? prowl(a, h, u) : -1;
    if (trophy >= 0) br.hunt = trophy;
    else if (up(giant) && mates.length >= 2 && pals >= 1 && h.level >= 5 && (foes.length <= mates.length - (willRise(a) ? 0 : 1) || lv(mates) >= lv(foes) + 3)) br.hunt = giant; // 쓰러뜨린 편으로 일어서는 때에는 수가 같아도 먼저 나선다
    else if (h.id % 3 === 2 && !pressing(a, h, skillOf(a, h).team)) { const n = CAMPS.findIndex((c, k) => c.side === h.side && up(k) && dist(c.pos, u.pos) < 1000); if (n >= 0) br.hunt = n; }
  }
  if (br.hunt === null) return false;
  let best: UnitState | null = null;
  for (const m of a.b.units) if (a.info.get(m.uid)?.camp === br.hunt && m.hp > 0 && (!best || m.hp < best.hp)) best = m;
  if (!best || dist(best.pos, u.pos) > 420 && br.hunt !== null && dist(CAMPS[br.hunt].pos, u.pos) > 200) { go(CAMPS[br.hunt].pos, 60); return true; }
  h.attack = true; h.focus = best.uid;
  if (!inReach(u, best)) go(best.pos, 4);
  // 도하: 거수에게는 줄을 걸고 내리찍는다
  if (h.def.key === 'doha' && CAMPS[br.hunt].kind === 'giant' && a.b.time >= br.castAt && canCast(a, h, 3) && dist(best.pos, u.pos) < h.def.skills[3].range * 0.8 && cast(a, h, 3, best.pos)) br.castAt = a.b.time + 1.2;
  if (a.b.time >= br.castAt) for (const i of [2, 0, 1]) {
    const s = skillNow(a, h, i); if (idleUse(s) || s.id === 'galedash' || s.id === 'hookline' || s.id === 'comeon' || s.id === 'shoulderline' || s.id === 'discharge' || s.id === 'boltrod' || s.id === 'lens' || s.id === 'mutate' || s.id === 'settle' || s.id === 'rime' || s.id === 'guardwall' || s.id === 'closeup' || s.id === 'bulkhead' || s.id === 'analyze' || s.id === 'reassemble' || s.id === 'deadeye' || s.id === 'icesanctum' || s.id === 'greatmagnet' || s.id === 'crystalchain' && blightOf(a, best) < 6 || !canCast(a, h, i) || (s.id === 'threads' ? !shocked(a, h, best, u.pos) : dist(best.pos, u.pos) > (s.aim === 'self' ? s.size : s.range))) continue;
    if (s.id === 'axe' && h.rove.axe || s.id === 'liftup' || s.id === 'lullaby') continue; // 되부르기는 think 가 정한다. 괴수는 뜨지 않는다
    if (s.id === 'echodouble' && canSwap(a, h)) continue; // 남겨 둔 분신과 자리를 바꿀 까닭이 없다
    if (cast(a, h, i, best.pos)) { br.castAt = a.b.time + 1.2; break; }
  }
  return true;
}

/** 앞날을 조금 내다본 자리 (완벽하게 맞히지는 않는다) */
const lead = (a: ArenaState, t: UnitState, sec: number, miss: number): Vec2 => {
  const k = 0.35 + rand(a.b) * 0.6;
  return { x: t.pos.x + t.vel.x * sec * k + (rand(a.b) - 0.5) * miss, y: t.pos.y + t.vel.y * sec * k + (rand(a.b) - 0.5) * miss };
};

/** 되감을 만한가: 나나 곁의 우리 영웅이 지난 4초 동안 최대 체력의 22% 넘게 잃었다 */
function lost(a: ArenaState, h: HeroSt, r: number): boolean {
  const me = bodyOf(a, h)!;
  return a.heroes.some((o) => { const v = o.side === h.side ? bodyOf(a, o) : null; return !!v && dist(v.pos, me.pos) < r && v.hp < v.stats.maxHp * 0.6 && Math.max(0, ...o.past.map((p) => p.hp)) - v.hp > v.stats.maxHp * 0.22; });
}
/** 둘레의 우리 영웅 (자신 포함) */
const pals = (a: ArenaState, h: HeroSt, u: UnitState, r: number): UnitState[] => a.heroes.map((o) => (o.side === h.side ? bodyOf(a, o) : null)).filter((v): v is UnitState => !!v && dist(v.pos, u.pos) < r);
/** 눈에 보이는 적 영웅 */
const foes = (a: ArenaState, h: HeroSt): UnitState[] => a.heroes.map((o) => (o.side !== h.side ? bodyOf(a, o) : null)).filter((v): v is UnitState => !!v && v.hp > 0 && seen(a, h.side, v));
/** 쓰고 나서 한참 뒤에 떨어지는 스킬: 그만큼 더 앞을 내다보고 겨눈다 (초) */
const LATE: Record<string, number> = { meteor: 1.7, orbital: 0.9, descent: 1.05, sunflare: 0.3, collapse: 0.4, sunray: 0.25, sporecloud: 0.3, blizzard: 0.1, iceage: 0.15, oil: 0.2, firestorm: 0.5, ironrain: 0.35, citadel: 0.75, foldspace: 0.2, cutrift: 0.05, bigfold: 0.35, overloadwave: 0.1, acidrain: 0.3, matriarch: 0.2, wail: 0.2, sporenade: 0.45, junkfall: 0.5, scraptitan: 0.4,
  glacierjail: 0.12, twinlance: 0.25, torrent: 0.4, scrapdrop: 0.35, polarity: 0.15 };
Object.assign(LATE, { focusfire: 0.1, auroraveil: 0.15, lampsweep: 0.2, icehunt: 0.25, skyfall: 0.3 });
Object.assign(LATE, { spearthrust: 0.16 });
Object.assign(LATE, { drawline: 0.15, partstone: 0.35, duelring: 0.4 });
Object.assign(LATE, { dusksweep: 0.22, sunset: 0.6, rubbing: 0.5 });
Object.assign(LATE, { harpoonrain: 0.2, stormfront: 0.4 });
Object.assign(LATE, { highnoon: 0.2, twelvenoons: 0.3, seedparcel: 0.25, skyreply: 0.25 });
Object.assign(LATE, { comet: 0.35, raisestake: 0.15, polestar: 0.3, allin: 0.4, playhand: 0.1 });
Object.assign(LATE, { cinderfall: 0.25, wakemount: 0.3, lullaby: 0.1, hushword: 0.2, longnight: 0.3 });
Object.assign(LATE, { staffdown: 0.2, liftup: 0.15, pressdown: 0.2, gathering: 0.1, threefalls: 0.3 });
Object.assign(LATE, { shipsalvo: 0.4, shockshell: 0.35, twilightguns: 0.3, echoburst: 0.05, echoshroud: 0.1, deadeye: 0.1, timber: 0.1, greattree: 0.6 });
/** 적을 맞히는 스킬이 아니라서 병사·괴수에게는 쓰지 않는 것 */
const idleUse = (s: { use?: string }): boolean => s.use === 'dash' || s.use === 'hide' || s.use === 'aid' || s.use === 'path' || s.use === 'shade';
/** 앞줄에 서는 영웅: 근접이거나, 멀리 쏘아도 몸이 아주 단단한 영웅(브란) */
const vanguard = (h: HeroSt): boolean => frontline(h.def.key);
/** 실라: 실에 번개가 흐르고 있나 */
const weaving = (a: ArenaState, h: HeroSt): boolean => !!h.wire && a.b.time < Math.max(h.wire.knot?.until ?? 0, h.wire.sync?.until ?? 0);
/**
 * 야누가 지금 층을 바꾸면 이로운가. d 는 가장 가까운 적 영웅까지 거리, thin 은 노리는 적의 남은 체력 몫.
 * 붙어 있으면 바꾸는 순간의 파열과 잃은 체력의 회복을 함께 얻으므로 다쳤을 때마다 바꾼다.
 * 떨어져 있으면 닿지 않는 빛의 층에서 쏘는 그늘의 층으로, 쫓기면 회복하려고 바꾼다.
 */
export function swapWell(a: ArenaState, h: HeroSt, u: UnitState, d: number, thin: number, fleeing: boolean): boolean {
  const hp = u.hp / u.stats.maxHp, close = d < LAYER.burst;
  if (fleeing) return hp < 0.7;
  if (close) return h.shade ? hp > 0.3 || marching(a, h) : hp < 0.75 || thin < 0.2;
  return !h.shade && !marching(a, h) && d > 170 && d < LAYER.range + 120;
}
/** 적 영웅에게 스킬. 한 번 쓰면 잠깐 쉰다 */
function useSkills(a: ArenaState, h: HeroSt, u: UnitState, near: Array<{ h: HeroSt; u: UnitState; d: number }>, fleeing: boolean): void {
  const b = a.b, br = h.brain, K = skillOf(a, h);
  if (b.time < br.castAt || !near.length) return;
  if (h.hideUntil > b.time + 0.8 && near[0].d > 90 && !fleeing) return; // 숨어 다가가는 동안에는 스킬로 들키지 않는다
  const done = () => { br.castAt = b.time + (0.55 + rand(b) * 0.7) * K.wait; };
  const weak = [...near].sort((p, q) => p.u.hp - q.u.hp), sink = sinking(a, h, u);
  for (const i of [3, 0, 1, 2]) {
    if (!canCast(a, h, i)) continue;
    const s = skillNow(a, h, i);
    const hit = s.id === 'layer' || s.use === 'buff' || s.use === 'aid' || s.use === 'hide' || s.use === 'path' || s.use === 'shade' || s.use === 'plant' ? near : near.filter((f) => f.d < Math.max(s.range, s.use === 'mass' ? 200 : 0) + (s.aim === 'point' && s.use !== 'kill' ? s.size * 0.5 : 0)); // 끝내기는 닿는 적이 있어야 제 힘이 난다
    if (!hit.length) continue;
    // 어려움: 궁극기를 멀쩡한 적 하나에게 낭비하지 않는다
    if (i === 3 && K.team > 0.8 && !fleeing && hit.length < 2 && s.aim !== 'self' && s.use === undefined && hit[0].u.hp > hit[0].u.stats.maxHp * 0.75) continue;
    const t = weak.find((f) => hit.includes(f)) ?? hit[0];
    const thin = t.u.hp / t.u.stats.maxHp;
    /** 적이 아닌 곳을 겨누는 스킬의 자리 */
    let at: Vec2 | null = null;
    const toward = (k: number): Vec2 => ({ x: u.pos.x + (t.u.pos.x - u.pos.x) * k, y: u.pos.y + (t.u.pos.y - u.pos.y) * k });
    // 베스파·케흐트의 스킬은 쓸 때가 남달라 따로 본다
    if (s.id === 'takeover') { if (hostsAt(a, h.side, t.u.pos, s.size).length < 3 && hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size).length < (t.u.hp / t.u.stats.maxHp < 0.5 ? 1 : 2)) continue; }
    else if (s.id === 'shed') { if (u.hp / u.stats.maxHp > HUSK.low && !(fleeing && t.d < 260) && t.d > 150) continue; }
    else if (s.id === 'venom') { const mine = husksOf(a, h); if (!(mine.length ? near.some((f) => mine.some((k) => dist(k.pos, f.u.pos) < HUSK.r + 20)) : t.d < s.size * 0.8)) continue; }
    else if (s.id === 'layer') { if (!swapWell(a, h, u, near[0].d, thin, fleeing)) continue; }
    else if (s.id === 'refuge') { if (u.hp / u.stats.maxHp > 0.45 || t.d > 320 && b.time - h.lastHurt > 1) continue; }
    // 공성 모드: 적이 사거리 안팎에 있고 코앞에는 없을 때
    else if (s.id === 'siege') { if (fleeing || sieged(a, h) || t.d < 190 || t.d > h.def.range * (1 + SIEGE.range) || u.hp / u.stats.maxHp < 0.6) continue; }
    else if (s.id === 'foldway') { if (h.fold || fleeing || thin > 0.35 || t.d < 90 || u.hp / u.stats.maxHp < 0.45 || enemyTowerAt(a, h, t.u.pos, 0)) continue; }
    // 고치: 3초뿐이니, 방금 맞은 우리 편(자신도)이 다쳤을 때 감싼다
    else if (s.id === 'cocoon') { if (!pals(a, h, u, s.range).some((v) => b.time - (v.hurtAt ?? -99) < 0.8 && v.hp < v.stats.maxHp * 0.75 && !cocoonOf(a, v) && near.some((f) => dist(f.u.pos, v.pos) < 380))) continue; }
    // 동기화: 우리 편이 함께 맞붙었거나 끝낼 적이 있을 때. 번개가 닿으려면 가까워야 한다
    else if (s.id === 'sync') { if (t.d > 260 || !(pals(a, h, u, 480).length > 1 || thin < 0.5 || u.hp / u.stats.maxHp < 0.5)) continue; }
    // 번개 그물: 놓자마자 맞을 적이 있을 때. 지반 붕락은 적 포탑 아래로 뛰어들지 않는다
    else if (s.id === 'threads') { if (!near.some((f) => shocked(a, h, f.u, u.pos))) continue; }
    else if (s.id === 'collapse' && (enemyTowerAt(a, h, t.u.pos, 0) || u.hp / u.stats.maxHp < 0.35)) continue;
    // 지하 갱도: 곁에 굴 입구가 없으면 싸움터에 하나 뚫고 시작한다
    else if (s.id === 'tunnel' && !fleeing && !hugged(a, h, u) && t.d > 60 && t.d < s.range && u.hp / u.stats.maxHp > 0.5 && !enemyTowerAt(a, h, t.u.pos, 0)) at = { ...t.u.pos };
    // 종은 적의 발밑에 세운다. 조종은 세워 둔 종이 닿으면 그 울림까지 함께 쓴다
    else if (s.id === 'knell') { if (t.d > s.range + s.size * 0.6 || bellOf(a, h)) continue; at = fleeing ? toward(0.4) : toward(Math.min(1, s.range / Math.max(1, t.d))); }
    // 마지막 배웅: 방금 맞았고 곧 쓰러질 우리 영웅이 있을 때만
    else if (s.id === 'farewell') { const v = partingOf(a, h, u, s.range); if (v.hp / v.stats.maxHp > 0.32 || b.time - (v.hurtAt ?? -99) > 1.2 || !near.some((f) => dist(f.u.pos, v.pos) < 380)) continue; }
    // 렌즈: 서서 싸울 자리, 제 발밑에서 적 쪽으로 조금
    else if (s.id === 'lens') { if (fleeing || lensed(a, h) || t.d > 480 || near[0].d < 120) continue; at = toward(Math.min(0.4, 60 / Math.max(1, t.d))); }
    else if (s.id === 'focus') { if (fleeing || near[0].d < 130 || t.d > s.range * 0.9) continue; at = { ...t.u.pos }; }
    else if (s.id === 'sun') { if (hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size).length < (thin < 0.6 ? 1 : 2)) continue; }
    else if (s.id === 'swarmlings') { if (fleeing || t.d > s.range + s.size * 0.5) continue; at = toward(Math.min(1, s.range / Math.max(1, t.d))); }
    // 천칭: 접시가 꽤 찼을 때만 쏟는다. 빛으로 끝낼 수 있거나 우리 편이 위험하면 덜 차도 쓴다
    else if (s.id === 'settle') {
      const left = heavier(a, h, u, s.range); if (left === null) continue; const E = h.elem, pal = pals(a, h, u, s.range);
      if (left ? !(E.panL > 0.6 || E.panL > 0.25 && pal.some((v) => v.hp < v.stats.maxHp * 0.45 && b.time - (v.hurtAt ?? -99) < 1.5)) : !(E.panR > 0.6 || t.d < s.range && thin < 0.3 && hit.length === 1)) continue;
    }
    // 무게 옮기기: 체력의 차이가 크거나 모두가 지쳤을 때. 나 혼자면 많이 다쳤을 때만
    else if (s.id === 'shift') { const l = pals(a, h, u, s.range).map((v) => v.hp / v.stats.maxHp), lo = Math.min(...l), hi = Math.max(...l); if (!(hi - lo > 0.3 && lo < 0.55 || l.reduce((n, x) => n + x, 0) / l.length < 0.6)) continue; }
    // 최후의 저울: 우리 편과 함께 맞붙었을 때
    else if (s.id === 'lastscale') { const n = near.filter((f) => f.d < s.size * 0.95).length; if (n < (thin < 0.5 || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, s.size).length > 1 && b.time - h.lastHurt < 2 ? 1 : 2)) continue; }
    // 서리 갑주: 싸움이 붙은 우리 영웅이 있을 때
    else if (s.id === 'rime') { const l = pals(a, h, u, s.range); if (!l.some((v) => b.time - (v.hurtAt ?? -99) < 1.5 && near.some((f) => dist(f.u.pos, v.pos) < 300)) && !(t.d < 230 && l.length > 1)) continue; }
    // 눈보라: 이미 느려졌거나 뭉친 적, 쫓아오는 적에게
    else if (s.id === 'blizzard') { if (t.d > s.range + s.size * 0.4) continue; const slowed = b.time < t.u.slowUntil && t.u.slowFactor < 1; if (!fleeing && !slowed && hit.length < 2 && t.d > s.range * 0.75) continue; }
    else if (s.id === 'iceage' || s.id === 'firestorm') { const n = hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size + 60).length; if (t.d > s.range || n < (thin < 0.6 || fleeing || u.hp / u.stats.maxHp < 0.5 ? 1 : 2)) continue; }
    else if (s.id === 'bellows') { if (t.d > s.range * 0.8) continue; at = { ...t.u.pos }; }
    // 기름: 불붙은 적의 발밑에, 아니면 다가오는 적 앞에
    else if (s.id === 'oil') { const hot = hit.find((f) => burnOf(a, f.u) > 0 && f.d < s.range); if (hot) at = lead(a, hot.u, 0.6, K.miss * 0.5); else if (t.d > s.range || !fleeing && t.d > 170) continue; else if (fleeing) at = toward(0.6); }
    else if (s.id === 'smelter') { if (fleeing || t.d > 230) continue; at = toward(Math.min(0.75, s.range / Math.max(1, t.d))); }
    // 수호 방벽: 멀리서 쏘는 적이 있거나 우리 편이 함께 맞붙었을 때
    else if (s.id === 'guardwall') { if (fleeing && t.d > 260 || coverOf(a, h.side, u.pos)) continue; const mates = pals(a, h, u, s.size), shots = near.some((f) => !f.h.def.melee && f.d < f.u.stats.attackRange + 60 && f.d > s.size * 0.6); if (!(shots && b.time - h.lastHurt < 2 || mates.length > 1 && mates.some((v) => b.time - (v.hurtAt ?? -99) < 1.5) || t.d < 130 && u.hp / u.stats.maxHp < 0.6)) continue; }
    // 최후 방어: 붙은 적을 떼어 내거나, 다친 우리 편을 감쌀 때
    else if (s.id === 'laststand') { const inn = near.filter((f) => f.d < s.size).length, weakest = Math.min(...pals(a, h, u, s.size).map((v) => (b.time - (v.hurtAt ?? -99) < 2 ? v.hp / v.stats.maxHp : 1))); if (!(inn >= 2 && weakest < 0.7 || inn >= 1 && weakest < 0.45 || near.length >= 2 && weakest < 0.4)) continue; }
    else if (s.id === 'citadel') { if (t.d > s.range || t.d > 420 && thin > 0.6 && hit.length < 2) continue; }
    // 지뢰밭: 다가오는 적과 나 사이에. 쫓기면 발밑에
    else if (s.id === 'minefield') { if (t.d > s.range + 60) continue; at = fleeing ? toward(0.25) : toward(Math.min(0.85, s.range / Math.max(1, t.d))); }
    // 자동 포탑: 싸움이 벌어지는 자리에. 달아나면서는 쫓는 적 앞에 놓는다
    else if (s.id === 'sentry') { if (t.d > s.range + 200) continue; at = toward(fleeing ? 0.3 : Math.min(0.55, 160 / Math.max(1, t.d))); }
    else if (s.id === 'overclock') { if (fleeing || !(sentriesOf(a, h).some((v) => near.some((f) => dist(f.u.pos, v.pos) < v.stats.attackRange + 20)) || pals(a, h, u, s.range).length > 1 && t.d < 260 || t.d < u.stats.attackRange + 20 && thin < 0.6)) continue; }
    else if (s.id === 'fortress') { const n = hit.filter((f) => dist(f.u.pos, t.u.pos) < 260).length; if (t.d > s.range || n < (thin < 0.6 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 ? 1 : 2)) continue; at = toward(Math.min(0.8, s.range / Math.max(1, t.d))); }
    else if (s.id === 'cutrift') { if (t.d > s.range * 0.85) continue; }
    // 위상 관문: 약해진 적에게 건너가 평타가 닿는 자리에 선다. 돌아오는 것은 think 가 정한다
    else if (s.id === 'phasegate') { if (gateOpen(a, h) || fleeing || thin > 0.4 || t.d < 110 || t.d > s.range + 140 || u.hp / u.stats.maxHp < 0.5 || enemyTowerAt(a, h, t.u.pos, 40) || near.filter((f) => dist(f.u.pos, t.u.pos) < 300).length > pals(a, h, u, 450).length + (t.u.hp / t.u.stats.maxHp < 0.6 ? 1 : 0)) continue; at = toward(Math.max(0.2, (t.d - 120) / t.d)); }
    else if (s.id === 'bigfold') { const n = hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size + 40).length; if (fleeing ? t.d > 260 : t.d > s.range || n < (thin < 0.6 || u.hp / u.stats.maxHp < 0.5 ? 1 : 2)) continue; if (fleeing) at = toward(0.8); }
    // 마르타: 붙은 적을 후려치고, 다친 곁의 편을 감싸고, 쏘는 적 앞에 벽을 세우고, 누가 쓰러지기 전에 버틴다
    else if (s.id === 'doorbash') { if (t.d > s.range * 0.85) continue; }
    else if (s.id === 'closeup') { const mates = pals(a, h, u, s.size); if (!(near[0].d < 100 || mates.some((v) => v.hp < v.stats.maxHp * 0.75 && near.some((f) => dist(f.u.pos, v.pos) < 280)))) continue; }
    else if (s.id === 'bulkhead') { if (t.d < 70 && !fleeing || t.d > 360 || !(fleeing || u.hp / u.stats.maxHp < 0.75 || pals(a, h, u, 260).length > 1 && t.d < 300)) continue; }
    else if (s.id === 'eleventh') { const weakOne = pals(a, h, u, s.size).filter((v) => near.some((f) => dist(f.u.pos, v.pos) < 330)); if (!weakOne.some((v) => v.hp < v.stats.maxHp * 0.3) && !(weakOne.filter((v) => v.hp < v.stats.maxHp * 0.5).length > 1)) continue; }
    // 볼코바: 분석은 함께 칠 적에게, 집결은 적이 사거리에 들 자리에
    else if (s.id === 'analyze') { if (t.d > s.range || fleeing && thin > 0.4) continue; at = { x: t.u.pos.x + t.u.vel.x * 0.25, y: t.u.pos.y + t.u.vel.y * 0.25 }; }
    else if (s.id === 'gather') { if (t.d > s.range + 120) continue; at = fleeing ? { ...u.pos } : toward(Math.min(0.7, s.range / Math.max(1, t.d))); }
    else if (s.id === 'swarmstorm') { const n = near.filter((f) => f.d < s.size * 0.9).length; if (dronesAway(a, h) && thin > 0.4 && !sink || n < (thin < 0.6 || fleeing || u.hp / u.stats.maxHp < 0.5 ? 1 : 2)) continue; }
    // 아르케: 둥지는 싸움터와 나 사이에서 내 쪽으로 (적 앞에 심으면 새끼를 낳기도 전에 부서진다), 의식은 새끼가 있거나 붙었을 때
    else if (s.id === 'broodnest') { if (fleeing && t.d < 160 || t.d > s.range + 220 || nestsOf(a, h).filter((v) => dist(v.pos, t.u.pos) < 260).length > 1) continue; at = toward(fleeing ? 0.2 : Math.min(0.35, s.range / Math.max(1, t.d))); }
    else if (s.id === 'hivemind') { if (fleeing || !(t.d < u.stats.attackRange + 40 || pupsOf(a, h).some((v) => dist(v.pos, t.u.pos) < 160))) continue; }
    else if (s.id === 'matriarch') { const n = hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size).length; if (t.d > s.range + 40 || n < (thin < 0.65 || fleeing || u.hp / u.stats.maxHp < 0.6 || pals(a, h, u, 420).length > 1 ? 1 : 2) || nestsOf(a, h).some((v) => v.radius > MOTHER.body)) continue; if (fleeing) at = toward(0.6); }
    // 에코: 통곡은 다가오거나 느려진 적에게, 망령은 넋이 모였거나 붙었을 때, 행렬은 줄지어 선 적에게
    else if (s.id === 'wail') { if (t.d > s.range + s.size * 0.4) continue; }
    else if (s.id === 'raisedead') { if (t.d > 330 || h.relic.souls < 2 && t.d > u.stats.attackRange + 40 && !fleeing || raisedOf(a, h).length > 3) continue; }
    else if (s.id === 'procession') { const w = Math.atan2(t.u.pos.y - u.pos.y, t.u.pos.x - u.pos.x), n = near.filter((f) => f.d < s.range * 0.8 && Math.abs(Math.sin(Math.atan2(f.u.pos.y - u.pos.y, f.u.pos.x - u.pos.x) - w)) * f.d < s.size * 0.6).length; if (t.d > s.range * 0.75 || n < (thin < 0.6 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 ? 1 : 2)) continue; }
    // 에반: 겹이 모였거나 터뜨려 끝낼 수 있을 때 결정을 깬다
    else if (s.id === 'coverfire') { if (t.d > s.range * 0.9) continue; }
    else if (s.id === 'crystalchain') { const sum = near.filter((f) => f.d < s.range * 0.95).map((f) => ({ n: blightOf(a, f.u), f })), D = s.dmg * skillMul(h) * dmgOf(h, 2); if (!sum.some((x) => x.n >= BLIGHT.max || x.n > 2 && x.n * D * 0.65 > x.f.u.hp || x.n >= 6 && (fleeing || x.f.u.hp < x.f.u.stats.maxHp * 0.4)) && sum.reduce((k, x) => k + x.n, 0) < 12) continue; }
    else if (s.id === 'sporestorm') { const n = near.filter((f) => f.d < s.size * 0.85).length; if (n < (thin < 0.65 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 && t.d < s.size * 0.6 ? 1 : 2)) continue; }
    // 그리트: 고철이 모였거나 다쳤을 때 덧대고, 거인은 함께 맞붙을 때 세운다
    else if (s.id === 'reassemble') { if (t.d > 260 || b.time - h.lastHurt > 1.5 || !(scrapsOf(a, h).filter((x) => dist(x.pos, u.pos) < s.range).length > 1 || u.hp / u.stats.maxHp < 0.7)) continue; }
    else if (s.id === 'scraptitan') { const n = hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size + 40).length; if (t.d > s.range || n < (thin < 0.65 || fleeing || u.hp / u.stats.maxHp < 0.6 || pals(a, h, u, 420).length > 1 ? 1 : 2) || raisedOf(a, h).length) continue; if (fleeing) at = toward(0.6); }
    // 린네아: 숨결은 다친 우리 편에게, 성소는 함께 싸우는 자리에, 성채는 다친 편을 감싸 적을 떼어 낼 때
    else if (s.id === 'thawbreath') {
      const sick = pals(a, h, u, s.range + s.size * 0.5).filter((v) => v.hp < v.stats.maxHp * 0.72 || v !== u && v.hp < v.stats.maxHp * 0.86 && b.time - (v.hurtAt ?? -99) < 2).sort((p, q) => p.hp / p.stats.maxHp - q.hp / q.stats.maxHp)[0];
      if (sick) at = { ...sick.pos }; else if (!fleeing && t.d < s.range && thin < 0.25) at = lead(a, t.u, 0.6, K.miss); else continue;
    }
    else if (s.id === 'glacierjail') { if (t.d > s.range + s.size * 0.35) continue; }
    else if (s.id === 'icesanctum') { const mates = pals(a, h, u, 340), v = mates.sort((p, q) => p.hp / p.stats.maxHp - q.hp / q.stats.maxHp)[0]; if (sheltered(a, h.side, u.pos) || !(mates.some((m) => b.time - (m.hurtAt ?? -99) < 1.5) && t.d < 320)) continue; at = mates.length > 1 ? { x: (u.pos.x + v.pos.x) / 2, y: (u.pos.y + v.pos.y) / 2 } : fleeing ? { ...u.pos } : toward(Math.min(0.4, 70 / Math.max(1, t.d))); }
    else if (s.id === 'icecitadel') {
      if (rampartsOf(a, h.side).length) continue; const v = pals(a, h, u, s.range).filter((m) => b.time - (m.hurtAt ?? -99) < 1.5 && near.some((f) => dist(f.u.pos, m.pos) < 260)).sort((p, q) => p.hp / p.stats.maxHp - q.hp / q.stats.maxHp)[0];
      if (!v || v.hp > v.stats.maxHp * 0.42 && !(near.filter((f) => dist(f.u.pos, v.pos) < s.size).length > 1 && v.hp < v.stats.maxHp * 0.7)) continue; at = { ...v.pos };
    }
    // 마렌: 물줄기는 닿는 거리 안에서만, 샘은 맞붙은 자리에, 소용돌이는 뭉친 적에게
    else if (s.id === 'bigwave' && !fleeing && near.length > 1 && near.length >= pals(a, h, u, 320).length) continue; // 물결을 타고 홀로 뛰어들지 않는다
    else if (s.id === 'waterjet') { if (t.d > s.range * 0.82 || fleeing && t.d < 110 || t.d < 60 && near.length > 1) continue; at = lead(a, t.u, 0.45, K.miss); }
    else if (s.id === 'sprayspring') { if (t.d > s.range + s.size * 0.4) continue; at = fleeing ? toward(0.3) : toward(Math.min(1, s.range / Math.max(1, t.d), Math.max(0.6, (t.d - 50) / Math.max(1, t.d)))); }
    else if (s.id === 'torrent') { const n = hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size + 20).length; if (t.d > s.range + WHIRL.core || n < (thin < 0.65 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 ? 1 : 2)) continue; if (fleeing) at = toward(0.8); }
    // 마그나: 자기장을 먼저 깔고 그 위에 고철을 떨어뜨린다. 자석은 떨어져 있는 적을 끌어올 때
    else if (s.id === 'magnetfield') { if (t.d > s.range + s.size * 0.4) continue; at = fleeing ? toward(0.5) : lead(a, t.u, 0.55, K.miss); }
    else if (s.id === 'scrapdrop') { const f = a.tides.find((p) => p.kind === 'field' && p.hero === h.id && !p.gone && p.until - b.time > 0.9 && dist(p.pos, u.pos) < s.range + 30 && near.some((q) => dist(q.u.pos, p.pos) < p.r)); if (f) at = { ...f.pos }; else if (t.d > s.range + s.size * 0.3) continue; }
    // 고철 폭풍: 안쪽으로 끌어오므로, 달아날 때는 이미 붙은 적을 느리게 할 때만
    else if (s.id === 'scrapspin') { if (t.d > s.size * 0.88 || fleeing && t.d > u.stats.attackRange + 20) continue; }
    else if (s.id === 'greatmagnet') { if (fleeing || t.d > s.range * 0.92 || u.hp / u.stats.maxHp < 0.3 || t.d < 60 && near.length < 2) continue; at = lead(a, t.u, 0.35, K.miss); }
    else if (s.id === 'polarity') { const n = hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size + 20).length; if (t.d > s.range + 60 || n < (thin < 0.65 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 ? 1 : 2)) continue; if (fleeing) at = toward(0.8); }
    // 아스테르: 포탄은 닿는 적에게, 드론은 맞붙은 우리 편에게, 함선은 여럿이 모인 자리나 끝낼 적에게
    else if (s.id === 'shipsalvo' || s.id === 'shockshell') { if (t.d > s.range + s.size * 0.25) continue; if (fleeing && s.id === 'shockshell') at = toward(0.7); }
    else if (s.id === 'shipsupply') { const v = pals(a, h, u, s.range + 40).filter((m) => m.hp < m.stats.maxHp * 0.78 && b.time - (m.hurtAt ?? -99) < 1.8 && near.some((f) => dist(f.u.pos, m.pos) < 380)).sort((p, q) => p.hp / p.stats.maxHp - q.hp / q.stats.maxHp)[0]; if (!v || mended(a, h.side, v.pos)) continue; at = { x: v.pos.x + v.vel.x * 0.4, y: v.pos.y + v.vel.y * 0.4 }; }
    else if (s.id === 'twilightguns') { const n = hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size + GUNS.r * 0.4).length; if (t.d > s.range + 40 || n < (thin < 0.65 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 ? 1 : 2)) continue; if (fleeing) at = toward(0.8); }
    // 리엔: 메아리가 쌓였거나 끝낼 수 있을 때 터뜨리고, 분신은 평타가 닿을 싸움에서 세운다
    else if (s.id === 'echoburst') { const n = echoOf(a, t.u); if (t.d > s.range + s.size * 0.25 || n < ECHO.max - 1 && thin > 0.3 && !fleeing && !hit.some((f) => f !== t && echoOf(a, f.u) > 1)) continue; }
    else if (s.id === 'echoshroud') { if (t.d > s.range + s.size * 0.35) continue; if (fleeing) at = toward(0.6); }
    else if (s.id === 'echodouble') { if (canSwap(a, h) || t.d > (fleeing ? 340 : u.stats.attackRange + 90)) continue; }
    else if (s.id === 'thousandechoes') { const n = near.filter((f) => f.d < s.size * 0.85).length; if (n < (thin < 0.65 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 && t.d < s.size * 0.7 ? 1 : 2)) continue; }
    // 카야: 올가미는 닿는 적에게, 구르기는 붙은 적에게서 벗어날 때, 정조준은 끝낼 만큼 약해졌거나 멀리 있는 적에게
    else if (s.id === 'lasso') { if (t.d > s.range + s.size * 0.3) continue; at = fleeing ? toward(0.7) : lead(a, t.u, 0.45, K.miss); }
    else if (s.id === 'smoke') {
      const close = near[0]; if (close.d > (close.h.def.melee ? 175 : 120)) continue; const w = Math.atan2(u.pos.y - close.u.pos.y, u.pos.x - close.u.pos.x), off = [0, 0.6, -0.6, 1.2, -1.2].map((k) => ({ x: u.pos.x + Math.cos(w + k) * s.range, y: u.pos.y + Math.sin(w + k) * s.range })).find((q) => clearPath(q) && !enemyTowerAt(a, h, q, 0)); if (!off) continue; at = off;
    }
    else if (s.id === 'deadeye') {
      const D = s.dmg * skillMul(h) * dmgOf(h, 2), ends = hit.filter((f) => f.d < s.range * 0.92 && f.u.hp * (100 + (a.info.get(f.u.uid)?.armor ?? 0)) / 100 < D * eyeMul(f.u) * 1.05)[0], v = ends ?? t;
      if (near[0].d < 175 && !ends || near[0].d < 95 || v.d > s.range * 0.92 || !ends && thin > 0.7 && t.d < u.stats.attackRange + 20 || fleeing && !ends) continue; at = lead(a, v.u, 0.7, K.miss * 0.7);
    }
    else if (s.id === 'noon') { const n = near.filter((f) => f.d < s.size * 0.85).length; if (!n || near[0].d < 90 && u.hp / u.stats.maxHp < 0.5 || n < (thin < 0.55 || pals(a, h, u, 420).length > 1 && thin < 0.8 ? 1 : 2)) continue; }
    // 무영: 다음 탈이 지금 쓸모 있을 때, 또는 신명이 식기 전에 바꾼다. 던지기는 쓴 탈에 맞는 자리에
    else if (s.id === 'mask') {
      const next = nextFace(h), sick = pals(a, h, u, s.size).some((v) => v.hp < v.stats.maxHp * 0.8), worn = pals(a, h, u, MASK.r).some((v) => v.hp < v.stats.maxHp * 0.6), idle = b.time - h.rove.maskAt;
      const good = FACES[next] === '흰 탈' ? sick : near[0].d < s.size; if (!good && !(idle > 7 && t.d < 330) || h.rove.mask === 2 && worn && idle < 3 && !(near[0].d < s.size)) continue;
    }
    else if (s.id === 'whirl') { if (t.d > s.size * 0.9) continue; }
    else if (s.id === 'toss') {
      if (h.rove.mask === 2) { const v = pals(a, h, u, s.range + 30).filter((m) => m.hp < m.stats.maxHp * 0.72 && near.some((f) => dist(f.u.pos, m.pos) < 380)).sort((p, q) => p.hp / p.stats.maxHp - q.hp / q.stats.maxHp)[0]; if (!v) continue; at = { x: v.pos.x + v.vel.x * 0.35, y: v.pos.y + v.vel.y * 0.35 }; }
      else { if (t.d > s.range + s.size * 0.35) continue; at = fleeing ? toward(0.6) : lead(a, t.u, 0.45, K.miss); }
    }
    else if (s.id === 'revel') { const n = near.filter((f) => f.d < s.size * 0.85).length; if (n < (thin < 0.65 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, s.size).length > 1 && t.d < s.size * 0.7 ? 1 : 2)) continue; }
    // 시구르: 도끼는 적보다 조금 뒤에 꽂아 돌아오는 길에 걸리게 한다
    else if (s.id === 'axe') { if (h.rove.axe || t.d > s.range - 20 || fleeing && t.d > 200) continue; const q = lead(a, t.u, 0.35, K.miss * 0.6), l = dist(q, u.pos) || 1, k = Math.min(s.range, l + 75) / l; at = { x: u.pos.x + (q.x - u.pos.x) * k, y: u.pos.y + (q.y - u.pos.y) * k }; }
    else if (s.id === 'chop') { const x = planted(a, h); if (t.d > s.range * 0.95 && !(x && near.some((f) => dist(f.u.pos, x.pos) < 95))) continue; }
    else if (s.id === 'timber') { if (t.d > s.range * 0.85) continue; }
    else if (s.id === 'greattree') { const w = Math.atan2(t.u.pos.y - u.pos.y, t.u.pos.x - u.pos.x), n = near.filter((f) => f.d < s.range * 0.8 && Math.abs(Math.sin(Math.atan2(f.u.pos.y - u.pos.y, f.u.pos.x - u.pos.x) - w)) * f.d < s.size * 0.6).length; if (t.d > s.range * 0.7 || n < (thin < 0.65 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 ? 1 : 2)) continue; }
    else if (s.id === 'drones') { if (fleeing || t.d > s.range) continue; }
    // 비아토르: 지팡이는 닿는 적에게, 이정표는 적 바로 앞에(달아날 때는 본진 쪽에), 빛은 붙기 전이나 달아날 때, 행렬은 줄지어 선 적에게
    else if (s.id === 'staffdown') { if (t.d > s.range + s.size * 0.4) continue; }
    else if (s.id === 'waypost') {
      if (postOf(a, h)) continue;
      if (fleeing) { const R = HAVEN_POS[h.side], l = dist(R, u.pos) || 1, k = Math.min(l, s.range * 0.8) / l; at = { x: u.pos.x + (R.x - u.pos.x) * k, y: u.pos.y + (R.y - u.pos.y) * k }; }
      else { if (t.d < 150 || t.d > s.range + 120 || u.hp / u.stats.maxHp < 0.35 || enemyTowerAt(a, h, t.u.pos, 0) && thin > 0.35) continue; at = toward(Math.max(0.3, (t.d - 60) / t.d)); }
    }
    else if (s.id === 'leadlight') { if (!fleeing && t.d > 300) continue; }
    else if (s.id === 'endlessmarch') { const w = Math.atan2(t.u.pos.y - u.pos.y, t.u.pos.x - u.pos.x), n = near.filter((f) => f.d < s.range * 0.8 && Math.abs(Math.sin(Math.atan2(f.u.pos.y - u.pos.y, f.u.pos.x - u.pos.x) - w)) * f.d < s.size * 0.6).length; if (t.d > s.range * 0.6 || n < (thin < 0.6 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 ? 1 : 2)) continue; }
    // 나디르: 띄우기는 닿는 적에게(던지기는 think 가 정한다), 짓누르기는 뜬 적부터, 모으기는 적을 우리 쪽으로(달아날 때는 저쪽으로), 하늘은 여럿이 모였을 때
    else if (s.id === 'liftup') { if (canThrow(a, h) || t.d > s.range + s.size * 0.4) continue; }
    else if (s.id === 'pressdown') { if (t.d > s.range + s.size * 0.4) continue; const up = near.find((f) => aloft(a, f.u) && f.d < s.range + s.size * 0.5); if (up) at = { ...up.u.pos }; }
    else if (s.id === 'gathering') { if (t.d > s.range + s.size * 0.4 || !fleeing && t.d < 150) continue; at = toward(fleeing ? Math.min(s.range, t.d + 90) / t.d : Math.max(0.3, (t.d - 80) / t.d)); }
    else if (s.id === 'threefalls') { const n = hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size * 0.85).length; if (t.d > s.range + s.size * 0.4 || n < (thin < 0.6 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 ? 1 : 2)) continue; }
    // 벨켄: 화구는 싸움이 붙을 자리에 미리 연다(터뜨리기는 think 가 정한다). 이미 열린 화구 곁에는 겹쳐 열지 않는다
    else if (s.id === 'crater') { if (craters(a, h).length > 1 && t.d > 260 || t.d > h.def.skills[0].range + s.size) continue; at = fleeing ? toward(0.35) : toward(Math.min(1, h.def.skills[0].range / Math.max(1, t.d))); if (blowAt(a, h, at) || craters(a, h).some((p) => dist(p.pos, at!) < p.r * 0.9)) continue; }
    else if (s.id === 'cinderfall') { if (t.d > s.range + s.size * 0.4) continue; }
    else if (s.id === 'stokeup') { if (t.d > s.size * 0.85 && !craters(a, h).some((p) => p.press < 0.7 && near.some((f) => dist(f.u.pos, p.pos) < p.r))) continue; }
    // 레테: 깨어난 지 얼마 안 된 적에게는 자장가를 아끼고, 속삭임은 졸린 적부터, 밤은 여럿이 모였을 때
    else if (s.id === 'lullaby') { if (t.d > s.range + s.size * 0.4 || rested(a, t.u) || asleep(a, t.u)) continue; if (fleeing) at = toward(0.5); }
    else if (s.id === 'hushword') { const doze = near.find((f) => f.d < s.range + s.size * 0.4 && drowsy(a, f.u) > 0.3); if (!doze && t.d > s.range + s.size * 0.4) continue; if (doze) at = lead(a, doze.u, 0.6, K.miss); }
    else if (s.id === 'wakemount' || s.id === 'longnight') { const n = hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size * 0.85).length; if (t.d > s.range + s.size * 0.4 || n < (thin < 0.6 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 ? 1 : 2)) continue; }
    // 하겐: 집중 사격은 봉이나 첫 포탄이 닿을 때, 돌격은 이길 만한 싸움에 먼저 뛰어들 때, 훈장은 think 가 단다, 차렷은 함께 맞붙었거나 누가 쓰러질 때
    else if (s.id === 'focusfire') { if (t.d > s.range * 0.92) continue; }
    else if (s.id === 'chargecall') { if (fleeing || t.d < 80 || t.d > s.range + s.size * 0.6 || u.hp / u.stats.maxHp < 0.45 || enemyTowerAt(a, h, t.u.pos, 0) && thin > 0.3 || near.filter((f) => dist(f.u.pos, t.u.pos) < 280).length > pals(a, h, u, 480).length + (thin < 0.5 ? 1 : 0)) continue; at = lead(a, t.u, 0.4, K.miss * 0.6); }
    else if (s.id === 'awardmedal') continue;
    else if (s.id === 'attention') { const m = pals(a, h, u, s.size), low = Math.min(...m.map((v) => (b.time - (v.hurtAt ?? -99) < 2 ? v.hp / v.stats.maxHp : 1))); if (!(low < 0.38 && t.d < 420 || t.d < 220 && (m.length > 1 && low < 0.75 || hit.filter((f) => f.d < 220).length > 1))) continue; }
    // 이바르: 장막은 적의 발밑이나 쫓아오는 길목에, 불빛과 고드름은 물든 적부터, 밤은 여럿이 모였을 때
    else if (s.id === 'auroraveil') { if (t.d > s.range + 90) continue; at = fleeing ? toward(Math.min(0.5, 90 / Math.max(1, t.d))) : t.d < s.range ? lead(a, t.u, 0.35, K.miss * 0.5) : toward(s.range / t.d); }
    else if (s.id === 'lampsweep') { const v = near.find((f) => dyed(a, f.u, h.side) && f.d < s.range * 0.9) ?? t; if (v.d > s.range * 0.88) continue; at = { ...v.u.pos }; }
    else if (s.id === 'icehunt') { const v = foes(a, h).find((f) => dyed(a, f, h.side) && dist(f.pos, u.pos) < s.range + ICE.seek * 0.7); if (v) { const l = dist(v.pos, u.pos), k = Math.min(1, s.range / Math.max(1, l)); at = { x: u.pos.x + (v.pos.x - u.pos.x) * k, y: u.pos.y + (v.pos.y - u.pos.y) * k }; } else if (t.d > s.range + s.size * 0.3 || !fleeing && h.cds[0] < 1.2 && thin > 0.35) continue; }
    else if (s.id === 'skyfall') { const n = hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size * 0.85).length; if (t.d > s.range + s.size * 0.4 || n < (thin < 0.6 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 ? 1 : 2)) continue; }
    // 메리디아: 해시계는 적이 안에 들되 내 쪽으로 조금 당겨 세우고, 한낮은 볕에 든 적부터, 정오는 여럿이 모였을 때
    else if (s.id === 'sundial') { if (canPoint(a, h) || t.d > s.range + s.size * 0.5) continue; at = fleeing ? toward(Math.min(0.5, 90 / Math.max(1, t.d))) : toward(Math.min(0.8, s.range / Math.max(1, t.d))); }
    else if (s.id === 'highnoon') { const v = near.find((f) => lit(a, f.u, h.side) && f.d < s.range + s.size * 0.4) ?? t; if (v.d > s.range + s.size * 0.4) continue; at = lead(a, v.u, 0.65, K.miss); }
    else if (s.id === 'windup') { if (!(t.d < u.stats.attackRange + 60) && !(fleeing && t.d < 240)) continue; }
    else if (s.id === 'twelvenoons') { const n = hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size * 0.85).length; if (t.d > s.range + s.size * 0.4 || n < (thin < 0.6 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 ? 1 : 2)) continue; }
    // 누비: 떼는 think 가 보낸다. 가루는 떼 곁에 적이 있을 때, 답장은 함께 싸우는 자리에
    else if (s.id === 'sendflock') continue;
    else if (s.id === 'seedparcel') { if (t.d > s.range + s.size * 0.4) continue; if (fleeing) at = toward(0.5); }
    else if (s.id === 'sneezedust') { const f = h.errand.flock; if (!f || f.mode === 'go' || !near.some((q) => dist(q.u.pos, f) < s.size * 0.85)) continue; }
    else if (s.id === 'skyreply') { const m = pals(a, h, u, 480), low = Math.min(...m.map((v) => v.hp / v.stats.maxHp)), n = hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size * 0.85).length; if (t.d > s.range + s.size * 0.3 || !(n > 1 || m.length > 1 && low < 0.65 || thin < 0.5 || fleeing)) continue; }
    // 라엘: 별은 적의 둘레에 돌아가며 놓아 좁은 세모로 가두고, 옮기기는 별자리가 적을 놓쳤을 때, 별똥별은 별자리 안의 적부터
    else if (s.id === 'starhang') { if (t.d > s.range + 70) continue; const hangs = starsOf(a, h).slice(-2), c = lead(a, t.u, 0.5, K.miss * 0.5), w0 = Math.atan2(u.pos.y - t.u.pos.y, u.pos.x - t.u.pos.x) + (b.nextId % 3) * 0.2 + starsOf(a, h).length * 2.094, far = hangs.find((p) => Math.hypot(c.x + Math.cos(w0) * 85 - p.pos.x, c.y + Math.sin(w0) * 85 - p.pos.y) > SIGN.far - 10), w = far ? Math.atan2(far.pos.y - c.y, far.pos.x - c.x) : w0, /* 적이 옮겨 가 이어지지 않을 만큼 벌어졌으면 먼저 건 별 쪽에 건다 */ q = fleeing ? toward(0.45) : { x: c.x + Math.cos(w) * 85, y: c.y + Math.sin(w) * 85 }, l = Math.max(1, dist(q, u.pos)), k = Math.min(1, s.range / l); at = { x: u.pos.x + (q.x - u.pos.x) * k, y: u.pos.y + (q.y - u.pos.y) * k }; }
    else if (s.id === 'comet') { const g = signs(a, h), v = (g && near.find((f) => f.d < s.range && inTri(f.u.pos, g.p, f.u.radius))) ?? t; if (v.d > s.range + s.size * 0.4) continue; at = lead(a, v.u, COMET.late, K.miss); }
    else if (s.id === 'starshift') { const l = starsOf(a, h), g = signs(a, h); if (!l.length || t.d > s.range + 40 || !fleeing && (l.length < 2 || g && near.some((f) => inTri(f.u.pos, g.p, f.u.radius)))) continue; at = fleeing ? toward(0.6) : lead(a, t.u, 0.5, K.miss * 0.5); }
    else if (s.id === 'polestar' || s.id === 'allin') { const n = hit.filter((f) => dist(f.u.pos, t.u.pos) < s.size * 0.9).length; if (t.d > s.range + s.size * 0.4 || n < (thin < 0.6 || fleeing || u.hp / u.stats.maxHp < 0.5 || pals(a, h, u, 420).length > 1 ? 1 : 2)) continue; at = lead(a, t.u, 0.5, K.miss * 0.5); }
    // 리코: 패는 셋이 모였거나, 겹쳤거나, 끝낼 적이 있거나, 쫓길 때 편다. 밑장 빼기는 쫓아가거나 판돈이 걸린 적에게
    else if (s.id === 'playhand') { const l = h.fate.hand, n = kinds(l); if (t.d > s.range * 0.92 || !(n > 2 || broken(l) || n === 2 && (thin < 0.5 || h.cds[1] > 2) || l.length && (thin < 0.25 || fleeing && (l.includes('boots') || l.includes('heart'))))) continue; at = lead(a, t.u, 0.35, K.miss * 0.6); }
    else if (s.id === 'slipcard') { if (fleeing || t.d < 60 || t.d > s.range + 130 || u.hp / u.stats.maxHp < 0.4 || enemyTowerAt(a, h, t.u.pos, 0) && thin > 0.3 || near.filter((f) => dist(f.u.pos, t.u.pos) < 280).length > pals(a, h, u, 480).length + (thin < 0.5 || staked(a, t.u) ? 1 : 0)) continue; at = toward(Math.max(0.25, Math.min(s.range, t.d - 70) / t.d)); }
    else if (s.id === 'raisestake') { if (t.d > s.range + s.size * 0.4 || !fleeing && staked(a, t.u)) continue; at = lead(a, t.u, STAKE.late, K.miss); }
    else if (ANNALS.has(s.id)) { const q = annalAim(a, h, u, s, { t, near, hit, fleeing, thin, tower: !!enemyTowerAt(a, h, t.u.pos, 0), lead: (v, late) => lead(a, v, late, K.miss * 0.6) }); if (!q) continue; at = q; } // 칼릭스 (annalai.ts)
    else if (FRONTS.has(s.id)) { const q = frontAim(a, h, u, s, { t, near, hit, fleeing, thin, tower: !!enemyTowerAt(a, h, t.u.pos, 0), lead: (v, late) => lead(a, v, late, K.miss * 0.6) }); if (!q) continue; at = q; } // 모스 (frontai.ts)
    else if (BOLTS.has(s.id)) { const q = boltAim(a, h, u, s, { t, near, hit, fleeing, thin, tower: !!enemyTowerAt(a, h, t.u.pos, 0), lead: (v, late) => lead(a, v, late, K.miss * 0.6) }); if (!q) continue; at = q; } // 이르마 (boltai.ts)
    else if (ROWS.has(s.id)) { const q = rowAim(a, h, u, s, { t, near, hit, fleeing, thin, tower: !!enemyTowerAt(a, h, t.u.pos, 0), lead: (v, late) => lead(a, v, late, K.miss * 0.6) }); if (!q) continue; at = q; } // 도르 (rowai.ts)
    else if (SURGES.has(s.id)) { const q = surgeAim(a, h, u, s, { t, near, hit, fleeing, thin, tower: !!enemyTowerAt(a, h, t.u.pos, 0), lead: (v, late) => lead(a, v, late, K.miss * 0.6) }); if (!q) continue; at = q; } // 라훈 (surgeai.ts)
    else if (TOWS.has(s.id)) { const q = towAim(a, h, u, s, { t, near, hit, fleeing, thin, tower: !!enemyTowerAt(a, h, t.u.pos, 0), lead: (v, late) => lead(a, v, late, K.miss * 0.6) }); if (!q) continue; at = q; } // 타래 (towai.ts)
    else if (DUSKS.has(s.id)) { const q = duskAim(a, h, u, s, { t, near, hit, fleeing, thin, tower: !!enemyTowerAt(a, h, t.u.pos, 0), lead: (v, late) => lead(a, v, late, K.miss * 0.6) }); if (!q) continue; at = q; } // 베스페르 (duskai.ts)
    // 도하: 찌르기는 창끝이 닿게, 갈고리는 이길 만한 싸움에 끼어들 때, 넘기는 붙은 적의 옆으로, 사냥은 끝낼 만하거나 함께 싸울 때
    else if (s.id === 'spearthrust') { if (t.d > s.range * 0.98) continue; }
    else if (s.id === 'cliffhook') { if (fleeing || t.d < 120 || t.d > s.range * 0.95 || u.hp / u.stats.maxHp < 0.45 || enemyTowerAt(a, h, t.u.pos, 0) && thin > 0.3 || near.filter((f) => dist(f.u.pos, t.u.pos) < 280).length > pals(a, h, u, 480).length + (thin < 0.5 ? 1 : 0)) continue; at = lead(a, t.u, t.d / 1000, K.miss * 0.6); }
    else if (s.id === 'polevault') {
      if (fleeing || t.d > s.range || t.d > 130 && !has(h, 'spring') || u.hp / u.stats.maxHp < 0.35 || enemyTowerAt(a, h, t.u.pos, 0) && thin > 0.3) continue; const w = Math.atan2(t.u.pos.y - u.pos.y, t.u.pos.x - u.pos.x) + br.strafe * 0.5, l = Math.min(s.range, t.d + 45);
      at = { x: u.pos.x + Math.cos(w) * l, y: u.pos.y + Math.sin(w) * l }; if (!clearPath(at)) continue;
    }
    else if (s.id === 'beasthunt') { if (fleeing || t.d > s.range * 0.82 || u.hp / u.stats.maxHp < 0.3 || enemyTowerAt(a, h, t.u.pos, 0) && thin > 0.4 || !(thin < 0.65 || pals(a, h, u, 460).length > 1 || near.length < 2)) continue; at = lead(a, t.u, HUNT.late + t.d / HUNT.fly, K.miss * 0.8); }
    // 아레: 선은 적의 바로 등 뒤에(쫓길 때는 나와 적 사이에), 밀어서 넘길 수 있으면 민다. 돌은 넘은 자에게 먼저, 결투장은 이길 만한 하나에게
    else if (s.id === 'drawline') { if (t.d > s.range + 10 || lineOf(a, h) && !fleeing && h.cds[2] < 2 && near.some((f) => { const p = lineOf(a, h)!; return dist(f.u.pos, p.pos) < 150; })) continue; at = fleeing ? toward(0.45) : toward(Math.min(s.range, t.d + 26) / t.d); }
    else if (s.id === 'partstone') { const m = hit.find((f) => crossedBy(a, a.info.get(f.u.uid), h)); if (!m && !fleeing && (h.cds[0] < 1.5 || lineOf(a, h) && h.cds[2] < 1) && thin > 0.3) continue; at = lead(a, (m ?? t).u, STONE.late * (m ? 0.8 : 1), K.miss * (m ? 0.5 : 1)); }
    else if (s.id === 'standback') {
      const p = lineOf(a, h), v = near.filter((f) => f.d < PUSH.far * 0.92), over = p && v.find((f) => { const w = Math.atan2(f.u.pos.y - u.pos.y, f.u.pos.x - u.pos.x), q = { x: u.pos.x + Math.cos(w) * (PUSH.far + 40), y: u.pos.y + Math.sin(w) * (PUSH.far + 40) }, [A, B] = endsOf(p); return meets(f.u.pos, q, A, B); });
      const pick = over ?? (fleeing || u.hp / u.stats.maxHp < 0.45 || thin < 0.2 ? v[0] : v.find((f) => f.d < 80 && f.h.def.melee)); if (!pick) continue; at = { ...pick.u.pos };
    }
    else if (s.id === 'duelring') { const mine = u.hp / u.stats.maxHp; if (fleeing || t.d > s.range || mine < 0.4 || enemyTowerAt(a, h, t.u.pos, 60) || enemyTowerAt(a, h, u.pos, 20) || !(thin < 0.55 || mine > thin + 0.1 && (near.length > 1 || thin < 0.75))) continue; at = lead(a, t.u, RING.late, K.miss * 0.4); }
    // 타마르: 바람길은 쫓을 때 적 쪽으로, 달아날 때 등 뒤에 바람을 받게. 작살은 바람길 위의 적을 먼저. 돛은 맞붙었을 때, 폭풍은 여럿이 맞설 때
    else if (s.id === 'callwind') { if (windAt(a, h.side, u.pos) && !fleeing) continue; if (fleeing) { if (t.d > 340 || Math.hypot(h.move.x, h.move.y) < 0.1) continue; at = { x: u.pos.x + h.move.x * 300, y: u.pos.y + h.move.y * 300 }; } else { if (t.d > s.range * 0.85) continue; at = lead(a, t.u, WIND.late, K.miss * 0.7); } }
    else if (s.id === 'harpoonrain') { const v = near.find((f) => f.d < s.range + s.size * 0.4 && windAt(a, h.side, f.u.pos)) ?? t; if (v.d > s.range + s.size * 0.4) continue; at = lead(a, v.u, 0.55, K.miss); }
    else if (s.id === 'opensail') { const m = pals(a, h, u, s.range); if (!m.some((v) => near.some((f) => dist(f.u.pos, v.pos) < 330)) || !(fleeing || m.some((v) => b.time - (v.hurtAt ?? -99) < 1.2) || m.length > 1 && t.d < 260) || !fleeing && m.length < 2 && charged(h) && u.hp / u.stats.maxHp > 0.85) continue; }
    else if (s.id === 'stormfront') { const n = near.filter((f) => f.d < 560).length, m = pals(a, h, u, 480).length; if (t.d > 520 || n < (thin < 0.55 || m > 1 || fleeing ? 1 : 2)) continue; at = lead(a, t.u, 0.7, K.miss * 0.5); }
    // 덫: 다가오는 적과 나 사이에. 쫓길 때는 발밑에
    else if (s.id === 'trap') { if (t.d > s.range + 160) continue; at = fleeing ? { ...u.pos } : toward(Math.min(0.75, s.range / Math.max(1, t.d))); }
    // 허물 벽: 닿으면 적의 발밑에 세워 독 껍질로 터뜨릴 자리를 만든다
    else if (s.id === 'wall') { if (fleeing || t.d > s.range + s.size) continue; at = t.d <= s.range ? { ...t.u.pos } : toward(s.range / t.d); }
    else if (s.id === 'molt' && !sink) { const sick = a.heroes.filter((o) => { const v = o.side === h.side ? bodyOf(a, o) : null; return v && dist(v.pos, u.pos) < s.size && v.hp < v.stats.maxHp * 0.55; }).length; if (sick < 2 && u.hp / u.stats.maxHp > 0.4) continue; }
    else
    switch (s.use) {
      // 선로: 붙으러 갈 때 적 쪽으로 (달아날 때는 물러남 판단이 본진 쪽으로 깐다)
      case 'path': if (fleeing || t.d < 230 || t.d > s.range + 200 || enemyTowerAt(a, h, t.u.pos, 0)) continue; at = toward(1); break;
      // 어둠: 싸움터 위에. 나와 적이 함께 들도록 그 사이에 드리운다
      case 'shade':
        if (s.aim === 'self') { const n = near.filter((f) => f.d < s.size * 0.8).length; if (n < (thin < 0.6 || u.hp / u.stats.maxHp < 0.5 ? 1 : 2)) continue; break; }
        if (t.d > s.range + s.size * 0.5) continue; at = fleeing ? { ...u.pos } : toward(Math.min(0.6, s.range / Math.max(1, t.d))); break;
      // 씨앗: 싸움터와 우리 사이에. 싹은 우리 편을 고치고, 자란 덤불은 다가오는 적을 붙잡는다
      case 'plant': if (fleeing || t.d > s.range + s.size) continue; at = toward(Math.min(0.5, 150 / Math.max(1, t.d))); break;
      // 여럿이 모였을 때를 기다리지만, 내가 곧 쓰러질 참이면 하나에게라도 쓴다
      case 'mass': if (hit.filter((f) => f.d < Math.max(160, s.range * (i === 3 && sink ? 0.95 : 0.75))).length < (thin < 0.5 || i === 3 && sink ? 1 : 2)) continue; break;
      case 'line': if (fleeing || !(i === 3 && sink) && thin > 0.55 || near[0].d < (i === 3 && sink ? 70 : 160)) continue; break;
      case 'kill': if (!(i === 3 && sink) && (thin > 0.65 || fleeing)) continue; break;
      case 'call': if (t.d > 330) continue; break;
      case 'close': if (t.d > s.size * 0.85) continue; break;
      case 'aid': if (s.id === 'rewind') { if (!lost(a, h, s.range)) continue; break; }
        if (s.aim === 'point') {
          // 거름: 닿는 우리 영웅 가운데 가장 다친 이에게. 다친 이가 없으면 다 자라지 않은 내 식물에
          const sick = a.heroes.map((o) => (o.side === h.side ? bodyOf(a, o) : null)).filter((v): v is UnitState => !!v && dist(v.pos, u.pos) < s.range && v.hp < v.stats.maxHp * 0.6).sort((p, q) => p.hp / p.stats.maxHp - q.hp / q.stats.maxHp)[0];
          const bed = sick ? null : plantsOf(a, h).find((v) => dist(v.pos, u.pos) < s.range && (a.info.get(v.uid)?.plant?.stage ?? 2) < 2);
          if (!sick && !bed) continue; at = { ...(sick ?? bed)!.pos }; break;
        } if (u.hp / u.stats.maxHp > 0.6 && !a.heroes.some((o) => { const v = o.side === h.side && o !== h ? bodyOf(a, o) : null; return !!v && dist(v.pos, u.pos) < s.range && v.hp < v.stats.maxHp * 0.55; })) continue; break; // 곁의 다친 우리 편도 살핀다
      // 밀어내는 바람: 붙어서 때리는 중에는 적을 떼어 놓지 않는다. 쫓길 때와 주먹이 닿지 않을 때만
      case undefined: if (s.id === 'palm' && !fleeing && t.d < u.stats.attackRange + t.u.radius + 45) continue; break;
      case 'buff': if (fleeing && !(i === 3 && sink) || t.d > u.stats.attackRange + 90) continue; break;
      // 숨기: 아직 붙지 않았을 때 몰래 다가간다
      case 'hide': if (t.d < 130 || t.d > 460 || fleeing || u.hp / u.stats.maxHp < 0.5 || (thin > 0.8 && near.length > 1) || enemyTowerAt(a, h, t.u.pos, 0)) continue; break;
      case 'dash': {
        if (fleeing) continue;
        // 뛰어드는 스킬은 끝낼 수 있거나 우리가 우세할 때만, 포탑 아래로는 안 뛴다
        const good = thin < (vanguard(h) ? 0.7 : 0.3) && u.hp / u.stats.maxHp > 0.45;
        if (!good || t.d < 90 || enemyTowerAt(a, h, t.u.pos, 0)) continue;
        break;
      }
    }
    if (cast(a, h, i, at ?? (s.aim === 'self' ? u.pos : lead(a, t.u, 0.5 + (LATE[s.id] ?? 0) * 1.5, K.miss)))) { done(); return; }
  }
}

/** 병사가 뭉쳐 있으면 범위 스킬로 쓸어 담는다 (뛰어드는 스킬과 궁극기는 아낀다) */
function sweep(a: ArenaState, h: HeroSt, u: UnitState): void {
  const b = a.b, br = h.brain;
  if (b.time < br.castAt || rand(b) > 0.25) return;
  const mob = a.b.units.filter((m) => m.side !== h.side && m.hp > 0 && soldier(kindOf(a, m)) && seen(a, h.side, m));
  for (const i of [0, 1, 2]) {
    const s = skillNow(a, h, i);
    if (BOLTS.has(s.id)) { const q = canCast(a, h, i) ? boltSweep(a, h, u, s) : null; if (q && cast(a, h, i, q)) { br.castAt = b.time + 1.2 + rand(b) * 1.2; return; } continue; }
    if (!canCast(a, h, i) || s.id === 'hookline' || s.id === 'comeon' || s.id === 'shoulderline' || s.id === 'lens' || s.id === 'knell' || idleUse(s) || s.use === 'hold' && s.id !== 'doorbash' && s.id !== 'crater' && s.id !== 'sundial' || s.id === 'crater' && canBlow(a, h) || s.id === 'sundial' && canPoint(a, h) || s.id === 'sendflock' || s.id === 'sneezedust' || s.use === 'buff' || s.id === 'palm' || s.id === 'bulkhead' || s.id === 'deadeye' || s.id === 'axe' && h.rove.axe || s.id === 'liftup' && canThrow(a, h) || s.id === 'standback') continue; // 장풍은 병사 줄을 흩뜨릴 뿐이다
    if (s.id === 'crystalchain') { const l = mob.filter((m) => dist(m.pos, u.pos) < s.range && blightOf(a, m) > 1); if (l.length < 3 || l.reduce((x, m) => x + blightOf(a, m), 0) < 9) continue; } // 결정은 쌓인 것이 있어야 터진다
    if (s.id === 'echodouble' && canSwap(a, h)) continue;
    let best: UnitState | null = null, n = 2;
    if (s.id === 'threads') n = mob.filter((m) => shocked(a, h, m, u.pos)).length;
    else if (s.id === 'worms') n = mob.filter((m) => dist(m.pos, u.pos) < s.range).length - 1; // 벌레는 병사 줄과 맞붙을 때
    else if (s.aim === 'self') n = mob.filter((m) => dist(m.pos, u.pos) < s.size).length;
    else for (const c of mob) {
      if (dist(c.pos, u.pos) > s.range) continue;
      const k = mob.filter((m) => dist(m.pos, c.pos) < (s.aim === 'dir' ? 90 : s.size)).length;
      if (k > n) { n = k; best = c; }
    }
    if (n >= 3 && (s.aim === 'self' || best) && cast(a, h, i, best ? best.pos : u.pos)) { br.castAt = b.time + 1.6 + rand(b) * 1.4; return; }
  }
}

/** 사람의 자동 공격이 병사보다 먼저 다가가 볼 영웅의 거리 (사거리 밖으로 이만큼까지) */
export const CHASE = 220;
/** 더 가까운 병사·괴수·건물을 두고 영웅에게 다가갈 만한 걸음: 보통 · 때리던 영웅이거나 네 대 안에 쓰러질 영웅. 이보다 멀면 손 닿는 것을 친다 */
export const REACHING = { step: 70, keen: 140, hits: 4, /** 내 걸음의 이만큼보다 빨리 달아나는 영웅은, 이 시간(초) 안에 따라잡지 못하면 두고 곁의 것을 친다 (곧 쓰러질 영웅은 step 까지 쫓는다) */ flee: 0.5, wait: 0.4 };
/** 달아나는 영웅을 곧 따라잡지 못하나 */
const outruns = (u: UnitState, t: UnitState, gap: number): boolean => { const x = t.pos.x - u.pos.x, y = t.pos.y - u.pos.y, v = (t.vel.x * x + t.vel.y * y) / (Math.hypot(x, y) || 1), my = u.stats.moveSpeed; return v >= my * REACHING.flee && gap > (my - v) * REACHING.wait; };
/** 그 영웅을 치러 가면 적 포탑이나 본진의 사거리에 새로 들어서는데, 대신 맞아 줄 우리 병사가 그 안에 없나 */
function soleTarget(a: ArenaState, h: HeroSt, u: UnitState, t: UnitState): boolean {
  const d = dist(t.pos, u.pos) || 1, k = Math.max(0, d - u.stats.attackRange - t.radius - u.radius) / d, to = { x: u.pos.x + (t.pos.x - u.pos.x) * k, y: u.pos.y + (t.pos.y - u.pos.y) * k };
  for (const w of living(a, other(h.side))) { const q = kindOf(a, w); if (q !== 'tower' && q !== 'core') continue; const r = w.stats.attackRange + w.radius; if (dist(w.pos, to) < r + u.radius && dist(w.pos, u.pos) >= r + u.radius && !a.b.units.some((m) => m.side === h.side && m.hp > 0 && soldier(kindOf(a, m)) && dist(m.pos, w.pos) < r)) return true; }
  return false;
}
/** 손을 대신해 고를 상대: 곧 쓰러질 영웅 → 다른 영웅 → 약한 병사 → 싸우는 괴수 → 건물 */
export function pickTarget(a: ArenaState, h: HeroSt, u: UnitState, extra: number): UnitState | null {
  const post = h.ai ? null : postAhead(a, h, u) ?? pegAhead(a, h, u); if (post) return post; // 결투장의 벽 쪽으로 밀며 공격하면 벽을 친다
  const f = unitOf(a, h.focus);
  if (f && (h.ai || (h.attack && !guarded(a, f) && seen(a, h.side, f)))) return f;
  let best: UnitState | null = null, score = Infinity, hero: { gap: number; keen: boolean; sure: boolean } | null = null, rest: UnitState | null = null, low = Infinity, near: UnitState | null = null, least = Infinity; // hero: 고른 영웅까지의 걸음 · rest: 영웅 말고 가장 칠 만한 것 · near: 그 가운데 걷지 않고 닿는 것
  for (const t of preyOf(a, h.side)) {
    if (guarded(a, t) || !seen(a, h.side, t)) continue;
    const husk = kindOf(a, t) === 'husk'; if (husk && (h.ai || a.info.get(t.uid)!.wall !== undefined && a.bounds.some((p) => p.id === a.info.get(t.uid)!.wall && p.side === h.side))) continue; // 영웅은 허물에 속지 않는다 (사람은 다른 상대가 없을 때만 친다)
    const gap = dist(t.pos, u.pos) - t.radius - u.radius - u.stats.attackRange;
    const foe = heroOf(a, t);
    if (gap > (foe && extra > 0 && !h.ai ? CHASE : extra)) continue;
    if (!h.ai && !h.attack && kindOf(a, t) === 'beast' && a.info.get(t.uid)?.rage == null) continue; // 단추를 누르지 않았으면 가만있는 괴수를 건드리지 않는다
    if (foe && !h.ai) { // 사람: 평타 몇 대면 쓰러지나로 고른다. 때리던 상대는 두 대쯤 차이까지만 붙든다
      const left = t.hp * (100 + (a.info.get(t.uid)?.armor ?? 0)) / 100 / Math.max(1, u.stats.attackDamage), v = Math.min(60, left) * 10 + Math.max(0, gap) * 0.8 - (h.attack && t.uid === u.targetUid ? 20 : 0);
      if (v < score) { score = v; best = t; hero = { gap, keen: left <= REACHING.hits || t.uid === u.targetUid, sure: left <= REACHING.hits }; } continue;
    }
    const s = (foe ? 0 : soldier(kindOf(a, t)) ? 1000 : kindOf(a, t) === 'beast' ? 1500 : husk ? 3000 : 2000) + Math.max(0, gap) * 4 + (t.hp / t.stats.maxHp) * 120 - (!h.ai && gap <= 0 && finishing(a, h, u, t) ? FINISH.pull : h.attack && t.uid === u.targetUid ? 160 : 0); // 때리던 상대를 쉽게 놓지 않되, 사람의 손은 한 대면 쓰러질 병사를 먼저 친다
    if (s < score) { score = s; best = t; }
    if (!h.ai && !husk && s < low) { low = s; rest = t; }
    if (!h.ai && !husk && gap <= 0 && s < least && !(kindOf(a, t) === 'beast' && a.info.get(t.uid)?.rage == null)) { least = s; near = t; }
  }
  if (near) { rest = near; if (!hero) return near; } // 손 닿는 것(때리던 괴수, 포탑, 설치물)을 두고 다른 병사에게 걸어가지 않는다
  if (hero && near && best && hero.gap > 0 && (outruns(u, best, hero.gap - (hero.sure ? REACHING.step : 0)) || !hero.sure && soleTarget(a, h, u, best))) return near; // 따라잡지 못할 영웅, 포탑이 나만 노릴 자리의 영웅에게는 닿는 것을 두고 가지 않는다
  if (hero && rest && hero.gap - Math.max(0, dist(rest.pos, u.pos) - rest.radius - u.radius - u.stats.attackRange) > (hero.keen ? REACHING.keen : REACHING.step)) return rest; // 멀리 있는 영웅을 쫓느라 곁의 병사를 두고 걸어가지 않는다
  return best;
}

/** 적의 쉼터 가장자리에서는 안으로 들어가는 걸음만 덜어 낸다 */
export function shun(h: HeroSt, u: UnitState): void {
  const c = HAVEN_POS[other(h.side)], x = u.pos.x - c.x, y = u.pos.y - c.y, l = Math.hypot(x, y) || 1, into = (h.move.x * x + h.move.y * y) / l;
  if (l < FOUNTAIN_R + 30 && into < 0) h.move = { x: h.move.x - x / l * into, y: h.move.y - y / l * into };
}
