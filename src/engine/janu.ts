/**
 * 5.34 야누 (위상 · 평행 분대장).
 * - 쌍둥이 병력: 야누의 병력 하나는 한 쌍이다. 전장에 선 몸(빛의 층 또는 그늘의 층)과 숨은 몸(u.twin).
 *   숨은 몸은 그리지도 움직이지도 않는다. 병종·체력·최대 체력만 그 병력 자료(u.twin)에 들고 있다 → 병력 수·성능 부담이 없다.
 *   숨은 몸은 맞지 않고 초당 최대 체력의 hiddenRegen 을 되찾는다.
 * - 고유 장치 「층 바꾸기」(phaseShift): 충전이 차면 버튼(조준 없음)으로 내 쌍둥이 병력 모두가 그 자리에서 짝과 바뀐다.
 *   같은 자리·같은 방향, 각자 제 체력으로. 바꾸는 순간 병력마다 둘레(burstRadius)의 적에게 위상 파열(같은 적은 burstMax 번까지).
 * - 한쪽 몸이 쓰러지면 남은 몸이 그 자리에 나와 계속 싸운다(combat.damageUnit → januFall). 둘 다 쓰러져야 끝이다.
 * - 스킬: 부분 전환(반지름 안만 바꾼다) · 겹침(숨은 쌍둥이가 맞지 않는 그림자로 함께 싸운다) · 피신(다친 병력이 잠깐 다른 층으로 숨어 회복).
 * - 궁극기 「두 세계의 행군」: 숨은 쌍둥이가 진짜 병력으로 나와 함께 싸운다. 끝나면 그때 체력 그대로 숨은 층으로 돌아간다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { keyedBuff } from './fear';
import { emit, sound } from './fx';
import { PERMANENT, mechanicOf, mstate } from './mechanics';
import { spawnUnit } from './spawn';
import { refreshUnitStats, resolveGlobal, resolveUnitStats } from './stats';
import { dashMove, jnBurstAdd, jnDocOf, jnRestMul, turned, turnWanted, twinStrike } from './januDoc';
import type { ActiveEffectState, BattleState, CommanderMechanic, Effect, Id, MechanicOwner, UltRun, UltSpecial, UnitDef, UnitState, Vec2 } from './types';

export type ShiftMech = Extract<CommanderMechanic, { type: 'phaseShift' }>;
type WorldsRun = Extract<UltRun, { kind: 'twoWorlds' }>;

/** 빛의 층 청록 · 그늘의 층 자홍 · 흰 빛 */
export const JANU_CYAN = '#7fe9ff';
export const JANU_MAGENTA = '#ff6ad5';
export const JANU_PALE = '#dffbff';
const FORM_KEY = 'jnForm';
const OVERLAP_KEY = 'jnOverlap';
const WORLDS_KEY = 'jnWorlds';
const FX_LIFE = 2;
/** 쌍둥이가 나란히 설 때 벌어지는 거리 (겹침·궁극기) */
const SIDE_GAP = 20;

const defOf = (id: Id): UnitDef | undefined => unitById.get(id);
const tagsOf = (u: UnitState) => defOf(u.defId)?.tags ?? [];
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure');

export function shiftMech(s: BattleState, who: MechanicOwner): ShiftMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'phaseShift' ? m : null;
}

function pushFx(s: BattleState, f: NonNullable<BattleState['januFx']>[number]): void {
  const list = (s.januFx ??= []);
  list.push(f);
  if (list.length > 160) list.shift();
}

/** 이 병종의 층 (쌍둥이 병종이 아니면 null) */
export const layerOfDef = (id: Id): 'light' | 'shade' | null => defOf(id)?.phasePair?.layer ?? null;
/** 이 병력이 지금 서 있는 층 */
export const layerOf = (u: UnitState): 'light' | 'shade' | null => layerOfDef(u.defId);
/** 생산 목록의 병종(빛의 층)으로: 그늘의 층 병종이면 짝을, 아니면 그대로 */
export function lightIdOf(id: Id): Id {
  const p = defOf(id)?.phasePair;
  return p && p.layer === 'shade' ? p.twin : id;
}

/** 숨은 몸이 살아 있고 지금 숨어 있는가 (바꿀 수 있는 짝이 있는가) */
export const twinReady = (u: UnitState): boolean => !!u.twin && !u.twin.dead && u.twin.out === undefined && u.twin.hp > 0;

/** 쌍둥이 병력인가 (전장에 선 몸이 쌍둥이 병종이고, 겹침 그림자·궁극기로 나온 쌍둥이가 아니다) */
export const isPairUnit = (u: UnitState): boolean => !!defOf(u.defId)?.phasePair && !u.echo && u.jnOutOf === undefined;

/** 숨은 몸의 최대 체력 (지금 걸린 수정자로) */
function hiddenMax(s: BattleState, u: UnitState, def: UnitDef): number {
  return resolveUnitStats(def, s.modifiers[u.controller] ?? [], 0).stats.maxHp;
}

/** 이 몸의 고유 성질(받는 피해 -) 버프를 건다 / 걷는다 */
function applyForm(s: BattleState, u: UnitState): void {
  const def = defOf(u.defId);
  if (!def) return;
  const taken = def.phasePair?.taken ?? 0;
  const had = u.buffs.some((b) => b.key === FORM_KEY);
  if (!taken && !had) return;
  u.buffs = u.buffs.filter((b) => b.key !== FORM_KEY);
  if (taken) u.buffs.push({ key: FORM_KEY, until: PERMANENT, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -taken }] });
  refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
}

/** 쌍둥이를 붙인다 (생산·시작 병력 모두: 처음 보는 쌍둥이 병종이면). 붙였으면 true */
export function initTwin(s: BattleState, u: UnitState): boolean {
  if (u.twin || u.echo || u.jnOutOf !== undefined || u.hp <= 0) return false;
  const p = defOf(u.defId)?.phasePair;
  const tdef = p ? defOf(p.twin) : undefined;
  if (!p || !tdef) return false;
  const max = hiddenMax(s, u, tdef);
  u.twin = { defId: tdef.id, hp: max, maxHp: max };
  applyForm(s, u);
  return true;
}

/** 이 몸을 다른 병종(def)으로 갈아 끼운다: 자리·방향·명령은 그대로, 체력은 hp / max 비율로 */
function becomeDef(s: BattleState, u: UnitState, def: UnitDef, hp: number, max: number): void {
  u.defId = def.id;
  u.radius = def.visual.size;
  const { stats, siegeMul } = resolveUnitStats(def, u.buffs.length ? [...(s.modifiers[u.controller] ?? []), ...u.buffs.flatMap((b) => b.modifiers)] : (s.modifiers[u.controller] ?? []), s.time - u.spawnedAt, u.holding);
  u.stats = stats; u.siegeMul = siegeMul;
  u.hp = Math.max(1, Math.min(stats.maxHp, max > 0 ? (hp / max) * stats.maxHp : hp));
  u.shield = Math.min(u.shield, stats.maxShield ?? 0);
  u.cooldown = Math.min(u.cooldown, 0.3);
  u.pendingCleave = undefined;
  applyForm(s, u);
}

/** 파열 피해 (교리만큼 더) */
const burstOf = (s: BattleState, who: MechanicOwner, m: Pick<ShiftMech, 'burstDamage'>): number =>
  m.burstDamage + resolveGlobal('jnBurst', 0, s.modifiers[who] ?? []);

const BURST_DEFAULT = { burstRadius: 80, burstDamage: 20, burstMax: 3 };

/**
 * 한 병력을 짝과 바꾼다. hits: 이번 바꾸기에서 적마다 맞은 파열 수 (같은 적 burstMax 번까지).
 * 바꿨으면 true
 */
export function swapUnit(s: BattleState, ctx: BattleCtx, u: UnitState, hits: Map<number, number>, who: MechanicOwner, burst = true): boolean {
  if (u.hp <= 0 || !twinReady(u) || u.riftHeld || u.echo || u.jnOutOf !== undefined) return false;
  const tw = u.twin!;
  const tdef = defOf(tw.defId);
  if (!tdef) return false;
  const cur = { defId: u.defId, hp: u.hp, maxHp: u.stats.maxHp };
  becomeDef(s, u, tdef, tw.hp, tw.maxHp);
  u.twin = cur;
  const layer = tdef.phasePair?.layer ?? 'light';
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'swap', r: u.radius * 3, layer, uid: u.uid });
  emit(s, 'ring', u.pos, layer === 'light' ? JANU_CYAN : JANU_MAGENTA, { life: 0.45, size: u.radius * 4 });
  // 야누 교리 (januDoc): 「파열 돌격」은 빛의 몸이 적 앞으로 뛰어들고 그늘의 몸이 물러선다. 「겹친 몸」은 파열이 없다
  const doc = jnDocOf(s, who);
  if (doc === 'dash') { dashMove(s, ctx, u, layer); pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'swap', r: u.radius * 3, layer, uid: u.uid }); }
  const add = jnBurstAdd(s, who);
  if (!burst || add === null) return true;
  // 위상 파열
  const m = shiftMech(s, who) ?? BURST_DEFAULT;
  const dmg = burstOf(s, who, m) + add;
  const R = m.burstRadius;
  let any = false;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld) continue;
    if (dist2(e.pos, u.pos) > (R + e.radius) ** 2) continue;
    const n = hits.get(e.uid) ?? 0;
    if (n >= m.burstMax) continue;
    hits.set(e.uid, n + 1);
    damageUnit(s, ctx, e, dmg, null);
    any = true;
  }
  if (any) pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'burst', r: R, layer });
  return true;
}

/** 바꿀 수 있는 내 쌍둥이 병력 (at·radius 를 주면 그 안만) */
export function swappable(s: BattleState, who: MechanicOwner, at?: Vec2, radius?: number): UnitState[] {
  return s.units.filter((u) => u.controller === who && u.hp > 0 && isPairUnit(u) && twinReady(u) && !u.riftHeld
    && (!at || radius === undefined || dist2(u.pos, at) <= (radius + u.radius) ** 2));
}

/** 여럿을 한꺼번에 바꾼다. 바꾼 수 */
export function swapMany(s: BattleState, ctx: BattleCtx, who: MechanicOwner, list: UnitState[]): number {
  const hits = new Map<number, number>();
  let n = 0;
  for (const u of list) if (swapUnit(s, ctx, u, hits, who)) n++;
  if (n) {
    const st = mstate(s, who);
    st.jnSwaps = (st.jnSwaps ?? 0) + 1;
    st.jnLastAt = s.time;
    sound(s, 'skill', list[0]?.pos);
  }
  return n;
}

/** 고유 장치: 충전이 차 있으면 내 쌍둥이 병력 모두 층을 바꾼다 */
export function useShift(s: BattleState, ctx: BattleCtx, who: MechanicOwner = 'player'): { ok: true; n: number } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = shiftMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  const list = swappable(s, who);
  if (!list.length) return { ok: false, reason: 'noTarget' };
  const n = swapMany(s, ctx, who, list);
  st.charge = 0;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  s.flash = Math.max(s.flash, 0.12);
  return { ok: true, n };
}

/** 지금 더 많이 서 있는 층 (내 쌍둥이 병력 기준. 없으면 null) */
export function mainLayer(s: BattleState, who: MechanicOwner = 'player'): 'light' | 'shade' | null {
  let l = 0, d = 0;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || !isPairUnit(u)) continue;
    if (layerOf(u) === 'light') l++; else d++;
  }
  if (!l && !d) return null;
  return l >= d ? 'light' : 'shade';
}

/** 숨은 몸이 초당 되찾는 비율 */
export const restRate = (s: BattleState, who: MechanicOwner, m: ShiftMech): number => (m.hiddenRegen + resolveGlobal('jnRest', 0, s.modifiers[who] ?? [])) * jnRestMul(s, who);

/** 매 틱 (mechanics.updateMechanicsTick): 쌍둥이 붙이기 · 숨은 몸 회복 · 첫 충전 앞당기기 */
export function updateJanu(s: BattleState, _ctx: BattleCtx, m: ShiftMech, who: MechanicOwner, dt: number): void {
  s.januOn = true;
  const st = mstate(s, who);
  if (!st.jnPrimed) {
    st.jnPrimed = true;
    // 전투 시작 firstUse 초 뒤에 처음 찬다
    st.charge = Math.max(st.charge, 1 - m.firstUse / m.recharge);
  }
  const rate = restRate(s, who, m);
  const doc = jnDocOf(s, who);
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0) continue;
    if (!u.twin) { if (!initTwin(s, u)) continue; }
    // 야누 교리: 「번갈아 서기」 지친 몸이 혼자 짝과 바뀐다 · 「겹친 몸」 숨은 몸이 함께 친다
    if (doc && isPairUnit(u) && twinReady(u) && !u.riftHeld) {
      if (doc === 'turn' && turnWanted(s, u) && swapUnit(s, _ctx, u, new Map(), who, false)) turned(s, _ctx, u);
      else if (doc === 'twin') twinStrike(s, _ctx, u, dt, (t, dmg) => damageUnit(s, _ctx, t, dmg, u.uid));
    }
    const tw = u.twin!;
    if (tw.dead || tw.out !== undefined || tw.hp >= tw.maxHp) continue;
    tw.hp = Math.min(tw.maxHp, tw.hp + tw.maxHp * rate * dt);
  }
  if (s.januFx?.length && s.time - s.januFx[0].at > FX_LIFE) s.januFx = s.januFx.filter((f) => s.time - f.at <= FX_LIFE);
}

/* ───────────── 쓰러짐 (combat.damageUnit) ───────────── */

/** 전장에 선 몸이 쓰러질 피해를 받았다: 숨은 몸이 살아 있으면 그 자리에 나와 계속 싸운다. 나왔으면 true */
export function januFall(s: BattleState, u: UnitState): boolean {
  if (!twinReady(u) || u.echo || u.jnOutOf !== undefined) return false;
  const tw = u.twin!;
  const tdef = defOf(tw.defId);
  if (!tdef) return false;
  const dead = { defId: u.defId, hp: 0, maxHp: u.stats.maxHp, dead: true };
  becomeDef(s, u, tdef, tw.hp, tw.maxHp);
  u.twin = dead;
  u.invulnUntil = Math.max(u.invulnUntil ?? 0, s.time + 0.4);
  u.hitFlash = 0.12;
  const layer = tdef.phasePair?.layer ?? 'light';
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'fall', r: u.radius * 4, layer, uid: u.uid });
  emit(s, 'flash', u.pos, JANU_PALE, { life: 0.25, size: u.radius * 4 });
  emit(s, 'ring', u.pos, layer === 'light' ? JANU_CYAN : JANU_MAGENTA, { life: 0.6, size: u.radius * 5 });
  sound(s, 'duel', u.pos);
  return true;
}

/* ───────────── 스킬 (effects.run) ───────────── */

/** 부분 전환: 반지름 안 내 병력만 층을 바꾼다 (장치 충전과 상관없음) */
export function layerSwapArea(s: BattleState, ctx: BattleCtx, who: MechanicOwner, pos: Vec2, radius: number): number {
  const list = swappable(s, who, pos, radius);
  const n = swapMany(s, ctx, who, list);
  emit(s, 'ring', pos, JANU_CYAN, { life: 0.6, size: radius * 2 });
  return n;
}

/** 겹침: 반지름 안 내 병력의 숨은 쌍둥이가 맞지 않는 그림자로 함께 나온다 (가까운 순으로 max 기). 나온 수 */
export function overlapArea(s: BattleState, who: MechanicOwner, pos: Vec2, e: Extract<Effect, { kind: 'overlap' }>, scale = 1): number {
  const list = swappable(s, who, pos, e.radius).sort((a, b) => dist2(a.pos, pos) - dist2(b.pos, pos)).slice(0, e.max);
  const life = e.duration * scale;
  let n = 0;
  for (const u of list) {
    const tw = u.twin!;
    const at = beside(u, 1);
    const c = spawnUnit(s, tw.defId, u.side, u.controller, at, { ...u.order } as UnitState['order']);
    if (!c) continue;
    c.echo = true;
    c.expireAt = s.time + life;
    c.invulnUntil = c.expireAt;
    c.facing = u.facing; c.turretAngle = u.turretAngle;
    c.hp = Math.max(1, (tw.hp / Math.max(1, tw.maxHp)) * c.stats.maxHp);
    keyedBuff(s, c, OVERLAP_KEY, life, [{ stat: 'attackDamage', op: 'mul', value: e.damageMul - 1 }]);
    pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'overlap', r: c.radius * 3, layer: layerOfDef(tw.defId) ?? 'shade', uid: c.uid });
    n++;
  }
  emit(s, 'ring', pos, JANU_MAGENTA, { life: 0.6, size: e.radius * 2 });
  if (n) sound(s, 'skill', pos);
  return n;
}

/** 짝 곁 자리: 바라보는 쪽의 옆으로 SIDE_GAP (k = 1 오른쪽, -1 왼쪽) */
function beside(u: UnitState, k: number): Vec2 {
  const a = u.facing + Math.PI / 2;
  return { x: u.pos.x + Math.cos(a) * SIDE_GAP * k, y: u.pos.y + Math.sin(a) * SIDE_GAP * k };
}

/** 피신: 반지름 안 체력 hpBelow 아래 내 병력이 duration 초 동안 사라져(맞지 않음) 초당 regen 회복한 뒤 같은 자리로 돌아온다. 숨긴 수 */
export function refugeArea(s: BattleState, who: MechanicOwner, side: UnitState['side'], pos: Vec2, e: Extract<Effect, { kind: 'refuge' }>, scale = 1): number {
  const dur = e.duration * scale;
  let n = 0;
  for (const u of s.units) {
    if (u.side !== side || u.controller !== who || u.hp <= 0 || u.riftHeld || u.echo || isStructure(u)) continue;
    if (u.stats.moveSpeed <= 0 || u.hp >= u.stats.maxHp * e.hpBelow) continue;
    if (dist2(u.pos, pos) > (e.radius + u.radius) ** 2) continue;
    const until = s.time + dur;
    // 틈 속에 머무는 것처럼: 보이지 않고 맞지 않으며 움직이지 않는다. 돌아오는 것은 rift.updateBanished (잃는 체력 0, 제자리)
    u.riftHeld = { who, releaseAt: until, banish: { from: { ...u.pos }, hpLoss: 0, daze: 0, toExit: false } };
    u.invulnUntil = Math.max(u.invulnUntil ?? 0, until);
    u.cooldown = Math.max(u.cooldown, dur);
    u.targetUid = null; u.vel.x = 0; u.vel.y = 0;
    u.jnRefuge = { until, regen: e.regen };
    pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'refuge', r: u.radius * 3, uid: u.uid });
    emit(s, 'ring', u.pos, JANU_PALE, { life: 0.5, size: u.radius * 4 });
    n++;
  }
  emit(s, 'ring', pos, JANU_PALE, { life: 0.6, size: e.radius * 2 });
  if (n) sound(s, 'skill', pos);
  return n;
}

/** 매 틱 (장치와 상관없이, mechanics.updateMechanics): 피신한 병력의 회복과 돌아옴 표시 */
export function updateRefuge(s: BattleState, dt: number): void {
  for (const u of s.units) {
    const r = u.jnRefuge;
    if (!r) continue;
    if (u.hp <= 0) { u.jnRefuge = undefined; continue; }
    if (u.riftHeld) { u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * r.regen * dt); continue; }
    // 돌아왔다
    u.jnRefuge = undefined;
    u.cooldown = Math.min(u.cooldown, 0.2);
    pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'back', r: u.radius * 3, uid: u.uid });
  }
}

/** effects.run 에서 부른다 */
export function januEffect(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, own: MechanicOwner): void {
  const e = fx.effect;
  if (e.kind === 'layerSwap') layerSwapArea(s, ctx, own, fx.pos, e.radius);
  else if (e.kind === 'overlap') overlapArea(s, own, fx.pos, e, fx.scale);
  else if (e.kind === 'refuge') refugeArea(s, own, fx.side, fx.pos, e, fx.scale);
  fx.done = true;
}

/* ───────────── 궁극기 두 세계의 행군 ───────────── */

export const worldsOf = (s: BattleState, who: MechanicOwner): WorldsRun | undefined =>
  s.ultRuns?.find((r): r is WorldsRun => r.kind === 'twoWorlds' && r.who === who && !r.ended);

/** 시작: 숨은 쌍둥이를 진짜 병력으로 내보낸다 (싸우는 병력 먼저, max 기까지) */
export function startWorlds(s: BattleState, sp: Extract<UltSpecial, { kind: 'twoWorlds' }>, who: MechanicOwner): WorldsRun {
  const run: WorldsRun = { kind: 'twoWorlds', who: who === 'allyAI' ? 'allyAI' : 'player', start: s.time, until: s.time + sp.duration, damage: sp.damage, max: sp.max, out: [] };
  (s.ultRuns ??= []).push(run);
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0);
  const near = (u: UnitState) => foes.reduce((b, e) => Math.min(b, dist2(e.pos, u.pos)), Infinity);
  const list = swappable(s, who).sort((a, b) => near(a) - near(b) || a.uid - b.uid).slice(0, sp.max);
  for (const u of list) {
    const tw = u.twin!;
    const at = beside(u, -1);
    const t = spawnUnit(s, tw.defId, u.side, u.controller, at, { ...u.order } as UnitState['order']);
    if (!t) continue;
    t.hp = Math.max(1, (tw.hp / Math.max(1, tw.maxHp)) * t.stats.maxHp);
    t.facing = u.facing; t.turretAngle = u.turretAngle;
    t.jnOutOf = u.uid;
    // 병력 상한에 들지 않게 (끝나면 직접 거둔다)
    t.expireAt = run.until + 1;
    tw.out = t.uid;
    run.out.push({ t: t.uid, p: u.uid, pDef: u.defId, pMax: u.stats.maxHp });
    pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'twin', r: t.radius * 3, layer: layerOfDef(tw.defId) ?? 'shade', uid: t.uid });
  }
  applyWorldsBuff(s, run);
  s.flash = Math.max(s.flash, 0.35);
  sound(s, 'skill');
  return run;
}

function applyWorldsBuff(s: BattleState, r: WorldsRun): void {
  const left = r.until - s.time;
  if (left <= 0) return;
  for (const u of s.units) {
    if (u.controller !== r.who || u.hp <= 0 || isStructure(u)) continue;
    if (u.buffs.some((b) => b.key === WORLDS_KEY)) continue;
    keyedBuff(s, u, WORLDS_KEY, left, [{ stat: 'attackDamage', op: 'mul', value: r.damage }]);
  }
}

/** 끝: 나온 쌍둥이를 그때 체력 그대로 숨은 층으로 돌려보낸다. 짝이 쓰러졌으면 쌍둥이가 남아 계속 싸운다 */
export function endWorlds(s: BattleState, r: WorldsRun): void {
  if (r.ended) return;
  r.ended = true;
  for (const o of r.out) {
    const t = s.units.find((x) => x.uid === o.t);
    const p = s.units.find((x) => x.uid === o.p && x.hp > 0);
    const tAlive = !!t && t.hp > 0;
    if (p && p.twin && p.twin.out === o.t) {
      // 짝이 살아 있다: 쌍둥이는 숨은 층으로 (쓰러졌으면 쓰러진 대로)
      p.twin = tAlive
        ? { defId: t!.defId, hp: t!.hp, maxHp: t!.stats.maxHp }
        : { defId: p.twin.defId, hp: 0, maxHp: p.twin.maxHp, dead: true };
      if (tAlive) {
        pushFx(s, { x: t!.pos.x, y: t!.pos.y, at: s.time, kind: 'swap', r: t!.radius * 3, layer: layerOf(t!) ?? 'shade', uid: p.uid });
        t!.hp = 0; // 조용히 거둔다 (처치·손실로 세지 않는다)
      }
    } else if (tAlive) {
      // 짝이 쓰러졌다: 쌍둥이가 남아 계속 싸운다 (숨은 몸은 이제 없다)
      t!.jnOutOf = undefined;
      t!.expireAt = undefined;
      t!.twin = { defId: o.pDef, hp: 0, maxHp: o.pMax, dead: true };
    }
  }
}

/** 한 틱 (ultRun.step). 계속 돌면 true */
export function stepWorlds(s: BattleState, _ctx: BattleCtx, r: WorldsRun): boolean {
  if (s.time < r.until) {
    // 뒤늦게 나온 병력에도 공격력을 건다 (0.5초마다)
    if (Math.floor(s.time * 2) !== Math.floor((s.time - 1 / 30) * 2)) applyWorldsBuff(s, r);
    return true;
  }
  endWorlds(s, r);
  return false;
}

/* ───────────── 봇·AI 아군 ───────────── */

/** 근접으로 치는 적인가 (사거리 80 이하) */
const meleeFoe = (u: UnitState): boolean => u.stats.attackRange <= 80;

/**
 * 층을 바꿀 때인가 (mechanicAI · 봇):
 *  1) 전장에 선 내 쌍둥이 병력의 평균 체력이 50% 아래이고, 숨은 몸이 그보다 넉넉하면 바꾼다.
 *  2) 곁(400)의 적이 대부분(60% 이상) 근접인데 그늘의 층(원거리)에 서 있거나, 대부분 원거리인데 빛의 층에 서 있으면 바꾼다
 *     (숨은 몸 평균 체력이 절반은 넘을 때만).
 * 바꾼 지 3초 안이면 기다린다.
 */
export function shiftWanted(s: BattleState, who: MechanicOwner): boolean {
  const st = mstate(s, who);
  if (st.jnLastAt !== undefined && s.time - st.jnLastAt < 3) return false;
  const pairs = swappable(s, who);
  if (!pairs.length) return false;
  let shown = 0, hidden = 0;
  for (const u of pairs) { shown += u.hp / Math.max(1, u.stats.maxHp); hidden += u.twin!.hp / Math.max(1, u.twin!.maxHp); }
  shown /= pairs.length; hidden /= pairs.length;
  if (shown < 0.5 && hidden > shown + 0.1) return true;
  if (hidden < 0.5) return false;
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld && !isStructure(e) && pairs.some((u) => dist2(u.pos, e.pos) <= 400 * 400));
  if (foes.length < 3) return false;
  const melee = foes.filter(meleeFoe).length / foes.length;
  const layer = mainLayer(s, who);
  return (melee >= 0.6 && layer === 'shade') || (melee <= 0.4 && layer === 'light');
}

/** 부분 전환을 쓸 곳: 반지름 안에 지친(체력 45% 아래, 숨은 몸이 더 넉넉한) 내 쌍둥이 병력이 둘 이상 몰린 곳 */
export function partialSpot(s: BattleState, who: MechanicOwner, radius: number): Vec2 | null {
  const tired = swappable(s, who).filter((u) => u.hp < u.stats.maxHp * 0.45 && u.twin!.hp / Math.max(1, u.twin!.maxHp) > u.hp / Math.max(1, u.stats.maxHp) + 0.15);
  let best: UnitState | null = null, bn = 0;
  for (const u of tired) {
    const n = tired.filter((o) => dist2(o.pos, u.pos) <= radius * radius).length;
    if (n > bn) { bn = n; best = u; }
  }
  return best && bn >= 2 ? { ...best.pos } : null;
}

/** 겹침을 쓸 곳: 적과 맞붙은(곁 300) 쌍둥이 병력이 반지름 안에 넷 이상인 곳 (가장 많은 곳) */
export function overlapSpot(s: BattleState, who: MechanicOwner, radius: number): Vec2 | null {
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld && !isStructure(e));
  const fight = swappable(s, who).filter((u) => foes.some((e) => dist2(e.pos, u.pos) <= 300 * 300));
  let best: UnitState | null = null, bn = 0;
  for (const u of fight) {
    const n = fight.filter((o) => dist2(o.pos, u.pos) <= radius * radius).length;
    if (n > bn) { bn = n; best = u; }
  }
  return best && bn >= 4 ? { ...best.pos } : null;
}

/** 피신을 쓸 곳: 반지름 안에 체력 hpBelow 아래이면서 적 곁(300)에 있는 내 병력이 둘 이상인 곳 */
export function refugeSpot(s: BattleState, who: MechanicOwner, radius: number, hpBelow: number): Vec2 | null {
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld && !isStructure(e));
  const hurt = s.units.filter((u) => u.controller === who && u.hp > 0 && !u.riftHeld && !u.echo && !isStructure(u) && u.stats.moveSpeed > 0
    && u.hp < u.stats.maxHp * hpBelow && foes.some((e) => dist2(e.pos, u.pos) <= 300 * 300));
  let best: UnitState | null = null, bn = 0;
  for (const u of hurt) {
    const n = hurt.filter((o) => dist2(o.pos, u.pos) <= radius * radius).length;
    if (n > bn) { bn = n; best = u; }
  }
  return best && bn >= 2 ? { ...best.pos } : null;
}
