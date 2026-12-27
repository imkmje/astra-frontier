/**
 * 두 기기의 세이브를 합친다 (기기 연동용, 순수 함수).
 *
 * 원칙: "쌓이기만 하는 기록"은 큰 쪽을, "설정"은 나중에 저장한 쪽을 따른다.
 * - 사령관 경험치·미션 기록·연구 단계: 항목별로 더 많이 진행한 쪽
 * - 개척 데이터: 단순히 한쪽을 고르면 한 기기에서 번 것이 사라지거나, 연구를 공짜로 얻을 수 있다.
 *   → 기기별 "지금까지 번 총량 = 남은 데이터 + 연구에 쓴 데이터"를 구해 큰 쪽을 택하고,
 *     합친 연구에 든 비용을 뺀다.
 * - 편성·설정·업데이트 확인 표시: updatedAt 이 나중인 쪽
 * - (3.44.1) 지휘 숙련: 사령관마다 마지막으로 바꾼 쪽.
 * - (2.0) 교리 선택: 나중에 저장한 쪽. 누적 기록: 항목별로 큰 쪽(두 기기 기록을 더하면 같은 판이 두 번 셀 수 있어서).
 *   도전 과제: 양쪽을 모두 (먼저 이룬 날짜).
 */
import type { MissionRecord, ResearchNodeDef, SaveData } from '../engine/types';
import { higherDifficulty } from '../engine/difficulty';
import { deepSpent } from '../data/deepResearch';
import { mergeArenaLogs } from './arenaRecords';

function researchSpent(research: Record<string, number>, nodes: ResearchNodeDef[]): number {
  let sum = 0;
  for (const n of nodes) {
    const rank = research[n.id] ?? 0;
    for (let r = 0; r < rank; r++) sum += n.costPerRank[r] ?? 0;
  }
  // 심화 연구(같은 칸에 단계로 둔다): 값이 공식이라 따로 센다
  return sum + deepSpent(research);
}

function mergeMission(a: MissionRecord | undefined, b: MissionRecord | undefined): MissionRecord {
  if (!a) return b!;
  if (!b) return a;
  const times = [a.bestTimeSec, b.bestTimeSec].filter((t): t is number => t !== null);
  const firsts = [a.firstClearedAt, b.firstClearedAt].filter((t): t is string => t !== null).sort();
  const best = Math.max(a.bestWaves ?? 0, b.bestWaves ?? 0);
  const top = higherDifficulty(a.bestDifficulty, b.bestDifficulty);
  return {
    clears: Math.max(a.clears, b.clears),
    bestTimeSec: times.length ? Math.min(...times) : null,
    firstClearedAt: firsts[0] ?? null,
    ...(best > 0 ? { bestWaves: best } : {}),
    ...(top ? { bestDifficulty: top } : {}),
  };
}

export function mergeSaves(a: SaveData, b: SaveData, nodes: ResearchNodeDef[]): SaveData {
  const newer = a.updatedAt >= b.updatedAt ? a : b;

  const commanders: SaveData['commanders'] = {};
  for (const id of new Set([...Object.keys(a.commanders), ...Object.keys(b.commanders)])) {
    const x = a.commanders[id], y = b.commanders[id];
    if (!x || !y) { commanders[id] = (x ?? y)!; continue; }
    // (4.27.1) 나중 쪽이 '기본 패시브'(교리 없음)를 골랐으면 그대로 둔다. 예전에는 다른 쪽 교리로 되돌아갔다
    const doctrine = (newer === a ? x : y).doctrine;
    // (3.44.1) 지휘 숙련: 마지막으로 바꾼 쪽. 예전에는 합칠 때 빠뜨려 연동할 때마다 배분이 지워졌다
    const xa = x.masteryAt ?? '', ya = y.masteryAt ?? '';
    const ms = xa === ya ? ((newer === a ? x : y).mastery ? (newer === a ? x : y) : (newer === a ? y : x)) : xa > ya ? x : y;
    commanders[id] = {
      level: Math.max(x.level, y.level), exp: Math.max(x.exp, y.exp), ...(doctrine ? { doctrine } : {}),
      ...(ms.mastery ? { mastery: { ...ms.mastery } } : {}), ...(ms.masteryAt ? { masteryAt: ms.masteryAt } : {}),
    };
  }

  const missions: SaveData['missions'] = {};
  for (const id of new Set([...Object.keys(a.missions), ...Object.keys(b.missions)])) {
    missions[id] = mergeMission(a.missions[id], b.missions[id]);
  }

  const research: Record<string, number> = {};
  for (const id of new Set([...Object.keys(a.account.research), ...Object.keys(b.account.research)])) {
    research[id] = Math.max(a.account.research[id] ?? 0, b.account.research[id] ?? 0);
  }
  const earned = Math.max(
    a.account.frontierData + researchSpent(a.account.research, nodes) + (a.account.spent ?? 0),
    b.account.frontierData + researchSpent(b.account.research, nodes) + (b.account.spent ?? 0),
  );
  // (4.10) 훈련소·부대 색에 쓴 데이터: 더 많이 쓴 쪽을 따른다
  const spent = Math.max(a.account.spent ?? 0, b.account.spent ?? 0);
  const frontierData = Math.max(0, earned - researchSpent(research, nodes) - spent);
  const ownedColors = [...new Set([...(a.account.ownedColors ?? []), ...(b.account.ownedColors ?? [])])];

  const ra = a.records, rb = b.records;
  const winsBy: Record<string, number> = {};
  for (const id of new Set([...Object.keys(ra.winsBy), ...Object.keys(rb.winsBy)])) winsBy[id] = Math.max(ra.winsBy[id] ?? 0, rb.winsBy[id] ?? 0);
  const records = {
    battles: Math.max(ra.battles, rb.battles), wins: Math.max(ra.wins, rb.wins), kills: Math.max(ra.kills, rb.kills),
    playSeconds: Math.max(ra.playSeconds, rb.playSeconds), winsBy,
    ...(ra.markedWinsBy || rb.markedWinsBy ? { markedWinsBy: Object.fromEntries([...new Set([...Object.keys(ra.markedWinsBy ?? {}), ...Object.keys(rb.markedWinsBy ?? {})])].map((id) => [id, Math.max(ra.markedWinsBy?.[id] ?? 0, rb.markedWinsBy?.[id] ?? 0)])) } : {}),
    ...(ra.expeditionsDone || rb.expeditionsDone ? { expeditionsDone: Math.max(ra.expeditionsDone ?? 0, rb.expeditionsDone ?? 0) } : {}),
    ...(ra.expeditionBest || rb.expeditionBest ? { expeditionBest: Math.max(ra.expeditionBest ?? 0, rb.expeditionBest ?? 0) } : {}),
    ...(ra.abyssBest || rb.abyssBest ? { abyssBest: Math.max(ra.abyssBest ?? 0, rb.abyssBest ?? 0) } : {}),
    ...(ra.abyssRuns || rb.abyssRuns ? { abyssRuns: Math.max(ra.abyssRuns ?? 0, rb.abyssRuns ?? 0) } : {}),
    ...(['frontierRuns', 'frontierConquests', 'frontierBest'] as const).reduce((o, k) => (ra[k] || rb[k] ? { ...o, [k]: Math.max(ra[k] ?? 0, rb[k] ?? 0) } : o), {}),
    ...(ra.abyssBestBy || rb.abyssBestBy ? { abyssBestBy: Object.fromEntries([...new Set([...Object.keys(ra.abyssBestBy ?? {}), ...Object.keys(rb.abyssBestBy ?? {})])].map((id) => [id, Math.max(ra.abyssBestBy?.[id] ?? 0, rb.abyssBestBy?.[id] ?? 0)])) } : {}),
  };
  // 아레나 전적은 판마다 한 줄이라 양쪽을 모두 남긴다
  const arena = mergeArenaLogs(ra.arena, rb.arena);
  if (arena.length) Object.assign(records, { arena });
  const achievements: Record<string, string> = { ...b.achievements };
  for (const [id, at] of Object.entries(a.achievements)) if (!achievements[id] || at < achievements[id]) achievements[id] = at;

  // (5.27) 심연 등반 진행: 통째로 '나중 쪽'을 따르면, 등반하지 않은 기기에서 설정만 바꿔도
  // 진행 중인 등반이 지워져 1층으로 돌아갔다. 끝낸 횟수(abyssRuns)가 가장 많은 쪽들 가운데 더 높이 오른 등반을 남긴다.
  // (끝낸 횟수가 더 적은 쪽의 등반은 다른 기기에서 이미 끝난 등반이므로 되살리지 않는다)
  const runsOf = (s: SaveData) => s.records?.abyssRuns ?? 0;
  const maxRuns = Math.max(runsOf(a), runsOf(b));
  const climbs = [newer, newer === a ? b : a].filter((s) => runsOf(s) === maxRuns && s.abyss).map((s) => s.abyss!);
  const abyss = climbs.length ? climbs.reduce((x, y) => (y.floor > x.floor ? y : x)) : undefined;

  const merged: SaveData = {
    ...newer,
    records,
    achievements,
    createdAt: a.createdAt < b.createdAt ? a.createdAt : b.createdAt,
    account: { frontierData, research, ...(ownedColors.length ? { ownedColors } : {}), ...(spent > 0 ? { spent } : {}) },
    commanders,
    missions,
  };
  if (abyss) merged.abyss = abyss; else delete merged.abyss;
  return merged;
}

/**
 * (4.27.1) 이 기기에서 고른 것은 이 기기를 따른다: 편성(사령관·부관·아군)과 사령관별 교리.
 * 기기 시계가 어긋나면 다른 기기의 예전 선택이 '더 최신'으로 판정되어 고를 때마다 되돌아가기 때문.
 */
export function keepDeviceChoices(merged: SaveData, device: SaveData): SaveData {
  const commanders: SaveData['commanders'] = {};
  for (const [id, c] of Object.entries(merged.commanders)) {
    const { doctrine: _drop, ...rest } = c;
    const mine = device.commanders[id]?.doctrine;
    commanders[id] = device.commanders[id] ? { ...rest, ...(mine ? { doctrine: mine } : {}) } : c;
  }
  return { ...merged, loadout: device.loadout, commanders };
}

/** 진행 내용이 같은지 (updatedAt 은 무시) — 불필요한 업로드를 막는다 */
export function sameProgress(a: SaveData, b: SaveData): boolean {
  return stable({ ...a, updatedAt: '' }) === stable({ ...b, updatedAt: '' });
}

/** 키 순서와 무관한 JSON 문자열 */
function stable(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(o[k])}`).join(',')}}`;
}
