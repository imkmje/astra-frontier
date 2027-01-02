/**
 * 스킬 강화: 단계를 셈하는 곳은 여기 하나다. 다른 파일은 스스로 단계를 세지 않고 아래 도우미만 부른다.
 *
 * 스킬을 쓰면 그때의 단계가 표(diary.ts)에 적히고, 그 스킬에서 나온 장판·드론·덫·새끼가 표를 지닌다.
 * 그것들이 움직이는 차례에는 표를 꺼내 들고 있으므로, 회복(heal)과 묶기(stun)와 힘(boost)은 지금 든 표를 보고 저절로 세진다.
 * 그래서 늦게 때리는 것도 쓴 때의 단계를 따른다.
 */
import { art, levelsUp, plain } from './diary';
import { UNLOCK, upsOf } from './heroes';
import type { ArenaState, HeroSt } from './rules';

/** 강화 점수가 하나씩 생기는 레벨 */
export const POINTS_AT = [4, 6, 7, 9, 10, 11, 12, 13, 14] as const;
/** 글로 적을 때: 이어지는 레벨은 묶어 읽는다 */
export const POINTS_TEXT = '4, 6, 7과 9부터 14까지';
/** 보통 스킬의 끝 단계 · 궁극기가 저절로 2단계, 3단계가 되는 레벨 */
export const TOP = 4, ULT_AT = [8, 15] as const;
/** 한 번 강화할 때마다 느는 몫. dmg 피해·회복·보호막, cd 대기 시간, fx 묶는 시간과 이어지는 시간 */
export const UP = { dmg: 0.15, cd: 0.07, fx: 0.09 };
/** 궁극기 2단계 */
export const ULT_UP = { dmg: 0.25, cd: 0.1, fx: 0.2 };
/** 레벨마다 저절로 느는 스킬 피해. 1.4.0 전에는 0.1 이었고, 줄인 만큼을 강화가 맡는다 (다섯 점을 쓴 10레벨에서 평균이 예전과 같다) */
export const LEVEL_UP = 0.058, WAS = 0.1;

/* ───────────── 점수와 단계 ───────────── */

export const pointsOf = (level: number): number => POINTS_AT.filter((l) => level >= l).length;
/** 지금 듣는 강화: 고른 차례대로. 연습 판에서 레벨이 내려가면 나중 것부터 듣지 않는다 */
const live = (h: HeroSt): number[] => h.picks.slice(0, pointsOf(h.level));
/** 남은 점수 */
export const pointsLeft = (h: HeroSt): number => Math.max(0, pointsOf(h.level) - h.picks.length);
/** 처음에서 몇 번 올랐나 (궁극기는 0 이나 1) */
export const stepsOf = (h: HeroSt, i: number): number => (i === 3 ? ULT_AT.filter((l) => h.level >= l).length : live(h).filter((k) => k === i).length);
export const topOf = (i: number): number => (i === 3 ? ULT_AT.length + 1 : TOP);
/** 단계: 0 = 아직 열리지 않음 */
export const rankOf = (h: HeroSt, i: number): number => (h.level < UNLOCK[i] ? 0 : 1 + stepsOf(h, i));
export const canUpgrade = (h: HeroSt, i: number): boolean => i >= 0 && i < 3 && h.level >= UNLOCK[i] && pointsLeft(h) > 0 && stepsOf(h, i) < TOP - 1;
/** 강화한다. 고를 수 없으면 false */
export function upgrade(a: ArenaState, h: HeroSt, i: number): boolean {
  if (a.winner || !canUpgrade(h, i)) return false;
  h.picks.push(i); return true;
}

/** 저장해 둔 차례에서 쓸 수 있는 것만: 보통 스킬 셋, 저마다 세 번까지, 모두 다섯 */
export function validPicks(l: unknown[]): number[] {
  const out: number[] = []; for (const k of l) if ((k === 0 || k === 1 || k === 2) && out.length < POINTS_AT.length && out.filter((x) => x === k).length < TOP - 1) out.push(k); return out;
}
/** 연습 판: 강화를 물리고 다시 고른다 */
export const regrade = (a: ArenaState, h: HeroSt): void => { if (a.drill) h.picks = []; };

/** 컴퓨터가 고르는 차례. 지원과 방벽은 지키고 묶는 스킬 먼저, 나머지는 피해가 큰 스킬 먼저 */
export function autoOrder(h: HeroSt): number[] {
  const S = h.def.skills, guard = h.def.cls === 'support' || h.def.cls === 'bulwark';
  const care = (i: number): number => (guard && (['aid', 'buff', 'hold'] as Array<string | undefined>).includes(S[i].use) ? 1 : 0), dmg = (i: number): number => S[i].dmg * (S[i].hits ?? 1);
  return [0, 1, 2].sort((p, q) => care(q) - care(p) || dmg(q) - dmg(p) || p - q);
}
/** 남은 점수를 모두 쓴다: 하나를 끝까지 올리고 다음으로 */
export function autoUpgrade(a: ArenaState, h: HeroSt): void {
  while (pointsLeft(h) > 0) { const i = autoOrder(h).find((k) => canUpgrade(h, k)); if (i === undefined || !upgrade(a, h, i)) return; }
}

/* ───────────── 느는 몫 ───────────── */

/** 스킬 피해의 배수 가운데 레벨 몫 */
export const levelAt = (level: number): number => 1 + LEVEL_UP * upsOf(level);
export const levelMul = (h: HeroSt): number => levelAt(h.level);
/** 레벨마다 정한 만큼 느는 값(보호막, 새끼의 체력)에서 강화로 옮긴 몫을 덜어 낸다 */
export const easeAt = (level: number): number => levelAt(level) / (1 + WAS * upsOf(level));
export const ease = (h: HeroSt): number => easeAt(h.level);
const mulOf = (i: number, n: number, k: 'dmg' | 'fx'): number => (i === 3 ? 1 + ULT_UP[k] * Math.min(ULT_AT.length, n) : 1 + UP[k] * n);
/** i 번째 스킬을 n 번 강화한 배수 */
export const dmgAt = (i: number, n: number): number => mulOf(i, n, 'dmg');
export const fxAt = (i: number, n: number): number => mulOf(i, n, 'fx');
export const cdAt = (i: number, n: number): number => 1 - (i === 3 ? ULT_UP.cd * Math.min(ULT_AT.length, n) : UP.cd * n);
export const dmgOf = (h: HeroSt, i: number): number => dmgAt(i, stepsOf(h, i));
export const fxOf = (h: HeroSt, i: number): number => fxAt(i, stepsOf(h, i));
export const cdMul = (h: HeroSt, i: number): number => cdAt(i, stepsOf(h, i));

/** 표에 적힌 단계의 피해·회복·보호막 배수. 표가 없으면 1 */
export const powerOf = (tag: number | undefined): number => (tag ? dmgAt(plain(tag) % 8 - 1, levelsUp(tag)) : 1);
/** 지금 들고 있는 표의 피해·회복·보호막 배수 */
export const power = (): number => powerOf(art());
/** 지금 들고 있는 표의 묶는 시간·이어지는 시간 배수 */
export const vigor = (): number => { const t = art(); return t ? fxAt(plain(t) % 8 - 1, levelsUp(t)) : 1; };
/** 레벨로 정한 값 v 를 지금 스킬의 단계로 고친다 (새끼의 체력과 공격력, 보호막) */
export const flat = (h: HeroSt, v: number): number => v * ease(h) * power();
