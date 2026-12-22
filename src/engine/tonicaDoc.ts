/**
 * 토니카 교리 (플레이어 주력만, AI 아군 토니카는 기본 패시브 「앙코르」).
 * 기본 패시브는 전역 수정자(tempoEncore)뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 박자가 하는 일을 바꾼다 (tempo.ts 가 부른다).
 * - 자장가 (tn_docChorus): 강박이 다음 공격을 세게 하지 않는다(공격 모양만 남는다). 그 대신 강박마다 토니카 병력 곁(LULL_RADIUS)의 적이
 *   LULL_SEC 초 동안 이동·공격 속도 -LULL_SLOW(보스 절반), 내 병력은 최대 체력 LULL_HEAL 만큼 회복.
 * - 점점 빠르게 (tn_docAccent): 악장 바꾸기가 없다(알레그로 고정). 강박마다 토니카 병력이 한 마디 안에 공격했으면 한 겹 쌓인다
 *   (내 병력 공격 속도 +PACE_ATK, 이동 속도 +PACE_MOVE, 최대 PACE_MAX 겹). 한 마디 동안 아무도 공격하지 않으면 모두 풀린다.
 * - 박수갈채 (tn_docForte): 포르티시모 막대가 시간으로 차지 않는다. 적을 쓰러뜨릴 때마다 CLAP_KILL(중장갑 CLAP_HEAVY, 보스 CLAP_BOSS) 찬다.
 *   다 차면 저절로 울리고 CLAP_BEATS 박 동안 이어진다.
 */
import { unitById } from '../data/registry';
import { dist2 } from './combat';
import { emit } from './fx';
import { dazzleUnit } from './mirror';
import { mstate } from './mechanics';
import { refreshUnitStats } from './stats';
import { BAR, BEAT_SEC, NOTE_GOLD, TEMPO_PALE, TEMPO_TEAL, fortissimoReady, playFortissimo, tempoMech, tonicaUnits } from './tempo';
import type { BattleState, MechanicOwner, UnitState, Vec2 } from './types';

export const DOC_LULL = 'tn_docChorus';
export const DOC_PACE = 'tn_docAccent';
export const DOC_CLAP = 'tn_docForte';

export type TnDoc = 'lull' | 'pace' | 'clap';
const DOC_OF: Record<string, TnDoc> = { tn_docChorus: 'lull', tn_docAccent: 'pace', tn_docForte: 'clap' };
/** 지금 끼운 토니카 교리 (주력이 토니카가 아니거나 기본 패시브면 null) */
export function tnDoctrine(s: BattleState): TnDoc | null {
  return s.loadout.mainCommanderId === 'tonica' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const tnDocOf = (s: BattleState, who: MechanicOwner): TnDoc | null => (who === 'player' ? tnDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

const isStructure = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('structure');

/* ── 자장가 ── */
/** 강박 배율 (모양만 바뀌고 세지지는 않게, 1 보다 아주 조금 크게) */
export const LULL_ACCENT = 1.001;
export const LULL_RADIUS = 190;
export const LULL_SEC = 1.5;
export const LULL_SLOW = 0.3;
export const LULL_HEAL = 0.02;
export const LULL_KEY = 'tnLull';

/** 강박 한 번: 토니카 병력 곁의 적을 재우고 내 병력을 달랜다. 돌려주는 값 = 걸린 적 수 */
export function lullabyBeat(s: BattleState, who: MechanicOwner): number {
  const mine = tonicaUnits(s, who);
  if (!mine.length) return 0;
  let n = 0;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld || isStructure(e)) continue;
    if (!mine.some((u) => dist2(u.pos, e.pos) <= (LULL_RADIUS + e.radius) ** 2)) continue;
    dazzleUnit(s, e, LULL_SEC, LULL_SLOW, LULL_KEY);
    // 잠든 적 머리 위로 옅은 음표 빛이 천천히 떠오른다 (많으면 열둘까지만)
    if (n < 12) emit(s, 'spark', { x: e.pos.x, y: e.pos.y - e.radius }, TEMPO_PALE, { count: 2, speed: 22, life: 1.2, size: 2.6, dir: -Math.PI / 2, spread: 0.5 });
    n++;
  }
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || isStructure(u) || u.hp >= u.stats.maxHp) continue;
    u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * LULL_HEAL);
  }
  // 그림: 무리마다 잔잔한 고리 하나 (서로 가까운 병력은 한 고리로)
  const shown: Vec2[] = [];
  for (const u of mine) {
    if (shown.some((p) => dist2(p, u.pos) < (LULL_RADIUS * 0.6) ** 2)) continue;
    shown.push(u.pos);
    emit(s, 'ring', u.pos, TEMPO_PALE, { life: 1.1, size: LULL_RADIUS * 2 });
    emit(s, 'spark', u.pos, TEMPO_TEAL, { count: 3, speed: 30, life: 0.9, size: 2.2, dir: -Math.PI / 2, spread: 0.8 });
    if (shown.length >= 6) break;
  }
  tally(s, 'lull', n);
  return n;
}

/** 자장가가 걸린 적인가 (시험·그림용) */
export const lulled = (s: BattleState, u: UnitState): boolean => u.buffs.some((b) => b.key === LULL_KEY && b.until > s.time);

/* ── 점점 빠르게 ── */
export const PACE_ATK = 0.04;
export const PACE_MOVE = 0.03;
export const PACE_MAX = 5;
export const PACE_KEY = 'tnPace';

/** 지금 쌓인 겹 */
export const paceOf = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).tnPace ?? 0;

/** 강박 한 번: 한 마디 안에 공격한 토니카 병력이 있으면 한 겹, 없으면 모두 풀림 */
export function paceBeat(s: BattleState, who: MechanicOwner): number {
  const st = mstate(s, who);
  const bar = BEAT_SEC * BAR + 0.05;
  const busy = tonicaUnits(s, who).some((u) => u.firedAt !== undefined && s.time - u.firedAt <= bar);
  const before = st.tnPace ?? 0;
  const n = busy ? Math.min(PACE_MAX, before + 1) : 0;
  st.tnPace = n;
  if (n > before) {
    tally(s, 'pace');
    const shown: Vec2[] = [];
    for (const u of tonicaUnits(s, who)) {
      if (shown.some((p) => dist2(p, u.pos) < 120 * 120)) continue;
      shown.push(u.pos);
      emit(s, 'ring', u.pos, NOTE_GOLD, { life: 0.4, size: 40 + n * 12 });
      if (shown.length >= 8) break;
    }
  }
  return n;
}

/** 박마다 (악장 강화처럼): 쌓인 겹만큼 내 병력에 건다 */
export function applyPace(s: BattleState, who: MechanicOwner): void {
  const n = paceOf(s, who);
  const until = s.time + BEAT_SEC + 0.35;
  const atk = -(1 - 1 / (1 + PACE_ATK * n));
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || isStructure(u)) continue;
    const b = u.buffs.find((x) => x.key === PACE_KEY);
    if (!n) {
      if (b) { u.buffs = u.buffs.filter((x) => x !== b); const def = unitById.get(u.defId); if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time); }
      continue;
    }
    if (b && b.modifiers[0].value === atk) { b.until = Math.max(b.until, until); continue; }
    const mods = [{ stat: 'attackCooldown' as const, op: 'mul' as const, value: atk }, { stat: 'moveSpeed' as const, op: 'mul' as const, value: PACE_MOVE * n }];
    if (b) { b.modifiers = mods; b.until = Math.max(b.until, until); } else u.buffs.push({ key: PACE_KEY, until, modifiers: mods });
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
}

/* ── 박수갈채 ── */
export const CLAP_KILL = 0.03;
export const CLAP_HEAVY = 0.06;
export const CLAP_BOSS = 0.3;
export const CLAP_BEATS = 16;

/** 적이 쓰러졌다 (combat.onUnitKilled): 포르티시모 막대가 찬다 (울리는 중엔 차지 않는다) */
export function clapOnKill(s: BattleState, dead: UnitState): void {
  if (dead.side !== 'enemy' || tnDoctrine(s) !== 'clap' || !tempoMech(s, 'player')) return;
  const st = mstate(s, 'player');
  if (st.tempoFfLeft ?? 0) return;
  const tags = unitById.get(dead.defId)?.tags ?? [];
  const k = tags.includes('boss') ? CLAP_BOSS : tags.includes('heavy') ? CLAP_HEAVY : CLAP_KILL;
  st.tempoFf = Math.min(1, (st.tempoFf ?? 0) + k);
  emit(s, 'spark', dead.pos, NOTE_GOLD, { count: 2, speed: 50, life: 0.5, size: 2, dir: -Math.PI / 2, spread: 0.6 });
}

/** 매 틱 (updateTempo): 다 차면 저절로 울린다 */
export function clapAuto(s: BattleState, who: MechanicOwner): void {
  if (!fortissimoReady(s, who)) return;
  // 곁에 맞을 적이 있을 때만 울린다 (빈 들판에서 저절로 울려 버리지 않게)
  const r = tempoMech(s, who)?.fortissimo.radius ?? 0;
  const mine = tonicaUnits(s, who);
  if (!s.units.some((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld && mine.some((u) => dist2(u.pos, e.pos) <= (r + e.radius) ** 2))) return;
  if (!playFortissimo(s, who).ok) return;
  for (const u of tonicaUnits(s, who).slice(0, 10)) emit(s, 'spark', u.pos, NOTE_GOLD, { count: 5, speed: 90, life: 0.7, size: 2.4, dir: -Math.PI / 2, spread: 1.2 });
  tally(s, 'clap');
}
