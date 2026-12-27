/** 난이도: 적의 체력·공격력과 보상 배율. 브리핑 화면에서 고른다 */
import type { Difficulty, StatModifier, UnitDef, UnitRole } from './types';

export interface DifficultyDef {
  id: Difficulty;
  label: string;
  description: string;
  enemyHp: number;      // mul (0.3 = +30%)
  enemyDamage: number;  // mul
  rewardMul: number;
  /** 적 장갑 더하기 (4.27 매우 어려움) */
  enemyArmor?: number;
}

export const DIFFICULTIES: DifficultyDef[] = [
  { id: 'easy', label: '쉬움', description: '적 체력 -25%, 공격력 -20%. 보상 75%', enemyHp: -0.25, enemyDamage: -0.2, rewardMul: 0.75 },
  { id: 'normal', label: '보통', description: '기본 난이도. 보상 100%', enemyHp: 0, enemyDamage: 0, rewardMul: 1 },
  { id: 'hard', label: '어려움', description: '적 체력 +30%, 공격력 +20%. 보상 140%', enemyHp: 0.3, enemyDamage: 0.2, rewardMul: 1.4 },
  { id: 'veryHard', label: '매우 어려움', description: '적 체력 +70%, 공격력 +40%, 장갑 +1. 모든 공세가 우회·집결·약한 곳 노리기 수법을 씁니다. 보상 200%',
    enemyHp: 0.7, enemyDamage: 0.4, enemyArmor: 1, rewardMul: 2 },
  { id: 'extreme', label: '극한', description: '적 체력 +180%, 공격력 +70%, 장갑 +2. 모든 공세가 우회·집결·약한 곳 노리기 수법을 씁니다. 다 키운 부대를 위한 난이도입니다. 보상 250%',
    enemyHp: 1.8, enemyDamage: 0.7, enemyArmor: 2, rewardMul: 2.5 },
];

/** 저장된 값이 아는 난이도인가 */
export const isDifficulty = (v: unknown): v is Difficulty => DIFFICULTIES.some((d) => d.id === v);
/** 둘 중 높은 난이도 (없으면 있는 쪽) */
export const higherDifficulty = (a: Difficulty | undefined, b: Difficulty | undefined): Difficulty | undefined => (!a ? b : !b ? a : atLeast(a, b) ? a : b);
/** 이 난이도 이상인가 (업적·적 수법) */
export const atLeast = (d: Difficulty | undefined, min: Difficulty): boolean =>
  DIFFICULTIES.findIndex((x) => x.id === d) >= DIFFICULTIES.findIndex((x) => x.id === min);

export const difficultyOf = (id: Difficulty | undefined): DifficultyDef =>
  DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[1];

/** 한 단계 옆 난이도. 끝이면 없다 */
export function stepDifficulty(id: Difficulty, step: 1 | -1): DifficultyDef | undefined {
  return DIFFICULTIES[DIFFICULTIES.findIndex((d) => d.id === id) + step];
}

export const TOO_EASY_BASE = 0.9, SUGGEST_AFTER_CLEARS = 3;
/**
 * 5.131 결과 화면의 난이도 권하기. 이겼는데 전투 내내 기지가 거의 다치지 않았으면 한 단계 위, 졌으면 한 단계 아래를 권한다.
 * 첫 작전들은 누구에게나 쉬우므로 몇 작전 깬 뒤부터 올리기를 권한다.
 */
export function suggestDifficulty(x: { outcome: 'victory' | 'defeat' | 'retreat'; difficulty: Difficulty; lowestBase: number; cleared: number }): { to: DifficultyDef; up: boolean } | undefined {
  if (x.outcome === 'retreat') return undefined;
  const up = x.outcome === 'victory';
  if (up && (x.lowestBase < TOO_EASY_BASE || x.cleared < SUGGEST_AFTER_CLEARS)) return undefined;
  const to = stepDifficulty(x.difficulty, up ? 1 : -1);
  return to && { to, up };
}

/** 적 진영에 거는 수정자 */
export function enemyDifficultyMods(id: Difficulty): StatModifier[] {
  const d = difficultyOf(id);
  const out: StatModifier[] = [];
  if (d.enemyHp) out.push({ stat: 'maxHp', op: 'mul', value: d.enemyHp });
  if (d.enemyDamage) out.push({ stat: 'attackDamage', op: 'mul', value: d.enemyDamage });
  if (d.enemyArmor) out.push({ stat: 'armor', op: 'add', value: d.enemyArmor });
  return out;
}

/** (4.21.1) 작전마다 정한 적 강화 */
export function missionBoostMods(m: { enemyBoost?: { hp?: number; damage?: number } }, scale = 1): StatModifier[] {
  const out: StatModifier[] = [];
  if (m.enemyBoost?.hp) out.push({ stat: 'maxHp', op: 'mul', value: m.enemyBoost.hp * scale });
  if (m.enemyBoost?.damage) out.push({ stat: 'attackDamage', op: 'mul', value: m.enemyBoost.damage * scale });
  return out;
}

/** 부대 역할: 데이터에 적혀 있으면 그대로, 아니면 사거리 200 이상 = 후열 */
export const roleOf = (def: UnitDef | undefined): UnitRole =>
  def?.role ?? ((def?.stats.attackRange ?? 0) >= 200 || def?.tags.includes('support') ? 'back' : 'front');
