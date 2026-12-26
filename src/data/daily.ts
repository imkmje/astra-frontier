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
  { id: 'tw_armored', name: '두꺼운 장갑', description: '적의 체력이 25% 늘어납니다. 대신 처음 자재를 150 더 받습니다.',
    enemyAI: [{ stat: 'maxHp', op: 'mul', value: 0.25 }], player: [{ stat: 'startAlloy', op: 'add', value: 150 }] },
  { id: 'tw_etherStorm', name: '에테르 폭풍', description: '에테르가 50% 더 들어오고 스킬 재사용 대기 시간이 20% 줄어듭니다. 대신 적의 공격력이 15% 오릅니다.',
    player: [{ stat: 'etherIncome', op: 'mul', value: 0.5 }, { stat: 'skillCooldown', op: 'mul', value: -0.2 }],
    enemyAI: [{ stat: 'attackDamage', op: 'mul', value: 0.15 }] },
  { id: 'tw_lean', name: '보급 차질', description: '자재 수입이 25% 줄어듭니다. 대신 적의 체력도 15% 줄어듭니다.',
    player: [{ stat: 'alloyIncome', op: 'mul', value: -0.25 }], enemyAI: [{ stat: 'maxHp', op: 'mul', value: -0.15 }] },
  { id: 'tw_blitz', name: '기습전', description: '생산 시간이 30% 줄어듭니다. 대신 적이 20% 빨리 움직입니다.',
    player: [{ stat: 'buildTime', op: 'mul', value: -0.3 }], enemyAI: [{ stat: 'moveSpeed', op: 'mul', value: 0.2 }] },
  { id: 'tw_glass', name: '유리 대포', description: '아군의 공격력이 25% 오르는 대신 체력이 20% 줄어듭니다.',
    player: [{ stat: 'attackDamage', op: 'mul', value: 0.25 }, { stat: 'maxHp', op: 'mul', value: -0.2 }] },
  { id: 'tw_fortress', name: '요새전', description: '적의 사거리가 15% 늘어납니다. 대신 아군의 장갑이 2 오릅니다.',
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
