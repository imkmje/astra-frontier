/**
 * 0.3.0 부터 들어온 영웅의 스킬과, 여러 걸음에 걸쳐 이어지는 궁극기.
 * 그림은 원작 연출(state.ultRuns 를 읽는 층)을 그대로 쓰고, 피해와 규칙은 여기서 정한다.
 */
import { DESCENT_HEIGHT } from '../engine/exmachina';
import { emit, explosionFx, sound } from '../engine/fx';
import { blockedAt, navOf } from '../engine/nav';
import { rand } from '../engine/rng';
import type { Side, UltRun, UnitState, Vec2 } from '../engine/types';
import type { ArenaSkill } from './heroes';
import { ARENA_MISSION, MAP_H, MAP_W } from './map';
import { blast, boost, d2, dist, guarded, hurt, kindOf, leap, living, preyOf, slow, startFx, stun, stunned, unitOf, type ArenaState, type HeroSt, type HitFrom } from './rules';

type Of<K extends UltRun['kind']> = Extract<UltRun, { kind: K }>;
export type Run =
  | { kind: 'storm'; hero: number; uid: number; until: number; next: number; dmg: number; size: number; at: Vec2; vis: Of<'phaseStorm'> }
  | { kind: 'dive'; hero: number; uid: number; land: number; to: Vec2; dmg: number; size: number; vis: Of<'meteorDive'> }
  | { kind: 'abyss'; hero: number; uid: number; fire: number; dir: number; dmg: number; width: number; vis: Of<'abyssShot'> }
  | { kind: 'descent'; hero: number; uid: number; land: number; to: Vec2; dmg: number; size: number; vis?: undefined }
  | { kind: 'genesis'; hero: number; uid: number; until: number; next: number; round: number; dmg: number; size: number; vis: Of<'genesis'> }
  | { kind: 'heart'; hero: number; uid: number; at: number; target: number | null; dmg: number; size: number; vis: Of<'heartbeat'> }
  | { kind: 'rampage'; hero: number; uid: number; until: number; next: number; dmg: number; size: number; radius: number; vis?: undefined };

const inMap = (p: Vec2): boolean => { const nav = navOf(ARENA_MISSION); return p.x > 40 && p.y > 40 && p.x < MAP_W - 40 && p.y < MAP_H - 40 && !(nav && blockedAt(nav, p)); };
const solid = (a: ArenaState, u: UnitState): boolean => { const k = kindOf(a, u); return k === 'tower' || k === 'core'; };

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
  if (solid(a, u) || guarded(a, u)) return;
  const l = dist(u.pos, at) || 1, dx = (u.pos.x - at.x) / l, dy = (u.pos.y - at.y) / l, from = { ...u.pos };
  for (let k = by; k > 4; k -= 10) { const p = { x: u.pos.x + dx * k, y: u.pos.y + dy * k }; if (inMap(p)) { u.pos = p; u.leapFrom = from; u.leapAt = a.b.time; return; } }
}
const trail = (a: ArenaState, p: Vec2, q: Vec2, color: string, n = 8): void => { for (let k = 0; k <= n; k++) emit(a.b, 'ember', { x: p.x + (q.x - p.x) * k / n, y: p.y + (q.y - p.y) * k / n }, color, { count: 1, speed: 20, life: 0.4, size: 3 }); };
const ahead = (u: UnitState, dir: number, far: number): Vec2 => ({ x: u.pos.x + Math.cos(dir) * far, y: u.pos.y + Math.sin(dir) * far });

/** 제네시스의 빛기둥이 내릴 적: 영웅 먼저, 그다음 가까운 순으로 넷 */
function pillarsAt(a: ArenaState, u: UnitState, size: number): UnitState[] {
  const rank = (t: UnitState) => (kindOf(a, t) === 'hero' ? 0 : 1e6) + dist(t.pos, u.pos);
  return [...preyOf(a, u.side)].filter((t) => !solid(a, t) && !guarded(a, t) && dist(t.pos, u.pos) < size + t.radius).sort((x, y) => rank(x) - rank(y)).slice(0, 4);
}
const mend = (a: ArenaState, u: UnitState, by: number, color: string): void => { u.hp = Math.min(u.stats.maxHp, u.hp + by); emit(a.b, 'ember', u.pos, color, { count: 5, speed: 40, life: 0.8, size: 2.8 }); };

/** 스킬을 쓴다. p 는 닿는 거리 안으로 당겨 둔 자리, D 는 레벨·아이템까지 셈한 피해 */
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
      boost(a, h, sk.id, 2, { taken: sk.id === 'charge' ? 0.3 : 0.2 });
      break;
    }
    case 'meteor': {
      const to = inMap(p) ? p : { ...u.pos }, land = now + 1.7;
      u.invulnUntil = land + 0.05; u.diveFrom = { ...u.pos }; u.diveTo = { ...to }; u.diveAt = now; u.diveLand = land;
      const vis: Of<'meteorDive'> = { kind: 'meteorDive', who, uid: u.uid, to: { ...to }, land, next: now, radius: sk.size, damage: 0, freeze: 0, push: 0 };
      (b.ultRuns ??= []).push(vis); a.runs.push({ kind: 'dive', hero: h.id, uid: u.uid, land, to, dmg: D, size: sk.size, vis });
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
      a.runs.push({ kind: 'storm', hero: h.id, uid: u.uid, until, next: now + 0.15, dmg: D, size: sk.size, at: { ...u.pos }, vis });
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
      a.runs.push({ kind: 'abyss', hero: h.id, uid: u.uid, fire, dir, dmg: D, width: sk.size, vis });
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
      (b.ultRuns ??= []).push(vis); a.runs.push({ kind: 'heart', hero: h.id, uid: u.uid, at, target: best?.uid ?? null, dmg: D, size: sk.size, vis });
      break;
    }
    /* 엑스마키나 */
    case 'verdict': startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: 0.45 }, p, dir, sk.icon, { dmg: D, stun: 0.6 }); break;
    case 'sanctum':
      for (const t of living(a, u.side)) {
        if (solid(a, t) || dist(t.pos, u.pos) > sk.size + t.radius) continue;
        mend(a, t, 90 + 14 * h.level, col);
        const o = a.info.get(t.uid), who = o?.kind === 'hero' && o.hero !== null ? a.heroes[o.hero] : null;
        if (who) boost(a, who, 'sanctum', 5, { taken: 0.2 });
      }
      emit(b, 'ring', u.pos, col, { life: 1, size: sk.size * 2 }); emit(b, 'flash', u.pos, '#fff6df', { life: 0.35, size: sk.size });
      break;
    case 'descent': {
      const to = inMap(p) ? p : { ...u.pos }, land = now + 1.05;
      u.invulnUntil = land + 0.05; u.diveFrom = { ...u.pos }; u.diveTo = { ...to }; u.diveAt = now; u.diveLand = land; u.diveH = DESCENT_HEIGHT * 0.5;
      a.runs.push({ kind: 'descent', hero: h.id, uid: u.uid, land, to, dmg: D, size: sk.size });
      emit(b, 'ring', u.pos, col, { life: 0.6, size: 100 }); emit(b, 'ring', to, col, { life: 1, size: sk.size * 2 }); sound(b, 'thrust', u.pos);
      break;
    }
    case 'genesis': {
      const until = now + 3.6, vis: Of<'genesis'> = { kind: 'genesis', who, uid: u.uid, start: now, until, next: now + 0.6, interval: 0.6, pillars: 4, radius: 60, damage: 0, heal: 0, aim: pillarsAt(a, u, sk.size).map((t) => t.uid) };
      u.invulnUntil = until; u.skyFrom = now; u.skyUntil = until;
      (b.ultRuns ??= []).push(vis); a.runs.push({ kind: 'genesis', hero: h.id, uid: u.uid, until, next: now + 0.6, round: 0, dmg: D, size: sk.size, vis });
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
      a.runs.push({ kind: 'rampage', hero: h.id, uid: u.uid, until: now + 7, next: now + 0.2, dmg: D, size: sk.size, radius: u.radius });
      u.radius *= 1.45; boost(a, h, 'rampage', 7, { taken: 0.3, speed: 0.2 });
      emit(b, 'ring', u.pos, '#ff9a3c', { life: 0.8, size: 160 }); emit(b, 'debris', u.pos, '#6b5a44', { count: 14, speed: 180, life: 0.9, size: 4 });
      break;
  }
}

/** 이어지는 궁극기를 한 걸음 돌린다 */
export function updateRuns(a: ArenaState): void {
  if (!a.runs.length) return;
  const b = a.b, now = b.time;
  a.runs = a.runs.filter((r) => {
    const h = a.heroes[r.hero], u = unitOf(a, r.uid), from: HitFrom = { hero: r.hero, uid: r.uid };
    const end = (): boolean => { if (r.vis) b.ultRuns = b.ultRuns?.filter((v) => v !== r.vis); return false; };
    if (!u) return end();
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
      emit(b, 'flash', r.to, '#fff6df', { life: 0.4, size: r.size * 2 }); emit(b, 'ring', r.to, '#ffd77a', { life: 0.8, size: r.size * 2.2 }); emit(b, 'debris', r.to, '#e8dcc0', { count: 18, speed: 240, life: 0.9, size: 3.5 });
      sound(b, 'boomBig', r.to); b.shake = Math.max(b.shake, 0.35);
      return end();
    }
    if (r.kind === 'genesis') {
      if (now >= r.until) {
        for (const t of living(a, u.side)) if (kindOf(a, t) === 'hero' && dist(t.pos, u.pos) < r.size) mend(a, t, t.stats.maxHp * 0.2, '#ffd77a');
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
      if (dealt > 0) mend(a, u, dealt * 0.3, '#ff5a6a');
      explosionFx(b, c, r.size, '#ff4d5e'); emit(b, 'debris', c, '#6e5546', { count: 22, speed: 300, life: 1, size: 4 }); b.shake = Math.max(b.shake, 0.55);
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
    if (stunned(a, u)) { h.holdUntil = 0; return end(); }
    if (now < r.fire) { u.facing = u.turretAngle = r.dir; return true; }
    const q = ahead(u, r.dir, MAP_W);
    line(a, u.side, u.pos, q, r.width / 2, r.dmg, from); u.muzzleFlash = 0.1; sound(b, 'shotRail', u.pos); b.shake = Math.max(b.shake, 0.45);
    return end();
  });
}
