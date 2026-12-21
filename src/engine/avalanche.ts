/**
 * 5.35 그리다 (서리 · 눈사태 장군).
 * - 고유 장치 「눈사태」(avalanche): recharge 초마다 하나, maxCharges 개까지 모아 둔다. 버튼을 누르고 지도를 누르면
 *   아군 무리 앞(누른 곳에 가장 가까운 내 병력)에서 눈덩이가 그쪽으로 굴러간다(최대 reach, 초당 speed).
 *   반지름 startRadius 에서 growEvery 굴러갈 때마다 +1, maxRadius 까지. 닿은 적 피해 damage → 크기에 비례해 maxDamage 까지.
 *   · 일반·경량 적은 눈덩이 안에 말려 들어간다(maxHeld 기까지). 말린 동안 못 움직이고 못 쏘며 초당 heldDps, 눈덩이와 함께 간다.
 *     눈덩이가 멈추거나 부서지면 풀려나며 release 초 얼어붙는다.
 *   · 정예·중장갑(그리고 자리가 다 찼을 때)은 뒤로 밀리고 냉기. 보스는 눈덩이를 멈추고 bossDamage × (크기/maxRadius) 를 받는다.
 *   · 바위·지형·시설·지도 끝에 부딪히면 부서지며 crashRadius 냉기 폭발(crashDamage).
 *   · 이미 얼어붙은 적을 말면 그 적이 받는 눈덩이 피해 × frozenMul.
 * - 산악 보병: every 초마다 앞의 적 쪽으로 작은 눈덩이(반지름 고정, 말아 넣기 없음). 설산 거인: 곁을 지나는 내 눈덩이를 걷어차 방향을 틀고 크기 +20%.
 * - 스킬: 눈더미 쌓기(지나가는 눈덩이 +15, 안의 적 느려짐) · 눈사태 경보(다음 눈덩이가 셋으로 갈라짐) · 급속 동결(굴러가는 눈덩이가 모두 터짐).
 * - 궁극기 「대눈사태」: 아군 뒤쪽에서 눈 벽이 쓸고 나간다. 끝나면 눈사태 충전이 가득 찬다.
 * 눈덩이는 모두 결정론: 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, applyChill, damageUnit, dist2 } from './combat';
import { addShake, emit, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { blockedAt, navOf } from './nav';
import { GIANT_DMG, GIANT_EVERY, GIANT_HELD, GIANT_MAX_R, GIANT_R0, GIANT_REACH, GIANT_SIGHT, CHAIN_HELD, CHAIN_REACH, gdGiantReady, gdInfantryRolls, gdMoundGuard, gdOnBallEnd, gdReach, gdRelease } from './gridaDoc';
import type { ActiveEffectState, BattleState, CommanderMechanic, Effect, MechanicOwner, MechanicState, Snowball, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type AvalancheMech = Extract<CommanderMechanic, { type: 'avalanche' }>;
type WallRun = Extract<UltRun, { kind: 'avalancheWall' }>;

/** 눈빛 흰색 · 시린 하늘빛 · 서리 푸른빛 */
export const SNOW_WHITE = '#f4f8ff';
export const SNOW_ICE = '#bfe8ff';
export const SNOW_BLUE = '#7fc8ff';
/** 냉기 (눈덩이에 밀린 적 · 냉기 폭발) */
const SNOW_CHILL = 0.3;
/** 말린 적을 붙잡아 두는 틱 여유 */
const HOLD_TICK = 0.25;
/** 부관 스킬·장치가 없을 때 쓰는 기본 눈덩이 규칙 (그리다 고유 장치와 같은 값) */
export const SNOW_DEFAULT: AvalancheMech = {
  type: 'avalanche', name: '눈사태', description: '',
  recharge: 25, maxCharges: 2, reach: 1100, speed: 220, startRadius: 40, growEvery: 25, maxRadius: 90,
  damage: 40, maxDamage: 160, maxHeld: 6, heldDps: 20, release: 2, push: 90, bossDamage: 250, crashRadius: 150, crashDamage: 60, frozenMul: 1.5,
};

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure') || u.stats.moveSpeed <= 0;
const isAir = (u: UnitState): boolean => tagsOf(u).includes('air');
/** 밀려나는 큰 적: 정예 · 중장갑 */
const isBig = (u: UnitState): boolean => !!u.elite || tagsOf(u).includes('heavy');
/** 얼어붙어 있는가 (움직이지 못하게 멈춰 있다) */
export const frozen = (s: BattleState, u: UnitState): boolean => s.time < u.slowUntil && u.slowFactor <= 0;

export function avalancheMech(s: BattleState, who: MechanicOwner): AvalancheMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'avalanche' ? m : null;
}

function pushFx(s: BattleState, f: NonNullable<BattleState['snowFx']>[number]): void {
  const list = (s.snowFx ??= []);
  list.push(f);
  if (list.length > 96) list.shift();
}

/* ───────────── 충전 (판결 기입과 같은 모아 두기) ───────────── */

/** 모아 둔 눈덩이 수 */
export const snowCharges = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).snowCharges ?? 0;

/** 다 찬 충전을 눈덩이 하나로 (가득 모였으면 막대는 1 로 둔다) */
function settle(st: MechanicState, max: number): void {
  let n = st.snowCharges ?? 0;
  while (st.charge >= 1 - 1e-9 && n < max) { n++; st.charge = Math.max(0, st.charge - 1); }
  if (n >= max) { n = max; st.charge = 1; }
  st.snowCharges = n;
}

/** 매 틱 (mechanics.updateMechanicsTick, 충전을 올린 뒤) */
export function updateAvalancheMech(s: BattleState, m: AvalancheMech, who: MechanicOwner): void {
  settle(mstate(s, who), m.maxCharges);
}

/** 눈덩이를 가득 채운다 (대눈사태가 끝날 때) */
export function fillSnow(s: BattleState, who: MechanicOwner): void {
  const m = avalancheMech(s, who);
  if (!m) return;
  const st = mstate(s, who);
  st.snowCharges = m.maxCharges;
  st.charge = 1;
}

/* ───────────── 눈덩이 ───────────── */

/** 지금 반지름 */
export function ballRadius(b: Snowball): number {
  const grown = b.growEvery > 0 ? Math.min(b.maxR, b.r0 + b.rolled / b.growEvery) : b.r0;
  return grown + b.bonus;
}

/** 지금 접촉 피해 (반지름에 곧게 비례, dmgHi 위로는 오르지 않는다) */
export function ballDamage(b: Snowball): number {
  const r = ballRadius(b);
  if (b.capR <= b.r0) return b.dmgLo;
  const k = Math.max(0, Math.min(1, (r - b.r0) / (b.capR - b.r0)));
  return b.dmgLo + (b.dmgHi - b.dmgLo) * k;
}

/** 이 쪽의 굴러가는 눈덩이 */
export const ballsOf = (s: BattleState, who: MechanicOwner, small = false): Snowball[] =>
  (s.snowballs ?? []).filter((b) => b.who === who && (small || b.kind === 'big'));

/** 눈덩이가 시작할 자리: 누른 곳에 가장 가까운 내 병력(시설 제외) 앞. 병력이 없으면 기지 */
export function launchFrom(s: BattleState, ctx: BattleCtx | null, target: Vec2, who: MechanicOwner): Vec2 | null {
  let best: UnitState | null = null, bd = Infinity;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || isStructure(u) || u.riftHeld || u.echo) continue;
    const d = dist2(u.pos, target);
    if (d < bd) { bd = d; best = u; }
  }
  if (best) {
    const d = Math.sqrt(bd);
    if (d < 1) return { ...best.pos };
    const k = Math.min(40, d * 0.5) / d;
    return { x: best.pos.x + (target.x - best.pos.x) * k, y: best.pos.y + (target.y - best.pos.y) * k };
  }
  const base = ctx?.mission.map.points.find((p) => p.kind === 'playerBase');
  return base ? { ...base.pos } : null;
}

type BallSpec = Partial<Snowball> & Pick<Snowball, 'kind' | 'x' | 'y' | 'dir' | 'reach'>;

function fromMech(m: AvalancheMech, maxR = m.maxRadius): Omit<Snowball, 'id' | 'who' | 'kind' | 'x' | 'y' | 'dir' | 'reach' | 'at'> {
  return {
    speed: m.speed, rolled: 0, r0: m.startRadius, maxR, growEvery: m.growEvery, bonus: 0,
    dmgLo: m.damage, dmgHi: m.maxDamage, capR: m.maxRadius,
    maxHeld: m.maxHeld, heldDps: m.heldDps, release: m.release, push: m.push,
    bossDamage: m.bossDamage, crashRadius: m.crashRadius, crashDamage: m.crashDamage, frozenMul: m.frozenMul,
    held: [], hit: [], spin: 0,
  };
}

/** 눈덩이 하나를 굴린다 */
export function addBall(s: BattleState, who: MechanicOwner, spec: BallSpec & ReturnType<typeof fromMech>): Snowball {
  const b: Snowball = { id: s.nextId++, who, at: s.time, ...spec };
  (s.snowballs ??= []).push(b);
  return b;
}

/**
 * 고유 장치·부관 스킬로 눈덩이를 굴린다: 아군 무리 앞에서 target 쪽으로.
 * 경보가 걸려 있으면 갈래 수만큼 부채꼴로 갈라진다. 굴린 눈덩이들을 돌려준다
 */
export function rollToward(s: BattleState, ctx: BattleCtx, target: Vec2, who: MechanicOwner, m: AvalancheMech, opts: { maxR?: number; reach?: number; maxHeld?: number; split?: boolean; from?: Vec2 } = {}): Snowball[] {
  const from = opts.from ?? launchFrom(s, ctx, target, who);
  if (!from) return [];
  const dir = Math.atan2(target.y - from.y, target.x - from.x);
  const st = mstate(s, who);
  const split = opts.split !== false ? st.snowSplit : undefined;
  if (split) st.snowSplit = undefined;
  const out: Snowball[] = [];
  const n = split ? Math.max(1, split.count) : 1;
  for (let i = 0; i < n; i++) {
    const off = n > 1 ? ((i / (n - 1)) * 2 - 1) * (split!.spread * Math.PI / 180) : 0;
    const maxR = Math.min(split ? split.maxRadius : m.maxRadius, opts.maxR ?? Infinity);
    const base = fromMech(m, maxR);
    out.push(addBall(s, who, { ...base, maxHeld: opts.maxHeld ?? base.maxHeld, kind: 'big', x: from.x, y: from.y, dir: dir + off, reach: opts.reach ?? m.reach }));
  }
  st.snowRolled = (st.snowRolled ?? 0) + out.length;
  emit(s, 'ring', from, SNOW_WHITE, { life: 0.5, size: 90 });
  emit(s, 'smoke', from, SNOW_WHITE, { count: 6, speed: 50, life: 0.7, size: 10, drag: 2 });
  sound(s, 'skill', from);
  return out;
}

/** 고유 장치를 쓸 수 있는 곳인가 (모아 둔 눈덩이 · 굴릴 자리) */
export function avalancheValid(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean {
  return snowCharges(s, who) >= 1 && launchFrom(s, ctx, pos, who) !== null;
}

/** 고유 장치: 누른 쪽으로 눈덩이 (모아 둔 것 하나를 쓴다) */
/** from: 화면 조준에서 본 굴릴 자리 (생략하면 누른 곳에 가장 가까운 내 병력 앞) */
export function useAvalanche(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player', from?: Vec2): { ok: true; balls: Snowball[] } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = avalancheMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  const have = st.snowCharges ?? 0;
  if (have < 1) return { ok: false, reason: 'charge' };
  const balls = rollToward(s, ctx, pos, who, m, { from, reach: gdReach(s, who, m.reach) }); // 그리다 「눈 둔덕」 교리: 짧게 구른다
  if (!balls.length) return { ok: false, reason: 'noTarget' };
  if (have >= m.maxCharges) st.charge = 0; // 가득 모였던 동안 멈춰 있던 충전을 다시 시작한다
  st.snowCharges = have - 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  return { ok: true, balls };
}

/* ───────────── 매 틱 ───────────── */

/** 바위·지형·지도 끝에 닿았는가 */
function hitsTerrain(ctx: BattleCtx, x: number, y: number, r: number): boolean {
  const { width, height } = ctx.mission.map;
  const e = Math.min(r, 30) * 0.5;
  if (x < e || y < e || x > width - e || y > height - e) return true;
  const n = navOf(ctx.mission);
  if (n && blockedAt(n, { x, y })) return true;
  for (const poly of ctx.mission.map.terrain?.blockers ?? []) if (inPoly(x, y, poly)) return true;
  return false;
}

function inPoly(x: number, y: number, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** 말린 적 하나를 눈덩이 겉에 붙잡아 둔다 (못 움직이고 못 쏜다) */
function holdOn(s: BattleState, u: UnitState, b: Snowball, i: number, r: number): void {
  const a = b.dir + Math.PI + (i - (b.held.length - 1) / 2) * 0.7;
  u.pos.x = b.x + Math.cos(a) * r * 0.55;
  u.pos.y = b.y + Math.sin(a) * r * 0.55;
  u.vel.x = 0; u.vel.y = 0; u.path = undefined;
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + HOLD_TICK);
  u.cooldown = Math.max(u.cooldown, HOLD_TICK);
  u.chilledUntil = s.time + HOLD_TICK;
}

/** 얼어붙게 한다 (움직이지도 쏘지도 못한다) */
function freezeUnit(s: BattleState, u: UnitState, sec: number): void {
  if (u.hp <= 0 || sec <= 0) return;
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + sec);
  u.cooldown = Math.max(u.cooldown, sec);
  u.chilledUntil = Math.max(u.chilledUntil ?? 0, s.time + sec);
}

/** 말린 적을 풀어 준다 (freeze 초 얼어붙는다) */
function releaseAll(s: BattleState, ctx: BattleCtx, b: Snowball, freeze: number): void {
  const nav = navOf(ctx.mission);
  const { width, height } = ctx.mission.map;
  const r = ballRadius(b);
  b.held.forEach((h, i) => {
    const u = s.units.find((x) => x.uid === h.uid);
    if (!u) return;
    u.snowBall = undefined;
    if (u.hp <= 0) return;
    const a = b.dir + (i / Math.max(1, b.held.length)) * Math.PI * 2;
    const to = { x: Math.max(4, Math.min(width - 4, b.x + Math.cos(a) * r * 0.8)), y: Math.max(4, Math.min(height - 4, b.y + Math.sin(a) * r * 0.8)) };
    if (!nav || !blockedAt(nav, to)) { u.pos.x = to.x; u.pos.y = to.y; }
    freezeUnit(s, u, freeze);
    emit(s, 'ring', u.pos, SNOW_ICE, { life: Math.min(1, freeze), size: u.radius * 2.6 });
  });
  if (b.held.length) pushFx(s, { x: b.x, y: b.y, at: s.time, kind: 'release', r });
  b.held = [];
}

/** 눈덩이가 끝난다: 멈춤(stop) · 부서짐(crash, 냉기 폭발) · 보스에 막힘(boss) */
function endBall(s: BattleState, ctx: BattleCtx, b: Snowball, how: 'stop' | 'crash' | 'boss'): void {
  const r = ballRadius(b);
  releaseAll(s, ctx, b, gdRelease(s, b)); // 그리다 「연쇄 눈사태」 교리: 얼지 않는다
  if (how === 'crash' && b.crashRadius > 0) {
    const R = b.crashRadius;
    for (const u of [...s.units]) {
      if (u.side !== 'enemy' || u.hp <= 0 || u.riftHeld || isAir(u)) continue;
      if (dist2(u.pos, b) > (R + u.radius) ** 2) continue;
      damageUnit(s, ctx, u, b.crashDamage, null, 999);
      if (u.hp > 0) applyChill(s, u, SNOW_CHILL);
    }
    emit(s, 'ring', b, SNOW_ICE, { life: 0.7, size: R * 2 });
    emit(s, 'smoke', b, SNOW_WHITE, { count: 14, speed: 120, life: 0.9, size: 14, drag: 2.5 });
    addShake(s, 0.2);
    sound(s, 'boomSmall', b);
  } else {
    emit(s, 'smoke', b, SNOW_WHITE, { count: b.kind === 'small' ? 4 : 10, speed: 70, life: 0.7, size: b.kind === 'small' ? 6 : 12, drag: 2.5 });
  }
  if (b.kind === 'big') pushFx(s, { x: b.x, y: b.y, at: s.time, kind: how === 'crash' ? 'crash' : how === 'boss' ? 'boss' : 'stop', r: how === 'crash' ? b.crashRadius : r });
  b.reach = -1; // 표시: 끝났다
  // 그리다 교리: 눈 둔덕이 남거나(눈 둔덕), 작은 눈덩이 둘로 갈라진다(연쇄 눈사태)
  for (const [dir, cr] of gdOnBallEnd(s, b, r, how)) {
    addBall(s, b.who, {
      kind: 'big', x: b.x + Math.cos(dir) * (r * 0.6), y: b.y + Math.sin(dir) * (r * 0.6), dir, reach: CHAIN_REACH,
      speed: b.speed, rolled: 0, r0: cr, maxR: cr, growEvery: 0, bonus: 0, dmgLo: b.dmgLo, dmgHi: b.dmgHi, capR: b.capR,
      maxHeld: CHAIN_HELD, heldDps: b.heldDps, release: b.release, push: b.push * 0.6,
      bossDamage: b.bossDamage * 0.5, crashRadius: b.crashRadius * 0.6, crashDamage: b.crashDamage * 0.6, frozenMul: b.frozenMul,
      held: [], hit: [], spin: 0, child: true, kicked: true, // 갈래는 새 눈덩이: 방금 풀려난 적도 다시 말아 넣는다
    });
  }
}

/** 가장 가까운 적 무리 쪽 (공에서 700 안, 둘레 150 안 적이 가장 많은 적, 같으면 가까운 쪽). 없으면 null */
function clusterDir(s: BattleState, b: Snowball): number | null {
  const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !isAir(u) && !isStructure(u) && u.snowBall === undefined && dist2(u.pos, b) <= 700 * 700);
  let best: UnitState | null = null, bn = 0, bd = Infinity;
  for (const c of foes) {
    const d = dist2(c.pos, b);
    if (d < 60 * 60) continue;
    let n = 0;
    for (const f of foes) if (dist2(f.pos, c.pos) <= 150 * 150) n++;
    if (n > bn || (n === bn && d < bd)) { bn = n; bd = d; best = c; }
  }
  return best ? Math.atan2(best.pos.y - b.y, best.pos.x - b.x) : null;
}

/** 산악 보병: 때가 되면 앞의 적 쪽으로 작은 눈덩이 */
function infantryRolls(s: BattleState): void {
  for (const u of s.units) {
    if (u.hp <= 0 || (u.controller !== 'player' && u.controller !== 'allyAI') || u.riftHeld) continue;
    if (gdGiantReady(s, u)) { giantRoll(s, u); continue; } // 그리다 「거인 눈덩이」 교리
    const sr = unitById.get(u.defId)?.snowRoll;
    if (!sr || !gdInfantryRolls(s, u)) continue; // 「거인 눈덩이」 교리: 산악 보병은 굴리지 않는다
    if (u.snowAt === undefined) { u.snowAt = s.time + sr.every * 0.5; continue; }
    if (s.time < u.snowAt) continue;
    let best: UnitState | null = null, bd = (sr.range * 0.8) ** 2;
    for (const f of s.units) {
      if (f.side !== 'enemy' || f.hp <= 0 || isAir(f) || f.riftHeld || f.snowBall !== undefined) continue;
      const d = dist2(f.pos, u.pos);
      if (d < bd) { bd = d; best = f; }
    }
    if (!best) { u.snowAt = s.time + 1; continue; }
    u.snowAt = s.time + sr.every;
    const dir = Math.atan2(best.pos.y - u.pos.y, best.pos.x - u.pos.x);
    addBall(s, u.controller as MechanicOwner, {
      kind: 'small', x: u.pos.x + Math.cos(dir) * (u.radius + sr.radius), y: u.pos.y + Math.sin(dir) * (u.radius + sr.radius), dir, reach: sr.range,
      speed: SNOW_DEFAULT.speed * 1.2, rolled: 0, r0: sr.radius, maxR: sr.radius, growEvery: 0, bonus: 0,
      dmgLo: sr.damage, dmgHi: sr.damage, capR: sr.radius, maxHeld: 0, heldDps: 0, release: 0, push: 0,
      bossDamage: sr.damage, crashRadius: 0, crashDamage: 0, frozenMul: 1, held: [], hit: [], spin: 0,
    });
  }
}

/** 그리다 「거인 눈덩이」 교리: 설산 거인이 앞의 적 무리 쪽으로 눈덩이를 직접 굴린다 (적이 멀면 1초 뒤 다시 본다) */
function giantRoll(s: BattleState, g: UnitState): void {
  let best: UnitState | null = null, bn = 0, bd = Infinity;
  const foes = s.units.filter((f) => f.side === 'enemy' && f.hp > 0 && !isAir(f) && !f.riftHeld && f.snowBall === undefined && dist2(f.pos, g.pos) <= GIANT_SIGHT * GIANT_SIGHT);
  for (const c of foes) {
    let n = 0;
    for (const f of foes) if (dist2(f.pos, c.pos) <= 150 * 150) n++;
    const d = dist2(c.pos, g.pos);
    if (n > bn || (n === bn && d < bd)) { bn = n; bd = d; best = c; }
  }
  if (!best) { g.snowAt = s.time + 1; return; }
  g.snowAt = s.time + GIANT_EVERY;
  const m = avalancheMech(s, 'player') ?? SNOW_DEFAULT;
  const dir = Math.atan2(best.pos.y - g.pos.y, best.pos.x - g.pos.x);
  const at = { x: g.pos.x + Math.cos(dir) * (g.radius + GIANT_R0), y: g.pos.y + Math.sin(dir) * (g.radius + GIANT_R0) };
  addBall(s, 'player', {
    ...fromMech(m, GIANT_MAX_R), r0: GIANT_R0, capR: GIANT_MAX_R, dmgHi: GIANT_DMG, maxHeld: GIANT_HELD,
    kind: 'big', x: at.x, y: at.y, dir, reach: GIANT_REACH, kicked: true,
  });
  g.facing = dir;
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'kick', r: GIANT_R0 });
  emit(s, 'smoke', at, SNOW_WHITE, { count: 6, speed: 50, life: 0.7, size: 10, drag: 2 });
  sound(s, 'slash', at);
}

/** 매 틱 (mechanics.updateMechanicsTick, 장치와 상관없이): 산악 보병 눈덩이 · 굴러가는 눈덩이 · 눈더미 */
export function updateSnowballs(s: BattleState, ctx: BattleCtx, dt: number): void {
  infantryRolls(s);
  if (Math.floor(s.time * 4) !== Math.floor((s.time - dt) * 4)) gdMoundGuard(s); // 그리다 「눈 둔덕」 교리
  if (s.snowFx?.length && s.time - s.snowFx[0].at > 3) s.snowFx = s.snowFx.filter((f) => s.time - f.at <= 3);
  updateDrifts(s);
  const list = s.snowballs;
  if (!list?.length) return;
  const drifts = s.effects.filter((fx) => !fx.done && fx.effect.kind === 'snowDrift' && fx.side === 'player');
  for (const b of [...list]) {
    if (b.reach < 0) continue;
    // 1) 구른다
    const step = Math.min(b.speed * dt, Math.max(0, b.reach - b.rolled));
    b.x += Math.cos(b.dir) * step;
    b.y += Math.sin(b.dir) * step;
    b.rolled += step;
    let r = ballRadius(b);
    b.spin += step / Math.max(8, r);
    // 2) 눈더미: 지나가는 눈덩이가 커진다 (더미마다 한 번)
    if (b.kind === 'big') for (const fx of drifts) {
      const e = fx.effect;
      if (e.kind !== 'snowDrift' || (b.drifts ?? []).includes(fx.id)) continue;
      if (dist2(fx.pos, b) > e.radius * e.radius) continue;
      (b.drifts ??= []).push(fx.id);
      b.bonus += e.grow * fx.scale;
      emit(s, 'ring', b, SNOW_WHITE, { life: 0.4, size: r * 2.4 });
    }
    // 3) 설산 거인: 곁을 지나면 걷어차 방향을 틀고 키운다 (눈덩이마다 한 번)
    if (b.kind === 'big' && !b.kicked) {
      for (const g of s.units) {
        if (g.hp <= 0 || g.side !== 'player' || g.riftHeld) continue;
        const k = unitById.get(g.defId)?.snowKick;
        if (!k || dist2(g.pos, b) > (k.radius + r) ** 2) continue;
        b.kicked = true;
        b.bonus += r * k.grow;
        const nd = clusterDir(s, b);
        if (nd !== null) b.dir = nd;
        b.reach = Math.max(b.reach, b.rolled + 600);
        g.facing = b.dir;
        pushFx(s, { x: b.x, y: b.y, at: s.time, kind: 'kick', r });
        emit(s, 'ring', b, SNOW_BLUE, { life: 0.4, size: r * 2.8 });
        addShake(s, 0.08);
        sound(s, 'slash', b);
        break;
      }
    }
    r = ballRadius(b);
    // 4) 지형·지도 끝
    if (hitsTerrain(ctx, b.x, b.y, r)) { endBall(s, ctx, b, b.kind === 'small' ? 'stop' : 'crash'); continue; }
    // 5) 적과 부딪힘
    let ended = false;
    for (const u of [...s.units]) {
      if (u.side !== 'enemy' || u.hp <= 0 || u.riftHeld || isAir(u) || u.snowBall !== undefined) continue;
      if (dist2(u.pos, b) > (r + u.radius) ** 2) continue;
      if (isStructure(u)) {
        // 시설은 바위처럼: 부서진다
        if (b.kind === 'big') damageUnit(s, ctx, u, ballDamage(b), null, 999);
        endBall(s, ctx, b, b.kind === 'small' ? 'stop' : 'crash');
        ended = true; break;
      }
      if (isBoss(u)) {
        // 보스: 눈덩이를 멈춘다
        damageUnit(s, ctx, u, b.kind === 'small' ? b.dmgLo : b.bossDamage * (r / b.capR), null, 999);
        emit(s, 'ring', u.pos, SNOW_WHITE, { life: 0.6, size: r * 3 });
        if (b.kind === 'big') addShake(s, 0.15);
        endBall(s, ctx, b, 'boss');
        ended = true; break;
      }
      if (b.hit.includes(u.uid)) continue;
      b.hit.push(u.uid);
      const mul = frozen(s, u) ? b.frozenMul : 1;
      damageUnit(s, ctx, u, ballDamage(b) * mul, null, 999);
      if (u.hp <= 0) continue;
      if (b.held.length < b.maxHeld && !isBig(u)) {
        // 말려 들어간다
        b.held.push({ uid: u.uid, mul });
        u.snowBall = b.id;
        u.targetUid = null;
        mstate(s, b.who).snowHeldTotal = (mstate(s, b.who).snowHeldTotal ?? 0) + 1;
        emit(s, 'smoke', u.pos, SNOW_WHITE, { count: 4, speed: 40, life: 0.5, size: 8, drag: 2 });
        continue;
      }
      // 밀려난다 (작은 눈덩이는 냉기만)
      applyChill(s, u, SNOW_CHILL);
      if (b.push > 0) shove(s, ctx, u, b.dir, b.push);
    }
    if (ended) continue;
    // 6) 말린 적: 붙잡고 초당 피해
    if (b.held.length) {
      b.held = b.held.filter((h) => {
        const u = s.units.find((x) => x.uid === h.uid);
        if (!u || u.hp <= 0) { if (u) u.snowBall = undefined; return false; }
        return true;
      });
      b.held.forEach((h, i) => {
        const u = s.units.find((x) => x.uid === h.uid)!;
        holdOn(s, u, b, i, r);
        damageUnit(s, ctx, u, b.heldDps * dt * h.mul, null, 999);
        if (u.hp <= 0) u.snowBall = undefined;
      });
      b.held = b.held.filter((h) => s.units.some((x) => x.uid === h.uid && x.hp > 0));
    }
    // 7) 다 굴렀으면 멈춘다
    if (b.rolled >= b.reach - 1e-6) endBall(s, ctx, b, 'stop');
  }
  s.snowballs = list.filter((b) => b.reach >= 0);
}

/** 적 하나를 dir 쪽으로 dist 만큼 민다 (막힌 곳으로는 밀지 않는다) */
function shove(s: BattleState, ctx: BattleCtx, u: UnitState, dir: number, dist: number): void {
  if (isBoss(u) || isStructure(u)) return;
  const { width, height } = ctx.mission.map;
  const nav = navOf(ctx.mission);
  for (let k = 1; k >= 0.25; k -= 0.25) {
    const to = { x: Math.max(4, Math.min(width - 4, u.pos.x + Math.cos(dir) * dist * k)), y: Math.max(4, Math.min(height - 4, u.pos.y + Math.sin(dir) * dist * k)) };
    if (nav && blockedAt(nav, to)) continue;
    u.pos.x = to.x; u.pos.y = to.y; u.path = undefined; u.vel.x = 0; u.vel.y = 0;
    emit(s, 'ring', u.pos, SNOW_ICE, { life: 0.3, size: u.radius * 2.2 });
    return;
  }
}

/* ───────────── 스킬 ───────────── */

/** 눈더미: 안의 적 이동 속도 -slow (얼어 있거나 더 느린 적은 그대로) */
function updateDrifts(s: BattleState): void {
  for (const fx of s.effects) {
    const e = fx.effect;
    if (fx.done || e.kind !== 'snowDrift') continue;
    for (const u of s.units) {
      if (u.side === fx.side || u.hp <= 0 || isAir(u) || u.stats.moveSpeed <= 0) continue;
      if (dist2(u.pos, fx.pos) > (e.radius + u.radius) ** 2) continue;
      const cur = s.time < u.slowUntil ? u.slowFactor : 1;
      if (cur <= 1 - e.slow) continue;
      u.slowFactor = 1 - e.slow; u.slowUntil = s.time + HOLD_TICK;
    }
  }
}

/** 스킬 효과 한 틱 (effects.run). 끝났으면 fx.done */
export function snowEffect(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, own: MechanicOwner | null): void {
  const e = fx.effect;
  if (e.kind === 'snowDrift') {
    // 눈더미는 updateDrifts · updateSnowballs 가 읽는다. 여기서는 시간만 잰다
    if (fx.elapsed >= e.duration * fx.scale) fx.done = true;
    return;
  }
  fx.done = true;
  if (!own) return;
  if (e.kind === 'snowSplit') {
    mstate(s, own).snowSplit = { count: e.count, spread: e.spread, maxRadius: e.maxRadius };
    emit(s, 'ring', fx.pos, SNOW_BLUE, { life: 0.6, size: 160 });
    return;
  }
  if (e.kind === 'snowBurst') { burstAll(s, ctx, own, e.radius, e.damage * fx.scale, e.freeze); return; }
  if (e.kind === 'snowLaunch') {
    const m = avalancheMech(s, own) ?? SNOW_DEFAULT;
    rollToward(s, ctx, fx.pos, own, m, { maxR: e.maxRadius, reach: e.reach, maxHeld: e.maxHeld, split: false });
  }
}

/** 급속 동결: 이 쪽의 굴러가는 큰 눈덩이가 모두 그 자리에서 터진다. 터진 수를 돌려준다 */
export function burstAll(s: BattleState, ctx: BattleCtx, who: MechanicOwner, radius: number, damage: number, freeze: number): number {
  const list = ballsOf(s, who).filter((b) => b.reach >= 0);
  for (const b of list) {
    const r = ballRadius(b);
    const dmg = damage * (r / b.capR);
    const held = new Set(b.held.map((h) => h.uid));
    const muls = new Map(b.held.map((h) => [h.uid, h.mul]));
    releaseAll(s, ctx, b, freeze);
    for (const u of [...s.units]) {
      if (u.side !== 'enemy' || u.hp <= 0 || u.riftHeld || isAir(u)) continue;
      if (!held.has(u.uid) && dist2(u.pos, b) > (radius + u.radius) ** 2) continue;
      damageUnit(s, ctx, u, dmg * (muls.get(u.uid) ?? 1), null, 999);
      if (u.hp > 0 && !held.has(u.uid)) applyChill(s, u, SNOW_CHILL);
    }
    emit(s, 'ring', b, SNOW_ICE, { life: 0.8, size: radius * 2 });
    emit(s, 'smoke', b, SNOW_WHITE, { count: 16, speed: 140, life: 1, size: 16, drag: 2.5 });
    pushFx(s, { x: b.x, y: b.y, at: s.time, kind: 'burst', r: radius });
    b.reach = -1;
  }
  if (list.length) { addShake(s, 0.3); sound(s, 'boomSmall'); }
  if (s.snowballs) s.snowballs = s.snowballs.filter((b) => b.reach >= 0);
  return list.length;
}

/** 경보가 걸려 있는가 */
export const splitArmed = (s: BattleState, who: MechanicOwner): boolean => !!mstate(s, who).snowSplit;

/* ───────────── 봇 ───────────── */

const foeWeight = (u: UnitState): number => (isBoss(u) ? 0 : 1);

/**
 * 눈덩이를 굴릴 곳 (순수에 가까운 계산): 적이 가장 많이 몰린 쪽, 굴릴 자리에서 500 이상 떨어진 무리를 우선.
 * 굴러갈 길(폭 = 반지름 둘)에 걸리는 적 수로 센다. 보스는 길을 막으니 세지 않는다
 */
export function avalancheAim(s: BattleState, ctx: BattleCtx | null, who: MechanicOwner, reach: number, need = 3): { pos: Vec2; score: number } | null {
  const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !isAir(u) && !isStructure(u) && !u.riftHeld && u.snowBall === undefined);
  let best: { pos: Vec2; score: number } | null = null;
  for (const c of foes) {
    const from = launchFrom(s, ctx, c.pos, who);
    if (!from) return null;
    const dx = c.pos.x - from.x, dy = c.pos.y - from.y, d = Math.hypot(dx, dy);
    if (d > reach || d < 1) continue;
    const ux = dx / d, uy = dy / d;
    let n = 0;
    for (const f of foes) {
      const px = f.pos.x - from.x, py = f.pos.y - from.y, al = px * ux + py * uy;
      if (al < 0 || al > Math.min(reach, d + 200)) continue;
      if (Math.abs(px * -uy + py * ux) > 70 + f.radius) continue;
      n += foeWeight(f);
    }
    const sc = n * (d >= 500 ? 1.3 : 1);
    if (!best || sc > best.score) best = { pos: { ...c.pos }, score: sc };
  }
  return best && best.score >= need ? best : null;
}

/** 봇: 눈덩이가 있으면 굴린다 (가득 모였으면 덜 몰려도) */
export function planAvalanche(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = avalancheMech(s, who);
  if (!m) return false;
  const n = snowCharges(s, who);
  if (n < 1) return false;
  const aim = avalancheAim(s, ctx, who, gdReach(s, who, m.reach), n >= m.maxCharges ? 2 : 3);
  if (!aim) return false;
  return useAvalanche(s, ctx, aim.pos, who).ok;
}

/** 봇 스킬: 눈사태 경보 — 눈덩이가 있고 굴릴 곳이 넉넉하면 (아직 걸려 있지 않을 때) */
export function splitWanted(s: BattleState, who: MechanicOwner): boolean {
  if (splitArmed(s, who) || snowCharges(s, who) < 1) return false;
  const m = avalancheMech(s, who);
  return !!m && !!avalancheAim(s, null, who, m.reach, 5);
}

/** 봇 스킬: 급속 동결 — 굴러가는 눈덩이에 말린 적이 셋 이상이거나, 둘레에 적이 넷 이상 */
export function burstWanted(s: BattleState, who: MechanicOwner, radius: number): boolean {
  for (const b of ballsOf(s, who)) {
    if (b.held.length >= 3) return true;
    let n = 0;
    for (const u of s.units) if (u.side === 'enemy' && u.hp > 0 && !isAir(u) && dist2(u.pos, b) <= radius * radius) n++;
    if (n >= 4) return true;
  }
  return false;
}

/* ───────────── 궁극기: 대눈사태 ───────────── */

/** 시작: 아군 뒤쪽(내 병력 가운데에서 누른 곳 반대쪽)에서 누른 쪽으로 */
export function startWall(s: BattleState, ctx: BattleCtx, sp: Extract<UltSpecial, { kind: 'avalancheWall' }>, pos: Vec2, who: MechanicOwner): void {
  const mine = s.units.filter((u) => u.controller === who && u.hp > 0 && !isStructure(u) && !u.echo);
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? pos;
  const c = mine.length ? { x: mine.reduce((a, u) => a + u.pos.x, 0) / mine.length, y: mine.reduce((a, u) => a + u.pos.y, 0) / mine.length } : base;
  let dir = Math.atan2(pos.y - c.y, pos.x - c.x);
  if (Math.hypot(pos.x - c.x, pos.y - c.y) < 1) dir = Math.atan2(pos.y - base.y, pos.x - base.x);
  // 아군 뒤쪽: 무리 가운데에서 누른 곳 반대로 (병력 가운데 + 뒤로 200)
  let back = 200;
  for (const u of mine) back = Math.max(back, -((u.pos.x - c.x) * Math.cos(dir) + (u.pos.y - c.y) * Math.sin(dir)) + 60);
  back = Math.min(back, 400);
  const { width, height } = ctx.mission.map;
  const from = { x: Math.max(0, Math.min(width, c.x - Math.cos(dir) * back)), y: Math.max(0, Math.min(height, c.y - Math.sin(dir) * back)) };
  (s.ultRuns ??= []).push({
    kind: 'avalancheWall', who, start: s.time, until: s.time + sp.duration, from, dir, width: sp.width, dist: sp.dist,
    damage: sp.damage, bossMul: sp.bossMul, freeze: sp.freeze, push: sp.push, hit: [],
  });
  s.flash = Math.max(s.flash, 0.25);
  addShake(s, 0.3);
  sound(s, 'skill');
}

/** 지금 눈 벽 앞머리까지 간 거리 */
export const wallFront = (s: BattleState, r: WallRun): number => r.dist * Math.min(1, Math.max(0, (s.time - r.start) / Math.max(0.01, r.until - r.start)));

/** 한 틱 (ultRun.step, 궁극기 맥락 안). 계속 돌면 true */
export function stepWall(s: BattleState, ctx: BattleCtx, r: WallRun): boolean {
  const front = wallFront(s, r);
  const ux = Math.cos(r.dir), uy = Math.sin(r.dir);
  const half = r.width / 2;
  for (const u of [...s.units]) {
    if (u.side !== 'enemy' || u.hp <= 0 || u.riftHeld || isAir(u) || r.hit.includes(u.uid)) continue;
    const px = u.pos.x - r.from.x, py = u.pos.y - r.from.y, al = px * ux + py * uy;
    if (al < -u.radius || al > front + u.radius) continue;
    if (Math.abs(px * -uy + py * ux) > half + u.radius) continue;
    r.hit.push(u.uid);
    const boss = isBoss(u);
    damageUnit(s, ctx, u, r.damage * (boss ? r.bossMul : 1), null, 999);
    if (u.hp <= 0) continue;
    if (boss || isStructure(u)) { applyChill(s, u, SNOW_CHILL); continue; }
    if (u.snowBall === undefined) shove(s, ctx, u, r.dir, r.push);
    freezeUnit(s, u, r.freeze);
  }
  if (Math.floor((s.time - r.start) * 6) !== Math.floor((s.time - r.start - 1 / 30) * 6)) {
    const at = { x: r.from.x + ux * front, y: r.from.y + uy * front };
    emit(s, 'smoke', at, SNOW_WHITE, { count: 6, speed: 90, life: 0.9, size: 18, drag: 2 });
  }
  if (s.time >= r.until) {
    fillSnow(s, r.who);
    return false;
  }
  return true;
}

/** 이 효과 종류가 그리다 스킬인가 */
export const SNOW_EFFECTS = new Set<Effect['kind']>(['snowDrift', 'snowSplit', 'snowBurst', 'snowLaunch']);
