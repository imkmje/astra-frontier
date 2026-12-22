/**
 * 실라 교리 (플레이어 주력만, AI 아군 실라는 기본 패시브 「신경 실」).
 * 셋 다 실은 그대로 잇는다(nerveLink 수정자). 바뀌는 것은 실이 하는 일.
 * - 아픔 나누기 (sl_docWide): 실 가닥마다 덜 맞는 효과가 없다. 그 대신 실로 이어진 병력이 받는 피해의 SHARE_PART 를
 *   실 건너 곁의 병력들이 나눠 받는다. 실을 건너며 SHARE_LOSS 만큼 사라진다. 체력이 SHARE_FLOOR 아래인 곁 병력은 나눠 받지 않는다.
 * - 얽어매기 (sl_docThick): 실 가닥마다 덜 맞는 효과가 없다. 그 대신 실라의 병력이 공격한 적에게 실이 HOOK_SEC 초 걸린다.
 *   서로 다른 병력의 실이 걸릴 때마다 그 적은 받는 피해 +HOOK_TAKEN, 이동 속도 -HOOK_SLOW (HOOK_MAX 가닥까지).
 * - 번개 실 (sl_docPulse): 실이 늘 약한 번개를 띤다 (실 위의 적에게 초당 PULSE_DPS, 장갑 NET_PIERCE 무시). 실이 더 멀리 닿고(데이터 nerveReach)
 *   가닥마다 덜 맞는 효과는 줄어든다(데이터 nerveLink). 번개 그물·동기화가 켜지면 그쪽이 대신한다.
 */
import { emit } from './fx';
import type { BattleState, MechanicOwner, UnitState } from './types';

export type SlDoc = 'share' | 'hook' | 'pulse';
const DOC_OF: Record<string, SlDoc> = { sl_docWide: 'share', sl_docThick: 'hook', sl_docPulse: 'pulse' };
export function slDoctrine(s: BattleState): SlDoc | null {
  if (s.loadout.mainCommanderId !== 'silla') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
export const slDocOf = (s: BattleState, who: MechanicOwner): SlDoc | null => (who === 'player' ? slDoctrine(s) : null);

const SL_IDS = new Set(['sl_spinner', 'sl_webber', 'sl_cocoon', 'sl_weaver']);
const PEARL = '#f4f0e6';

/** 실 가닥마다 덜 맞는 효과의 배율 (아픔 나누기·얽어매기: 없다) */
export const guardMul = (s: BattleState, who: MechanicOwner): number => {
  const d = slDocOf(s, who);
  return d === 'share' || d === 'hook' ? 0 : 1;
};

/* ── 아픔 나누기 ── */
export const SHARE_PART = 0.5;
export const SHARE_LOSS = 0.25;
export const SHARE_FLOOR = 0.3;

/** 실 이웃: edges 배열이 바뀔 때만 다시 만든다 */
const adjCache = new WeakMap<number[], Map<number, number[]>>();
function neighbors(edges: number[], uid: number): number[] | undefined {
  let m = adjCache.get(edges);
  if (!m) {
    m = new Map();
    for (let i = 0; i < edges.length; i += 2) {
      const a = edges[i], b = edges[i + 1];
      (m.get(a) ?? m.set(a, []).get(a)!).push(b);
      (m.get(b) ?? m.set(b, []).get(b)!).push(a);
    }
    adjCache.set(edges, m);
  }
  return m.get(uid);
}

/** combat.damageUnit: 아픔 나누기면 이 피해(dmg) 가운데 곁 병력이 나눠 받고 남은 몫을 돌려준다 */
export function sharePain(s: BattleState, u: UnitState, dmg: number): number {
  if (u.controller !== 'player' || !u.nerveLinks || dmg <= 0 || slDoctrine(s) !== 'share') return dmg;
  const edges = s.nerve?.player?.edges;
  const nb = edges && neighbors(edges, u.uid);
  if (!nb?.length) return dmg;
  const takers: UnitState[] = [];
  for (const id of nb) {
    const o = s.units.find((x) => x.uid === id);
    if (o && o.hp > o.stats.maxHp * SHARE_FLOOR && o.controller === 'player') takers.push(o);
  }
  if (!takers.length) return dmg;
  const part = dmg * SHARE_PART;
  const each = (part * (1 - SHARE_LOSS)) / takers.length;
  for (const o of takers) o.hp = Math.max(1, o.hp - each);
  if ((s.slShareFx ?? -1) <= s.time && part >= 6) {
    s.slShareFx = s.time + 0.12;
    for (const o of takers) emit(s, 'spark', { x: (u.pos.x + o.pos.x) / 2, y: (u.pos.y + o.pos.y) / 2 }, PEARL, { count: 1, speed: 20, life: 0.3, size: 2 });
  }
  return dmg - part;
}

/* ── 얽어매기 ── */
export const HOOK_SEC = 3;
export const HOOK_MAX = 5;
export const HOOK_TAKEN = 0.06;
export const HOOK_SLOW = 0.08;

/** 지금 걸린 실 가닥 수 (서로 다른 병력) */
export function hookCount(s: BattleState, u: UnitState): number {
  const h = u.slHooks;
  if (!h?.length) return 0;
  let n = 0;
  for (let i = 1; i < h.length; i += 2) if (h[i] > s.time) n++;
  return Math.min(HOOK_MAX, n);
}

/** combat.fire: 실라의 병력이 쏜 적에게 실을 건다 */
export function hookOnFire(s: BattleState, by: UnitState, t: UnitState | null): void {
  if (!t || t.side !== 'enemy' || t.hp <= 0 || by.controller !== 'player' || !SL_IDS.has(by.defId) || slDoctrine(s) !== 'hook') return;
  const h = (t.slHooks ??= []);
  // 끝난 실은 걷어 내고, 같은 병력이면 시간만 새로
  let found = false;
  for (let i = h.length - 2; i >= 0; i -= 2) {
    if (h[i + 1] <= s.time) { h.splice(i, 2); continue; }
    if (h[i] === by.uid) { h[i + 1] = s.time + HOOK_SEC; found = true; }
  }
  if (!found) {
    h.push(by.uid, s.time + HOOK_SEC);
    if (h.length / 2 <= HOOK_MAX) emit(s, 'spark', t.pos, PEARL, { count: 2, speed: 40, life: 0.3, size: 2 });
  }
  const n = hookCount(s, t);
  if (t.stats.moveSpeed > 0 && n > 0) {
    const f = 1 - HOOK_SLOW * n;
    const cur = s.time < t.slowUntil ? t.slowFactor : 1;
    if (cur >= f) { t.slowFactor = f; t.slowUntil = Math.max(t.slowUntil, s.time + HOOK_SEC); }
  }
}

/** combat.damageUnit: 실이 걸린 적은 누구에게 맞든 더 아프게 맞는다 */
export const hookTaken = (s: BattleState, u: UnitState): number => 1 + HOOK_TAKEN * hookCount(s, u);

/* ── 번개 실 ── */
export const PULSE_DPS = 10;
/** nerve.updateNerve: 그물·동기화가 꺼져 있을 때 실에 흐르는 약한 번개 (초당). 아니면 0 */
export const pulseDps = (s: BattleState, who: MechanicOwner): number => (slDocOf(s, who) === 'pulse' ? PULSE_DPS : 0);
