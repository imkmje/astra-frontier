/**
 * 일일 목표 (4.12): 날마다 짧은 목표 3개. 같은 날이면 어느 기기에서 열어도 같다 (날짜 글자로 정한 난수).
 * 전투가 끝날 때마다 진행을 더하고, 다 채운 목표는 그 자리에서 개척 데이터를 준다.
 * 날이 바뀌면 진행은 새로 시작한다. 보상은 작은 편 (작전 한 판 ≈ 데이터 90).
 */
import { atLeast } from '../engine/difficulty';
import type { Difficulty, SaveData } from '../engine/types';

export interface DailyGoalFacts {
  victory: boolean;
  difficulty: Difficulty;
  kills: number;
  mechanicUses: number;
  /** 주력 사령관의 기원 */
  origin?: string;
  endless: boolean;
  bonusDone: number;
}

export interface DailyGoalDef {
  id: string;
  text: string;
  target: number;
  reward: number;
  /** 이번 판으로 더할 진행 */
  gain: (f: DailyGoalFacts) => number;
}

const POOL: DailyGoalDef[] = [
  { id: 'dg_win2', text: '작전 2번 성공', target: 2, reward: 25, gain: (f) => (f.victory ? 1 : 0) },
  { id: 'dg_play3', text: '전투 3번 치르기', target: 3, reward: 20, gain: () => 1 },
  { id: 'dg_kill200', text: '적 200기 처치', target: 200, reward: 25, gain: (f) => Math.max(0, Math.floor(f.kills)) },
  { id: 'dg_kill400', text: '적 400기 처치', target: 400, reward: 35, gain: (f) => Math.max(0, Math.floor(f.kills)) },
  { id: 'dg_mech10', text: '고유 장치 10번 쓰기', target: 10, reward: 25, gain: (f) => Math.max(0, Math.floor(f.mechanicUses)) },
  { id: 'dg_normal', text: '보통 이상 난이도로 승리', target: 1, reward: 25, gain: (f) => (f.victory && f.difficulty !== 'easy' ? 1 : 0) },
  { id: 'dg_hard', text: '어려움 이상 난이도로 승리', target: 1, reward: 40, gain: (f) => (f.victory && atLeast(f.difficulty, 'hard') && !f.endless ? 1 : 0) },
  { id: 'dg_bonus3', text: '보너스 목표 3개 이루기', target: 3, reward: 30, gain: (f) => (f.victory ? f.bonusDone : 0) },
  { id: 'dg_endless', text: '끝없는 전선 한 판', target: 1, reward: 20, gain: (f) => (f.endless ? 1 : 0) },
];

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/**
 * 그날의 목표 3개. 하나는 기원 목표(그 기원 사령관으로 승리), 둘은 POOL 에서.
 * origins 는 사령관들의 기원 목록(중복 없이, 이름 함께). 비어 있으면 셋 다 POOL 에서.
 */
export interface OriginRef { id: string; name: string }
export function dailyGoals(date: string, origins: OriginRef[]): DailyGoalDef[] {
  const h = hash(`goals:${date}`);
  const picks: DailyGoalDef[] = [];
  const pool = POOL.slice();
  let x = h;
  const want = origins.length ? 2 : 3;
  while (picks.length < want && pool.length) {
    const i = x % pool.length;
    const g = pool.splice(i, 1)[0];
    // 처치 목표 둘이 겹치지 않게
    if (!(g.id.startsWith('dg_kill') && picks.some((p) => p.id.startsWith('dg_kill')))) picks.push(g);
    x = Math.imul(x ^ (x >>> 13), 2654435761) >>> 0;
  }
  if (origins.length) {
    const o = origins[(h >>> 7) % origins.length];
    picks.unshift({
      id: `dg_origin_${o.id}`, text: `${o.name} 사령관으로 승리`, target: 1, reward: 30,
      gain: (f) => (f.victory && f.origin === o.id ? 1 : 0),
    });
  }
  return picks;
}

export interface DailyProgress { date: string; progress: Record<string, number>; done: string[] }

/** 저장에서 오늘 진행 (날이 바뀌었으면 빈 진행) */
export function todayProgress(save: SaveData, date: string): DailyProgress {
  const d = save.dailyGoals;
  return d && d.date === date ? d : { date, progress: {}, done: [] };
}

/** 전투 하나를 반영: 진행을 더하고, 새로 채운 목표의 데이터를 준다 */
export function applyDailyGoals(save: SaveData, f: DailyGoalFacts, date: string, origins: OriginRef[]): { save: SaveData; completed: DailyGoalDef[] } {
  const goals = dailyGoals(date, origins);
  const cur = todayProgress(save, date);
  const progress = { ...cur.progress };
  const done = cur.done.slice();
  const completed: DailyGoalDef[] = [];
  for (const g of goals) {
    if (done.includes(g.id)) continue;
    const n = Math.min(g.target, (progress[g.id] ?? 0) + g.gain(f));
    if (n > 0) progress[g.id] = n;
    if (n >= g.target) { done.push(g.id); completed.push(g); }
  }
  const gained = completed.reduce((a, g) => a + g.reward, 0);
  return {
    save: {
      ...save,
      dailyGoals: { date, progress, done },
      ...(gained ? { account: { ...save.account, frontierData: save.account.frontierData + gained } } : {}),
    },
    completed,
  };
}
