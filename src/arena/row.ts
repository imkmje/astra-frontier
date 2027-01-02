/**
 * 도르의 규칙.
 * 「줄 맞춰 서기」: 곁에 우리 병사와 영웅이 있어야 강하고, 혼자면 약하다. 곁의 하나마다 받는 피해가 줄고, 둘이 넘으면 체력이 찬다.
 * 병사를 따로 불러내지 않는다. 길을 걷던 우리 병사가 잠깐 도르의 줄에 섰다가 제 길로 돌아간다.
 * 미는 일은 한 번에 옮기지 않고 걸음마다 조금씩 민다. 바위에 걸리면 옆으로 미끄러지고, 그래도 막히면 그 자리에 두고 지나간다. 그래서 벽 속이나 길 밖에 갇히지 않는다.
 * 괴수·포탑·본진·일어선 거수는 밀리지 않는다. 주사위는 쓰지 않는다. 땅에 남는 것과 움직이는 것은 a.rows 에, 줄의 수는 영웅(h.row)에 적는다. 그림은 rowfx.ts.
 */
import { sound } from '../engine/fx';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { art, by } from './diary';
import { feared } from './dread';
import type { ArenaSkill } from './heroes';
import { segD2 } from './ground';
import { clearPath, rooted } from './links';
import { MAP_H, MAP_W } from './map';
import { away } from './phase';
import { isRisen } from './risen';
import { blast, bodyOf, d2, dist, fill, guarded, hurt, inSky, isTroop, kindOf, living, preyOf, slow, stun, stunned, unitOf, type ArenaState, type HeroSt, type HitFrom } from './rules';
import { vigor } from './grade';
import { aloft } from './trek';

/** 줄 맞춰 서기: 곁으로 치는 거리 · 하나마다 덜 입는 피해 · 셈에 드는 수의 끝 · 체력이 차기 시작하는 수 · 1초마다 차는 몫(최대 체력) */
export const BESIDE = { r: 190, cut: 0.04, most: 5, mend: 2, heal: 0.012, every: 1 };
/** 발 구르기: 구르기까지 · 느려짐과 그 시간 · 곁의 하나마다 느는 피해와 그 끝 */
export const STOMP = { late: 0.35, slow: 0.4, slowFor: 2, each: 0.12, most: 0.45 };
/** 어깨 맞대기: 줄을 짓는 시간 · 나아가는 시간 · 빠르기 · 줄에 서는 병사의 끝 · 사이 간격 · 혼자일 때 미는 너비의 절반과 그 끝 · 앞으로 미는 거리 · 덜 입는 피해 · 반대쪽으로 이만큼 움직이면 멈춘다 */
export const SHOULDER = { late: 0.25, sec: 3, speed: 112, most: 6, gap: 36, half: 46, wide: 150, front: 30, cut: 0.25, back: 0.5 };
/** 이랑 갈기: 시작까지 · 땅이 솟으며 나아가는 빠르기 · 폭의 절반 · 띄우는 시간 · 남는 시간 · 느려짐과 그 시간 */
export const FURROW = { late: 0.35, fly: 900, half: 46, up: 0.85, sec: 5, slow: 0.3, slowFor: 0.4 };
/** 성문이 걷는다: 솟기까지 · 걷는 거리 · 걷는 시간 · 폭의 절반 · 앞으로 미는 거리 · 문이 닫히기까지 · 닫힐 때의 반경 · 묶는 시간 · 도르 앞 어디서 솟나 */
export const WALKGATE = { late: 0.7, far: 620, sec: 3, half: 105, front: 34, shut: 0.15, r: 160, stun: 1, off: 50 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.3;

export type RowKind = 'stomp' | 'march' | 'furrow' | 'gate';
export interface Row {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: RowKind; hero: number; side: Side;
  /** 발 구르기·이랑: 시작한 자리 · 줄과 성문: 지금 가운데 */ pos: Vec2;
  /** 처음 자리 */ from: Vec2; r: number; dmg: number; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 일으킨 횟수 */ n: number; /** 끝난 때 */ gone: number; /** 터진 때 (그림만) */ hitAt: number;
  /** 줄에 선 병사 · 함께 발을 구른 이 · 이랑에 이미 맞은 적 */ uids: number[];
  /** 미는 너비의 절반 */ half: number; /** 나아간 거리 */ run: number; /** 성문이 걸을 거리 (싸움터 끝에서는 짧아진다) */ far: number;
  /** 줄: 사람이 반대쪽으로 움직인 시간 */ back: number;
}
/** 줄 맞춰 서기 */
export interface HeroRow { /** 지금 줄에 선 수 */ n: number; /** 수가 바뀐 때 (그림만) */ at: number; /** 다음에 체력이 찰 때 */ next: number; /** 마지막으로 찬 때 (그림만) */ fed: number }
export const newRow = (): HeroRow => ({ n: 0, at: -9, next: 0, fed: -9 });
export const ROWS: ReadonlySet<string> = new Set(['rowstomp', 'shoulderline', 'plowground', 'gatewalk']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
/** 아직 이어지는 것인가 */
export const going = (a: ArenaState, p: Row): boolean => !p.gone && a.b.time < p.until + 1e-6;
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
const ahead = (p: Vec2, dir: number, l: number): Vec2 => ({ x: p.x + Math.cos(dir) * l, y: p.y + Math.sin(dir) * l });
const make = (a: ArenaState, h: HeroSt, kind: RowKind, pos: Vec2, r: number, dmg: number, dir: number, late: number, sec: number): Row => {
  const now = a.b.time, e: Row = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, from: { ...pos }, r, dmg, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, hitAt: -9, uids: [], half: 0, run: 0, far: 0, back: 0 };
  a.rows.push(e); return e;
};
/** 나아갈 수 없는 몸인가: 묶였거나 달아나거나 떠 있다 */
const limp = (a: ArenaState, u: UnitState): boolean => stunned(a, u) || rooted(a, u) || feared(a, u) || inSky(a, u) || away(a, u);

/* ───────────── 살펴보기 ───────────── */

/** 도르 곁에 선 우리 병사와 영웅. 가까운 차례 */
export function beside(a: ArenaState, h: HeroSt, u: UnitState, r = BESIDE.r): UnitState[] {
  const l: UnitState[] = []; for (const t of living(a, h.side)) { if (t.uid === u.uid || inSky(a, t)) continue; const k = kindOf(a, t); if ((k === 'hero' || isTroop(k)) && d2(t.pos, u.pos) <= r * r) l.push(t); }
  return l.sort((p, q) => d2(p.pos, u.pos) - d2(q.pos, u.pos) || p.uid - q.uid);
}
/** 밀 수 있는 적인가 */
export const shiftable = (a: ArenaState, t: UnitState): boolean => { const k = kindOf(a, t); return t.hp > 0 && (k === 'hero' || isTroop(k) || k === 'larva' || k === 'wraith') && !isRisen(a.info.get(t.uid)) && !guarded(a, t) && !inSky(a, t) && !away(a, t); };
/** 이 도르가 이끄는 줄 */
export const marchOf = (a: ArenaState, h: HeroSt): Row | null => (a.rows.length ? a.rows.find((p) => p.kind === 'march' && p.hero === h.id && going(a, p)) ?? null : null);
/** 이 병사가 지금 어느 줄에 서 있나 (sim.ts 의 troopStep 이 부른다: 제 길을 걷지 않는다) */
export const inLine = (a: ArenaState, u: UnitState): boolean => a.rows.length > 0 && a.rows.some((p) => p.kind === 'march' && going(a, p) && p.uids.includes(u.uid));
/** 도르가 덜 입는 피해의 몫 (rules.ts 의 hurt 가 부른다) */
export const lineCut = (a: ArenaState, h: HeroSt): number => (h.def.key !== 'dor' ? 0 : Math.min(BESIDE.most, h.row.n) * BESIDE.cut + (marchOf(a, h) ? SHOULDER.cut : 0));
/** 발 구르기가 세지는 몫 */
export const stompUp = (n: number): number => Math.min(STOMP.most, n * STOMP.each);
/** 지금 못 쓰는 까닭 (쓸 수 있으면 빈 글) */
export const rowNo = (a: ArenaState, u: UnitState, s: ArenaSkill): string => (s.id === 'shoulderline' && rooted(a, u) ? '발이 묶여 나아갈 수 없습니다' : '');
/** 이랑이 지금까지 솟은 길이 */
export const furrowAt = (a: ArenaState, p: Row): number => Math.max(0, Math.min(p.r, (a.b.time - p.at) * FURROW.fly));

/* ───────────── 밀기 ───────────── */

/** 그쪽으로 조금 옮긴다. 바위에 걸리면 옆으로 미끄러지고, 그래도 막히면 그대로 둔다 */
function slide(t: UnitState, dir: number, step: number): boolean {
  if (step <= 0.01) return true; for (const off of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35]) { const q = ahead(t.pos, dir + off, step * Math.max(0.35, Math.cos(off))); if (!clearPath(q)) continue; t.pos = q; return true; } return false;
}
/** 앞을 가로막은 적을 앞면 밖으로 민다. 이미 등 뒤로 지나친 적은 건드리지 않는다 */
function shove(a: ArenaState, p: Row, front: number, step: number): void {
  const c = Math.cos(p.dir), s = Math.sin(p.dir);
  for (const t of preyOf(a, p.side)) {
    const x = t.pos.x - p.pos.x, y = t.pos.y - p.pos.y, al = x * c + y * s, off = Math.abs(y * c - x * s), to = front + t.radius; if (al < -18 || al >= to || off > p.half + t.radius * 0.5 || !shiftable(a, t)) continue;
    slide(t, p.dir, Math.min(to - al, step * 2 + 2)); if (!p.uids.includes(-t.uid)) { p.uids.push(-t.uid); p.hitAt = a.b.time; if (p.dmg > 0 && p.kind === 'march') hurt(a, t, p.dmg, { hero: p.hero, uid: a.heroes[p.hero].uid }); } // 민 적은 음수로 적어 둔다 (그림과 소리를 한 번만)
  }
}

const inField = (p: Vec2): boolean => p.x > 70 && p.y > 70 && p.x < MAP_W - 70 && p.y < MAP_H - 70;

/* ───────────── 스킬 ───────────── */

export function useRow(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, _p: Vec2, dir: number, D: number): void {
  const now = a.b.time, hold = (sec: number) => { h.holdUntil = Math.max(h.holdUntil, now + sec); };
  switch (sk.id) {
    case 'rowstomp': make(a, h, 'stomp', u.pos, sk.size, D, u.facing, STOMP.late, 0.05); if (!marchOf(a, h)) hold(STOMP.late + 0.1); return;
    case 'shoulderline': {
      for (const o of a.rows) if (o.kind === 'march' && o.hero === h.id && going(a, o)) o.gone = now; const p = make(a, h, 'march', u.pos, 0, D, dir, SHOULDER.late, SHOULDER.sec * vigor());
      // 선 자리에서 왼쪽·오른쪽 차례를 정해야 병사끼리 엇갈리지 않는다
      const side = (t: UnitState) => (t.pos.y - u.pos.y) * Math.cos(dir) - (t.pos.x - u.pos.x) * Math.sin(dir), men = beside(a, h, u).filter((t) => isTroop(kindOf(a, t)) && !isRisen(a.info.get(t.uid)) && !stunned(a, t) && !inLine(a, t)).slice(0, SHOULDER.most).sort((m, n) => side(m) - side(n) || m.uid - n.uid);
      p.uids = men.map((t) => t.uid); p.half = Math.min(SHOULDER.wide, SHOULDER.half + men.length * SHOULDER.gap / 2); p.n = men.length; h.holdUntil = p.until; return;
    }
    case 'plowground': { const p = make(a, h, 'furrow', u.pos, sk.range, D, dir, FURROW.late, FURROW.sec + sk.range / FURROW.fly); p.half = FURROW.half; if (!marchOf(a, h)) hold(FURROW.late + 0.15); return; }
    case 'gatewalk': { const p = make(a, h, 'gate', ahead(u.pos, dir, WALKGATE.off), WALKGATE.r, D, dir, WALKGATE.late, 0); p.half = WALKGATE.half; p.far = WALKGATE.far;
      while (p.far > 60 && !inField(ahead(p.from, dir, p.far))) p.far -= 20; p.until = p.at + p.far / WALKGATE.far * WALKGATE.sec + WALKGATE.shut; hold(WALKGATE.late); return; }
  }
}
/** 쓰러지거나 사라지면 이끌던 줄이 풀리고, 아직 구르지 않은 발과 갈지 않은 이랑은 없던 일이 된다. 걷기 시작한 성문은 끝까지 간다 */
export function clearRow(a: ArenaState, h: HeroSt): void { const now = a.b.time; for (const p of a.rows) if (p.hero === h.id && !p.gone && (p.kind === 'march' || p.kind !== 'gate' && !due(a, p.at) || p.kind === 'gate' && !due(a, p.at))) p.gone = now; h.row = newRow(); }

/** 나아가던 줄을 멈춘다 */
export function haltRow(a: ArenaState, h: HeroSt): void { const p = marchOf(a, h); if (!p) return; p.gone = a.b.time; if (h.holdUntil <= p.until + 1e-6) h.holdUntil = a.b.time; }
/** 줄 하나를 한 걸음 */
function marchStep(a: ArenaState, h: HeroSt, u: UnitState | null, p: Row, dt: number): void {
  const now = a.b.time, end = () => { p.gone = now; if (h.holdUntil <= p.until + 1e-6) h.holdUntil = now; };
  if (!u || limp(a, u) || (u.leapAt ?? -9) > p.born || due(a, p.until)) { end(); return; } // 묶이거나 밀려나면 멈춘다
  // 사람이 반대쪽으로 물러나려 하면 줄을 푼다 (컴퓨터는 rowai.ts 가 푼다)
  if (!h.ai && h.move) { p.back = h.move.x * Math.cos(p.dir) + h.move.y * Math.sin(p.dir) < -0.35 ? p.back + dt : 0; if (p.back >= SHOULDER.back) { end(); return; } }
  const go = due(a, p.at), step = go ? SHOULDER.speed * dt : 0, c = Math.cos(p.dir), s = Math.sin(p.dir), was = { ...u.pos }; u.facing = u.turretAngle = p.dir;
  if (go) { shove(a, p, SHOULDER.front, step); if (!slide(u, p.dir, step)) { end(); return; } h.movedAt = now; u.vel = { x: (u.pos.x - was.x) / dt, y: (u.pos.y - was.y) / dt }; p.run += dist(was, u.pos); } p.pos = { ...u.pos };
  // 병사는 도르의 왼쪽과 오른쪽에 번갈아 선다. 쓰러졌거나 묶인 자리는 비워 둔다
  const men = p.uids.filter((id) => id > 0), mid = Math.ceil(men.length / 2);
  men.forEach((id, i) => {
    const t = unitOf(a, id); if (!t || t.hp <= 0 || limp(a, t)) return; const k = i < mid ? i - mid : i - mid + 1, to = { x: u.pos.x - s * k * SHOULDER.gap - c * 6, y: u.pos.y + c * k * SHOULDER.gap - s * 6 }, l = dist(t.pos, to), old = { ...t.pos };
    if (l > BESIDE.r * 1.8) { p.uids = p.uids.filter((q) => q !== id); return; } if (l > 1) slide(t, Math.atan2(to.y - t.pos.y, to.x - t.pos.x), Math.min(l, (SHOULDER.speed + 130) * dt)); t.facing = t.turretAngle = p.dir; t.vel = { x: (t.pos.x - old.x) / dt, y: (t.pos.y - old.y) / dt };
  });
}

/** 물리 한 번마다 */
export function tickRow(a: ArenaState, dt: number): void {
  const b = a.b, now = b.time;
  for (const h of a.heroes) {
    if (h.def.key !== 'dor') continue; const u = bodyOf(a, h), w = h.row; if (!u) { w.n = 0; continue; } const n = beside(a, h, u).length; if (n !== w.n) { w.n = n; w.at = now; }
    if (n < BESIDE.mend) { w.next = now + BESIDE.every; continue; } if (!due(a, w.next)) continue; w.next = now + BESIDE.every; if (u.hp < u.stats.maxHp) { fill(a, u, u.stats.maxHp * BESIDE.heal); w.fed = now; }
  }
  if (!a.rows.length) return;
  for (const p of by([...a.rows])) {
    if (p.gone) continue; const h = a.heroes[p.hero], u = bodyOf(a, h), from: HitFrom = { hero: h.id, uid: h.uid };
    switch (p.kind) {
      case 'stomp': {
        if (u) p.pos = { ...u.pos }; if (!due(a, p.at)) { if (!u || stunned(a, u)) p.gone = now; break; } const men = u ? beside(a, h, u) : []; p.uids = men.map((t) => t.uid); p.n = men.length; p.gone = p.hitAt = now;
        blast(a, p.side, p.pos, p.r, p.dmg * (1 + stompUp(p.n)), from, (t) => slow(a, t, STOMP.slow, STOMP.slowFor)); jolt(a, h, 0.45, 0.14); sound(b, 'boomSmall', p.pos); break;
      }
      case 'march': marchStep(a, h, u, p, dt); break;
      case 'furrow': {
        for (const t of b.units) if (t.lofted && !aloft(a, t) && p.uids.includes(t.uid)) t.lofted = undefined; // 내려왔다
        if (!due(a, p.at)) { if (!u || stunned(a, u)) p.gone = now; break; } if (due(a, p.until)) { p.gone = now; break; } if (!p.n) { p.n = 1; p.hitAt = now; jolt(a, h, 0.4, 0.14); sound(b, 'boomSmall', ahead(p.pos, p.dir, p.r / 2)); }
        const to = ahead(p.pos, p.dir, Math.max(1, furrowAt(a, p)));
        for (const t of [...preyOf(a, p.side)]) {
          if (t.hp <= 0 || guarded(a, t) || segD2(t.pos, p.pos, to) > (p.half + t.radius) ** 2) continue;
          if (now < p.at + p.r / FURROW.fly + 0.06 && !p.uids.includes(t.uid)) { p.uids.push(t.uid); hurt(a, t, p.dmg, from); if (t.hp > 0) loft(a, t, FURROW.up); } // 솟는 순간에만 맞는다. 뒤늦게 밟은 적은 느려지기만 한다
          if (t.hp > 0) slow(a, t, FURROW.slow, FURROW.slowFor);
        } break;
      }
      case 'gate': {
        if (!due(a, p.at)) { if (!u) p.gone = now; break; } const walked = Math.min(p.far, (now - p.at + dt) * WALKGATE.far / WALKGATE.sec), step = walked - p.run; p.run = walked; p.pos = ahead(p.from, p.dir, walked); if (!p.n) { p.n = 1; jolt(a, h, 0.5, 0.3); sound(b, 'boomSmall', p.pos); }
        if (step > 0) shove(a, p, WALKGATE.front, step); if (!due(a, p.until)) break;
        p.gone = p.hitAt = now; blast(a, p.side, ahead(p.pos, p.dir, WALKGATE.front), p.r, p.dmg, from, (t) => stun(a, t, WALKGATE.stun)); jolt(a, h, 0.9, 0.5); sound(b, 'boomBig', p.pos); break;
      }
    }
  }
  a.rows = a.rows.filter((p) => !p.gone || now < p.gone + FADE);
}
/** 띄우기: 묶인 동안만 떠 있다. 묶이지 않는 몸은 뜨지도 않는다 */
function loft(a: ArenaState, t: UnitState, sec: number): void {
  stun(a, t, sec); if (!stunned(a, t) || !shiftable(a, t)) return; const now = a.b.time; t.lofted = { from: aloft(a, t) ? t.lofted!.from : now, until: Math.min(t.slowUntil, now + sec * 1.5) };
}
/** 이름표에 붙는 글 */
export function rowWord(a: ArenaState, u: UnitState): string { const i = a.info.get(u.uid), h = i && i.hero !== null ? a.heroes[i.hero] : null; return !h || h.def.key !== 'dor' ? '' : marchOf(a, h) ? '어깨 맞대기' : h.row.n >= BESIDE.mend ? '줄 맞춤' : ''; }
/** 줄에 선 병사가 덜 입는 피해의 몫 */
export const menCut = (a: ArenaState, u: UnitState): number => (inLine(a, u) ? SHOULDER.cut : 0);
