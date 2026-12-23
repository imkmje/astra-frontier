/**
 * 벨로 교리 (플레이어 주력만, AI 아군 벨로는 기본 패시브 「기사의 맹세」).
 * 기본 패시브는 수정자(벨로 받는 피해 -8%, 병력 장갑 +1)뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 「결투 선포」 버튼이 하는 일을 바꾼다
 * (mechanics.useDuel · updateDuel).
 * - vlo_docRetinue: 방패 서약 — 결투 대신 도발. 벨로 곁(GUARD_R)의 적(보스·시설 제외)이 모두 GUARD_SEC 초 동안 벨로만 노리고,
 *   그동안 벨로가 받는 피해 -GUARD_REDUCE. 대기 GUARD_CD 초. 결투의 이득(상대에게 두 배 · 다른 적에게 절반 · 승리 보상)은 없다.
 * - vlo_docBlade: 연속 결투 — 결투가 CHAIN_DUR 초로 짧다. 이기면 쉬지 않고 곁의 다음 적과 곧바로 결투를 잇는다(이길 때마다 체력 CHAIN_HEAL).
 *   대신 승리의 큰 회복·대기시간 반환·사기 상승이 없고, 사슬이 끊기면 CHAIN_REST 초를 쉰다.
 * - vlo_docOrder: 사냥 선포 — 벨로 혼자 싸우지 않고 곁(HUNT_PICK)의 가장 센 적에게 낙인을 찍는다(HUNT_DUR 초). 낙인 찍힌 적은 내 모든 병력에게
 *   HUNT_MUL 배로 맞고, 그 곁(HUNT_FOCUS)의 내 병력은 그 적을 노린다. 쓰러지면 곁의 아군 모두 체력 HUNT_HEAL 을 되찾고 사기가 오른다.
 *   대신 벨로는 다른 적에게 덜 맞지 않는다.
 */
import { unitById } from '../data/registry';
import { dist2, taunt } from './combat';
import { emit, sound } from './fx';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, MechanicOwner, MechanicState, UnitState } from './types';

export const DOC_GUARD = 'vlo_docRetinue';
export const DOC_CHAIN = 'vlo_docBlade';
export const DOC_HUNT = 'vlo_docOrder';
const COLOR = '#ffb347';

export type VloDoc = 'guard' | 'chain' | 'hunt';
const DOC_OF: Record<string, VloDoc> = { 'vlo_docRetinue': 'guard', 'vlo_docBlade': 'chain', 'vlo_docOrder': 'hunt' };
/** 지금 끼운 벨로 교리 (주력이 벨로가 아니거나 기본 패시브면 null) */
export function vloDoctrine(s: BattleState): VloDoc | null {
  return s.loadout.mainCommanderId === 'velo' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const vloDocOf = (s: BattleState, who: MechanicOwner): VloDoc | null => (who === 'player' ? vloDoctrine(s) : null);

type DuelMech = Extract<CommanderMechanic, { type: 'duel' }>;

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* 수치 */
export const GUARD_R = 220;
export const GUARD_SEC = 5;
export const GUARD_REDUCE = 0.25;
export const GUARD_CD = 40;
const GUARD_KEY = 'vloGuard';
export const CHAIN_DUR = 6;
export const CHAIN_HEAL = 0.1;
export const CHAIN_REST = 30;
export const HUNT_PICK = 320;
export const HUNT_DUR = 12;
export const HUNT_MUL = 1.5;
export const HUNT_FOCUS = 300;
export const HUNT_HEAL = 0.15;

/** 숙련으로 줄어든 대기 비율 (기본 대기 45초). 교리가 정한 대기에도 곱한다 */
export const restMul = (m: DuelMech): number => m.cooldown / 45;

/** 방패 서약: 숙련 「일격의 무게」(원래 결투 상대 피해 2배에서 세짐)만큼 피해를 더 막는다 */
export const guardReduce = (m: DuelMech): number => Math.min(0.6, GUARD_REDUCE * (m.partnerMul / 2));

/** 버튼이 보일 이름 · 켜져 있는 시간 · 대기 (UI) */
export function duelLabel(s: BattleState, m: DuelMech): { title: string; dur: number; cd: number } {
  const d = vloDoctrine(s);
  if (d === 'guard') return { title: '도발', dur: GUARD_SEC, cd: GUARD_CD * restMul(m) };
  if (d === 'chain') return { title: '연속 결투', dur: CHAIN_DUR, cd: CHAIN_REST * restMul(m) };
  if (d === 'hunt') return { title: '사냥 선포', dur: HUNT_DUR, cd: m.cooldown };
  return { title: '결투 선포', dur: m.duration, cd: m.cooldown };
}

/** 방패 서약: 곁의 적을 모두 도발한다. 도발한 적 수 (0 이면 쓰지 않음) */
export function guardShout(s: BattleState, hero: UnitState, st: MechanicState, m: DuelMech): number {
  let n = 0;
  for (const e of s.units) {
    if (e.side === hero.side || e.hp <= 0 || dist2(e.pos, hero.pos) > GUARD_R * GUARD_R) continue;
    const t = unitById.get(e.defId)?.tags ?? [];
    if (t.includes('boss') || t.includes('structure')) continue;
    taunt(s, e, hero, GUARD_SEC);
    n++;
  }
  if (!n) return 0;
  st.duelReadyAt = s.time + GUARD_CD * restMul(m);
  st.uses = (st.uses ?? 0) + 1;
  hero.buffs = hero.buffs.filter((b) => b.key !== GUARD_KEY);
  hero.buffs.push({ key: GUARD_KEY, until: s.time + GUARD_SEC, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -guardReduce(m) }] });
  const def = unitById.get(hero.defId);
  if (def) refreshUnitStats(hero, def, s.modifiers[hero.controller], s.time);
  emit(s, 'ring', hero.pos, COLOR, { life: 0.7, size: GUARD_R * 2 });
  emit(s, 'ring', hero.pos, '#fff1c2', { life: GUARD_SEC, size: hero.radius * 5 });
  emit(s, 'spark', hero.pos, COLOR, { count: 18, speed: 180, life: 0.5, size: 3, drag: 2 });
  sound(s, 'duel', hero.pos);
  tally(s, 'guard'); tally(s, 'taunted', n);
  return n;
}

/** 사냥 선포: 상대에게 낙인 (벨로에게는 결투 표시가 붙지 않는다) */
export function startHunt(s: BattleState, st: MechanicState, hero: UnitState, foe: UnitState, m: DuelMech): void {
  const until = s.time + HUNT_DUR;
  st.duel = { heroUid: hero.uid, targetUid: foe.uid, center: { ...foe.pos }, until, hunt: true };
  st.duelReadyAt = s.time + m.cooldown;
  st.uses = (st.uses ?? 0) + 1;
  foe.duel = { partner: -1, until, partnerMul: 1, otherMul: HUNT_MUL * (m.partnerMul / 2) };
  emit(s, 'ring', foe.pos, COLOR, { life: 0.7, size: foe.radius * 6 });
  emit(s, 'spark', foe.pos, COLOR, { count: 14, speed: 160, life: 0.5, size: 3, drag: 2 });
  sound(s, 'duel', foe.pos);
  tally(s, 'hunt');
}

/** 사냥 선포 매 틱: 곁의 내 병력이 낙인 찍힌 적을 노리게 하고, 쓰러지면 곁의 아군을 고치고 사기를 올린다 */
export function huntTick(s: BattleState, m: DuelMech, who: MechanicOwner, st: MechanicState, rally: (at: UnitState['pos']) => void): void {
  const d = st.duel!;
  const foe = s.units.find((u) => u.uid === d.targetUid && u.hp > 0);
  if (!foe) {
    st.duel = null;
    // 쓰러뜨렸다: 곁의 아군 회복 · 사기 상승 · 대기시간 절반 반환
    st.duelWins = (st.duelWins ?? 0) + 1;
    const r2 = m.rallyRadius ** 2;
    for (const u of s.units) {
      if (u.controller !== who || u.hp <= 0 || dist2(u.pos, d.center) > r2) continue;
      u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * HUNT_HEAL);
    }
    const left = Math.max(0, (st.duelReadyAt ?? 0) - s.time);
    st.duelReadyAt = s.time + left * (1 - m.winRefund);
    rally(d.center);
    tally(s, 'huntWin');
    return;
  }
  d.center = { ...foe.pos };
  if (s.time >= d.until) { foe.duel = undefined; st.duel = null; return; }
  const r2 = HUNT_FOCUS * HUNT_FOCUS;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || dist2(u.pos, foe.pos) > r2) continue;
    u.tauntUid = foe.uid; u.tauntUntil = s.time + 0.5;
  }
  if (Math.floor(s.time * 2) !== Math.floor((s.time - 0.05) * 2)) emit(s, 'ring', foe.pos, COLOR, { life: 0.5, size: foe.radius * 4 });
}
