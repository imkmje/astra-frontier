/**
 * 표적 지휘관 (4.77): 주력 사령관이 20레벨이면 적이 그 사령관을 알아보고 더 많은 병력을 보낸다.
 * - 고른 난이도 위에 덧붙는다. 출격 준비 화면에서 끌 수 있다(끄면 추가 보상 없음).
 * - 첫 작전(튜토리얼)에는 걸리지 않는다.
 * - 공세 규모 +35%, 공세 간격 -15%, 적 체력 +15% (보스는 +25%),
 *   공세마다 그 공세에서 가장 단단한 병종이 「정예」로 1기 더 (12기 넘는 공세는 2기). 정예는 체력 +50%, 공격력 +20%.
 * - 보상 +30%. 이기면 그 사령관의 「표적 승리」가 하나 쌓인다.
 */
import { APEX_LEVEL } from './levelsBeyond';
import type { MissionDef, StatModifier } from '../engine/types';

export const MARKED_NAME = '표적 지휘관';
export const MARKED_LEVEL = APEX_LEVEL;
export const MARKED_WAVE_COUNT = 1.35;
export const MARKED_WAVE_TIME = 0.85;
export const MARKED_HP = 0.15;
/** (4.82) 표적 지휘관: 공세가 겹쳐 한꺼번에 몰려오지 않도록, 앞 공세가 시작된 뒤 이만큼(초)은 다음 공세가 기다린다 */
export const MARKED_WAVE_GAP = 20;
/** 보스는 체력 +15% 위에 이만큼 더 곱해 약 +25% */
export const MARKED_BOSS_HP = 0.087;
export const MARKED_REWARD_MUL = 1.3;
/** 정예: 체력·공격력 배율 */
export const ELITE_HP = 0.5;
export const ELITE_DAMAGE = 0.2;
/** 공세 병력이 이보다 많으면 정예 2기 */
export const ELITE_TWO_AT = 12;

export const MARKED_OFF_KEY = 'astra-frontier.markedOff';

/** 이 작전·레벨에서 표적 지휘관이 걸릴 수 있나 (끄기 스위치는 따로) */
export function markedEligible(level: number, m: Pick<MissionDef, 'order'>): boolean {
  return level >= MARKED_LEVEL && m.order !== 1;
}

export function readMarkedOff(): boolean {
  try { return localStorage.getItem(MARKED_OFF_KEY) === '1'; } catch { return false; }
}
export function writeMarkedOff(off: boolean): void {
  try { if (off) localStorage.setItem(MARKED_OFF_KEY, '1'); else localStorage.removeItem(MARKED_OFF_KEY); } catch { /* 무시 */ }
}

/** 적에게 거는 수정자 */
export function markedEnemyMods(): StatModifier[] {
  return [
    { stat: 'maxHp', op: 'mul', value: MARKED_HP },
    { stat: 'maxHp', op: 'mul', value: MARKED_BOSS_HP, filter: { tagsAny: ['boss'] } },
  ];
}

/** 공세 배율: 다른 배율(작전 변수)과 곱한다 */
export function markedWaveMods(base?: { count?: number; time?: number }): { count: number; time: number } {
  return { count: (base?.count ?? 1) * MARKED_WAVE_COUNT, time: (base?.time ?? 1) * MARKED_WAVE_TIME };
}

/** 출격 화면 설명 */
export const MARKED_TEXT = `적이 이 사령관을 알아보고 병력을 더 보냅니다. 공세 규모 +${Math.round((MARKED_WAVE_COUNT - 1) * 100)}%, 공세 간격 -${Math.round((1 - MARKED_WAVE_TIME) * 100)}%, 적 체력 +${Math.round(MARKED_HP * 100)}%(보스 +25%), 공세마다 정예 병력이 따라옵니다(공세끼리는 ${MARKED_WAVE_GAP}초 이상 떨어져 옵니다). 보상 +${Math.round((MARKED_REWARD_MUL - 1) * 100)}%.`;
