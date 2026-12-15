/**
 * 5.7 고유 장치 둘.
 *
 * 브란 「고철 집게」(scrapGrab): 거신 곁(dropRadius)에서 부서진 적·내 기계가 고철 더미로 남는다(combat.dropGrabScrap).
 *   누르면 거신이 둘레(pickRadius)의 더미를 끌어와 몸에 덧댄다. 무게 1마다 보호막 최대 체력의 shieldPer(최대 shieldCap)를
 *   shieldTime 초 동안, 공격력 +damagePer(최대 damageCap)를 damageTime 초 동안 얻는다.
 *
 * 세라프 「공중 급유선」(tanker): 누르면 비행 편대 한가운데에 급유선(unitId)이 떠서 duration 초 동안 편대를 따라다닌다.
 *   곁(radius)의 아군 비행 병력은 초당 최대 체력의 regen 만큼 회복하고 공격 속도가 attackSpeed 만큼 빨라진다.
 *   급유선은 격추될 수 있고, 떨어지면 효과도 끝난다.
 */
import { dist2 } from './combat';
import { emit, sound } from './fx';
import { mechanicOf, mstate, type MechanicResult } from './mechanics';
import { spawnUnit } from './spawn';
import { refreshUnitStats } from './stats';
import { unitById } from '../data/registry';
import type { BattleState, CommanderMechanic, MechanicOwner, StatModifier, UnitState, Vec2 } from './types';

export type GrabMech = Extract<CommanderMechanic, { type: 'scrapGrab' }>;
export type TankerMech = Extract<CommanderMechanic, { type: 'tanker' }>;
export const GRAB_COLOR = '#ffb347';
export const TANKER_COLOR = '#8fd8ff';
const GRAB_SHIELD = 'scrapPlate';
const GRAB_POWER = 'scrapPower';
const FUEL_KEY = 'tankerFuel';

function setBuff(s: BattleState, u: UnitState, key: string, until: number, mods: StatModifier[]): void {
  u.buffs = u.buffs.filter((b) => b.key !== key);
  u.buffs.push({ key, until, modifiers: mods });
  const def = unitById.get(u.defId);
  if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
}

/* ───────────── 고철 집게 ───────────── */

export function grabGiant(s: BattleState, m: Pick<GrabMech, 'heroId'>, who: MechanicOwner = 'player'): UnitState | undefined {
  return s.units.find((u) => u.defId === m.heroId && u.controller === who && u.hp > 0);
}

/** 거신 둘레에 있는 고철 더미와 그 무게 합 */
export function grabbable(s: BattleState, m: GrabMech, who: MechanicOwner = 'player'): { piles: Array<{ pos: Vec2; n: number; at: number }>; weight: number } {
  const g = grabGiant(s, m, who);
  if (!g) return { piles: [], weight: 0 };
  const r2 = m.pickRadius * m.pickRadius;
  const piles = (mstate(s, who).scrap ?? []).filter((p) => dist2(p.pos, g.pos) <= r2);
  return { piles, weight: piles.reduce((a, p) => a + p.n, 0) };
}

/** 무게 w 로 얻는 보호막 비율과 공격력 비율 */
export function grabGain(m: GrabMech, w: number): { shield: number; damage: number } {
  return { shield: Math.min(m.shieldCap, w * m.shieldPer), damage: Math.min(m.damageCap, w * m.damagePer) };
}

export function useScrapGrab(s: BattleState, who: MechanicOwner = 'player'): MechanicResult {
  const m = mechanicOf(s, who);
  if (m?.type !== 'scrapGrab') return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  const g = grabGiant(s, m, who);
  if (!g) return { ok: false, reason: 'noTitan' };
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  const { piles, weight } = grabbable(s, m, who);
  if (!weight) return { ok: false, reason: 'noTarget' };
  const gone = new Set(piles);
  st.scrap = (st.scrap ?? []).filter((p) => !gone.has(p));
  const gain = grabGain(m, weight);
  // 보호막: 최대 보호막을 잠시 늘리고 그만큼 채운다 (끝나면 늘린 몫이 사라진다)
  const plate = g.stats.maxHp * gain.shield;
  const had = g.stats.maxShield ?? 0;
  setBuff(s, g, GRAB_SHIELD, s.time + m.shieldTime, [{ stat: 'maxShield', op: 'add', value: plate }]);
  g.shield = Math.min(g.stats.maxShield ?? 0, Math.min(g.shield, had) + plate);
  setBuff(s, g, GRAB_POWER, s.time + m.damageTime, [{ stat: 'attackDamage', op: 'mul', value: gain.damage }]);
  st.charge = 0;
  st.grabLast = { n: weight, at: s.time };
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  // 더미가 거신 쪽으로 빨려 드는 쇳조각
  for (const p of piles) {
    const dir = Math.atan2(g.pos.y - p.pos.y, g.pos.x - p.pos.x);
    emit(s, 'debris', p.pos, '#8a6a48', { count: 3 + p.n * 2, speed: 260, life: 0.5, size: 3.2, dir, spread: 0.25 });
  }
  emit(s, 'ring', g.pos, GRAB_COLOR, { life: 0.6, size: g.radius * 6 });
  emit(s, 'spark', g.pos, '#ffd48a', { count: 16, speed: 160, life: 0.5, size: 2.8, drag: 2 });
  sound(s, 'suitShift', g.pos);
  return { ok: true };
}

export function updateScrapGrab(s: BattleState, m: GrabMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  if (st.charge < 1) st.charge = Math.min(1, st.charge + dt / m.recharge);
  if (st.scrap?.length && st.scrap[0].at + m.scrapLife < s.time) st.scrap = st.scrap.filter((p) => p.at + m.scrapLife >= s.time);
}

/* ───────────── 공중 급유선 ───────────── */

const isAir = (u: UnitState) => !!unitById.get(u.defId)?.tags.includes('air');

/** 떠 있는 급유선 (없으면 undefined) */
export function liveTanker(s: BattleState, who: MechanicOwner = 'player'): UnitState | undefined {
  const t = mstate(s, who).tanker;
  if (!t || s.time >= t.until) return undefined;
  return s.units.find((u) => u.uid === t.uid && u.hp > 0);
}

/** 급유선이 따라갈 곳: 내 비행 병력(급유선 빼고)의 한가운데. 없으면 null */
export function airCenter(s: BattleState, m: TankerMech, who: MechanicOwner = 'player'): Vec2 | null {
  let x = 0, y = 0, n = 0;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || u.defId === m.unitId || !isAir(u)) continue;
    x += u.pos.x; y += u.pos.y; n++;
  }
  return n ? { x: x / n, y: y / n } : null;
}

export function useTanker(s: BattleState, who: MechanicOwner = 'player'): MechanicResult {
  const m = mechanicOf(s, who);
  if (m?.type !== 'tanker') return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  if (liveTanker(s, who)) return { ok: false, reason: 'charge' };
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  const at = airCenter(s, m, who);
  if (!at) return { ok: false, reason: 'noTarget' };
  const t = spawnUnit(s, m.unitId, 'player', who, at);
  if (!t) return { ok: false, reason: 'none' };
  t.expireAt = s.time + m.duration;
  st.tanker = { uid: t.uid, until: s.time + m.duration };
  st.charge = 0;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  emit(s, 'ring', at, TANKER_COLOR, { life: 0.8, size: m.radius * 2 });
  emit(s, 'spark', at, '#d8f4ff', { count: 14, speed: 140, life: 0.6, size: 2.6, drag: 2 });
  sound(s, 'ready', at);
  return { ok: true };
}

export function updateTanker(s: BattleState, m: TankerMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  const t = liveTanker(s, who);
  if (!t) {
    if (st.tanker) st.tanker = null;
    if (st.charge < 1) st.charge = Math.min(1, st.charge + dt / m.recharge);
    return;
  }
  // 편대 한가운데를 따라간다 (교전하지 않는다)
  const c = airCenter(s, m, who);
  if (c && dist2(c, t.pos) > 50 * 50) t.order = { type: 'move', pos: c };
  else if (t.order.type !== 'idle') { t.order = { type: 'idle' }; t.path = undefined; }
  // 곁의 비행 병력: 회복 + 공격 속도
  const r2 = m.radius * m.radius;
  const tick = Math.floor(s.time * 4) !== Math.floor((s.time - dt) * 4);
  const speed: StatModifier[] = [{ stat: 'attackCooldown', op: 'mul', value: 1 / (1 + m.attackSpeed) - 1 }];
  for (const u of s.units) {
    if (u === t || u.side !== t.side || u.hp <= 0 || !isAir(u) || dist2(u.pos, t.pos) > r2) continue;
    if (u.hp < u.stats.maxHp) u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * m.regen * dt);
    if (tick) {
      const had = u.buffs.find((b) => b.key === FUEL_KEY);
      if (had) had.until = s.time + 0.5;
      else setBuff(s, u, FUEL_KEY, s.time + 0.5, speed);
      if ((u.uid + Math.floor(s.time * 4)) % 4 === 0) emit(s, 'ember', u.pos, TANKER_COLOR, { count: 1, speed: 30, life: 0.5, size: 2 });
    }
  }
}
