/**
 * 판의 기록: 돌아보기(review.ts)에 쓸 것을 판이 도는 동안 적는다.
 * 상태를 읽기만 하고 제 칸(a.tape)에만 쓴다. 무작위 수도 뽑지 않으므로 기록이 있든 없든 판은 똑같이 흘러간다.
 * 칸에는 수와 글자만 두어, 판을 통째로 저장하고 되살릴 때 함께 따라간다.
 */
import type { Side } from '../engine/types';
import { worthOf } from './items';
import { CAMPS } from './map';
import { RULES } from './modes';
import { DEED, TIP, TREND, type Beat, type Deed, type Mark, type Review, type Tip, type Who } from './review';
import { BEASTS, bodyOf, cdOf, dist, floodAt, killsOf, nextUp, skillOpen, type ArenaState, type HeroSt } from './rules';

/** 벌어진 일 하나. by 는 쓰러뜨린 영웅(-1 이면 영웅이 아님), who 는 쓰러진 영웅 */
export interface Act { t: number; k: number; s: Who; by: number; who: number; tier: number; road: number; loose: boolean }
export interface Tape {
  from: number; next: number;
  /** STRIDE 초마다 적은 골드 차이 */ line: number[];
  acts: Act[];
  /** 아직 서 있는 포탑 */ towers: Array<{ uid: number; side: Side; tier: number; road: number }>;
  /** 거수가 서 있던 수 */ giants: number;
  /** 지금까지 놓인 별다리: 우리 편, 적 (스텔라 브리지) */ laid?: [number, number];
  /** 지금까지 켠 거울탑: 우리 편, 적 (솔리스 스퀘어) */ lit?: [number, number];
  /** 지난번에 본 처치·쓰러짐 수와 자리 */ was: Array<{ k: number; d: number; x: number; y: number }>;
  /** 내 영웅: 스킬을 쓴 수 · 쓸 수 있었던 수 · 마지막으로 산 때 · 쓰러질 때의 모습 */
  casts: number[]; could: number[]; castAt: number; bag: string; boughtAt: number;
  falls: Array<{ tower: boolean; alone: boolean }>;
  /** 판이 끝나면 여기에 돌아보기가 들어간다 (너무 늦게부터 적었으면 null) */ out?: Review | null;
}
/** 살피는 간격과 골드를 적는 간격(초) */
const EVERY = 0.2, STRIDE = 3;
/** 곁으로 치는 거리 */
const NEAR = 700;

/** 가진 골드와 산 아이템 값을 더한 것 */
export const worth = (h: HeroSt): number => h.items.reduce((n, id) => n + worthOf(id, h.honed), h.gold);
/** 가방이 달라졌는지 보는 글: 산 것과 벼린 것 */
const bagText = (h: HeroSt): string => [...h.items, ...(h.honed ?? [])].join();
const gap = (a: ArenaState): number => Math.round(a.heroes.reduce((n, h) => n + worth(h) * (h.side === 'player' ? 1 : -1), 0)) + 0; // + 0: -0 은 옮겨 적으면 0 이 된다
const who = (s: Side): Who => (s === 'player' ? 0 : 1);
const giantsUp = (a: ArenaState): number => a.camps.reduce((n, c, i) => n + (CAMPS[i].kind === 'giant' ? c.left : 0), 0);

const newTape = (a: ArenaState): Tape => ({
  from: a.b.time, next: 0, line: [gap(a)], acts: [], giants: giantsUp(a),
  towers: a.b.units.flatMap((u) => { const i = a.info.get(u.uid); return i?.kind === 'tower' && u.hp > 0 ? [{ uid: u.uid, side: u.side, tier: i.tier ?? 0, road: i.road ?? -1 }] : []; }),
  was: a.heroes.map((h) => { const u = bodyOf(a, h); return { k: h.kills, d: h.deaths, x: u?.pos.x ?? 0, y: u?.pos.y ?? 0 }; }),
  casts: [0, 0, 0, 0], could: [0, 0, 0, 0], castAt: -1, bag: bagText(a.heroes[0]), boughtAt: a.b.time, falls: [],
});

/** 한 걸음이 끝날 때마다 부른다 */
export function tapeStep(a: ArenaState, dt: number): void {
  if (a.drill || a.gate || a.tape?.out !== undefined) return;
  const T = (a.tape ??= newTape(a)), t = a.b.time, me = a.heroes[0], body = bodyOf(a, me);
  if (body) {
    if (body.cast && body.cast.at !== T.castAt) { T.castAt = body.cast.at; const i = body.cast.id === 'ult' ? 3 : [0, 1, 2].findIndex((k) => me.def.skills[k].icon === body.cast!.id); if (i >= 0) T.casts[i]++; }
    for (let i = 0; i < 4; i++) if (skillOpen(me, i)) T.could[i] += dt / Math.max(1, cdOf(a, me, i));
  }
  if (t < T.next && !a.winner) return;
  T.next = t + EVERY;
  const act = (k: number, s: Who, more: Partial<Act> = {}) => T.acts.push({ t, k, s, by: -1, who: -1, tier: 0, road: -1, loose: false, ...more });
  // 영웅: 쓰러진 수가 늘었으면 상대편에서 처치가 는 영웅과 짝짓는다
  const by = a.heroes.flatMap((h, i) => Array<number>(Math.max(0, h.kills - T.was[i].k)).fill(i));
  a.heroes.forEach((h, i) => {
    const w = T.was[i], u = bodyOf(a, h);
    if (h.deaths > w.d) {
      const n = by.findIndex((k) => a.heroes[k].side !== h.side), k = n < 0 ? -1 : by.splice(n, 1)[0];
      act(DEED.kill, who(h.side === 'player' ? 'enemy' : 'player'), { by: k, who: i, loose: k < 0 });
      if (h.me) {
        const mates = a.heroes.some((o) => { const m = o !== h && o.side === h.side ? bodyOf(a, o) : null; return m && dist(m.pos, w) < NEAR; });
        T.falls.push({ tower: h.woes.some((x) => (x.what === '포탑' || x.what === '본진') && x.at > t - 5), alone: !mates && new Set(h.woes.flatMap((x) => (x.who === null ? [] : [x.who]))).size >= 2 });
      }
    }
    w.k = h.kills; w.d = h.deaths; if (u) { w.x = u.pos.x; w.y = u.pos.y; }
  });
  const flood = t >= floodAt(a);
  if (T.towers.length) {
    const up = new Set(a.b.units.flatMap((u) => (u.hp > 0 ? [u.uid] : [])));
    for (const w of T.towers) if (!up.has(w.uid)) act(DEED.tower, who(w.side === 'player' ? 'enemy' : 'player'), { tier: w.tier, road: w.road, loose: flood });
    T.towers = T.towers.filter((w) => up.has(w.uid));
  }
  // 거수: 잡은 편의 영웅에게 막 힘이 붙었다. 아무에게도 붙지 않았으면 누가 잡았는지 알 수 없으니 적지 않는다
  const giants = giantsUp(a);
  if (giants < T.giants) { const h = a.heroes.find((o) => o.buffs.giant > t + BEASTS.giant.lasts - 1); if (h) act(DEED.giant, who(h.side)); }
  T.giants = giants;
  const laid = a.skyway?.laid;
  if (laid) { const was = T.laid ?? laid; for (const s of [0, 1] as const) for (let n = was[s]; n < laid[s]; n++) act(DEED.bridge, s); T.laid = [laid[0], laid[1]]; }
  const lit = a.mirrors?.laid;
  if (lit) { const was = T.lit ?? lit; for (const s of [0, 1] as const) for (let n = was[s]; n < lit[s]; n++) act(DEED.mirror, s); T.lit = [lit[0], lit[1]]; }
  const bag = bagText(me); if (bag !== T.bag) { T.bag = bag; T.boughtAt = t; }
  if (t - T.from >= T.line.length * STRIDE) T.line.push(gap(a));
  if (a.winner) {
    const goal = RULES[a.rule].kills, full = goal > 0 && killsOf(a, a.winner) >= goal;
    act(full ? DEED.goal : DEED.core, who(a.winner), { loose: !full && flood });
    T.out = T.from > 30 ? null : review(a, T, gap(a));
  }
}

/* ───────────── 끝난 뒤의 셈 ───────────── */

/** 시간이 가까운 일끼리 묶는다 */
function bunch(acts: Act[], still: number, long: number): Act[][] {
  const out: Act[][] = [];
  for (const x of acts) { const l = out[out.length - 1]; if (l && x.t - l[l.length - 1].t <= still && x.t - l[0].t <= long) l.push(x); else out.push([x]); }
  return out;
}
/** 같은 편이 한 같은 일을 하나로 셈한다. 차례는 처음 벌어진 때를 따른다 */
function deedsIn(l: Act[], goal: number): Deed[] {
  const by = new Map<string, Act[]>();
  for (const x of l) { const k = `${x.k} ${x.s} ${x.loose}`; by.set(k, [...(by.get(k) ?? []), x]); }
  return [...by.values()].map((g) => {
    const f = g[0], n = f.k === DEED.goal ? goal : g.length, base = { k: f.k, s: f.s, n, x: 0, y: 0, z: 0, loose: f.loose ? 1 : 0 };
    if (f.k === DEED.kill) return { ...base, x: new Set(g.map((x) => x.who)).size, y: n === 1 ? f.who : 0, z: g.filter((x) => x.by === 0).length };
    return f.k === DEED.tower && n === 1 ? { ...base, x: f.tier, y: f.road + 1 } : base;
  });
}

const POINTS = 40, tens = (n: number): number => Math.round(n / 10) * 10 || 0;
export function review(a: ArenaState, T: Tape, end: number): Review {
  const t = Math.max(1, a.b.time - T.from), w = who(a.winner!), sign = w ? -1 : 1, R = RULES[a.rule];
  // 마지막 칸은 끝난 순간의 값
  const at = (s: number): number => { const k = Math.max(0, s - T.from) / STRIDE, i = Math.floor(k), last = T.line.length - 1; if (i >= last) { const from = last * STRIDE, room = t - from; return room <= 0 ? end : T.line[last] + (end - T.line[last]) * Math.min(1, (s - T.from - from) / room); } return T.line[i] + (T.line[i + 1] - T.line[i]) * (k - i); };
  const line = Array.from({ length: POINTS + 1 }, (_, i) => tens(at(T.from + t * i / POINTS))), top = Math.max(...T.line.map(Math.abs), Math.abs(end));

  // 결정적 순간: 골드가 가장 크게 움직인 때 셋과 마지막
  const beatOf = (l: Act[]): Beat => {
    const from = at(l[0].t - 2), gold = tens(at(Math.min(a.b.time, l[l.length - 1].t + 4)) - from), ours = l.filter((x) => x.s === 0).length;
    return { t: Math.round(l[0].t), to: Math.round(l[l.length - 1].t), gold, was: tens(from), lead: Math.abs(gold) >= 100 ? (gold > 0 ? 0 : 1) : ours * 2 >= l.length ? 0 : 1, deeds: deedsIn(l, R.kills) };
  };
  // 마지막 순간은 승부를 낸 일에서 거꾸로 거슬러 묶는다
  const tail = T.acts.length; let k = tail - 1; while (k > 0 && T.acts[k].t - T.acts[k - 1].t <= 20 && a.b.time - T.acts[k - 1].t <= 45) k--;
  const last: Beat = { ...beatOf(T.acts.slice(k)), lead: w };
  const floor = 200 * R.gold, rest = bunch(T.acts.slice(0, k), 12, 40).map(beatOf).filter((b) => Math.abs(b.gold) >= floor);
  const beats = [...rest.sort((p, q) => Math.abs(q.gold) - Math.abs(p.gold)).slice(0, 3).filter((x, i) => !i || Math.abs(x.gold) >= top * 0.1).sort((p, q) => p.t - q.t), last];

  const marks: Mark[] = T.acts.filter((x) => x.k !== DEED.kill).map((x) => ({ t: Math.round(x.t), k: x.k, s: x.s }));
  for (const f of bunch(T.acts.filter((x) => x.k === DEED.kill), 10, 30)) if (f.length >= 3) { const b = beatOf(f), us = f.filter((x) => x.s === 0).length, foe = f.length - us; marks.push({ t: b.t, k: DEED.kill, s: us > foe ? 0 : us < foe ? 1 : b.gold >= 0 ? 0 : 1 }); }
  marks.sort((p, q) => p.t - q.t);

  // 이긴 편에서 본 골드의 흐름
  const small = Math.max(150, top * 0.05), run = [...T.line, end].map((n) => n * sign); let turn = run.length - 1; while (turn > 0 && run[turn - 1] > 0) turn--;
  const since = Math.min(t, turn * STRIDE), worst = Math.min(0, ...run.slice(0, turn + 1)), fin = end * sign;
  const trend = fin <= -small ? { k: TREND.behind, at: 0, gold: tens(-fin) } : fin < small ? { k: TREND.even, at: 0, gold: 0 }
    : since <= 60 ? { k: TREND.always, at: 0, gold: 0 } : { k: worst <= -2 * small ? TREND.comeback : TREND.since, at: Math.round(since), gold: tens(-worst) };
  const count = (kind: number): [number, number] => [0, 1].map((s) => T.acts.filter((x) => x.k === kind && x.s === s && !x.loose).length) as [number, number];
  return { heroes: a.heroes.map((h) => h.def.key), t: Math.max(1, Math.round(a.b.time)), win: w === 0, line, marks: marks.slice(-60), beats, tips: tipsOf(a, T), trend, towers: count(DEED.tower), giants: count(DEED.giant) };
}

/** 수로 근거를 댈 수 있을 때만 한두 마디 */
export function tipsOf(a: ArenaState, T: Tape): Tip[] {
  const h = a.heroes[0], n = T.falls.length, under = T.falls.filter((f) => f.tower).length, alone = T.falls.filter((f) => f.alone).length, tips: Tip[] = [], good: Tip[] = [];
  if (under >= 2 && under * 2 >= n) tips.push({ k: TIP.tower, n: under, of: n, i: 0 });
  if (alone >= 2 && alone * 2 >= n) tips.push({ k: TIP.alone, n: alone, of: n, i: 0 });
  const idle = Math.round(a.b.time - T.boughtAt);
  if (h.gold >= 1200 && idle >= 150 && nextUp(a, h)) tips.push({ k: TIP.gold, n: Math.floor(h.gold), of: idle, i: 0 });
  // 막타: 곁에서 쓰러진 병사의 열에 여섯 넘게 놓쳤을 때
  const lost = a.diary?.lost ?? 0, near = lost + h.cs;
  if (lost >= 25 && lost >= near * 0.6) tips.push({ k: TIP.last, n: lost, of: near, i: 0 });
  // 켜고 끄는 스킬(대기 1초)은 많이 쓰는 것이 좋은 것이 아니므로 뺀다
  const low = [0, 1, 2, 3].filter((i) => h.def.skills[i].cd >= 4 && T.could[i] >= (i === 3 ? 3 : 10) && T.casts[i] <= T.could[i] * 0.12).sort((p, q) => T.casts[p] / T.could[p] - T.casts[q] / T.could[q])[0];
  if (low !== undefined) tips.push({ k: TIP.skill, n: T.casts[low], of: Math.floor(T.could[low]), i: low });
  const all = killsOf(a, 'player'), mine = h.kills + h.assists;
  if (!n && a.b.time >= 300) good.push({ k: TIP.alive, n: 0, of: 0, i: 0 });
  if (all >= 8 && mine >= all * 0.7) good.push({ k: TIP.team, n: mine, of: all, i: 0 });
  return [...good.slice(0, tips.length ? 1 : 2), ...tips].slice(0, 2);
}
