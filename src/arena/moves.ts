/**
 * 0.3.0 부터 들어온 영웅의 스킬과, 여러 걸음에 걸쳐 이어지는 궁극기.
 * 그림은 원작 연출(state.ultRuns 를 읽는 층)을 그대로 쓰고, 피해와 규칙은 여기서 정한다.
 */
import { powLv } from './heroes';
import { art, enter, act } from './diary';
import { helpless } from './dread';
import { ease, power, vigor } from './grade';
import { BEYOND, LAYER, MARCH, REWOUND, SIEGE, foldTo, layTrap, marching, refuge, repair, sendAway, sendBack, setSiege, sieged, swapLayer } from './phase';
import { STEP } from '../engine/simulation';
import { GENESIS, LANCE, sentencedBy } from './writ';
import { DESCENT_HEIGHT } from '../engine/exmachina';
import { emit, explosionFx, sound } from '../engine/fx';
import { blockedAt, navOf } from '../engine/nav';
import { rand } from '../engine/rng';
import { BLOOD_COLOR } from '../engine/deep';
import { ballRadius, wallFront } from '../engine/avalanche';
import type { Side, Snowball, UltRun, UnitState, Vec2, VerdictMark } from '../engine/types';
import type { ArenaSkill } from './heroes';
import { ARENA_MISSION, MAP_H, MAP_W } from './map';
import { BROOD, detonate, feast, hatch, molt, seize, shed, sporeCloud, wall } from './brood';
import { DARK, RAIL, SEASON, addField, compost, railUnder, ripen, sow } from './ground';
import { isRisen } from './risen';
import { PROOF, addUnit, blast, bodyOf, boost, burrow, refreshHero, gearMul, fill, forgeOf, d2, dist, guarded, heal, heroOf, hurt, kindOf, leap, living, preyOf, slow, startFx, stun, unitOf, type ArenaState, type HeroSt, type HitFrom } from './rules';

type Of<K extends UltRun['kind']> = Extract<UltRun, { kind: K }>;
export type Run = { /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number } & (
  | { kind: 'storm'; hero: number; uid: number; until: number; next: number; dmg: number; size: number; at: Vec2; vis: Of<'phaseStorm'> }
  | { kind: 'dive'; hero: number; uid: number; land: number; to: Vec2; dmg: number; size: number; vis: Of<'meteorDive'> }
  | { kind: 'abyss'; hero: number; uid: number; fire: number; dir: number; dmg: number; width: number; vis: Of<'abyssShot'> }
  | { kind: 'descent'; hero: number; uid: number; land: number; to: Vec2; dmg: number; size: number; vis?: undefined }
  | { kind: 'lance'; hero: number; uid: number; dir: number; born: number; n: number; dmg: number; size: number; len: number; /** 둘째 찌르기가 파고든 때 (그림) */ dash?: number; vis?: undefined }
  | { kind: 'genesis'; hero: number; uid: number; until: number; next: number; round: number; dmg: number; size: number; vis: Of<'genesis'> }
  | { kind: 'heart'; hero: number; uid: number; at: number; target: number | null; dmg: number; size: number; vis: Of<'heartbeat'> }
  | { kind: 'kaleido'; hero: number; uid: number; until: number; next: number; dmg: number; size: number; vis?: Of<'kaleidoscope'> }
  | { kind: 'requiem'; hero: number; uid: number; until: number; next: number; dmg: number; size: number; vis: Of<'requiem'> }
  | { kind: 'nova'; hero: number; uid: number; until: number; next: number; dmg: number; size: number; vis?: undefined }
  | { kind: 'ball'; hero: number; uid: number; ball: Snowball; dmg: number; reach: number; vis?: undefined }
  | { kind: 'wall'; hero: number; uid: number; dmg: number; vis: Of<'avalancheWall'> }
  | { kind: 'verdict'; hero: number; uid: number; mark: VerdictMark; vis?: undefined }
  | { kind: 'later'; hero: number; uid: number; at: number; what: 'hatch' | 'seize' | 'wall' | 'venom' | 'molt' | 'back' | 'beyond'; pos: Vec2; dir: number; dmg: number; size: number; vis?: undefined }
  | { kind: 'train'; hero: number; uid: number; from: Vec2; to: Vec2; start: number; until: number; dmg: number; blast: number; size: number; width: number; hit: number[]; next: number; vis?: undefined }
  | { kind: 'rampage'; hero: number; uid: number; until: number; next: number; dmg: number; size: number; radius: number; vis?: undefined });

const inMap = (p: Vec2): boolean => { const nav = navOf(ARENA_MISSION); return p.x > 40 && p.y > 40 && p.x < MAP_W - 40 && p.y < MAP_H - 40 && !(nav && blockedAt(nav, p)); };
/** 밀리지도 끌리지도 묶이지도 않는 것: 건물과 식물, 허물 */
const solid = (a: ArenaState, u: UnitState): boolean => { const k = kindOf(a, u); return k === 'tower' || k === 'core' || k === 'plant' || k === 'husk'; };

/** 두 점을 잇는 줄(반폭 w)에 닿는 적 모두에게 */
function line(a: ArenaState, side: Side, p: Vec2, q: Vec2, w: number, dmg: number, from: HitFrom, each?: (u: UnitState) => void): void {
  const dx = q.x - p.x, dy = q.y - p.y, ll = dx * dx + dy * dy || 1;
  for (const u of [...preyOf(a, side)]) {
    const k = Math.max(0, Math.min(1, ((u.pos.x - p.x) * dx + (u.pos.y - p.y) * dy) / ll));
    if (d2(u.pos, { x: p.x + dx * k, y: p.y + dy * k }) > (w + u.radius) ** 2) continue;
    hurt(a, u, dmg, from); if (u.hp > 0) each?.(u);
  }
}
/** at 에서 바깥으로 민다 (건물은 안 밀린다) */
export function push(a: ArenaState, u: UnitState, at: Vec2, by: number): void {
  if (solid(a, u) || guarded(a, u) || isRisen(a.info.get(u.uid))) return;
  const l = dist(u.pos, at) || 1, dx = (u.pos.x - at.x) / l, dy = (u.pos.y - at.y) / l, from = { ...u.pos };
  for (let k = by; k > 4; k -= 10) { const p = { x: u.pos.x + dx * k, y: u.pos.y + dy * k }; if (inMap(p)) { u.pos = p; u.leapFrom = from; u.leapAt = a.b.time; return; } }
}
/** 자리로 끌어온다 (괴수와 건물은 꿈쩍하지 않는다). 겹치지 않게 rest 만큼 떨어뜨린다 */
export function drag(a: ArenaState, u: UnitState, to: Vec2, rest = 28): void {
  if (solid(a, u) || guarded(a, u) || kindOf(a, u) === 'beast' || isRisen(a.info.get(u.uid))) return;
  const l = dist(u.pos, to); if (l < rest + 6) return;
  const from = { ...u.pos };
  for (let k = rest; k < l; k += 12) { const p = { x: to.x + (u.pos.x - to.x) * k / l, y: to.y + (u.pos.y - to.y) * k / l }; if (inMap(p)) { u.pos = p; u.leapFrom = from; u.leapAt = a.b.time; return; } }
}
type Mirror = NonNullable<ArenaState['b']['mirrorFx']>[number]['kind'];
/** 원작 세실리아의 거울 연출을 그 자리에 부른다 */
export function mirrorFx(b: ArenaState['b'], p: Vec2, q: Vec2, kind: Mirror, r = 40): void { (b.mirrorFx ??= []).push({ ax: p.x, ay: p.y, bx: q.x, by: q.y, at: b.time, kind, r }); }
type Tempo = NonNullable<ArenaState['b']['tempoFx']>[number]['kind'];
const tempoFx = (b: ArenaState['b'], p: Vec2, kind: Tempo, r: number): void => { (b.tempoFx ??= []).push({ x: p.x, y: p.y, at: b.time, kind, r }); };
type Forge = NonNullable<ArenaState['b']['forgeFx']>[number]['kind'];
/** 원작 포르낙스의 쇳물 연출 */
export const forgeFx = (b: ArenaState['b'], p: Vec2, kind: Forge, r: number, n?: number): void => { (b.forgeFx ??= []).push({ x: p.x, y: p.y, at: b.time, kind, r, n }); };
const snowFx = (b: ArenaState['b'], p: Vec2, kind: NonNullable<ArenaState['b']['snowFx']>[number]['kind'], r: number): void => { (b.snowFx ??= []).push({ x: p.x, y: p.y, at: b.time, kind, r }); };
/** 원작 카논의 판결 기둥 */
export const verdictAt = (b: ArenaState['b'], u: UnitState): void => { (b.verdictHits ??= []).push({ x: u.pos.x, y: u.pos.y, at: b.time, uid: u.uid, big: true }); };
/** 판결을 적는다: 잠시 뒤 최대 체력의 일부를 잃는다. 카논이 먼저 쓰러지면 없던 일이 된다 */
export function sentence(a: ArenaState, h: HeroSt, t: UnitState): void {
  const b = a.b, now = b.time, mark: VerdictMark = { id: b.nextId++, uid: t.uid, who: h.me ? 'player' : 'allyAI', start: now, until: now + PROOF.wait, vuln: 0, pct: PROOF.share, bossPct: 0, reach: 0 };
  (b.verdicts ??= []).push(mark); a.runs.push({ art: art(), kind: 'verdict', hero: h.id, uid: h.uid!, mark }); sound(b, 'shotRail', t.pos);
}
const prop = (a: ArenaState, kind: 'tentacle' | 'pod' | 'laser' | 'clock', pos: Vec2, after: number, stay: number, size: number, color: string, uid?: number): void => { a.props.push({ kind, uid, pos: { ...pos }, at: a.b.time + after, until: a.b.time + after + stay, size, seed: rand(a.b), color }); };
/** 곁의 우리 영웅들 (자신도) */
const friends = (a: ArenaState, u: UnitState, r: number): Array<[HeroSt, UnitState]> => a.heroes.flatMap((h): Array<[HeroSt, UnitState]> => { const v = h.side === u.side ? unitOf(a, h.uid) : null; return v && v.hp > 0 && dist(v.pos, u.pos) <= r ? [[h, v]] : []; });
const trail = (a: ArenaState, p: Vec2, q: Vec2, color: string, n = 8): void => { for (let k = 0; k <= n; k++) emit(a.b, 'ember', { x: p.x + (q.x - p.x) * k / n, y: p.y + (q.y - p.y) * k / n }, color, { count: 1, speed: 20, life: 0.4, size: 3 }); };
const ahead = (u: UnitState, dir: number, far: number): Vec2 => ({ x: u.pos.x + Math.cos(dir) * far, y: u.pos.y + Math.sin(dir) * far });

/** 석탄 불: 한 번(0.5초)이 떨어질 때 피해의 몇 배인가 · 기관차의 빠르기 · 옆으로 튕기는 거리 · 끝 폭발이 들이받기의 몇 배인가 */
export const COAL_BURN = 0.2, TRAIN_SPEED = 500, TRAIN_PUSH = 85, TRAIN_BLAST = 1.7;

/** 제네시스의 빛기둥이 내릴 적: 영웅 먼저, 그다음 가까운 순으로 넷 */
function pillarsAt(a: ArenaState, u: UnitState, size: number): UnitState[] {
  const h = heroOf(a, u), due = h && sentencedBy(a, h), rank = (t: UnitState) => (t === due ? -1e6 : kindOf(a, t) === 'hero' ? 0 : 1e6) + dist(t.pos, u.pos); // 하나는 늘 선고받은 적에게
  return [...preyOf(a, u.side)].filter((t) => !solid(a, t) && !guarded(a, t) && dist(t.pos, u.pos) < size + t.radius).sort((x, y) => rank(x) - rank(y)).slice(0, 4);
}
export const mend = (a: ArenaState, u: UnitState, by: number, color: string): void => { heal(a, u, by); emit(a.b, 'ember', u.pos, color, { count: 5, speed: 40, life: 0.8, size: 2.8 }); };

/** 스킬을 쓴다. p 는 닿는 거리 안으로 당겨 둔 자리, D 는 레벨·아이템까지 셈한 피해 */
/** 이온의 위상 돌진: 내린 곳 가까이의 적 영웅이 많을수록 덜 다친다. 한 명일 때 step, 셋이면 step 의 세 배 */
export const RINGED = { r: 300, step: 0.15, most: 3 };
const ringed = (a: ArenaState, side: Side, at: Vec2): number => RINGED.step * Math.min(RINGED.most, Math.max(1, a.heroes.filter((q) => { const v = q.side !== side && bodyOf(a, q); return !!v && v.hp > 0 && Math.hypot(v.pos.x - at.x, v.pos.y - at.y) <= RINGED.r; }).length));
export function useMove(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number): void {
  const b = a.b, now = b.time, from: HitFrom = { hero: h.id, uid: u.uid }, col = h.def.color, who = h.me ? 'player' as const : 'allyAI' as const;
  switch (sk.id) {
    /* 케일 */
    case 'throw': case 'slash':
      startFx(a, h, u, { kind: 'beam', width: sk.size, length: sk.range, damagePerSecond: D, duration: 0.35, wave: true }, u.pos, dir, sk.icon, { dmg: D, slow: sk.id === 'throw' ? 0.35 : undefined, slowFor: 1.5 });
      break;
    case 'sweep': startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.35 }, u.pos, dir, sk.icon, { dmg: D, stun: 0.9 }); break;
    case 'charge': case 'phase': {
      const start = { ...u.pos }, to = leap(a, u, p);
      line(a, u.side, start, to, sk.size / 2, D, from, (t) => { if (sk.id === 'charge') stun(a, t, 0.7); else slow(a, t, 0.45, 1.2); });
      trail(a, start, to, col); emit(b, 'ring', to, col, { life: 0.4, size: 70 });
      boost(a, h, sk.id, 2, { taken: sk.id === 'charge' ? 0.3 : ringed(a, u.side, to) });
      break;
    }
    case 'meteor': {
      const to = inMap(p) ? p : { ...u.pos }, land = now + 1.7;
      u.invulnUntil = land + 0.05; u.diveFrom = { ...u.pos }; u.diveTo = { ...to }; u.diveAt = now; u.diveLand = land;
      const vis: Of<'meteorDive'> = { kind: 'meteorDive', who, uid: u.uid, to: { ...to }, land, next: now, radius: sk.size, damage: 0, freeze: 0, push: 0 };
      (b.ultRuns ??= []).push(vis); a.runs.push({ art: art(), kind: 'dive', hero: h.id, uid: u.uid, land, to, dmg: D, size: sk.size, vis });
      emit(b, 'debris', u.pos, '#cfe2ff', { count: 12, speed: 160, life: 0.7, size: 3 });
      break;
    }
    /* 이온 */
    case 'fold':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D * 0.4, delay: 0.35 }, p, dir, sk.icon, { dmg: D * 0.4, stun: 0.9 });
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 1.25 }, p, dir, sk.icon, { dmg: D });
      break;
    case 'storm': {
      const until = now + 3, vis: Of<'phaseStorm'> = { kind: 'phaseStorm', who, uid: u.uid, center: { ...u.pos }, until, next: now, radius: sk.size, interval: 0.25, damage: 0, splash: 0 };
      u.invulnUntil = until; (b.ultRuns ??= []).push(vis);
      a.runs.push({ art: art(), kind: 'storm', hero: h.id, uid: u.uid, until, next: now + 0.15, dmg: D, size: sk.size, at: { ...u.pos }, vis });
      emit(b, 'ring', u.pos, col, { life: 0.8, size: sk.size * 2 }); emit(b, 'flash', u.pos, '#e8fdff', { life: 0.25, size: 90 });
      break;
    }
    /* 테레스 */
    case 'harpoon': {
      const end = ahead(u, dir, sk.range); let best: UnitState | null = null, far = sk.range + 1;
      const cx = Math.cos(dir), cy = Math.sin(dir);
      for (const t of preyOf(a, u.side)) {
        const rx = t.pos.x - u.pos.x, ry = t.pos.y - u.pos.y, along = rx * cx + ry * cy;
        if (solid(a, t) || guarded(a, t) || along < 0 || along > sk.range + t.radius || Math.abs(ry * cx - rx * cy) > sk.size / 2 + t.radius) continue;
        if (along < far) { far = along; best = t; }
      }
      trail(a, u.pos, best ? best.pos : end, '#e2d6b4', 14); sound(b, 'shotRail', u.pos);
      if (!best) break;
      hurt(a, best, D, from);
      if (best.hp <= 0) break;
      const big = kindOf(a, best) === 'beast', to = ahead(u, dir, u.radius + best.radius + 46);
      if (!big && inMap(to) && dist(best.pos, u.pos) > dist(to, u.pos)) { best.leapFrom = { ...best.pos }; best.leapAt = now; best.pos = to; }
      stun(a, best, 0.7);
      break;
    }
    case 'scatter': {
      const cone = (sk.size * Math.PI) / 180;
      for (const t of [...preyOf(a, u.side)]) {
        const l = dist(t.pos, u.pos); if (l > sk.range + t.radius) continue;
        if (Math.cos(Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x) - dir) < Math.cos(cone) && l > t.radius + u.radius) continue;
        hurt(a, t, D, from); if (t.hp > 0) push(a, t, u.pos, 70);
      }
      for (let k = -4; k <= 4; k++) trail(a, u.pos, ahead(u, dir + cone * k / 4, sk.range), '#e2d6b4', 6);
      emit(b, 'debris', ahead(u, dir, 60), '#e2d6b4', { count: 14, speed: 260, life: 0.5, size: 3 }); sound(b, 'shotHeavy', u.pos);
      break;
    }
    case 'tremor':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.3 }, p, dir, sk.icon, { dmg: D, slow: 0.4, slowFor: 2.5, show: 5 });
      break;
    case 'abyss': {
      const fire = now + 1.3, vis: Of<'abyssShot'> = { kind: 'abyssShot', who, uid: u.uid, anchor: { ...u.pos }, dir, start: now, fire, next: now, width: sk.size, damage: 0, bossMul: 1 };
      h.holdUntil = fire; (b.ultRuns ??= []).push(vis);
      a.runs.push({ art: art(), kind: 'abyss', hero: h.id, uid: u.uid, fire, dir, dmg: D, width: sk.size, vis });
      break;
    }
    /* 자르칸 */
    case 'palm': startFx(a, h, u, { kind: 'beam', width: sk.size, length: sk.range, damagePerSecond: D, duration: 0.3, wave: true }, u.pos, dir, sk.icon, { dmg: D, push: 90 }); break;
    case 'boil':
      boost(a, h, 'boil', 6, { aspd: 0.4, steal: 0.12, speed: 0.12 });
      emit(b, 'ring', u.pos, col, { life: 0.7, size: 110 }); emit(b, 'ember', u.pos, col, { count: 16, speed: 90, life: 0.9, size: 3 });
      break;
    case 'grab': {
      const start = { ...u.pos }, to = leap(a, u, p); trail(a, start, to, col);
      let best: UnitState | null = null, far = sk.size;
      for (const t of preyOf(a, u.side)) { const l = dist(t.pos, to) - t.radius - (kindOf(a, t) === 'hero' ? 40 : 0); if (!solid(a, t) && !guarded(a, t) && l < far) { far = l; best = t; } }
      if (!best) break;
      hurt(a, best, D, from);
      if (best.hp <= 0) break;
      // 달려온 쪽(내 등 뒤)으로 메어친다. 괴수는 무거워 제자리에서 기절만 한다
      const back = Math.atan2(start.y - to.y, start.x - to.x);
      if (kindOf(a, best) !== 'beast') for (let k = 130; k > 20; k -= 20) { const q = ahead(u, back, k); if (inMap(q)) { best.leapFrom = { ...best.pos }; best.leapAt = now; best.pos = q; break; } }
      stun(a, best, 0.9); emit(b, 'debris', best.pos, '#6e5546', { count: 12, speed: 200, life: 0.7, size: 3.5 }); sound(b, 'boomSmall', best.pos);
      break;
    }
    case 'heart': {
      let best: UnitState | null = null, far = Infinity;
      for (const t of preyOf(a, u.side)) { const l = dist(t.pos, p) + (kindOf(a, t) === 'hero' ? 0 : 140); if (!solid(a, t) && !guarded(a, t) && dist(t.pos, u.pos) < sk.range + t.radius && dist(t.pos, p) < 160 && l < far) { far = l; best = t; } }
      const at = now + 0.9, vis: Of<'heartbeat'> = { kind: 'heartbeat', who, uid: u.uid, targetUid: best?.uid ?? null, at: { ...(best?.pos ?? p) }, anchor: { ...u.pos }, start: now, hit: at, next: now, beats: 0, mul: 1, damage: 0, radius: sk.size * 0.6, splash: 0, push: 0, bossMul: 1 };
      h.holdUntil = at; boost(a, h, 'heart', 0.9, { taken: 0.5 });
      (b.ultRuns ??= []).push(vis); a.runs.push({ art: art(), kind: 'heart', hero: h.id, uid: u.uid, at, target: best?.uid ?? null, dmg: D, size: sk.size, vis });
      break;
    }
    /* 엑스마키나 */
    case 'verdict': startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.45 }, p, dir, sk.icon, { dmg: D, stun: 0.6 }); break;
    case 'twinlance': a.runs.push({ art: art(), kind: 'lance', hero: h.id, uid: u.uid, dir, born: now, n: 0, dmg: D, size: sk.size, len: sk.range }); u.facing = u.turretAngle = dir; break;
    case 'descent': {
      const to = inMap(p) ? p : { ...u.pos }, land = now + 1.05;
      u.invulnUntil = land + 0.05; u.diveFrom = { ...u.pos }; u.diveTo = { ...to }; u.diveAt = now; u.diveLand = land; u.diveH = DESCENT_HEIGHT * 0.5;
      a.runs.push({ art: art(), kind: 'descent', hero: h.id, uid: u.uid, land, to, dmg: D, size: sk.size });
      emit(b, 'ring', u.pos, col, { life: 0.6, size: 100 }); emit(b, 'ring', to, col, { life: 1, size: sk.size * 2 }); sound(b, 'thrust', u.pos);
      break;
    }
    case 'genesis': {
      const until = now + 3.6, vis: Of<'genesis'> = { kind: 'genesis', who, uid: u.uid, start: now, until, next: now + 0.6, interval: 0.6, pillars: 4, radius: 60, damage: 0, heal: 0, aim: pillarsAt(a, u, sk.size).map((t) => t.uid) };
      u.invulnUntil = until; u.skyFrom = now; u.skyUntil = until;
      (b.ultRuns ??= []).push(vis); a.runs.push({ art: art(), kind: 'genesis', hero: h.id, uid: u.uid, until, next: now + 0.6, round: 0, dmg: D, size: sk.size, vis });
      emit(b, 'ring', u.pos, col, { life: 1.2, size: 260 }); emit(b, 'flash', u.pos, '#fff6df', { life: 0.5, size: 160 }); sound(b, 'thrust', u.pos);
      break;
    }
    /* 브란 */
    case 'stomp':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.3 }, u.pos, dir, sk.icon, { dmg: D, stun: 0.7 });
      emit(b, 'debris', u.pos, '#6b5a44', { count: 14, speed: 200, life: 0.8, size: 4 });
      break;
    case 'furnace':
      h.beamUntil = now + 2;
      startFx(a, h, u, { kind: 'beam', width: sk.size, length: sk.range, damagePerSecond: D, duration: 2 }, u.pos, dir, sk.icon, { dmg: D, follow: true });
      break;
    case 'overdrive':
      boost(a, h, 'overdrive', 7, { atk: 0.25, taken: 0.2, speed: 0.1 });
      emit(b, 'ring', u.pos, '#ff9a3c', { life: 0.7, size: 130 }); emit(b, 'smoke', u.pos, '#6b5a44', { count: 6, speed: 60, life: 1, size: 14 });
      break;
    case 'rampage':
      // 폭주 중에 또 쓰면(연습 판) 하던 것을 이어받는다. 겹쳐 키우면 몸이 끝없이 커져 싸움터 밖으로 밀려난다
      const old = a.runs.find((r): r is Extract<Run, { kind: 'rampage' }> => r.kind === 'rampage' && r.uid === u.uid), body = old?.radius ?? u.radius; if (old) a.runs = a.runs.filter((r) => r !== old);
      a.runs.push({ art: art(), kind: 'rampage', hero: h.id, uid: u.uid, until: now + 7, next: now + 0.2, dmg: D, size: sk.size, radius: body });
      u.radius = body * 1.45; boost(a, h, 'rampage', 7, { taken: 0.3, speed: 0.2 });
      emit(b, 'ring', u.pos, '#ff9a3c', { life: 0.8, size: 160 }); emit(b, 'debris', u.pos, '#6b5a44', { count: 14, speed: 180, life: 0.9, size: 4 });
      break;
    /* 스카디 */
    case 'icevolley': startFx(a, h, u, { kind: 'beam', width: sk.size, length: sk.range, damagePerSecond: D, duration: 0.3, wave: true }, u.pos, dir, sk.icon, { dmg: D, slow: 0.35, slowFor: 1.8 });
      for (let k = -2; k <= 2; k++) trail(a, u.pos, ahead(u, dir + k * 0.045, sk.range), '#dff6ff', 12);
      break;
    case 'chase': {
      const start = { ...u.pos }, to = leap(a, u, p); trail(a, start, to, '#dff6ff', 12); emit(b, 'ring', start, col, { life: 0.4, size: 60 });
      boost(a, h, 'chase', 3, { speed: 0.25, aspd: 0.3 });
      break;
    }
    case 'shards': startFx(a, h, u, { kind: 'bombardment', shells: 10, interval: 0.12, spread: sk.size, shellRadius: 56, damagePerShell: D }, p, dir, sk.icon, { dmg: D, slow: 0.3, slowFor: 1.2 }); break;
    case 'hunt':
      boost(a, h, 'hunt', 8, { atk: 0.3, speed: 0.2 });
      for (const q of a.heroes) { const v = q.side !== h.side ? unitOf(a, q.uid) : null; if (!v || v.hp <= 0) continue; a.info.get(v.uid)!.shownUntil = now + 8 * vigor(); slow(a, v, 0.3, 2); emit(b, 'ring', v.pos, '#bfeaff', { life: 0.9, size: 90 }); }
      emit(b, 'ring', u.pos, col, { life: 1, size: 300 }); emit(b, 'flash', u.pos, '#eaf8ff', { life: 0.3, size: 120 }); emit(b, 'debris', u.pos, '#dff6ff', { count: 20, speed: 240, life: 0.9, size: 3 });
      break;
    /* 세실리아 */
    case 'flare': startFx(a, h, u, { kind: 'beam', width: sk.size, length: sk.range, damagePerSecond: D, duration: 0.25, wave: true }, u.pos, dir, sk.icon, { dmg: D }); mirrorFx(b, u.pos, ahead(u, dir, sk.range), 'reflect'); mirrorFx(b, u.pos, ahead(u, dir, sk.range), 'bounce'); break;
    case 'glare': startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.3 }, u.pos, dir, sk.icon, { dmg: D, stun: 1.1 }); mirrorFx(b, u.pos, u.pos, 'glare', sk.size); break;
    case 'polish': boost(a, h, 'polish', 4, { taken: 0.3, thorns: 0.35 }); mirrorFx(b, u.pos, u.pos, 'polish', 70); mirrorFx(b, u.pos, u.pos, 'charge', 50); break;
    case 'kaleido': {
      // 하늘 무늬는 화면 가운데에 뜨므로 내 영웅일 때만 부른다
      const until = now + 6, vis: Of<'kaleidoscope'> | undefined = h.me ? { kind: 'kaleidoscope', who, start: now, until, range: sk.size, mul: 1 } : undefined;
      if (vis) (b.ultRuns ??= []).push(vis);
      a.runs.push({ art: art(), kind: 'kaleido', hero: h.id, uid: u.uid, until, next: now + 0.4, dmg: D, size: sk.size, vis }); mirrorFx(b, u.pos, u.pos, 'flare', sk.size);
      boost(a, h, 'kaleido', 6, { taken: 0.15 });
      break;
    }
    /* 토니카 */
    case 'round':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.35 }, p, dir, sk.icon, { dmg: D }); startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 1.15 }, p, dir, sk.icon, { dmg: D });
      tempoFx(b, p, 'round', sk.size); tempoFx(b, p, 'ff', sk.size);
      break;
    case 'crescendo':
      for (const [o, v] of friends(a, u, sk.size)) { boost(a, o, 'crescendo', 5, { speed: 0.15, aspd: 0.15, atk: 0.06 }); tempoFx(b, v.pos, 'note', 45); }
      tempoFx(b, u.pos, 'round', sk.size); tempoFx(b, u.pos, 'drum', 50); emit(b, 'ember', u.pos, col, { count: 14, speed: 90, life: 0.9, size: 3 });
      break;
    case 'rest': startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.4 }, p, dir, sk.icon, { dmg: D, stun: 1.1 }); tempoFx(b, p, 'hush', sk.size); break;
    case 'requiem': {
      const until = now + 5.3, vis: Of<'requiem'> = { kind: 'requiem', who, start: now, until, beat: 0, damage: 0, bossMul: 1, noteRadius: 0, noteShield: 0, shieldCap: 0, notes: [], lastAt: now };
      (b.ultRuns ??= []).push(vis); a.runs.push({ art: art(), kind: 'requiem', hero: h.id, uid: u.uid, until, next: now + 0.5, dmg: D, size: sk.size, vis });
      break;
    }
    /* 우르샤 */
    case 'bog': startFx(a, h, u, { kind: 'zone', radius: sk.size, duration: 4, tickInterval: 0.5, damagePerTick: D, slow: 0.3 }, p, dir, sk.icon, { dmg: D, slow: 0.3, slowFor: 0.7 }); break;
    case 'drag':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.45 }, p, dir, sk.icon, { dmg: D, pull: true, stun: 0.5 });
      for (let k = 0; k < 5; k++) { const w = k * 1.257 + dir; prop(a, 'tentacle', { x: p.x + Math.cos(w) * sk.size * 0.72, y: p.y + Math.sin(w) * sk.size * 0.72 }, k * 0.04, 1.5, 0.8, col); }
      break;
    case 'coil':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.35 }, u.pos, dir, sk.icon, { dmg: D, stun: 0.8, mend: (60 + 9 * powLv(h)) * ease(h) });
      for (let k = 0; k < 6; k++) { const w = k * 1.047 + dir; prop(a, 'tentacle', { x: u.pos.x + Math.cos(w) * sk.size * 0.62, y: u.pos.y + Math.sin(w) * sk.size * 0.62 }, k * 0.03, 1.2, 0.62, col); }
      break;
    case 'grasp':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.6 }, p, dir, sk.icon, { dmg: D, stun: 1 });
      startFx(a, h, u, { kind: 'zone', radius: sk.size, duration: 4.2, tickInterval: 0.6, damagePerTick: D, slow: 0.4 }, p, dir, 'ult_ursha', { dmg: D, slow: 0.4, slowFor: 0.8 });
      for (let k = 0; k < 7; k++) { const w = k * 1.047 + dir, r = k ? sk.size * 0.68 : 0; prop(a, 'tentacle', { x: p.x + Math.cos(w) * r, y: p.y + Math.sin(w) * r }, 0.25 + k * 0.06, 4.1, k ? 1.25 : 1.7, col); }
      b.shake = Math.max(b.shake, 0.3);
      break;
    /* 발키리 */
    case 'grenade':
      for (let k = 0; k < 3; k++) { const w = dir + k * 2.094 + 0.6, q = { x: p.x + Math.cos(w) * 38, y: p.y + Math.sin(w) * 38 }; startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.45 + k * 0.16 }, q, dir, sk.icon, { dmg: D, slow: 0.3, slowFor: 1.2 }); trail(a, u.pos, q, col, 6); }
      break;
    case 'orbital': startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.9 }, p, dir, sk.icon, { dmg: D }); prop(a, 'laser', p, 0, 1.35, sk.size, col); break;
    case 'podraid': {
      const to = inMap(p) ? p : { ...u.pos }, land = now + 1.05;
      u.invulnUntil = land + 0.05; u.diveFrom = { ...u.pos }; u.diveTo = { ...to }; u.diveAt = now; u.diveLand = land; u.diveH = DESCENT_HEIGHT * 0.5;
      a.runs.push({ art: art(), kind: 'descent', hero: h.id, uid: u.uid, land, to, dmg: D, size: sk.size }); prop(a, 'pod', to, 0.5, 2.2, 1.15, col);
      emit(b, 'ring', to, col, { life: 1, size: sk.size * 2 }); emit(b, 'smoke', u.pos, '#8a8f94', { count: 8, speed: 80, life: 0.9, size: 12 }); sound(b, 'thrust', u.pos);
      break;
    }
    case 'company':
      for (let k = 0; k < 8; k++) {
        const w = k * 2.399 + dir, r = sk.size * Math.sqrt(k / 8), q = { x: p.x + Math.cos(w) * r, y: p.y + Math.sin(w) * r }, at = 0.55 + k * 0.2;
        startFx(a, h, u, { kind: 'damageArea', radius: 78, damage: D, delay: at }, q, dir, sk.icon, { dmg: D, slow: 0.25, slowFor: 0.8 }); prop(a, 'pod', q, at - 0.55, 2.4, 1, col);
      }
      break;
    /* 포르낙스 */
    case 'starhammer': startFx(a, h, u, { kind: 'starHammer', radius: sk.size, damage: D, delay: 0.6 }, p, dir, sk.icon, { dmg: D, slow: 0.35, slowFor: 1 }); break;
    case 'quench': startFx(a, h, u, { kind: 'quench', radius: sk.size, duration: 3, reduce: 0.35, damage: D }, u.pos, dir, sk.icon, { dmg: D, follow: true }); boost(a, h, 'quench', 3, { taken: 0.35 }); emit(b, 'smoke', u.pos, '#dfe8f0', { count: 8, speed: 60, life: 1.1, size: 13 }); break;
    case 'share':
      for (const [o, v] of friends(a, u, sk.size)) { boost(a, o, 'share', 6, { atk: 0.12 + 0.01 * forgeOf(h) }); forgeFx(b, v.pos, 'core', 24); }
      forgeFx(b, u.pos, 'share', sk.size);
      break;
    case 'supernova':
      h.nova = true; refreshHero(a, h); boost(a, h, 'supernova', 6, { speed: 0.15 });
      a.runs.push({ art: art(), kind: 'nova', hero: h.id, uid: u.uid, until: now + 6, next: now + 0.6, dmg: D, size: sk.size });
      forgeFx(b, u.pos, 'core', 80); forgeFx(b, u.pos, 'share', 120); emit(b, 'ember', u.pos, col, { count: 24, speed: 130, life: 1, size: 3.4 }); b.shake = Math.max(b.shake, 0.25);
      break;
    /* 그리다 */
    case 'avalanche': {
      const ball: Snowball = { id: b.nextId++, who, kind: 'big', x: u.pos.x + Math.cos(dir) * 26, y: u.pos.y + Math.sin(dir) * 26, dir, speed: 330, rolled: 0, reach: sk.range, r0: 20, maxR: 50, growEvery: sk.range / 30, bonus: 0, dmgLo: 0, dmgHi: 0, capR: 50, maxHeld: 0, heldDps: 0, release: 0, push: 0, bossDamage: 0, crashRadius: 0, crashDamage: 0, frozenMul: 1, held: [], hit: [], drifts: [], at: now, spin: 0 };
      (b.snowballs ??= []).push(ball); a.runs.push({ art: art(), kind: 'ball', hero: h.id, uid: u.uid, ball, dmg: D, reach: sk.range }); snowFx(b, u.pos, 'kick', 40);
      break;
    }
    case 'drift': startFx(a, h, u, { kind: 'snowDrift', radius: sk.size, duration: 5, grow: 0, slow: 0.35 }, p, dir, sk.icon, { dmg: D, slow: 0.35, slowFor: 0.7 }); emit(b, 'smoke', p, '#eaf4fb', { count: 9, speed: 70, life: 1.1, size: 14 }); break;
    case 'flash':
      blast(a, u.side, u.pos, sk.size, D, from, (t) => stun(a, t, 0.8)); snowFx(b, u.pos, 'burst', sk.size); sound(b, 'boomSmall', u.pos);
      for (const r of a.runs) if (r.kind === 'ball' && r.hero === h.id) { const c = { x: r.ball.x, y: r.ball.y }, R = ballRadius(r.ball) + 85; blast(a, u.side, c, R, D, from, (t) => stun(a, t, 1)); snowFx(b, c, 'burst', R); r.ball.rolled = r.reach * 9; }
      break;
    case 'snowwall': {
      const vis: Of<'avalancheWall'> = { kind: 'avalancheWall', who, start: now, until: now + 1.6, from: { x: u.pos.x - Math.cos(dir) * 20, y: u.pos.y - Math.sin(dir) * 20 }, dir, width: sk.size, dist: sk.range, damage: 0, bossMul: 1, freeze: 0, push: 0, hit: [] };
      (b.ultRuns ??= []).push(vis); a.runs.push({ art: art(), kind: 'wall', hero: h.id, uid: u.uid, dmg: D, vis }); sound(b, 'boomBig', u.pos); b.shake = Math.max(b.shake, 0.35);
      break;
    }
    /* 크쉬르 */
    case 'rend':
      startFx(a, h, u, { kind: 'beam', width: sk.size, length: sk.range, damagePerSecond: D, duration: 0.3, wave: true }, u.pos, dir, sk.icon, { dmg: D });
      for (let k = 1; k < 8; k++) emit(b, 'debris', ahead(u, dir, sk.range * k / 7), '#6e5546', { count: 4, speed: 150, life: 0.6, size: 3.5 });
      break;
    case 'burrow': burrow(a, h, u, 5); break;
    case 'lure':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.45 }, p, dir, sk.icon, { dmg: D, pull: true, stun: 0.4 });
      for (let k = 0; k < 3; k++) emit(b, 'ring', p, col, { life: 0.45 + k * 0.12, size: sk.size * 2 * (1 - k * 0.25) });
      break;
    case 'bloodhunt':
      b.ult = { ...b.ult, [who]: { ...b.ult?.[who], commanderId: 'kshir', lastAt: now } } as typeof b.ult; emit(b, 'ring', p, BLOOD_COLOR, { life: 0.9, size: sk.size * 2 });
      blast(a, u.side, p, sk.size, D, from, (t) => { if (solid(a, t)) return; t.blood = { until: now + 8 * vigor(), slow: 0, haste: 0, damage: 0 }; a.info.get(t.uid)!.shownUntil = now + 8 * vigor(); slow(a, t, 0.3, 1.5); });
      boost(a, h, 'bloodhunt', 8, { speed: 0.25, aspd: 0.15 }); sound(b, 'boomBig', p);
      break;
    /* 카논 */
    case 'evidence': startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.45 }, p, dir, sk.icon, { dmg: D, proof: 2 }); break;
    case 'objection': startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.35 }, p, dir, sk.icon, { dmg: D, proof: 1, slow: 0.35, slowFor: 2, show: 5 }); break;
    case 'sign':
      for (const [o, v] of friends(a, u, sk.size)) { boost(a, o, 'sign', 4, { taken: 0.18 }); emit(b, 'ring', v.pos, col, { life: 0.8, size: 70 }); emit(b, 'ember', v.pos, '#fff4d2', { count: 6, speed: 50, life: 0.8, size: 2.6 }); }
      emit(b, 'ring', u.pos, col, { life: 0.9, size: sk.size * 2 });
      break;
    case 'reading':
      b.verdictReading = { x: p.x, y: p.y, r: sk.size, at: now, until: now + 1.6 };
      blast(a, u.side, p, sk.size, 0, from, (t) => slow(a, t, 0.4, 1.6));
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 1.6 }, p, dir, sk.icon, { dmg: D, share: PROOF.share }); b.shake = Math.max(b.shake, 0.2);
      break;
    /* 오르 */
    case 'stasis': startFx(a, h, u, { kind: 'zone', radius: sk.size, duration: 4, tickInterval: 0.5, damagePerTick: D, slow: 0.4 }, p, dir, sk.icon, { dmg: D, slow: 0.4, slowFor: 0.7 }); prop(a, 'clock', p, 0, 4.1, sk.size, col); break;
    case 'haste':
      for (const [o, v] of friends(a, u, sk.size)) { boost(a, o, 'haste', 5, { speed: 0.15, aspd: 0.15 }); prop(a, 'clock', v.pos, 0, 1.1, 34, col, v.uid); }
      emit(b, 'ring', u.pos, col, { life: 0.8, size: sk.size * 2 });
      break;
    case 'rewind': {
      const hurtOf = ([o, v]: [HeroSt, UnitState]) => Math.min(v.stats.maxHp * 0.28 * power(), Math.max(0, ...o.past.map((q) => q.hp)) - v.hp), mates = friends(a, u, sk.size).filter(([o]) => o !== h).sort((x, y) => hurtOf(y) - hurtOf(x));
      for (const [o, v] of [[h, u] as [HeroSt, UnitState], ...mates.slice(0, 1)]) { const by = hurtOf([o, v]); if (by > 0) { fill(a, v, by); emit(b, 'ember', v.pos, '#bffcf2', { count: 5, speed: 40, life: 0.8, size: 2.8 }); } prop(a, 'clock', v.pos, 0, 1.2, 46, col, v.uid); emit(b, 'flash', v.pos, '#bffcf2', { life: 0.3, size: 90 }); }
      const old = h.past[0]; if (old && inMap(old)) { trail(a, u.pos, old, col, 12); u.leapFrom = { ...u.pos }; u.leapAt = now; u.pos = { x: old.x, y: old.y }; }
      h.past = [];
      break;
    }
    case 'timestop':
      for (const t of [...preyOf(a, u.side)]) {
        if (solid(a, t) || guarded(a, t) || d2(t.pos, p) > (sk.size + t.radius) ** 2) continue;
        const base = kindOf(a, t) === 'hero' ? 1.25 : 3, sec = base * vigor(), i = a.info.get(t.uid)!, raw = D * (100 / (100 + i.armor));
        stun(a, t, base); t.stasisUntil = now + sec; i.still = { until: now + sec, bank: [{ hero: from.hero, uid: from.uid, art: art(), swing: false, dmg: raw / 1.2 }] }; if (kindOf(a, t) === 'hero') prop(a, 'clock', t.pos, 0, sec, 40, col, t.uid);
      }
      prop(a, 'clock', p, 0, 3, sk.size, col); emit(b, 'ring', p, col, { life: 1, size: sk.size * 2 }); emit(b, 'flash', p, '#bffcf2', { life: 0.35, size: sk.size * 1.4 }); b.shake = Math.max(b.shake, 0.3);
      break;
    /* 로코 */
    case 'coal':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.45 }, p, dir, sk.icon, { dmg: D });
      startFx(a, h, u, { kind: 'zone', radius: sk.size, duration: 4, tickInterval: 0.5, damagePerTick: D * COAL_BURN }, p, dir, sk.icon, { dmg: D * COAL_BURN });
      trail(a, u.pos, p, '#ff9a3c', 8);
      break;
    case 'rail': {
      // 선로는 바위도 건너지만 지도 밖으로는 나가지 않는다
      const end = ahead(u, dir, sk.range), to = { x: Math.max(40, Math.min(MAP_W - 40, end.x)), y: Math.max(40, Math.min(MAP_H - 40, end.y)) };
      addField(a, { kind: 'rail', hero: h.id, side: h.side, pos: u.pos, to, r: sk.size / 2, until: now + RAIL.sec * vigor() }, true);
      for (let k = 0; k <= 8; k++) emit(b, 'spark', { x: u.pos.x + (to.x - u.pos.x) * k / 8, y: u.pos.y + (to.y - u.pos.y) * k / 8 }, '#ffcf7a', { count: 3, speed: 90, life: 0.4, size: 2.2 });
      sound(b, 'baseHit', u.pos);
      break;
    }
    case 'whistle':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.25 }, u.pos, dir, sk.icon, { dmg: D, push: 90, slow: 0.35, slowFor: 1.5 });
      for (let k = 0; k < 3; k++) emit(b, 'ring', u.pos, '#e8e4dc', { life: 0.4 + k * 0.14, size: sk.size * 2 * (1 - k * 0.22) });
      emit(b, 'smoke', u.pos, '#e8e4dc', { count: 10, speed: 120, life: 0.9, size: 12 });
      break;
    case 'runaway': {
      // 내 선로 위에서 보내면 더 멀리 달리고 더 세게 받는다
      const on = !!railUnder(a, h, u.pos), far = sk.range * (on ? RAIL.far : 1), cx = Math.cos(dir), cy = Math.sin(dir), from = ahead(u, dir, u.radius + 20);
      let len = far; while (len > 60) { const q = { x: from.x + cx * len, y: from.y + cy * len }; if (q.x > 40 && q.y > 40 && q.x < MAP_W - 40 && q.y < MAP_H - 40) break; len -= 20; }
      const to = { x: from.x + cx * len, y: from.y + cy * len }, until = now + Math.max(0.5, len / TRAIN_SPEED);
      const t = addUnit(a, 'lc_runaway', h.side, h.side === 'player' ? 'allyAI' : 'enemyAI', from, { kind: 'decor', hero: h.id, armor: 0, xp: 0, gold: 0, splash: 0 }, { hp: 5000, atk: 0, cd: 1, range: 0, speed: 0, body: 26 });
      t.facing = t.turretAngle = dir; t.expireAt = until + 0.05;
      a.runs.push({ art: art(), kind: 'train', hero: h.id, uid: t.uid, from, to, start: now, until, dmg: D * (on ? RAIL.ram : 1), blast: D * TRAIN_BLAST, size: 170, width: sk.size, hit: [], next: now });
      h.holdUntil = now + 0.5; sound(b, 'thrust', u.pos); b.shake = Math.max(b.shake, 0.25);
      break;
    }
    /* 녹스 */
    case 'sunflare': startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.6 }, p, dir, sk.icon, { dmg: D }); emit(b, 'ring', p, '#ffb04a', { life: 0.6, size: sk.size * 2 }); break;
    case 'eclipse':
      addField(a, { kind: 'dark', hero: h.id, side: h.side, pos: p, r: sk.size, until: now + DARK.sec * vigor() }, true);
      emit(b, 'ring', p, col, { life: 0.9, size: sk.size * 2 }); emit(b, 'smoke', p, '#1c1230', { count: 10, speed: 90, life: 1.2, size: 18 }); sound(b, 'drum', p);
      break;
    case 'lightrain': startFx(a, h, u, { kind: 'bombardment', shells: 8, interval: 0.13, spread: sk.size, shellRadius: 55, damagePerShell: D }, p, dir, sk.icon, { dmg: D, slow: 0.25, slowFor: 1 }); break;
    case 'totality':
      addField(a, { kind: 'dark', hero: h.id, side: h.side, pos: u.pos, r: sk.size, until: now + DARK.ult * vigor(), follow: u.uid }, true);
      emit(b, 'ring', u.pos, col, { life: 1.2, size: sk.size * 2 }); emit(b, 'flash', u.pos, '#ffb04a', { life: 0.3, size: 140 }); emit(b, 'smoke', u.pos, '#1c1230', { count: 16, speed: 160, life: 1.4, size: 22 }); b.shake = Math.max(b.shake, 0.2);
      break;
    /* 베스파 */
    case 'spore':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.44 }, p, dir, sk.icon, { dmg: D });
      a.runs.push({ art: art(), kind: 'later', hero: h.id, uid: u.uid, at: now + 0.44, what: 'hatch', pos: { ...p }, dir, dmg: D, size: -sk.size }); // size 가 음수면 유충 없이 구름만
      trail(a, u.pos, p, col, 8);
      break;
    case 'feast': feast(a, h, u, sk.size); emit(b, 'ring', u.pos, col, { life: 0.8, size: sk.size * 2 }); break;
    case 'brood':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.5 }, p, dir, sk.icon, { dmg: D });
      a.runs.push({ art: art(), kind: 'later', hero: h.id, uid: u.uid, at: now + 0.5, what: 'hatch', pos: { ...p }, dir, dmg: D, size: sk.size });
      break;
    case 'takeover':
      a.runs.push({ art: art(), kind: 'later', hero: h.id, uid: u.uid, at: now + BROOD.at, what: 'seize', pos: { ...p }, dir, dmg: D, size: sk.size });
      h.holdUntil = now + 0.5; emit(b, 'ring', p, col, { life: BROOD.at, size: sk.size * 2 }); for (let k = 0; k < 8; k++) { const w = k * 0.785; emit(b, 'ember', { x: p.x + Math.cos(w) * sk.size * 0.8, y: p.y + Math.sin(w) * sk.size * 0.8 }, col, { count: 3, speed: 40, life: BROOD.at, size: 2.6 }); }
      break;
    /* 야누 */
    case 'spear': {
      const both = marching(a, h), light = !h.shade || both, dark = h.shade || both, d = D * (dark ? LAYER.spear : 1);
      startFx(a, h, u, { kind: 'beam', width: sk.size, length: sk.range, damagePerSecond: d, duration: 0.25, wave: true }, u.pos, dir, sk.icon, { dmg: d, slow: light ? LAYER.slow : undefined, slowFor: LAYER.slowFor });
      break;
    }
    case 'layer': swapLayer(a, h, u, sk.size, D); break;
    case 'refuge': refuge(a, h, u); break;
    case 'twoworlds': h.marchUntil = now + MARCH.sec * vigor(); h.layerAt = now; refreshHero(a, h); for (const c of ['#7fe9ff', '#ff6ad5']) emit(b, 'ring', u.pos, c, { life: c === '#7fe9ff' ? 0.7 : 1, size: sk.size * 2 }); emit(b, 'flash', u.pos, '#ffffff', { life: 0.25, size: 110 }); break;
    /* 아이언클레드 */
    case 'volley': { const d = D * (sieged(a, h) ? SIEGE.volley : 1); startFx(a, h, u, { kind: 'bombardment', shells: 1, interval: 0.1, spread: 0, shellRadius: sk.size, damagePerShell: d }, p, dir, sk.icon, { dmg: d, slow: 0.35, slowFor: 1.6 }); u.muzzleFlash = 0.1; sound(b, 'shotHeavy', u.pos); break; }
    case 'siege': setSiege(a, h, u, !sieged(a, h)); break;
    case 'repair': repair(a, h, u, sk.size, gearMul(h)); break;
    case 'barrage': startFx(a, h, u, { kind: 'bombardment', shells: 20, interval: 0.25, spread: sk.size, shellRadius: 75, damagePerShell: D }, p, dir, sk.icon, { dmg: D }); emit(b, 'ring', p, col, { life: 1.2, size: sk.size * 2 }); break;
    /* 미로 */
    case 'trap': layTrap(a, h, p, sk.size, D); emit(b, 'ring', p, col, { life: 0.5, size: sk.size * 2 }); break;
    case 'rewound': a.runs.push({ art: art(), kind: 'later', hero: h.id, uid: u.uid, at: now + REWOUND.late, what: 'back', pos: { ...p }, dir, dmg: D, size: sk.size }); prop(a, 'clock', p, 0, 0.9, sk.size, col); break;
    case 'foldway': foldTo(a, h, u, p, sk.size, D); break;
    case 'beyond': a.runs.push({ art: art(), kind: 'later', hero: h.id, uid: u.uid, at: now + BEYOND.late, what: 'beyond', pos: { ...p }, dir, dmg: D, size: sk.size }); h.holdUntil = now + 0.5; emit(b, 'ring', p, col, { life: BEYOND.late, size: sk.size * 2 }); break;
    /* 케흐트 */
    case 'wall': a.runs.push({ art: art(), kind: 'later', hero: h.id, uid: u.uid, at: now + 0.4, what: 'wall', pos: { ...p }, dir, dmg: D, size: sk.size }); break;
    case 'shed': shed(a, h, u); break;
    case 'venom': a.runs.push({ art: art(), kind: 'later', hero: h.id, uid: u.uid, at: now + 0.3, what: 'venom', pos: { ...u.pos }, dir, dmg: D, size: sk.size }); break;
    case 'molt': a.runs.push({ art: art(), kind: 'later', hero: h.id, uid: u.uid, at: now + 0.8, what: 'molt', pos: { ...u.pos }, dir, dmg: D, size: sk.size }); h.holdUntil = now + 0.5; break;
    /* 루엔 */
    case 'seed': sow(a, h, p, D); break;
    case 'vinenet':
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.4 }, p, dir, sk.icon, { dmg: D, stun: 1 });
      for (let k = 0; k < 6; k++) { const w = k * 1.047 + dir; emit(b, 'debris', { x: p.x + Math.cos(w) * sk.size * 0.6, y: p.y + Math.sin(w) * sk.size * 0.6 }, '#5f8f3c', { count: 4, speed: 110, life: 0.7, size: 3 }); }
      emit(b, 'ring', p, col, { life: 0.6, size: sk.size * 2 });
      break;
    case 'compost': compost(a, h, p, sk.size); break;
    case 'season':
      ripen(a, h);
      addField(a, { kind: 'pollen', hero: h.id, side: h.side, pos: u.pos, r: sk.size, until: now + SEASON.sec * vigor(), follow: u.uid }, true);
      emit(b, 'ring', u.pos, '#ffc24a', { life: 1.2, size: sk.size * 2 }); emit(b, 'flash', u.pos, '#fff0c0', { life: 0.35, size: 160 }); emit(b, 'ember', u.pos, '#ffc24a', { count: 26, speed: 170, life: 1.2, size: 3 });
      break;
  }
}

/** 이어지는 궁극기를 한 걸음 돌린다 */
export function updateRuns(a: ArenaState): void {
  if (!a.runs.length) return;
  const b = a.b, now = b.time;
  a.runs = a.runs.filter((r) => {
    enter(r.art); act(r.hero);
    const h = a.heroes[r.hero], u = unitOf(a, r.uid), from: HitFrom = { hero: r.hero, uid: r.uid };
    const end = (): boolean => { if (r.kind === 'ball') b.snowballs = b.snowballs?.filter((v) => v !== r.ball); if (r.kind === 'verdict') { b.verdicts = b.verdicts?.filter((v) => v !== r.mark); const i = a.info.get(r.mark.uid); if (i) i.proof = undefined; } if (r.vis) b.ultRuns = b.ultRuns?.filter((v) => v !== r.vis); return false; };
    if (!u) return end();
    if (r.kind === 'nova') {
      if (now < r.until) { if (now >= r.next) { r.next = now + 0.5; forgeFx(b, u.pos, 'flare', 46); emit(b, 'ember', u.pos, h.def.color, { count: 5, speed: 90, life: 0.7, size: 3 }); } return true; }
      h.nova = false; refreshHero(a, h);
      blast(a, u.side, u.pos, r.size, r.dmg, from, (t) => push(a, t, u.pos, 60)); explosionFx(b, u.pos, r.size, h.def.color); forgeFx(b, u.pos, 'hammer', r.size); forgeFx(b, u.pos, 'core', r.size); b.shake = Math.max(b.shake, 0.5); sound(b, 'boomBig', u.pos);
      return end();
    }
    if (r.kind === 'ball') {
      const s = r.ball, cx = Math.cos(s.dir), cy = Math.sin(s.dir), step = s.speed * STEP;
      if (s.rolled >= r.reach || !inMap({ x: s.x + cx * 10, y: s.y + cy * 10 })) { if (s.rolled < r.reach * 2) { snowFx(b, s, 'crash', ballRadius(s) + 20); sound(b, 'boomSmall', s); } return end(); }
      s.x += cx * step; s.y += cy * step; s.rolled += step; s.spin += step / Math.max(8, ballRadius(s));
      for (const e of b.effects) if (e.effect.kind === 'snowDrift' && e.side === u.side && !s.drifts!.includes(e.id) && d2(e.pos, s) < e.effect.radius ** 2) { s.drifts!.push(e.id); s.bonus += 12; }
      const R = ballRadius(s);
      for (const t of [...preyOf(a, u.side)]) {
        if (s.hit.includes(t.uid) || d2(t.pos, s) > (R * 0.8 + t.radius) ** 2) continue;
        s.hit.push(t.uid); hurt(a, t, r.dmg * (0.75 + 0.015 * (R - 20)), from);
        if (t.hp > 0) { slow(a, t, 0.4, 1.4); push(a, t, { x: t.pos.x - cx * 20, y: t.pos.y - cy * 20 }, 55); }
        emit(b, 'debris', t.pos, '#eaf4fb', { count: 8, speed: 170, life: 0.6, size: 3 });
      }
      return true;
    }
    if (r.kind === 'wall') {
      const w = r.vis; if (now > w.until + 0.9) return end();
      if (now > w.until + 0.05) return true;
      const front = wallFront(b, w), cx = Math.cos(w.dir), cy = Math.sin(w.dir);
      for (const t of [...preyOf(a, u.side)]) {
        const dx = t.pos.x - w.from.x, dy = t.pos.y - w.from.y, al = dx * cx + dy * cy;
        if (w.hit.includes(t.uid) || al < -t.radius || al > front + t.radius || Math.abs(dy * cx - dx * cy) > w.width / 2 + t.radius) continue;
        w.hit.push(t.uid); hurt(a, t, r.dmg, from); if (t.hp > 0) { push(a, t, { x: t.pos.x - cx * 20, y: t.pos.y - cy * 20 }, 85); stun(a, t, 1.1); }
      }
      return true;
    }
    if (r.kind === 'verdict') {
      const t = unitOf(a, r.mark.uid); if (!t) return end();
      if (now < r.mark.until) return true;
      verdictAt(b, t); hurt(a, t, kindOf(a, t) === 'hero' ? t.stats.maxHp * PROOF.share : 90 + 14 * powLv(h), { ...from, pure: true }); sound(b, 'boomSmall', t.pos);
      return end();
    }
    if (r.kind === 'storm') {
      if (now >= r.until) return end();
      if (now < r.next) return true;
      r.next = now + 0.25;
      // 영웅을 먼저, 그다음 가까운 적 사이를 건너다니며 벤다
      const foes = [...preyOf(a, u.side)].filter((t) => !solid(a, t) && !guarded(a, t) && d2(t.pos, r.at) < (r.size + t.radius) ** 2), heroes = foes.filter((t) => kindOf(a, t) === 'hero');
      const pool = heroes.length && rand(b) < 0.75 ? heroes : foes;
      if (!pool.length) return true;
      const t = pool[Math.floor(rand(b) * pool.length)], w = Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x), land = { x: t.pos.x + Math.cos(w) * (t.radius + 8), y: t.pos.y + Math.sin(w) * (t.radius + 8) };
      emit(b, 'flash', u.pos, '#bff6ff', { life: 0.18, size: u.radius * 3 });
      if (inMap(land)) { u.leapFrom = { ...u.pos }; u.leapAt = now; u.pos = land; }
      u.facing = u.turretAngle = w + Math.PI; u.swingAt = now;
      emit(b, 'spark', t.pos, '#d8fbff', { count: 7, speed: 170, life: 0.3, size: 2.5 });
      blast(a, u.side, t.pos, 50, r.dmg, from);
      return true;
    }
    if (r.kind === 'dive') {
      if (now < r.land) return true;
      u.pos = { ...r.to }; u.recoil = 1; u.invulnUntil = undefined;
      boost(a, h, 'dive', 3, { taken: 0.4 });
      blast(a, u.side, r.to, r.size, r.dmg, from, (t) => { push(a, t, r.to, 50); stun(a, t, 1); });
      explosionFx(b, r.to, r.size, h.def.color); b.shake = Math.max(b.shake, 0.5);
      return end();
    }
    if (r.kind === 'descent') {
      if (now < r.land) return true;
      u.pos = { ...r.to }; u.recoil = 1; u.invulnUntil = undefined; u.diveH = undefined;
      blast(a, u.side, r.to, r.size, r.dmg, from, (t) => { push(a, t, r.to, 40); stun(a, t, 0.6); });
      const pod = h.def.key === 'valkyrie07'; emit(b, 'flash', r.to, pod ? '#d8f6ff' : '#fff6df', { life: 0.4, size: r.size * 2 }); emit(b, 'ring', r.to, pod ? h.def.color : '#ffd77a', { life: 0.8, size: r.size * 2.2 }); emit(b, 'debris', r.to, pod ? '#7a6a58' : '#e8dcc0', { count: 18, speed: 240, life: 0.9, size: 3.5 });
      sound(b, 'boomBig', r.to); b.shake = Math.max(b.shake, 0.35);
      return end();
    }
    if (r.kind === 'lance') {
      if (r.n >= 2) return now < r.born + 0.8 ? true : end(); if (now < r.born + LANCE.at[r.n] - 1e-6) return true; r.n++;
      const start = { ...u.pos }, tip = { x: u.pos.x + Math.cos(r.dir) * r.len, y: u.pos.y + Math.sin(r.dir) * r.len }, got: UnitState[] = []; u.recoil = 1;
      line(a, u.side, start, tip, r.size / 2, r.dmg, from, (t) => { got.push(t); }); sound(b, 'shotRail', u.pos);
      const v = r.n === 2 ? sentencedBy(a, h) : null, d = v ? dist(v.pos, u.pos) : 0; // 둘째 찌르기: 선고받은 적이 맞았으면 그 앞까지 파고든다
      if (v && got.includes(v) && d > LANCE.rest && d < LANCE.reach) for (let k = LANCE.rest; k < d; k += 12) { const p = { x: v.pos.x + (start.x - v.pos.x) * k / d, y: v.pos.y + (start.y - v.pos.y) * k / d }; if (!inMap(p)) continue; u.leapFrom = start; u.leapAt = now; u.pos = p; r.dash = now; trail(a, start, p, h.def.color, 8); break; }
      return true;
    }
    if (r.kind === 'genesis') {
      if (now >= r.until) {
        for (const t of living(a, u.side)) if (kindOf(a, t) === 'hero' && dist(t.pos, u.pos) < r.size) mend(a, t, t.stats.maxHp * GENESIS.heal, '#ffd77a');
        return end();
      }
      if (now < r.next || now + 0.05 > r.until) return true;
      r.next += 0.6; r.round++; r.vis.next = r.next;
      const pts = pillarsAt(a, u, r.size).map((t) => ({ ...t.pos }));
      for (const q of pts) { blast(a, u.side, q, 60, r.dmg, from); emit(b, 'flash', q, '#fff6df', { life: 0.2, size: 90 }); emit(b, 'spark', q, '#ffd77a', { count: 6, speed: 150, life: 0.35, size: 2.5 }); }
      r.vis.shot = { at: now, pts }; r.vis.aim = pillarsAt(a, u, r.size).map((t) => t.uid);
      if (pts.length) sound(b, 'shotRail', pts[0]);
      return true;
    }
    if (r.kind === 'kaleido') {
      if (now >= r.until) return end();
      if (now < r.next) return true;
      r.next += 0.5;
      const rank = (t: UnitState) => (kindOf(a, t) === 'hero' ? 0 : 1e6) + dist(t.pos, u.pos), foes = [...preyOf(a, u.side)].filter((t) => !solid(a, t) && !guarded(a, t) && dist(t.pos, u.pos) < r.size + t.radius).sort((x, y) => rank(x) - rank(y)).slice(0, 5);
      let last = { ...u.pos };
      for (const t of foes) { mirrorFx(b, last, t.pos, last.x === u.pos.x && last.y === u.pos.y ? 'reflect' : 'kaleido'); last = { ...t.pos }; hurt(a, t, r.dmg, from); }
      if (foes.length) sound(b, 'shotRail', foes[0].pos);
      return true;
    }
    if (r.kind === 'requiem') {
      if (now >= r.until) return end();
      if (now < r.next) return true;
      r.next += 0.75; r.vis.beat++; r.vis.lastAt = now;
      for (const t of [...preyOf(a, u.side)]) if (!solid(a, t) && !guarded(a, t) && dist(t.pos, u.pos) < r.size + t.radius) { hurt(a, t, r.dmg, from); emit(b, 'spark', t.pos, '#8fdccf', { count: 4, speed: 110, life: 0.3, size: 2.2 }); }
      for (const [, v] of friends(a, u, r.size)) { mend(a, v, v.stats.maxHp * 0.024, '#ffe6a0'); r.vis.notes.push({ x: v.pos.x, y: v.pos.y, at: now }); }
      tempoFx(b, u.pos, 'round', r.size); tempoFx(b, u.pos, 'drum', 60); tempoFx(b, u.pos, 'ff', r.size * 0.6); sound(b, 'drum', u.pos);
      return true;
    }
    if (r.kind === 'heart') {
      const t = unitOf(a, r.target);
      if (t) r.vis.at = { ...t.pos };
      if (now < r.at) {
        u.facing = u.turretAngle = Math.atan2(r.vis.at.y - u.pos.y, r.vis.at.x - u.pos.x);
        if (now >= r.vis.next) { r.vis.next = now + 0.2; r.vis.beats++; emit(b, 'ring', u.pos, '#ff4d5e', { life: 0.35, size: 80 }); sound(b, 'baseHit', u.pos); }
        return true;
      }
      const c = { ...r.vis.at }; let dealt = 0;
      u.recoil = 1;
      if (t && !guarded(a, t)) dealt += hurt(a, t, r.dmg, from);
      for (const o of [...preyOf(a, u.side)]) if (o !== t && d2(o.pos, c) < (r.size + o.radius) ** 2) { dealt += hurt(a, o, r.dmg * 0.45, from); if (o.hp > 0) push(a, o, c, 60); }
      if (dealt > 0) mend(a, u, dealt * 0.3 / power(), '#ff5a6a'); // 준 피해에 이미 단계가 들어 있다
      explosionFx(b, c, r.size, '#ff4d5e'); emit(b, 'debris', c, '#6e5546', { count: 22, speed: 300, life: 1, size: 4 }); b.shake = Math.max(b.shake, 0.55);
      return end();
    }
    if (r.kind === 'later') {
      // 동작에 맞춰 조금 늦게 나는 효과 (그 사이에 쓰러지면 나지 않는다)
      if (now < r.at) return true;
      if (r.what === 'hatch') { if (r.size > 0) hatch(a, h, r.pos); else sporeCloud(a, h, r.pos, -r.size, r.dmg); }
      else if (r.what === 'seize') seize(a, h, r.pos, r.size, r.dmg);
      else if (r.what === 'back') sendBack(a, h, r.pos, r.size, r.dmg);
      else if (r.what === 'beyond') { sendAway(a, h, r.pos, r.size, r.dmg); emit(b, 'flash', r.pos, h.def.color, { life: 0.35, size: r.size * 1.8 }); b.shake = Math.max(b.shake, 0.35); }
      else if (r.what === 'wall') wall(a, h, r.pos, r.dir, r.size);
      else if (r.what === 'venom') detonate(a, h, u, r.size);
      else molt(a, h, u, r.dir, r.size);
      return end();
    }
    if (r.kind === 'train') {
      // 기관차가 지나온 길 위의 적을 한 번씩 들이받아 옆으로 튕기고, 끝에서 터진다 (로코가 쓰러져도 달린다)
      const dx = r.to.x - r.from.x, dy = r.to.y - r.from.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, k = Math.min(1, (now - r.start) / (r.until - r.start));
      const at = { x: r.from.x + dx * k, y: r.from.y + dy * k }, src: HitFrom = { hero: r.hero, uid: h.uid };
      u.pos = at; u.facing = u.turretAngle = Math.atan2(uy, ux); u.vel.x = ux * TRAIN_SPEED; u.vel.y = uy * TRAIN_SPEED;
      if (now >= r.next) { r.next = now + 0.08; emit(b, 'smoke', at, '#4d4842', { count: 2, speed: 40, life: 1.4, size: 16, drag: 1 }); emit(b, 'spark', at, '#ffcf7a', { count: 4, speed: 200, life: 0.35, size: 2 }); }
      for (const t of [...preyOf(a, h.side)]) {
        const px = t.pos.x - r.from.x, py = t.pos.y - r.from.y, along = px * ux + py * uy, off = px * -uy + py * ux;
        if (r.hit.includes(t.uid) || along < -t.radius || along > len * k + 30 + t.radius || Math.abs(off) > r.width / 2 + t.radius) continue;
        r.hit.push(t.uid); hurt(a, t, r.dmg, src); emit(b, 'spark', t.pos, '#ffcf7a', { count: 6, speed: 220, life: 0.3, size: 2.2 });
        if (t.hp <= 0 || solid(a, t) || guarded(a, t) || kindOf(a, t) === 'beast') continue;
        const sgn = off >= 0 ? 1 : -1;
        for (const f of [1, 0.6, 0.3]) { const q = { x: t.pos.x - uy * sgn * TRAIN_PUSH * f + ux * 20, y: t.pos.y + ux * sgn * TRAIN_PUSH * f + uy * 20 }; if (inMap(q)) { t.leapFrom = { ...t.pos }; t.leapAt = now; t.pos = q; break; } }
      }
      if (k < 1) return true;
      blast(a, h.side, r.to, r.size, r.blast, src, (t) => push(a, t, r.to, 40)); explosionFx(b, r.to, r.size, '#ff9a3c'); emit(b, 'debris', r.to, '#4d4842', { count: 20, speed: 280, life: 1, size: 4 }); sound(b, 'boomBig', r.to); b.shake = Math.max(b.shake, 0.5);
      u.hp = 0;
      return end();
    }
    if (r.kind === 'rampage') {
      if (now >= r.until) { u.radius = r.radius; return end(); }
      if (now < r.next) return true;
      r.next = now + 0.5;
      blast(a, u.side, u.pos, r.size, r.dmg, from, (t) => push(a, t, u.pos, 26));
      emit(b, 'ring', u.pos, '#ff9a3c', { life: 0.45, size: r.size * 2 }); emit(b, 'debris', u.pos, '#6b5a44', { count: 7, speed: 170, life: 0.6, size: 3.5 }); b.shake = Math.max(b.shake, h.me ? 0.15 : 0);
      return true;
    }
    // 겨누다가 묶이면 끊긴다
    if (helpless(a, u)) { h.holdUntil = 0; return end(); }
    if (now < r.fire) { u.facing = u.turretAngle = r.dir; return true; }
    const q = ahead(u, r.dir, MAP_W);
    line(a, u.side, u.pos, q, r.width / 2, r.dmg, from); u.muzzleFlash = 0.1; sound(b, 'shotRail', u.pos); b.shake = Math.max(b.shake, 0.45);
    return end();
  });
  enter(); act();
}
