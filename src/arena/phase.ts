/**
 * 야누의 두 층, 아이언클레드의 공성 모드, 미로의 덫과 접힌 저편.
 * 층·공성 모드·돌아갈 자리는 영웅(HeroSt)에, 다른 차원에 가 있는 때(awayUntil)는 몸(UnitInfo)에, 덫은 판(a.traps)에 적는다.
 * 그림은 phasefx.ts.
 */
import { powLv } from './heroes';
import { art, by, enter, acts, doing } from './diary';
import { ease, vigor } from './grade';
import { emit, sound } from '../engine/fx';
import { STEP } from '../engine/simulation';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { cue } from './audio';
import { CORE_POS } from './map';
import { eyeRange } from './muster';
import { drag, mend, push } from './moves';
import {
  blast, bodyOf, d2, guarded, heal, heroOf, hurt, kindOf, leap, preyOf, refreshHero, stun,
  type ArenaState, type HeroSt,
} from './rules';

/** 야누: 빛의 층(공격력·방어력)과 그늘의 층(사거리). heal 은 층을 바꿀 때 되찾는, 잃은 체력의 몫, burst 는 파열이 닿는 거리 */
export const LAYER = { atk: 0.12, armor: 16, range: 215, burst: 120, heal: 0.1, slow: 0.35, slowFor: 1.2, spear: 1.25 };
/** 두 세계의 행군: 남는 시간 · 공격력 · 다른 몸이 한 번 더 때리는 몫과 늦는 때 */
export const MARCH = { sec: 8, atk: 0.15, twin: 0.5, late: 0.18 };
export const REFUGE = { sec: 1.2, heal: 0.12 };
/** 공성 모드: 남는 시간 · 사거리 · 공격력 · 방어력 · 일제 사격이 세지는 정도. doctrine 은 건물에 주는 피해 */
export const SIEGE = { sec: 10, range: 0.4, atk: 0.18, armor: 20, volley: 1.25, doctrine: 0.2 };
export const REPAIR = { heal: 0.09, flat: 70, up: 14 };
/** 덫: 한 번에 놓는 수 · 열려 있는 시간 · 자리 잡는 데 걸리는 시간 · 굴러 나오는 거리 · 어지러운 시간 · 적의 눈에 희미하게 띄는 거리 */
export const TRAP = { max: 3, sec: 45, arm: 0.6, throw: 230, daze: 0.9, near: 130 };
export const REWOUND = { back: 2.5, daze: 0.7, root: 1, late: 0.35 };
export const FOLD = { sec: 3, wait: 0.5 };
export const BEYOND = { sec: 2.2, share: 0.18, daze: 0.8, late: 0.45 };
/** 틈새 걸음: 다시 차는 시간 */
export const SLIP = 8;

export interface Trap { id: number; hero: number; side: Side; pos: Vec2; r: number; dmg: number; at: number; until: number; /** diary.ts */ art?: number }

/** 다른 차원에 가 있나: 맞지도 때리지도 않는다 */
export const away = (a: ArenaState, u: UnitState): boolean => a.b.time < (a.info.get(u.uid)?.awayUntil ?? 0);
export const marching = (a: ArenaState, h: HeroSt): boolean => a.b.time < h.marchUntil;
export const sieged = (a: ArenaState, h: HeroSt): boolean => a.b.time < h.siegeUntil;
/** 지금 멀리서 쏘는 몸인가 (야누는 층에 따라 다르다) */
export const shooting = (a: ArenaState, h: HeroSt): boolean => h.def.key === 'janu' ? h.shade || marching(a, h) : !h.def.melee;

/** 층과 공성 모드가 보태는 능력 */
export const phaseAtk = (h: HeroSt, now: number): number =>
  h.def.key === 'janu' ? (!h.shade || now < h.marchUntil ? LAYER.atk : 0) + (now < h.marchUntil ? MARCH.atk : 0) : now < h.siegeUntil ? SIEGE.atk : 0;
export const phaseArmor = (h: HeroSt, now: number): number =>
  h.def.key === 'janu' ? (!h.shade || now < h.marchUntil ? LAYER.armor : 0) : now < h.siegeUntil ? SIEGE.armor : 0;
export const rangeOf = (h: HeroSt, now: number): number =>
  h.def.key === 'janu' ? (h.shade || now < h.marchUntil ? LAYER.range : h.def.range) : h.def.range * (now < h.siegeUntil ? 1 + SIEGE.range : 1) * eyeRange(h);

/* ───────────── 야누 ───────────── */

/** 층 바꾸기: 쉬던 몸이 나선다 */
export function swapLayer(a: ArenaState, h: HeroSt, u: UnitState, r: number, D: number): void {
  h.shade = !h.shade; h.layerAt = a.b.time; refreshHero(a, h);
  mend(a, u, (u.stats.maxHp - u.hp) * LAYER.heal, h.def.color);
  blast(a, u.side, u.pos, r, D, { hero: h.id, uid: u.uid });
  const c = h.shade ? '#ff6ad5' : '#7fe9ff';
  emit(a.b, 'ring', u.pos, c, { life: 0.45, size: r * 2 }); emit(a.b, 'flash', u.pos, c, { life: 0.2, size: r }); emit(a.b, 'spark', u.pos, c, { count: 10, speed: 200, life: 0.4, size: 2.4 });
}
export function refuge(a: ArenaState, h: HeroSt, u: UnitState): void {
  a.info.get(u.uid)!.awayUntil = h.mendUntil = a.b.time + REFUGE.sec * vigor();
  emit(a.b, 'ring', u.pos, '#d6f6ff', { life: 0.5, size: 80 });
}

/* ───────────── 아이언클레드 ───────────── */

export function setSiege(a: ArenaState, h: HeroSt, u: UnitState, on: boolean): void {
  h.siegeUntil = on ? a.b.time + SIEGE.sec * vigor() : 0; h.layerAt = a.b.time; refreshHero(a, h);
  emit(a.b, 'smoke', u.pos, '#b9a88c', { count: on ? 8 : 4, speed: 70, life: 0.8, size: 11 });
  if (on) emit(a.b, 'ring', u.pos, h.def.color, { life: 0.5, size: 70 });
}
/** 긴급 수리 장: 곁의 우리 영웅을 고친다 */
export function repair(a: ArenaState, h: HeroSt, u: UnitState, r: number, mul: number): number {
  let n = 0;
  for (const o of a.heroes) {
    const v = o.side === h.side ? bodyOf(a, o) : null; if (!v || v.hp <= 0 || d2(v.pos, u.pos) > r * r) continue;
    mend(a, v, (REPAIR.flat + REPAIR.up * powLv(h)) * ease(h) * mul + v.stats.maxHp * REPAIR.heal, '#8dffb0'); n++;
  }
  emit(a.b, 'ring', u.pos, '#8dffb0', { life: 0.7, size: r * 2 });
  return n;
}

/* ───────────── 미로 ───────────── */

export function layTrap(a: ArenaState, h: HeroSt, at: Vec2, r: number, D: number): Trap {
  const mine = a.traps.filter((t) => t.hero === h.id).sort((p, q) => p.at - q.at);
  if (mine.length >= TRAP.max) a.traps = a.traps.filter((t) => t !== mine[0]);
  const t: Trap = { id: a.b.nextId++, art: art(), hero: h.id, side: h.side, pos: { ...at }, r, dmg: D, at: a.b.time, until: a.b.time + TRAP.sec };
  a.traps.push(t); return t;
}
/** 덫에 걸린 적 영웅은 미로의 본진 쪽으로 굴러 나온다 */
function snap(a: ArenaState, t: Trap, u: UnitState): void {
  const h = a.heroes[t.hero], c = CORE_POS[t.side], l = Math.hypot(c.x - u.pos.x, c.y - u.pos.y) || 1, from = { ...u.pos };
  t.until = 0;
  hurt(a, u, t.dmg, { hero: h.id, uid: h.uid });
  emit(a.b, 'ring', from, h.def.color, { life: 0.4, size: t.r * 2.4 }); sound(a.b, 'thrust', from); cue(a, 'trap', from, h.me || !!heroOf(a, u)?.me);
  if (u.hp <= 0) return;
  push(a, u, { x: u.pos.x - (c.x - u.pos.x) / l, y: u.pos.y - (c.y - u.pos.y) / l }, TRAP.throw);
  stun(a, u, TRAP.daze); emit(a.b, 'flash', u.pos, h.def.color, { life: 0.25, size: 70 });
}
/** 되돌리기: 적 영웅은 조금 전에 있던 자리로, 다른 적은 그 자리에 묶는다 */
export function sendBack(a: ArenaState, h: HeroSt, at: Vec2, r: number, D: number): void {
  blast(a, h.side, at, r, D, { hero: h.id, uid: h.uid }, (t) => {
    const o = heroOf(a, t), was = o ? o.past.find((q) => q.at >= a.b.time - REWOUND.back) : null;
    if (!o || !was) { stun(a, t, REWOUND.root); return; }
    if (guarded(a, t)) return;
    emit(a.b, 'ring', t.pos, h.def.color, { life: 0.4, size: 60 }); drag(a, t, was); stun(a, t, REWOUND.daze); emit(a.b, 'ring', t.pos, h.def.color, { life: 0.5, size: 60 });
  });
  emit(a.b, 'flash', at, h.def.color, { life: 0.3, size: r * 1.6 });
}
/** 접힌 길: 건너가거나, 떠난 자리로 돌아온다 */
export function foldTo(a: ArenaState, h: HeroSt, u: UnitState, to: Vec2, r: number, D: number): void {
  const back = h.fold && a.b.time < h.fold.until ? h.fold : null, from = { ...u.pos }, full = h.cds[2];
  emit(a.b, 'ring', from, h.def.color, { life: 0.4, size: 70 });
  if (back) { u.pos = { x: back.x, y: back.y }; u.leapFrom = from; u.leapAt = a.b.time; h.cds[2] = Math.max(1, back.cd - (a.b.time - back.at)); h.fold = null; sound(a.b, 'thrust', from); }
  else {
    const at = leap(a, u, to); blast(a, u.side, at, r, D, { hero: h.id, uid: u.uid });
    h.fold = { x: from.x, y: from.y, at: a.b.time, until: a.b.time + FOLD.sec, cd: full }; h.cds[2] = FOLD.wait;
  }
  emit(a.b, 'ring', u.pos, h.def.color, { life: 0.45, size: r * 2 });
}
/** 접힌 저편: 자리의 적을 다른 차원으로 보낸다. 건물·식물·허물은 남는다 */
export function sendAway(a: ArenaState, h: HeroSt, at: Vec2, r: number, D: number): UnitState[] {
  const out: UnitState[] = [];
  for (const t of [...preyOf(a, h.side)]) {
    const k = kindOf(a, t); if (k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || guarded(a, t) || d2(t.pos, at) > (r + t.radius) ** 2) continue;
    stun(a, t, BEYOND.sec); const i = a.info.get(t.uid)!; i.awayUntil = a.b.time + BEYOND.sec; i.sent = { hero: h.id, dmg: D, art: art() }; out.push(t);
  }
  return out;
}

/** 물리 한 번마다: 끝난 층과 공성 모드, 피신의 회복, 덫, 돌아오는 적 */
export function tickPhase(a: ArenaState): void {
  const now = a.b.time;
  for (const h of acts(a.heroes)) {
    if (h.def.key !== 'janu' && h.def.key !== 'ironclad' && h.def.key !== 'miro') continue;
    const u = bodyOf(a, h);
    if (h.marchUntil && now >= h.marchUntil) { h.marchUntil = 0; refreshHero(a, h); }
    if (h.siegeUntil && now >= h.siegeUntil) { if (u) setSiege(a, h, u, false); else h.siegeUntil = 0; }
    if (u && now < h.mendUntil) heal(a, u, u.stats.maxHp * REFUGE.heal / REFUGE.sec * STEP);
    if (h.fold && now >= h.fold.until) { h.cds[2] = Math.max(h.cds[2], h.fold.cd - FOLD.sec); h.fold = null; }
  }
  if (a.traps.length) {
    for (const t of by(a.traps)) {
      if (now < t.at + TRAP.arm) continue;
      for (const o of a.heroes) { const u = o.side !== t.side ? bodyOf(a, o) : null; if (u && u.hp > 0 && !guarded(a, u) && d2(u.pos, t.pos) < (t.r + u.radius) ** 2) { snap(a, t, u); break; } }
    }
    a.traps = a.traps.filter((t) => now < t.until);
  }
  if (!a.heroes.some((h) => h.def.key === 'miro')) return;
  for (const u of [...a.b.units]) {
    const i = a.info.get(u.uid), s = i?.sent; if (!i || !s || away(a, u)) continue;
    i.sent = undefined; i.awayUntil = undefined; if (u.hp <= 0) continue;
    const h = a.heroes[s.hero], share = i.kind === 'hero' ? u.stats.maxHp * BEYOND.share * (100 + i.armor) / 100 : 0;
    emit(a.b, 'ring', u.pos, h.def.color, { life: 0.45, size: 70 });
    enter(s.art); hurt(a, u, s.dmg + share, { hero: h.id, uid: h.uid }); enter(); if (u.hp > 0) { u.slowUntil = 0; doing(h.id, () => stun(a, u, BEYOND.daze)); }
  }
}
