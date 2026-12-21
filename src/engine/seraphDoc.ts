/**
 * 세라프 교리 (플레이어 주력만, AI 아군 세라프는 기본 패시브 「제공권」).
 * 기본 패시브는 수정자뿐이라 교리를 끼우면 저절로 꺼진다. 새 규칙은 여기서 doctrineId 로 갈라 넣는다.
 *
 * - 교대 비행 (sr_docCarrier): 비행 병력(하늘정원·급유선 빼고)이 체력 RELAY_AT 아래로 떨어지면 싸움에서 빠져
 *   급유선 곁(떠 있으면) 또는 기지로 돌아간다(돌아가는 동안 빨라지고 덜 맞는다). 닿으면 초당 최대 체력의 RELAY_HEAL 씩 고치고,
 *   RELAY_DONE 까지 차면 편대 한가운데로 다시 날아간다.
 * - 후방 타격 (sr_docCombined): 비행 병력이 앞의 적을 넘어 사거리 긴 적(사거리 REAR_RANGE 이상·고치는 적, 보스·시설 빼고)을 먼저 노린다
 *   (찾는 거리 + REAR_REACH). 그런 적에게 주는 피해 +REAR_BONUS. 그 대신 비행 병력이 받는 피해 +10% (데이터 쪽 수정자).
 * - 드론 사출 (sr_docAce): 말벌 드론을 공장에서 만들 수 없다. 그 대신 강습 건십·하늘정원이 말벌 드론을 내보낸다(LAUNCHERS:
 *   몇 초마다·몇 기·한 기체당 몇 기까지). 드론은 LAUNCH_LIFE 초 동안 싸우고 돌아간다. 하늘정원 비용·생산 시간은 줄어든다 (데이터 쪽 수정자).
 */
import { unitById } from '../data/registry';
import { type BattleCtx, dist2 } from './combat';
import { emit, sound } from './fx';
import { liveTanker } from './airSalvage';
import { refreshUnitStats } from './stats';
import { spawnUnit } from './spawn';
import type { BattleState, UnitState, Vec2 } from './types';

export type SrDoc = 'relay' | 'rear' | 'launch';
export const DOC_RELAY = 'sr_docCarrier';
export const DOC_REAR = 'sr_docCombined';
export const DOC_LAUNCH = 'sr_docAce';
const DOC_OF: Record<string, SrDoc> = { [DOC_RELAY]: 'relay', [DOC_REAR]: 'rear', [DOC_LAUNCH]: 'launch' };
export const SR_COLOR = '#ffd166';
export const CARRIER = 'srp_carrier';
export const WASP = 'srp_wasp';
const TANKER = 'srp_tanker';

/** 지금 끼운 세라프 교리 (주력이 세라프가 아니거나 기본 패시브면 null) */
export function srDoctrine(s: BattleState): SrDoc | null {
  if (s.loadout.mainCommanderId !== 'seraph') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}

const isAir = (u: UnitState) => !!unitById.get(u.defId)?.tags.includes('air');

function setBuff(s: BattleState, u: UnitState, key: string, until: number, mods: UnitState['buffs'][number]['modifiers']): void {
  u.buffs = u.buffs.filter((b) => b.key !== key);
  if (until > s.time) u.buffs.push({ key, until, modifiers: mods });
  const def = unitById.get(u.defId);
  if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
}

/* ───────────── 교대 비행 ───────────── */
export const RELAY_AT = 0.35;
export const RELAY_DONE = 0.95;
/** 돌아갈 곳 둘레 이 안이면 고친다 */
export const RELAY_HOME = 170;
/** 초당 최대 체력의 이만큼 고친다 */
export const RELAY_HEAL = 0.1;
/** 돌아가는 동안: 이동 속도 + · 받는 피해 - */
export const RELAY_SPEED = 0.5;
export const RELAY_GUARD = 0.3;
export const RELAY_KEY = 'srRelay';

const relayable = (u: UnitState) => u.controller === 'player' && u.hp > 0 && !u.echo && u.expireAt === undefined
  && u.defId !== CARRIER && u.defId !== TANKER && isAir(u) && !unitById.get(u.defId)?.lifetime;
export const relaying = (u: UnitState) => u.buffs.some((b) => b.key === RELAY_KEY);

function relayHome(s: BattleState, ctx: BattleCtx): Vec2 {
  const t = liveTanker(s, 'player');
  if (t) return t.pos;
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  return base ? { x: base.pos.x, y: base.pos.y + base.radius * 0.4 } : { x: 0, y: 0 };
}

/** 싸우는 편대의 한가운데 (돌아가는 병력·하늘정원·급유선 빼고). 없으면 null */
function fleetCenter(s: BattleState): Vec2 | null {
  let x = 0, y = 0, n = 0;
  for (const u of s.units) {
    if (!relayable(u) || relaying(u)) continue;
    x += u.pos.x; y += u.pos.y; n++;
  }
  return n ? { x: x / n, y: y / n } : null;
}

function updateRelay(s: BattleState, ctx: BattleCtx, dt: number): void {
  const home = relayHome(s, ctx);
  const tick = Math.floor(s.time * 4) !== Math.floor((s.time - dt) * 4);
  for (const u of s.units) {
    if (!relayable(u)) continue;
    const back = relaying(u);
    if (!back) {
      if (!tick || u.hp >= u.stats.maxHp * RELAY_AT) continue;
      setBuff(s, u, RELAY_KEY, 1e9, [{ stat: 'moveSpeed', op: 'mul', value: RELAY_SPEED }, { stat: 'damageTaken', op: 'mul', value: -RELAY_GUARD }]);
      u.order = { type: 'move', pos: { ...home } }; u.targetUid = null; u.path = undefined;
      s.srStats = { ...(s.srStats ?? {}), relays: (s.srStats?.relays ?? 0) + 1 };
      emit(s, 'ring', u.pos, '#8fd8ff', { life: 0.5, size: u.radius * 4 });
      continue;
    }
    const near = dist2(u.pos, home) <= RELAY_HOME * RELAY_HOME;
    if (near) {
      u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * RELAY_HEAL * dt);
      if (tick && (u.uid + Math.floor(s.time * 4)) % 3 === 0) emit(s, 'spark', u.pos, '#7dffb0', { count: 1, speed: 30, life: 0.5, size: 2 });
    } else if (tick && (u.order.type !== 'move' || dist2(u.order.pos, home) > RELAY_HOME * RELAY_HOME)) {
      // 다른 명령을 받아도 고칠 때까지는 돌아간다 (급유선이 움직이면 따라간다)
      u.order = { type: 'move', pos: { ...home } }; u.targetUid = null; u.path = undefined;
    }
    if (u.hp >= u.stats.maxHp * RELAY_DONE) {
      setBuff(s, u, RELAY_KEY, 0, []);
      const c = fleetCenter(s);
      u.order = c ? { type: 'attackMove', pos: c } : { type: 'idle' }; u.path = undefined;
      emit(s, 'ring', u.pos, '#7dffb0', { life: 0.5, size: u.radius * 4 });
    }
  }
}

/* ───────────── 후방 타격 ───────────── */
export const REAR_RANGE = 200;
export const REAR_REACH = 120;
export const REAR_BONUS = 0.3;

/** 뒤에서 쏘는 적인가: 사거리가 길거나(REAR_RANGE 이상) 고치는 적. 보스·시설은 아니다 */
export function isRear(u: UnitState): boolean {
  if (u.side !== 'enemy') return false;
  const def = unitById.get(u.defId);
  if (!def || def.tags.includes('boss') || def.tags.includes('structure')) return false;
  return def.stats.attackRange >= REAR_RANGE || !!def.stats.healPerSecond;
}

/** acquire 에서 부른다: 플레이어 비행 병력이면 찾는 거리 + REAR_REACH 안의 뒤쪽 적 가운데 가장 가까운 것 */
export function rearTarget(s: BattleState, u: UnitState, range: number): UnitState | null {
  if (!isAir(u) || u.defId === TANKER) return null;
  const r = range + REAR_REACH;
  let best: UnitState | null = null, bd = r * r;
  for (const o of s.units) {
    if (o.side !== 'enemy' || o.hp <= 0 || o.riftHeld) continue;
    if (o.veiledUntil !== undefined && o.veiledUntil > s.time && !(o.exposedUntil !== undefined && o.exposedUntil > s.time)) continue;
    const d = dist2(o.pos, u.pos);
    if (d < bd && isRear(o)) { bd = d; best = o; }
  }
  if (best && u.targetUid !== best.uid && (best.uid + u.uid) % 4 === 0) emit(s, 'ring', best.pos, '#ffb347', { life: 0.35, size: best.radius * 3 });
  return best;
}

/** damageUnit 에서 부른다: 플레이어 비행 병력이 뒤쪽 적을 때리면 더 아프다 */
export function rearMul(s: BattleState, u: UnitState, attackerUid: number): number {
  if (!isRear(u)) return 1;
  const a = s.units.find((x) => x.uid === attackerUid);
  return a && a.controller === 'player' && isAir(a) ? 1 + REAR_BONUS : 1;
}

/* ───────────── 드론 사출 ───────────── */
/** 사출하는 기체: 몇 초마다 · 한 번에 몇 기 · 그 기체가 낸 드론이 한 번에 몇 기까지 */
export const LAUNCHERS: Record<string, { every: number; n: number; max: number }> = {
  srp_carrier: { every: 7, n: 2, max: 10 },
  srp_gunship: { every: 12, n: 1, max: 2 },
};
export const LAUNCH_LIFE = 40;
/** 내보낸 드론 전체 상한 (태블릿 부담·병력 상한 대신) */
export const LAUNCH_TOTAL = 14;
/** 기체가 나온 뒤 첫 사출까지(초) */
export const LAUNCH_FIRST = 1;

function updateLaunch(s: BattleState): void {
  const st = (s.srLaunch ??= { next: 0, at: {} });
  const at = (st.at ??= {});
  let total = 0;
  for (const c of s.units) {
    const L = LAUNCHERS[c.defId];
    if (!L || c.controller !== 'player' || c.hp <= 0) continue;
    const next = at[c.uid];
    if (next === undefined) { at[c.uid] = s.time + LAUNCH_FIRST; continue; }
    if (s.time < next) continue;
    at[c.uid] = s.time + L.every;
    const alive = s.units.filter((u) => u.parentUid === c.uid && u.defId === WASP && u.hp > 0).length;
    const all = s.units.filter((u) => u.parentUid !== undefined && u.defId === WASP && u.controller === 'player' && u.hp > 0).length;
    const n = Math.min(L.n, L.max - alive, LAUNCH_TOTAL - all);
    if (n <= 0) continue;
    const order = c.order.type === 'attackMove' || c.order.type === 'advance' ? { ...c.order } : { type: 'attackMove' as const, pos: { x: c.pos.x, y: c.pos.y } };
    for (let i = 0; i < n; i++) {
      const a = c.facing + Math.PI / 2 + i * Math.PI;
      const p = { x: c.pos.x + Math.cos(a) * c.radius, y: c.pos.y + Math.sin(a) * c.radius };
      const w = spawnUnit(s, WASP, 'player', 'player', p, order as UnitState['order']);
      if (!w) continue;
      w.parentUid = c.uid;
      w.expireAt = s.time + LAUNCH_LIFE;
      emit(s, 'spark', p, SR_COLOR, { count: 5, speed: 140, life: 0.35, size: 2.2, dir: a, spread: 0.5 });
    }
    total += n;
    emit(s, 'ring', c.pos, SR_COLOR, { life: 0.45, size: c.radius * 3 });
    if (c.defId === CARRIER) sound(s, 'thrust', c.pos);
  }
  // 사라진 기체의 시계는 지운다
  if (s.time >= st.next) {
    st.next = s.time + 10;
    for (const k of Object.keys(at)) if (!s.units.some((u) => u.uid === Number(k) && u.hp > 0)) delete at[Number(k)];
  }
  if (total) s.srStats = { ...(s.srStats ?? {}), launched: (s.srStats?.launched ?? 0) + total };
}

/** 드론 사출: 말벌 드론을 생산 목록에서 뺀다 (전투를 열 때 한 번) */
export function srInit(s: BattleState): void {
  if (srDoctrine(s) !== 'launch') return;
  s.buildable = s.buildable.filter((id) => id !== WASP);
  s.auto.produceSet = s.auto.produceSet.filter((id) => id !== WASP);
}

/** 한 틱 */
export function updateSrDoc(s: BattleState, ctx: BattleCtx, dt: number): void {
  const doc = srDoctrine(s);
  if (doc === 'relay') updateRelay(s, ctx, dt);
  else if (doc === 'launch') {
    // 생산 목록에 다시 들어온 말벌 드론(자동 생산 목록 등)을 뺀다
    if (s.auto.produceSet.includes(WASP)) s.auto.produceSet = s.auto.produceSet.filter((id) => id !== WASP);
    updateLaunch(s);
  }
}
