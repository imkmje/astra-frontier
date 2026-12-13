/**
 * 4.81 사령관 출격 훈장: 한 사령관을 주력으로 작전을 여러 번 이기면(10·30·60승) 훈장과 개척 데이터를 받는다.
 * 그 사령관의 도전 과제 넷을 모두 이루면 「도전 훈장」도 함께 받는다.
 * 숙련 훈장(medals.ts, 경험치 기준)과는 따로 센다.
 */
import type { Id } from '../engine/types';

export interface ServiceMedal { id: Id; name: string; wins: number; data: number; color: string }
export const SERVICE_MEDALS: ServiceMedal[] = [
  { id: 'svc_bronze', name: '동 출격 훈장', wins: 10, data: 300, color: '#c98a52' },
  { id: 'svc_silver', name: '은 출격 훈장', wins: 30, data: 800, color: '#cfd6de' },
  { id: 'svc_gold', name: '금 출격 훈장', wins: 60, data: 1500, color: '#ffd36b' },
];
export const CHALLENGE_MEDAL = { id: 'svc_challenge', name: '도전 훈장', data: 500, color: '#8ee05a' };

/** 승리 수로 이미 받은 출격 훈장들 */
export const serviceMedalsAt = (wins: number) => SERVICE_MEDALS.filter((m) => wins >= m.wins);
/** 다음 출격 훈장 (없으면 undefined) */
export const nextServiceMedal = (wins: number) => SERVICE_MEDALS.find((m) => wins < m.wins);
/** 승리 수가 before → after 로 늘며 새로 받은 훈장 */
export const serviceMedalsGained = (before: number, after: number) => SERVICE_MEDALS.filter((m) => before < m.wins && after >= m.wins);

export type ServiceAward = { commanderId: Id; name: string; data: number };
export const awardText = (a: ServiceAward, cmdName: string) => `${cmdName} ${a.name} +${a.data}`;
