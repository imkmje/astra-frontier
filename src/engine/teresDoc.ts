/**
 * 테레스 교리 (플레이어 주력만, AI 아군 테레스는 기본 패시브 「굴 사냥법」).
 * 기본 패시브는 수정자뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 울림 말뚝이나 꿰뚫는 집중을 쓰는 방식을 바꾼다.
 * - 말뚝 울타리 (tr_docBurrow): 말뚝 둘레의 적이 더 아프게 맞지 않는 대신,
 *   적은 FENCE_SLOW 만큼 느려지고 말뚝 둘레의 내 병력은 받는 피해가 FENCE_GUARD 준다. 말뚝을 FENCE_MAX 개까지 박는다.
 * - 사냥감 몰이 (tr_docSilence): 테레스가 같은 적을 두 번 잇달아 맞히면 그 적이 사냥감이 된다.
 *   곁(PREY_CALL)의 내 병력은 모두 사냥감에게 달려들고, 사냥감은 받는 피해가 PREY_TAKEN 는다.
 *   사냥감이 쓰러지면 테레스의 집중이 처음으로 돌아가지 않고 다음 적에게 이어진다.
 * - 짐승 굴 (tr_docPack): 말뚝마다 울림 사냥짐승 한 마리가 나와 말뚝 곁을 지킨다(쓰러지면 DEN_RESPAWN 초 뒤 다시).
 *   대신 말뚝 둘레의 적이 더 아프게 맞지 않는다.
 */
import { unitById } from '../data/registry';
import { dist2 } from './combat';
import { addTakenBuff, keyedBuff } from './fear';
import { emit } from './fx';
import { mstate } from './mechanics';
import { spawnUnit } from './spawn';
import type { BattleState, MechanicOwner, UnitState } from './types';

export const DOC_FENCE = 'tr_docBurrow';
export const DOC_PREY = 'tr_docSilence';
export const DOC_DEN = 'tr_docPack';
const ECHO = '#8fe0cf';
const BONE = '#e2d6b4';
const HERO = 'tr_hero';
const TROOPS = new Set(['tr_slinger', 'tr_shield', 'tr_beast']);

export type TrDoc = 'fence' | 'prey' | 'den';
const DOC_OF: Record<string, TrDoc> = { [DOC_FENCE]: 'fence', [DOC_PREY]: 'prey', [DOC_DEN]: 'den' };
/** 지금 끼운 테레스 교리 (주력이 테레스가 아니거나 기본 패시브면 null) */
export function trDoctrine(s: BattleState): TrDoc | null {
  return s.loadout.mainCommanderId === 'teres' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const trDocOf = (s: BattleState, who: MechanicOwner): TrDoc | null => (who === 'player' ? trDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}
const isBoss = (u: UnitState) => unitById.get(u.defId)?.tags.includes('boss') ?? false;

/* ── 말뚝 울타리 ── */
export const FENCE_MAX = 4;
export const FENCE_SLOW = 0.35;
export const FENCE_GUARD = 0.15;
const FENCE_KEY = 'trFence';

/** 말뚝 곁의 적: 느려진다 (보스는 절반) */
export function fenceSlow(s: BattleState, e: UnitState, hold: number): void {
  if (e.stats.moveSpeed <= 0) return;
  const f = 1 - FENCE_SLOW * (isBoss(e) ? 0.5 : 1);
  if (!(s.time < e.slowUntil && e.slowFactor <= f)) { e.slowFactor = f; e.slowUntil = s.time + hold; }
}

/** 말뚝 둘레의 내 병력: 받는 피해가 준다 (10틱마다 0.5초씩 이어 건다) */
export function fenceGuard(s: BattleState, stakes: UnitState[], radius: number): void {
  if (Math.round(s.time * 30) % 10 !== 0) return;
  for (const u of s.units) {
    if (u.side !== 'player' || u.hp <= 0 || u.controller === 'defense' || u.controller === 'enemyAI') continue;
    if (!stakes.some((k) => dist2(k.pos, u.pos) <= (radius + u.radius) ** 2)) continue;
    keyedBuff(s, u, FENCE_KEY, 0.5, [{ stat: 'damageTaken', op: 'mul', value: -FENCE_GUARD }]);
  }
}

/* ── 사냥감 몰이 ── */
export const PREY_TAKEN = 0.15;
/** 사냥감에게 달려드는 내 병력의 거리 (자기 사거리 + 이만큼) */
export const PREY_CALL = 320;
const PREY_KEY = 'trPrey';

/** 매 틱: 사냥감을 정하고, 곁의 병력을 몰아 보내고, 쓰러지면 집중을 넘긴다 */
function updatePrey(s: BattleState, who: MechanicOwner): void {
  const st = mstate(s, who);
  const hero = s.units.find((u) => u.defId === HERO && u.controller === who && u.hp > 0);
  if (!hero) { st.trPrey = undefined; return; }
  // 노리던 적이 쓰러졌다: 집중을 다음 적에게 넘긴다
  if (hero.focusUid !== undefined) {
    const f = s.units.find((u) => u.uid === hero.focusUid);
    if (!f || f.hp <= 0) {
      if ((hero.focusHits ?? 0) > 0) { hero.trCarry = hero.focusHits; tally(s, 'carry'); }
      hero.focusUid = undefined; hero.focusHits = 0;
    }
  }
  const prey = hero.focusUid !== undefined && (hero.focusHits ?? 0) >= 1 ? s.units.find((u) => u.uid === hero.focusUid && u.hp > 0 && u.side === 'enemy') : undefined;
  if (!prey) { st.trPrey = undefined; return; }
  if (st.trPrey !== prey.uid) { st.trPrey = prey.uid; tally(s, 'prey'); emit(s, 'ring', prey.pos, ECHO, { life: 0.6, size: prey.radius * 4 }); }
  addTakenBuff(s, prey, PREY_KEY, 0.4, PREY_TAKEN);
  if (Math.round(s.time * 30) % 15 === 0) emit(s, 'ring', prey.pos, BONE, { life: 0.45, size: prey.radius * 2.8 });
  if (Math.round(s.time * 30) % 8 !== 0) return;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || !TROOPS.has(u.defId) || u.trDen !== undefined) continue;
    if (dist2(u.pos, prey.pos) > (u.stats.attackRange + PREY_CALL) ** 2) continue;
    if (u.targetUid !== prey.uid) emit(s, 'spark', u.pos, ECHO, { count: 2, speed: 50, life: 0.3, size: 1.8 });
    u.targetUid = prey.uid; u.targetPointId = null; u.retargetAt = s.time + 0.5;
  }
}

/** combat.focusMul: 넘겨받은 집중이 있으면 그 겹에서 잇는다 (한 번 쓰고 지운다) */
export function takeCarry(u: UnitState): number | undefined {
  const c = u.trCarry;
  u.trCarry = undefined;
  return c;
}

/* ── 짐승 굴 ── */
export const DEN_UNIT = 'tr_beast';
export const DEN_RESPAWN = 14;

/** 매 틱: 말뚝마다 사냥짐승 하나를 내보내고 말뚝 곁에 묶어 둔다 */
function updateDens(s: BattleState, stakes: UnitState[], who: MechanicOwner): void {
  const live = new Set(stakes.map((k) => k.uid));
  for (const b of s.units) {
    if (b.trDen === undefined || b.hp <= 0 || b.controller !== who) continue;
    const k = stakes.find((x) => x.uid === b.trDen);
    if (!k || !live.has(k.uid)) { b.expireAt = s.time; emit(s, 'ring', b.pos, ECHO, { life: 0.5, size: b.radius * 3 }); continue; }
    // 말뚝 곁을 지킨다 (다른 명령은 받지 않는다)
    if (b.order.type !== 'idle') { b.order = { type: 'idle' }; b.chaseUid = null; }
    b.post = { x: k.pos.x, y: k.pos.y };
  }
  for (const k of stakes) {
    const b = k.trBeast !== undefined ? s.units.find((x) => x.uid === k.trBeast && x.hp > 0) : undefined;
    if (b) continue;
    if (k.trBeast !== undefined) { k.trBeast = undefined; k.trDenAt = s.time + DEN_RESPAWN; continue; }
    if (s.time < (k.trDenAt ?? 0)) continue;
    const a = k.uid * 2.399;
    const nb = spawnUnit(s, DEN_UNIT, 'player', who, { x: k.pos.x + Math.cos(a) * 26, y: k.pos.y + Math.sin(a) * 26 }, { type: 'idle' });
    if (!nb) continue;
    nb.trDen = k.uid; nb.post = { x: k.pos.x, y: k.pos.y };
    k.trBeast = nb.uid;
    emit(s, 'debris', nb.pos, '#6a5a44', { count: 8, speed: 90, life: 0.6, size: 2.6 });
    emit(s, 'ring', k.pos, ECHO, { life: 0.7, size: 70 });
    tally(s, 'den');
  }
}

/** 매 틱 (울림 말뚝 장치에서): 교리별 처리 */
export function updateTeresDoc(s: BattleState, stakes: UnitState[], who: MechanicOwner): void {
  const d = trDocOf(s, who);
  if (d === 'prey') updatePrey(s, who);
  else if (d === 'den') updateDens(s, stakes, who);
}
