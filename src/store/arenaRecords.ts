/**
 * 외전 「아레나」 전적. 본편 세이브의 기록(records.arena) 안에 판마다 한 줄씩 쌓아, 본편과 같은 길로 저장·연동된다.
 * 본편의 진행(레벨·데이터·승리 수)은 건드리지 않는다.
 */
import type { ArenaLog, SaveData } from '../engine/types';

export const ARENA_LOG_MAX = 1000; // 숙련도와 도전 과제가 여기서 셈해지므로 넉넉히 둔다
/** 돌아보기는 최근 판에만 남긴다 (한 판에 0.5KB 쯤이라 모두 두면 세이브와 기기 연동이 무거워진다) */
export const ARENA_REVIEWS = 20, ARENA_REVIEW_MAX = 900;

/** 모양이 맞는 줄만 남긴다 */
export function sanitizeArenaLog(v: unknown): ArenaLog[] {
  if (!Array.isArray(v)) return [];
  const ok = (l: any): l is ArenaLog => !!l && typeof l === 'object' && ['at', 'm', 'c'].every((k) => typeof l[k] === 'string' && l[k])
    && typeof l.w === 'boolean' && ['t', 'k', 'd', 's', 'l'].every((k) => typeof l[k] === 'number' && Number.isFinite(l[k]) && l[k] >= 0) && (l.g === undefined || ['easy', 'normal', 'firm', 'hard'].includes(l.g)) && (l.r === undefined || (typeof l.r === 'string' && l.r.length <= 16)) && (l.x === undefined || (Array.isArray(l.x) && l.x.length <= 12 && l.x.every((k: unknown) => typeof k === 'string' && k.length <= 16)))
    && (l.q === undefined || (!!l.q && typeof l.q === 'object' && Number.isInteger(l.q.n) && l.q.n >= 0 && l.q.n <= 9 && (l.q.day === undefined || (typeof l.q.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(l.q.day))) && (l.q.b === undefined || (Array.isArray(l.q.b) && l.q.b.length <= 9 && l.q.b.every((k: unknown) => typeof k === 'string' && k.length <= 16)))));
  // 돌아보기가 깨졌으면 그것만 버리고 전적은 살린다
  return mergeArenaLogs(v.filter(ok).map((l) => (l.v === undefined || (typeof l.v === 'string' && l.v.length <= ARENA_REVIEW_MAX) ? l : bare(l))).map((l) => (l.n === undefined || okNums(l.n) ? l : plain(l))));
}
/** 판 끝의 수치: 깨졌으면 그것만 버리고 전적은 살린다 */
const okNums = (n: unknown): boolean => Array.isArray(n) && n.length <= 8 && n.every((x) => typeof x === 'number' && Number.isFinite(x) && x >= 0);
const plain = ({ n: _, ...l }: ArenaLog): ArenaLog => l;

const bare = ({ v: _, ...l }: ArenaLog): ArenaLog => l;
/** 두 목록을 합친다: 끝난 시각과 영웅이 같으면 같은 판. 최근 판부터 */
export function mergeArenaLogs(a: ArenaLog[] = [], b: ArenaLog[] = []): ArenaLog[] {
  const by = new Map<string, ArenaLog>(); let seen = 0; // 돌아보기가 있는 판만 센다: 관문처럼 돌아보기가 없는 줄이 자리를 차지하지 않게
  for (const l of [...a, ...b]) { const k = `${l.at}|${l.c}`, was = by.get(k); by.set(k, !l.v && was?.v ? { ...l, v: was.v } : l); } // 한쪽에만 돌아보기가 있으면 그것을 남긴다
  return [...by.values()].sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : x.c < y.c ? -1 : 1)).slice(0, ARENA_LOG_MAX).map((l) => (l.v !== undefined && ++seen > ARENA_REVIEWS ? bare(l) : l));
}

export function withArenaLogs(save: SaveData, logs: ArenaLog[] | undefined): SaveData {
  const arena = mergeArenaLogs(save.records.arena, logs);
  return arena.length ? { ...save, records: { ...save.records, arena } } : save;
}

/** 관문 돌파의 줄인가: 짧은 판을 이은 도전이라 판 수와 승률에는 넣지 않는다 */
export const isGateLog = (l: ArenaLog): boolean => l.r === 'gate';
/** 영웅별 판 수·승리 수 (열쇠 '' 는 전체) */
export function arenaTally(logs: ArenaLog[] = []): Map<string, { n: number; w: number }> {
  const out = new Map<string, { n: number; w: number }>([['', { n: 0, w: 0 }]]);
  for (const l of logs) if (!isGateLog(l)) for (const k of ['', l.c]) { const e = out.get(k) ?? { n: 0, w: 0 }; e.n++; if (l.w) e.w++; out.set(k, e); }
  return out;
}
