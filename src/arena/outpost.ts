/**
 * 로건·모르간·베일의 규칙.
 * 로건: 포격, 탄을 막는 둥근 방벽과 성벽. 모르간: 지뢰밭, 자동 포탑, 요새화. 베일: 공간 접기, 균열, 위상 관문, 큰 접기.
 * 땅에 남거나 곧 떨어질 것은 a.posts 에, 체력이 있는 자동 포탑은 병력(kind 'plant', info.sentry)으로 둔다. 그림은 outpostfx.ts.
 * 세운 것은 그 영웅이 쓰러지거나 판이 끝나면 모두 사라진다 (gone 이 적히면 효과는 멎고, 그림만 잠깐 스러진다).
 */
import { powLv } from './heroes';
import { art, by, acts } from './diary';
import { flat, fxOf, vigor } from './grade';
import type { ProjectileState, Side, UnitState, Vec2 } from '../engine/types';
import { STEP } from '../engine/simulation';
import { emit, sound } from '../engine/fx';
import type { ArenaSkill } from './heroes';
import { drag as haul, push } from './moves';
import { clearPath, openSpot, rooted } from './links';
import { helpless } from './dread';
import { addUnit, blast, bodyOf, boost, cdOf, d2, dist, guarded, hurt, inReach, inSky, kindOf, preyOf, seen, slow, strike, stun, towersOf, unitOf, type ArenaState, type HeroSt, type HitFrom, type UnitInfo } from './rules';

/** 철벽 진형: 평타를 맞힐 때마다 한 겹(max 까지) 쌓여 sec 초 이어진다. 한 겹마다 반경 안의 우리 영웅이 taken 만큼 덜 다친다 */
export const FIRM = { sec: 4, r: 200, taken: 0.05, max: 3 };
/** 철갑탄 포격: 어깨 대포가 불을 뿜는 때와, 떨어지기까지 걸리는 시간 */
export const RAIN = { shots: [0.36, 0.66, 0.96], fall: 0.45 };
export const DOME = { late: 0.42, sec: 5, taken: 0.15 };
export const CITADEL = { late: 1.2 };
export const RING = { late: 0.62, sec: 5, taken: 0.35 };
export const MINE = { late: 0.4, fly: 0.35, sec: 14, n: 6, r: 22, slow: 0.4, slowFor: 1.5, near: 170 };
export const SENTRY = { late: 0.44, fly: 0.5, sec: 18, max: 2, hp: 360, hpUp: 50, armor: 22, taken: 0.25, /** 영웅에게 주는 피해의 비율: 혼자 쏘는 포탑이 영웅을 눕히지 않게 */ hero: 0.65, cd: 0.8, range: 215, body: 11 };
export const OVER = { late: 0.55, sec: 5, rate: 0.6, aspd: 0.2 };
export const FORT = { late: 0.85, sec: 10, n: 3, stand: 62, wall: 0.88, mines: 0.62, slow: 0.4, slowFor: 0.8 };
export const MEND = { r: 350, wait: 3, rate: 0.004 };
export const EVADE = 7;
export const FOLDS = { late: 0.6, pull: 45 };
export const RIFT = { late: 0.36, sec: 2.5, every: 0.5 };
export const GATE = { late: 0.1, sec: 5, wait: 0.4 };
export const BIGFOLD = { late: 0.8, sec: 5, throw: 200, stun: 0.8, again: 2.5 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const LINGER = 1.6;

export interface Mine { x: number; y: number; /** 터진 때 (0 이면 아직) */ blown: number }
export interface Post {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: 'rain' | 'dome' | 'shell' | 'ring' | 'mines' | 'drop' | 'over' | 'fort' | 'fold' | 'rift' | 'big';
  hero: number; side: Side; pos: Vec2; r: number; dmg: number; /** 던지거나 쏜 자리 */ from: Vec2; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수 */ n: number; /** 갑자기 치워진 때 */ gone: number;
  mines: Mine[]; /** 튕겨 낸 적과 그때 */ met: Map<number, number>; /** 함께 내려오는 포탑의 한 발 */ gun: number; /** 막아 낸 탄: 때와 닿은 쪽 */ hits: Array<{ at: number; dir: number }>;
}
export interface HeroPost {
  /** 베일: 다음 빗나감이 채워지는 때 · 막 비켜 간 때 */ slipAt: number; slipped: number;
  /** 열어 둔 관문 · 곧 건너뛸 자리 */ gate: { x: number; y: number; at: number; until: number; cd: number } | null; jump: { at: number; to: Vec2; back: boolean; cd: number } | null; /** 막 건너간 때와 자취 */ hop: { at: number; from: Vec2; to: Vec2 } | null;
  /** 모르간: 과부하가 끝나는 때 */ overUntil: number;
  /** 로건: 철벽 진형의 겹과 풀리는 때 */ wall: { n: number; until: number };
}
export const newPost = (): HeroPost => ({ slipAt: 0, slipped: -99, gate: null, jump: null, hop: null, overUntil: 0, wall: { n: 0, until: 0 } });

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
/** 지금 효과를 내고 있나 */
export const standing = (a: ArenaState, p: Post): boolean => !p.gone && due(a, p.at) && a.b.time < p.until - 1e-6;

/* ───────────── 로건 ───────────── */

/** 지금 쌓인 철벽 진형의 겹. 걸어도 풀리지 않고, 때리기를 멈추면 풀린다 */
export const firm = (a: ArenaState, h: HeroSt): number => (h.def.key === 'logan' && a.b.time < h.post.wall.until ? h.post.wall.n : 0);
/** 로건의 평타가 맞았다 */
export function brace(a: ArenaState, h: HeroSt): void { if (h.def.key === 'logan') h.post.wall = { n: Math.min(FIRM.max, firm(a, h) + 1), until: a.b.time + FIRM.sec }; }
/** 이 영웅을 감싼 방벽이나 성벽 (겹치면 더 단단한 쪽) */
export function coverOf(a: ArenaState, side: Side, at: Vec2): Post | null {
  let best: Post | null = null; for (const p of a.posts) if ((p.kind === 'dome' || p.kind === 'ring') && p.side === side && standing(a, p) && d2(p.pos, at) <= p.r ** 2 && best?.kind !== 'ring') best = p; return best;
}
/** 로건 덕분에 줄어드는 피해: 철벽 진형과 방벽은 곱으로 겹친다 */
export function coverMul(a: ArenaState, who: HeroSt, u: UnitState): number {
  let k = 1; const c = a.posts.length ? coverOf(a, who.side, u.pos) : null; if (c) k *= 1 - (c.kind === 'ring' ? RING : DOME).taken;
  for (const h of a.heroes) { const n = h.side === who.side ? firm(a, h) : 0; if (!n) continue; const v = h === who ? u : bodyOf(a, h); if (v && d2(v.pos, u.pos) <= FIRM.r ** 2) { k *= 1 - FIRM.taken * n; break; } }
  return k;
}
/** 밖에서 안으로 든 탄을 막는다. 포탑과 본진의 불덩이는 막지 못한다. 막았으면 탄은 그 자리에서 멎는다 */
export function shotStopped(a: ArenaState, p: ProjectileState, to: Vec2): boolean {
  if (!a.posts.length) return false; const k = a.info.get(p.ownerUid)?.kind; if (k === 'tower' || k === 'core') return false;
  const from = p.trail.length ? p.pos : unitOf(a, p.ownerUid)?.pos ?? p.pos, dx = to.x - from.x, dy = to.y - from.y, ll = dx * dx + dy * dy || 1;
  for (const w of a.posts) {
    if (w.kind !== 'dome' && w.kind !== 'ring' || w.side === p.side || !standing(a, w)) continue;
    const fx = from.x - w.pos.x, fy = from.y - w.pos.y, c = fx * fx + fy * fy - w.r * w.r; if (c <= 0) continue; // 안에서 쏜 탄은 지나간다
    const m = fx * dx + fy * dy, q = m * m - ll * c; if (m >= 0 || q <= 0) continue; const s = (-m - Math.sqrt(q)) / ll; if (s < 0 || s > 1) continue;
    p.pos = { x: from.x + dx * s, y: from.y + dy * s }; p.target = { ...p.pos }; p.impacted = true; p.progress = 1; const dir = Math.atan2(p.pos.y - w.pos.y, p.pos.x - w.pos.x);
    if (w.hits.length > 7) w.hits.shift(); w.hits.push({ at: a.b.time, dir }); emit(a.b, 'spark', p.pos, '#cfe0ff', { count: 6, speed: 130, life: 0.3, size: 2.4, dir, spread: 1.4 }); sound(a.b, 'shotShard', p.pos); return true;
  }
  return false;
}

/* ───────────── 모르간 ───────────── */

/** 이 영웅이 세워 지금 서 있는 자동 포탑 (먼저 세운 순). fort 를 주면 그 갈래만 */
export const sentriesOf = (a: ArenaState, h: HeroSt, fort?: boolean): UnitState[] => a.b.units.filter((u) => { const s = u.hp > 0 ? a.info.get(u.uid)?.sentry : undefined; return !!s && s.owner === h.id && (fort === undefined || s.fort === fort); });
/** 세운 포탑을 거둔다 (쓰러뜨린 것이 아니다) */
const dismiss = (a: ArenaState, u: UnitState): void => { u.hp = 0; emit(a.b, 'smoke', u.pos, '#4c4a44', { count: 5, speed: 50, life: 0.8, size: 8 }); };
export function plantSentry(a: ArenaState, h: HeroSt, at: Vec2, D: number, sec: number, fort: boolean): UnitState {
  if (!fort) { const mine = sentriesOf(a, h, false); for (let k = 0; k <= mine.length - SENTRY.max; k++) dismiss(a, mine[k]); }
  const u = addUnit(a, 'mrg_sentry', h.side, h.side === 'player' ? 'defense' : 'enemyAI', at, { kind: 'plant', hero: h.id, armor: SENTRY.armor, xp: 0, gold: 0, splash: 0, sentry: { owner: h.id, at: a.b.time, until: a.b.time + sec, fort } },
    { hp: flat(h, SENTRY.hp + SENTRY.hpUp * powLv(h)), atk: D, cd: SENTRY.cd, range: SENTRY.range, speed: 0, body: SENTRY.body });
  u.facing = u.turretAngle = h.side === 'player' ? 0 : Math.PI; u.cooldown = 0.6; emit(a.b, 'debris', at, '#7a6a58', { count: 9, speed: 120, life: 0.6, size: 3 }); return u;
}
/** 자동 포탑의 한 걸음: 모르간이 방금 친 적을 먼저, 아니면 가장 가까운 적을 쏜다 */
export function sentryStep(a: ArenaState, u: UnitState, i: UnitInfo): void {
  const s = i.sentry, now = a.b.time; if (!s || a.winner) return; u.vel.x = u.vel.y = 0;
  if (due(a, s.until)) { dismiss(a, u); return; }
  const h = a.heroes[s.owner]; if (now < h.post.overUntil) u.cooldown = Math.max(0, u.cooldown - STEP * OVER.rate);
  const good = (t: UnitState | null): t is UnitState => !!t && t.side !== u.side && t.hp > 0 && inReach(u, t) && !guarded(a, t) && seen(a, u.side, t) && !(kindOf(a, t) === 'beast' && a.info.get(t.uid)?.rage == null);
  const o = bodyOf(a, h), his = o && (a.info.get(o.uid)?.shownUntil ?? 0) > now ? unitOf(a, o.targetUid) : null; let t = good(his) ? his : null;
  if (!t) { let top = Infinity; for (const e of preyOf(a, u.side)) { if (!good(e)) continue; const k = kindOf(a, e), q = dist(e.pos, u.pos) - e.radius + (k === 'tower' || k === 'core' ? 1000 : k === 'husk' || k === 'plant' ? 400 : 0); if (q < top) { top = q; t = e; } } }
  u.targetUid = t?.uid ?? null; if (!t) return; u.facing = u.turretAngle = Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x); strike(a, u, t);
}
/** 지뢰 자리: 가운데를 비우고 둥글게. 바위에 걸리면 곁의 트인 자리로 옮긴다 */
const scatter = (at: Vec2, r: number, from: Vec2): Mine[] => Array.from({ length: MINE.n }, (_, i): Mine => { const w = i * Math.PI * 2 / (MINE.n - 1) + 0.3, d = i === MINE.n - 1 ? 0 : r, q = openSpot({ x: at.x + Math.cos(w) * d, y: at.y + Math.sin(w) * d }, from); return { x: q.x, y: q.y, blown: 0 }; });
/** 지뢰를 밟을 수 있는 적: 땅을 걷는 것만. 잠든 괴수는 건드리지 않는다 */
const treads = (a: ArenaState, t: UnitState): boolean => { const k = kindOf(a, t); return k !== 'tower' && k !== 'core' && k !== 'plant' && k !== 'husk' && !guarded(a, t) && !(k === 'beast' && a.info.get(t.uid)?.rage == null); };
function tread(a: ArenaState, p: Post, from: HitFrom): void {
  for (const m of p.mines) {
    if (m.blown) continue;
    for (const t of preyOf(a, p.side)) {
      if (!treads(a, t) || d2(t.pos, m) > (MINE.r + t.radius) ** 2) continue;
      m.blown = a.b.time; hurt(a, t, p.dmg, from); if (t.hp > 0) slow(a, t, MINE.slow, MINE.slowFor); sound(a.b, 'boomSmall', m); a.b.shake = Math.max(a.b.shake, 0.12); break;
    }
  }
}
/** 야전 축성: 공격받지 않는 곁의 포탑과 본진을 천천히 고친다 */
function repairs(a: ArenaState, h: HeroSt, u: UnitState): void {
  for (const t of [...towersOf(a, h.side), a.cores[h.side]]) if (t.hp > 0 && t.hp < t.stats.maxHp && d2(t.pos, u.pos) <= MEND.r ** 2 && a.b.time - (t.hurtAt ?? -99) >= MEND.wait) t.hp = Math.min(t.stats.maxHp, t.hp + t.stats.maxHp * MEND.rate * STEP);
}

/* ───────────── 베일 ───────────── */

/** 적 영웅의 평타가 몸을 지나쳐 빗나가나. 포탑·병사·부하의 공격과 스킬은 비키지 못한다 */
export function evades(a: ArenaState, who: HeroSt, u: UnitState, from: HitFrom): boolean {
  if (who.def.key !== 'veil' || !from.basic || from.echo || from.hero === null || from.uid === null || a.heroes[from.hero].uid !== from.uid || !due(a, who.post.slipAt)) return false;
  who.post.slipAt = a.b.time + EVADE; who.post.slipped = a.b.time; a.info.get(u.uid)!.missed = { at: a.b.time, by: from.uid }; return true;
}
/** 방금 이 공격자의 평타가 빗나갔나 (빗나간 평타에는 냉기나 화상 같은 것이 딸려 가지 않는다) */
export const missed = (a: ArenaState, t: UnitState, by: number): boolean => { const m = a.info.get(t.uid)?.missed; return !!m && m.at === a.b.time && m.by === by; };
export const gateOpen = (a: ArenaState, h: HeroSt): boolean => !!h.post.gate && a.b.time < h.post.gate.until;
/** 바위를 만나면 그 앞까지만 */
const land = (from: Vec2, to: Vec2): Vec2 => { for (let k = 20; k >= 1; k--) { const q = { x: from.x + (to.x - from.x) * k / 20, y: from.y + (to.y - from.y) * k / 20 }; if (clearPath(q)) return q; } return { ...from }; };
function hop(a: ArenaState, h: HeroSt, u: UnitState): void {
  const S = h.post, j = S.jump!, now = a.b.time, from = { ...u.pos }; S.jump = null;
  // 뛰기 직전에 묶이면 제자리에 남는다. 돌아가려던 관문은 그대로 열려 있다
  if (helpless(a, u) || rooted(a, u) || inSky(a, u)) { if (!j.back) h.cds[2] = Math.min(h.cds[2], 1); else h.cds[2] = GATE.wait; return; }
  u.pos = j.back ? { ...j.to } : land(from, j.to); u.leapFrom = from; u.leapAt = now; h.movedAt = now; S.hop = { at: now, from, to: { ...u.pos } };
  if (j.back && S.gate) { h.cds[2] = Math.max(1, S.gate.cd - (now - S.gate.at)); S.gate = null; }
  else { S.gate = { x: from.x, y: from.y, at: now, until: now + GATE.sec * fxOf(h, 2), cd: j.cd }; h.cds[2] = GATE.wait; }
}
/** 접힌 자리: 바깥으로 튕겨 낸다. 같은 적은 2.5초에 한 번 */
function bounce(a: ArenaState, p: Post, from: HitFrom): void {
  for (const t of [...preyOf(a, p.side)]) {
    if (guarded(a, t) || d2(t.pos, p.pos) > (p.r + t.radius) ** 2 || a.b.time - (p.met.get(t.uid) ?? -99) < BIGFOLD.again - 1e-6) continue;
    const k = kindOf(a, t); if (k === 'beast' && a.info.get(t.uid)?.rage == null) continue;
    p.met.set(t.uid, a.b.time); hurt(a, t, p.dmg, from); if (t.hp <= 0 || k === 'beast') continue;
    const mid = d2(t.pos, p.pos) < 36 ? { x: t.pos.x - Math.cos(p.dir), y: t.pos.y - Math.sin(p.dir) } : p.pos; push(a, t, mid, BIGFOLD.throw); stun(a, t, BIGFOLD.stun);
  }
}

/* ───────────── 스킬 ───────────── */

export function useOutpost(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number, mul: number): boolean {
  const now = a.b.time, put = (kind: Post['kind'], pos: Vec2, r: number, late: number, sec: number, dmg = D): Post => { const e: Post = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, r, dmg, from: { ...u.pos }, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, mines: [], met: new Map(), gun: 0, hits: [] }; a.posts.push(e); return e; };
  switch (sk.id) {
    case 'ironrain': put('rain', p, sk.size, RAIN.shots[0] + RAIN.fall, RAIN.shots[2] - RAIN.shots[0] + 0.02); return true;
    case 'guardwall': put('dome', u.pos, sk.size, DOME.late, DOME.sec * vigor()); return true;
    case 'citadel': put('shell', p, sk.size, CITADEL.late, 0.02); return true;
    case 'laststand': put('ring', u.pos, sk.size, RING.late, RING.sec); return true;
    case 'minefield': put('mines', p, sk.size, MINE.late + MINE.fly, MINE.sec).mines = scatter(p, sk.size * 0.82, u.pos); return true;
    case 'sentry': put('drop', openSpot(p, u.pos), sk.size, SENTRY.late + SENTRY.fly, 0.02); return true;
    case 'overclock': put('over', u.pos, sk.size, OVER.late, OVER.sec * vigor()); return true;
    case 'fortress': { const e = put('fort', p, sk.size, FORT.late, FORT.sec); e.mines = scatter(p, sk.size * FORT.mines, u.pos).slice(0, h.def.skills[3].hits); e.gun = h.def.skills[1].dmg * mul; return true; }
    case 'foldspace': put('fold', p, sk.size, FOLDS.late, 0.02); return true;
    case 'cutrift': put('rift', u.pos, sk.range, RIFT.late, RIFT.sec); return true;
    case 'phasegate': { const g = h.post.gate, back = gateOpen(a, h); h.post.jump = { at: now + GATE.late, to: back ? { x: g!.x, y: g!.y } : { ...p }, back, cd: cdOf(a, h, 2) }; if (back) g!.until = Math.max(g!.until, now + GATE.late + STEP); return true; }
    case 'bigfold': put('big', p, sk.size, BIGFOLD.late, BIGFOLD.sec); return true;
  }
  return false;
}
/** 쓰러지거나 자리를 새로 잡으면 이 영웅이 세운 것이 모두 사라진다 */
export function clearOutpost(a: ArenaState, h: HeroSt): void {
  for (const p of a.posts) if (p.hero === h.id && !p.gone && a.b.time < p.until) p.gone = a.b.time;
  if (h.def.key === 'morgan') for (const u of sentriesOf(a, h)) dismiss(a, u);
  if (h.post.gate) h.cds[2] = Math.max(h.cds[2], h.post.gate.cd - (a.b.time - h.post.gate.at)); h.post = newPost();
}

/** 균열의 폭 (반) */
export const riftWide = (a: ArenaState, p: Post): number => a.heroes[p.hero].def.skills[1].size / 2;
/** 점에서 균열까지의 거리 */
export function riftGap(p: Post, at: Vec2): number { const cx = Math.cos(p.dir), cy = Math.sin(p.dir), x = at.x - p.pos.x, y = at.y - p.pos.y, l = Math.max(0, Math.min(p.r, x * cx + y * cy)); return Math.hypot(x - cx * l, y - cy * l); }

/** 물리 한 번마다 */
export function tickOutpost(a: ArenaState): void {
  const b = a.b, now = b.time;
  for (const h of acts(a.heroes)) {
    const S = h.post, u = bodyOf(a, h); if (a.winner || !u) continue;
    if (h.def.key === 'morgan') repairs(a, h, u);
    if (S.jump && due(a, S.jump.at)) hop(a, h, u);
    if (S.gate && !S.jump && due(a, S.gate.until)) { h.cds[2] = Math.max(h.cds[2], S.gate.cd - (now - S.gate.at)); S.gate = null; }
  }
  if (!a.posts.length) return;
  for (const p of by(a.posts)) {
    if (a.winner && !p.gone && now < p.until) p.gone = now; if (p.gone || !due(a, p.at)) continue;
    const h = a.heroes[p.hero], from: HitFrom = { hero: p.hero, uid: h.uid };
    switch (p.kind) {
      case 'rain': while (p.n < RAIN.shots.length && due(a, p.born + RAIN.shots[p.n] + RAIN.fall)) { p.n++; blast(a, p.side, p.pos, p.r, p.dmg, from); b.shake = Math.max(b.shake, 0.22); } break;
      case 'shell': if (!p.n++) { blast(a, p.side, p.pos, p.r, p.dmg, from); b.shake = Math.max(b.shake, 0.7); } break;
      case 'ring': if (!p.n++) { blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { if (kindOf(a, t) !== 'beast') push(a, t, d2(t.pos, p.pos) < 1 ? { x: t.pos.x - Math.cos(p.dir), y: t.pos.y } : p.pos, p.r + t.radius + 14 - dist(t.pos, p.pos)); }); b.shake = Math.max(b.shake, 0.5); } break;
      case 'mines': if (now < p.until) tread(a, p, from); break;
      case 'drop': if (!p.n++) plantSentry(a, h, p.pos, p.dmg, SENTRY.sec, false); break;
      case 'over': if (!p.n++) { h.post.overUntil = p.until; const u = bodyOf(a, h); if (u) for (const o of a.heroes) { const v = o.side === h.side ? bodyOf(a, o) : null; if (v && d2(v.pos, u.pos) <= p.r ** 2) boost(a, o, 'overclock', OVER.sec, { aspd: OVER.aspd }); } } break;
      case 'fort':
        if (!p.n++) { b.shake = Math.max(b.shake, 0.5); for (let k = 0; k < FORT.n; k++) { const w = p.dir + k * Math.PI * 2 / FORT.n; plantSentry(a, h, openSpot({ x: p.pos.x + Math.cos(w) * FORT.stand, y: p.pos.y + Math.sin(w) * FORT.stand }, p.pos), p.gun, FORT.sec, true); } }
        if (now >= p.until) break; tread(a, p, from);
        for (const t of preyOf(a, p.side)) if (treads(a, t) && Math.abs(dist(t.pos, p.pos) - p.r * FORT.wall) < 12 + t.radius) slow(a, t, FORT.slow, FORT.slowFor);
        break;
      case 'fold': if (!p.n++) { blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => tug(a, t, p.pos)); } break;
      case 'rift': while (due(a, p.at + p.n * RIFT.every) && p.n < h.def.skills[1].hits!) { p.n++; for (const t of [...preyOf(a, p.side)]) if (riftGap(p, t.pos) <= riftWide(a, p) + t.radius) hurt(a, t, p.dmg, from); } break;
      case 'big': if (now < p.until) bounce(a, p, from); if (!p.n++) b.shake = Math.max(b.shake, 0.5); break;
    }
  }
  a.posts = a.posts.filter((p) => now < (p.gone || p.until) + LINGER);
}
/** 가운데로 조금 끌어당긴다 */
function tug(a: ArenaState, t: UnitState, to: Vec2): void { haul(a, t, to, Math.max(28, dist(t.pos, to) - FOLDS.pull)); }
