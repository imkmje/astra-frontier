/**
 * 5.8 승천: 엑스마키나처럼 '승천하는' 사령관은 20레벨(만렙) 뒤에도 쌓인 경험치로 승천 레벨이 끝없이 오른다.
 *  - 승천 1 = 만렙 경험치를 넘긴 경험치 ASC_EXP_PER 마다 1. 위쪽 한계 없음.
 *  - 승천 1마다 영웅의 최대 체력·공격력이 똑같이 perLevel 씩 오른다 (곱하지 않고 더해서: 승천 10 = +20%).
 *  - 승천 5마다 칭호가 바뀌고 머리 위 후광 고리가 하나씩 는다 (고리는 4개까지).
 * 숙련 점수(20레벨 뒤 500 경험치마다 1점, 30점까지)와 따로 쌓인다.
 */
import type { ProgressionDef, StatModifier } from '../engine/types';

export interface AscensionDef { heroId: string; perLevel: number; titles: string[] }

export const ASC_EXP_PER = 1000;

export const ASCENDING: Record<string, AscensionDef> = {
  exmachina: {
    heroId: 'exm_hero',
    perLevel: 0.02,
    // 승천 0~4, 5~9, 10~14, 15~19, 20~24, 25 이상
    titles: ['집행자', '빛의 집행자', '심판의 집행자', '성소의 대집행자', '천상의 대심판자', '창세의 화신'],
  },
};

export const ascends = (commanderId: string | undefined): boolean => !!commanderId && commanderId in ASCENDING;

/** 경험치 → 승천 레벨 (승천하지 않는 사령관은 0) */
export function ascensionOf(commanderId: string | undefined, exp: number, progression: ProgressionDef): number {
  if (!ascends(commanderId)) return 0;
  const cap = progression.expToReachLevel[progression.maxCommanderLevel] ?? Infinity;
  if (!(exp >= cap)) return 0;
  return Math.floor((exp - cap) / ASC_EXP_PER);
}

/** 다음 승천까지 남은 경험치 (만렙 전이면 만렙까지) */
export function expToNextAscension(exp: number, progression: ProgressionDef): number {
  const cap = progression.expToReachLevel[progression.maxCommanderLevel] ?? 0;
  if (exp < cap) return cap - exp;
  return ASC_EXP_PER - ((exp - cap) % ASC_EXP_PER);
}

/** 승천 칭호 */
export function ascensionTitle(commanderId: string, n: number): string {
  const t = ASCENDING[commanderId]?.titles ?? [];
  return t[Math.min(t.length - 1, Math.floor(Math.max(0, n) / 5))] ?? '';
}

/** 후광 고리 수 (승천 5마다 하나, 4개까지) */
export const ascensionRings = (n: number): number => Math.min(4, Math.floor(Math.max(0, n) / 5));

/** 전투에 붙일 수정자: 영웅 최대 체력·공격력 +perLevel×n */
export function ascensionModifiers(commanderId: string | undefined, n: number | undefined): StatModifier[] {
  const a = commanderId ? ASCENDING[commanderId] : undefined;
  if (!a || !n || n <= 0) return [];
  const v = a.perLevel * Math.floor(n);
  const filter = { unitIds: [a.heroId] };
  return [{ stat: 'maxHp', op: 'mul', value: v, filter }, { stat: 'attackDamage', op: 'mul', value: v, filter }];
}
