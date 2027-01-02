/**
 * 공포와, 오연의 종·헬리아의 빛·셀린의 변이.
 * 공포(fear)·겁먹음(cowUntil)·더 아프게 다치는 때(doomUntil)·쓰러지지 않는 때(vow)는 몸(UnitInfo)에, 이어지는 울림·광선·변이는 영웅(HeroSt.dread)에,
 * 세워 둔 종(a.bells)과 땅에 남는 자리(a.glades: 렌즈·태양·포자)는 판에 적는다. 그림은 dreadfx.ts.
 */
import { powLv } from './heroes';
import { art, by, enter, acts, doing } from './diary';
import { chain, giftMul } from './gear';
import { flat, vigor } from './grade';
import { unitById } from '../data/roster';
import { emit, sound } from '../engine/fx';
import { rand } from '../engine/rng';
import { STEP } from '../engine/simulation';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { cue } from './audio';
import type { ArenaSkill } from './heroes';
import { clearPath as open, openSpot } from './links';
import { MAP } from './map';
import { away } from './phase';
import {
  addUnit, blast, bodyOf, boost, d2, dist, guarded, heal, heroOf, hurt, inSky, kindOf, preyOf, refreshHero, seen, slow, startFx, stunned, unitOf,
  type ArenaState, type HeroSt, type HitFrom,
} from './rules';
import { roveForm } from './rove';
import { trekForm } from './trek';
import { surgeForm } from './surge';
import { vigilForm } from './vigil';
import { errandForm } from './errand';
import { duskForm } from './dusk';
import { huntForm } from './hunt';

/** 공포: 풀린 뒤 겁먹은 시간 · 달아나지 않는 괴수가 느려지는 몫 */
export const FEAR = { cow: 4, beast: 0.4 };
/** 종지기의 곡 */
export const GRIEF = 0.15;
export const TOLL = { late: 0.35, fear: 1 };
/** 흐느끼는 종: 첫 울림까지 · 남는 시간 · 공포 · 같은 종이 같은 적을 다시 놀라게 하기까지 */
export const BELL = { late: 1, sec: 10, fear: 1.2, again: 2 };
/** 마지막 배웅: 버티는 시간 · 끝나고 되찾는 몫(잃은 체력에서) */
export const VOW = { sec: 1.8, heal: 0.15 };
/** 백 번의 종소리: 첫 울림 · 간격 · 수 · 첫 울림의 공포 · 더 받는 피해 · 마지막 울림 뒤에 남는 시간. 때는 모형(hero/oyeon.ts HUNDRED)과 같다 */
export const PEAL = { first: 0.45, every: 0.52, n: 7, fear: 1.4, doom: 0.15, keep: 2 };
/** 광휘: 맞지 않은 시간 · 최대 체력에서 막아 주는 몫 */
export const HALO = { sec: 6, share: 0.1 };
export const SUNRAY = { late: 0.7, core: 0.4, mul: 1.35 };
export const LENS = { sec: 7, atk: 0.18, range: 0.15 };
/** 집광 광선: 켜진 끝 · 피해 간격 · 1초에 도는 각도 */
export const RAY = { sec: 1.8, every: 0.2, turn: 40 * Math.PI / 180 };
/** 인공 태양: 떠 있는 시간 · 피해 간격 · 끝에 터지는 피해가 몇 번 몫인가. 떠 있는 시간은 모형(hero/helia.ts SUN_HOLD)과 같다 */
export const SUN = { sec: 4, every: 0.5, burst: 3 };
/** 재생 조직과 생체량: 1초의 회복 · 모으는 거리 · 병사와 영웅의 몫 · 켜지는 양 · 변이 시간과 공격력 */
export const FLESH = { heal: 0.006, r: 280, troop: 1, hero: 4, full: 10, sec: 8, atk: 0.15 };
/** 포자 구름: 꼬투리가 떨어지기까지 · 남는 시간 · 피해 간격 · 느려지는 몫 */
export const SPORE = { late: 0.82, sec: 4, every: 0.5, slow: 0.25 };
export const SWARM = { late: 0.33, n: 3, max: 6, sec: 8, hp: 150, hpUp: 24, atk: 10, atkUp: 1.8 };
export const FRENZY = { sec: 5, aspd: 0.35, speed: 0.2, steal: 0.12 };
/** 대변이: 고치에 싸인 시간 · 고치가 막는 몫 · 이어지는 시간 · 체력 · 공격력 */
export const MUTATE = { shell: 1, taken: 0.7, sec: 12, hp: 0.3, atk: 0.25 };

export interface Fear { until: number; at: number; /** 달아나게 한 자리와 지금 가는 쪽 */ from: Vec2; dir: number; /** 벽을 만나 비켜 가는 쪽 */ side: number }
export interface Bell { art?: number; id: number; hero: number; side: Side; pos: Vec2; r: number; dmg: number; at: number; until: number; /** 울린 수와 마지막으로 울린 때 */ n: number; rang: number; heard: Map<number, number> }
/** 땅에 남는 자리. at 부터 듣는다 (mist 는 그 전에 꼬투리가 날아간다) */
export interface Glade { art?: number; id: number; kind: 'lens' | 'sun' | 'mist'; hero: number; side: Side; pos: Vec2; r: number; dmg: number; /** 던진 자리와 때 */ from: Vec2; born: number; at: number; until: number; n: number; next: number }
export interface Ray { art?: number; at: number; until: number; next: number; n: number; dir: number; dmg: number; len: number; w: number; foe: number | null }
export interface Dread {
  peal: { art?: number; at: number; n: number; dmg: number; r: number } | null; ray: Ray | null;
  /** 셀린: 생체량 · 작은 변이가 끝나는 때 · 대변이 */
  bio: number; mutUntil: number; form: { art?: number; at: number; wake: number; until: number; dmg: number; r: number; woke: boolean } | null;
}
export const newDread = (): Dread => ({ peal: null, ray: null, bio: 0, mutUntil: 0, form: null });

/** 본편의 새끼 군체충을 아레나 몫으로 하나 더 적는다 (굴벌레처럼 짧게 뱉어 문다) */
unitById.set('sel_brood', { ...unitById.get('sel_broodling')!, id: 'sel_brood', name: '새끼 군체충', lifetime: undefined, projectile: { style: 'bullet', speed: 700, color: '#d9a6ff', trailLength: 6 } });

/* ───────────── 공포 ───────────── */

export const feared = (a: ArenaState, u: UnitState): boolean => a.b.time < (a.info.get(u.uid)?.fear?.until ?? 0);
export const cowed = (a: ArenaState, u: UnitState): boolean => !feared(a, u) && a.b.time < (a.info.get(u.uid)?.cowUntil ?? 0);
/** 움직임을 제 뜻대로 못 하나 */
export const helpless = (a: ArenaState, u: UnitState): boolean => stunned(a, u) || feared(a, u);
export const doomed = (a: ArenaState, u: UnitState): boolean => a.b.time < (a.info.get(u.uid)?.doomUntil ?? 0);
/** 공포에 질리게 한다. from 은 소리가 난 자리, by 는 그 임자. 서 있는 것과 칠 수 없는 몸에는 듣지 않고, 괴수는 달아나는 대신 느려진다 */
export function fear(a: ArenaState, u: UnitState, base: number, from: Vec2, by: Vec2 = from): boolean {
  const k = kindOf(a, u), i = a.info.get(u.uid), now = a.b.time;
  if (!i || u.hp <= 0 || k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor' || guarded(a, u)) return false;
  if (k === 'beast') { slow(a, u, FEAR.beast, base); return false; } chain(a, u);
  const sec = base * vigor();
  const src = d2(u.pos, from) > 20 * 20 ? from : by, dir = d2(u.pos, src) > 1 ? Math.atan2(u.pos.y - src.y, u.pos.x - src.x) : u.facing + Math.PI;
  const was = i.fear && now < i.fear.until ? i.fear : null;
  i.fear = { until: Math.max(was?.until ?? 0, now + sec), at: was?.at ?? now, from: { ...src }, dir, side: was?.side ?? 1 }; i.cowUntil = i.fear.until + FEAR.cow;
  u.targetUid = null; const h = heroOf(a, u); if (h) { h.recallAt = 0; if (h.dread.ray) stopRay(h); }
  return true;
}
/** 공포를 씻는다 (연습 판에서 자리를 되돌릴 때) */
export function calm(a: ArenaState, u: UnitState): void { const i = a.info.get(u.uid); if (i) { i.fear = undefined; i.cowUntil = i.doomUntil = 0; } }
const OFF = [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.85, 2.1];
/** 달아날 쪽: 소리에서 멀어지되 바위와 벽을 비켜 간다. 한번 비켜 간 쪽을 지켜 갈팡질팡하지 않는다 */
export function fleeDir(a: ArenaState, u: UnitState, dt: number): number {
  const f = a.info.get(u.uid)!.fear!, want = d2(u.pos, f.from) > 100 ? Math.atan2(u.pos.y - f.from.y, u.pos.x - f.from.x) : f.dir;
  const free = (w: number) => open({ x: u.pos.x + Math.cos(w) * 16, y: u.pos.y + Math.sin(w) * 16 }) && open({ x: u.pos.x + Math.cos(w) * 40, y: u.pos.y + Math.sin(w) * 40 });
  let go = want;
  for (const o of OFF) { if (free(want + o * f.side)) { go = want + o * f.side; break; } if (o && free(want - o * f.side)) { go = want - o * f.side; f.side = -f.side; break; } }
  // 모퉁이에서 들썩이지 않게, 소리 반대쪽으로 되돌아설 때는 조금 더 멀리까지 트였는지 본다
  const off = (w: number) => Math.abs(Math.atan2(Math.sin(w - want), Math.cos(w - want)));
  if (off(go) < off(f.dir) - 0.05 && off(f.dir) < 1.6 && free(f.dir) && !open({ x: u.pos.x + Math.cos(go) * 75, y: u.pos.y + Math.sin(go) * 75 })) go = f.dir;
  // 곧은 집 벽이 긴 거울 도시에서는 가던 쪽이 트여 있으면 조금 나은 쪽이 보여도 그대로 간다 (벽을 따라 잘게 흔들리지 않게)
  if (MAP.mirrors && off(go) > 0.05 && off(f.dir) - off(go) < 0.3 && free(f.dir)) go = f.dir;
  let d = go - f.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); return f.dir += Math.max(-9 * dt, Math.min(9 * dt, d));
}

/* ───────────── 오연 ───────────── */

export const bellOf = (a: ArenaState, h: HeroSt): Bell | null => a.bells.find((c) => c.hero === h.id && a.b.time < c.until) ?? null;
const PALE = '#cfe8dc';
function knell(a: ArenaState, c: Bell): void {
  const now = a.b.time, h = a.heroes[c.hero]; c.n++; c.rang = now;
  blast(a, c.side, c.pos, c.r, c.dmg, { hero: c.hero, uid: h.uid }, (t) => { if (now - (c.heard.get(t.uid) ?? -99) >= BELL.again && fear(a, t, BELL.fear, c.pos, bodyOf(a, h)?.pos)) c.heard.set(t.uid, now); });
  emit(a.b, 'ring', c.pos, PALE, { life: 0.7, size: c.r * 2 }); cue(a, 'bell', c.pos, h.me);
}
/** 배웅할 이: 남은 체력의 비율이 가장 낮은 우리 영웅 (자신 포함) */
export function partingOf(a: ArenaState, h: HeroSt, u: UnitState, r: number): UnitState {
  let best = u; for (const o of a.heroes) { const v = o.side === h.side ? bodyOf(a, o) : null; if (v && !away(a, v) && d2(v.pos, u.pos) <= r * r && v.hp / v.stats.maxHp < best.hp / best.stats.maxHp) best = v; } return best;
}
/** 지금은 쓰러지지 않나 */
export const vowed = (a: ArenaState, u: UnitState): boolean => a.b.time < (a.info.get(u.uid)?.vow?.until ?? 0);

/* ───────────── 헬리아 ───────────── */

/** 제 렌즈의 빛 안에 서 있나 */
export const lensed = (a: ArenaState, h: HeroSt): boolean => { if (h.def.key !== 'helia' || !a.glades.length) return false; const u = bodyOf(a, h); return !!u && a.glades.some((g) => g.kind === 'lens' && g.hero === h.id && a.b.time < g.until && d2(g.pos, u.pos) < g.r ** 2); };
const LONG = new WeakMap<ArenaSkill, ArenaSkill>();
/** 지금 쓰면 나갈 스킬. 헬리아가 제 렌즈 안에 서면 사거리가 는다 */
export function skillNow(a: ArenaState, h: HeroSt, i: number): ArenaSkill {
  const s = duskForm(h, huntForm(h, errandForm(a, h, vigilForm(a, h, trekForm(a, h, surgeForm(a, h, roveForm(a, h, h.def.skills[i]))))))); if (!lensed(a, h)) return s;
  let l = LONG.get(s); if (!l) LONG.set(s, l = { ...s, range: Math.round(s.range * (1 + LENS.range)) }); return l;
}
export const raying = (h: HeroSt): boolean => !!h.dread.ray;
function stopRay(h: HeroSt): void { h.dread.ray = null; h.holdUntil = 0; }
/** 광선이 따라갈 적: 겨눈 쪽에서 가장 덜 벗어난 적. 영웅이 먼저 */
function markOf(a: ArenaState, h: HeroSt, u: UnitState, dir: number, len: number, wide: number): number | null {
  let best: number | null = null, top = wide;
  for (const t of preyOf(a, h.side)) {
    const l = dist(t.pos, u.pos); if (l > len + t.radius || guarded(a, t) || !seen(a, h.side, t)) continue;
    const k = kindOf(a, t); if (k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'beast' && a.info.get(t.uid)?.rage == null) continue;
    const w = Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x) - dir, s = Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) + (k === 'hero' ? 0 : 0.6); if (s < top) { top = s; best = t.uid; }
  }
  return best;
}
function tickRay(a: ArenaState, h: HeroSt, u: UnitState, r: Ray): void {
  const b = a.b, now = b.time; if (helpless(a, u) || inSky(a, u) || away(a, u) || a.winner) { stopRay(h); return; }
  // 사람이 조이스틱을 밀면 그쪽으로, 아니면 노린 적 쪽으로 돈다
  let want = r.dir; const stick = !h.ai && Math.hypot(h.move.x, h.move.y) > 0.08;
  if (stick) { want = Math.atan2(h.move.y, h.move.x); r.foe = null; }
  else { let t = unitOf(a, r.foe); if (r.foe !== null && (!t || guarded(a, t) || !seen(a, h.side, t))) { r.foe = markOf(a, h, u, r.dir, r.len, 0.8); t = unitOf(a, r.foe); } if (t) want = Math.atan2(t.pos.y - u.pos.y, t.pos.x - u.pos.x); }
  const d = Math.atan2(Math.sin(want - r.dir), Math.cos(want - r.dir)), m = RAY.turn * STEP; r.dir += Math.max(-m, Math.min(m, d)); u.facing = u.turretAngle = r.dir;
  while (now >= r.next - 1e-6 && r.next <= r.until + 1e-6) {
    r.next += RAY.every; r.n++; const cx = Math.cos(r.dir), cy = Math.sin(r.dir), from: HitFrom = { hero: h.id, uid: u.uid };
    for (const t of [...preyOf(a, h.side)]) { const x = t.pos.x - u.pos.x, y = t.pos.y - u.pos.y, al = x * cx + y * cy; if (al < -t.radius || al > r.len + t.radius || Math.abs(y * cx - x * cy) > r.w / 2 + t.radius) continue; hurt(a, t, r.dmg, from); emit(b, 'spark', t.pos, '#fff0b0', { count: 3, speed: 140, life: 0.25, size: 2.2 }); }
  }
  if (now >= r.until) stopRay(h);
}

/* ───────────── 셀린 ───────────── */

/** 「변이」가 켜져 있나 (작은 변이와 대변이) */
export const mutated = (a: ArenaState, h: HeroSt): boolean => a.b.time < h.dread.mutUntil || !!h.dread.form?.woke;
/** 고치에 싸여 있나 */
export const shelled = (h: HeroSt): boolean => !!h.dread.form && !h.dread.form.woke;
/** 곁에서 쓰러진 적에게서 생체량을 얻는다 */
export function feed(a: ArenaState, side: Side, at: Vec2, n: number): void {
  for (const h of a.heroes) { if (h.def.key !== 'selin' || h.side === side) continue; const u = bodyOf(a, h); if (!u || d2(u.pos, at) > FLESH.r ** 2) continue; h.dread.bio = Math.min(FLESH.full, h.dread.bio + n); emit(a.b, 'ember', at, h.def.color, { count: 2 + n, speed: 60, life: 0.8, size: 2.6 }); }
}
/** 땅속에서 새끼 군체충이 솟는다 (경험치·골드 없음) */
export function brood(a: ArenaState, h: HeroSt, at: Vec2): UnitState[] {
  const alive = a.b.units.filter((v) => v.hp > 0 && v.defId === 'sel_brood' && a.info.get(v.uid)?.hero === h.id).length, out: UnitState[] = [], w0 = rand(a.b) * Math.PI * 2;
  for (let k = 0; k < SWARM.n && alive + out.length < SWARM.max; k++) {
    const w = w0 + k * Math.PI * 2 / SWARM.n, p = openSpot({ x: at.x + Math.cos(w) * 34, y: at.y + Math.sin(w) * 34 }, at);
    const v = addUnit(a, 'sel_brood', h.side, h.side === 'player' ? 'allyAI' : 'enemyAI', p, { kind: 'larva', hero: h.id, armor: 5, xp: 0, gold: 0, splash: 0 }, { hp: flat(h, SWARM.hp + SWARM.hpUp * powLv(h)), atk: flat(h, SWARM.atk + SWARM.atkUp * powLv(h)), cd: 0.55, range: 90, speed: 155, body: 8 });
    v.expireAt = a.b.time + SWARM.sec; out.push(v); emit(a.b, 'debris', p, '#a99ab8', { count: 7, speed: 130, life: 0.6, size: 3 });
  }
  return out;
}

/* ───────────── 스킬 ───────────── */

export function useDread(a: ArenaState, h: HeroSt, u: UnitState, sk: ArenaSkill, p: Vec2, dir: number, D: number): boolean {
  const b = a.b, now = b.time, col = h.def.color, S = h.dread;
  const glade = (kind: Glade['kind'], late: number, sec: number, every: number): void => { a.glades.push({ id: b.nextId++, art: art(), kind, hero: h.id, side: h.side, pos: { ...p }, r: sk.size, dmg: D, from: { ...u.pos }, born: now, at: now + late, until: now + late + sec, n: 0, next: now + late + every }); };
  switch (sk.id) {
    case 'dirge': {
      startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: TOLL.late }, p, dir, sk.icon, { dmg: D, fear: TOLL.fear }).plain = true;
      const c = bellOf(a, h); if (c && c.n > 0 && (d2(c.pos, u.pos) < c.r ** 2 || d2(c.pos, p) < c.r ** 2)) knell(a, c);
      return true;
    }
    case 'knell': a.bells = a.bells.filter((c) => c.hero !== h.id); a.bells.push({ id: b.nextId++, art: art(), hero: h.id, side: h.side, pos: openSpot(p, u.pos), r: sk.size, dmg: D, at: now, until: now + BELL.sec, n: 0, rang: -99, heard: new Map() }); return true;
    case 'farewell': { const t = partingOf(a, h, u, sk.range); a.info.get(t.uid)!.vow = { by: h.id, at: now, until: now + VOW.sec * vigor(), art: art() }; emit(b, 'ring', t.pos, PALE, { life: 0.8, size: 90 }); emit(b, 'ember', t.pos, '#f2f6ea', { count: 12, speed: 40, life: 1.2, size: 2.8 }); return true; }
    case 'hundred': S.peal = { art: art(), at: now, n: 0, dmg: D, r: sk.size }; return true;
    case 'sunray': startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: SUNRAY.late }, p, dir, sk.icon, { dmg: D, core: { k: SUNRAY.core, mul: SUNRAY.mul } }).plain = true; return true;
    case 'lens': a.glades = a.glades.filter((g) => !(g.kind === 'lens' && g.hero === h.id)); glade('lens', 0, LENS.sec * vigor(), 0); return true;
    case 'focus': S.ray = { art: art(), at: now, until: now + RAY.sec, next: now + RAY.every, n: 0, dir, dmg: D, len: sk.range, w: sk.size, foe: markOf(a, h, u, dir, sk.range, 0.9) }; h.holdUntil = now + RAY.sec; return true;
    case 'sun': glade('sun', 0, SUN.sec, SUN.every); return true;
    case 'sporecloud': glade('mist', SPORE.late, SPORE.sec, SPORE.every); return true;
    case 'swarmlings': startFx(a, h, u, { kind: 'damageArea', radius: sk.size, damage: D, delay: SWARM.late }, p, dir, sk.icon, { dmg: D, land: 'brood' }).plain = true; return true;
    case 'frenzy': boost(a, h, 'frenzy', FRENZY.sec, { aspd: FRENZY.aspd, speed: FRENZY.speed }); emit(b, 'ring', u.pos, col, { life: 0.5, size: 80 }); emit(b, 'ember', u.pos, '#e6c8ff', { count: 10, speed: 90, life: 0.7, size: 2.8 }); return true;
    case 'mutate': S.form = { art: art(), at: now, wake: now + MUTATE.shell, until: now + MUTATE.shell + MUTATE.sec * vigor(), dmg: D, r: sk.size, woke: false }; h.holdUntil = now + MUTATE.shell; return true;
  }
  return false;
}
/** 쓰러지면 울림도 광선도 변이도 끝난다. 세워 둔 종과 땅의 자리는 남는다 */
export function clearDread(h: HeroSt): void { h.dread = newDread(); }

/** 물리 한 번마다 */
export function tickDread(a: ArenaState): void {
  const b = a.b, now = b.time;
  for (const h of acts(a.heroes)) {
    const u = bodyOf(a, h); if (!u) continue; const i = a.info.get(u.uid)!, S = h.dread, from: HitFrom = { hero: h.id, uid: u.uid };
    if (i.vow && now >= i.vow.until) { const w = i.vow; enter(w.art); i.vow = undefined; doing(w.by ?? null, () => heal(a, u, (u.stats.maxHp - u.hp) * VOW.heal)); enter(); emit(b, 'ring', u.pos, '#dff5e6', { life: 0.6, size: 80 }); }
    switch (h.def.key) {
      case 'oyeon': {
        const p = S.peal; if (!p) break; enter(p.art);
        while (p.n < PEAL.n && now >= p.at + PEAL.first + p.n * PEAL.every - 1e-6) {
          const one = p.n++ === 0, end = p.at + PEAL.first + (PEAL.n - 1) * PEAL.every + PEAL.keep, at = { ...u.pos };
          blast(a, h.side, at, p.r, p.dmg, from, (t) => { const k = kindOf(a, t); if (k !== 'tower' && k !== 'core') a.info.get(t.uid)!.doomUntil = end; if (one) fear(a, t, PEAL.fear, at); });
          emit(b, 'ring', at, PALE, { life: 0.7, size: p.r * 2 }); cue(a, 'bell', at, h.me); b.shake = Math.max(b.shake, one ? 0.3 : 0.1);
        }
        enter(); if (p.n >= PEAL.n) S.peal = null; break;
      }
      case 'helia': {
        const c = i.cocoon, live = c && c.hp > 0 && now < c.until ? c : null, full = u.stats.maxHp * HALO.share * giftMul(a, u);
        if (now - h.lastHurt >= HALO.sec && (!live || live.halo && live.hp < full - 0.5)) { i.cocoon = { hp: full, max: full, at: live ? live.at : now, until: Infinity, halo: true }; if (!live) emit(b, 'ring', u.pos, h.def.color, { life: 0.6, size: 64 }); }
        if (S.ray) { enter(S.ray.art); tickRay(a, h, u, S.ray); enter(); } break;
      }
      case 'selin': {
        heal(a, u, u.stats.maxHp * FLESH.heal * STEP); const f = S.form;
        if (f && !f.woke && now >= f.wake) {
          f.woke = true; refreshHero(a, h); boost(a, h, 'mutant', f.until - now, { atk: MUTATE.atk }); enter(f.art); blast(a, h.side, u.pos, f.r, f.dmg, from); enter();
          emit(b, 'ring', u.pos, h.def.color, { life: 0.6, size: f.r * 2 }); emit(b, 'debris', u.pos, '#cdb6e6', { count: 20, speed: 280, life: 0.7, size: 3.6 }); sound(b, 'boomSmall', u.pos); b.shake = Math.max(b.shake, 0.35);
        }
        if (f?.woke && now >= f.until) { S.form = null; refreshHero(a, h); }
        // 대변이가 이어지는 동안에는 생체량이 차도 기다렸다가 켠다
        if (S.bio >= FLESH.full && !S.form) { S.bio = 0; S.mutUntil = now + FLESH.sec; boost(a, h, 'mutant', FLESH.sec, { atk: FLESH.atk }); emit(b, 'ring', u.pos, h.def.color, { life: 0.6, size: 90 }); emit(b, 'ember', u.pos, h.def.color, { count: 14, speed: 90, life: 0.9, size: 3 }); }
        break;
      }
    }
  }
  if (a.bells.length) { for (const c of by(a.bells)) if (!c.n && now >= c.at + BELL.late - 1e-6) knell(a, c); a.bells = a.bells.filter((c) => now < c.until); }
  if (!a.glades.length) return;
  for (const g of by(a.glades)) {
    const h = a.heroes[g.hero], from: HitFrom = { hero: g.hero, uid: h.uid };
    while (now >= g.next - 1e-6 && g.next <= g.until + 1e-6) {
      if (g.kind === 'lens') { g.next += 0.2; for (const o of a.heroes) { const v = o.side === g.side ? bodyOf(a, o) : null; if (v && !away(a, v) && d2(v.pos, g.pos) < g.r ** 2) boost(a, o, 'lens', 0.3, { atk: LENS.atk }); } continue; }
      g.n++; g.next += g.kind === 'sun' ? SUN.every : SPORE.every; blast(a, g.side, g.pos, g.r, g.dmg, from);
    }
    if (g.kind === 'mist' && now >= g.at) for (const t of preyOf(a, g.side)) if (d2(t.pos, g.pos) < (g.r + t.radius) ** 2 && !guarded(a, t)) slow(a, t, SPORE.slow, 0.1);
    if (g.kind === 'sun' && now >= g.until - 1e-6) { blast(a, g.side, g.pos, g.r, g.dmg * SUN.burst, from); emit(b, 'ring', g.pos, '#ffe9a0', { life: 0.6, size: g.r * 2 }); sound(b, 'boomBig', g.pos); b.shake = Math.max(b.shake, 0.5); }
  }
  a.glades = a.glades.filter((g) => now < g.until - 1e-6);
}
