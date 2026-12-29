/**
 * 칼릭스의 규칙.
 * 「적 익히기」: 적 영웅마다 기록이 여덟 줄까지 쌓인다. 그 적이 가까이에서 스킬을 쓰거나 칼릭스와 치고받으면 한 줄씩 는다. 다 적은 적이 「익힌 적」이다.
 * 익힌 적에게는 칼릭스가 주는 피해가 늘고 받는 피해가 준다. 스킬 셋과 궁극기도 익힌 적에게만 한 가지씩 더 한다. 칼릭스가 쓰러지면 적마다 기록이 반으로 준다.
 * 땅에 남거나 곧 일어날 것은 a.annals 에, 기록은 영웅(h.annal)에 적는다. 주사위는 쓰지 않는다. 그림은 annalfx.ts.
 */
import { art, by } from './diary';
import { vigor } from './grade';
import { sound } from '../engine/fx';
import { STEP } from '../engine/simulation';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { cue } from './audio';
import type { ArenaSkill } from './heroes';
import { segD2 } from './ground';
import { root } from './links';
import { blast, bodyOf, d2, dist, guarded, heroOf, hurt, inSky, pop, preyOf, seen, slow, stun, unitOf, type ArenaState, type HeroSt, type HitFrom, type UnitInfo } from './rules';

/** 적 익히기: 다 적은 줄 수 · 스킬을 알아보는 거리 · 스킬 한 번과 궁극기의 줄 · 치고받을 때 한 줄이 느는 사이 · 스킬 한 줄이 느는 사이 · 익힌 적에게 더 주는 피해와 덜 받는 피해 */
export const LEARN = { full: 8, sight: 480, art: 1, ult: 2, every: 1.6, gap: 0.8, more: 0.15, less: 0.12 };
/** 탁본: 떨어지기까지 · 느려짐 · 익힌 적을 붙드는 시간 */
export const SLAB = { late: 0.5, slow: 0.3, slowFor: 1.5, hold: 0.9 };
/** 주석: 날아가는 빠르기 · 굵기의 절반 · 붙어 있는 시간 · 그 적이 덜 주는 피해 / 익힌 적이 스킬을 쓰면: 죄는 몫 · 묶는 시간 */
export const MEMO = { fly: 760, wide: 24, sec: 4.5, weak: 0.2, more: 0.7, stun: 0.7 };
/** 옛 기록: 도는 시간 · 돌판의 수 · 둘레 · 덜 받는 피해 · 한 적이 돌판을 깨는 사이 */
export const SHELF = { sec: 5, n: 6, r: 190, cut: 0.25, gap: 0.35 };
/** 천 년의 기록: 펼쳐지기까지 · 펼쳐 둔 시간 · 닿은 적의 줄 · 빛기둥이 노리는 거리 · 자리가 정해지고 떨어지기까지 · 기둥의 둘레 · 느려짐 */
export const TOME = { late: 0.7, sec: 5, lines: 3, far: 900, aim: 0.7, r: 110, slow: 0.4, slowFor: 1.2 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.2;

export type AnnalKind = 'slab' | 'memo' | 'band' | 'shelf' | 'tome' | 'ray';
export interface Annal {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: AnnalKind; hero: number; side: Side; pos: Vec2; /** 날아가는 띠의 지금 자리 */ to: Vec2; r: number; dmg: number; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 깨진 돌판의 수 · 일으킨 횟수 */ n: number; /** 끝났거나 치워진 때 */ gone: number;
  /** 띠가 감긴 몸, 빛기둥이 노린 몸 */ uid: number | null;
  /** 마지막으로 맞거나 깨진 때 (그림만) */ hitAt: number;
  /** 영웅마다 돌판을 마지막으로 깬 때 */ broke: number[];
}
export interface HeroAnnal {
  /** 영웅 번호마다 적은 줄 */ lines: number[]; /** 마지막으로 치고받아 는 때 */ met: number[]; /** 마지막으로 스킬을 알아본 때 */ saw: number[]; /** 마지막으로 줄이 는 때 (그림만) */ at: number[]; /** 다 익힌 때 (그림만, 0 = 아직) */ full: number[];
}
const six = (v: number): number[] => Array<number>(6).fill(v);
export const newAnnal = (): HeroAnnal => ({ lines: six(0), met: six(-9), saw: six(-9), at: six(-9), full: six(0) });
export const ANNALS: ReadonlySet<string> = new Set(['rubbing', 'annotate', 'oldslabs', 'thousandyears']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
export const kept = (a: ArenaState, p: Annal): boolean => !p.gone && a.b.time < p.until;
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
const ahead = (p: Vec2, dir: number, l: number): Vec2 => ({ x: p.x + Math.cos(dir) * l, y: p.y + Math.sin(dir) * l });
const isScribe = (h: HeroSt): boolean => h.def.key === 'calix';
const make = (a: ArenaState, h: HeroSt, kind: AnnalKind, pos: Vec2, r: number, dmg: number, dir: number, late: number, sec: number): Annal => {
  const now = a.b.time, e: Annal = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, to: { ...pos }, r, dmg, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, uid: null, hitAt: -9, broke: six(-9) };
  a.annals.push(e); return e;
};

/* ───────────── 적 익히기 ───────────── */

/** 칼릭스 h 가 적 영웅 o 를 다 익혔나 */
export const learned = (h: HeroSt, o: HeroSt): boolean => isScribe(h) && h.side !== o.side && h.annal.lines[o.id] >= LEARN.full;
/** 그 편의 칼릭스 */
export const scribeOf = (a: ArenaState, side: Side): HeroSt | null => a.heroes.find((h) => h.side === side && isScribe(h)) ?? null;
/** 그 편이 지금 하늘에 펼쳐 둔 기록 */
export const tomeOf = (a: ArenaState, side: Side): Annal | null => a.annals.find((p) => p.kind === 'tome' && p.side === side && kept(a, p) && a.b.time >= p.at) ?? null;
/** 줄을 적는다 */
export function jot(a: ArenaState, h: HeroSt, o: HeroSt, n: number): void {
  if (!isScribe(h) || h.side === o.side || h.uid === null) return; const A = h.annal, was = A.lines[o.id]; if (was >= LEARN.full) return;
  A.lines[o.id] = Math.min(LEARN.full, was + n); A.at[o.id] = a.b.time; if (A.lines[o.id] < LEARN.full) return;
  A.full[o.id] = a.b.time; if (!h.me) return; const u = bodyOf(a, o); cue(a, 'levelUp', undefined, true); if (u) pop(a, u.pos, '다 익혔다', 'note', true);
}
/** 누가 스킬을 썼다: 가까이서 본 적 칼릭스가 적고, 주석이 붙은 적이면 띠가 죈다 (rules.ts 의 castNow 가 부른다) */
export function witness(a: ArenaState, o: HeroSt, i: number): void {
  const u = bodyOf(a, o), now = a.b.time; if (!u) return;
  for (const h of a.heroes) {
    if (h.side === o.side || !isScribe(h)) continue; const c = bodyOf(a, h); if (!c) continue;
    for (const p of a.annals) if (p.kind === 'band' && p.hero === h.id && p.uid === u.uid && kept(a, p) && !p.n && learned(h, o)) p.n = 1; // 죄는 일은 tickAnnal 이 제 차례에 한다
    if (now - h.annal.saw[o.id] < LEARN.gap || d2(c.pos, u.pos) > LEARN.sight ** 2 || !seen(a, h.side, u)) continue; h.annal.saw[o.id] = now; jot(a, h, o, i === 3 ? LEARN.ult : LEARN.art);
  }
}
/** 옛 기록이 이 몸을 감싸고 있나 */
const shelfOver = (a: ArenaState, who: HeroSt, t: UnitState): Annal | null => a.annals.find((p) => p.kind === 'shelf' && p.side === who.side && kept(a, p) && d2(t.pos, p.pos) <= (p.r + t.radius) ** 2) ?? null;
/** 피해가 들어갔다: 치고받은 적을 적고, 돌판이 하나 깨진다 (rules.ts 의 hurt 가 부른다) */
export function traded(a: ArenaState, src: HeroSt | null, who: HeroSt | null, t: UnitState): void {
  if (!src || !who || src.side === who.side) return; const now = a.b.time;
  for (const [h, o] of [[src, who], [who, src]] as const) if (isScribe(h) && now - h.annal.met[o.id] >= LEARN.every) { h.annal.met[o.id] = now; jot(a, h, o, 1); }
  if (!a.annals.length) return; const p = shelfOver(a, who, t), h = p && a.heroes[p.hero]; if (!p || !h || learned(h, src) || now - p.broke[src.id] < SHELF.gap) return;
  p.broke[src.id] = p.hitAt = now; p.n++; jot(a, h, src, 1); cue(a, 'spark', t.pos, h.me); if (p.n >= SHELF.n) p.gone = now;
}
/** 피해의 배수: 익힌 적에게 더 주고 덜 받는다 · 주석이 붙은 적은 덜 준다 · 옛 기록이 막는다. 하늘에 기록이 펼쳐진 동안은 우리 영웅 모두가 칼릭스처럼 싸운다 */
export function knownMul(a: ArenaState, src: HeroSt, who: HeroSt | null, t: UnitState): number {
  if (!who || src.side === who.side) return 1; let k = 1; const c = isScribe(src) ? src : tomeOf(a, src.side) ? scribeOf(a, src.side) : null, g = isScribe(who) ? who : tomeOf(a, who.side) ? scribeOf(a, who.side) : null;
  if (c && learned(c, who)) k *= 1 + LEARN.more; if (g && learned(g, src)) k *= 1 - LEARN.less;
  if (a.annals.length) { if (bandOn(a, src.uid)) k *= 1 - MEMO.weak; if (shelfOver(a, who, t)) k *= 1 - SHELF.cut; }
  return k;
}
/** 그 몸에 감긴 주석 */
export const bandOn = (a: ArenaState, uid: number | null): Annal | null => (uid === null ? null : a.annals.find((p) => p.kind === 'band' && p.uid === uid && kept(a, p)) ?? null);
/** 펼친 기록이 어디서든 드러내는 적인가 */
export const bookSees = (a: ArenaState, side: Side, i: UnitInfo): boolean => { if (!a.annals.length || i.hero === null || !tomeOf(a, side)) return false; const c = scribeOf(a, side); return !!c && learned(c, a.heroes[i.hero]); };

/* ───────────── 스킬 ───────────── */

export function useAnnal(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number): void {
  const now = a.b.time;
  switch (sk.id) {
    case 'rubbing': make(a, h, 'slab', p, sk.size, D, dir, SLAB.late, 0.05); h.holdUntil = Math.max(h.holdUntil, now + 0.35); return;
    case 'annotate': make(a, h, 'memo', u.pos, sk.range, D, dir, 0.12, sk.range / MEMO.fly); return;
    case 'oldslabs': for (const o of a.annals) if (o.kind === 'shelf' && o.hero === h.id && kept(a, o)) o.gone = now; make(a, h, 'shelf', u.pos, sk.size, 0, dir, 0, SHELF.sec * vigor()); return;
    case 'thousandyears': make(a, h, 'tome', u.pos, sk.size, D, dir, TOME.late, TOME.sec); h.holdUntil = Math.max(h.holdUntil, now + TOME.late); return;
  }
}
/** 쓰러지면 돌던 돌판과 펼친 기록이 닫히고, 적마다 기록이 반으로 준다 */
export function clearAnnal(a: ArenaState, h: HeroSt): void {
  const now = a.b.time; for (const p of a.annals) if (p.hero === h.id && kept(a, p) && (p.kind === 'shelf' || p.kind === 'tome' || p.kind === 'slab' && !p.n)) p.gone = now;
  if (h.uid !== null) for (const p of a.annals) if (p.kind === 'band' && p.uid === h.uid && kept(a, p)) p.gone = now; if (!isScribe(h)) return; const A = h.annal; A.lines = A.lines.map((n) => Math.floor(n / 2)); A.full = six(0);
}
/** 연습 판: 적을 모두 익히거나 잊는다 */
export function studyAll(a: ArenaState, h: HeroSt, on: boolean): void { h.annal = newAnnal(); if (on) for (const o of a.heroes) if (o.side !== h.side) { h.annal.lines[o.id] = LEARN.full; h.annal.full[o.id] = a.b.time; } }

/** 물리 한 번마다 */
export function tickAnnal(a: ArenaState): void {
  if (!a.annals.length) return; const b = a.b, now = b.time;
  for (const p of by([...a.annals])) {
    if (p.gone) continue; const h = a.heroes[p.hero], from: HitFrom = { hero: h.id, uid: h.uid }, u = bodyOf(a, h);
    switch (p.kind) {
      case 'slab': {
        if (!due(a, p.at)) { if (!u) p.gone = now; break; } p.n = 1; p.gone = p.hitAt = now;
        blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => { slow(a, t, SLAB.slow, SLAB.slowFor); const o = heroOf(a, t); if (!o) return; if (learned(h, o)) root(a, t, SLAB.hold); else jot(a, h, o, 1); }); jolt(a, h, 0.5, 0.15); sound(b, 'boomSmall', p.pos); break;
      }
      case 'memo': {
        if (!due(a, p.at)) { if (u) p.pos = p.to = { ...u.pos }; break; } const was = { ...p.to }; p.to = ahead(p.pos, p.dir, Math.min(p.r, (now - p.at + STEP) * MEMO.fly));
        const t = [...preyOf(a, p.side)].filter((e) => heroOf(a, e) && e.hp > 0 && !guarded(a, e) && !inSky(a, e) && segD2(e.pos, was, p.to) <= (MEMO.wide + e.radius) ** 2).sort((m, n) => d2(m.pos, p.pos) - d2(n.pos, p.pos))[0];
        if (!t) { if (due(a, p.until)) p.gone = now; break; } p.gone = p.hitAt = now; hurt(a, t, p.dmg, from); if (t.hp <= 0) break;
        for (const o of a.annals) if (o.kind === 'band' && o.uid === t.uid && o.hero === h.id && kept(a, o)) o.gone = now; const e = make(a, h, 'band', t.pos, t.radius + 14, p.dmg * MEMO.more, p.dir, 0, MEMO.sec * vigor()); e.uid = t.uid; cue(a, 'spark', t.pos, h.me); break;
      }
      case 'band': {
        const t = p.uid !== null ? unitOf(a, p.uid) : null; if (!t || t.hp <= 0) { p.gone = now; break; } p.pos = { ...t.pos };
        if (p.n) { p.gone = p.hitAt = now; hurt(a, t, p.dmg, from); if (t.hp > 0) stun(a, t, MEMO.stun); jolt(a, h, 0.35, 0.1); sound(b, 'hit', t.pos); } else if (due(a, p.until)) p.gone = now; break;
      }
      case 'shelf': if (!u || due(a, p.until)) p.gone = now; else p.pos = { ...u.pos }; break;
      case 'tome': {
        if (!u) { p.gone = now; break; } p.pos = { ...u.pos }; if (!due(a, p.at)) break;
        if (!p.n) { p.n = 1; p.hitAt = now; for (const t of [...preyOf(a, p.side)]) { const o = heroOf(a, t); if (o && dist(t.pos, u.pos) <= p.r + t.radius) jot(a, h, o, TOME.lines); } jolt(a, h, 0.5, 0.3); sound(b, 'boomSmall', u.pos); }
        // 책장을 덮는다: 익힌 적이 선 자리마다 빛기둥이 떨어진다. 자리는 미리 정해지니 걸어 나올 수 있다
        if (p.n === 1 && due(a, p.until - TOME.aim)) { p.n = 2; for (const o of a.heroes) { const t = o.side !== p.side ? bodyOf(a, o) : null; if (t && learned(h, o) && dist(t.pos, u.pos) <= TOME.far) make(a, h, 'ray', t.pos, TOME.r, p.dmg, p.dir, TOME.aim, 0.05).uid = t.uid; } }
        if (due(a, p.until)) p.gone = now; break;
      }
      case 'ray': if (!due(a, p.at)) break; { // 기둥이 겹친 자리에 서 있어도 한 번만 다친다
        const same = a.annals.filter((o) => o.kind === 'ray' && o.hero === p.hero && o.born === p.born && o.id < p.id), inside = (o: Annal, t: UnitState) => d2(t.pos, o.pos) <= (o.r + t.radius) ** 2; p.n = 1; p.gone = p.hitAt = now;
        for (const t of [...preyOf(a, p.side)]) if (inside(p, t) && !same.some((o) => inside(o, t))) { hurt(a, t, p.dmg, from); if (t.hp > 0) slow(a, t, TOME.slow, TOME.slowFor); }
        jolt(a, h, 0.8, 0.4); sound(b, 'boomBig', p.pos); break;
      }
    }
  }
  a.annals = a.annals.filter((p) => !p.gone || now < p.gone + FADE);
}
/** 이름표에 붙는 글 */
export function annalWord(a: ArenaState, u: UnitState): string {
  const o = heroOf(a, u), l: string[] = []; if (!o) return ''; const c = scribeOf(a, o.side === 'player' ? 'enemy' : 'player'); if (c && learned(c, o)) l.push('익힘'); if (bandOn(a, u.uid)) l.push('주석'); return l.join(' · ');
}
