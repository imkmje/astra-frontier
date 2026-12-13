/**
 * 훈장 등급 (4.69): 레벨 20 · 숙련 30점을 다 채운 뒤에도 쌓이는 경험치로 오르는 겉모습 보상.
 * 힘(수치)은 주지 않는다. 초상 테두리 색과 칭호만 바뀐다.
 * 기준점 = 숙련 점수가 최대가 되는 경험치. 거기서 더 쌓인 경험치로 등급을 매긴다.
 */
import type { ProgressionDef } from '../engine/types';
import { MASTERY_EXP_PER_POINT, MASTERY_MAX_POINTS } from './mastery';

export interface MedalTier { id: string; name: string; /** 숙련 최대 뒤 더 쌓아야 하는 경험치 (누적) */ need: number; color: string }

export const MEDAL_TIERS: MedalTier[] = [
  { id: 'bronze', name: '동 훈장', need: 3000, color: '#d79a6a' },
  { id: 'silver', name: '은 훈장', need: 10000, color: '#cfd9e4' },
  { id: 'gold', name: '금 훈장', need: 25000, color: '#ffd166' },
  { id: 'platinum', name: '백금 훈장', need: 50000, color: '#a8f0ff' },
  { id: 'star', name: '별 훈장', need: 100000, color: '#fff6d8' },
];

/** 훈장 경험치가 쌓이기 시작하는 지점 (= 숙련 점수 최대) */
export function medalStart(progression: ProgressionDef): number {
  const cap = progression.expToReachLevel[progression.maxCommanderLevel] ?? Infinity;
  return cap + MASTERY_MAX_POINTS * MASTERY_EXP_PER_POINT;
}

export interface MedalState {
  /** 숙련 최대에 닿아 훈장을 모으는 중인가 */
  open: boolean;
  /** 받은 등급 (없으면 null) */
  tier: MedalTier | null;
  /** 다음 등급 (마지막이면 null) */
  next: MedalTier | null;
  /** 숙련 최대 뒤 쌓인 경험치 */
  earned: number;
  /** 다음 등급까지 남은 경험치 (마지막이면 0) */
  toNext: number;
  /** 지금 등급에서 다음 등급까지의 진행 0~1 (마지막이면 1) */
  ratio: number;
}

export function medalOf(exp: number, progression: ProgressionDef): MedalState {
  const start = medalStart(progression);
  const open = Number.isFinite(exp) && exp >= start;
  const earned = open ? Math.floor(exp - start) : 0;
  let idx = -1;
  for (let i = 0; i < MEDAL_TIERS.length; i++) if (earned >= MEDAL_TIERS[i].need) idx = i;
  const tier = idx >= 0 ? MEDAL_TIERS[idx] : null;
  const next = MEDAL_TIERS[idx + 1] ?? null;
  const from = tier?.need ?? 0;
  return {
    open, tier, next, earned,
    toNext: next ? next.need - earned : 0,
    ratio: next ? Math.max(0, Math.min(1, (earned - from) / (next.need - from))) : 1,
  };
}

/** 전투 하나 전후로 새로 받은 훈장 (없으면 빈 배열) */
export function medalsGained(before: number, after: number, progression: ProgressionDef): MedalTier[] {
  const b = medalOf(before, progression).earned, a = medalOf(after, progression).earned;
  return MEDAL_TIERS.filter((t) => b < t.need && a >= t.need);
}
