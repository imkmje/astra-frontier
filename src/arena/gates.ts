/**
 * 관문 돌파: 짧은 관문 다섯을 이어 가는 도전 하나(GateRun)와 그 저장.
 * 관문 안의 규칙은 gate.ts, 축복은 boons.ts. 관문을 하는 도중의 판은 resume.ts 가 따로 적는다.
 *
 * 진 관문을 무르지 못하게
 *  - 승패가 갈리는 순간 결과를 여기에 적는다 (endGate). 화면이 넘어가기를 기다리지 않는다
 *  - 결과는 지금 하는 관문의 것 하나만, 먼저 온 것만 받는다: 두 창에서 같은 관문을 해도 먼저 갈린 승패가 남는다
 *  - 관문을 포기하면 진 것으로 친다. 나갔다 오면 하던 데서 잇는다
 */
import type { ArenaLog } from '../engine/types';
import { BOONS, offerOf, type BoonId } from './boons';
import { validPicks } from './grade';
import { GATES, GATE_COUNT, kitOf, type GateKind, type GatePlan, type GateStart, type Kit } from './gate';
import { HEROES, HERO_KEYS, type HeroKey } from './heroes';
import { itemById } from './items';
import { MAPS, MAP_IDS, type MapId } from './map';
import { isLevel, type ArenaState, type Level } from './rules';
import { whyOf, type Why } from './gatewhy';

export interface GateRun {
  id: string; seed: number; /** 오늘의 관문이면 그날 (2026-01-31) */ day?: string;
  hero: HeroKey; mates: HeroKey[]; level: Level; plans: GatePlan[];
  /** 지금 관문(1~5)과 진 횟수. 두 번 지면 끝난다 */ n: number; falls: number;
  /** ready 관문 앞 · play 관문 안 · pick 축복 고르기 · over 두 번 졌다 · clear 다 깼다 */
  stage: 'ready' | 'play' | 'pick' | 'over' | 'clear';
  boons: BoonId[]; offer: BoonId[]; kit: Kit[];
  /** 지난 관문들의 결과 */ log: Array<{ n: number; w: boolean; t: number; us: number; them: number; /** 진 까닭 */ why?: Why }>;
  sum: { t: number; k: number; d: number; s: number; l: number };
  /** 끝난 때와, 전적에 적었나 */ at?: string; logged?: boolean;
  /** 컴퓨터가 대신 둔 시험판: 전적에 적지 않는다 */ auto?: boolean;
}
/** 이만큼 지면 끝난다 */
export const GATE_FALLS = 2;

/* ───────────── 뽑기 ───────────── */

export function dice(seed: number): () => number {
  let s = Math.imul(seed ^ 0x51ed270b, 0x9e3779b1) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const shuffled = <T>(l: readonly T[], r: () => number): T[] => { const p = [...l], out: T[] = []; while (p.length) out.push(...p.splice(Math.floor(r() * p.length), 1)); return out; };
/** 이 기기의 날짜 */
export const today = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const daySeed = (day: string): number => { let h = 2166136261; for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 16777619); return h >>> 0; };

/**
 * 관문 다섯: 마지막은 늘 결전. 앞의 넷은 서로 다른 조건이고, 영웅을 쓰러뜨리는 조건(먼저 쓰러뜨리기, 적장 잡기)은 하나만 든다.
 * 같은 전장이 이어지지 않고, 적 열다섯은 모두 다르다.
 */
export function plansOf(seed: number): GatePlan[] {
  const r = dice(seed), kinds: GateKind[] = [...shuffled<GateKind>([r() < 0.5 ? 'hunt' : 'chief', 'siege', 'giant', 'hold', 'zone'], r).slice(0, 4), 'last'];
  const pool = shuffled(HERO_KEYS, r); let was: MapId | null = null;
  return kinds.map((kind, i) => {
    const map: MapId = shuffled(GATES[kind].maps.filter((m) => m !== was), r)[0]; was = map;
    return { kind, map, foes: trio(pool), seed: Math.floor(r() * 1e9) + i, pick: Math.floor(r() * 6) };
  });
}
/** 병과가 서로 다르고, 단단한 영웅과 멀리서 싸우는 영웅이 하나는 든 셋. 뽑은 영웅은 pool 에서 뺀다 */
function trio(pool: HeroKey[]): HeroKey[] {
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) for (let k = j + 1; k < Math.min(pool.length, j + 14); k++) {
    const t = [pool[i], pool[j], pool[k]]; if (!sound(t)) continue; for (const x of t) pool.splice(pool.indexOf(x), 1); return t;
  }
  return pool.splice(0, 3);
}
const sound = (t: HeroKey[]): boolean => new Set(t.map((k) => HEROES[k].cls)).size === t.length && t.some((k) => HEROES[k].hp >= 1050) && t.some((k) => !HEROES[k].melee);
/** 동료 둘: 셋이 서로 다른 병과가 되는 앞쪽 짝. 관문에서 만날 적은 빼고 고른다. 같은 씨앗과 영웅이면 늘 같다 */
export function matesOf(seed: number, hero: HeroKey): HeroKey[] {
  const foes = plansOf(seed).flatMap((p) => p.foes), pool = shuffled(HERO_KEYS.filter((k) => k !== hero && !foes.includes(k)), dice(seed ^ 0x2f6e2b1));
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < Math.min(pool.length, i + 14); j++) if (sound([hero, pool[i], pool[j]])) return [pool[i], pool[j]];
  return pool.slice(0, 2);
}
/** 내 영웅이 적으로 뽑혔으면 같은 병과의 다른 영웅으로 바꾼다 (적 열다섯과 동료에 없는 영웅). 같은 씨앗과 영웅이면 늘 같다 */
export function plansFor(seed: number, hero: HeroKey): GatePlan[] {
  const plans = plansOf(seed), taken = new Set<HeroKey>([hero, ...matesOf(seed, hero), ...plans.flatMap((p) => p.foes)]);
  if (!plans.some((p) => p.foes.includes(hero))) return plans;
  const pool = shuffled(HERO_KEYS.filter((k) => !taken.has(k)), dice(seed ^ 0x51c3a7)), like = pool.find((k) => HEROES[k].cls === HEROES[hero].cls && HEROES[k].melee === HEROES[hero].melee) ?? pool.find((k) => HEROES[k].cls === HEROES[hero].cls) ?? pool[0];
  return plans.map((p) => (p.foes.includes(hero) ? { ...p, foes: p.foes.map((k) => (k === hero ? like : k)) } : p));
}
export function newRun(hero: HeroKey, level: Level, seed: number, day?: string): GateRun {
  return { id: `${seed.toString(36)}${Math.random().toString(36).slice(2, 8)}`, seed, ...(day ? { day } : {}), hero, mates: matesOf(seed, hero), level, plans: plansFor(seed, hero), n: 1, falls: 0, stage: 'ready', boons: [], offer: [], kit: [], log: [], sum: { t: 0, k: 0, d: 0, s: 0, l: 0 } };
}

/* ───────────── 이어 가기 (셈만 한다. 저장은 아래) ───────────── */

export const planNow = (r: GateRun): GatePlan => r.plans[r.n - 1];
/** 다시 도전할 때는 같은 구성이되 싸움은 새로 흘러가게 씨앗을 조금 바꾼다 */
export const startOf = (r: GateRun): GateStart => ({ run: r.id, n: r.n, tries: r.falls, plan: { ...planNow(r), seed: planNow(r).seed + r.falls * 7919 }, boons: r.boons, kit: r.kit });
export const enter = (r: GateRun): GateRun => ({ ...r, stage: 'play' });
/** 싸우던 판이 남아 있지 않다(게임이 새로워졌거나, 적히기 전에 닫혔다). 진 것으로 치지 않고 그 관문 앞에 다시 세운다 */
export const reopen = (r: GateRun): GateRun => ({ ...r, stage: 'ready' });
/** 지금 하는 관문의 판인가 */
export const mineIs = (r: GateRun | null, a: ArenaState): r is GateRun => !!r && !!a.gate && r.stage === 'play' && a.gate.run === r.id && a.gate.n === r.n && a.gate.tries === r.falls;
/** 관문이 끝났다. win 을 주지 않으면 포기한 것이다 */
export function after(r: GateRun, a: ArenaState, now = new Date()): GateRun {
  const g = a.gate!, h = a.heroes[0], w = a.winner === 'player', t = Math.round(a.b.time), l = h.level, why = whyOf(a);
  const sum = { t: r.sum.t + t, k: r.sum.k + h.kills, d: r.sum.d + h.deaths, s: r.sum.s + h.assists, l: Math.max(r.sum.l, l) };
  const next: GateRun = { ...r, sum, log: [...r.log, { n: r.n, w, t, us: Math.floor(g.us), them: Math.floor(g.them), ...(why ? { why } : {}) }], ...(h.ai ? { auto: true } : {}) };
  if (!w) return next.falls + 1 >= GATE_FALLS ? { ...next, falls: next.falls + 1, stage: 'over', at: now.toISOString() } : { ...next, falls: next.falls + 1, stage: 'ready' };
  if (r.n >= GATE_COUNT) return { ...next, stage: 'clear', at: now.toISOString() };
  const left = r.plans.slice(r.n).map((p) => p.kind);
  return { ...next, stage: 'pick', kit: kitOf(a), offer: offerOf(r.hero, r.boons, left, dice(r.seed + r.n * 131)) };
}
export const choose = (r: GateRun, b: BoonId): GateRun => (r.stage === 'pick' && r.offer.includes(b) ? { ...r, stage: 'ready', n: r.n + 1, boons: [...r.boons, b], offer: [] } : r);
/** 깬 관문의 수 */
export const cleared = (r: GateRun): number => r.log.filter((x) => x.w).length;

/** 도전 하나가 전적의 한 줄이 된다. 정규전과 섞이지 않게 r 에 gate, q 에 어디까지 갔는지 적는다 */
export const logOfRun = (r: GateRun): ArenaLog => ({ at: r.at!, m: MAPS[planNow(r).map].mission.id, c: r.hero, w: r.stage === 'clear', t: r.sum.t, k: r.sum.k, d: r.sum.d, s: r.sum.s, l: r.sum.l, g: r.level, r: 'gate', q: { n: cleared(r), ...(r.day ? { day: r.day } : {}), ...(r.boons.length ? { b: r.boons } : {}) } });

/* ───────────── 기록에서 뽑아 보기 ───────────── */

export interface GateBest { /** 도전한 수 · 가장 많이 깬 관문 · 다 깬 가장 짧은 시간 */ runs: number; n: number; t: number | null; /** 다 깬 영웅 */ heroes: HeroKey[] }
export function bestOf(logs: ArenaLog[], day?: string): GateBest {
  const l = logs.filter((x) => x.r === 'gate' && x.q && (!day || x.q.day === day)), wins = l.filter((x) => x.w);
  return { runs: l.length, n: l.reduce((n, x) => Math.max(n, x.q!.n), 0), t: wins.length ? Math.min(...wins.map((x) => x.t)) : null, heroes: HERO_KEYS.filter((k) => wins.some((x) => x.c === k)) };
}

/* ───────────── 저장 ───────────── */

const KEY = 'astra-arena.gates';
const list = (v: unknown): v is unknown[] => Array.isArray(v);
/** 읽을 수 있는 모양인가. 게임이 바뀌어 없어진 축복과 아이템은 빼고, 없어진 영웅이나 조건이 있으면 버린다 */
export function readRun(text: string | null): GateRun | null {
  try {
    const r = JSON.parse(text ?? 'null') as GateRun | null; if (!r || typeof r.id !== 'string' || !['ready', 'play', 'pick', 'over', 'clear'].includes(r.stage)) return null;
    const hero = (k: unknown) => typeof k === 'string' && k in HEROES, num = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
    if (!hero(r.hero) || !list(r.mates) || r.mates.length !== 2 || !r.mates.every(hero) || !isLevel(r.level) || !num(r.n) || r.n < 1 || r.n > GATE_COUNT || !num(r.falls) || !num(r.seed)) return null;
    if (!list(r.plans) || r.plans.length !== GATE_COUNT || !r.plans.every((p) => p.kind in GATES && MAP_IDS.includes(p.map) && p.foes.length === 3 && p.foes.every(hero) && num(p.seed) && num(p.pick))) return null;
    if (!list(r.log) || !list(r.kit) || !r.sum || ![r.sum.t, r.sum.k, r.sum.d, r.sum.s, r.sum.l].every(num)) return null;
    const out = { ...r, boons: (r.boons ?? []).filter((b) => b in BOONS), offer: (r.offer ?? []).filter((b) => b in BOONS), kit: r.kit.map((k) => ({ items: k.items.filter((x) => itemById.has(x)), gold: num(k.gold) ? k.gold : 0, ...(list(k.ups) ? { ups: validPicks(k.ups) } : {}) })) };
    if (out.stage === 'pick' && !out.offer.length) out.offer = offerOf(out.hero, out.boons, out.plans.slice(out.n).map((p) => p.kind), dice(out.seed + out.n * 131));
    return out;
  } catch { return null; }
}
/** 저장을 못 쓰는 기기나 자리가 모자랄 때: 창을 닫을 때까지만 기억한다 */
let kept: { r: GateRun | null } | null = null;
export const loadRun = (): GateRun | null => { if (kept) return kept.r; try { return readRun(localStorage.getItem(KEY)); } catch { return null; } };
export const saveRun = (r: GateRun | null): boolean => { try { if (r) localStorage.setItem(KEY, JSON.stringify(r)); else localStorage.removeItem(KEY); kept = null; return true; } catch { kept = { r }; return false; } };
