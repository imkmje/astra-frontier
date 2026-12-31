/**
 * 도하의 규칙.
 * 괴수를 잡는 데 거들면 그 괴수의 전리품을 얻고, 전리품 하나가 스킬 하나를 판이 끝날 때까지 바꾼다. 전리품은 넷뿐이라 끝없이 세지지 않는다.
 * 사냥할 틈이 없어도 적 영웅과 공성 병사에게서 쇳조각을 모으면 아직 없는 전리품을 손으로 만든다.
 * 땅에 남거나 곧 일어날 것은 a.hunts 에, 전리품과 쇳조각은 영웅(h.hunt)에, 금 간 갑옷은 몸(UnitInfo)에 적는다. 주사위는 쓰지 않는다.
 */
import { art, by, enter } from './diary';
import { dmgOf, vigor } from './grade';
import { sound } from '../engine/fx';
import { STEP } from '../engine/simulation';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { cue } from './audio';
import type { ArenaSkill } from './heroes';
import { segD2 } from './ground';
import { clearPath, rooted } from './links';
import { CAMPS, type CampKind } from './map';
import { blast, bodyOf, cdOf, d2, dist, guarded, heroOf, hurt, inSky, kindOf, leap, pop, preyOf, slow, stun, stunned, unitOf, type ArenaState, type HeroSt, type HitFrom, type Kind, type UnitInfo } from './rules';

/** 전리품: 이름과, 그것이 바꾸는 스킬의 자리 */
export type Trophy = CampKind | 'spring';
export const TROPHIES = ['shell', 'acid', 'spring', 'giant'] as const satisfies readonly Trophy[];
export const TROPHY: Record<Trophy, { name: string; from: string; slot: 0 | 1 | 2 | 3; gives: string }> = {
  shell: { name: '껍질 창날', from: '갑각 수호충', slot: 0, gives: '창을 거두며 한 번 더 긁고 갑옷에 금을 냅니다.' },
  acid: { name: '산 묻은 갈고리', from: '산성 포자충', slot: 1, gives: '닿은 자리에 산이 고여 적이 피해를 입고 느려집니다.' },
  spring: { name: '용수철 창대', from: '쇳조각', slot: 2, gives: '더 멀리 넘고, 내려선 자리의 적이 피해를 입고 느려집니다.' },
  giant: { name: '거수의 턱', from: '대턱 거수', slot: 3, gives: '내리찍은 자리에서 거대한 턱이 솟아 더 넓게 물고 묶습니다.' },
};
/** 전리품: 마지막으로 때리고 이 안에 잡혀야 거든 것 · 쇳조각 몇 개로 하나를 만드나 · 적 영웅 처치나 도움이 주는 조각 · 공성 병사가 주는 조각과 그 거리 · 만드는 차례 */
export const SPOIL = { sec: 12, need: 4, hero: 1, siege: 1, near: 500, order: ['spring', 'shell', 'acid', 'giant'] as readonly Trophy[] };
/** 사냥꾼의 눈: 괴수에게 더 주는 피해 */
export const HUNTER = { more: 0.2 };
/** 창 찌르기: 닿기까지 · 창끝의 길이와 더 아픈 몫 / 껍질 창날: 두 번째까지 · 두 번째의 몫 · 방어력이 깎이는 몫과 시간 */
export const THRUST = { wide: 23, late: 0.16, tip: 75, more: 0.35, again: 0.51, second: 0.4, armor: 0.25, sec: 4 };
/** 갈고리 걸기: 갈고리의 빠르기 · 끌려가는 빠르기 · 굵기의 절반 · 끌려가는 가장 긴 시간 · 느려짐 / 산: 둘레 · 이어지는 시간 · 사이 · 한 번의 몫 · 느려짐 */
export const HOOK = { fly: 1000, pull: 850, wide: 16, sec: 0.8, slow: 0.35, slowFor: 1.2, r: 95, stay: 3, every: 0.5, burn: 0.2, melt: 0.2 };
/** 창대 짚고 넘기: 몸이 떠 있는 시간 · 다음 평타의 힘과 그것이 남는 시간 / 용수철: 더 넘는 거리 · 내려선 둘레 · 느려짐 */
export const VAULT = { air: 0.35, more: 0.4, sec: 3, far: 80, r: 95, slow: 0.3, slowFor: 1.2 };
/** 거수 사냥: 던지기까지 · 창의 빠르기와 굵기의 절반 · 줄이 이어지는 시간 · 줄의 길이 · 서로 끌리는 빠르기(도하, 적) · 느려짐 · 내리찍기까지 · 둘레와 피해(꽂는 창의 몇 배) · 괴수에게 더 아픈 몫 · 빗나갔을 때 돌려받는 대기 / 거수의 턱: 둘레 · 더 아픈 몫 · 묶는 시간 */
export const HUNT = { late: 0.3, fly: 1150, wide: 20, bind: 1.8, rope: 80, tow: 170, haul: 95, slow: 0.35, drop: 0.45, r: 115, mul: 2.2, beast: 0.5, back: 0.5, jaw: 160, bite: 0.25, stun: 0.8 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.6;

export type HuntKind = 'thrust' | 'hook' | 'acid' | 'vault' | 'spear' | 'drop' | 'gain';
export interface Hunt {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: HuntKind; hero: number; side: Side; /** 시작한 자리나 가운데 */ pos: Vec2; /** 겨눈 끝이나 갈고리·창이 지금 있는 자리 */ to: Vec2; r: number; dmg: number; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수 */ n: number; /** 갑자기 치워진 때 */ gone: number;
  /** 전리품이 붙은 모습인가 */ up: boolean;
  /** 걸리거나 꽂힌 적 */ uid: number | null; /** 걸린 때 */ met: number;
  /** 마지막으로 맞은 때 (그림만) */ hitAt: number;
  /** 얻은 전리품 */ what?: Trophy;
}
export interface HeroHunt {
  /** 얻은 전리품과 그때. 넷을 넘지 않고 쓰러져도 잃지 않는다 */ got: Array<{ kind: Trophy; at: number }>;
  /** 쇳조각 */ bits: number;
  /** 괴수가 나오는 자리마다 마지막으로 때린 때 */ bit: Array<{ camp: number; at: number }>;
  /** 넘은 뒤 힘이 실린 평타가 남은 끝 때 */ poised: number;
}
export const newHunt = (): HeroHunt => ({ got: [], bits: 0, bit: [], poised: 0 });
export const HUNTS: ReadonlySet<string> = new Set(['spearthrust', 'cliffhook', 'polevault', 'beasthunt']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
export const coming = (a: ArenaState, p: Hunt): boolean => !p.gone && a.b.time < p.at;
export const lasting = (a: ArenaState, p: Hunt): boolean => !p.gone && a.b.time < p.until;
const stiffKind = (k: Kind): boolean => k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor';
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
/** 스킬의 단계를 타지 않게 표를 내려놓고 한다 */
const bare = (f: () => void): void => { const t = art(); enter(); f(); enter(t); };
const ahead = (p: Vec2, dir: number, l: number): Vec2 => ({ x: p.x + Math.cos(dir) * l, y: p.y + Math.sin(dir) * l });
const make = (a: ArenaState, h: HeroSt, kind: HuntKind, pos: Vec2, r: number, dmg: number, dir: number, late: number, sec: number, up = false): Hunt => {
  const now = a.b.time, e: Hunt = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, to: { ...pos }, r, dmg, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, up, uid: null, met: 0, hitAt: -9 };
  a.hunts.push(e); return e;
};

/* ───────────── 전리품 ───────────── */

export const has = (h: HeroSt, k: Trophy): boolean => h.hunt.got.some((t) => t.kind === k);
/** 그 자리의 스킬을 바꾸는 전리품을 지녔나 */
export const upped = (h: HeroSt, slot: number): boolean => h.def.key === 'doha' && h.hunt.got.some((t) => TROPHY[t.kind].slot === slot);
/** 쇳조각으로 다음에 만들 것 */
export const nextMade = (h: HeroSt): Trophy | null => SPOIL.order.find((k) => !has(h, k)) ?? null;
/** 전리품 하나를 얻는다. 이미 있으면 아무 일도 없다 */
export function gain(a: ArenaState, h: HeroSt, k: Trophy): boolean {
  if (h.def.key !== 'doha' || has(h, k)) return false; h.hunt.got.push({ kind: k, at: a.b.time }); if (!nextMade(h)) h.hunt.bits = 0;
  const u = bodyOf(a, h); if (u) bare(() => { make(a, h, 'gain', u.pos, 40, 0, 0, 0, 1.2).what = k; });
  if (h.me) { cue(a, 'levelUp', undefined, true); if (u) pop(a, u.pos, `전리품: ${TROPHY[k].name}`, 'note', true); } return true;
}
/** 연습 판: 전리품을 달거나 뗀다 */
export function tryOn(a: ArenaState, h: HeroSt, k: Trophy): void { if (!gain(a, h, k)) h.hunt.got = h.hunt.got.filter((t) => t.kind !== k); }
function scrap(a: ArenaState, h: HeroSt, n: number): void {
  if (h.def.key !== 'doha' || !nextMade(h)) return; h.hunt.bits += n;
  const k = nextMade(h); if (k && h.hunt.bits >= SPOIL.need) { h.hunt.bits -= SPOIL.need; gain(a, h, k); }
}
/** 도하가 괴수를 때렸다 (rules.ts 의 hurt 가 부른다) */
export function tracked(a: ArenaState, h: HeroSt, i: UnitInfo): void {
  if (h.def.key !== 'doha' || i.kind !== 'beast' || i.camp === undefined) return; const m = h.hunt.bit.find((x) => x.camp === i.camp); if (m) m.at = a.b.time; else h.hunt.bit.push({ camp: i.camp, at: a.b.time });
}
/** 괴수 자리 하나가 비었다: 거든 도하가 전리품을 얻는다. 막타가 아니어도 된다 */
export function campFell(a: ArenaState, camp: number): void {
  for (const h of a.heroes) if (h.hunt.bit.length && h.uid !== null) { const m = h.hunt.bit.find((x) => x.camp === camp); if (!m) continue; h.hunt.bit = h.hunt.bit.filter((x) => x !== m); if (a.b.time - m.at <= SPOIL.sec) gain(a, h, CAMPS[camp].kind); }
}
/** 공성 병사가 쓰러졌다: 막타를 넣었거나 곁에 있던 도하가 쇳조각을 줍는다 */
export function siegeFell(a: ArenaState, t: UnitState, i: UnitInfo, src: HeroSt | null): void {
  if (i.kind !== 'siege') return; for (const h of a.heroes) { const u = h.def.key === 'doha' && h.side !== t.side ? bodyOf(a, h) : null; if (u && (src === h || d2(u.pos, t.pos) < SPOIL.near ** 2)) scrap(a, h, SPOIL.siege); }
}
/** 적 영웅을 쓰러뜨렸거나 거들었다 */
export function heroFell(a: ArenaState, killer: HeroSt | null, helped: number[]): void { for (const h of a.heroes) if (h.def.key === 'doha' && (h === killer || helped.includes(h.id))) scrap(a, h, SPOIL.hero); }

const BETTER = new Map<ArenaSkill, ArenaSkill>();
/** 전리품이 바꾼 스킬. 닿는 거리와 넓이가 달라지는 것만 새 모양을 돌려준다 */
export function huntForm(h: HeroSt, s: ArenaSkill): ArenaSkill {
  if (s.id !== 'polevault' || !has(h, 'spring')) return s; let l = BETTER.get(s); if (!l) BETTER.set(s, l = { ...s, range: s.range + VAULT.far }); return l;
}
/** 도하가 주는 피해의 배수: 괴수에게 더 아프다 */
export const huntMul = (src: HeroSt | null, i: UnitInfo): number => (src?.def.key === 'doha' && i.kind === 'beast' ? 1 + HUNTER.more : 1);
/** 금 간 갑옷의 방어력 배수 */
export const cracked = (a: ArenaState, i: UnitInfo): number => (i.crackUntil !== undefined && a.b.time < i.crackUntil ? 1 - THRUST.armor : 1);
/** 넘은 뒤의 첫 평타 */
export function poised(a: ArenaState, h: HeroSt): number { if (h.def.key !== 'doha' || a.b.time >= h.hunt.poised) return 1; h.hunt.poised = 0; return 1 + VAULT.more * dmgOf(h, 2); /* 강화하면 이 힘도 는다 */ }
/** 갈고리나 거수의 줄에 매여 있는 것 */
export const bindOf = (a: ArenaState, h: HeroSt): Hunt | null => a.hunts.find((p) => p.kind === 'spear' && p.hero === h.id && p.met > 0 && lasting(a, p)) ?? null;

/* ───────────── 스킬 ───────────── */

export function useHunt(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number): void {
  const now = a.b.time;
  switch (sk.id) {
    case 'spearthrust': { const up = has(h, 'shell'), e = make(a, h, 'thrust', u.pos, sk.range, D, dir, THRUST.late, up ? THRUST.again : 0.05, up); e.to = ahead(u.pos, dir, sk.range); return; }
    case 'cliffhook': {
      const l = Math.max(60, dist(p, u.pos)), e = make(a, h, 'hook', u.pos, l, D, dir, 0, l / HOOK.fly + HOOK.sec, has(h, 'acid')); h.holdUntil = now + l / HOOK.fly; void e; return;
    }
    case 'polevault': {
      const from = { ...u.pos }, up = has(h, 'spring'), to = leap(a, u, p), e = make(a, h, 'vault', to, up ? VAULT.r : 40, D, dir, VAULT.air, 0.05, up); e.to = from;
      u.invulnUntil = now + VAULT.air; h.hunt.poised = now + VAULT.air + VAULT.sec * vigor(); return;
    }
    case 'beasthunt': { const e = make(a, h, 'spear', u.pos, sk.range, D, dir, HUNT.late, sk.range / HUNT.fly + 0.05, has(h, 'giant')); h.holdUntil = now + HUNT.late; void e; return; }
  }
}
/** 쓰러지거나 자리를 새로 잡으면 줄이 끊긴다. 전리품과 쇳조각은 남는다 */
export function clearHunt(a: ArenaState, h: HeroSt): void { const now = a.b.time; for (const p of a.hunts) if (p.hero === h.id && p.kind !== 'gain' && p.kind !== 'acid' && lasting(a, p)) p.gone = now; h.hunt.poised = 0; }

/** 날아가는 것이 이번 걸음에 지난 길에 걸린 첫 적 */
function snag(a: ArenaState, side: Side, from: Vec2, to: Vec2, wide: number, ok: (t: UnitState) => boolean): UnitState | null {
  let best: UnitState | null = null, near = Infinity; for (const t of preyOf(a, side)) { if (stiffKind(kindOf(a, t)) || guarded(a, t) || inSky(a, t) || !ok(t) || segD2(t.pos, from, to) > (wide + t.radius) ** 2) continue; const l = d2(t.pos, from); if (l < near) { near = l; best = t; } } return best;
}
/** 몸을 한 걸음 끈다. 바위에 막히면 false */
function tow(u: UnitState, to: Vec2, by_: number): boolean { const l = dist(u.pos, to); if (l < 1) return true; const k = Math.min(1, by_ / l), p = { x: u.pos.x + (to.x - u.pos.x) * k, y: u.pos.y + (to.y - u.pos.y) * k }; if (!clearPath(p)) return false; u.pos = p; return true; }
/** 내리찍는다 */
function plunge(a: ArenaState, h: HeroSt, p: Hunt): void {
  const u = bodyOf(a, h), up = p.up; p.gone = a.b.time; if (!u) return; const l = dist(u.pos, p.to), k = Math.max(0, l - 26) / (l || 1), dir = Math.atan2(p.to.y - u.pos.y, p.to.x - u.pos.x), from = { ...u.pos };
  leap(a, u, { x: u.pos.x + (p.to.x - u.pos.x) * k, y: u.pos.y + (p.to.y - u.pos.y) * k }); u.facing = u.turretAngle = dir; u.cast = { id: 'dh_drop', at: a.b.time };
  const e = make(a, h, 'drop', p.to, up ? HUNT.jaw : HUNT.r, p.dmg * HUNT.mul * (up ? 1 + HUNT.bite : 1), dir, HUNT.drop, 0.05, up); e.to = from; e.uid = p.uid; h.holdUntil = Math.max(h.holdUntil, a.b.time + HUNT.drop);
}

/** 물리 한 번마다 */
export function tickHunt(a: ArenaState): void {
  const b = a.b, now = b.time;
  for (const p of by([...a.hunts])) {
    if (p.gone || now >= p.until + STEP) continue; const h = a.heroes[p.hero], from: HitFrom = { hero: h.id, uid: h.uid }, u = bodyOf(a, h);
    switch (p.kind) {
      case 'thrust': {
        const N = p.up ? 2 : 1; while (p.n < N && due(a, p.n ? p.born + THRUST.again : p.at)) {
          const second = p.n++ > 0; if (u && !second) p.pos = { ...u.pos }; p.to = ahead(p.pos, p.dir, p.r); p.hitAt = now; let any = false;
          for (const t of [...preyOf(a, p.side)]) {
            if (segD2(t.pos, p.pos, p.to) > (THRUST.wide + t.radius) ** 2) continue; any = true;
            const al = (t.pos.x - p.pos.x) * Math.cos(p.dir) + (t.pos.y - p.pos.y) * Math.sin(p.dir), tip = al >= p.r - THRUST.tip; hurt(a, t, p.dmg * (second ? THRUST.second : tip ? 1 + THRUST.more : 1), from);
            const i = a.info.get(t.uid); if (p.up && !second && i && t.hp > 0 && !stiffKind(i.kind)) i.crackUntil = now + THRUST.sec * vigor();
          }
          sound(b, any ? 'hit' : 'slash', p.to);
        } break;
      }
      case 'hook': {
        if (!u || stunned(a, u)) { p.gone = now; break; }
        if (!p.met) { // 날아간다
          p.pos = { ...u.pos }; const l0 = Math.min(p.r, HOOK.fly * Math.max(0, now - p.born - STEP)), l = Math.min(p.r, HOOK.fly * (now - p.born)), o = ahead(u.pos, p.dir, l0); p.to = ahead(u.pos, p.dir, l);
          const t = snag(a, p.side, o, p.to, HOOK.wide, () => true); if (!t && l < p.r - 1e-6) break;
          p.met = p.hitAt = now; h.holdUntil = 0; if (t) { p.uid = t.uid; p.to = { ...t.pos }; hurt(a, t, p.dmg, from); if (t.hp > 0) slow(a, t, HOOK.slow, HOOK.slowFor); } sound(b, 'hit', p.to); p.until = now + HOOK.sec; break;
        }
        const t = p.uid !== null ? unitOf(a, p.uid) : null; if (t && !inSky(a, t)) p.to = { ...t.pos }; p.pos = { ...u.pos };
        const stop = t ? t.radius + u.radius + 16 : 6, l = dist(p.to, u.pos), hung = rooted(a, u) || l > stop && !tow(u, p.to, Math.min(l - stop, HOOK.pull * STEP));
        if (l <= stop + 1 || hung || due(a, p.until - STEP)) { p.gone = now; h.holdUntil = 0; if (p.up) make(a, h, 'acid', p.to, HOOK.r, p.dmg * HOOK.burn, p.dir, 0.1, HOOK.stay * vigor(), true); } else h.holdUntil = Math.max(h.holdUntil, now + STEP * 2); break;
      }
      case 'acid': while (due(a, p.at + p.n * HOOK.every) && p.at + p.n * HOOK.every < p.until - 0.05) { p.n++; p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => bare(() => slow(a, t, HOOK.melt, HOOK.every + 0.2))); } break;
      case 'vault': if (due(a, p.at) && !p.n++) { p.hitAt = now; if (p.up && u) { p.pos = { ...u.pos }; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => slow(a, t, VAULT.slow, VAULT.slowFor)); jolt(a, h, 0.25, 0.08); sound(b, 'boomSmall', p.pos); } } break;
      case 'spear': {
        if (!u) { p.gone = now; break; } if (!due(a, p.at)) { p.pos = { ...u.pos }; p.to = { ...u.pos }; break; }
        if (!p.met) {
          const l0 = Math.min(p.r, HUNT.fly * Math.max(0, now - p.at - STEP)), l = Math.min(p.r, HUNT.fly * (now - p.at)), t = snag(a, p.side, ahead(p.pos, p.dir, l0), ahead(p.pos, p.dir, l), HUNT.wide, (x) => { const k = kindOf(a, x); return k === 'hero' || k === 'beast'; }); p.to = ahead(p.pos, p.dir, l);
          if (!t) { if (l >= p.r - 1e-6) { p.gone = now; h.cds[3] = Math.min(h.cds[3], cdOf(a, h, 3) * HUNT.back); if (h.me) pop(a, p.to, '빗나감: 대기 시간 절반', 'note'); u.cast = { id: 'dh_back', at: now }; sound(b, 'boomSmall', p.to); } break; }
          p.met = p.hitAt = now; p.uid = t.uid; p.to = { ...t.pos }; p.until = now + HUNT.bind; hurt(a, t, p.dmg * (kindOf(a, t) === 'beast' ? 1 + HUNT.beast : 1), from); jolt(a, h, 0.35, 0.12); sound(b, 'boomSmall', p.to); break;
        }
        const t = p.uid !== null ? unitOf(a, p.uid) : null; if (!t || guarded(a, t) || dist(t.pos, u.pos) > HUNT.rope * 5) { plunge(a, h, p); break; } if (!inSky(a, t)) p.to = { ...t.pos }; p.pos = { ...u.pos };
        bare(() => slow(a, t, HUNT.slow, 0.2)); const l = dist(t.pos, u.pos);
        if (l > HUNT.rope) { if (!stunned(a, u) && !rooted(a, u)) tow(u, t.pos, HUNT.tow * STEP); if (heroOf(a, t) && !inSky(a, t)) tow(t, u.pos, HUNT.haul * STEP); }
        if (due(a, p.until - STEP)) plunge(a, h, p); break;
      }
      case 'drop': if (due(a, p.at) && !p.n++) { p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, p.up ? (t) => stun(a, t, HUNT.stun) : undefined, (t) => (kindOf(a, t) === 'beast' ? 1 + HUNT.beast : 1)); jolt(a, h, 0.8, 0.4); sound(b, 'boomBig', p.pos); } break;
      case 'gain': if (u) p.pos = { ...u.pos }; break;
    }
  }
  a.hunts = a.hunts.filter((p) => now < (p.gone || p.until) + FADE);
}
/** 이름표에 붙는 글 */
export function huntWord(a: ArenaState, u: UnitState): string {
  const h = heroOf(a, u), i = a.info.get(u.uid), l: string[] = []; if (h?.def.key === 'doha' && h.hunt.got.length) l.push(`전리품 ${h.hunt.got.length}`); if (i && cracked(a, i) < 1) l.push('금 간 갑옷'); return l.join(' · ');
}
/** 다음 전리품을 얻을 길: 아직 없는 것마다 괴수가 서 있나, 아니면 몇 초 뒤에 나오나 */
export function trail(a: ArenaState, h: HeroSt): Array<{ kind: Trophy; up: boolean; wait: number }> {
  return TROPHIES.filter((k) => !has(h, k)).map((k) => { if (k === 'spring') return { kind: k, up: false, wait: 0 }; let wait = Infinity, up = false; CAMPS.forEach((c, n) => { if (c.kind !== k) return; if (a.camps[n].left > 0) up = true; else wait = Math.min(wait, Math.max(0, a.camps[n].at - a.b.time)); }); return { kind: k, up, wait: up ? 0 : wait }; });
}

