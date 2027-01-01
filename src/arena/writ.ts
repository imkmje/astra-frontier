/**
 * 엑스마키나의 집행 명부.
 * 평타나 스킬로 세 번 맞힌 적 영웅에게 선고가 내려진다. 선고는 한 명에게만 걸리고, 그에게 주는 피해가 늘며 그만큼 회복한다.
 * 판결은 맞힌 적 가운데 가장 가까운 영웅에게 바로 선고하고, 선고받은 적이 쓰러지면 강림이 빨리 돌아온다.
 * 영웅(h.writ)에만 적는다. 주사위는 쓰지 않는다. 그림은 writfx.ts.
 */
import { emit } from '../engine/fx';
import type { UnitState } from '../engine/types';
import { cue } from './audio';
import { plain } from './diary';
import { bodyOf, d2, heroOf, type ArenaState, type HeroSt, type HitFrom } from './rules';

/** 선고: 맞혀야 하는 수 · 이어지는 시간 · 센 것이 남는 시간 · 한 영웅을 다시 세기까지 · 늘어나는 피해 · 회복하는 몫 · 쓰러지면 줄어드는 강림의 대기 */
export const WRIT = { need: 3, sec: 6, keep: 5, gap: 0.12, more: 0.1, heal: 0.12, cut: 0.5 };
/** 두 갈래 창: 첫 찌르기와 둘째 찌르기까지 · 파고들어 서는 거리 · 파고드는 가장 먼 길 */
export const LANCE = { at: [0.16, 0.42], rest: 52, reach: 260 };
/** 제네시스: 떠서 움직이는 빠르기(걸음의 몇 배) · 끝날 때의 회복 */
export const GENESIS = { drift: 0.6, heal: 0.1 };

export interface HeroWrit {
  /** 선고받은 적 영웅과 그 끝 · 내린 때 */ on: number; until: number; at: number;
  /** 적 영웅마다 센 수와 마지막으로 센 때 */ n: number[]; seen: number[];
  /** 방금의 판결이 고른 적까지의 거리 (같은 순간에 더 가까운 적이 맞으면 바꾼다) */ near: number;
}
export const newWrit = (): HeroWrit => ({ on: -1, until: 0, at: -9, n: [0, 0, 0, 0, 0, 0], seen: [-9, -9, -9, -9, -9, -9], near: Infinity });

const judge = (h: HeroSt): boolean => h.def.key === 'exmachina';
/** 지금 선고받은 적 영웅의 몸 */
export function sentencedBy(a: ArenaState, h: HeroSt): UnitState | null { return judge(h) && a.b.time < h.writ.until && h.writ.on >= 0 ? bodyOf(a, a.heroes[h.writ.on]) : null; }
export const sentenced = (a: ArenaState, h: HeroSt, t: UnitState): boolean => sentencedBy(a, h)?.uid === t.uid;
/** 그 적에게 주는 피해의 배수 */
export const writMul = (a: ArenaState, src: HeroSt, t: UnitState): number => (judge(src) && sentenced(a, src, t) ? 1 + WRIT.more : 1);

function pass(a: ArenaState, h: HeroSt, who: HeroSt, t: UnitState): void {
  const W = h.writ, now = a.b.time; if (W.on !== who.id || now >= W.until) { W.at = now; emit(a.b, 'ring', t.pos, h.def.color, { life: 0.45, size: 64 }); cue(a, 'writ', t.pos, h.me || who.me); }
  W.on = who.id; W.until = now + WRIT.sec; W.n.fill(0);
}
/** 적 영웅을 맞혔다. tag 는 맞힌 스킬의 표 (diary.ts) */
export function writHit(a: ArenaState, h: HeroSt, who: HeroSt, t: UnitState, from: HitFrom, tag: number): void {
  if (!judge(h) || from.burn || from.echo || from.sear || from.steam || from.extra || t.hp <= 0) return; const W = h.writ, now = a.b.time, u = bodyOf(a, h);
  if (!from.basic && (tag < 64 ? tag : plain(tag)) % 8 === 1 && u) { const d = d2(u.pos, t.pos); if (now > W.seen[who.id] + WRIT.gap && !(now - W.at < 1e-6 && W.near <= d)) { W.near = d; pass(a, h, who, t); } W.seen[who.id] = now; return; }
  if (now - W.seen[who.id] < WRIT.gap) return; W.n[who.id] = (now - W.seen[who.id] > WRIT.keep ? 0 : W.n[who.id]) + 1; W.seen[who.id] = now;
  if (W.n[who.id] >= WRIT.need) pass(a, h, who, t);
}
/** 적 영웅에게 센 수 (그림) */
export const countOn = (a: ArenaState, h: HeroSt, who: number): number => (judge(h) && a.b.time - h.writ.seen[who] <= WRIT.keep ? h.writ.n[who] : 0);
/** 영웅이 쓰러졌다: 선고받은 적이면 강림이 빨리 돌아오고, 엑스마키나면 명부를 비운다 */
export function writFell(a: ArenaState, v: HeroSt): void {
  for (const h of a.heroes) { if (!judge(h) || h.side === v.side) continue; if (onList(a, h) === v.id && bodyOf(a, h)) { h.cds[2] *= 1 - WRIT.cut; const u = bodyOf(a, h)!; emit(a.b, 'ring', u.pos, h.def.color, { life: 0.5, size: 70 }); } if (h.writ.on === v.id) h.writ.until = 0; h.writ.n[v.id] = 0; }
  if (judge(v)) v.writ = newWrit();
}
const onList = (a: ArenaState, h: HeroSt): number => (a.b.time < h.writ.until ? h.writ.on : -1);
/** 제네시스로 떠 있나: 떠 있는 동안에도 걷는 단추로 천천히 움직인다 */
export const drifting = (a: ArenaState, h: HeroSt): boolean => judge(h) && a.runs.some((r) => r.kind === 'genesis' && r.hero === h.id);

/** 이름표에 덧붙이는 말 */
export const writWord = (a: ArenaState, u: UnitState): string => { const o = heroOf(a, u); return o && a.heroes.some((h) => h.side !== o.side && sentenced(a, h, u)) ? '선고' : ''; };
