/**
 * 무작위 전장 (3.19.0): 정비 화면에서 "무작위 전장"을 누르면 갈 수 있는 작전 하나가 뽑힌다.
 * - 보상 +25% (승리·패배·후퇴 모두. 부분 보상에도 붙는다).
 * - 한 번 뽑힌 작전은 그 판을 치를 때까지 바뀌지 않는다. 쉬운 곳이 나올 때까지 다시 뽑는 것을 막으려는 것.
 * - 오늘의 작전 보상(1.5배)과는 겹치지 않는다. 무작위 전장은 오늘의 작전 특수 조건 없이 치른다.
 */
import { isSideOp } from './chapters';
import type { MissionDef } from '../engine/types';

export const RANDOM_REWARD_MUL = 1.25;
export const RANDOM_KEY = 'astra-frontier.randomPick';

/** 뽑을 수 있는 작전: 무한 모드가 아니고, 이미 깼거나 권장 레벨이 (주력 레벨+1) 이하. 전부 해금 모드면 전부. */
export function randomPool(missions: MissionDef[], level: number, clears: (id: string) => number, unlockAll = false): MissionDef[] {
  const pool = missions.filter((m) => m.mode !== 'endless' && !isSideOp(m));
  if (unlockAll) return pool;
  const fit = pool.filter((m) => clears(m.id) > 0 || m.recommendedLevel <= level + 1);
  return fit.length ? fit : pool.slice(0, 1);
}

/** r 은 0 이상 1 미만의 난수. 직전 작전(avoid)은 다른 후보가 있으면 피한다. */
export function pickRandomMission(pool: MissionDef[], r: number, avoid?: string): MissionDef | null {
  if (!pool.length) return null;
  const list = pool.length > 1 && avoid ? pool.filter((m) => m.id !== avoid) : pool;
  return list[Math.min(list.length - 1, Math.floor(r * list.length))];
}

export const readRandomPick = (): string => { try { return localStorage.getItem(RANDOM_KEY) ?? ''; } catch { return ''; } };
export const writeRandomPick = (id: string): void => { try { if (id) localStorage.setItem(RANDOM_KEY, id); else localStorage.removeItem(RANDOM_KEY); } catch { /* 무시 */ } };
