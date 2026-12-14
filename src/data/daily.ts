/**
 * 오늘의 작전 (0.12.0): 날짜마다 미션 하나와 특수 조건 하나가 정해진다.
 * 같은 날이면 어느 기기에서 열어도 같다 (날짜 글자로 정한 난수).
 * 그날 처음 승리하면 보상 1.5배. 지거나 물러나면 다시 도전할 수 있다.
 */
import { isSideOp } from './chapters';
import type { MissionDef, StatModifier } from '../engine/types';

export interface DailyTwist {
  id: string;
  name: string;
  description: string;
  player?: StatModifier[];
  enemyAI?: StatModifier[];
}

export const DAILY_REWARD_MUL = 1.5;

export const dailyTwists: DailyTwist[] = [
  { id: 'tw_armored', name: '두꺼운 장갑', description: '적 체력 +25%. 대신 처음 자재 +150.',
    enemyAI: [{ stat: 'maxHp', op: 'mul', value: 0.25 }], player: [{ stat: 'startAlloy', op: 'add', value: 150 }] },
  { id: 'tw_etherStorm', name: '에테르 폭풍', description: '에테르가 50% 더 들어오고 스킬 재사용 대기 20% 감소. 적 공격력 +15%.',
    player: [{ stat: 'etherIncome', op: 'mul', value: 0.5 }, { stat: 'skillCooldown', op: 'mul', value: -0.2 }],
    enemyAI: [{ stat: 'attackDamage', op: 'mul', value: 0.15 }] },
  { id: 'tw_lean', name: '보급 차질', description: '자재 수입 -25%. 적 체력 -15%.',
    player: [{ stat: 'alloyIncome', op: 'mul', value: -0.25 }], enemyAI: [{ stat: 'maxHp', op: 'mul', value: -0.15 }] },
  { id: 'tw_blitz', name: '기습전', description: '생산 시간 -30%. 적 이동 속도 +20%.',
    player: [{ stat: 'buildTime', op: 'mul', value: -0.3 }], enemyAI: [{ stat: 'moveSpeed', op: 'mul', value: 0.2 }] },
  { id: 'tw_glass', name: '유리 대포', description: '아군 공격력 +25%, 아군 체력 -20%.',
    player: [{ stat: 'attackDamage', op: 'mul', value: 0.25 }, { stat: 'maxHp', op: 'mul', value: -0.2 }] },
  { id: 'tw_fortress', name: '요새전', description: '적 사거리 +15%. 아군 방어력 +2.',
    enemyAI: [{ stat: 'attackRange', op: 'mul', value: 0.15 }], player: [{ stat: 'armor', op: 'add', value: 2 }] },
];

/** 기기 시간 기준 오늘 날짜 "YYYY-MM-DD" */
export function todayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export interface DailyOperation { date: string; mission: MissionDef; twist: DailyTwist }

/** 그날의 작전. 고를 수 있는 미션 = 무한 모드가 아닌 것 중 권장 레벨이 (주력 레벨+1) 이하 */
export function dailyOperation(date: string, missions: MissionDef[], level: number): DailyOperation | null {
  const pool = missions.filter((m) => m.mode !== 'endless' && !isSideOp(m));
  const fit = pool.filter((m) => m.recommendedLevel <= level + 1);
  const list = fit.length ? fit : pool.slice(0, 1);
  if (!list.length) return null;
  const h = hash(date);
  return { date, mission: list[h % list.length], twist: dailyTwists[(h >>> 8) % dailyTwists.length] };
}

export const dailyTwistById = new Map(dailyTwists.map((t) => [t.id, t]));
