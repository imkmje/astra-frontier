/**
 * 카논 교리 (플레이어 주력만, AI 아군 카논은 기본 패시브 「기록 보존」).
 * 기본 패시브는 수정자(verdictRecord)뿐이라 교리를 끼우면 저절로 꺼진다. 판결 규칙 본체는 engine/verdict.ts 에서 갈라 넣는다.
 * - 접근 금지 (cn_docSevere): 판결이 기입된 적은 그동안 HOLD_SLOW 느려지고 공격력 -HOLD_WEAK (보스는 절반).
 *   그 대신 판결이 내려질 때 잃는 체력이 HOLD_LESS 줄어든다 (보스는 절반만큼).
 * - 공범 처벌 (cn_docSwift): 판결이 내려질 때 곁(ACC_R)의 다른 적도 같은 판결의 ACC_PART 를 받는다 (증거 몫 빼고).
 *   충전이 느려지는 것은 데이터 수정자 (mechCharge).
 * - 즉결 심판 (cn_docEvidence): 판결을 손으로 기입하지 않는다(충전이 모이지 않음). 증거가 AUTO_STACKS 겹 쌓인 적에게
 *   AUTO_GAP 초마다 하나씩 저절로 판결이 기입된다 (한 번에 AUTO_MAX 개, AUTO_SEC 초, 잃는 체력 AUTO_PCT · 보스 AUTO_BOSS, 증거 몫 없음).
 */
import { unitById } from '../data/registry';
import { dist2 } from './combat';
import { keyedBuff } from './fear';
import { emit } from './fx';
import type { BattleState, MechanicOwner, UnitState, VerdictMark } from './types';

export type CnDoc = 'hold' | 'accomplice' | 'auto';
const CN_DOC_OF: Record<string, CnDoc> = { cn_docSevere: 'hold', cn_docSwift: 'accomplice', cn_docEvidence: 'auto' };

/** 지금 끼운 카논 교리 (주력이 카논이 아니거나 기본 패시브면 null) */
export function cnDoctrine(s: BattleState): CnDoc | null {
  return s.loadout.mainCommanderId === 'canon' ? CN_DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const cnDocOf = (s: BattleState, who: MechanicOwner): CnDoc | null => (who === 'player' ? cnDoctrine(s) : null);

export function cnTally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

const isBoss = (u: UnitState) => !!unitById.get(u.defId)?.tags.includes('boss');

/* ── 접근 금지 ── */
export const HOLD_SLOW = 0.4;
export const HOLD_WEAK = 0.3;
export const HOLD_LESS = 0.1;
const HOLD_KEY = 'cnHold';
const HOLD_COLOR = '#cfe6ff';

/** 0.25초마다 (verdict.updateVerdicts): 접근 금지 판결이 걸린 적을 붙잡아 둔다 (옮겨 간 판결도 그대로) */
export function holdMarked(s: BattleState, marks: VerdictMark[]): void {
  for (const mk of marks) {
    if (!mk.hold) continue;
    const u = s.units.find((x) => x.uid === mk.uid);
    if (!u || u.hp <= 0) continue;
    const k = isBoss(u) ? 0.5 : 1;
    keyedBuff(s, u, HOLD_KEY, Math.max(0.3, Math.min(0.5, mk.until - s.time)), [
      { stat: 'moveSpeed', op: 'mul', value: -HOLD_SLOW * k }, { stat: 'attackDamage', op: 'mul', value: -HOLD_WEAK * k },
    ]);
    // 발목에 빛의 고리가 감긴다
    if (Math.floor(s.time * 4) % 3 === 0) emit(s, 'ring', u.pos, HOLD_COLOR, { life: 0.35, size: u.radius * 2.2 });
  }
}

/* ── 공범 처벌 ── */
export const ACC_R = 160;
export const ACC_PART = 0.5;

/** 판결이 내려진 적 곁의 다른 적 (시설·틈 속 제외) */
export function accomplices(s: BattleState, u: UnitState): UnitState[] {
  return s.units.filter((e) => e !== u && e.side === 'enemy' && e.hp > 0 && !e.riftHeld
    && !unitById.get(e.defId)?.tags.includes('structure') && dist2(e.pos, u.pos) <= (ACC_R + e.radius) ** 2);
}

/* ── 즉결 심판 ── */
export const AUTO_STACKS = 5;
export const AUTO_MAX = 2;
/** 저절로 쓰는 판결 사이 간격(초) */
export const AUTO_GAP = 8;
export const AUTO_SEC = 6;
export const AUTO_PCT = 0.15;
export const AUTO_BOSS = 0.07;
