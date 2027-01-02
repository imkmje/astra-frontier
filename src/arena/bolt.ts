/**
 * 이르마의 규칙.
 * 「벼락 기록」: 이르마의 벼락에 맞은 적의 몸(UnitInfo.logged)에 끝나는 때와 적은 이를 남긴다. 피해를 늘리는 일은 rules.ts 의 hurt 가 boltMul 로 묻는다. 벼락을 처음 맞을 때의 피해에는 들지 않는다.
 * 「피뢰침」: 이르마의 평타가 반경 안의 적에게 닿을 때마다 번개 하나, 벼락 예고와 궁극기의 벼락은 둘. 다 모이면 둘레의 적을 골라 벼락을 부르고 0부터 다시 모은다.
 * 피뢰침이 부른 벼락과 방전은 번개를 모으지 않는다. 벼락이 벼락을 끝없이 부르지 않게 하려는 것이다.
 * 피뢰침은 길을 막지 않고 부술 수 없다. 서 있는 것, 떨어질 벼락, 방전, 궁극기의 하늘은 모두 a.bolts 에 자료로만 적는다. 주사위는 쓰지 않는다.
 */
import { sound } from '../engine/fx';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { cue } from './audio';
import { art, by } from './diary';
import { vigor } from './grade';
import type { ArenaSkill } from './heroes';
import { openSpot } from './links';
import { away } from './phase';
import { bodyOf, d2, dist, guarded, heroOf, hurt, inSky, isTroop, kindOf, preyOf, seen, stun, type ArenaState, type HeroSt, type UnitInfo } from './rules';

/** 벼락 기록: 남는 시간 · 이르마에게 더 입는 피해 */
export const LOG = { sec: 6, more: 0.12 };
/** 피뢰침: 세울 수 있는 수 · 서 있는 시간 · 번개를 모으는 반경 · 다 모인 수 · 다른 벼락이 주는 번개 / 부르는 벼락: 떨어지기까지 · 반경 · 묶는 시간 */
export const ROD = { most: 2, sec: 20, r: 260, full: 6, feed: 2, late: 0.5, blast: 80, stun: 0.5 };
/** 벼락 예고: 떨어지기까지 · 묶는 시간 */
export const CALL = { late: 1, stun: 0.9 };
/** 방전: 터지기까지 · 반경 · 번개 하나마다 세지는 몫 · 묶는 시간 · 둘째 피뢰침에 겹쳐 맞을 때의 몫 */
export const SURGE = { late: 0.2, r: 180, each: 0.2, stun: 0.5, twice: 0.5 };
/** 하늘이 고른 자리: 하늘이 어두워지기까지 · 벼락 수 · 사이 · 이르마 둘레의 반경 · 표시가 뜨고 떨어지기까지 · 벼락의 반경 · 앞자리를 겨눌 때 내다보는 몫 · 한 영웅이 맞는 수 · 벼락 하나가 묶는 시간 · 한 영웅이 묶이는 시간의 합계 */
export const SKY = { dark: 0.4, n: 10, gap: 0.35, r: 620, late: 0.45, blast: 46, lead: 0.8, most: 4, stun: 0.3, hold: 1 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1;

export type BoltKind = 'rod' | 'strike' | 'surge' | 'sky';
/** 어디서 온 벼락인가: 피뢰침 · 벼락 예고 · 궁극기 */
export type BoltFrom = 'rod' | 'call' | 'sky';
export interface Bolt {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: BoltKind; hero: number; side: Side; pos: Vec2; r: number; dmg: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 끝난 때 */ gone: number;
  /** 피뢰침에 모인 번개 · 궁극기가 부른 벼락 수 · 이미 떨어졌으면 1 */ n: number;
  /** 마지막으로 번개가 모이거나 벼락이 떨어진 때 (그림만) */ hitAt: number;
  /** 벼락: 어디서 왔나 · 부른 피뢰침이나 궁극기의 번호 */ from?: BoltFrom; of?: number;
  /** 방전: 터지는 피뢰침마다 자리와 모여 있던 번개 */ spots?: Array<{ x: number; y: number; n: number }>;
  /** 궁극기: 영웅마다 겨눈 수 · 맞은 수 · 묶인 시간 */ tally?: Array<{ uid: number; aim: number; hit: number; held: number }>;
}
/** 몸에 남은 기록: 끝나는 때 · 적은 이르마 */
export interface Logged { until: number; by: number; at: number }
export const BOLTS: ReadonlySet<string> = new Set(['boltrod', 'boltcall', 'discharge', 'skypick']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
export const live = (a: ArenaState, p: Bolt): boolean => !p.gone && a.b.time < p.until + 1e-6;
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
const make = (a: ArenaState, h: HeroSt, kind: BoltKind, pos: Vec2, r: number, dmg: number, late: number, sec: number): Bolt => {
  const now = a.b.time, e: Bolt = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { x: pos.x, y: pos.y }, r, dmg, born: now, at: now + late, until: now + late + sec, gone: 0, n: 0, hitAt: -9 };
  a.bolts.push(e); return e;
};

/* ───────────── 살펴보기 ───────────── */

/** 이 이르마가 세워 둔 피뢰침 (먼저 세운 차례) */
export const rodsOf = (a: ArenaState, h: HeroSt): Bolt[] => (a.bolts.length ? a.bolts.filter((p) => p.kind === 'rod' && p.hero === h.id && live(a, p)) : []);
/** 이 적에게 평타가 닿으면 번개가 모일 피뢰침 */
export const nearRods = (a: ArenaState, h: HeroSt, p: Vec2, more = 0): Bolt[] => rodsOf(a, h).filter((q) => d2(q.pos, p) <= (q.r + more) ** 2);
/** 방전이 닿는 자리인가 */
export const inSurge = (a: ArenaState, h: HeroSt, t: UnitState): boolean => rodsOf(a, h).some((q) => d2(q.pos, t.pos) <= (SURGE.r + t.radius) ** 2);
/** 지금 못 쓰는 까닭 (쓸 수 있으면 빈 글) */
export const boltNo = (a: ArenaState, h: HeroSt, s: ArenaSkill): string => (s.id === 'discharge' && !rodsOf(a, h).length ? '세워 둔 피뢰침이 없습니다' : '');
/** 기록에 남아 있는 적인가 */
export const loggedBy = (a: ArenaState, i: UnitInfo | undefined, h: HeroSt): boolean => !!i?.logged && i.logged.by === h.id && a.b.time < i.logged.until;
/** 벼락 기록이 늘리는 피해 (rules.ts 의 hurt 가 부른다) */
export const boltMul = (a: ArenaState, src: HeroSt, i: UnitInfo | undefined): number => (src.def.key === 'irma' && loggedBy(a, i, src) ? 1 + LOG.more : 1);

/* ───────────── 번개 모으기 ───────────── */

function feed(a: ArenaState, h: HeroSt, at: Vec2, n: number, more: number): void {
  for (const q of nearRods(a, h, at, more)) { if (q.n >= ROD.full) continue; q.n = Math.min(ROD.full, q.n + n); q.hitAt = a.b.time; cue(a, 'rodfill', q.pos, h.me); }
}
/** 이르마의 평타가 닿았다 (rules.ts 의 updateShots 가 부른다) */
export function rodCharge(a: ArenaState, h: HeroSt, t: UnitState): void { if (h.def.key === 'irma' && a.bolts.length) feed(a, h, t.pos, 1, t.radius); }

/* ───────────── 벼락 ───────────── */

/** 벼락을 맞힐 수 있는 몸: 건물이 아니고, 떠 있거나 사라지지 않았고, 눈에 보인다 */
const open = (a: ArenaState, side: Side, t: UnitState): boolean => t.hp > 0 && !guarded(a, t) && !inSky(a, t) && !away(a, t) && seen(a, side, t);
/** 벼락 하나의 피해를 주고 기록에 남긴다 */
function zap(a: ArenaState, h: HeroSt, t: UnitState, dmg: number, hold: number): void {
  hurt(a, t, dmg, { hero: h.id, uid: h.uid }); const i = a.info.get(t.uid), k = kindOf(a, t); if (t.hp <= 0 || !i) return;
  if (hold > 0) stun(a, t, hold); if (k !== 'tower' && k !== 'core') i.logged = { until: a.b.time + LOG.sec, by: h.id, at: a.b.time };
}
const strike = (a: ArenaState, h: HeroSt, from: BoltFrom, pos: Vec2, r: number, dmg: number, late: number, of?: number): Bolt => { const p = make(a, h, 'strike', pos, r, dmg, late, 0.05); p.from = from; p.of = of; cue(a, 'boltmark', p.pos, h.me); return p; };
/** 다 모인 피뢰침이 고르는 적: 영웅을 먼저, 그 밖에는 곁에 적이 많은 쪽. 건물은 고르지 않는다 */
export function rodPick(a: ArenaState, p: Bolt): UnitState | null {
  const l = [...preyOf(a, p.side)].filter((t) => { const k = kindOf(a, t); return (k === 'hero' || k === 'beast' || isTroop(k)) && open(a, p.side, t) && d2(t.pos, p.pos) <= (p.r + t.radius) ** 2; });
  const w = (t: UnitState): number => (heroOf(a, t) ? 1000 - dist(t.pos, p.pos) / 10 : l.filter((q) => d2(q.pos, t.pos) <= (ROD.blast + q.radius) ** 2).length + t.hp / t.stats.maxHp * 0.1);
  return l.map((t) => ({ t, w: w(t) })).sort((x, y) => y.w - x.w || x.t.uid - y.t.uid)[0]?.t ?? null;
}
const row = (p: Bolt, uid: number) => { p.tally ??= []; let t = p.tally.find((x) => x.uid === uid); if (!t) p.tally.push(t = { uid, aim: 0, hit: 0, held: 0 }); return t; };
/** 궁극기가 다음으로 고르는 적: 지금 체력이 많은 영웅부터(둘 이상이면 같은 영웅을 잇달아 고르지 않는다), 다 골랐으면 병사 */
export function skyPick(a: ArenaState, p: Bolt): UnitState | null {
  const l = [...preyOf(a, p.side)].filter((t) => open(a, p.side, t) && d2(t.pos, p.pos) <= (p.r + t.radius) ** 2), hp = (x: UnitState, y: UnitState) => y.hp - x.hp || x.uid - y.uid;
  const foes = l.filter((t) => heroOf(a, t) && kindOf(a, t) === 'hero' && (p.tally?.find((x) => x.uid === t.uid)?.aim ?? 0) < SKY.most).sort(hp); if (foes.length) return foes.find((t) => t.uid !== p.of) ?? foes[0];
  const men = l.filter((t) => isTroop(kindOf(a, t))).sort(hp); return men.find((t) => t.uid !== p.of) ?? men[0] ?? null;
}
function land(a: ArenaState, h: HeroSt, p: Bolt): void {
  const sky = p.from === 'sky' ? a.bolts.find((q) => q.id === p.of) : undefined; p.n = 1; p.hitAt = a.b.time;
  for (const t of [...preyOf(a, p.side)]) {
    const k = kindOf(a, t), wall = k === 'tower' || k === 'core'; if (p.from !== 'call' && wall || d2(t.pos, p.pos) > (p.r + (sky ? 0 : t.radius)) ** 2) continue; // 궁극기의 벼락은 몸 가운데가 표시 안에 있어야 맞는다
    if (!sky || !heroOf(a, t)) { zap(a, h, t, p.dmg, p.from === 'call' ? CALL.stun : p.from === 'rod' ? ROD.stun : SKY.stun); continue; }
    const m = row(sky, t.uid); if (m.hit >= SKY.most) continue; m.hit++; const sec = Math.max(0, Math.min(SKY.stun * vigor(), SKY.hold - m.held)); m.held += sec; zap(a, h, t, p.dmg, sec / vigor());
  }
  if (p.from !== 'rod') feed(a, h, p.pos, ROD.feed, p.from === 'call' ? p.r : 0);
  cue(a, p.from === 'sky' ? 'boltsky' : 'boltland', p.pos, h.me); sound(a.b, 'boomSmall', p.pos); jolt(a, h, p.from === 'call' ? 0.35 : 0.22, 0.1);
}

/* ───────────── 스킬 ───────────── */

export function useBolt(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, D: number): void {
  switch (sk.id) {
    case 'boltrod': { const l = rodsOf(a, h); for (const q of l.slice(0, Math.max(0, l.length - ROD.most + 1))) q.gone = a.b.time; make(a, h, 'rod', openSpot(p, u.pos), ROD.r, D, 0.25, ROD.sec * vigor()); return; }
    case 'boltcall': strike(a, h, 'call', p, sk.size, D, CALL.late); return;
    case 'discharge': {
      const l = rodsOf(a, h); if (!l.length) return; const e = make(a, h, 'surge', u.pos, SURGE.r, D, SURGE.late, 0.05); e.spots = l.map((q) => ({ x: q.pos.x, y: q.pos.y, n: q.n })).sort((x, y) => y.n - x.n); for (const q of l) { q.n = 0; q.hitAt = a.b.time; } return;
    }
    case 'skypick': make(a, h, 'sky', u.pos, SKY.r, D, SKY.dark, SKY.n * SKY.gap + 0.2); jolt(a, h, 0.3, 0.15); return;
  }
}
/** 쓰러지거나 자리를 새로 잡으면 궁극기의 하늘이 걷힌다. 세워 둔 피뢰침과 이미 예고된 벼락은 남는다 */
export function clearBolt(a: ArenaState, h: HeroSt): void { for (const p of a.bolts) if (!p.gone && p.hero === h.id && p.kind === 'sky') p.gone = a.b.time; }
/** 연습 판을 되돌릴 때: 피뢰침까지 거둔다 */
export function dropRods(a: ArenaState, h: HeroSt): void { for (const p of a.bolts) if (!p.gone && p.hero === h.id) p.gone = a.b.time; }

/** 물리 한 번마다 */
export function tickBolt(a: ArenaState): void {
  if (!a.bolts.length) return; const now = a.b.time;
  for (const p of by([...a.bolts])) {
    if (p.gone) continue; const h = a.heroes[p.hero];
    switch (p.kind) {
      case 'rod': {
        if (due(a, p.until)) { p.gone = now; break; } if (p.n < ROD.full || !due(a, p.at)) break; const t = rodPick(a, p); if (!t) break;
        p.n = 0; p.hitAt = now; strike(a, h, 'rod', t.pos, ROD.blast, p.dmg, ROD.late, p.id); break;
      }
      case 'strike': if (due(a, p.at)) { land(a, h, p); p.gone = now; } break;
      case 'surge': {
        if (!due(a, p.at)) break; p.gone = p.hitAt = now; p.n = 1;
        for (const t of [...preyOf(a, p.side)]) { let n = 0; for (const s of p.spots!) { if (t.hp <= 0 || d2(t.pos, s) > (p.r + t.radius) ** 2) continue; zap(a, h, t, p.dmg * (1 + SURGE.each * s.n) * (n ? SURGE.twice : 1), n ? 0 : SURGE.stun); n++; } }
        for (const s of p.spots!) { cue(a, 'boltland', s, h.me); sound(a.b, 'boomSmall', s); } jolt(a, h, 0.4, 0.15); break;
      }
      case 'sky': {
        const u = bodyOf(a, h); if (!u) { p.gone = now; break; } p.pos = { ...u.pos };
        if (p.n < SKY.n && due(a, p.at + p.n * SKY.gap)) { p.n++; const t = skyPick(a, p); if (t) { if (heroOf(a, t)) row(p, t.uid).aim++; strike(a, h, 'sky', p.n % 2 ? t.pos : { x: t.pos.x + t.vel.x * SKY.late * SKY.lead, y: t.pos.y + t.vel.y * SKY.late * SKY.lead }, SKY.blast, p.dmg, SKY.late, p.id); p.of = t.uid; p.hitAt = now; } } // 선 자리와 걸어가는 앞자리를 번갈아 겨눈다: 곧게 걷기만 하거나 서 있기만 해서는 다 피하지 못한다
        if (due(a, p.until)) p.gone = now; break; // 마지막 벼락이 떨어질 때까지 표를 남겨 둔다 (FADE)
      }
    }
  }
  a.bolts = a.bolts.filter((p) => !p.gone || now < p.gone + FADE);
}
/** 이름표에 붙는 글 */
export function boltWord(a: ArenaState, u: UnitState): string {
  if (!a.heroes.some((h) => h.def.key === 'irma')) return ''; const g = a.info.get(u.uid)?.logged; if (g && a.b.time < g.until && heroOf(a, u)) return '벼락 기록';
  const h = a.heroes.find((x) => x.uid === u.uid); return h && a.bolts.some((p) => p.kind === 'sky' && p.hero === h.id && live(a, p)) ? '하늘을 부르는 중' : '';
}
