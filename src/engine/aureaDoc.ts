/**
 * 아우레아 교리 (플레이어 주력만, AI 아군 아우레아는 기본 패시브 「공정한 무게」).
 * 기본 패시브는 수정자(최대 체력 +6%)뿐이라 교리를 끼우면 저절로 꺼진다. 규칙 본체는 engine/aurea.ts (천칭 곁에서 갈라 넣는다).
 * - 짐 나눠 지기 (au_docLedger): 내 병력(수호기 빼고)이 받는 피해의 SHARE_PART 를 곁(SHARE_R)의 가장 가까운 저울추 수호기가
 *   대신 받는다 (그 수호기 체력이 SHARE_MIN 넘을 때만). 대신 받은 피해는 왼쪽 접시에 한 번 더 쌓인다. 빛의 서기의 곁 회복은 없다.
 * - 빚 받아 내기 (au_docMercy): 왼쪽 접시를 비우면 회복·보호막 대신, 접시가 차는 동안 내 병력을 친 적(빚진 적)에게
 *   접시 무게 × DEBT_MUL 을 빚진 만큼 나눠 빛으로 돌려준다 (한 적에게 빚의 DEBT_EACH 배까지, 보스는 bossMul 배).
 * - 무게 싣기 (au_docVerdict): 접시를 비울 수 없다. 그 대신 찬 만큼 내 병력에 실린다 —
 *   오른쪽이 가득이면 공격력 +LOAD_ATK, 왼쪽이 가득이면 받는 피해 -LOAD_GUARD. 접시는 초마다 LOAD_DRAIN 씩 빠진다. 정산은 그대로 쓸 수 있다.
 */
import type { BattleState, MechanicOwner } from './types';

export type AuDoc = 'share' | 'debt' | 'load';
const AU_DOC_OF: Record<string, AuDoc> = { au_docLedger: 'share', au_docMercy: 'debt', au_docVerdict: 'load' };

/** 지금 끼운 아우레아 교리 (주력이 아우레아가 아니거나 기본 패시브면 null) */
export function auDoctrine(s: BattleState): AuDoc | null {
  return s.loadout.mainCommanderId === 'aurea' ? AU_DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const auDocOf = (s: BattleState, who: MechanicOwner): AuDoc | null => (who === 'player' ? auDoctrine(s) : null);

export function auTally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* 짐 나눠 지기 */
export const SHARE_R = 170;
export const SHARE_PART = 0.3;
export const SHARE_MIN = 0.4;
/* 빚 받아 내기 */
export const DEBT_MUL = 1.1;
export const DEBT_EACH = 1.75;
/** 빛줄기를 그리는 빚진 적 수 (나머지는 작은 불똥만) */
export const DEBT_RAYS = 10;
/* 무게 싣기 */
export const LOAD_ATK = 0.3;
export const LOAD_GUARD = 0.25;
export const LOAD_DRAIN = 0.04;
export const LOAD_KEY = 'auLoad';
/** 실린 무게를 몇 단계로 끊어 거는가 (단계가 바뀔 때만 수치를 다시 셈) */
export const LOAD_STEPS = 10;
