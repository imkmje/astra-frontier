/**
 * 기록·도전 과제 반영 (1.5.0): 전투 하나가 끝난 뒤 세이브에 누적 기록을 더하고, 새로 이룬 도전 과제를 적는다.
 * 순수 함수 — 테스트에서 그대로 쓴다.
 */
import { ACHIEVEMENTS, type AchievementDef, type BattleFacts } from '../data/achievements';
import { COMMANDER_CHALLENGES, COMMANDER_TITLE, earnedTitle } from '../data/commanderChallenges';
import { CHALLENGE_MEDAL, type ServiceAward, serviceMedalsGained } from '../data/serviceMedals';
import type { PlayLog, SaveData, SaveRecords } from '../engine/types';

export const HISTORY_MAX = 300;

export const emptyRecords = (): SaveRecords => ({ battles: 0, wins: 0, kills: 0, playSeconds: 0, winsBy: {} });

export function applyBattleRecords(
  save: SaveData,
  f: BattleFacts & { mainCommanderId: string; noReward: boolean; outcome?: PlayLog['o']; allyId?: string; mechanicUses?: number; random?: boolean; marked?: boolean },
  now = new Date(),
): { save: SaveData; unlocked: Array<Pick<AchievementDef, 'id' | 'name'>>; title?: string; awards?: ServiceAward[] } {
  // 테스트 해금(보상 없음) 출격은 기록·도전 과제에 넣지 않는다
  if (f.noReward) return { save, unlocked: [] };
  const r = save.records ?? emptyRecords();
  // 원정·심연 등반 기록 같은 다른 항목은 그대로 둔다 (예전에는 판이 끝날 때마다 지워졌다)
  const records: SaveRecords = {
    ...r,
    battles: r.battles + 1,
    wins: r.wins + (f.victory ? 1 : 0),
    kills: r.kills + Math.max(0, Math.floor(f.kills)),
    playSeconds: r.playSeconds + Math.max(0, Math.round(f.time)),
    winsBy: f.victory ? { ...r.winsBy, [f.mainCommanderId]: (r.winsBy[f.mainCommanderId] ?? 0) + 1 } : r.winsBy,
    history: [playLogOf(f, now), ...(r.history ?? [])].slice(0, HISTORY_MAX),
  };
  if (f.victory && f.marked) records.markedWinsBy = { ...r.markedWinsBy, [f.mainCommanderId]: (r.markedWinsBy?.[f.mainCommanderId] ?? 0) + 1 };
  else if (r.markedWinsBy) records.markedWinsBy = r.markedWinsBy;
  let next: SaveData = { ...save, records };
  const have = save.achievements ?? {};
  const unlocked: Array<Pick<AchievementDef, 'id' | 'name'>> = ACHIEVEMENTS.filter((a) => !have[a.id] && a.check(next, f));
  // (4.11) 사령관별 도전 과제
  for (const c of COMMANDER_CHALLENGES) if (!have[c.id] && c.check(f)) unlocked.push({ id: c.id, name: c.name });
  if (unlocked.length) {
    const iso = now.toISOString();
    next = { ...next, achievements: { ...have, ...Object.fromEntries(unlocked.map((a) => [a.id, iso])) } };
  }
  // 이번 판으로 칭호를 새로 얻었는가
  const title = earnedTitle(f.mainCommanderId, next.achievements) && !earnedTitle(f.mainCommanderId, have) ? COMMANDER_TITLE[f.mainCommanderId] : undefined;
  // (4.81) 출격 훈장: 승리 수 문턱을 넘었거나 도전 과제를 다 이루었으면 개척 데이터를 준다
  const cid = f.mainCommanderId;
  const awards: ServiceAward[] = serviceMedalsGained(r.winsBy[cid] ?? 0, records.winsBy[cid] ?? 0).map((m) => ({ commanderId: cid, name: m.name, data: m.data }));
  if (title) awards.push({ commanderId: cid, name: CHALLENGE_MEDAL.name, data: CHALLENGE_MEDAL.data });
  if (awards.length) next = { ...next, account: { ...next.account, frontierData: next.account.frontierData + awards.reduce((a, x) => a + x.data, 0) } };
  return { save: next, unlocked, ...(title ? { title } : {}), ...(awards.length ? { awards } : {}) };
}

/** 전투 사실 → 플레이 기록 한 줄 (3.18) */
export function playLogOf(
  f: BattleFacts & { mainCommanderId: string; outcome?: PlayLog['o']; allyId?: string; mechanicUses?: number; random?: boolean },
  now: Date,
): PlayLog {
  const log: PlayLog = {
    at: now.toISOString(), m: f.missionId, c: f.mainCommanderId, d: f.difficulty,
    o: f.outcome ?? (f.victory ? 'victory' : 'defeat'),
    t: Math.max(0, Math.round(f.time)), b: Math.round(Math.max(0, Math.min(1, f.baseHpRatio)) * 100) / 100,
    k: Math.max(0, Math.floor(f.kills)), u: Math.max(0, Math.floor(f.mechanicUses ?? 0)),
  };
  if (f.allyId) log.a = f.allyId;
  if (f.daily) log.daily = true;
  if (f.random) log.rnd = true;
  return log;
}

/** 기록 묶어 보기: 열쇠별 판 수·승리 수·평균 시간(승리만)·평균 기지 내구도 */
export function summarizeHistory(h: PlayLog[], key: (l: PlayLog) => string): Map<string, { n: number; w: number; avgWinTime: number; avgBase: number }> {
  const out = new Map<string, { n: number; w: number; avgWinTime: number; avgBase: number }>();
  for (const l of h) {
    const k = key(l);
    const e = out.get(k) ?? { n: 0, w: 0, avgWinTime: 0, avgBase: 0 };
    e.avgBase = (e.avgBase * e.n + l.b) / (e.n + 1);
    e.n++;
    if (l.o === 'victory') { e.avgWinTime = (e.avgWinTime * e.w + l.t) / (e.w + 1); e.w++; }
    out.set(k, e);
  }
  return out;
}
