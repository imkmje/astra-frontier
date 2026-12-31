/**
 * 판 기록: 내 영웅이 무엇으로 얼마나 피해를 주고 골드를 어디서 벌었는지 판이 도는 동안 적는다. 글로 옮기는 일은 diarytext.ts.
 * 규칙에는 영향을 주지 않는다: 상태를 읽기만 하고 제 칸(a.diary)에만 쓰며, 무작위 수도 뽑지 않는다. 칸에는 수와 글자만 둔다 (이어하기).
 *
 * 피해의 출처: 스킬은 쓴 뒤에도 한참 남아 때린다 (장판, 드론, 덫, 불러낸 새끼). 그래서 스킬을 쓸 때마다 표를 하나 떼어(openArt)
 * 그동안 생기는 것에 붙여 두고(art), 그것이 움직이는 차례에 표를 다시 꺼내 든다(by, enter). 피해가 들어가면 들고 있는 표를 본다.
 */
import { worthOf } from './items';
import type { ArenaState, HeroSt, HitFrom, Kind, UnitInfo } from './rules';

/** 피해의 출처: 0 평타, 1~4 스킬, 5 나머지(패시브, 아이템, 되돌린 피해) */
export const SOURCES = 6, REST = 5;
/** 골드의 출처 */
export const WAY = { time: 0, troop: 1, near: 2, hero: 3, tower: 4, beast: 5 } as const;

export interface Fall { t: number; lv: number; /** 쓰러뜨린 영웅 (-1 = 영웅이 아님) */ by: number; /** 마지막 10초의 피해: 때린 영웅(-1 = 영웅이 아님), 무엇, 피해 */ hurt: Array<{ who: number; what: string; dmg: number }> }
export interface Diary {
  /** 1분마다: 때, 레벨, 번 골드, 가진 골드, 병사, 처치, 쓰러짐, 도움, 그리고 여섯 영웅의 레벨과 재산 */ rows: number[][];
  /** 출처마다 영웅, 병사, 건물, 괴수에게 준 피해 */ dmg: number[][];
  /** 출처마다 쓴 횟수 · 하나라도 맞힌 횟수 · 영웅을 맞힌 횟수 */ uses: number[]; hits: number[]; onHero: number[];
  /** 이미 맞힌 것으로 센 표 · 마지막으로 평타가 맞은 때 (모두, 영웅) */ met: number[]; metHero: number[]; hitAt: number; heroAt: number;
  /** 뗀 표의 수 · 스킬마다 마지막 표 */ tags: number; last: number[];
  /** 처음 골드 · 출처마다 번 골드 · 아이템에 쓴 골드 · 팔아 받은 골드 */ start: number; gold: number[]; spent: number; back: number;
  /** 곁에서 쓰러졌지만 내가 막타를 넣지 못한 적 병사 */ lost: number;
  bag: Array<{ t: number; id: string; sold: boolean; /** 벼린 것 */ hone?: true }>;
  falls: Fall[];
  /** 마친 귀환 · 본진 샘에 있던 시간 · 쓰러져 있던 시간 (초) */ homes: number; rest: number; down: number;
}

/** 가진 골드와 아이템 값 */
const worth = (h: HeroSt): number => Math.round(h.items.reduce((n, id) => n + worthOf(id, h.honed), h.gold));

export const newDiary = (gold: number): Diary => ({
  rows: [], dmg: Array.from({ length: SOURCES }, () => [0, 0, 0, 0]), uses: Array<number>(SOURCES).fill(0), hits: Array<number>(SOURCES).fill(0), onHero: Array<number>(SOURCES).fill(0),
  met: [], metHero: [], hitAt: -1, heroAt: -1, tags: 0, last: [0, 0, 0, 0], start: gold, gold: [0, 0, 0, 0, 0, 0], spent: 0, back: 0, lost: 0, bag: [], falls: [], homes: 0, rest: 0, down: 0,
});

/* ───────────── 표 ───────────── */

/**
 * 지금 들고 있는 표 (0 = 스킬이 아님). 이진수로 뒤의 세 자리가 스킬 번호 + 1, 그 앞 세 자리가 쓴 때까지 강화한 횟수(grade.ts),
 * 나머지가 몇 번째로 뗀 표인지다. 차례는 판 기록을 적는 내 영웅만 매기고, 다른 영웅은 0 이다
 */
let held = 0;
export const art = (): number => held;
export const enter = (n = 0): void => { held = n; };
/**
 * 지금 손쓰는 영웅의 번호 (없으면 null). 표에는 내 영웅의 것만 적히므로 따로 둔다. 회복·보호막·묶기에 딸려 일어나는 물건의 힘(gear.ts)이
 * 누가 한 일인지를 이것으로 안다. 스킬을 쓰는 동안(cast), 그 스킬이 남긴 것이 움직이는 차례(by), 영웅마다 도는 차례(acts), 피해에 딸려 일어나는 일(hurt)에 선다
 */
let doer: number | null = null;
export const hand = (): number | null => doer;
export const act = (n: number | null = null): void => { doer = n; };
/** f 를 하는 동안만 그 영웅의 손으로 친다. null 이면 누구의 손도 아니다 (쉼터, 전장, 축복, 흡혈) */
export function doing<T>(n: number | null, f: () => T): T { const was = doer; doer = n; try { return f(); } finally { doer = was; } }
/** 영웅을 하나씩 꺼내며 그 영웅의 손으로 친다 */
export function* acts(l: readonly HeroSt[]): Generator<HeroSt> { const was = doer; try { for (const h of l) { doer = h.id; yield h; } } finally { doer = was; } }
/** 하나씩 꺼내며 그것에 붙은 표와 그것을 놓은 영웅의 손을 든다. 다 돌면 전에 들던 것으로 돌아간다 */
export function* by<T extends { art?: number; hero?: number }>(l: readonly T[]): Generator<T> {
  const was = held, who = doer; try { for (const x of l) { held = x.art ?? 0; doer = x.hero ?? who; yield x; } } finally { held = was; doer = who; }
}
/** 표에 적힌 강화 횟수 · 강화 횟수를 지운 표 (피해에 딸려 일어나는 흡혈과 아이템의 힘은 강화를 타지 않는다) */
export const levelsUp = (tag: number): number => Math.floor(tag / 8) % 8;
export const plain = (tag: number): number => tag - levelsUp(tag) * 8;
/** 스킬을 썼다. 새 표를 든다. n 은 지금까지 강화한 횟수 */
export function openArt(a: ArenaState, h: HeroSt, i: number, n: number): void {
  const D = a.diary; held = n * 8 + i + 1; if (h.id !== 0 || !D) return;
  D.uses[i + 1]++; held += ++D.tags * 64; D.last[i] = held;
}
/** 그 스킬을 마지막으로 쓴 때의 표를 든다: 스킬이 걸려 있는 동안 평타에 딸려 나가는 타격 */
export function again(a: ArenaState, h: HeroSt, i: number): void { held = h.id === 0 ? a.diary?.last[i] ?? 0 : 0; }

/* ───────────── 적기 ───────────── */

const TARGET: Partial<Record<Kind, number>> = { hero: 0, tower: 2, core: 2, beast: 3 };
/** 한 번만 센다. 오래 남는 스킬이 겹쳐도 되게 요즘 것 여럿을 기억한다 */
const once = (l: number[], n: number): boolean => { if (l.includes(n)) return false; l.push(n); if (l.length > 24) l.shift(); return true; };

/** 내 영웅이 준 피해 (hurt 가 부른다). i 는 맞은 것. 멈춘 시간에 쌓일 때(froze)는 맞힌 횟수만 세고, 터질 때(held)는 피해만 적는다 */
export function noteHit(a: ArenaState, i: UnitInfo, dmg: number, from: HitFrom, froze = false): void {
  const D = a.diary; if (!D || dmg <= 0) return;
  const by = from.uid === null ? undefined : a.info.get(from.uid), mine = !by || by.kind === 'hero'; // 불러낸 것이 때렸으면 그것에 붙은 표를 본다
  const raw = from.echo ? 0 : mine ? held : by.art ?? 0, tag = raw < 64 ? 0 : plain(raw), s = mine && (from.basic && !from.extra || from.held === 'swing') ? 0 : tag ? tag % 8 : REST, k = TARGET[i.kind] ?? 1;
  if (!froze) D.dmg[s][k] += dmg;
  if (from.held) return;
  if (s === 0) {
    if (D.hitAt !== a.b.time) { D.hitAt = a.b.time; D.hits[0]++; }
    if (k === 0 && D.heroAt !== a.b.time) { D.heroAt = a.b.time; D.onHero[0]++; }
  } else if (s !== REST) {
    if (once(D.met, tag)) D.hits[s]++;
    if (k === 0 && once(D.metHero, tag)) D.onHero[s]++;
  }
}
export function noteSwing(a: ArenaState, h: HeroSt): void { if (h.id === 0 && a.diary) a.diary.uses[0]++; }
export function noteGold(a: ArenaState, h: HeroSt, gold: number, way: number): void {
  const D = a.diary; if (h.id !== 0 || !D) return;
  D.gold[way] += gold; if (way === WAY.near) D.lost++;
}
export function noteItem(a: ArenaState, h: HeroSt, id: string, gold: number, sold: boolean, hone = false): void {
  const D = a.diary; if (h.id !== 0 || !D) return;
  D.bag.push({ t: Math.round(a.b.time), id, sold, ...(hone && { hone }) }); if (sold) D.back += gold; else D.spent += gold;
}
/** 되돌린 것은 처음부터 사고팔지 않은 것으로 적는다 */
export function unnoteItem(a: ArenaState, h: HeroSt, gold: number): void {
  const D = a.diary; if (h.id !== 0 || !D) return;
  const e = D.bag.pop(); if (e?.sold) D.back -= gold; else if (e) D.spent -= gold;
}
export function noteFall(a: ArenaState, h: HeroSt, killer: HeroSt | null): void {
  const D = a.diary; if (h.id !== 0 || !D) return;
  const hurt: Fall['hurt'] = [];
  for (const w of h.woes) { const who = w.who ?? -1, x = hurt.find((o) => o.who === who && o.what === w.what); if (x) x.dmg += w.dmg; else hurt.push({ who, what: w.what, dmg: w.dmg }); }
  D.falls.push({ t: Math.round(a.b.time), lv: h.level, by: killer?.id ?? -1, hurt: hurt.map((x) => ({ ...x, dmg: Math.round(x.dmg) })).sort((p, q) => q.dmg - p.dmg) });
}
export function noteHome(a: ArenaState, h: HeroSt): void { if (h.id === 0 && a.diary) a.diary.homes++; }

/** 지금의 한 줄 */
export function rowOf(a: ArenaState, D: Diary): number[] {
  const h = a.heroes[0];
  return [Math.round(a.b.time), h.level, Math.round(earned(D)), Math.round(h.gold), h.cs, h.kills, h.deaths, h.assists, ...a.heroes.flatMap((o) => [o.level, worth(o)])];
}
/** 처음 골드까지 더한 번 골드 */
export const earned = (D: Diary): number => D.gold.reduce((n, x) => n + x, D.start);

/** 한 걸음이 끝날 때마다. home: 본진 샘에 서 있나 */
export function diaryStep(a: ArenaState, dt: number, home: boolean): void {
  const D = a.diary; held = 0; doer = null; if (!D || a.winner) return;
  if (a.heroes[0].uid === null) D.down += dt; else if (home) D.rest += dt;
  if (a.b.time >= (D.rows.length + 1) * 60) D.rows.push(rowOf(a, D));
}
