/**
 * 베스페르의 규칙.
 * 「노을」: 싸우는 동안(맞히거나 맞거나) 차오르고, 싸움이 멎으면 천천히 진다. 가득 차면 다음 보통 스킬 하나가 거친 모습으로 나가고 노을이 비워진다.
 * 「일몰」을 부르면 노을이 곧바로 가득 찬다. 그래서 해가 지는 동안 거친 스킬 하나를 바로 쓸 수 있다.
 * 땅에 남거나 곧 일어날 것은 a.dusks 에, 노을은 영웅(h.dusk)에 적는다. 나눠 두른 빛은 원래 있던 보호막 칸(UnitInfo.cocoon)을 쓴다. 주사위는 쓰지 않는다.
 */
import { shielded } from './trait';
import { art, by, doing } from './diary';
import { vigor } from './grade';
import { sound } from '../engine/fx';
import { STEP } from '../engine/simulation';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { cue } from './audio';
import type { ArenaSkill } from './heroes';
import { segD2 } from './ground';
import { clearPath, cocoonOf, rooted } from './links';
import { isRisen } from './risen';
import { blast, bodyOf, boost, d2, dist, fill, guarded, heroOf, hurt, inSky, kindOf, pop, preyOf, slow, stun, stunned, unitOf, type ArenaState, type HeroSt, type HitFrom, type Kind, type UnitInfo } from './rules';

/** 노을: 적 영웅을 맞히면 · 그 밖을 맞히면 · 적 영웅에게 맞으면 · 그 밖에 맞으면 / 잇따라 차는 빠르기의 끝(1초) · 한꺼번에 차는 끝 / 싸움이 멎고 지기 시작할 때까지 · 1초에 지는 만큼 */
export const GLOW = { full: 100, hit: 9, tap: 2, hurt: 7, nick: 2, rate: 20, gulp: 14, calm: 5, fade: 8 };
/** 거울 돌진: 빠르기 · 굵기의 절반 · 느려짐 · 부딪힌 영웅을 미는 거리 / 노을: 더 가는 거리 · 번쩍임의 거리와 반각(도) · 몫 · 묶는 시간 */
export const CHARGE = { fly: 640, wide: 30, slow: 0.35, slowFor: 1.2, push: 55, far: 60, flash: 165, half: 52, more: 0.7, stun: 0.7 };
/** 저녁 훑기: 닿기까지 · 적 영웅 하나마다 되찾는 체력(최대 체력의 몫) / 노을: 한 바퀴 뒤 퍼지는 물결의 끝 · 퍼지는 시간 · 몫 · 느려짐 */
export const SWEEP = { late: 0.22, mend: 0.04, wave: 250, roll: 0.42, more: 0.6, slow: 0.35, slowFor: 1.5 };
/** 마지막 빛: 이어지는 시간 · 터지는 둘레 · 터지는 몫(보호막 피해값에 견줘) · 남은 빛이 체력이 되는 몫 / 노을: 두르는 둘레 · 두께 · 터지는 둘레 · 걸음과 그 시간 */
export const WRAP = { sec: 3.5, r: 115, burst: 0.5, back: 0.4, wide: 290, thick: 0.35, big: 150, speed: 0.2, run: 2.5 };
/** 일몰: 어두워지기까지 · 해가 지는 시간 · 데는 사이와 한 번의 몫 · 끌리는 빠르기와 멈추는 거리 · 지는 순간 가장 아픈 가운데와 가장자리의 몫 · 느려짐 */
export const SUNSET = { late: 0.6, sec: 2.4, every: 0.4, burn: 0.16, pull: 62, core: 40, heart: 140, edge: 0.6, slow: 0.4, slowFor: 1.2 };
/** 끝난 뒤 그림이 스러지는 동안만 남겨 두는 시간 */
export const FADE = 1.6;

export type DuskKind = 'charge' | 'flash' | 'sweep' | 'wrap' | 'burst' | 'sunset';
export interface Dusk {
  /** 어느 스킬에서 나왔나 (diary.ts) */ art?: number;
  id: number; kind: DuskKind; hero: number; side: Side; /** 시작한 자리나 가운데 */ pos: Vec2; /** 돌진이 지금 닿은 자리 */ to: Vec2; r: number; dmg: number; dir: number;
  born: number; /** 효과가 시작되는 때 */ at: number; until: number; /** 지금까지 일으킨 횟수 */ n: number; /** 끝났거나 치워진 때 */ gone: number;
  /** 노을이 가득 찬 거친 모습인가 */ up: boolean;
  /** 빛을 두른 몸 */ uid: number | null;
  /** 이미 맞은 몸 */ met: number[];
  /** 마지막으로 맞은 때 (그림만) */ hitAt: number;
}
export interface HeroDusk {
  /** 노을 0~100 */ glow: number;
  /** 지금 한꺼번에 더 찰 수 있는 만큼 */ room: number;
  /** 마지막으로 맞히거나 맞은 때 */ foughtAt: number;
  /** 가득 찬 때 (0 = 아직) */ fullAt: number;
}
export const newDusk = (): HeroDusk => ({ glow: 0, room: GLOW.gulp, foughtAt: -99, fullAt: 0 });
export const DUSKS: ReadonlySet<string> = new Set(['mirrorcharge', 'dusksweep', 'lastlight', 'sunset']);

const due = (a: ArenaState, t: number): boolean => a.b.time >= t - 1e-6;
export const lasting = (a: ArenaState, p: Dusk): boolean => !p.gone && a.b.time < p.until;
const stiffKind = (k: Kind): boolean => k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor';
const jolt = (a: ArenaState, h: HeroSt, mine: number, rest: number): void => { a.b.shake = Math.max(a.b.shake, h.me ? mine : rest); };
const ahead = (p: Vec2, dir: number, l: number): Vec2 => ({ x: p.x + Math.cos(dir) * l, y: p.y + Math.sin(dir) * l });
const make = (a: ArenaState, h: HeroSt, kind: DuskKind, pos: Vec2, r: number, dmg: number, dir: number, late: number, sec: number, up = false): Dusk => {
  const now = a.b.time, e: Dusk = { id: a.b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...pos }, to: { ...pos }, r, dmg, dir, born: now, at: now + late, until: now + late + sec, n: 0, gone: 0, up, uid: null, met: [], hitAt: -9 };
  a.dusks.push(e); return e;
};

/* ───────────── 노을 ───────────── */

/** 노을이 가득 찼나 */
export const ripe = (h: HeroSt): boolean => h.def.key === 'vesper' && h.dusk.glow >= GLOW.full;
/** 노을을 바꾼다. 가득 차는 순간을 적고 내 영웅이면 알린다 */
export function setGlow(a: ArenaState, h: HeroSt, v: number): void {
  if (h.def.key !== 'vesper') return; const was = ripe(h); h.dusk.glow = Math.min(GLOW.full, Math.max(0, v)); if (ripe(h) === was) return;
  h.dusk.fullAt = was ? 0 : a.b.time; if (was || !h.me) return; const u = bodyOf(a, h); cue(a, 'levelUp', undefined, true); if (u) pop(a, u.pos, '노을이 가득 찼다', 'note', true);
}
function warm(a: ArenaState, h: HeroSt, by_: number): void { h.dusk.foughtAt = a.b.time; const k = Math.min(by_, h.dusk.room); if (k <= 0) return; h.dusk.room -= k; setGlow(a, h, h.dusk.glow + k); }
/** 베스페르가 맞혔거나 맞았다 (rules.ts 의 hurt 가 부른다) */
export function kindled(a: ArenaState, src: HeroSt | null, who: HeroSt | null, i: UnitInfo, from: HitFrom): void {
  if (src?.def.key === 'vesper' && !stiffKind(i.kind)) warm(a, src, who ? GLOW.hit : GLOW.tap);
  if (who?.def.key === 'vesper' && (from.hero !== null || from.uid !== null)) warm(a, who, from.hero !== null ? GLOW.hurt : GLOW.nick);
}
const WILD = new Map<ArenaSkill, ArenaSkill>();
/** 노을이 가득할 때의 스킬. 닿는 거리와 넓이가 달라진 새 모양을 돌려준다 */
export function duskForm(h: HeroSt, s: ArenaSkill): ArenaSkill {
  if (!ripe(h) || !DUSKS.has(s.id) || s.id === 'sunset') return s; let l = WILD.get(s);
  if (!l) WILD.set(s, l = s.id === 'mirrorcharge' ? { ...s, range: s.range + CHARGE.far } : s.id === 'dusksweep' ? { ...s, size: 180, range: SWEEP.wave } : { ...s, range: WRAP.wide, size: WRAP.wide }); return l;
}

/* ───────────── 스킬 ───────────── */

export function useDusk(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number): void {
  const now = a.b.time, up = sk.id !== 'sunset' && ripe(h); if (up) { setGlow(a, h, 0); u.cast = { id: `${sk.icon}2`, at: now }; }
  switch (sk.id) {
    case 'mirrorcharge': { const sec = sk.range / CHARGE.fly; make(a, h, 'charge', u.pos, sk.range, D, dir, 0, sec, up); h.holdUntil = now + sec; return; }
    case 'dusksweep': make(a, h, 'sweep', u.pos, h.def.skills[1].range, D, dir, SWEEP.late, up ? SWEEP.roll : 0.05, up); return;
    case 'lastlight': {
      const hp = D * (up ? 1 + WRAP.thick : 1), sec = WRAP.sec * vigor();
      for (const o of a.heroes) {
        const v = o.side === h.side ? bodyOf(a, o) : null, i = v && a.info.get(v.uid); if (!v || !i || d2(v.pos, u.pos) > sk.size ** 2) continue;
        const own = cocoonOf(a, v)?.hp ?? 0; const got = hp * shielded(a, v) + own; i.cocoon = { hp: got, max: got, at: now, until: now + sec, dusk: true };
        make(a, h, 'wrap', v.pos, up ? WRAP.big : WRAP.r, D * WRAP.burst, dir, 0, sec, up).uid = v.uid; if (up) boost(a, o, 'lastlight', WRAP.run, { speed: WRAP.speed });
      }
      return;
    }
    case 'sunset': make(a, h, 'sunset', p, sk.size, D, dir, SUNSET.late, SUNSET.sec); h.dusk.foughtAt = now; setGlow(a, h, GLOW.full); return;
  }
}
/** 쓰러지거나 자리를 새로 잡으면 돌진이 멎고 노을이 진다. 나눠 준 빛과 지는 해는 남는다 */
export function clearDusk(a: ArenaState, h: HeroSt): void { const now = a.b.time; for (const p of a.dusks) if (p.hero === h.id && (p.kind === 'charge' || p.kind === 'sweep') && lasting(a, p)) p.gone = now; if (h.def.key === 'vesper') { h.dusk = newDusk(); } }

/** 몸을 한 걸음 옮긴다. 바위에 막히면 false */
function nudge(u: UnitState, to: Vec2, by_: number): boolean { const l = dist(u.pos, to); if (l < 0.5) return true; const k = Math.min(1, by_ / l), p = { x: u.pos.x + (to.x - u.pos.x) * k, y: u.pos.y + (to.y - u.pos.y) * k }; if (!clearPath(p)) return false; u.pos = p; return true; }
/** 부채꼴 안인가 */
const inFan = (from: Vec2, dir: number, r: number, half: number, t: UnitState): boolean => { const l = dist(t.pos, from); if (l > r + t.radius) return false; if (l < t.radius + 14) return true; const w = Math.atan2(t.pos.y - from.y, t.pos.x - from.x) - dir; return Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) <= half * Math.PI / 180 + Math.asin(Math.min(1, t.radius / l)); };
/** 해의 끌림. 바위에 막히면 옆으로 미끄러지지 않고 그 자리에 선다 */
export const pulled = (a: ArenaState, p: Dusk, t: UnitState): boolean => { const k = kindOf(a, t); return !stiffKind(k) && k !== 'beast' && !isRisen(a.info.get(t.uid)) && !guarded(a, t) && !inSky(a, t) && dist(t.pos, p.pos) <= p.r; };

/** 물리 한 번마다 */
export function tickDusk(a: ArenaState, dt: number): void {
  const b = a.b, now = b.time;
  for (const h of a.heroes) if (h.def.key === 'vesper') { h.dusk.room = Math.min(GLOW.gulp, h.dusk.room + GLOW.rate * dt); if (h.dusk.glow > 0 && now - h.dusk.foughtAt > GLOW.calm) setGlow(a, h, h.dusk.glow - GLOW.fade * dt); }
  if (!a.dusks.length) return;
  for (const p of by([...a.dusks])) {
    if (p.gone) continue; const h = a.heroes[p.hero], from: HitFrom = { hero: h.id, uid: h.uid }, u = bodyOf(a, h);
    switch (p.kind) {
      case 'charge': {
        if (!u || stunned(a, u) || rooted(a, u)) { p.gone = now; h.holdUntil = 0; break; }
        const was = { ...u.pos }, left = p.r - dist(p.pos, u.pos), held = !nudge(u, ahead(u.pos, p.dir, 999), Math.min(left, CHARGE.fly * STEP)); u.facing = u.turretAngle = p.dir; p.to = { ...u.pos };
        let stop = held || left <= CHARGE.fly * STEP + 0.5 || due(a, p.until); const nose = ahead(u.pos, p.dir, 26);
        for (const t of [...preyOf(a, p.side)]) {
          if (p.met.includes(t.uid) || inSky(a, t) || guarded(a, t) || segD2(t.pos, was, nose) > (CHARGE.wide + t.radius) ** 2) continue; p.met.push(t.uid); p.hitAt = now; hurt(a, t, p.dmg, from); if (t.hp <= 0) continue; slow(a, t, CHARGE.slow, CHARGE.slowFor);
          const k = kindOf(a, t); if (k === 'hero') { stop = true; for (let l = 0; l < CHARGE.push; l += 11) if (!nudge(t, ahead(t.pos, p.dir, 11), 11)) break; } else if (k === 'beast' || stiffKind(k) || isRisen(a.info.get(t.uid))) stop = true;
        }
        if (!stop) break; p.gone = now; h.holdUntil = 0; jolt(a, h, p.met.length ? 0.45 : 0.15, 0.1); sound(b, p.met.length ? 'boomSmall' : 'hit', nose);
        if (p.up) { // 방패에 모인 노을이 앞으로 쏟아진다
          const f = make(a, h, 'flash', u.pos, CHARGE.flash, p.dmg * CHARGE.more, p.dir, 0, 0.05, true); f.n = 1; f.hitAt = now; f.gone = now; for (const t of [...preyOf(a, p.side)]) if (!guarded(a, t) && inFan(u.pos, p.dir, CHARGE.flash, CHARGE.half, t)) { hurt(a, t, f.dmg, from); if (t.hp > 0) stun(a, t, CHARGE.stun); } jolt(a, h, 0.6, 0.2);
        } break;
      }
      case 'sweep': {
        if (!due(a, p.at)) { if (!u || stunned(a, u)) p.gone = now; else p.pos = { ...u.pos }; break; }
        if (!p.n++) {
          let heroes = 0; const half = p.up ? 180 : h.def.skills[1].size; for (const t of [...preyOf(a, p.side)]) if (inFan(p.pos, p.dir, p.r, half, t) && !guarded(a, t)) { p.hitAt = now; p.met.push(t.uid); if (heroOf(a, t)) heroes++; hurt(a, t, p.dmg, from); }
          if (u && heroes) fill(a, u, u.stats.maxHp * SWEEP.mend * heroes); sound(b, p.met.length ? 'hit' : 'slash', p.pos); if (p.up) p.met = []; else { p.gone = now; break; }
        }
        // 물결: 한 바퀴를 벤 자리에서 바깥으로 번진다. 저마다 한 번씩만 덮친다
        const q = Math.min(1, (now - p.at) / SWEEP.roll), R = 40 + (SWEEP.wave - 40) * q;
        for (const t of [...preyOf(a, p.side)]) if (!p.met.includes(t.uid) && !guarded(a, t) && dist(t.pos, p.pos) <= R + t.radius) { p.met.push(t.uid); hurt(a, t, p.dmg * SWEEP.more, from); if (t.hp > 0) slow(a, t, SWEEP.slow, SWEEP.slowFor); } if (q >= 1) p.gone = now; break;
      }
      case 'wrap': {
        const v = p.uid !== null ? unitOf(a, p.uid) : null, i = v && a.info.get(v.uid), c = i?.cocoon, mine = !!c?.dusk && c.at === p.born; if (v) p.pos = { ...v.pos }; if (v && mine && c!.hp > 0 && !due(a, p.until)) { p.n = c!.hp / c!.max; break; }
        p.gone = now; const left = v && mine ? c!.hp : 0; if (mine) i!.cocoon = undefined; if (v && left > 0 && v.hp > 0) doing(null, () => fill(a, v, left * WRAP.back)); // 남은 빛은 두른 이의 몸에 스민다
        const e = make(a, h, 'burst', p.pos, p.r, p.dmg, p.dir, 0, 0.05, p.up); e.gone = now; e.hitAt = now; e.n = left > 0 ? 1 : 0; blast(a, p.side, p.pos, p.r, p.dmg, from); jolt(a, h, 0.25, 0.08); sound(b, 'boomSmall', p.pos); break;
      }
      case 'sunset': {
        if (!due(a, p.at)) break; const end = due(a, p.until);
        if (!end) for (const t of preyOf(a, p.side)) if (pulled(a, p, t)) { const l = dist(t.pos, p.pos); if (l > SUNSET.core) nudge(t, p.pos, Math.min(l - SUNSET.core, SUNSET.pull * STEP)); }
        while (p.n < Math.round(SUNSET.sec / SUNSET.every) && due(a, p.at + p.n * SUNSET.every)) { p.n++; p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg * SUNSET.burn, from); }
        if (end) { p.gone = p.hitAt = now; blast(a, p.side, p.pos, p.r, p.dmg, from, (t) => slow(a, t, SUNSET.slow, SUNSET.slowFor), (t) => (dist(t.pos, p.pos) <= SUNSET.heart + t.radius ? 1 : SUNSET.edge)); jolt(a, h, 0.9, 0.5); sound(b, 'boomBig', p.pos); } break;
      }
    }
  }
  a.dusks = a.dusks.filter((p) => !p.gone || now < p.gone + FADE);
}
/** 이름표에 붙는 글 */
export function duskWord(a: ArenaState, u: UnitState): string {
  const h = heroOf(a, u), l: string[] = []; if (h && ripe(h)) l.push('노을 가득'); if (cocoonOf(a, u)?.dusk) l.push('마지막 빛'); return l.join(' · ');
}
