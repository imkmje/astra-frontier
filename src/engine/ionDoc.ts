/**
 * 이온 교리 (플레이어 주력만, AI 아군 이온은 기본 패시브 「갈라진 결」).
 * 기본 패시브는 수정자(이온 공격력 +10%, 병력 공격 속도 +8%)뿐이라 교리를 끼우면 저절로 꺼진다.
 * 셋 다 위상 돌진(mechanics.phaseDash)과 이온의 칼이 하는 일을 바꾼다.
 * - 호위 검 (ion_docSwarm): 충전이 차 있고 이온 곁(돌진 거리 안)의 내 병력이 크게 다친 채(GUARD_BELOW) 적에게 붙들려 있으면,
 *   이온이 저절로 그 곁으로 건너가 둘레(GUARD_RADIUS)의 적을 베고 묶는다. 내려선 곳 둘레(GUARD_SHELTER)의 내 병력은
 *   GUARD_SEC 초 받는 피해 -GUARD_CUT, 공격 속도 +GUARD_HASTE. 봇은 직접 돌진하지 않는다. 충전은 GUARD_RECHARGE 배.
 * - 잇단 베기 (ion_docEdge): 돌진으로 지나온 길에서 적이 하나라도 쓰러지면 충전이 곧바로 다시 찬다(연달아 CHAIN_MAX 번까지).
 *   대신 돌진 뒤 받는 피해 감소가 없다. (돌진 피해 CHAIN_DAMAGE 배)
 * - 베어 낸 조각 (ion_docLattice): 이온이 적을 CUT_EVERY 번 쓰러뜨릴 때마다 칼날 조각 하나가 떨어져 나와 CUT_LIFE 초 싸운다
 *   (동시에 CUT_MAX 기까지, 병력 상한에 들지 않음). 굴절 바늘·결 수호체는 에테르 값의 ION_ETHER_SWAP 을 자재로 대신 낸다.
 *   대신 칼날 조각을 공장에서 뽑을 수 없다.
 */
import { unitById } from '../data/registry';
import { keyedBuff } from './fear';
import { emit, sound } from './fx';
import { spawnUnit } from './spawn';
import type { BattleState, MechanicOwner, UnitState, Vec2 } from './types';

export const DOC_GUARD = 'ion_docSwarm';
export const DOC_CHAIN = 'ion_docEdge';
export const DOC_CUT = 'ion_docLattice';
const EDGE = '#7fe9ff';

export type IonDoc = 'guard' | 'chain' | 'cut';
const DOC_OF: Record<string, IonDoc> = { [DOC_GUARD]: 'guard', [DOC_CHAIN]: 'chain', [DOC_CUT]: 'cut' };
/** 지금 끼운 이온 교리 (주력이 이온이 아니거나 기본 패시브면 null) */
export function ionDoctrine(s: BattleState): IonDoc | null {
  return s.loadout.mainCommanderId === 'ion' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const ionDocOf = (s: BattleState, who: MechanicOwner): IonDoc | null => (who === 'player' ? ionDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}
const isBoss = (u: UnitState) => !!unitById.get(u.defId)?.tags.includes('boss');
const isStructure = (u: UnitState) => !!unitById.get(u.defId)?.tags.includes('structure');

/* ── 호위 검 ── */
export const GUARD_BELOW = 0.7;
export const GUARD_FOE = 150;
export const GUARD_RADIUS = 130;
export const GUARD_SHELTER = 160;
export const GUARD_SEC = 4;
export const GUARD_CUT = 0.4;
/** 지켜 준 병력은 같은 동안 공격 속도도 오른다 (부하가 없는 보스전에서도 할 일이 있게) */
export const GUARD_HASTE = 0.25;
export const GUARD_RECHARGE = 1;

/** 지켜 줄 병력: 돌진 거리 안, 체력 GUARD_BELOW 아래, 곁(GUARD_FOE)에 적. 곁의 적이 가장 많은 것 */
export function guardPick(s: BattleState, h: UnitState, reach: number): UnitState | null {
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld && !isStructure(e));
  let best: UnitState | null = null, bn = 0;
  for (const u of s.units) {
    if (u.controller !== h.controller || u.uid === h.uid || u.hp <= 0 || u.echo || u.hp >= u.stats.maxHp * GUARD_BELOW || isStructure(u)) continue;
    if ((u.pos.x - h.pos.x) ** 2 + (u.pos.y - h.pos.y) ** 2 > reach * reach) continue;
    const n = foes.filter((e) => (e.pos.x - u.pos.x) ** 2 + (e.pos.y - u.pos.y) ** 2 <= GUARD_FOE * GUARD_FOE).length;
    if (n > bn) { bn = n; best = u; }
  }
  return best;
}

/** 내려선 뒤: 둘레의 적을 베고 묶고, 곁의 내 병력을 감싼다 */
export function guardStrike(s: BattleState, h: UnitState, damage: number, stun: number, hurt: (e: UnitState, dmg: number) => void): void {
  for (const e of s.units) {
    if (e.side === h.side || e.hp <= 0 || e.riftHeld) continue;
    if ((e.pos.x - h.pos.x) ** 2 + (e.pos.y - h.pos.y) ** 2 > (GUARD_RADIUS + e.radius) ** 2) continue;
    hurt(e, damage);
    if (e.hp <= 0) continue;
    const t = stun * (isBoss(e) ? 0.35 : 1);
    e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + t); e.cooldown = Math.max(e.cooldown, t);
    emit(s, 'spark', e.pos, EDGE, { count: 4, speed: 120, life: 0.3, size: 2.4 });
  }
  let n = 0;
  for (const u of s.units) {
    if (u.controller !== h.controller || u.hp <= 0 || u.echo || isStructure(u)) continue;
    if ((u.pos.x - h.pos.x) ** 2 + (u.pos.y - h.pos.y) ** 2 > GUARD_SHELTER * GUARD_SHELTER) continue;
    keyedBuff(s, u, 'ionShelter', GUARD_SEC, [{ stat: 'damageTaken', op: 'mul', value: -GUARD_CUT }, { stat: 'attackCooldown', op: 'mul', value: 1 / (1 + GUARD_HASTE) - 1 }]);
    n++;
  }
  emit(s, 'ring', h.pos, EDGE, { life: 0.5, size: GUARD_RADIUS * 2 });
  emit(s, 'ring', h.pos, '#dff3ff', { life: GUARD_SEC * 0.5, size: GUARD_SHELTER * 2 });
  tally(s, 'guard');
  tally(s, 'sheltered', n);
}

/* ── 잇단 베기 ── */
export const CHAIN_MAX = 3;
export const CHAIN_DAMAGE = 1;

/** 돌진 피해 배율 */
export const ionDashDamageMul = (s: BattleState, who: MechanicOwner): number => (ionDocOf(s, who) === 'chain' ? CHAIN_DAMAGE : 1);
/** 돌진 뒤 받는 피해 감소를 거는가 */
export const ionDashGuard = (s: BattleState, who: MechanicOwner): boolean => ionDocOf(s, who) !== 'chain';

/** 돌진을 마친 뒤의 충전 (잇단 베기: 쓰러뜨렸으면 곧바로 다시 찬다). st.ionChain 은 연달아 다시 찬 횟수 */
export function chargeAfterDash(s: BattleState, st: { ionChain?: number }, who: MechanicOwner, kills: number, h: UnitState): number {
  if (ionDocOf(s, who) !== 'chain') return 0;
  if (kills > 0 && (st.ionChain ?? 0) < CHAIN_MAX) {
    st.ionChain = (st.ionChain ?? 0) + 1;
    emit(s, 'ring', h.pos, EDGE, { life: 0.4, size: h.radius * 6 });
    emit(s, 'flash', h.pos, '#e8fdff', { life: 0.15, size: h.radius * 3 });
    sound(s, 'ready', h.pos);
    tally(s, 'chain');
    return 1;
  }
  st.ionChain = 0;
  return 0;
}

/* ── 베어 낸 조각 ── */
export const CUT_EVERY = 1;
export const CUT_LIFE = 40;
export const CUT_MAX = 10;
/** 쓰러뜨리지 못해도 이만큼(초)마다 조각 하나 */
export const CUT_AUTO = 8;
export const SHARD = 'ion_shard';

/** 전투를 열 때: 칼날 조각을 생산 목록에서 뺀다 */
export function ionInit(s: BattleState): void {
  if (ionDoctrine(s) !== 'cut') return;
  s.buildable = s.buildable.filter((id) => id !== SHARD);
  s.auto.produceSet = s.auto.produceSet.filter((id) => id !== SHARD);
}

/** 생산 비용: 굴절 바늘·결 수호체는 에테르 값의 이만큼을 자재로 대신 낸다 */
export const ION_ETHER_SWAP = 0.75;
export const ionEtherFree = (s: BattleState, unitId: string): boolean => (unitId === 'ion_needle' || unitId === 'ion_warden') && ionDoctrine(s) === 'cut';

/** 이온의 스킬이 준 피해는 이온이 친 것으로 셈한다 (「베어 낸 조각」 교리만). 아니면 null */
export function ionSkillBy(s: BattleState, fx: { side: string; sourceSkillId?: string }): number | null {
  if (fx.side !== 'player' || !fx.sourceSkillId?.startsWith('ion_') || ionDoctrine(s) !== 'cut') return null;
  return s.heroes?.player?.uid ?? null;
}

/** combat.onUnitKilled (적): 이온이 쓰러뜨렸으면 셈하고, CUT_EVERY 번마다 칼날 조각 하나 */
export function ionCutKill(s: BattleState, victim: UnitState): void {
  if (ionDoctrine(s) !== 'cut') return;
  const huid = s.heroes?.player?.uid;
  if (huid === null || huid === undefined || victim.lastAttacker !== huid) return;
  const h = s.units.find((u) => u.uid === huid && u.hp > 0);
  if (!h) return;
  s.ionCuts = (s.ionCuts ?? 0) + 1;
  if (s.ionCuts % CUT_EVERY) return;
  dropShard(s, h, victim.pos);
}

/** 매 틱: 쓰러뜨리지 못해도 CUT_AUTO 초마다 조각 하나가 떨어져 나온다 (전투 초반·보스전) */
export function updateIonDoc(s: BattleState, dt: number): void {
  if (ionDoctrine(s) !== 'cut' || Math.floor(s.time / CUT_AUTO) === Math.floor((s.time - dt) / CUT_AUTO)) return;
  const h = s.units.find((u) => u.uid === s.heroes?.player?.uid && u.hp > 0);
  if (h) dropShard(s, h, { x: h.pos.x + Math.cos(h.facing) * 60, y: h.pos.y + Math.sin(h.facing) * 60 });
}

function dropShard(s: BattleState, h: UnitState, toward: Vec2): void {
  if (s.units.filter((u) => u.ionCut && u.hp > 0).length >= CUT_MAX) return;
  const a = Math.atan2(toward.y - h.pos.y, toward.x - h.pos.x) + Math.PI * 0.6 * ((s.docTally?.cut ?? 0) % 2 ? -1 : 1);
  const at = { x: h.pos.x + Math.cos(a) * (h.radius + 14), y: h.pos.y + Math.sin(a) * (h.radius + 14) };
  const c = spawnUnit(s, SHARD, 'player', 'player', at, { type: 'attackMove', pos: { ...toward } });
  if (!c) return;
  c.ionCut = true;
  c.expireAt = s.time + CUT_LIFE;
  emit(s, 'ember', at, EDGE, { count: 4, speed: 70, life: 0.4, size: 2.4 });
  emit(s, 'ring', at, EDGE, { life: 0.4, size: c.radius * 4 });
  tally(s, 'cut');
}

/** 충전 시간 배율 */
export const ionRechargeMul = (s: BattleState, who: MechanicOwner): number => (ionDocOf(s, who) === 'guard' ? GUARD_RECHARGE : 1);
