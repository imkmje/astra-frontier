/**
 * 모스의 규칙.
 * 「앞에 선 이」: 곁의 우리 영웅이 입을 피해의 일부를 대신 받는다. 대신 받은 몫은 체력에서 곧바로 덜어 내고 hurt 를 다시 부르지 않으므로,
 * 나눠 받은 피해가 또 나뉘거나 되돌아가지 않는다. 모스가 둘이면 먼저 센 하나만 받고, 병과의 나눠 받기(trait.ts 의 borne)는 모스가 받고 남은 것에 한 번만 더 걸린다.
 * 「모두의 앞에」 동안에는 이 몫과 거리가 커지고, 그동안 입은 피해를 세어 두었다가 끝날 때 일부를 돌려준다.
 * 「자리 바꾸기」: 컴퓨터 모스는 사람이 정말 위험할 때(wants)만 바꾼다. 더 위험한 자리로 보내는 일은 두뇌(frontai.ts)가 거른다.
 * 바위·바꾼 자리·도발·궁극기는 모두 a.fronts 에 자료로만 적는다. 주사위는 쓰지 않는다.
 */
import { sound } from '../engine/fx';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { art, by, noteHit } from './diary';
import { vigor } from './grade';
import { taunt } from './hatch';
import type { ArenaSkill } from './heroes';
import { openSpot, rooted } from './links';
import { away } from './phase';
import { locked } from './rove';
import { blast, bodyOf, boost, d2, dist, guarded, heal, inSky, pop, preyOf, stun, type ArenaState, type HeroSt, type HitFrom } from './rules';
import { slipTow } from './tow';

/** 앞에 선 이: 반경 · 대신 받는 몫 · 그 가운데 모스가 입는 몫 · 체력이 이 아래면 멈춘다 */
export const STAND = { r: 170, share: 0.2, bear: 0.6, keep: 0.15 };
/** 돌 던지기: 떨어지기까지 · 묶는 시간 · 바위가 남는 시간 · 가려 주는 반경 · 덜 입는 피해 */
export const ROCK = { late: 0.45, stun: 0.6, sec: 5, r: 120, cut: 0.1 };
/** 자리 바꾸기: 고른 자리에서 우리 영웅을 찾는 거리 · 회복(최대 체력) · 모스가 선 자리의 반경 · 묶는 시간 */
export const TRADE = { pick: 110, heal: 0.1, r: 130, stun: 0.8 };
/** 이리 와: 부르기까지 · 도발 · 그동안 덜 입는 피해 */
export const COME = { late: 0.2, sec: 1.2, cut: 0.25 };
/** 모두의 앞에: 이어지는 시간 · 반경 · 대신 받는 몫 · 돌려주는 몫 · 돌려주는 피해의 위 끝(아래 끝의 몇 배) · 되돌리는 반경 · 묶는 시간 */
export const AHEAD = { sec: 5, r: 600, share: 0.5, back: 0.5, most: 2.5, blast: 250, stun: 0.8 };
/** 컴퓨터 모스가 사람과 자리를 바꾸는 때: 남은 체력의 몫 · 방금 맞은 뒤의 시간 */
export const ASK = { hp: 0.35, hurt: 1 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.2;

export type FrontKind = 'rock' | 'trade' | 'come' | 'ahead';
export interface Front {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: FrontKind; hero: number; side: Side;
  /** 바위: 떨어질 자리 · 자리 바꾸기: 모스가 선 자리 · 그 밖: 모스의 발밑 */ pos: Vec2;
  /** 바위: 던진 자리 · 자리 바꾸기: 구한 영웅이 선 자리 */ from: Vec2;
  r: number; dmg: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 끝난 때 */ gone: number;
  /** 자리를 바꾼 우리 영웅 */ uid: number | null;
  /** 모두의 앞에: 그동안 입은 피해 */ bank: number;
  /** 이미 일으킨 횟수 */ n: number; /** 마지막으로 맞히거나 터진 때 (그림만) */ hitAt: number;
}
/** 그림만 쓴다: 마지막으로 대신 받은 때 · 그 우리 영웅 · 지금까지 대신 받은 피해 */
export interface HeroFront { at: number; to: number; sum: number }
export const newFront = (): HeroFront => ({ at: -9, to: -1, sum: 0 });
export const FRONTS: ReadonlySet<string> = new Set(['rockthrow', 'standin', 'comeon', 'infront']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
/** 아직 이어지는 것인가 */
export const live = (a: ArenaState, p: Front): boolean => !p.gone && a.b.time < p.until + 1e-6;
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
const make = (a: ArenaState, h: HeroSt, kind: FrontKind, pos: Vec2, from: Vec2, r: number, dmg: number, late: number, sec: number): Front => {
  const now = a.b.time, e: Front = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, from: { ...from }, r, dmg, born: now, at: now + late, until: now + late + sec, gone: 0, uid: null, bank: 0, n: 0, hitAt: -9 };
  a.fronts.push(e); return e;
};

/* ───────────── 살펴보기 ───────────── */

/** 지금 모두의 앞에 서 있나 */
export const aheadOf = (a: ArenaState, h: HeroSt): Front | null => (a.fronts.length ? a.fronts.find((p) => p.kind === 'ahead' && p.hero === h.id && live(a, p)) ?? null : null);
/** 이 몸을 가려 주는 바위가 있나 */
export const sheltered = (a: ArenaState, t: UnitState): boolean => a.fronts.length > 0 && a.fronts.some((p) => p.kind === 'rock' && p.side === t.side && p.n > 0 && live(a, p) && d2(p.pos, t.pos) <= ROCK.r ** 2);
/** 바위 곁의 우리 영웅이 덜 입는 피해의 몫 (rules.ts 의 hurt 가 부른다) */
export const rockCut = (a: ArenaState, t: UnitState): number => (sheltered(a, t) ? ROCK.cut : 0);
/** 이 영웅의 피해를 대신 받을 모스와 그 몫. 없으면 null */
export function standFor(a: ArenaState, who: HeroSt, t: UnitState): { q: HeroSt; u: UnitState; share: number; up: Front | null } | null {
  let best: { q: HeroSt; u: UnitState; share: number; up: Front | null } | null = null;
  for (const q of a.heroes) {
    if (q.def.key !== 'mos' || q === who || q.side !== who.side) continue; const u = bodyOf(a, q); if (!u || away(a, u)) continue;
    const up = aheadOf(a, q), near = d2(u.pos, t.pos); if (up ? near > AHEAD.r ** 2 : near > STAND.r ** 2 || u.hp < u.stats.maxHp * STAND.keep) continue;
    if (!best || up && !best.up) best = { q, u, share: up ? AHEAD.share : STAND.share, up };
  }
  return best;
}
/** 컴퓨터 모스가 이 우리 영웅과 자리를 바꿔도 되나. 사람의 영웅은 체력이 얼마 남지 않았고 막 맞고 있을 때만 */
export const wants = (a: ArenaState, h: HeroSt, o: HeroSt, v: UnitState): boolean => !h.ai || o.ai || v.hp < v.stats.maxHp * ASK.hp && a.b.time - o.lastHurt < ASK.hurt;
/** 지금 자리를 바꿀 수 있는 몸인가: 떠 있거나 사라졌거나 달리는 중이면 안 된다 */
const movable = (a: ArenaState, o: HeroSt, v: UnitState): boolean => v.hp > 0 && !inSky(a, v) && !away(a, v) && !guarded(a, v) && !o.trip && !locked(a, o) && !a.runs.some((r) => 'uid' in r && r.uid === v.uid && (r.kind === 'dive' || r.kind === 'descent' || r.kind === 'lance' || r.kind === 'train'));
const range = (h: HeroSt): number => h.def.skills[1].range;
/** 닿는 우리 영웅들 (가까운 차례가 아니라 영웅 번호 차례) */
export const mates = (a: ArenaState, h: HeroSt): Array<{ o: HeroSt; v: UnitState }> => { const u = bodyOf(a, h); return u ? a.heroes.flatMap((o) => { const v = o !== h && o.side === h.side ? bodyOf(a, o) : null; return v && dist(v.pos, u.pos) <= range(h) + v.radius && movable(a, o, v) && wants(a, h, o, v) ? [{ o, v }] : []; }) : []; };
/** 그 자리를 골랐을 때 바뀔 우리 영웅 (끌어 겨눌 때 미리 보여 준다) */
export const tradeMark = (a: ArenaState, h: HeroSt, at: Vec2): UnitState | null => mates(a, h).map(({ v }) => ({ v, d: dist(v.pos, at) - v.radius })).filter((m) => m.d <= TRADE.pick).sort((p, q) => p.d - q.d)[0]?.v ?? null;
/** 짧게 눌렀을 때: 가장 위험한 우리 영웅. 막 맞은 이를 먼저, 그 가운데 체력이 가장 낮은 이 */
export const tradeAim = (a: ArenaState, h: HeroSt): Vec2 | null => { const now = a.b.time, w = (m: { o: HeroSt; v: UnitState }) => m.v.hp / m.v.stats.maxHp + (now - m.o.lastHurt < 2.5 ? 0 : 1), m = mates(a, h).sort((p, q) => w(p) - w(q))[0]; return m ? { ...m.v.pos } : null; };
/** 지금 못 쓰는 까닭 (쓸 수 있으면 빈 글). at 은 고른 자리 */
export function frontNo(a: ArenaState, h: HeroSt, s: ArenaSkill, at?: Vec2): string {
  if (s.id !== 'standin') return ''; const u = bodyOf(a, h); if (!u) return ''; if (rooted(a, u)) return '발이 묶여 자리를 바꿀 수 없습니다';
  if (!mates(a, h).length) return '바꿀 우리 영웅이 가까이 없습니다'; return at && !tradeMark(a, h, at) ? '고른 자리에 우리 영웅이 없습니다' : '';
}

/* ───────────── 대신 받기 ───────────── */

/** 모스가 대신 받는다. 남은 피해를 돌려준다 (rules.ts 의 hurt 가 부른다) */
export function stood(a: ArenaState, who: HeroSt, t: UnitState, dmg: number, src: HeroSt | null, from: HitFrom): number {
  if (dmg <= 0) return dmg; const m = standFor(a, who, t); if (!m) return dmg; const { q, u, share, up } = m, cut = dmg * share, bear = cut * STAND.bear, part = Math.max(0, Math.min(bear, u.hp - 1)), now = a.b.time;
  u.hp -= part; u.hurtAt = now; if (part >= 1) u.hitFlash = 0.08; if (up) up.bank += bear; q.front.at = now; q.front.to = who.id; q.front.sum += cut;
  q.taken += part; q.lastHurt = now; q.recallAt = 0; if (src) src.dealt += part; if (from.hero === 0) noteHit(a, a.info.get(u.uid)!, part, from);
  return dmg - cut;
}
/** 모두의 앞에 선 모스는 쓰러지지 않는다. 그동안 입은 피해를 세어 둔다 */
export function endures(a: ArenaState, who: HeroSt, t: UnitState, dmg: number): number {
  const p = who.def.key === 'mos' ? aheadOf(a, who) : null; if (!p) return dmg; p.bank += dmg; return Math.min(dmg, Math.max(0, t.hp - 1));
}
/** 끝날 때 돌려줄 피해 */
export const payback = (p: Front): number => Math.max(p.dmg, Math.min(p.dmg * AHEAD.most, p.bank * AHEAD.back));

/* ───────────── 스킬 ───────────── */

/** 둘의 자리를 맞바꾼다 */
function trade(a: ArenaState, h: HeroSt, u: UnitState, v: UnitState, D: number): void {
  const now = a.b.time, o = a.heroes.find((x) => x.uid === v.uid)!, mine = { ...u.pos }, his = { ...v.pos };
  slipTow(a, u.uid); slipTow(a, v.uid); u.pos = openSpot(his, mine); v.pos = openSpot(mine, his);
  for (const [x, q] of [[h, u], [o, v]] as const) { x.movedAt = now; x.recallAt = 0; x.brain.think = Math.min(x.brain.think, now); q.vel.x = q.vel.y = 0; q.leapFrom = undefined; }
  const p = make(a, h, 'trade', u.pos, v.pos, TRADE.r, D, 0, 0.05); p.uid = v.uid; p.hitAt = now; u.facing = u.turretAngle = Math.atan2(u.pos.y - v.pos.y, u.pos.x - v.pos.x); // 구한 이를 등지고 선다
  heal(a, v, v.stats.maxHp * TRADE.heal); blast(a, h.side, u.pos, TRADE.r, D, { hero: h.id, uid: h.uid }, (t) => stun(a, t, TRADE.stun));
  if (o.me) pop(a, v.pos, '모스가 대신 나섰습니다', 'note', true); jolt(a, h, 0.4, o.me ? 0.15 : 0.1); sound(a.b, 'boomSmall', u.pos); sound(a.b, 'thrust', v.pos);
}
export function useFront(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, D: number): void {
  switch (sk.id) {
    case 'rockthrow': make(a, h, 'rock', openSpot(p, u.pos), u.pos, sk.size, D, ROCK.late, ROCK.sec * vigor()); return;
    case 'standin': { const v = tradeMark(a, h, p); if (v) trade(a, h, u, v, D); return; }
    case 'comeon': make(a, h, 'come', u.pos, u.pos, sk.size, D, COME.late, COME.sec * vigor()); boost(a, h, sk.id, COME.late + COME.sec, { taken: COME.cut }); return;
    case 'infront': make(a, h, 'ahead', u.pos, u.pos, sk.size, D, 0, AHEAD.sec * vigor()); jolt(a, h, 0.5, 0.25); return;
  }
}
/** 쓰러지거나 자리를 새로 잡으면 몸에 붙은 것은 걷힌다. 던져 둔 바위는 남는다 */
export function clearFront(a: ArenaState, h: HeroSt): void { for (const p of a.fronts) if (!p.gone && p.hero === h.id && p.kind !== 'rock') p.gone = a.b.time; h.front = { ...newFront(), sum: h.front.sum }; }
/** 연습 판을 되돌릴 때: 바위까지 거둔다 */
export function dropRocks(a: ArenaState, h: HeroSt): void { for (const p of a.fronts) if (!p.gone && p.hero === h.id) p.gone = a.b.time; }

/** 물리 한 번마다 */
export function tickFront(a: ArenaState): void {
  if (!a.fronts.length) return; const now = a.b.time;
  for (const p of by([...a.fronts])) {
    if (p.gone) continue; const h = a.heroes[p.hero], u = bodyOf(a, h), from: HitFrom = { hero: h.id, uid: h.uid };
    switch (p.kind) {
      case 'rock':
        if (!p.n) { if (!due(a, p.at)) break; p.n = 1; p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => stun(a, t, ROCK.stun)); jolt(a, h, 0.35, 0.12); sound(a.b, 'boomSmall', p.pos); break; }
        if (due(a, p.until)) p.gone = now; break;
      case 'come':
        if (!u) { p.gone = now; break; } p.pos = { ...u.pos };
        if (!p.n) { if (!due(a, p.at)) break; p.n = 1; p.hitAt = now; for (const t of [...preyOf(a, p.side)]) if (d2(t.pos, u.pos) <= (p.r + t.radius) ** 2) taunt(a, u, t, COME.sec); jolt(a, h, 0.25, 0.08); break; }
        if (due(a, p.until)) p.gone = now; break;
      case 'ahead':
        if (!u) { p.gone = now; break; } p.pos = { ...u.pos }; if (!due(a, p.until)) break;
        p.gone = p.hitAt = now; p.n = 1; blast(a, p.side, p.pos, AHEAD.blast, payback(p), from, (t) => stun(a, t, AHEAD.stun)); jolt(a, h, 0.8, 0.4); sound(a.b, 'boomBig', p.pos); break;
      case 'trade': if (due(a, p.until)) p.gone = now; break;
    }
  }
  a.fronts = a.fronts.filter((p) => !p.gone || now < p.gone + FADE);
}
/** 이름표에 붙는 글 */
export function frontWord(a: ArenaState, u: UnitState): string {
  if (!a.fronts.length) return ''; const h = a.heroes.find((x) => x.uid === u.uid); if (!h) return '';
  if (aheadOf(a, h)) return '쓰러지지 않음'; const m = standFor(a, h, u); return m?.up ? '모스가 앞에' : sheltered(a, u) ? '바위 곁' : '';
}
