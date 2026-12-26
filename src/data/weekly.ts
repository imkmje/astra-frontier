/**
 * 작전 변수 (3.48): 매주 작전 하나에 특수 규칙 3개를 섞는다.
 * 같은 주면 어느 기기에서 열어도 같다 (그 주 월요일 날짜로 정한 난수).
 * 그 주에 처음 승리하면 규칙마다 붙은 보상이 더해진다(합산). 지거나 물러나면 다시 도전할 수 있다.
 * (4.84) 어느 작전이든 출격 준비에서 규칙을 1~3개 골라 붙일 수 있다. 이기면 매번 보상이 붙는다.
 * 규칙 보상의 합에 개수 덤(2개 +10%, 3개 +25%)이 더해진다.
 */
import { isSideOp } from './chapters';
import type { MissionDef, StatModifier } from '../engine/types';

export interface Mutator {
  id: string;
  name: string;
  description: string;
  /** 이 규칙이 더하는 보상 (0.2 = +20%) */
  bonus: number;
  player?: StatModifier[];
  enemyAI?: StatModifier[];
  /** 공세 규모·간격 배율 (여러 규칙이면 곱한다) */
  waveCount?: number;
  waveTime?: number;
}

export const mutators: Mutator[] = [
  { id: 'mu_volatile', name: '자폭 군체', description: '적이 쓰러질 때 터져 주변 아군에게 최대 체력의 25%만큼 피해를 줍니다.', bonus: 0.2,
    enemyAI: [{ stat: 'echoPulse', op: 'add', value: 0.25 }] },
  { id: 'mu_regen', name: '재생 군체', description: '적이 초당 최대 체력의 0.5%씩 회복합니다. 한꺼번에 몰아 잡아야 합니다.', bonus: 0.15,
    enemyAI: [{ stat: 'regen', op: 'add', value: 0.005 }] },
  { id: 'mu_swarm', name: '증원 공세', description: '공세마다 적이 30% 더 많이 옵니다.', bonus: 0.25, waveCount: 1.3 },
  { id: 'mu_rush', name: '앞당긴 공세', description: '공세가 20% 더 일찍 옵니다.', bonus: 0.15, waveTime: 0.8 },
  { id: 'mu_plated', name: '두꺼운 갑피', description: '적의 장갑이 3 오릅니다. 약한 연사 무기가 잘 안 먹힙니다.', bonus: 0.15,
    enemyAI: [{ stat: 'armor', op: 'add', value: 3 }] },
  { id: 'mu_shielded', name: '방어막 군체', description: '적이 보호막 40을 두르고 초당 4씩 다시 채웁니다.', bonus: 0.2,
    enemyAI: [{ stat: 'maxShield', op: 'add', value: 40 }, { stat: 'shieldRegen', op: 'add', value: 4 }] },
  { id: 'mu_frenzy', name: '광폭화', description: '적이 20% 빨리 움직이고 공격 간격이 15% 짧아집니다.', bonus: 0.2,
    enemyAI: [{ stat: 'moveSpeed', op: 'mul', value: 0.2 }, { stat: 'attackCooldown', op: 'mul', value: -0.15 }] },
  { id: 'mu_lean', name: '보급 차질', description: '자재 수입이 25% 줄어듭니다.', bonus: 0.15,
    player: [{ stat: 'alloyIncome', op: 'mul', value: -0.25 }] },
  { id: 'mu_etherDrought', name: '에테르 가뭄', description: '에테르 수입이 40% 줄어듭니다. 스킬을 아껴 써야 합니다.', bonus: 0.1,
    player: [{ stat: 'etherIncome', op: 'mul', value: -0.4 }] },
  { id: 'mu_snipers', name: '긴 사거리', description: '적의 사거리가 15% 늘어납니다.', bonus: 0.15,
    enemyAI: [{ stat: 'attackRange', op: 'mul', value: 0.15 }] },
];

export const mutatorById = new Map(mutators.map((m) => [m.id, m]));

/** 한 주에 섞는 규칙 수 */
export const WEEKLY_RULES = 3;
/** (4.84) 출격 준비에서 고를 수 있는 규칙 수 상한 */
export const MAX_PICKED_RULES = 3;
/** (4.84) 규칙 개수 덤: [0개, 1개, 2개, 3개] */
export const RULE_COUNT_BONUS = [0, 0, 0.1, 0.25];

/** 규칙들의 보상 합 + 개수 덤 (0.6 = +60%) */
export function rulesBonus(rules: Mutator[]): number {
  return rules.reduce((a, r) => a + r.bonus, 0) + (RULE_COUNT_BONUS[Math.min(rules.length, RULE_COUNT_BONUS.length - 1)] ?? 0);
}

/** 그 날짜가 속한 주의 월요일 "YYYY-MM-DD" (기기 시간 기준) */
export function weekKey(d = new Date()): string {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${m.getFullYear()}-${p(m.getMonth() + 1)}-${p(m.getDate())}`;
}

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export interface WeeklyOperation { week: string; mission: MissionDef; rules: Mutator[] }

/** 그 주의 작전. 미션은 오늘의 작전과 같은 기준(권장 레벨이 주력 레벨+1 이하)에서 고른다 */
export function weeklyOperation(week: string, missions: MissionDef[], level: number): WeeklyOperation | null {
  const pool = missions.filter((m) => m.mode !== 'endless' && !isSideOp(m));
  const fit = pool.filter((m) => m.recommendedLevel <= level + 1);
  const list = fit.length ? fit : pool.slice(0, 1);
  if (!list.length) return null;
  let h = hash(`weekly:${week}`);
  const mission = list[h % list.length];
  const left = [...mutators];
  const rules: Mutator[] = [];
  while (rules.length < WEEKLY_RULES && left.length) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    rules.push(left.splice(h % left.length, 1)[0]);
  }
  return { week, mission, rules };
}

/** 규칙들을 전투 설정으로 합친다 */
export function combineRules(rules: Mutator[]) {
  const player = rules.flatMap((r) => r.player ?? []);
  const enemyAI = rules.flatMap((r) => r.enemyAI ?? []);
  const count = rules.reduce((k, r) => k * (r.waveCount ?? 1), 1);
  const time = rules.reduce((k, r) => k * (r.waveTime ?? 1), 1);
  return {
    extraModifiers: { player, enemyAI },
    waveMods: count !== 1 || time !== 1 ? { count, time } : undefined,
    rewardMul: 1 + rulesBonus(rules),
  };
}
