/**
 * 외전 「아레나」 전적. 본편 세이브의 기록(records.arena) 안에 판마다 한 줄씩 쌓아, 본편과 같은 길로 저장·연동된다.
 * 본편의 진행(레벨·데이터·승리 수)은 건드리지 않는다.
 */
import type { ArenaLog, SaveData } from '../engine/types';

export const ARENA_LOG_MAX = 1000; // 숙련도와 도전 과제가 여기서 셈해지므로 넉넉히 둔다

/** 모양이 맞는 줄만 남긴다 */
export function sanitizeArenaLog(v: unknown): ArenaLog[] {
  if (!Array.isArray(v)) return [];
  const ok = (l: any): l is ArenaLog => !!l && typeof l === 'object' && ['at', 'm', 'c'].every((k) => typeof l[k] === 'string' && l[k])
    && typeof l.w === 'boolean' && ['t', 'k', 'd', 's', 'l'].every((k) => typeof l[k] === 'number' && Number.isFinite(l[k]) && l[k] >= 0) && (l.g === undefined || ['easy', 'normal', 'hard'].includes(l.g)) && (l.r === undefined || (typeof l.r === 'string' && l.r.length <= 16)) && (l.x === undefined || (Array.isArray(l.x) && l.x.length <= 12 && l.x.every((k: unknown) => typeof k === 'string' && k.length <= 16)));
  return mergeArenaLogs(v.filter(ok));
}

/** 두 목록을 합친다: 끝난 시각과 영웅이 같으면 같은 판. 최근 판부터 */
export function mergeArenaLogs(a: ArenaLog[] = [], b: ArenaLog[] = []): ArenaLog[] {
  const by = new Map<string, ArenaLog>();
  for (const l of [...a, ...b]) by.set(`${l.at}|${l.c}`, l);
  return [...by.values()].sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : x.c < y.c ? -1 : 1)).slice(0, ARENA_LOG_MAX);
}

export function withArenaLogs(save: SaveData, logs: ArenaLog[] | undefined): SaveData {
  const arena = mergeArenaLogs(save.records.arena, logs);
  return arena.length ? { ...save, records: { ...save.records, arena } } : save;
}

/** 영웅별 판 수·승리 수 (열쇠 '' 는 전체) */
export function arenaTally(logs: ArenaLog[] = []): Map<string, { n: number; w: number }> {
  const out = new Map<string, { n: number; w: number }>([['', { n: 0, w: 0 }]]);
  for (const l of logs) for (const k of ['', l.c]) { const e = out.get(k) ?? { n: 0, w: 0 }; e.n++; if (l.w) e.w++; out.set(k, e); }
  return out;
}
