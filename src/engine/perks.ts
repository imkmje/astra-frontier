/**
 * 사령관 레벨 보상 · 계정 연구 → 전투 수정자.
 * 주력 사령관과 AI 아군 사령관이 같은 규칙으로 쓴다.
 */
import { researchNodes } from '../data/registry';
import { deepModifiers } from '../data/deepResearch';
import type { CommanderDef, Id, StatModifier } from './types';

/** 도달한 레벨까지의 보상 목록 */
export const perksUpTo = (c: CommanderDef, level: number) =>
  c.levels.filter((l) => l.level <= level).flatMap((l) => l.perks);

/** 레벨 보상의 수치 강화(수정자)만 */
export const perkModifiers = (c: CommanderDef, level: number): StatModifier[] =>
  perksUpTo(c, level).flatMap((p) => (p.type === 'modifier' ? [p.modifier] : []));

/** 스킬 하나에 걸린 레벨 보상 조정 (재사용 배율·효과 배율) */
export function skillTweakOf(c: CommanderDef, level: number, skillId: Id): { cooldownMul: number; effectScale: number } {
  let cooldownMul = 1, effectScale = 1;
  for (const p of perksUpTo(c, level)) {
    if (p.type === 'skillTweak' && p.skillId === skillId) { cooldownMul *= p.cooldownMul ?? 1; effectScale *= p.effectScale ?? 1; }
  }
  return { cooldownMul, effectScale };
}

/** 계정 연구: 랭크마다 수정자 한 벌 + 심화 연구(갈래마다 하나, 줄어드는 곡선) */
export const researchModifiers = (research: Record<Id, number> | undefined): StatModifier[] => [
  ...researchNodes.flatMap((n) => {
    const rank = Math.min(n.maxRank, research?.[n.id] ?? 0);
    return Array.from({ length: rank }, () => n.modifiersPerRank).flat();
  }),
  ...deepModifiers(research),
];

/** 4.85 보상 연구(데이터 수집·전투 기록): 작전 보상 배율 */
export function researchRewardMul(research: Record<Id, number> | undefined): { data: number; exp: number } {
  const mods = researchModifiers(research);
  const pick = (stat: 'dataReward' | 'expReward') => mods.reduce((k, m) => (m.stat === stat ? (m.op === 'mul' ? k * (1 + m.value) : k + m.value) : k), 1);
  return { data: pick('dataReward'), exp: pick('expReward') };
}
