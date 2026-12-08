/**
 * 기록·도전 과제 반영 (1.5.0): 전투 하나가 끝난 뒤 세이브에 누적 기록을 더하고, 새로 이룬 도전 과제를 적는다.
 * 순수 함수 — 테스트에서 그대로 쓴다.
 */
import { ACHIEVEMENTS, type AchievementDef, type BattleFacts } from '../data/achievements';
import type { SaveData, SaveRecords } from '../engine/types';

export const emptyRecords = (): SaveRecords => ({ battles: 0, wins: 0, kills: 0, playSeconds: 0, winsBy: {} });

export function applyBattleRecords(
  save: SaveData, f: BattleFacts & { mainCommanderId: string; noReward: boolean }, now = new Date(),
): { save: SaveData; unlocked: AchievementDef[] } {
  // 테스트 해금(보상 없음) 출격은 기록·도전 과제에 넣지 않는다
  if (f.noReward) return { save, unlocked: [] };
  const r = save.records ?? emptyRecords();
  const records: SaveRecords = {
    battles: r.battles + 1,
    wins: r.wins + (f.victory ? 1 : 0),
    kills: r.kills + Math.max(0, Math.floor(f.kills)),
    playSeconds: r.playSeconds + Math.max(0, Math.round(f.time)),
    winsBy: f.victory ? { ...r.winsBy, [f.mainCommanderId]: (r.winsBy[f.mainCommanderId] ?? 0) + 1 } : r.winsBy,
  };
  let next: SaveData = { ...save, records };
  const have = save.achievements ?? {};
  const unlocked = ACHIEVEMENTS.filter((a) => !have[a.id] && a.check(next, f));
  if (unlocked.length) {
    const iso = now.toISOString();
    next = { ...next, achievements: { ...have, ...Object.fromEntries(unlocked.map((a) => [a.id, iso])) } };
  }
  return { save: next, unlocked };
}
