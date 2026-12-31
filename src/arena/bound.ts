/**
 * 메이든 아레의 규칙.
 * 땅에 곧은 선을 하나 긋는다. 어떻게든(걷든 뛰든 밀리든) 그 선을 넘은 적은 잠깐 「넘은 자」가 되어 느려지고, 아레에게 더 아프게 맞으며, 가름돌에 묶인다. 우리 편은 넘으면 빨라진다.
 * 선·돌·미는 벽·둥근 벽은 모두 a.bounds 에 자료로만 적고, 넘은 자의 표시는 몸(UnitInfo.crossed)에 적는다. 주사위는 쓰지 않는다.
 * 둥근 벽의 기둥은 허물과 같은 갈래의 몸(kind 'husk', info.wall)이다. 두 편이 하나 걸러 하나씩 나누어 가져서 어느 쪽이든 쳐서 깰 수 있다.
 * 둥근 벽은 아무도 가두어 놓고 잊지 않는다: 때가 다하거나, 기둥 하나가 부서지거나, 둘 가운데 하나가 쓰러지거나 벽 밖에 있으면(뛰기·귀환·끌려 나감) 그 자리에서 걷힌다.
 */
import { emit, sound } from '../engine/fx';
import { STEP } from '../engine/simulation';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { cue } from './audio';
import { art, by, enter } from './diary';
import type { ArenaSkill } from './heroes';
import { segD2 } from './ground';
import { clearPath } from './links';
import { addUnit, blast, bodyOf, boost, cdOf, d2, dist, guarded, heroOf, hurt, inSky, kindOf, pop, preyOf, slow, stun, unitOf, type ArenaState, type HeroSt, type HitFrom, type Kind, type UnitInfo } from './rules';

/** 선: 길이의 절반 · 긋기까지 · 그을 때 다치는 폭의 절반 · 남는 시간 · 넘은 자인 시간 · 느려짐 · 더 아픈 몫 · 우리 편이 빨라지는 몫과 시간 · 한 걸음이 이보다 멀면 넘은 것이 아니라 옮겨진 것 */
export const LINE = { half: 150, late: 0.3, wide: 34, stay: 6, mark: 3, slow: 0.25, more: 0.2, haste: 0.25, quick: 2, jump: 460 };
/** 가름돌: 떨어지기까지 · 넘은 자를 묶는 시간 / 물러서라: 벽이 나서기까지 · 나아가는 거리와 시간 · 너비의 절반 · 두께의 절반 */
export const STONE = { late: 0.55, stun: 0.9 };
export const PUSH = { late: 0.2, far: 230, sec: 0.42, half: 88, thick: 20 };
/** 결투장: 벽이 솟기까지 · 이어지는 시간 · 둘레 · 기둥 수 · 기둥 하나가 견디는 대수 · 한 사람이 다시 셈에 들기까지 · 벽 너머로 깎이는 몫 · 끝까지 남은 적이 받는 피해(처음의 몇 배) · 빗나갔을 때 돌려받는 대기 · 남을 밀어내는 빠르기 */
export const RING = { late: 0.45, sec: 3.5, r: 190, posts: 12, hits: 3, beat: 0.35, cut: 0.5, last: 1.4, back: 0.5, shove: 420 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.4;

export type BoundKind = 'line' | 'stone' | 'push' | 'ring';
export interface Bound {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: BoundKind; hero: number; side: Side; /** 가운데(밀 때는 벽이 떠난 자리) */ pos: Vec2; /** 겨눈 쪽. 선은 이와 직각으로 놓인다 */ dir: number; r: number; dmg: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 치워진 때 */ gone: number; /** 이미 일으킨 횟수 */ n: number;
  /** 선: 지난 걸음에 있던 자리 [몸, x, y] */ was: Array<[number, number, number]>;
  /** 민 적 */ met: number[];
  /** 둥근 벽: 가둔 적 · 기둥들 · 마지막으로 친 때 [친 이, 때] · 깨졌나 */ foe: number | null; posts: number[]; beats: Array<[number, number]>; broke: boolean;
  /** 마지막으로 누가 넘거나 맞은 때와 자리 (그림만) */ hitAt: number; hit: Vec2;
}
/** 넘은 자의 표시 */
export interface Crossed { at: number; until: number; /** 아레 */ by: number }
export const BOUNDS: ReadonlySet<string> = new Set(['drawline', 'partstone', 'standback', 'duelring']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
export const pending = (a: ArenaState, p: Bound): boolean => !p.gone && a.b.time < p.at;
export const standing = (a: ArenaState, p: Bound): boolean => !p.gone && a.b.time < p.until;
const stiffKind = (k: Kind): boolean => k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor';
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
/** 스킬의 단계를 타지 않게 표를 내려놓고 한다 */
const bare = (f: () => void): void => { const t = art(); enter(); f(); enter(t); };
const ahead = (p: Vec2, dir: number, l: number): Vec2 => ({ x: p.x + Math.cos(dir) * l, y: p.y + Math.sin(dir) * l });
const make = (a: ArenaState, h: HeroSt, kind: BoundKind, pos: Vec2, r: number, dmg: number, dir: number, late: number, sec: number): Bound => {
  const now = a.b.time, e: Bound = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, dir, r, dmg, born: now, at: now + late, until: now + late + sec, gone: 0, n: 0, was: [], met: [], foe: null, posts: [], beats: [], broke: false, hitAt: -9, hit: { ...pos } };
  a.bounds.push(e); return e;
};
/** 선의 두 끝 */
export const endsOf = (p: Bound): [Vec2, Vec2] => { const w = p.dir + Math.PI / 2; return [ahead(p.pos, w, -p.r), ahead(p.pos, w, p.r)]; };
/** 미는 벽이 지금 나아간 거리 */
export const frontOf = (p: Bound, now: number): number => { const t = Math.min(1, Math.max(0, (now - p.at) / PUSH.sec)); return 24 + PUSH.far * (1 - (1 - t) ** 2); };
/** 아레가 그은, 지금 남아 있는 선 */
export const lineOf = (a: ArenaState, h: HeroSt): Bound | null => a.bounds.find((p) => p.kind === 'line' && p.hero === h.id && standing(a, p)) ?? null;
/** 아레가 연 둥근 벽 (솟기 전도) */
export const ringOf = (a: ArenaState, h: HeroSt): Bound | null => a.bounds.find((p) => p.kind === 'ring' && p.hero === h.id && standing(a, p)) ?? null;
/** 이 영웅이 안에 든, 닫힌 둥근 벽 */
export const duelOf = (a: ArenaState, h: HeroSt): Bound | null => a.bounds.find((p) => p.kind === 'ring' && p.foe !== null && standing(a, p) && (p.hero === h.id || p.foe === h.uid)) ?? null;

/* ───────────── 넘은 자 ───────────── */

export const crossedBy = (a: ArenaState, i: UnitInfo | undefined, h?: HeroSt | null): boolean => !!i?.crossed && a.b.time < i.crossed.until && (!h || i.crossed.by === h.id);
/** 선을 넘었다: 적이면 넘은 자가 되고, 우리 영웅이면 빨라진다 */
export function cross(a: ArenaState, h: HeroSt, t: UnitState): void {
  const i = a.info.get(t.uid), now = a.b.time; if (!i || t.hp <= 0 || stiffKind(i.kind)) return;
  if (t.side === h.side) { const o = heroOf(a, t); if (o && !o.boosts.some((b) => b.id === 'bound' && b.until > now + LINE.quick - 0.5)) bare(() => boost(a, o, 'bound', LINE.quick, { speed: LINE.haste })); return; }
  if (guarded(a, t) && !inSky(a, t)) return; const fresh = !crossedBy(a, i, h); i.crossed = { at: fresh ? now : i.crossed!.at, until: now + LINE.mark, by: h.id };
  bare(() => slow(a, t, LINE.slow, LINE.mark)); if (!fresh) return;
  const o = heroOf(a, t); if (o && (h.me || o.me)) { pop(a, t.pos, '넘은 자', o.me ? 'take' : 'note'); if (h.me) cue(a, 'artHit', t.pos, true); } sound(a.b, 'duel', t.pos);
}
/** 아레가 주는 피해의 배수: 넘은 자에게 더 아프다 */
export const crossMul = (a: ArenaState, src: HeroSt, i: UnitInfo): number => (src.def.key === 'arae' && crossedBy(a, i, src) ? 1 + LINE.more : 1);
/** 닫힌 둥근 벽 너머로 오가는 피해. 건물과 괴수에게는 벽이 없다 */
export function wallMul(a: ArenaState, t: UnitState, from: HitFrom): number {
  let k = 1; for (const p of a.bounds) {
    if (p.kind !== 'ring' || p.foe === null || !standing(a, p)) continue; const mine = a.heroes[p.hero].uid, src = from.hero !== null ? a.heroes[from.hero].uid : from.uid; if (src === null) continue;
    const s = src !== null ? a.info.get(src) : undefined, v = a.info.get(t.uid); if (!s || !v || s.kind === 'tower' || s.kind === 'core' || s.kind === 'beast' || v.kind === 'beast' || stiffKind(v.kind)) continue;
    const inS = src === mine || src === p.foe, inT = t.uid === mine || t.uid === p.foe; if (inS !== inT) k = Math.min(k, RING.cut);
  } return k;
}

/* ───────────── 둥근 벽의 기둥 ───────────── */

/** 기둥이 맞았다: 피해가 얼마든 한 대로 친다. 우리 편 기둥이 우리 편 스킬에 깨지지 않게, 제 편의 벽은 평타로만 깬다 */
export function wallHit(a: ArenaState, t: UnitState, i: UnitInfo, from: HitFrom): number {
  const p = a.bounds.find((x) => x.id === i.wall), now = a.b.time; if (!p || !standing(a, p) || p.foe === null || from.burn) return 0;
  const src = from.hero !== null ? a.heroes[from.hero] : null; if (!src || src.side === p.side && !from.basic) return 0;
  const m = p.beats.find((x) => x[0] === src.id); if (m && now - m[1] < RING.beat) return 0; if (m) m[1] = now; else p.beats.push([src.id, now]);
  t.hp = Math.max(0, t.hp - 1); t.hitFlash = 0.12; t.hurtAt = now; p.hitAt = now; p.hit = { ...t.pos }; sound(a.b, 'hit', t.pos); emit(a.b, 'debris', t.pos, '#aab4bd', { count: 5, speed: 90, life: 0.6, size: 2.4 });
  if (t.hp <= 0) { p.broke = true; open(a, p); } return 1;
}
/** 지금 벽을 치려는 기둥: 벽 쪽으로 걸으며 공격할 때 닿는 것 */
export function postAhead(a: ArenaState, h: HeroSt, u: UnitState): UnitState | null {
  if (!a.bounds.some((p) => p.kind === 'ring')) return null; const l = Math.hypot(h.move.x, h.move.y); if (l < 0.3 || !h.attack) return null; let best: UnitState | null = null, near = Infinity;
  for (const t of preyOf(a, h.side)) { if (a.info.get(t.uid)?.wall === undefined) continue; const x = t.pos.x - u.pos.x, y = t.pos.y - u.pos.y, d = Math.hypot(x, y) || 1; if (d > u.stats.attackRange + u.radius + t.radius || (x * h.move.x + y * h.move.y) / d / l < 0.6 || d >= near) continue; near = d; best = t; } return best;
}
/** 벽을 걷는다 */
function open(a: ArenaState, p: Bound): void {
  if (p.gone) return; p.gone = a.b.time; for (const id of p.posts) { const t = a.b.units.find((u) => u.uid === id); if (t) t.hp = 0; }
  if (p.broke) { sound(a.b, 'boomBig', p.hit); jolt(a, a.heroes[p.hero], 0.4, 0.3); }
}
/** 벽을 세운다. 안에 적 영웅이 없으면 열리지 않고 대기의 절반을 돌려받는다 */
function close(a: ArenaState, h: HeroSt, u: UnitState, p: Bound): void {
  const foes = a.heroes.map((o) => (o.side !== h.side ? bodyOf(a, o) : null)).filter((v): v is UnitState => !!v && !inSky(a, v) && !guarded(a, v) && dist(v.pos, p.pos) < p.r - 10 && !duelOf(a, heroOf(a, v)!)), aim = ahead(p.pos, p.dir, 70);
  const t = foes.sort((x, y) => d2(x.pos, aim) - d2(y.pos, aim))[0];
  if (!t || dist(u.pos, p.pos) > p.r) { p.gone = a.b.time; h.cds[3] = Math.min(h.cds[3], cdOf(a, h, 3) * RING.back); if (h.me) pop(a, p.pos, '빗나감: 대기 시간 절반', 'note'); sound(a.b, 'boomSmall', p.pos); return; }
  p.foe = t.uid; const other: Side = h.side === 'player' ? 'enemy' : 'player';
  bare(() => { for (let i = 0; i < RING.posts; i++) { const w = p.dir + (i + 0.5) / RING.posts * Math.PI * 2, at = ahead(p.pos, w, p.r), side = i % 2 ? h.side : other, s = addUnit(a, 'kt_husk', side, side === 'player' ? 'allyAI' : 'enemyAI', at, { kind: 'husk', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, wall: p.id }, { hp: RING.hits, atk: 0, cd: 9, range: 1, speed: 0, body: 13 }); s.facing = s.turretAngle = w; p.posts.push(s.uid); } });
  hurt(a, t, p.dmg, { hero: h.id, uid: h.uid }); cross(a, h, t); jolt(a, h, 0.7, 0.35); sound(a.b, 'boomBig', p.pos); const o = heroOf(a, t); if (o?.me) pop(a, t.pos, '결투장: 벽을 쳐서 깰 수 있습니다', 'take', true);
}
/** 닫힌 벽: 둘은 안에, 나머지는 밖에. 걸음만 막고, 뛰거나 끌려 나간 이는 붙들지 않는다 */
function keep(a: ArenaState, h: HeroSt, u: UnitState | null, p: Bound): void {
  const t = unitOf(a, p.foe); if (!u || !t) { open(a, p); return; }
  for (const v of [u, t]) {
    const l = dist(v.pos, p.pos), rim = p.r - 13 - v.radius; if (l <= rim) continue;
    if (inSky(a, v) || a.b.time < (v.leapAt ?? -9) + 0.4 || l - rim > 6 + v.stats.moveSpeed * STEP * 2.4) { if (l <= p.r) continue; if (v === t) { cross(a, h, t); if (h.me) pop(a, t.pos, '넘은 쪽이 진다', 'note', true); } open(a, p); return; } // 벽을 넘어 나간 쪽이 진다
    const q = { x: p.pos.x + (v.pos.x - p.pos.x) * rim / l, y: p.pos.y + (v.pos.y - p.pos.y) * rim / l }; if (clearPath(q)) v.pos = q;
  }
  for (const v of a.b.units) {
    if (v === u || v === t || v.hp <= 0) continue; const k = kindOf(a, v); if (stiffKind(k) || k === 'beast' || inSky(a, v)) continue; const l = dist(v.pos, p.pos), rim = p.r + 13 + v.radius; if (l >= rim) continue;
    const w = l < 1 ? p.dir : Math.atan2(v.pos.y - p.pos.y, v.pos.x - p.pos.x), q = ahead(p.pos, w, Math.min(rim, l + RING.shove * STEP)); if (clearPath(q)) v.pos = q;
  }
}

/* ───────────── 스킬 ───────────── */

export function useBound(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number): void {
  const now = a.b.time;
  switch (sk.id) {
    case 'drawline': { const old = lineOf(a, h); if (old) old.gone = now; make(a, h, 'line', p, sk.size, D, dir, LINE.late, LINE.stay); return; }
    case 'partstone': make(a, h, 'stone', p, sk.size, D, dir, STONE.late, 0.05); return;
    case 'standback': make(a, h, 'push', u.pos, PUSH.half, D, dir, PUSH.late, PUSH.sec); h.holdUntil = now + PUSH.late; return;
    case 'duelring': { const mid = { x: (u.pos.x + p.x) / 2, y: (u.pos.y + p.y) / 2 }; make(a, h, 'ring', mid, sk.size, D, dir, RING.late, RING.sec); h.holdUntil = now + RING.late; return; }
  }
}
/** 쓰러지거나 자리를 새로 잡으면 벽과 미는 돌이 멎고 선이 지워진다. 이미 넘은 자의 표시는 제때 지워진다 */
export function clearBound(a: ArenaState, h: HeroSt): void { for (const p of a.bounds) if (standing(a, p)) { if (p.kind === 'ring' && (p.hero === h.id || p.foe === h.uid)) open(a, p); else if (p.hero === h.id && p.kind !== 'stone') p.gone = a.b.time; } }
/** 판이 끝나거나 연습 판을 되돌릴 때 */
export function openAll(a: ArenaState): void { for (const p of a.bounds) if (p.kind === 'ring') open(a, p); }

const side2 = (p: Vec2, a: Vec2, b: Vec2): number => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
/** 두 토막이 엇갈리나 */
export const meets = (p: Vec2, q: Vec2, a: Vec2, b: Vec2): boolean => { const s = side2(p, a, b), t = side2(q, a, b); return s > 0 !== t > 0 && side2(a, p, q) > 0 !== side2(b, p, q) > 0; };

/** 물리 한 번마다 */
export function tickBound(a: ArenaState): void {
  const b = a.b, now = b.time;
  for (const p of by([...a.bounds])) {
    if (p.gone || now >= p.until + STEP) continue; const h = a.heroes[p.hero], from: HitFrom = { hero: h.id, uid: h.uid }, u = bodyOf(a, h);
    switch (p.kind) {
      case 'line': {
        if (!due(a, p.at)) break; const [A, B] = endsOf(p);
        if (!p.n++) { p.hitAt = now; for (const t of [...preyOf(a, p.side)]) if (segD2(t.pos, A, B) <= (LINE.wide + t.radius) ** 2) hurt(a, t, p.dmg, from); jolt(a, h, 0.2, 0.06); sound(b, 'slash', p.pos); }
        const was = new Map(p.was.map(([id, x, y]) => [id, { x, y }])), next: Bound['was'] = [], near = (p.r + LINE.jump) ** 2;
        for (const t of [...b.units]) { if (t.hp <= 0 || stiffKind(kindOf(a, t)) || d2(t.pos, p.pos) > near) continue; next.push([t.uid, t.pos.x, t.pos.y]); const o = was.get(t.uid); if (!o || o.x === t.pos.x && o.y === t.pos.y || d2(o, t.pos) > LINE.jump ** 2 || !meets(o, t.pos, A, B)) continue; p.hitAt = now; p.hit = { ...t.pos }; cross(a, h, t); }
        p.was = next; break;
      }
      case 'stone': if (due(a, p.at) && !p.n++) { p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { if (crossedBy(a, a.info.get(t.uid), h)) stun(a, t, STONE.stun); }); jolt(a, h, 0.45, 0.18); sound(b, 'boomBig', p.pos); } break;
      case 'push': {
        if (!due(a, p.at)) { if (u) p.pos = { ...u.pos }; break; } const C = Math.cos(p.dir), S = Math.sin(p.dir), l0 = p.n ? frontOf(p, now - STEP) : 0, l = frontOf(p, now); if (!p.n++) sound(b, 'thrust', p.pos);
        for (const t of [...preyOf(a, p.side)]) {
          const x = t.pos.x - p.pos.x, y = t.pos.y - p.pos.y, al = x * C + y * S, off = y * C - x * S, in_ = p.met.includes(t.uid); if (inSky(a, t) || guarded(a, t) || !in_ && (Math.abs(off) > p.r + t.radius || al < l0 - PUSH.thick - t.radius || al > l + PUSH.thick + t.radius)) continue;
          if (!in_) { p.met.push(t.uid); p.hitAt = now; p.hit = { ...t.pos }; hurt(a, t, p.dmg, from); if (t.hp <= 0) continue; }
          const k = kindOf(a, t); if (stiffKind(k) || k === 'beast') continue; const go = l + PUSH.thick + t.radius - al; if (go <= 0 || go > 90) continue;
          for (const s of [1, 0.5]) { const q = { x: t.pos.x + C * go * s, y: t.pos.y + S * go * s }; if (!clearPath(q)) continue; const r = heroOf(a, t) ? duelOf(a, heroOf(a, t)!) : null; if (!r || dist(q, r.pos) < r.r - 13 - t.radius) t.pos = q; break; } // 둥근 벽 안에서는 벽까지만 민다
        } break;
      }
      case 'ring': {
        if (a.winner) { open(a, p); break; }
        if (p.foe === null) { if (!u) { p.gone = now; break; } if (due(a, p.at)) close(a, h, u, p); break; }
        if (due(a, p.until - STEP)) { const t = unitOf(a, p.foe); if (u && t && !guarded(a, t)) { p.hitAt = now; p.hit = { ...t.pos }; hurt(a, t, p.dmg * RING.last, from); jolt(a, h, 0.6, 0.3); sound(b, 'boomBig', t.pos); } open(a, p); break; }
        keep(a, h, u, p); break;
      }
    }
  }
  a.bounds = a.bounds.filter((p) => now < (p.gone || p.until) + FADE);
}
/** 이름표에 붙는 글 */
export function boundWord(a: ArenaState, u: UnitState): string { const i = a.info.get(u.uid); return crossedBy(a, i) ? '넘은 자' : ''; }
/** 지금 이 아레에게서 넘은 자가 된 적 영웅과 남은 시간 */
export const crossers = (a: ArenaState, h: HeroSt): Array<{ h: HeroSt; left: number }> => a.heroes.flatMap((o) => { const u = o.side !== h.side ? bodyOf(a, o) : null, i = u ? a.info.get(u.uid) : undefined; return u && crossedBy(a, i, h) ? [{ h: o, left: i!.crossed!.until - a.b.time }] : []; });
