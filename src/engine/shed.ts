/**
 * 5.38 케흐트 (심층 · 허물 벗는 자).
 * - 고유 장치 「탈피」(shed): recharge 초마다 하나, maxCharges 개까지 모아 둔다. 지점을 누르면 반지름 안의 체력 절반 아래 내 병력이 허물을 벗는다.
 *   · 벗은 병력: 체력이 최대 체력의 healTo 까지 차오르고(이미 넘으면 그대로), hasteFor 초 동안 이동 속도 +haste.
 *   · 벗은 자리마다 허물(미끼)이 남는다: 체력 = 그 병력 최대 체력 × huskHp, huskLife 초. 지도 전체 maxHusks 개(넘으면 가장 오래된 것부터 사라짐).
 *   · 둘레 lure 안의 적은 허물을 먼저 친다(보스 제외).
 *   · 허물이 깨지면 둘레 poisonRadius 에 poisonFor 초 동안 초당 poisonDps 독 가루. 수명이 다해 사라지면 독은 없다.
 * - 허물 투척수: every 초마다 노리는 적 쪽 앞에 작은 허물을 던진다. 겹껍질 거구: 체력이 66%·33% 아래로 처음 떨어질 때마다 껍질을 벗고 20% 회복.
 * - 스킬: 독 껍질(허물이 모두 터짐) · 허물 벽(큰 허물 셋을 일렬로) · 껍질 굳히기(장갑 버프, 공용 buff 효과).
 * - 궁극기 「대탈피」: 내 병력 모두 허물을 벗고 40% 회복, 전선에 허물 10개, 10초 동안 독 가루 피해 2배.
 * 허물은 부서질 수 있는 시설 유닛(kt_husk, controller 'defense')이다. 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { addShake, emit, sound } from './fx';
import { keyedBuff } from './fear';
import { mechanicOf, mstate } from './mechanics';
import { blockedAt, navOf } from './nav';
import { spawnUnit } from './spawn';
import { refreshUnitStats } from './stats';
import { CLONE_HEAL_TO, ktDocOf, ktDoctrine, marchHusks, markClone, riseClones, updateShells, wearShell } from './kechtDoc';
import type { ActiveEffectState, BattleState, CommanderMechanic, Husk, HuskShape, MechanicOwner, MechanicState, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type ShedMech = Extract<CommanderMechanic, { type: 'shed' }>;
type ShedRun = Extract<UltRun, { kind: 'greatShed' }>;

/** 허물 시설 병종 */
export const HUSK_ID = 'kt_husk';
/** 연둣빛 독 · 바랜 껍질빛 */
export const SHED_GREEN = '#b8e86a';
export const HUSK_PALE = '#d8d2b0';
const HUSK_HP_KEY = 'ktHuskHp';
const HASTE_KEY = 'ktShed';
/** 허물이 적을 끄는 표시를 다시 거는 틱 여유 */
const LURE_HOLD = 0.35;
/** 독 가루가 피해를 주는 간격 */
const POISON_TICK = 0.25;
/** 부관 스킬·장치가 없을 때 쓰는 기본 규칙 (케흐트 고유 장치와 같은 값) */
export const SHED_DEFAULT: ShedMech = {
  type: 'shed', name: '탈피', description: '',
  recharge: 30, maxCharges: 2, radius: 300, hpBelow: 0.5, healTo: 0.6, haste: 0.25, hasteFor: 4,
  huskHp: 0.3, huskLife: 20, maxHusks: 12, lure: 150, poisonRadius: 100, poisonDps: 20, poisonFor: 4,
};
/** 병종 → 허물 모양 (케흐트 병력이 아니면 갑각병 모양) */
const SHAPE: Record<string, HuskShape> = { kt_crab: 'crab', kt_thrower: 'thrower', kt_giant: 'giant' };

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const isFixed = (u: UnitState): boolean => tagsOf(u).includes('structure') || u.stats.moveSpeed <= 0;

export function shedMech(s: BattleState, who: MechanicOwner): ShedMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'shed' ? m : null;
}
/** 장치가 없으면(부관 스킬·AI 아군 스킬) 기본 규칙 */
const rulesOf = (s: BattleState, who: MechanicOwner): ShedMech => shedMech(s, who) ?? SHED_DEFAULT;

function pushFx(s: BattleState, f: NonNullable<BattleState['huskFx']>[number]): void {
  const list = (s.huskFx ??= []);
  list.push(f);
  if (list.length > 96) list.shift();
}

/* ───────────── 충전 (눈사태와 같은 모아 두기) ───────────── */

/** 모아 둔 탈피 수 */
export const shedCharges = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).shedCharges ?? 0;

function settle(st: MechanicState, max: number): void {
  let n = st.shedCharges ?? 0;
  while (st.charge >= 1 - 1e-9 && n < max) { n++; st.charge = Math.max(0, st.charge - 1); }
  if (n >= max) { n = max; st.charge = 1; }
  st.shedCharges = n;
}

/** 매 틱 (mechanics.updateMechanicsTick, 충전을 올린 뒤) */
export function updateShedMech(s: BattleState, m: ShedMech, who: MechanicOwner): void {
  settle(mstate(s, who), m.maxCharges);
}

/* ───────────── 허물 ───────────── */

/** 지도 위 서 있는 허물 (이 쪽 것만, who 를 주지 않으면 모두) */
export function liveHusks(s: BattleState, who?: MechanicOwner): UnitState[] {
  const out: UnitState[] = [];
  for (const h of s.husks ?? []) {
    if (who && h.who !== who) continue;
    const u = s.units.find((x) => x.uid === h.uid && x.hp > 0);
    if (u) out.push(u);
  }
  return out;
}

/** 허물이 될 수 있는 내 병력인가 (시설·허물·메아리·틈 속 제외) */
function shedable(u: UnitState, who: MechanicOwner): boolean {
  return u.controller === who && u.hp > 0 && !u.husk && !isFixed(u) && !u.riftHeld && !u.echo && !u.tunnelTo;
}

/** 허물 하나를 세운다. ult 면 상한에 들지 않는다. 상한을 넘으면 가장 오래된 (상한에 드는) 허물이 사라진다 */
export function placeHusk(s: BattleState, who: MechanicOwner, pos: Vec2, hp: number, life: number, shape: HuskShape, radius: number, ult = false): UnitState | null {
  const u = spawnUnit(s, HUSK_ID, 'player', 'defense', pos);
  if (!u) return null;
  const def = unitById.get(HUSK_ID)!;
  u.husk = shape;
  u.radius = Math.max(6, radius);
  // 체력: 병종 기본(100)에 배율 버프를 붙여 둔다 (스탯을 다시 계산해도 남는다)
  u.buffs.push({ key: HUSK_HP_KEY, until: 1e9, modifiers: [{ stat: 'maxHp', op: 'mul', value: Math.max(1, hp) / def.stats.maxHp - 1 }] });
  refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  u.hp = u.stats.maxHp;
  const list = (s.husks ??= []);
  list.push({ uid: u.uid, who, x: pos.x, y: pos.y, until: s.time + life, ...(ult ? { ult: true } : {}) });
  if (!ult) {
    const cap = rulesOf(s, who).maxHusks;
    const own = list.filter((h) => !h.ult);
    for (let i = 0; i < own.length - cap; i++) fadeHusk(s, own[i]);
  }
  return u;
}

/** 조용히 사라진다 (독 없음) */
function fadeHusk(s: BattleState, h: Husk): void {
  const u = s.units.find((x) => x.uid === h.uid);
  if (u && u.hp > 0) { u.expireAt = s.time; pushFx(s, { x: h.x, y: h.y, at: s.time, kind: 'fade', r: u.radius }); }
  if (s.husks) s.husks = s.husks.filter((x) => x !== h);
}

/** 깨진다: 독 가루를 놓는다 */
function breakHusk(s: BattleState, h: Husk, r: number): void {
  const m = rulesOf(s, h.who);
  addCloud(s, h.who, { x: h.x, y: h.y }, m);
  const st = mstate(s, h.who);
  st.huskBroken = (st.huskBroken ?? 0) + 1;
  pushFx(s, { x: h.x, y: h.y, at: s.time, kind: 'break', r });
  emit(s, 'smoke', { x: h.x, y: h.y }, SHED_GREEN, { count: 10, speed: 70, life: 1.2, size: 12, drag: 2 });
  emit(s, 'debris', { x: h.x, y: h.y }, HUSK_PALE, { count: 8, speed: 110, life: 0.6, size: 2.6 });
  sound(s, 'boomSmall', { x: h.x, y: h.y });
  if (s.husks) s.husks = s.husks.filter((x) => x !== h);
}

function addCloud(s: BattleState, who: MechanicOwner, at: Vec2, m: ShedMech): void {
  (s.poisonClouds ??= []).push({ x: at.x, y: at.y, r: m.poisonRadius, dps: m.poisonDps, at: s.time, until: s.time + m.poisonFor, next: s.time, who });
}

/** 지금 이 쪽 독 가루 배율 (대탈피 중이면 2배) */
export function poisonMul(s: BattleState, who: MechanicOwner): number {
  let k = 1;
  for (const r of s.ultRuns ?? []) if (r.kind === 'greatShed' && r.who === who && s.time < r.until) k = Math.max(k, r.poisonMul);
  return k;
}

/* ───────────── 허물 벗기 ───────────── */

/** 한 병력이 허물을 벗는다: 체력이 healTo 까지(또는 heal 만큼 더), 빨라짐, 자리에 허물 (leave 가 false 면 허물 없음) */
export function shedUnit(s: BattleState, u: UnitState, who: MechanicOwner, m: ShedMech, opts: { heal?: number; healTo?: number; leave?: boolean } = {}): UnitState | null {
  const max = u.stats.maxHp;
  const doc = ktDocOf(s, who);
  if (opts.heal !== undefined) u.hp = Math.min(max, u.hp + max * opts.heal);
  else u.hp = Math.max(u.hp, max * Math.min(opts.healTo ?? m.healTo, doc === 'clone' ? CLONE_HEAL_TO : 1)); // 케흐트 「허물 분신」 교리: 새 몸 일부는 허물 쪽으로
  if (m.haste > 0) keyedBuff(s, u, HASTE_KEY, m.hasteFor, [{ stat: 'moveSpeed', op: 'mul', value: m.haste }]);
  const st = mstate(s, who);
  st.shedCount = (st.shedCount ?? 0) + 1;
  emit(s, 'ring', u.pos, SHED_GREEN, { life: 0.6, size: u.radius * 3.2 });
  emit(s, 'debris', u.pos, HUSK_PALE, { count: 6, speed: 70, life: 0.5, size: 2.4 });
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'shed', r: u.radius, uid: u.uid });
  if (opts.leave === false) return null;
  // 케흐트 「껍질 두르기」 교리: 허물을 벗어 두지 않고 몸에 두른다
  if (doc === 'shell') { wearShell(s, u, max * m.huskHp); return null; }
  // 허물은 병력이 서 있던 자리에서 조금 뒤 (병력은 그대로 앞으로 나아간다)
  const back = { x: u.pos.x - Math.cos(u.facing) * u.radius * 0.6, y: u.pos.y - Math.sin(u.facing) * u.radius * 0.6 };
  const h = placeHusk(s, who, back, max * m.huskHp, m.huskLife, SHAPE[u.defId] ?? 'crab', u.radius);
  if (h && doc === 'clone') cloneFrom(s, h, u.defId); // 케흐트 「허물 분신」 교리
  return h;
}

/** 반지름 안 체력 hpBelow 아래 내 병력 (가까운 것부터) */
export function shedTargets(s: BattleState, who: MechanicOwner, pos: Vec2, radius: number, hpBelow: number): UnitState[] {
  return s.units
    .filter((u) => shedable(u, who) && u.hp < u.stats.maxHp * hpBelow && dist2(u.pos, pos) <= (radius + u.radius) ** 2)
    .sort((a, b) => dist2(a.pos, pos) - dist2(b.pos, pos) || a.uid - b.uid);
}

export function shedValid(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): boolean {
  const m = shedMech(s, who);
  return !!m && shedCharges(s, who) >= 1 && shedTargets(s, who, pos, m.radius, m.hpBelow).length > 0;
}

/** 탈피: 모아 둔 것 하나를 써서 누른 곳 둘레의 다친 병력이 허물을 벗는다 */
export function useShed(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): { ok: true; units: UnitState[] } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = shedMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  const have = st.shedCharges ?? 0;
  if (have < 1) return { ok: false, reason: 'charge' };
  const list = shedTargets(s, who, pos, m.radius, m.hpBelow);
  if (!list.length) return { ok: false, reason: 'noTarget' };
  for (const u of list) shedUnit(s, u, who, m);
  if (have >= m.maxCharges) st.charge = 0; // 가득 모였던 동안 멈춰 있던 충전을 다시 시작한다
  st.shedCharges = have - 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  emit(s, 'ring', pos, SHED_GREEN, { life: 0.8, size: m.radius * 2 });
  sound(s, 'skill', pos);
  return { ok: true, units: list };
}

/* ───────────── 매 틱 ───────────── */

/** 매 틱 (장치가 없어도: AI 아군·부관 스킬): 허물 살피기 · 적 끌기 · 독 가루 · 투척수 · 거구 껍질 */
export function updateHusks(s: BattleState, ctx: BattleCtx, dt: number): void {
  const doc = ktDoctrine(s);
  if (doc === 'shell') updateShells(s, (at) => addCloud(s, 'player', at, rulesOf(s, 'player'))); // 케흐트 「껍질 두르기」 교리
  if (doc && s.husks?.length) docHusks(s, ctx, doc, dt);
  if (s.husks?.length) {
    for (const h of [...s.husks]) {
      const u = s.units.find((x) => x.uid === h.uid);
      if (!u || u.hp <= 0) { breakHusk(s, h, u?.radius ?? 10); continue; }
      if (s.time >= h.until) { fadeHusk(s, h); continue; }
      h.x = u.pos.x; h.y = u.pos.y;
    }
    lure(s);
  }
  if (s.poisonClouds?.length) poisonTick(s, ctx);
  if (s.units.some((u) => u.hp > 0 && (u.defId === 'kt_thrower' || u.defId === 'kt_giant'))) unitTraits(s, dt);
}

/** 케흐트 교리: 허물 진격(굴러가 닿으면 깨짐) · 허물 분신(오래 버틴 허물이 일어섬) */
function docHusks(s: BattleState, ctx: BattleCtx, doc: 'shell' | 'march' | 'clone', dt: number): void {
  const list = s.husks!;
  if (doc === 'march') {
    for (const u of marchHusks(s, ctx, list, dt)) {
      const h = list.find((x) => x.uid === u.uid);
      u.hp = 0;
      if (h) breakHusk(s, h, u.radius);
    }
  } else if (doc === 'clone') {
    for (const h of riseClones(s, list)) {
      const u = s.units.find((x) => x.uid === h.uid);
      if (u) u.expireAt = s.time;
      pushFx(s, { x: h.x, y: h.y, at: s.time, kind: 'fade', r: u?.radius ?? 10 });
      if (s.husks) s.husks = s.husks.filter((x) => x !== h);
    }
  }
}

/** 허물 분신 교리: 막 세운 허물에 원래 병종을 적는다 (placeHusk 가 넣은 마지막 것) */
function cloneFrom(s: BattleState, hu: UnitState, src: string): void {
  const h = s.husks?.find((x) => x.uid === hu.uid);
  if (h) markClone(h, src, s.time);
}

/** 둘레(lure)의 적은 가장 가까운 허물만 노린다 (보스·시설 제외). 다른 도발이 걸려 있으면 건드리지 않는다 */
function lure(s: BattleState): void {
  const march = ktDoctrine(s) === 'march'; // 케흐트 「허물 진격」 교리: 내 허물은 적을 끌지 않는다
  const husks = (s.husks ?? []).filter((h) => !(march && h.who === 'player')).map((h) => ({ h, u: s.units.find((x) => x.uid === h.uid && x.hp > 0) })).filter((x) => x.u) as Array<{ h: Husk; u: UnitState }>;
  if (!husks.length) return;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || isBoss(e) || tagsOf(e).includes('structure') || e.riftHeld) continue;
    const taunted = e.tauntUid !== undefined && (e.tauntUntil ?? 0) > s.time;
    if (taunted && !husks.some((x) => x.u.uid === e.tauntUid)) continue;
    let best: UnitState | null = null, bd = Infinity;
    for (const { h, u } of husks) {
      const R = rulesOf(s, h.who).lure;
      const d = dist2(u.pos, e.pos);
      if (d > (R + e.radius + u.radius) ** 2 || d >= bd) continue;
      bd = d; best = u;
    }
    if (!best) continue;
    e.tauntUid = best.uid;
    e.tauntUntil = s.time + LURE_HOLD;
    if (e.targetUid !== best.uid) { e.targetUid = best.uid; e.targetPointId = null; }
  }
}

function poisonTick(s: BattleState, ctx: BattleCtx): void {
  const list = s.poisonClouds!;
  for (const c of list) {
    while (c.next <= s.time && c.next < c.until) {
      const k = poisonMul(s, c.who);
      const dmg = c.dps * POISON_TICK * k;
      for (const u of [...s.units]) {
        if (u.side !== 'enemy' || u.hp <= 0 || u.riftHeld) continue;
        if (dist2(u.pos, c) > (c.r + u.radius) ** 2) continue;
        damageUnit(s, ctx, u, dmg, null, 999);
      }
      c.next += POISON_TICK;
    }
  }
  s.poisonClouds = list.filter((c) => s.time < c.until);
}

/** 투척수 허물 던지기 · 거구 껍질 벗기 */
function unitTraits(s: BattleState, _dt: number): void {
  for (const u of [...s.units]) {
    if (u.hp <= 0 || u.side !== 'player' || (u.controller !== 'player' && u.controller !== 'allyAI')) continue;
    const def = unitById.get(u.defId);
    if (!def) continue;
    const who: MechanicOwner = u.controller;
    if (def.huskToss) {
      const t = def.huskToss;
      if (u.ktTossAt === undefined) u.ktTossAt = s.time + t.every;
      if (s.time >= u.ktTossAt) {
        const e = u.targetUid !== null ? s.units.find((x) => x.uid === u.targetUid && x.hp > 0 && x.side === 'enemy') : undefined;
        if (e && dist2(e.pos, u.pos) <= (u.stats.attackRange + 80) ** 2) {
          const d = Math.sqrt(dist2(e.pos, u.pos)) || 1;
          const k = Math.min(t.dist, d * 0.6) / d;
          const at = { x: u.pos.x + (e.pos.x - u.pos.x) * k, y: u.pos.y + (e.pos.y - u.pos.y) * k };
          placeHusk(s, who, at, t.hp, t.life, 'small', 7);
          pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'toss', r: 7, uid: u.uid });
          emit(s, 'debris', at, HUSK_PALE, { count: 5, speed: 60, life: 0.4, size: 2.2 });
          u.ktTossAt = s.time + t.every;
        } else u.ktTossAt = s.time + 0.5; // 노리는 적이 없으면 곧 다시 본다
      }
    }
    if (def.layerShed) {
      const L = def.layerShed;
      const k = u.ktLayers ?? 0;
      if (k < L.at.length && u.hp < u.stats.maxHp * L.at[k]) {
        u.ktLayers = k + 1;
        const m = rulesOf(s, who);
        u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * L.heal);
        const back = { x: u.pos.x - Math.cos(u.facing) * u.radius * 0.7, y: u.pos.y - Math.sin(u.facing) * u.radius * 0.7 };
        const kd = ktDocOf(s, who);
        if (kd === 'shell') wearShell(s, u, u.stats.maxHp * m.huskHp); // 케흐트 「껍질 두르기」: 껍질도 몸에 두른다
        else {
          const hh = placeHusk(s, who, back, u.stats.maxHp * m.huskHp, m.huskLife, 'giant', u.radius * 0.9);
          if (hh && kd === 'clone' && !u.echo) cloneFrom(s, hh, u.defId); // 분신의 껍질은 다시 분신이 되지 않는다
        }
        pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'layer', r: u.radius, uid: u.uid });
        emit(s, 'debris', u.pos, HUSK_PALE, { count: 12, speed: 120, life: 0.7, size: 3 });
        emit(s, 'ring', u.pos, SHED_GREEN, { life: 0.6, size: u.radius * 3 });
        sound(s, 'boomSmall', u.pos);
      }
    }
  }
}

/* ───────────── 스킬 효과 ───────────── */

/** effects.ts 가 부른다: 독 껍질 · 허물 벽 · 허물 벗기기 */
export function shedEffect(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, own: MechanicOwner | null): void {
  const e = fx.effect;
  fx.done = true;
  if (!own) return;
  if (e.kind === 'huskBurst') { burstHusks(s, own); return; }
  if (e.kind === 'huskWall') { raiseWall(s, ctx, own, fx.pos, e, fx.scale); return; }
  if (e.kind === 'shedArea') {
    const m = rulesOf(s, own);
    for (const u of shedTargets(s, own, fx.pos, e.radius, e.hpBelow)) shedUnit(s, u, own, m, { healTo: e.healTo });
    emit(s, 'ring', fx.pos, SHED_GREEN, { life: 0.7, size: e.radius * 2 });
  }
}

/** 독 껍질: 이 쪽의 허물이 모두 그 자리에서 터진다. 터진 수 */
export function burstHusks(s: BattleState, who: MechanicOwner): number {
  const list = (s.husks ?? []).filter((h) => h.who === who);
  let n = 0;
  for (const h of list) {
    const u = s.units.find((x) => x.uid === h.uid && x.hp > 0);
    if (!u) continue;
    u.expireAt = s.time;
    breakHusk(s, h, u.radius);
    n++;
  }
  if (n) addShake(s, 0.15);
  return n;
}

/** 허물 벽: 누른 곳에 큰 허물 count 개를 일렬로. 줄은 가장 가까운 내 병력 → 누른 곳 방향에 직각 */
function raiseWall(s: BattleState, ctx: BattleCtx, who: MechanicOwner, at: Vec2, e: { count: number; hp: number; life: number; spacing: number }, scale: number): void {
  let from: UnitState | null = null, bd = Infinity;
  for (const u of s.units) {
    if (!shedable(u, who)) continue;
    const d = dist2(u.pos, at);
    if (d < bd) { bd = d; from = u; }
  }
  const dir = from && bd > 1 ? Math.atan2(at.y - from.pos.y, at.x - from.pos.x) : 0;
  const nx = -Math.sin(dir), ny = Math.cos(dir);
  const nav = navOf(ctx.mission);
  for (let i = 0; i < e.count; i++) {
    const off = (i - (e.count - 1) / 2) * e.spacing;
    const p = { x: at.x + nx * off, y: at.y + ny * off };
    if (nav && blockedAt(nav, p)) continue;
    const h = placeHusk(s, who, p, e.hp * scale, e.life, 'wall', 16);
    if (h) h.facing = dir;
    emit(s, 'debris', p, HUSK_PALE, { count: 8, speed: 90, life: 0.6, size: 3 });
  }
  emit(s, 'ring', at, SHED_GREEN, { life: 0.7, size: e.spacing * e.count });
  sound(s, 'boomSmall', at);
}

/* ───────────── 궁극기: 대탈피 ───────────── */

/** 전선: 내 병력 가운데에서 가장 가까운 적 쪽으로, 무리 앞쪽 끝 + 90 */
export function frontOf(s: BattleState, ctx: BattleCtx | null, who: MechanicOwner): { pos: Vec2; dir: number } | null {
  const mine = s.units.filter((u) => shedable(u, who));
  if (!mine.length) return null;
  const c = { x: mine.reduce((a, u) => a + u.pos.x, 0) / mine.length, y: mine.reduce((a, u) => a + u.pos.y, 0) / mine.length };
  let foe: UnitState | null = null, bd = Infinity;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || tagsOf(e).includes('air')) continue;
    const d = dist2(e.pos, c);
    if (d < bd) { bd = d; foe = e; }
  }
  let dir = 0;
  if (foe) dir = Math.atan2(foe.pos.y - c.y, foe.pos.x - c.x);
  else {
    const base = ctx?.mission.map.points.find((p) => p.kind === 'playerBase')?.pos;
    if (base) dir = Math.atan2(c.y - base.y, c.x - base.x);
  }
  let ahead = 0;
  for (const u of mine) ahead = Math.max(ahead, (u.pos.x - c.x) * Math.cos(dir) + (u.pos.y - c.y) * Math.sin(dir));
  // 적이 무리 앞쪽보다 가까우면 적과 무리 사이에
  const reach = foe ? Math.min(ahead + 90, Math.max(40, Math.sqrt(bd) - 40)) : ahead + 90;
  return { pos: { x: c.x + Math.cos(dir) * reach, y: c.y + Math.sin(dir) * reach }, dir };
}

export function startGreatShed(s: BattleState, ctx: BattleCtx, sp: Extract<UltSpecial, { kind: 'greatShed' }>, who: MechanicOwner): ShedRun {
  const m = rulesOf(s, who);
  const mine = s.units.filter((u) => shedable(u, who));
  for (const u of mine) shedUnit(s, u, who, m, { heal: sp.heal, leave: false });
  const f = frontOf(s, ctx, who) ?? { pos: ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? { x: 0, y: 0 }, dir: 0 };
  const run: ShedRun = { kind: 'greatShed', who: who === 'allyAI' ? 'allyAI' : 'player', start: s.time, until: s.time + sp.poisonFor, poisonMul: sp.poisonMul, front: { ...f.pos }, dir: f.dir };
  (s.ultRuns ??= []).push(run);
  // 허물: 전선을 가로지르는 두 줄 (앞줄 6 · 뒷줄 4), 막힌 곳은 건너뛴다
  const nx = -Math.sin(f.dir), ny = Math.cos(f.dir);
  const nav = navOf(ctx.mission);
  const { width, height } = ctx.mission.map;
  const front = Math.ceil(sp.husks * 0.6);
  for (let i = 0; i < sp.husks; i++) {
    const row = i < front ? 0 : 1;
    const n = row === 0 ? front : sp.husks - front;
    const j = row === 0 ? i : i - front;
    const off = (j - (n - 1) / 2) * 52;
    const back = row === 0 ? 0 : -46;
    const p = { x: f.pos.x + nx * off + Math.cos(f.dir) * back, y: f.pos.y + ny * off + Math.sin(f.dir) * back };
    p.x = Math.max(10, Math.min(width - 10, p.x)); p.y = Math.max(10, Math.min(height - 10, p.y));
    if (nav && blockedAt(nav, p)) continue;
    const h = placeHusk(s, who, p, sp.huskHp, sp.life, i % 3 === 2 ? 'giant' : 'crab', i % 3 === 2 ? 15 : 11, true);
    if (h) h.facing = f.dir;
  }
  emit(s, 'ring', f.pos, SHED_GREEN, { life: 1, size: 420 });
  addShake(s, 0.35);
  s.flash = Math.max(s.flash, 0.3);
  sound(s, 'skill');
  return run;
}

export function stepGreatShed(s: BattleState, _ctx: BattleCtx, r: ShedRun): boolean {
  return s.time < r.until;
}

/* ───────────── 봇 ───────────── */

/** 탈피를 쓸 곳: 반지름 안 체력 절반 아래 내 병력이 가장 많은 곳 (need 기 이상) */
export function shedSpot(s: BattleState, who: MechanicOwner, radius: number, hpBelow: number, need: number): Vec2 | null {
  const hurt = s.units.filter((u) => shedable(u, who) && u.hp < u.stats.maxHp * hpBelow);
  if (hurt.length < need) return null;
  let best: { pos: Vec2; n: number; w: number } | null = null;
  for (const c of hurt) {
    let n = 0, w = 0, sx = 0, sy = 0;
    for (const u of hurt) {
      if (dist2(u.pos, c.pos) > radius * radius) continue;
      n++; w += u.stats.maxHp; sx += u.pos.x; sy += u.pos.y;
    }
    const pos = { x: sx / n, y: sy / n };
    if (!best || n > best.n || (n === best.n && w > best.w)) best = { pos, n, w };
  }
  if (!best || best.n < need) return null;
  // 가운데가 반지름 밖으로 밀린 병력이 있을 수 있어 실제로 다시 센다
  return shedTargets(s, who, best.pos, radius, hpBelow).length >= need ? best.pos : null;
}

/** 봇·AI 아군: 다친 병력이 여럿(셋, 가득 모였으면 둘) 몰린 곳에서 쓴다. 거구가 혼자 많이 다쳤으면 그것만으로도 */
export function planShed(s: BattleState, who: MechanicOwner): boolean {
  const m = shedMech(s, who);
  if (!m) return false;
  const n = shedCharges(s, who);
  if (n < 1) return false;
  let at = shedSpot(s, who, m.radius * 0.9, m.hpBelow, n >= m.maxCharges ? 2 : 3);
  if (!at) {
    const big = s.units.find((u) => shedable(u, who) && u.defId === 'kt_giant' && u.hp < u.stats.maxHp * 0.3);
    if (big) at = { ...big.pos };
  }
  if (!at) return false;
  return useShed(s, at, who).ok;
}

/** 봇 스킬: 독 껍질 — 허물 둘레(독 가루 반지름)에 적이 모두 다섯 이상 */
export function burstWantedHusk(s: BattleState, who: MechanicOwner): boolean {
  const R = rulesOf(s, who).poisonRadius;
  let n = 0;
  for (const h of liveHusks(s, who)) {
    for (const e of s.units) if (e.side === 'enemy' && e.hp > 0 && dist2(e.pos, h.pos) <= (R + e.radius) ** 2) n++;
    if (n >= 5) return true;
  }
  return false;
}

/** 봇 스킬: 허물 벽 — 내 병력 곁으로 몰려오는 적 무리(넷 이상) 앞, 내 쪽으로 조금 당긴 곳 */
export function wallSpot(s: BattleState, who: MechanicOwner, near = 420): Vec2 | null {
  const mine = s.units.filter((u) => shedable(u, who));
  if (!mine.length) return null;
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !tagsOf(e).includes('air') && mine.some((u) => dist2(u.pos, e.pos) <= near * near));
  let best: { pos: Vec2; n: number } | null = null;
  for (const c of foes) {
    let n = 0, sx = 0, sy = 0;
    for (const e of foes) if (dist2(e.pos, c.pos) <= 160 * 160) { n += isBoss(e) || tagsOf(e).includes('heavy') ? 3 : 1; sx += e.pos.x; sy += e.pos.y; }
    const k = foes.filter((e) => dist2(e.pos, c.pos) <= 160 * 160).length;
    if (!best || n > best.n) best = { pos: { x: sx / k, y: sy / k }, n };
  }
  if (!best || best.n < 4) return null;
  let from = mine[0], bd = Infinity;
  for (const u of mine) { const d = dist2(u.pos, best.pos); if (d < bd) { bd = d; from = u; } }
  const d = Math.sqrt(bd) || 1;
  const k = Math.min(1, 90 / d);
  return { x: best.pos.x + (from.pos.x - best.pos.x) * k, y: best.pos.y + (from.pos.y - best.pos.y) * k };
}

export const SHED_EFFECTS = new Set(['huskBurst', 'huskWall', 'shedArea']);
