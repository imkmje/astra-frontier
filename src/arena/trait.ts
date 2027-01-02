/**
 * 병과의 힘 (숫자와 글은 classes.ts).
 * 선봉은 한동안 떨어져 있다가 적 영웅을 치면 보호막을 두르고, 방벽은 체력이 적은 우리 영웅의 피해를 나눠 받고, 추격은 약해진 적에게 달려가고,
 * 사격은 맞힌 만큼 다음 공격을 벼리고, 제압은 묶인 적에게 표식을 남기고, 지원은 스킬로 도운 우리 영웅을 빠르게 한다.
 * 영웅에 적는 것은 h.trait, 적의 몸에 남는 것은 UnitInfo.snare 다. 주사위는 쓰지 않는다.
 */
import { powLv } from './heroes';
import { emit } from '../engine/fx';
import { CLASS_RULE } from './classes';
import { art, hand, noteHit } from './diary';
import { cue } from './audio';
import { giftMul } from './gear';
import { cocoonOf } from './links';
import { bodyOf, boost, held, hurt, kindOf, seen, unitOf, type ArenaState, type HeroSt, type HitFrom, type UnitInfo } from './rules';
import type { UnitState, Vec2 } from '../engine/types';

const R = CLASS_RULE, d2 = (p: Vec2, q: Vec2): number => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;

export interface HeroTrait {
  /** 사격: 모은 눈금 · 스킬이 맞은 것을 다음에 셀 때 · 벼린 스킬이 이어지는 끝 때 · 벼린 공격이 맞은 때 */ pips: number; pipAt: number; boomUntil: number; boomAt: number;
  /** 방벽: 마지막으로 대신 받은 때와 그 우리 영웅 (그림만) */ bearAt: number; bearTo: number;
  /** 추격: 마지막으로 대기 시간을 줄인 때 (그림만) */ refundAt: number;
}
export const newTrait = (): HeroTrait => ({ pips: 0, pipAt: 0, boomUntil: 0, boomAt: -9, bearAt: -9, bearTo: -1, refundAt: -9 });
/** 제압의 표식: 남긴 영웅 · 남긴 때 · 사라지는 때 */
export interface Snare { hero: number; at: number; until: number }

/** 병과의 힘이 먹히는 과녁인가: 건물과 자라는 것, 허물은 아니다 */
const flesh = (a: ArenaState, u: UnitState): boolean => { const k = kindOf(a, u); return k !== 'tower' && k !== 'core' && k !== 'plant' && k !== 'husk' && k !== 'decor'; };

/** 사격: 눈금을 세고, 네 눈금이 찬 뒤 적 영웅이나 괴수를 맞히면 그 한 번이 세진다. 곱할 몫을 돌려준다 */
export function aimed(a: ArenaState, src: HeroSt, t: UnitState, from: HitFrom): number {
  if (src.def.cls !== 'marksman' || from.burn || from.echo || from.sear || from.steam || from.extra || !flesh(a, t)) return 1;
  const M = R.marksman, S = src.trait, now = a.b.time, k = kindOf(a, t);
  if (!from.basic && now < S.boomUntil) return 1 + M.art;
  if (S.pips >= M.hits && (k === 'hero' || k === 'beast')) {
    S.pips = 0; S.boomAt = now; if (!from.basic) { S.boomUntil = now + 0.2; S.pipAt = now + M.gap; }
    emit(a.b, 'flash', t.pos, src.def.color, { life: 0.16, size: 60 }); return 1 + (from.basic ? M.basic : M.art);
  }
  if (from.basic) S.pips = Math.min(M.hits, S.pips + 1); else if (now >= S.pipAt) { S.pips = Math.min(M.hits, S.pips + 1); S.pipAt = now + M.gap; }
  return 1;
}

/** 방벽: 체력이 적은 우리 영웅이 입을 피해를 나눠 받는다. 남은 피해를 돌려준다 */
export function borne(a: ArenaState, who: HeroSt, t: UnitState, dmg: number, src: HeroSt | null, from: HitFrom): number {
  const B = R.bulwark; if (dmg <= 0 || t.hp - dmg > t.stats.maxHp * B.below) return dmg;
  for (const q of a.heroes) {
    if (q === who || q.side !== who.side || q.def.cls !== 'bulwark') continue;
    const u = bodyOf(a, q); if (!u || u.hp < u.stats.maxHp * B.keep || d2(u.pos, t.pos) > B.r ** 2) continue;
    const part = Math.min(dmg * B.bear, u.hp - 1); u.hp -= part; u.hitFlash = 0.08; u.hurtAt = a.b.time;
    q.taken += part; q.lastHurt = a.b.time; q.recallAt = 0; if (src) src.dealt += part; if (from.hero === 0) noteHit(a, a.info.get(u.uid)!, part, from); q.trait.bearAt = a.b.time; q.trait.bearTo = who.id; return dmg - part;
  }
  return dmg;
}

/** 선봉: 한동안 적 영웅을 치지 않았다가 치면 보호막을 두르고 빨라진다. 친 때(lastHit)를 고쳐 적기 전에 부른다 */
export const ready = (a: ArenaState, h: HeroSt): boolean => h.def.cls === 'vanguard' && a.b.time - h.lastHit >= R.vanguard.calm;
export function charged(a: ArenaState, src: HeroSt): void {
  if (!ready(a, src)) return; const V = R.vanguard, now = a.b.time, u = bodyOf(a, src), i = u && a.info.get(u.uid); if (!u || !i) return;
  const got = u.stats.maxHp * V.shield * giftMul(a, u), c = cocoonOf(a, u); if (c) { c.hp += got; c.max = Math.max(c.max, c.hp); c.until = Math.max(c.until, now + V.sec); } else i.cocoon = { hp: got, max: got, at: now, until: now + V.sec, brunt: true }; // 이미 두른 보호막이 있으면 그것에 보탠다 (끝날 때 하는 일이 저마다 있다)
  boost(a, src, 'vanguard', V.sec, { speed: V.speed }); cue(a, 'trait', u.pos, src.me);
}

/** 추격: 약해진 적 영웅 쪽으로 걸으면 빨라진다 */
export function preyFor(a: ArenaState, h: HeroSt, u: UnitState): UnitState | null {
  if (h.def.cls !== 'hunter') return null; let best: UnitState | null = null, near = R.hunter.r ** 2;
  for (const q of a.heroes) { if (q.side === h.side) continue; const v = bodyOf(a, q); if (!v || v.hp >= v.stats.maxHp * R.hunter.below || !seen(a, h.side, v)) continue; const d = d2(v.pos, u.pos); if (d < near) { near = d; best = v; } }
  return best;
}
export function chasePace(a: ArenaState, h: HeroSt, u: UnitState): number {
  const v = preyFor(a, h, u); if (!v) return 1; const x = v.pos.x - u.pos.x, y = v.pos.y - u.pos.y, l = Math.hypot(x, y) * Math.hypot(h.move.x, h.move.y);
  return l > 0.01 && (x * h.move.x + y * h.move.y) / l > 0.5 ? 1 + R.hunter.speed : 1;
}
/** 추격: 처치나 도움을 올리면 스킬의 남은 대기 시간이 준다 (궁극기는 아니다) */
export function reaped(a: ArenaState, side: 'player' | 'enemy', ids: Iterable<number>): void {
  for (const id of new Set(ids)) { const h = a.heroes[id]; if (!h || h.side === side || h.def.cls !== 'hunter' || !bodyOf(a, h)) continue; for (let k = 0; k < 3; k++) h.cds[k] *= 1 - R.hunter.refund; h.trait.refundAt = a.b.time; const u = bodyOf(a, h); if (u) { emit(a.b, 'ring', u.pos, h.def.color, { life: 0.4, size: 54 }); cue(a, 'trait', u.pos, h.me); } }
}

/** 제압: 제 손에 막 맞은 적 영웅이 느려지거나 묶여 있으면 표식을 남긴다 */
export function snareTick(a: ArenaState, h: HeroSt): void {
  if (h.def.cls !== 'controller') return; const C = R.controller, now = a.b.time;
  for (const q of a.heroes) {
    if (q.side === h.side || now - (q.hurtBy.get(h.id) ?? -9) > 0.8) continue; const v = bodyOf(a, q), i = v && a.info.get(v.uid); if (!v || !i || now < (i.snareRest ?? 0) || !held(a, v)) continue;
    i.snare = { hero: h.id, at: now, until: now + C.keep }; i.snareRest = now + C.rest;
  }
}
export const snareOn = (a: ArenaState, i: UnitInfo | undefined): Snare | null => (i?.snare && a.b.time < i.snare.until ? i.snare : null);
/** 표식이 있는 적을 다른 우리 영웅이 치거나, 남긴 이가 평타로 치면 터진다. 터져서 쓰러졌는지 돌려준다 */
export function snared(a: ArenaState, src: HeroSt, t: UnitState, i: UnitInfo, from: HitFrom): boolean {
  const s = snareOn(a, i); if (!s || from.echo || from.burn || t.hp <= 0) return false; const h = a.heroes[s.hero]; if (h.side !== src.side || src === h && !from.basic) return false;
  i.snare = undefined; const C = R.controller; emit(a.b, 'ring', t.pos, h.def.color, { life: 0.35, size: 70 }); emit(a.b, 'spark', t.pos, h.def.color, { count: 8, speed: 170, life: 0.35, size: 2.6 }); cue(a, 'trait', t.pos, h.me || src.me);
  hurt(a, t, C.flat + C.up * powLv(h) + t.stats.maxHp * C.share, { hero: h.id, uid: h.uid !== null && unitOf(a, h.uid) ? h.uid : null, echo: true }); return t.hp <= 0;
}

/** 지원: 스킬로 회복시키거나 보호막을 씌우거나 힘을 준 우리 영웅이 잠깐 빨라진다 */
export function cared(a: ArenaState, u: UnitState): void {
  const id = hand(); if (id === null || art() % 8 === 0) return; const h = a.heroes[id]; if (h.def.cls !== 'support' || h.side !== u.side || u.uid === h.uid) return;
  const o = a.info.get(u.uid)?.hero; if (o === null || o === undefined) return; const q = a.heroes[o], was = q.boosts.find((x) => x.id === 'care'), now = a.b.time;
  if (was) was.until = Math.max(was.until, now + R.support.sec); else boost(a, q, 'care', R.support.sec, { speed: R.support.speed });
}
/** 보호막의 크기를 정하며 지원의 손길도 함께 남긴다 */
export const shielded = (a: ArenaState, u: UnitState): number => { cared(a, u); return giftMul(a, u); };

/** 화면에 알릴 지금의 모습: 켜져 있나, 모은 눈금 */
export function traitNow(a: ArenaState, h: HeroSt): { on: boolean; pips?: number } {
  const u = bodyOf(a, h); if (!u) return { on: false };
  const mates = (r: number) => a.heroes.some((q) => { const v = q !== h && q.side === h.side ? bodyOf(a, q) : null; return !!v && d2(v.pos, u.pos) < r * r; });
  switch (h.def.cls) {
    case 'vanguard': return { on: ready(a, h) || !!cocoonOf(a, u)?.brunt };
    case 'bulwark': return { on: mates(R.bulwark.r) };
    case 'hunter': return { on: !!preyFor(a, h, u) };
    case 'marksman': return { on: h.trait.pips >= R.marksman.hits, pips: h.trait.pips };
    case 'controller': return { on: a.heroes.some((q) => q.side !== h.side && q.uid !== null && snareOn(a, a.info.get(q.uid))?.hero === h.id) };
    case 'support': return { on: u.hp < u.stats.maxHp || a.heroes.some((q) => { const v = q.side === h.side ? bodyOf(a, q) : null; return !!v && v.hp < v.stats.maxHp && d2(v.pos, u.pos) < R.support.r ** 2; }) };
  }
}
