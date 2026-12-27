/**
 * 5.36 루엔 (공생 · 정원사).
 * - 고유 장치 「씨앗 심기」(garden): recharge 초마다 씨앗 하나, maxCharges 개까지 모아 둔다. 버튼을 누르고 내 병력 곁의 땅을 누르면
 *   그 자리에 씨앗을 심는다. 동시에 살아 있는 식물은 maxPlants 그루까지 (넘치면 가장 먼저 심은 식물이 시든다).
 *   식물은 시간에 따라 자란다 (병종이 바뀐다: ru_sprout → ru_bush → ru_tree).
 *    · 싹   (0 ~ sproutTime)       : 둘레 healRadius 의 아군이 초당 최대 체력 sproutHeal 을 되찾는다
 *    · 덤불 (~ + bushTime)         : 둘레 thornRadius 의 적은 이동 속도 -thornSlow, 초당 thornDps 가시 피해
 *    · 나무 (~ + treeTime + extra)  : fruitEvery 초마다 fruitRange 안 적에게 열매(fruitDamage, 둘레 fruitSplash). 둘레 회복 treeHeal
 *   시간이 다 되면 시들어 사라진다. 식물은 적이 칠 수 있다 (공격력이 없으니 적은 다른 표적이 없을 때 노린다).
 * - 걸어 다니는 고목: rootArmor.after 초 멈춰 있으면 뿌리를 내려 장갑 + (움직이면 풀림). 쓰러지면 그 자리에 싹 하나 (상한에 세지 않음).
 * - 가지치기병은 식물 곁에서 더 빨리 친다 (식물 병종의 오라). 꽃가루 사수는 맞힌 적에게 꽃가루 (탄 pollen → combat.hitStatus).
 * - 스킬: 거름 주기(한 단계 자람) · 덩굴 그물(묶음) · 옮겨 심기. 부관 스킬: 씨앗 한 줌(싹 하나).
 * - 궁극기 「한철」: 모든 식물이 곧바로 나무가 되고, 지도 전체에 꽃가루 폭풍.
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2, findNearestEnemy } from './combat';
import { keyedBuff } from './fear';
import { addShake, emit, sound } from './fx';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import { blockedAt, navOf } from './nav';
import { spawnUnit } from './spawn';
import { refreshUnitStats, resolveUnitStats } from './stats';
import { HEDGE_DPS, HEDGE_SLOW, HEDGE_W, awaken, docRule, hedgeLinks, ruDocOf, ruDoctrine, segDist2, spreadFx, woodsBuildable } from './ruenDoc';
import type { ActiveEffectState, BattleState, CommanderMechanic, MechanicOwner, MechanicState, ProjectileDef, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type GardenMech = Extract<CommanderMechanic, { type: 'garden' }>;
type SeasonRun = Extract<UltRun, { kind: 'fullSeason' }>;

/** 호박빛 꽃가루 · 잎빛 · 짙은 수액빛 */
export const AMBER = '#ffc24a';
export const LEAF = '#8fd468';
export const SAP = '#e09a2a';
/** 꽃가루 (받는 피해 +) · 꽃가루 폭풍 · 뿌리 내림 버프 열쇠 */
export const POLLEN_KEY = 'ruPollen';
export const STORM_KEY = 'ruStorm';
export const ROOT_KEY = 'ruRoot';
/** 단계별 병종: 싹 · 덤불 · 나무 */
export const PLANT_IDS = ['ru_sprout', 'ru_bush', 'ru_tree'] as const;
export const PLANT_NAMES = ['싹', '덤불', '나무'] as const;
/** 묶음·감속을 다시 거는 틱 여유 */
const HOLD_TICK = 0.25;
/** 장치가 없을 때(부관 스킬·고목의 싹) 쓰는 기본 규칙 (루엔 고유 장치와 같은 값) */
export const GARDEN_DEFAULT: GardenMech = {
  type: 'garden', name: '씨앗 심기', description: '',
  recharge: 12, maxCharges: 2, maxPlants: 4, maxDistance: 400, sproutTime: 10, bushTime: 10, treeTime: 40,
  healRadius: 160, sproutHeal: 0.015, treeHeal: 0.01, thornRadius: 180, thornSlow: 0.3, thornDps: 10,
  fruitEvery: 2, fruitRange: 320, fruitDamage: 45, fruitSplash: 60,
};
/** 열매 탄: 호박빛 열매가 포물선으로 날아가 둘레에 터진다 */
const FRUIT_SHOT: ProjectileDef = { style: 'shell', speed: 360, color: AMBER, arc: true, trailLength: 5, splashRadius: 60 };

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure') || u.stats.moveSpeed <= 0;
const isAir = (u: UnitState): boolean => tagsOf(u).includes('air');

export function gardenMech(s: BattleState, who: MechanicOwner): GardenMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'garden' ? m : null;
}
/** 이 쪽 식물의 규칙 (장치가 없으면 기본값) */
export const ruleOf = (s: BattleState, who: MechanicOwner): GardenMech => docRule(s, who, gardenMech(s, who) ?? GARDEN_DEFAULT); // 루엔 교리가 자라는 시간을 바꾼다

function pushFx(s: BattleState, f: NonNullable<BattleState['ruFx']>[number]): void {
  const list = (s.ruFx ??= []);
  list.push(f);
  if (list.length > 96) list.shift();
}

/* ───────────── 씨앗 (모아 두기) ───────────── */

export const seedCharges = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).seedCharges ?? 0;

function settle(st: MechanicState, max: number): void {
  let n = st.seedCharges ?? 0;
  while (st.charge >= 1 - 1e-9 && n < max) { n++; st.charge = Math.max(0, st.charge - 1); }
  if (n >= max) { n = max; st.charge = 1; }
  st.seedCharges = n;
}

/** 매 틱 (mechanics.updateMechanicsTick, 충전을 올린 뒤) */
export function updateGardenMech(s: BattleState, m: GardenMech, who: MechanicOwner): void {
  settle(mstate(s, who), m.maxCharges);
}

/* ───────────── 식물 ───────────── */

/** 식물의 지금 나이 (자라기 시작한 때부터) */
const ageOf = (s: BattleState, u: UnitState): number => s.time - (u.ruPlant?.born ?? s.time);
/** 0 싹 · 1 덤불 · 2 나무 */
export function stageOf(s: BattleState, u: UnitState, m: GardenMech = ruleOf(s, u.ruPlant?.who ?? 'player')): number {
  const a = ageOf(s, u);
  // 「산울타리」 교리는 나무 단계가 없다: 거름으로 더 살아도 끝까지 덤불
  return a < m.sproutTime ? 0 : a < m.sproutTime + m.bushTime || m.treeTime <= 0 ? 1 : 2;
}
/** 시들 때까지 남은 초 */
export function lifeLeft(s: BattleState, u: UnitState, m: GardenMech = ruleOf(s, u.ruPlant?.who ?? 'player')): number {
  return m.sproutTime + m.bushTime + m.treeTime + (u.ruPlant?.extra ?? 0) - ageOf(s, u);
}

/** 이 쪽의 살아 있는 식물 (all: 고목이 남긴 싹까지) */
export function plantsOf(s: BattleState, who: MechanicOwner, all = true): UnitState[] {
  return s.units.filter((u) => u.ruPlant && u.ruPlant.who === who && u.hp > 0 && (all || !u.ruPlant.free));
}

/** 단계가 바뀌었으면 병종을 갈아 끼운다 (자리·uid 그대로, 체력은 비율대로). 바뀌었으면 true */
function syncStage(s: BattleState, u: UnitState, m: GardenMech): boolean {
  const want = PLANT_IDS[stageOf(s, u, m)];
  if (u.defId === want) return false;
  const def = unitById.get(want);
  if (!def) return false;
  const ratio = u.stats.maxHp > 0 ? u.hp / u.stats.maxHp : 1;
  u.defId = def.id;
  u.radius = def.visual.size;
  const mods = s.modifiers[u.controller] ?? [];
  const { stats, siegeMul } = resolveUnitStats(def, u.buffs.length ? [...mods, ...u.buffs.flatMap((b) => b.modifiers)] : mods, s.time - u.spawnedAt, u.holding);
  u.stats = stats; u.siegeMul = siegeMul;
  // 자라면 다친 곳도 같이 아문다: 비율보다 조금 더 (최대 체력의 20%)
  u.hp = Math.min(stats.maxHp, Math.max(1, ratio * stats.maxHp + stats.maxHp * 0.2));
  const st = PLANT_IDS.indexOf(want);
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'grow', r: u.radius * 3, stage: st });
  emit(s, 'ring', u.pos, st === 2 ? AMBER : LEAF, { life: 0.6, size: u.radius * 6 });
  emit(s, 'spark', u.pos, st === 2 ? AMBER : LEAF, { count: 8, speed: 60, life: 0.6, size: 2.4, dir: -Math.PI / 2, spread: 1.4 });
  return true;
}

/** 식물이 시들어 사라진다 */
function wither(s: BattleState, u: UnitState, kind: 'wither' | 'fall' = 'wither'): void {
  u.hp = 0;
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind, r: u.radius * 2, stage: PLANT_IDS.indexOf(u.defId as typeof PLANT_IDS[number]) });
  emit(s, 'debris', u.pos, '#8a6a3a', { count: 8, speed: 60, life: 0.8, size: 2.4 });
  emit(s, 'smoke', u.pos, AMBER, { count: 4, speed: 30, life: 0.9, size: 6, drag: 2 });
}

/** 씨앗을 심는다 (free: 고목의 싹처럼 상한에 세지 않는다). 넘치면 가장 먼저 심은 식물이 시든다 */
export function plantSeed(s: BattleState, pos: Vec2, who: MechanicOwner, free = false): UnitState | null {
  const u = spawnUnit(s, PLANT_IDS[0], 'player', 'defense', pos);
  if (!u) return null;
  u.ruPlant = { who, born: s.time, extra: 0, free: free || undefined, fruitAt: 0 };
  if (!free) {
    const m = ruleOf(s, who);
    const mine = plantsOf(s, who, false).sort((a, b) => a.uid - b.uid);
    for (let i = 0; i < mine.length - m.maxPlants; i++) {
      const tree = stageOf(s, mine[i], m) === 2;
      wither(s, mine[i]);
      if (tree && ruDocOf(s, who) === 'woods') awaken(s, mine[i]); // 루엔 「깨어나는 숲」: 밀려난 나무도 고목으로 일어선다
    }
    const st = mstate(s, who);
    st.seedsPlanted = (st.seedsPlanted ?? 0) + 1;
  }
  pushFx(s, { x: pos.x, y: pos.y, at: s.time, kind: 'plant', r: 40, stage: 0 });
  emit(s, 'debris', pos, '#6a5236', { count: 8, speed: 70, life: 0.6, size: 2.4 });
  emit(s, 'ring', pos, LEAF, { life: 0.6, size: 70 });
  sound(s, 'upgrade', pos);
  return u;
}

function blockedHere(ctx: BattleCtx | null, pos: Vec2): boolean {
  if (!ctx) return false;
  const { width, height } = ctx.mission.map;
  if (pos.x < 10 || pos.y < 10 || pos.x > width - 10 || pos.y > height - 10) return true;
  const n = navOf(ctx.mission);
  return !!n && blockedAt(n, pos);
}

/** 고유 장치를 쓸 수 있는 곳인가 (모아 둔 씨앗 · 내 병력 곁 · 지나갈 수 있는 땅) */
export function gardenValid(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): boolean {
  const m = gardenMech(s, who);
  return !!m && seedCharges(s, who) >= 1 && nearFriendly(s, ctx, pos, m.maxDistance, who) && !blockedHere(ctx, pos);
}

/** 고유 장치: 누른 곳에 씨앗을 심는다 (모아 둔 것 하나를 쓴다) */
export function useSeed(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true; plant: UnitState } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = gardenMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  const have = st.seedCharges ?? 0;
  if (have < 1) return { ok: false, reason: 'charge' };
  if (!nearFriendly(s, ctx, pos, m.maxDistance, who) || blockedHere(ctx, pos)) return { ok: false, reason: 'noTarget' };
  const plant = plantSeed(s, pos, who);
  if (!plant) return { ok: false, reason: 'noTarget' };
  if (have >= m.maxCharges) st.charge = 0; // 가득 모였던 동안 멈춰 있던 충전을 다시 시작한다
  st.seedCharges = have - 1;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  return { ok: true, plant };
}

/** 고목이 쓰러질 때 (combat.onUnitKilled): 그 자리에 싹 하나 */
export function ancientFall(s: BattleState, u: UnitState): void {
  const who = u.controller === 'player' || u.controller === 'allyAI' ? u.controller : null;
  if (!who || u.echo || u.expireAt !== undefined) return; // 깨어나는 숲 교리로 잠깐 일어선 고목은 싹을 남기지 않는다
  plantSeed(s, u.pos, who, true);
}

/* ───────────── 매 틱 ───────────── */

/**
 * 매 틱 (mechanics.updateMechanicsTick, 장치와 상관없이: 부관 스킬·고목의 싹도 자란다).
 * 식물 단계 · 시듦 · 싹/나무 회복 · 덤불 가시 · 나무 열매 · 고목 뿌리 내림
 */
export function updateGarden(s: BattleState, ctx: BattleCtx, dt: number): void {
  if (s.ruFx?.length && s.time - s.ruFx[0].at > 3) s.ruFx = s.ruFx.filter((f) => s.time - f.at <= 3);
  rootAncients(s);
  const doc = ruDoctrine(s);
  if (doc === 'woods') woodsBuildable(s); // 루엔 「깨어나는 숲」 교리: 고목은 나무에서만 깨어난다
  if (s.ruHedges?.length) s.ruHedges = [];
  let plants: UnitState[] | null = null;
  for (const u of s.units) if (u.ruPlant && u.hp > 0) (plants ??= []).push(u);
  if (!plants) return;
  /** 아군 uid → 이번 틱 회복 비율 (겹치지 않고 가장 큰 것) */
  const heal = new Map<number, number>();
  /** 적 uid → 가시 (감속·초당 피해, 가장 센 것) */
  const thorn = new Map<number, { slow: number; dps: number }>();
  for (const p of plants) {
    const m = ruleOf(s, p.ruPlant!.who);
    if (lifeLeft(s, p, m) <= 0) {
      const ripe = stageOf(s, p, m) === 2;
      wither(s, p);
      if (ripe) ripeEnd(s, ctx, p);
      continue;
    }
    syncStage(s, p, m);
    const st = PLANT_IDS.indexOf(p.defId as typeof PLANT_IDS[number]);
    if (st === 0 || st === 2) {
      const rate = st === 0 ? m.sproutHeal : m.treeHeal;
      const r2 = m.healRadius * m.healRadius;
      for (const a of s.units) {
        if (a.side !== 'player' || a.hp <= 0 || a.ruPlant || a.hp >= a.stats.maxHp || isStructure(a)) continue;
        if (dist2(a.pos, p.pos) > r2) continue;
        if ((heal.get(a.uid) ?? 0) < rate) heal.set(a.uid, rate);
      }
    }
    if (st === 1) {
      for (const e of s.units) {
        if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld || isAir(e)) continue;
        if (dist2(e.pos, p.pos) > (m.thornRadius + e.radius) ** 2) continue;
        const have = thorn.get(e.uid);
        if (!have || have.dps < m.thornDps) thorn.set(e.uid, { slow: Math.max(have?.slow ?? 0, m.thornSlow), dps: m.thornDps });
      }
    }
    if (st === 2 && s.time >= p.ruPlant!.fruitAt) {
      const t = findNearestEnemy(s, p, m.fruitRange);
      if (!t) { p.ruPlant!.fruitAt = s.time + 0.25; continue; }
      p.ruPlant!.fruitAt = s.time + m.fruitEvery;
      p.turretAngle = Math.atan2(t.pos.y - p.pos.y, t.pos.x - p.pos.x);
      const from = { x: p.pos.x, y: p.pos.y - 4 };
      s.projectiles.push({
        id: s.nextId++, ownerUid: p.uid, side: 'player', from, pos: { ...from }, target: { ...t.pos },
        targetUid: t.uid, targetPointId: null, damage: m.fruitDamage, siegeMultiplier: 1,
        def: m.fruitSplash === FRUIT_SHOT.splashRadius ? FRUIT_SHOT : { ...FRUIT_SHOT, splashRadius: m.fruitSplash },
        progress: 0, trail: [], impacted: false, fade: 0,
      });
      pushFx(s, { x: p.pos.x, y: p.pos.y, at: s.time, kind: 'fruit', r: m.fruitSplash });
    }
  }
  // 루엔 「산울타리」 교리: 가까운 덤불끼리 가시 울타리로 이어진다
  if (doc === 'hedge') {
    const bushes = plants.filter((p) => p.hp > 0 && p.ruPlant!.who === 'player' && p.defId === PLANT_IDS[1]);
    const links = hedgeLinks(bushes);
    if (links.length) {
      s.ruHedges = links.map(([a, b]) => [a.uid, b.uid]);
      for (const e of s.units) {
        if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld || isAir(e)) continue;
        const w = (HEDGE_W / 2 + e.radius) ** 2;
        if (!links.some(([a, b]) => segDist2(e.pos, a.pos, b.pos) <= w)) continue;
        const have = thorn.get(e.uid);
        thorn.set(e.uid, { slow: Math.max(have?.slow ?? 0, HEDGE_SLOW), dps: Math.max(have?.dps ?? 0, HEDGE_DPS) });
      }
    }
  }
  for (const [uid, rate] of heal) {
    const a = s.units.find((x) => x.uid === uid);
    if (a) a.hp = Math.min(a.stats.maxHp, a.hp + a.stats.maxHp * rate * dt);
  }
  for (const [uid, t] of thorn) {
    const e = s.units.find((x) => x.uid === uid);
    if (!e || e.hp <= 0) continue;
    if (!isStructure(e)) {
      const cur = s.time < e.slowUntil ? e.slowFactor : 1;
      if (cur > 1 - t.slow) { e.slowFactor = 1 - t.slow; e.slowUntil = s.time + HOLD_TICK; }
    }
    damageUnit(s, ctx, e, t.dps * dt, null, 999);
  }
}

/** 나무가 제 수명을 다해 시들었다: 루엔 교리 (씨 퍼뜨리기: 씨앗이 싸움 곁으로 · 깨어나는 숲: 고목으로 일어선다) */
function ripeEnd(s: BattleState, ctx: BattleCtx, p: UnitState): void {
  const who = p.ruPlant!.who;
  const doc = ruDocOf(s, who);
  if (doc === 'woods') { awaken(s, p); return; }
  if (doc !== 'spread') return;
  const to = seedSpot(s, ctx, who) ?? { ...p.pos };
  spreadFx(s, p.pos, to);
  plantSeed(s, to, who);
}

/** 걸어 다니는 고목: 오래 멈춰 있으면 뿌리를 내리고(장갑 +), 움직이면 풀린다 */
function rootAncients(s: BattleState): void {
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    const def = unitById.get(u.defId);
    const ra = def?.rootArmor;
    if (!ra || !def) continue;
    const has = u.buffs.some((b) => b.key === ROOT_KEY);
    const want = u.stillFor >= ra.after && !u.riftHeld;
    if (want && !has) {
      u.buffs.push({ key: ROOT_KEY, until: 1e9, since: s.time, modifiers: [{ stat: 'armor', op: 'add', value: ra.armor }] });
      refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
      emit(s, 'debris', u.pos, '#6a5236', { count: 6, speed: 40, life: 0.6, size: 2.2 });
    } else if (!want && has) {
      u.buffs = u.buffs.filter((b) => b.key !== ROOT_KEY);
      refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
    }
  }
}

/** 뿌리를 내렸는가 (그림·시험) */
export const rooted = (u: UnitState): boolean => u.buffs.some((b) => b.key === ROOT_KEY);

/* ───────────── 스킬 ───────────── */

/** 거름 줄 식물: 누른 곳에서 pick 안의 가장 가까운 내 식물 */
export function fertilizeTarget(s: BattleState, who: MechanicOwner, pos: Vec2, pick: number): UnitState | null {
  let best: UnitState | null = null, bd = pick * pick;
  for (const p of plantsOf(s, who)) {
    const d = dist2(p.pos, pos);
    if (d <= bd) { bd = d; best = p; }
  }
  return best;
}

/** 한 단계 키운다 (나무면 남은 시간 +extend) */
export function growPlant(s: BattleState, p: UnitState, extend: number): void {
  const m = ruleOf(s, p.ruPlant!.who);
  const st = stageOf(s, p, m);
  // 루엔 「산울타리」 교리: 덤불은 더 자라지 않고 남은 시간이 는다
  if (st === 1 && ruDocOf(s, p.ruPlant!.who) === 'hedge') {
    p.ruPlant!.extra += extend;
    pushFx(s, { x: p.pos.x, y: p.pos.y, at: s.time, kind: 'grow', r: p.radius * 3, stage: 1 });
    emit(s, 'ring', p.pos, LEAF, { life: 0.6, size: p.radius * 6 });
    emit(s, 'spark', p.pos, LEAF, { count: 10, speed: 50, life: 0.7, size: 2.6, dir: -Math.PI / 2, spread: 1.6 });
    return;
  }
  if (st === 0) p.ruPlant!.born = s.time - m.sproutTime;
  else if (st === 1) p.ruPlant!.born = s.time - m.sproutTime - m.bushTime;
  else {
    p.ruPlant!.extra += extend;
    pushFx(s, { x: p.pos.x, y: p.pos.y, at: s.time, kind: 'grow', r: p.radius * 3, stage: 2 });
    emit(s, 'ring', p.pos, AMBER, { life: 0.6, size: p.radius * 6 });
  }
  syncStage(s, p, m);
  emit(s, 'spark', p.pos, LEAF, { count: 10, speed: 50, life: 0.7, size: 2.6, dir: -Math.PI / 2, spread: 1.6 });
}

/** 옮겨 심을 식물: 가장 많이 자란 것, 같으면 누른 곳에서 가장 먼 것 */
export function transplantPick(s: BattleState, who: MechanicOwner, pos: Vec2): UnitState | null {
  let best: UnitState | null = null, bs = -1, bd = -1;
  for (const p of plantsOf(s, who)) {
    const st = stageOf(s, p);
    const d = dist2(p.pos, pos);
    if (st > bs || (st === bs && d > bd)) { bs = st; bd = d; best = p; }
  }
  return best;
}

/** 덩굴 그물: 반지름 안 적이 duration 초 동안 묶인다 (움직이지 못함, 보스·시설·하늘 제외). 묶은 수 */
export function snareArea(s: BattleState, pos: Vec2, radius: number, duration: number): number {
  let n = 0;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld || isBoss(e) || isStructure(e) || isAir(e)) continue;
    if (dist2(e.pos, pos) > (radius + e.radius) ** 2) continue;
    e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + duration);
    e.vel.x = 0; e.vel.y = 0;
    emit(s, 'ring', e.pos, LEAF, { life: Math.min(1, duration), size: e.radius * 2.6 });
    n++;
  }
  pushFx(s, { x: pos.x, y: pos.y, at: s.time, kind: 'snare', r: radius });
  emit(s, 'ring', pos, LEAF, { life: 0.7, size: radius * 2 });
  emit(s, 'debris', pos, '#4f7a34', { count: 14, speed: 110, life: 0.7, size: 2.6 });
  sound(s, 'slash', pos);
  return n;
}

/** 이 스킬을 지금 이 자리에 쓸 수 있는가 (헛쓰지 않게: simulation.castSkill 이 묻는다) */
export function gardenSkillOk(s: BattleState, ctx: BattleCtx, kind: string, pos: Vec2, who: MechanicOwner, pick = 250): boolean {
  if (kind === 'ruFertilize') return !!fertilizeTarget(s, who, pos, pick);
  if (kind === 'ruTransplant') return !!transplantPick(s, who, pos) && !blockedHere(ctx, pos);
  if (kind === 'ruSeed') return !blockedHere(ctx, pos);
  return true;
}

/** 정원 스킬을 그 자리에 쓸 수 없는 까닭 */
export const gardenWhy = (es: ReadonlyArray<{ kind: string }>): string =>
  es.some((e) => e.kind === 'ruFertilize') ? '가까운 곳에 내 식물이 없습니다. 식물 곁을 누르세요' : '심을 수 없는 땅입니다. 빈 땅을 고르세요';

/** 스킬 효과 한 번 (effects.run) */
export function gardenEffect(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, own: MechanicOwner | null): void {
  const e = fx.effect;
  fx.done = true;
  if (e.kind === 'ruSnare') { snareArea(s, fx.pos, e.radius, e.duration * fx.scale); return; }
  if (!own) return;
  if (e.kind === 'ruFertilize') {
    const p = fertilizeTarget(s, own, fx.pos, e.pick);
    if (p) growPlant(s, p, e.extend * fx.scale);
    return;
  }
  if (e.kind === 'ruTransplant') {
    const p = transplantPick(s, own, fx.pos);
    if (!p || blockedHere(ctx, fx.pos)) return;
    pushFx(s, { x: p.pos.x, y: p.pos.y, at: s.time, kind: 'move', r: p.radius * 2 });
    emit(s, 'debris', p.pos, '#6a5236', { count: 8, speed: 70, life: 0.6, size: 2.4 });
    p.pos.x = fx.pos.x; p.pos.y = fx.pos.y;
    pushFx(s, { x: p.pos.x, y: p.pos.y, at: s.time, kind: 'plant', r: p.radius * 3, stage: stageOf(s, p) });
    emit(s, 'ring', p.pos, LEAF, { life: 0.6, size: p.radius * 6 });
    sound(s, 'upgrade', p.pos);
    return;
  }
  if (e.kind === 'ruSeed') {
    if (blockedHere(ctx, fx.pos)) return;
    plantSeed(s, fx.pos, own);
  }
}

/* ───────────── 봇 ───────────── */

const mobileOf = (s: BattleState, who: MechanicOwner): UnitState[] =>
  s.units.filter((u) => u.controller === who && u.hp > 0 && u.stats.moveSpeed > 0 && !u.riftHeld && !u.echo);
const foesOf = (s: BattleState): UnitState[] => s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !u.riftHeld && !isStructure(u));
const centroid = (us: UnitState[]): Vec2 => ({ x: us.reduce((a, u) => a + u.pos.x, 0) / us.length, y: us.reduce((a, u) => a + u.pos.y, 0) / us.length });

/** 싸움이 벌어진 곳의 아군 전열 바로 뒤 (맞붙은 내 병력이 둘 이상일 때). 싸움이 없으면 null */
export function frontBehind(s: BattleState, who: MechanicOwner, back = 90): { pos: Vec2; dir: number } | null {
  const foes = foesOf(s);
  if (!foes.length) return null;
  const fight = mobileOf(s, who).filter((u) => foes.some((f) => dist2(f.pos, u.pos) <= 320 * 320));
  if (fight.length < 2) return null;
  const c = centroid(fight);
  const near = foes.filter((f) => dist2(f.pos, c) <= 500 * 500);
  if (!near.length) return null;
  const e = centroid(near);
  const dir = Math.atan2(e.y - c.y, e.x - c.x);
  return { pos: { x: c.x - Math.cos(dir) * back, y: c.y - Math.sin(dir) * back }, dir };
}

/**
 * 씨앗을 심을 곳: 아군 전열 바로 뒤, 싸움 곁. 이미 식물이 곁(140)에 있으면 옆으로 비켜 본다.
 * 싸움이 없고 씨앗이 가득 찼으면 내 병력 무리 한가운데 (곁 250 에 식물이 없을 때)
 */
export function seedSpot(s: BattleState, ctx: BattleCtx | null, who: MechanicOwner, full = false): Vec2 | null {
  const mine = plantsOf(s, who);
  const free = (p: Vec2, r: number) => !mine.some((q) => dist2(q.pos, p) < r * r) && !blockedHere(ctx, p);
  const f = frontBehind(s, who);
  if (f) {
    const side = { x: -Math.sin(f.dir), y: Math.cos(f.dir) };
    for (const k of [0, 1, -1, 2, -2]) {
      const p = { x: f.pos.x + side.x * 130 * k, y: f.pos.y + side.y * 130 * k };
      if (free(p, 140)) return p;
    }
    return null;
  }
  if (!full) return null;
  const army = mobileOf(s, who);
  if (army.length < 4) return null;
  const c = centroid(army);
  return free(c, 250) ? c : null;
}

/** 봇: 씨앗이 있으면 전열 바로 뒤에 심는다 (가득 찼으면 싸움 전에도 무리 곁에) */
export function planGarden(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = gardenMech(s, who);
  if (!m) return false;
  const n = seedCharges(s, who);
  if (n < 1) return false;
  const p = seedSpot(s, ctx, who, n >= m.maxCharges);
  if (!p || !nearFriendly(s, ctx, p, m.maxDistance, who)) return false;
  return useSeed(s, ctx, p, who).ok;
}

/** 봇 스킬: 거름 줄 곳 — 싸움 곁(350)의 덤불 > 싹, 또는 곧 시들 나무 (12초 안) */
export function fertilizeSpot(s: BattleState, who: MechanicOwner): Vec2 | null {
  const foes = foesOf(s);
  let best: UnitState | null = null, bs = 0;
  for (const p of plantsOf(s, who)) {
    if (!foes.some((f) => dist2(f.pos, p.pos) <= 350 * 350)) continue;
    const st = stageOf(s, p);
    const sc = st === 1 ? 3 : st === 0 ? 2 : lifeLeft(s, p) < 12 ? 1 : 0;
    if (sc > bs) { bs = sc; best = p; }
  }
  return best ? { ...best.pos } : null;
}

/** 봇 스킬: 옮겨 심을 곳 — 옮겨질 식물(덤불 이상)이 싸움에서 멀고(곁 450 에 적이 없고), 싸움 자리가 그 식물에서 500 넘게 떨어졌을 때 */
export function transplantSpot(s: BattleState, ctx: BattleCtx | null, who: MechanicOwner): Vec2 | null {
  const to = seedSpot(s, ctx, who);
  if (!to) return null;
  const p = transplantPick(s, who, to);
  if (!p || stageOf(s, p) < 1) return null;
  const foes = foesOf(s);
  if (foes.some((f) => dist2(f.pos, p.pos) <= 450 * 450)) return null;
  return dist2(p.pos, to) > 500 * 500 ? to : null;
}

/* ───────────── 궁극기: 한철 ───────────── */

export function startSeason(s: BattleState, sp: Extract<UltSpecial, { kind: 'fullSeason' }>, who: MechanicOwner): void {
  const hedge = ruDocOf(s, who) === 'hedge';
  for (const p of plantsOf(s, who)) {
    const m = ruleOf(s, who);
    // 루엔 「산울타리」 교리: 나무 대신 모두 갓 자란 덤불로
    p.ruPlant!.born = s.time - m.sproutTime - (hedge ? 0 : m.bushTime);
    p.ruPlant!.extra = hedge ? 0 : sp.treeTime - m.treeTime;
    p.ruPlant!.fruitAt = s.time + 0.3;
    syncStage(s, p, m);
    p.hp = p.stats.maxHp;
    pushFx(s, { x: p.pos.x, y: p.pos.y, at: s.time, kind: 'bloom', r: 120, stage: 2 });
  }
  (s.ultRuns ??= []).push({ kind: 'fullSeason', who, start: s.time, until: s.time + sp.duration, slow: sp.slow, taken: sp.taken, heal: sp.heal });
  s.flash = Math.max(s.flash, 0.2);
  addShake(s, 0.15);
  sound(s, 'skill');
}

/** 꽃가루 폭풍 한 틱 (ultRun.step). 계속 돌면 true */
export function stepSeason(s: BattleState, _ctx: BattleCtx, r: SeasonRun, dt = 1 / 30): boolean {
  if (s.time >= r.until) return false;
  const left = r.until - s.time;
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    if (u.side === 'enemy') {
      if (u.riftHeld) continue;
      if (!isStructure(u)) {
        const cur = s.time < u.slowUntil ? u.slowFactor : 1;
        if (cur > 1 - r.slow) { u.slowFactor = 1 - r.slow; u.slowUntil = s.time + HOLD_TICK; }
      }
      if (!u.buffs.some((b) => b.key === STORM_KEY)) keyedBuff(s, u, STORM_KEY, left, [{ stat: 'damageTaken', op: 'mul', value: r.taken }]);
    } else if (u.side === 'player' && !u.ruPlant && !isStructure(u) && u.hp < u.stats.maxHp) {
      u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * r.heal * dt);
    }
  }
  return true;
}

/** 꽃가루 폭풍이 불고 있는가 (그림) */
export const seasonOf = (s: BattleState): SeasonRun | undefined =>
  (s.ultRuns ?? []).find((r): r is SeasonRun => r.kind === 'fullSeason' && s.time < r.until);
