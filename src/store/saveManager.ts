/**
 * 세이브 매니저 — 순수 함수 + 얇은 localStorage 레이어.
 * - src/data 를 import 하지 않는다. 필요한 데이터(사령관 id, 연구 id, 진행표)는 인자로 받는다.
 * - localStorage 가 막혀 있어도(사생활 보호 모드/용량 초과) 예외 대신 결과 객체를 돌려준다.
 */
import { DIFFICULTIES, higherDifficulty, isDifficulty } from '../engine/difficulty';
import { CURRENT_SAVE_VERSION } from '../engine/types';
import type { ArenaLog, Difficulty } from '../engine/types';
import { sanitizeArenaLog, withArenaLogs } from './arenaRecords';
import { researchRewardMul } from '../engine/perks';
import { ascensionOf } from '../data/ascension';
import { DEEP_MAX_LEVEL, deepCost, deepOpen, type DeepResearchDef } from '../data/deepResearch';
import { MASTERY_MAX_POINTS, clampMastery, masteryPoints, masteryUsed, type MasteryAlloc } from '../data/mastery';
import type {
  SaveRecords,
  ExpeditionSave,
  AbyssSave,
  FrontierSave,
  PlayLog,
  CommanderProgress,
  Id,
  Loadout,
  MissionRecord,
  MissionRewardDef,
  ProgressionDef,
  ResearchNodeDef,
  SaveData,
  SaveDataV1,
  SaveSettings,
} from '../engine/types';

export const SAVE_KEY = 'astra-frontier.save';
const DEFAULT_MAX_LEVEL = 20;

/* ───────────────────────────── 기본 세이브 ───────────────────────────── */

export const DEFAULT_SETTINGS: SaveSettings = {
  defaultSpeed: 1,
  screenShake: true,
  sfxVolume: 0.7,
  dockSide: 'right',
};

export interface DefaultSaveOpts {
  commanderIds: string[];
  mainCommanderId: string;
  deputyId: string;
  now?: Date;
}

/** 새 게임 세이브. 모든 사령관은 Lv1 / EXP 0 */
export function createDefaultSave(opts: DefaultSaveOpts): SaveData {
  const iso = (opts.now ?? new Date()).toISOString();
  const commanders: Record<Id, CommanderProgress> = {};
  for (const id of opts.commanderIds) commanders[id] = { level: 1, exp: 0 };
  return {
    saveVersion: CURRENT_SAVE_VERSION,
    createdAt: iso,
    updatedAt: iso,
    lastSeenGameVersion: null,
    account: { frontierData: 0, research: {} },
    commanders,
    loadout: { mainCommanderId: opts.mainCommanderId, deputyId: opts.deputyId },
    missions: {},
    settings: { ...DEFAULT_SETTINGS },
    records: { battles: 0, wins: 0, kills: 0, playSeconds: 0, winsBy: {} },
    achievements: {},
  };
}

/* ───────────────────────────── 마이그레이션 ─────────────────────────────
 * v2 를 추가하는 방법 (단계별)
 *  1. types.ts 에서 CURRENT_SAVE_VERSION 을 2 로 올린다.
 *  2. types.ts 에 `interface SaveDataV2 { saveVersion: 2; ... }` 를 추가한다 (V1 은 그대로 둔다).
 *  3. 아래 `migrations[1] = (old: SaveDataV1) => ({ ...old, saveVersion: 2, 새필드: 기본값 })` 를 추가한다.
 *     (키 = "변환 전" 버전. 한 단계씩만 올리고, 연쇄 실행은 migrateSave 가 처리한다.)
 *  4. types.ts 의 `type SaveData = SaveDataV2` 로 별칭을 바꾼다.
 *  5. 이 파일의 sanitizeSave 에 새 필드 검증/기본값을 추가하고, createDefaultSave 에도 새 필드를 넣는다.
 *  6. 이전 버전 샘플 JSON 으로 migrateSave 를 테스트한다.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const migrations: Record<number, (old: any) => any> = {
  /** v0(saveVersion 없음) → v1. 예: { frontierData, commanders, settings? } */
  0: (old) => {
    const now = new Date().toISOString();
    const commanders: Record<string, unknown> = isRecord(old.commanders) ? old.commanders : {};
    const ids = Object.keys(commanders);
    return {
      saveVersion: 1,
      createdAt: typeof old.createdAt === 'string' ? old.createdAt : now,
      updatedAt: now,
      account: {
        frontierData: old.frontierData ?? 0,
        research: isRecord(old.research) ? old.research : {},
      },
      commanders,
      // 구버전엔 편성 정보가 없다 → 앞의 두 사령관으로 임시 편성 (reconcileSave 가 보정)
      loadout: isRecord(old.loadout)
        ? old.loadout
        : { mainCommanderId: ids[0] ?? '', deputyId: ids[1] ?? '' },
      missions: isRecord(old.missions) ? old.missions : {},
      settings: isRecord(old.settings) ? old.settings : {},
    };
  },
  /** v1 → v2 (2.0.0): 기록·도전 과제를 정식 항목으로. 1.5 에서 쌓인 값은 그대로 옮긴다 */
  1: (old) => ({
    ...old,
    saveVersion: 2,
    records: isRecord(old.records) ? old.records : { battles: 0, wins: 0, kills: 0, playSeconds: 0, winsBy: {} },
    achievements: isRecord(old.achievements) ? old.achievements : {},
  }),
};

export type MigrateResult =
  | { ok: true; data: SaveData; migratedFrom: number | null }
  | { ok: false; error: string; newerVersion?: boolean };

/** 임의의 값을 최신 SaveData 로 변환 + 정리. 실패 시 이유를 돌려준다 */
export function migrateSave(raw: unknown, opts?: { maxLevel?: number }): MigrateResult {
  if (!isRecord(raw)) return { ok: false, error: '세이브 데이터 형식이 올바르지 않습니다.' };

  let version: number;
  if (raw.saveVersion === undefined) {
    // 버전 필드가 없으면 레거시(v0) 로 간주 — 최소한의 단서가 있어야 한다
    if (!('commanders' in raw) && !('frontierData' in raw)) {
      return { ok: false, error: '인식할 수 없는 세이브 파일입니다.' };
    }
    version = 0;
  } else if (typeof raw.saveVersion === 'number' && Number.isInteger(raw.saveVersion) && raw.saveVersion >= 0) {
    version = raw.saveVersion;
  } else {
    return { ok: false, error: '세이브 버전 정보가 올바르지 않습니다.' };
  }

  if (version > CURRENT_SAVE_VERSION) {
    return {
      ok: false,
      newerVersion: true,
      error: `더 새로운 버전(v${version})의 세이브입니다. 게임을 최신 버전으로 업데이트해 주세요. 기존 세이브는 덮어쓰지 않습니다.`,
    };
  }

  const from = version;
  let cur: unknown = raw;
  try {
    while (version < CURRENT_SAVE_VERSION) {
      const step = migrations[version];
      if (!step) return { ok: false, error: `v${version} 세이브를 변환할 방법이 없습니다.` };
      cur = step(cur);
      version += 1;
    }
  } catch (e) {
    return { ok: false, error: `세이브 변환 중 오류: ${e instanceof Error ? e.message : String(e)}` };
  }

  return {
    ok: true,
    data: sanitizeSave(cur, opts?.maxLevel ?? DEFAULT_MAX_LEVEL),
    migratedFrom: from === CURRENT_SAVE_VERSION ? null : from,
  };
}

/* ───────────────────────────── 검증 · 정리 ───────────────────────────── */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function nonNegNum(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback;
}
function nonNegInt(v: unknown, fallback = 0): number {
  return Math.floor(nonNegNum(v, fallback));
}
function isoOr(v: unknown, fallback: string): string {
  return typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : fallback;
}

/** 최신 버전 형태의 값을 타입에 맞게 정리 (잘못된 값은 기본값/클램프) */
export function sanitizeSave(input: unknown, maxLevel = DEFAULT_MAX_LEVEL): SaveData {
  const o = isRecord(input) ? input : {};
  const nowIso = new Date().toISOString();
  const createdAt = isoOr(o.createdAt, nowIso);

  const acc = isRecord(o.account) ? o.account : {};
  const research: Record<Id, number> = {};
  if (isRecord(acc.research)) {
    for (const [k, v] of Object.entries(acc.research)) {
      const r = nonNegInt(v);
      if (r > 0) research[k] = r;
    }
  }

  const commanders: Record<Id, CommanderProgress> = {};
  if (isRecord(o.commanders)) {
    for (const [k, v] of Object.entries(o.commanders)) {
      const c = isRecord(v) ? v : {};
      const lv = Math.min(maxLevel, Math.max(1, nonNegInt(c.level, 1)));
      commanders[k] = { level: lv, exp: nonNegInt(c.exp) };
      if (typeof c.doctrine === 'string' && c.doctrine) commanders[k].doctrine = c.doctrine;
      if (isRecord(c.mastery)) { const m = clampMastery(c.mastery as Partial<MasteryAlloc>, MASTERY_MAX_POINTS); if (masteryUsed(m)) commanders[k].mastery = m; }
      if (typeof c.masteryAt === 'string' && c.masteryAt) commanders[k].masteryAt = c.masteryAt;
    }
  }

  const lo = isRecord(o.loadout) ? o.loadout : {};
  const loadout: Loadout = {
    mainCommanderId: typeof lo.mainCommanderId === 'string' ? lo.mainCommanderId : '',
    deputyId: typeof lo.deputyId === 'string' ? lo.deputyId : '',
    ...(typeof lo.allyId === 'string' && lo.allyId ? { allyId: lo.allyId } : {}),
  };

  const missions: Record<Id, MissionRecord> = {};
  if (isRecord(o.missions)) {
    for (const [k, v] of Object.entries(o.missions)) {
      const m = isRecord(v) ? v : {};
      missions[k] = {
        clears: nonNegInt(m.clears),
        bestTimeSec: typeof m.bestTimeSec === 'number' && Number.isFinite(m.bestTimeSec) && m.bestTimeSec >= 0 ? m.bestTimeSec : null,
        firstClearedAt: typeof m.firstClearedAt === 'string' ? m.firstClearedAt : null,
        ...(typeof m.bestWaves === 'number' && m.bestWaves > 0 ? { bestWaves: Math.floor(m.bestWaves) } : {}),
        ...(isDifficulty(m.bestDifficulty) ? { bestDifficulty: m.bestDifficulty } : {}),
      };
    }
  }

  const s = isRecord(o.settings) ? o.settings : {};
  const settings: SaveSettings = {
    defaultSpeed: s.defaultSpeed === 2 ? 2 : DEFAULT_SETTINGS.defaultSpeed,
    screenShake: typeof s.screenShake === 'boolean' ? s.screenShake : DEFAULT_SETTINGS.screenShake,
    sfxVolume:
      typeof s.sfxVolume === 'number' && Number.isFinite(s.sfxVolume)
        ? Math.min(1, Math.max(0, s.sfxVolume))
        : DEFAULT_SETTINGS.sfxVolume,
    dockSide: s.dockSide === 'left' ? 'left' : DEFAULT_SETTINGS.dockSide,
    ...(typeof s.unitColor === 'string' && s.unitColor ? { unitColor: s.unitColor } : {}),
  };

  // (1.5) 기록·도전 과제
  const rec = isRecord(o.records) ? o.records : null;
  const winsBy: Record<Id, number> = {};
  if (rec && isRecord(rec.winsBy)) for (const [k, v] of Object.entries(rec.winsBy)) { const n = nonNegInt(v); if (n > 0) winsBy[k] = n; }
  const records: SaveRecords = rec
    ? { battles: nonNegInt(rec.battles), wins: nonNegInt(rec.wins), kills: nonNegInt(rec.kills), playSeconds: nonNegInt(rec.playSeconds), winsBy }
    : { battles: 0, wins: 0, kills: 0, playSeconds: 0, winsBy };
  if (rec && nonNegInt(rec.expeditionsDone) > 0) records.expeditionsDone = nonNegInt(rec.expeditionsDone);
  if (rec && nonNegInt(rec.expeditionBest) > 0) records.expeditionBest = nonNegInt(rec.expeditionBest);
  // 심연 등반 기록
  if (rec && nonNegInt(rec.abyssBest) > 0) records.abyssBest = nonNegInt(rec.abyssBest);
  if (rec && nonNegInt(rec.abyssRuns) > 0) records.abyssRuns = nonNegInt(rec.abyssRuns);
  if (rec && isRecord(rec.abyssBestBy)) {
    const ab: Record<Id, number> = {};
    for (const [k, v] of Object.entries(rec.abyssBestBy)) { const n = nonNegInt(v); if (n > 0) ab[k] = n; }
    if (Object.keys(ab).length) records.abyssBestBy = ab;
  }
  // 5.20 개척 지도 기록
  for (const k of ['frontierRuns', 'frontierConquests', 'frontierBest'] as const) if (rec && nonNegInt(rec[k]) > 0) records[k] = nonNegInt(rec[k]);
  // (4.77) 표적 지휘관 승리
  if (rec && isRecord(rec.markedWinsBy)) {
    const mw: Record<Id, number> = {};
    for (const [k, v] of Object.entries(rec.markedWinsBy)) { const n = nonNegInt(v); if (n > 0) mw[k] = n; }
    if (Object.keys(mw).length) records.markedWinsBy = mw;
  }
  // (3.18) 내 플레이 기록: 모양이 맞는 줄만 남긴다
  if (rec && Array.isArray(rec.history)) {
    const OUT = ['victory', 'defeat', 'retreat'], DIFF = DIFFICULTIES.map((d) => d.id) as string[];
    records.history = rec.history.filter((l): l is PlayLog => isRecord(l) && typeof l.at === 'string' && typeof l.m === 'string' && typeof l.c === 'string'
      && OUT.includes(l.o as string) && DIFF.includes(l.d as string) && [l.t, l.b, l.k, l.u].every((x) => typeof x === 'number' && Number.isFinite(x))).slice(0, 300);
    // (5.163) 최고 난이도를 적기 전에 깬 작전은 남아 있는 플레이 기록에서 채운다
    for (const l of records.history) {
      const m = l.o === 'victory' ? missions[l.m] : undefined;
      if (m && m.clears > 0) m.bestDifficulty = higherDifficulty(m.bestDifficulty, l.d);
    }
  }
  const arena = rec ? sanitizeArenaLog(rec.arena) : [];
  if (arena.length) records.arena = arena;
  const achievements: Record<Id, string> = {};
  if (isRecord(o.achievements)) for (const [k, v] of Object.entries(o.achievements)) if (typeof v === 'string') achievements[k] = v;

  // (4.12) 일일 목표
  const dg = isRecord(o.dailyGoals) ? o.dailyGoals : null;
  let dailyGoals: SaveData['dailyGoals'];
  if (dg && typeof dg.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dg.date)) {
    const progress: Record<Id, number> = {};
    if (isRecord(dg.progress)) for (const [k, v] of Object.entries(dg.progress)) { const n = nonNegInt(v); if (n > 0) progress[k] = n; }
    const done = Array.isArray(dg.done) ? [...new Set(dg.done.filter((x): x is string => typeof x === 'string' && !!x))] : [];
    dailyGoals = { date: dg.date, progress, done };
  }

  // (4.15) 원정: 모양이 어긋나면 버린다 (이어 할 수 없는 원정은 없는 것과 같다)
  const expedition = sanitizeExpedition(o.expedition);
  const abyss = sanitizeAbyss(o.abyss);
  const frontier = sanitizeFrontier(o.frontier);

  return {
    saveVersion: CURRENT_SAVE_VERSION,
    createdAt,
    updatedAt: isoOr(o.updatedAt, createdAt),
    lastSeenGameVersion: typeof o.lastSeenGameVersion === 'string' ? o.lastSeenGameVersion : null,
    account: {
      frontierData: nonNegInt(acc.frontierData), research,
      ...(Array.isArray(acc.ownedColors) && acc.ownedColors.some((x) => typeof x === 'string')
        ? { ownedColors: [...new Set(acc.ownedColors.filter((x): x is string => typeof x === 'string' && !!x))] } : {}),
      ...(nonNegInt(acc.spent) > 0 ? { spent: nonNegInt(acc.spent) } : {}),
    },
    commanders,
    loadout,
    missions,
    settings,
    records,
    achievements,
    ...(dailyGoals ? { dailyGoals } : {}),
    ...(expedition ? { expedition } : {}),
    ...(abyss ? { abyss } : {}),
    ...(frontier ? { frontier } : {}),
  };
}

const FRONTIER_KIND_IDS = ['mine', 'spring', 'yard', 'watch', 'fort', 'lab'] as const;
/** 5.20 개척 지도: 모양이 어긋나면 버린다 */
function sanitizeFrontier(v: unknown): FrontierSave | undefined {
  if (!isRecord(v) || !Array.isArray(v.nodes) || !Array.isArray(v.owned)) return undefined;
  const nodes: FrontierSave['nodes'] = [];
  for (const n of v.nodes.slice(0, 40)) {
    if (!isRecord(n) || typeof n.id !== 'string' || !n.id || typeof n.missionId !== 'string' || !n.missionId) continue;
    const kind = FRONTIER_KIND_IDS.find((k) => k === n.kind);
    nodes.push({ id: n.id, ...(kind ? { kind } : {}), biome: typeof n.biome === 'string' ? n.biome : 'dust', missionId: n.missionId });
  }
  if (nodes.length < 3) return undefined;
  const ids = new Set(nodes.map((n) => n.id));
  const owned = [...new Set(v.owned.filter((x): x is string => typeof x === 'string' && (x === 'home' || ids.has(x))))];
  if (!owned.includes('home')) owned.unshift('home');
  const signals = nonNegInt(v.signals);
  if (signals < 1) return undefined;
  return {
    seed: nonNegInt(v.seed), nodes, owned, signals: Math.min(9, signals),
    difficulty: isDifficulty(v.difficulty) ? v.difficulty : 'normal',
    battles: nonNegInt(v.battles),
    ...(typeof v.target === 'string' && ids.has(v.target) ? { target: v.target } : {}),
  };
}

/** 심연 등반: 모양이 어긋나면 버린다 */
function sanitizeAbyss(v: unknown): AbyssSave | undefined {
  if (!isRecord(v)) return undefined;
  const c = isRecord(v.carry) ? v.carry : null;
  const floor = nonNegInt(v.floor);
  if (floor < 1 || typeof v.missionId !== 'string' || !v.missionId || typeof v.commanderId !== 'string' || !c) return undefined;
  const ratio = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 1);
  const ids = (x: unknown, max: number) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string' && !!y).slice(-max) : []);
  const units = Array.isArray(c.units)
    ? c.units.filter((u): u is { defId: string; hp: number } => isRecord(u) && typeof u.defId === 'string' && typeof u.hp === 'number')
      .slice(0, 40).map((u) => ({ defId: u.defId, hp: ratio(u.hp) }))
    : [];
  return {
    seed: nonNegInt(v.seed), floor, missionId: v.missionId, history: ids(v.history, 12), relics: ids(v.relics, 200), commanderId: v.commanderId,
    difficulty: isDifficulty(v.difficulty) ? v.difficulty : 'normal',
    carry: { baseHp: ratio(c.baseHp), units },
    ...(v.awaitingRelic === true ? { awaitingRelic: true } : {}),
  };
}

function sanitizeExpedition(v: unknown): ExpeditionSave | undefined {
  if (!isRecord(v)) return undefined;
  const ids = Array.isArray(v.missionIds) ? v.missionIds.filter((x): x is string => typeof x === 'string' && !!x) : [];
  const stage = nonNegInt(v.stage);
  const c = isRecord(v.carry) ? v.carry : null;
  if (!ids.length || stage >= ids.length || typeof v.commanderId !== 'string' || !c) return undefined;
  const ratio = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 1);
  const units = Array.isArray(c.units)
    ? c.units.filter((u): u is { defId: string; hp: number } => isRecord(u) && typeof u.defId === 'string' && typeof u.hp === 'number')
      .slice(0, 40).map((u) => ({ defId: u.defId, hp: ratio(u.hp) }))
    : [];
  return {
    seed: nonNegInt(v.seed), missionIds: ids, stage, commanderId: v.commanderId,
    difficulty: isDifficulty(v.difficulty) ? v.difficulty : 'normal',
    carry: { baseHp: ratio(c.baseHp), units, alloy: nonNegInt(c.alloy), ether: nonNegInt(c.ether) },
    picks: Array.isArray(v.picks) ? v.picks.filter((x): x is string => typeof x === 'string') : [],
    ...(v.awaitingSupply === true ? { awaitingSupply: true } : {}),
    ...(Array.isArray(v.sortie) && v.sortie.length ? { sortie: v.sortie.filter((x): x is string => typeof x === 'string').slice(0, 4) } : {}),
  };
}

export interface ReconcileCtx {
  commanderIds: string[];
  researchNodeIds: string[];
  /** 편성 가능한 추가 부관 id (DeputyDef 등). 생략 시 commanderIds 만 허용 */
  extraDeputyIds?: string[];
  /** 레벨 표 (expToReachLevel). 주면 저장된 레벨을 경험치에 맞춰 올린다 — 최대 레벨이 늘었을 때 (4.25) */
  expTable?: number[];
}

/** 현재 데이터 기준으로 세이브 보정: 신규 사령관 추가, 모르는 연구 제거, 편성 수정 */
export function reconcileSave(save: SaveData, ctx: ReconcileCtx): SaveData {
  const commanders = { ...save.commanders };
  for (const id of ctx.commanderIds) {
    if (!commanders[id]) commanders[id] = { level: 1, exp: 0 };
  }
  if (ctx.expTable) {
    const t = ctx.expTable;
    for (const [id, c] of Object.entries(commanders)) {
      let lv = 1;
      for (let l = 2; l < t.length; l++) { if (c.exp >= t[l]) lv = l; else break; }
      if (lv > c.level) commanders[id] = { ...c, level: lv };
    }
  }

  const known = new Set(ctx.researchNodeIds);
  const research: Record<Id, number> = {};
  for (const [k, v] of Object.entries(save.account.research)) {
    if (known.has(k)) research[k] = v;
  }

  const deputyPool = [...ctx.commanderIds, ...(ctx.extraDeputyIds ?? [])];
  let main = save.loadout.mainCommanderId;
  let deputy = save.loadout.deputyId;
  if (!ctx.commanderIds.includes(main)) main = ctx.commanderIds[0] ?? main;
  if (!deputyPool.includes(deputy) || deputy === main) {
    deputy = deputyPool.find((id) => id !== main) ?? deputy;
  }

  // AI 아군: 있는 사령관이고 주력과 달라야 한다
  const ally = save.loadout.allyId && ctx.commanderIds.includes(save.loadout.allyId) && save.loadout.allyId !== main ? save.loadout.allyId : undefined;
  return { ...save, account: { ...save.account, research }, commanders, loadout: { mainCommanderId: main, deputyId: deputy, ...(ally ? { allyId: ally } : {}) } };
}

/* ───────────────────────────── localStorage 레이어 ───────────────────────────── */

/** 접근 불가(사생활 보호 모드 등)면 null */
function getStorage(): Storage | null {
  try {
    const s = globalThis.localStorage;
    return s ?? null;
  } catch {
    return null;
  }
}

/** 더 새로운 버전 세이브를 만났을 때 true — 덮어쓰기 차단 */
let writeBlocked = false;
export function isWriteBlocked(): boolean {
  return writeBlocked;
}

export type LoadStatus =
  | 'loaded'        // 정상
  | 'new'           // 저장된 세이브 없음 → 새로 생성
  | 'migrated'      // 구버전 → 변환됨
  | 'corrupt'       // 손상 → 백업 후 새로 생성
  | 'newerVersion'  // 신버전 세이브 → 읽기 전용(덮어쓰기 차단), 임시 기본 세이브 반환
  | 'unavailable';  // localStorage 사용 불가 → 메모리 세이브

export interface LoadResult {
  save: SaveData;
  status: LoadStatus;
  /** UI 알림용 한국어 메시지 (정상이면 undefined) */
  message?: string;
  migratedFrom?: number;
  /** 손상 세이브 백업 키 */
  corruptBackupKey?: string;
}

export type LoadCtx = DefaultSaveOpts & ReconcileCtx & { maxLevel?: number };

export function loadSave(ctx: LoadCtx): LoadResult {
  const fresh = (): SaveData => reconcileSave(createDefaultSave(ctx), ctx);
  const storage = getStorage();
  if (!storage) {
    return { save: fresh(), status: 'unavailable', message: '브라우저 저장소를 사용할 수 없어 진행 상황이 저장되지 않습니다.' };
  }

  let rawText: string | null;
  try {
    rawText = storage.getItem(SAVE_KEY);
  } catch {
    return { save: fresh(), status: 'unavailable', message: '저장소를 읽을 수 없습니다.' };
  }
  if (rawText === null) {
    writeBlocked = false;
    return { save: fresh(), status: 'new' };
  }

  let parsed: unknown;
  let parseOk = true;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parseOk = false;
  }
  const result: MigrateResult = parseOk
    ? migrateSave(parsed, { maxLevel: ctx.maxLevel })
    : { ok: false, error: '세이브 파일이 손상되었습니다.' };

  if (!result.ok) {
    if (result.newerVersion) {
      writeBlocked = true; // 기존 세이브 보존
      return { save: fresh(), status: 'newerVersion', message: result.error };
    }
    const key = `${SAVE_KEY}.corrupt-${Date.now()}`;
    let backedUp = true;
    try {
      storage.setItem(key, rawText);
    } catch {
      backedUp = false;
    }
    writeBlocked = false;
    return {
      save: fresh(),
      status: 'corrupt',
      corruptBackupKey: backedUp ? key : undefined,
      message: `${result.error} ${backedUp ? `원본은 '${key}' 로 백업했습니다.` : '백업에도 실패했습니다.'} 새 세이브로 시작합니다.`,
    };
  }

  writeBlocked = false;
  const save = reconcileSave(result.data, ctx);
  if (result.migratedFrom !== null) {
    // 변환 전 원본을 보존한 뒤 새 형식으로 저장
    try {
      storage.setItem(`${SAVE_KEY}.v${result.migratedFrom}-backup`, rawText);
    } catch { /* 백업 실패는 무시 */ }
    const w = writeSave(save);
    return { save: w.ok ? w.save : save, status: 'migrated', migratedFrom: result.migratedFrom, message: `이전 버전(v${result.migratedFrom}) 세이브를 최신 형식으로 변환했습니다.` };
  }
  return { save, status: 'loaded' };
}

export type WriteResult = { ok: true; save: SaveData } | { ok: false; error: string };

/** 저장된 세이브에 있는 아레나 전적 (못 읽으면 없음) */
function storedArena(storage: Storage): ArenaLog[] {
  try { return sanitizeArenaLog(JSON.parse(storage.getItem(SAVE_KEY) ?? 'null')?.records?.arena); } catch { return []; }
}

/**
 * 저장. updatedAt 을 갱신한 새 객체를 돌려준다 (keepStamp: 저장 시각을 그대로 둔다).
 * 본편을 켜 둔 채 다른 탭에서 아레나를 하면 본편은 새 전적을 모른다. 덮어써 지우지 않도록 저장된 전적과 합친다.
 */
export function writeSave(save: SaveData, opts?: { keepStamp?: boolean }): WriteResult {
  if (writeBlocked) return { ok: false, error: '더 새로운 버전의 세이브가 있어 저장하지 않습니다.' };
  const storage = getStorage();
  if (!storage) return { ok: false, error: '브라우저 저장소를 사용할 수 없습니다.' };
  const stamped: SaveData = { ...withArenaLogs(save, storedArena(storage)), updatedAt: opts?.keepStamp ? save.updatedAt : new Date().toISOString() };
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(stamped));
    return { ok: true, save: stamped };
  } catch (e) {
    return { ok: false, error: `저장 실패(용량 초과 등): ${e instanceof Error ? e.message : String(e)}` };
  }
}

/** 세이브 삭제 (사용자가 명시적으로 초기화할 때만 호출) */
export function resetSave(): boolean {
  const storage = getStorage();
  writeBlocked = false;
  if (!storage) return false;
  try {
    storage.removeItem(SAVE_KEY);
    return true;
  } catch {
    return false;
  }
}

/* ───────────────────────────── 되돌리기 지점 (2.0) ─────────────────────────────
 * 출격할 때마다 그 직전 세이브를 최근 5개까지 따로 적어 둔다.
 * 기기 연동·파일 불러오기로 진행이 꼬였을 때 정비 화면에서 되돌릴 수 있다.
 */
export const RESTORE_KEY = 'astra-frontier.restorePoints';
const RESTORE_KEEP = 5;
export interface RestorePoint { at: string; label: string; json: string }

export function listRestorePoints(): RestorePoint[] {
  const storage = getStorage();
  try {
    const v = JSON.parse(storage?.getItem(RESTORE_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((p) => isRecord(p) && typeof p.json === 'string' && typeof p.at === 'string') as RestorePoint[] : [];
  } catch { return []; }
}

export function pushRestorePoint(save: SaveData, label: string, now = new Date()): void {
  const storage = getStorage();
  if (!storage || writeBlocked) return;
  const list = [{ at: now.toISOString(), label, json: JSON.stringify(save) }, ...listRestorePoints()].slice(0, RESTORE_KEEP);
  try { storage.setItem(RESTORE_KEY, JSON.stringify(list)); } catch { /* 용량이 모자라면 건너뛴다 */ }
}

/** 되돌리기 지점을 세이브로 (변환·정리 포함). 호출 측에서 reconcileSave 후 저장 */
export function readRestorePoint(i: number, opts?: { maxLevel?: number }): MigrateResult {
  const p = listRestorePoints()[i];
  if (!p) return { ok: false, error: '되돌리기 지점을 찾을 수 없습니다.' };
  try { return migrateSave(JSON.parse(p.json), opts); } catch { return { ok: false, error: '되돌리기 지점이 손상되었습니다.' }; }
}

/* ───────────────────────────── 내보내기 / 가져오기 ───────────────────────────── */

export function exportSaveJson(save: SaveData): string {
  return JSON.stringify(save, null, 2);
}

/** 파일 다운로드 (astra-frontier-save-YYYYMMDD.json). 브라우저가 아니면 false */
export function downloadSaveFile(save: SaveData, now: Date = new Date()): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  try {
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const blob = new Blob([exportSaveJson(save)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astra-frontier-save-${ymd}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

/** 가져오기: 파싱 + 마이그레이션. 호출 측에서 reconcileSave 후 writeSave 할 것 */
export function importSaveJson(text: string, opts?: { maxLevel?: number }): MigrateResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'JSON 형식이 올바르지 않습니다.' };
  }
  return migrateSave(parsed, opts);
}

/* ───────────────────────────── 성장 헬퍼 (순수) ───────────────────────────── */

/** 누적 EXP → 레벨 (1..maxCommanderLevel) */
export function levelFromExp(exp: number, progression: ProgressionDef): number {
  let level = 1;
  for (let l = 2; l <= progression.maxCommanderLevel; l++) {
    const need = progression.expToReachLevel[l];
    if (need === undefined || exp < need) break;
    level = l;
  }
  return level;
}

/** 다음 레벨까지 남은 EXP. 최대 레벨이면 null */
export function expToNextLevel(exp: number, progression: ProgressionDef): number | null {
  const level = levelFromExp(exp, progression);
  if (level >= progression.maxCommanderLevel) return null;
  const need = progression.expToReachLevel[level + 1];
  return need === undefined ? null : Math.max(0, need - exp);
}

export interface MissionResultInput {
  missionId: Id;
  /** [0] = 주력 사령관(100%), 나머지 = 부관(50%) */
  commanderIds: string[];
  rewards: MissionRewardDef;
  clearTimeSec: number;
  victory: boolean;
  /** (5.163) 치른 난이도: 성공하면 작전 기록에 가장 높은 것을 남긴다 */
  difficulty?: Difficulty;
  /** 승리가 아닐 때의 보상 비율 (partialRewardRatio). 없으면 패배 30% */
  ratio?: number;
  /** 난이도 보상 배율 (기본 1). 보너스 목표 보상에는 곱하지 않는다 */
  rewardMul?: number;
  /** 달성한 보너스 목표 보상 (승패·비율과 무관하게 전액) */
  bonus?: { commanderExp: number; frontierData: number };
  /** 5.12 보상형 출격 보급품 배율 (데이터·경험치 따로) */
  supplyMul?: { data: number; exp: number };
  progression: ProgressionDef;
  now?: Date;
}
export interface MissionResultOutput {
  save: SaveData;
  levelUps: Array<{ commanderId: string; from: number; to: number }>;
  gainedFrontierData: number;
}

const DEPUTY_RATIO = 0.5;

/** 3.36.1 경험치 받는 사령관: 주력 100%, 사령관이기도 한 부관 50%, AI 협동 사령관 50%. 같은 사령관은 한 번만 (먼저 나온 몫).
 *  첫 칸이 늘 주력이고, 그 뒤는 모두 DEPUTY_RATIO 를 받는다 (applyMissionResult·applyEndlessResult 의 순서 규칙). */
export function expRecipients(lo: { mainCommanderId: string; deputyId?: string; allyId?: string }, commanderIds: string[]): Array<{ id: string; role: 'main' | 'deputy' | 'ally'; ratio: number }> {
  const out: Array<{ id: string; role: 'main' | 'deputy' | 'ally'; ratio: number }> = [];
  const add = (id: string | undefined, role: 'main' | 'deputy' | 'ally') => {
    if (!id || !commanderIds.includes(id) || out.some((r) => r.id === id)) return;
    out.push({ id, role, ratio: out.length === 0 ? 1 : DEPUTY_RATIO });
  };
  add(lo.mainCommanderId, 'main');
  add(lo.deputyId, 'deputy');
  add(lo.allyId, 'ally');
  return out;
}

/**
 * 승리하지 못했을 때 받는 보상 비율. progress = 미션 진행도(0~1).
 * 패배: 20% + 진행도×60% (끝까지 버티다 진 것도 인정)
 * 중도 철수: 진행도×60% (시작하자마자 나가서 보상만 받는 것 방지)
 */
export function partialRewardRatio(outcome: 'defeat' | 'retreat', progress: number): number {
  const p = Math.max(0, Math.min(1, progress));
  return Math.round(((outcome === 'defeat' ? 0.2 : 0) + 0.6 * p) * 100) / 100;
}

/** 미션 결과 반영. 승리: 전액 + 최초 승리 시 보너스 / 패배·철수: ratio 만큼, 클리어 기록 없음 */
export function applyMissionResult(save: SaveData, input: MissionResultInput): MissionResultOutput {
  const { missionId, rewards, victory, progression } = input;
  const prev = save.missions[missionId];
  const firstClear = victory && (!prev || prev.clears === 0);
  const ratio = victory ? 1 : input.ratio ?? 0.3;

  const baseExp = rewards.commanderExp + (firstClear ? rewards.firstClearBonus?.commanderExp ?? 0 : 0);
  const baseData = rewards.frontierData + (firstClear ? rewards.firstClearBonus?.frontierData ?? 0 : 0);
  const mul = input.rewardMul ?? 1;
  const rr = researchRewardMul(save.account.research);
  const sm = input.supplyMul ?? { data: 1, exp: 1 };
  const gainedFrontierData = Math.round(baseData * ratio * mul * rr.data * sm.data) + (input.bonus?.frontierData ?? 0);

  const commanders = { ...save.commanders };
  const levelUps: MissionResultOutput['levelUps'] = [];
  input.commanderIds.forEach((id, i) => {
    const gain = Math.round((baseExp * ratio * mul * rr.exp * sm.exp + (input.bonus?.commanderExp ?? 0)) * (i === 0 ? 1 : DEPUTY_RATIO));
    const cur = commanders[id] ?? { level: 1, exp: 0 };
    const exp = cur.exp + gain;
    const level = Math.max(cur.level, levelFromExp(exp, progression));
    commanders[id] = { ...cur, level, exp };
    if (level > cur.level) levelUps.push({ commanderId: id, from: cur.level, to: level });
  });

  const missions = { ...save.missions };
  if (victory) {
    const best = prev?.bestTimeSec ?? null;
    const top = higherDifficulty(prev?.bestDifficulty, input.difficulty);
    missions[missionId] = {
      clears: (prev?.clears ?? 0) + 1,
      bestTimeSec: best === null ? input.clearTimeSec : Math.min(best, input.clearTimeSec),
      firstClearedAt: prev?.firstClearedAt ?? (input.now ?? new Date()).toISOString(),
      ...(prev?.bestWaves ? { bestWaves: prev.bestWaves } : {}),
      ...(top ? { bestDifficulty: top } : {}),
    };
  }

  return {
    save: {
      ...save,
      account: { ...save.account, frontierData: save.account.frontierData + gainedFrontierData },
      commanders,
      missions,
    },
    levelUps,
    gainedFrontierData,
  };
}

/* ───────────────────────────── 연구 구매 ───────────────────────────── */

export type PurchaseResult =
  | { ok: true; save: SaveData }
  | { ok: false; reason: 'maxRank' | 'requires' | 'cost' | 'invalid'; message: string };

export function purchaseResearch(save: SaveData, node: ResearchNodeDef): PurchaseResult {
  const rank = save.account.research[node.id] ?? 0;
  if (rank >= node.maxRank) return { ok: false, reason: 'maxRank', message: '이미 최대 단계입니다.' };

  const cost = node.costPerRank[rank];
  if (cost === undefined) return { ok: false, reason: 'invalid', message: '비용 정보가 없습니다.' };

  if (node.requiresMission && !((save.missions[node.requiresMission]?.clears ?? 0) > 0)) {
    return { ok: false, reason: 'requires', message: '아직 열리지 않은 연구입니다.' };
  }
  for (const req of node.requires ?? []) {
    if ((save.account.research[req.nodeId] ?? 0) < req.rank) {
      return { ok: false, reason: 'requires', message: `선행 연구 필요: ${req.nodeId} ${req.rank}단계` };
    }
  }
  if (save.account.frontierData < cost) {
    return { ok: false, reason: 'cost', message: `개척 데이터가 부족합니다. (필요 ${cost})` };
  }

  return {
    ok: true,
    save: {
      ...save,
      account: {
        ...save.account,
        frontierData: save.account.frontierData - cost,
        research: { ...save.account.research, [node.id]: rank + 1 },
      },
    },
  };
}

/** 심화 연구 한 단계: 궤도 연구 갈래를 끝까지 올린 뒤에 열리고, 단계마다 값이 오른다 */
export function purchaseDeepResearch(save: SaveData, def: DeepResearchDef): PurchaseResult {
  const level = save.account.research[def.id] ?? 0;
  if (level >= DEEP_MAX_LEVEL) return { ok: false, reason: 'maxRank', message: '이미 최대 단계입니다.' };
  if (!deepOpen(def, save.account.research)) return { ok: false, reason: 'requires', message: '아직 열리지 않은 연구입니다.' };
  const cost = deepCost(level);
  if (save.account.frontierData < cost) return { ok: false, reason: 'cost', message: `개척 데이터가 부족합니다. (필요 ${cost})` };
  return {
    ok: true,
    save: { ...save, account: { ...save.account, frontierData: save.account.frontierData - cost, research: { ...save.account.research, [def.id]: level + 1 } } },
  };
}

/* ───────────────────── (4.10) 사령관 훈련소 · 부대 색 구매 ───────────────────── */

/** 훈련 한 번에 오르는 경험치 */
export const TRAIN_EXP = 150;
/** 훈련 한 번 값: 레벨이 오를수록 비싸다. 작전보다 효율이 낮게 (1레벨 40, 9레벨 160) */
export const trainCost = (level: number) => 40 + 15 * (Math.max(1, level) - 1);

export type SpendResult = { ok: true; save: SaveData; gained?: number } | { ok: false; message: string };

/** 데이터로 사령관 경험치를 산다. 최대 레벨에 닿는 만큼만 오르고, 최대 레벨이면 살 수 없다 */
export function trainCommander(save: SaveData, commanderId: Id, progression: ProgressionDef): SpendResult {
  const cur = save.commanders[commanderId] ?? { level: 1, exp: 0 };
  const cap = progression.expToReachLevel[progression.maxCommanderLevel] ?? 0;
  const level = levelFromExp(cur.exp, progression);
  if (level >= progression.maxCommanderLevel || cur.exp >= cap) return { ok: false, message: '이미 최대 레벨입니다.' };
  const cost = trainCost(level);
  if (save.account.frontierData < cost) return { ok: false, message: `개척 데이터가 부족합니다. (필요 ${cost})` };
  const exp = Math.min(cap, cur.exp + TRAIN_EXP);
  const nextLevel = Math.max(cur.level, levelFromExp(exp, progression));
  return {
    ok: true,
    gained: exp - cur.exp,
    save: {
      ...save,
      account: { ...save.account, frontierData: save.account.frontierData - cost, spent: (save.account.spent ?? 0) + cost },
      commanders: { ...save.commanders, [commanderId]: { ...cur, exp, level: nextLevel } },
    },
  };
}

/** 데이터로 부대 색을 산다 */
export function buyUnitColor(save: SaveData, colorId: Id, price: number): SpendResult {
  const owned = save.account.ownedColors ?? [];
  if (owned.includes(colorId)) return { ok: false, message: '이미 가진 색입니다.' };
  if (save.account.frontierData < price) return { ok: false, message: `개척 데이터가 부족합니다. (필요 ${price})` };
  return {
    ok: true,
    save: {
      ...save,
      account: { ...save.account, frontierData: save.account.frontierData - price, spent: (save.account.spent ?? 0) + price, ownedColors: [...owned, colorId] },
    },
  };
}

/** (4.19) 개척 데이터를 쓴다 (출격 보급품 등). 쓴 만큼 spent 에 적어 두어 두 기기 저장 합치기에서도 맞는다 */
export function spendFrontierData(save: SaveData, cost: number): SpendResult {
  const c = Math.max(0, Math.round(cost));
  if (c === 0) return { ok: true, save };
  if (save.account.frontierData < c) return { ok: false, message: `개척 데이터가 부족합니다. (필요 ${c})` };
  return { ok: true, save: { ...save, account: { ...save.account, frontierData: save.account.frontierData - c, spent: (save.account.spent ?? 0) + c } } };
}

// 타입 재노출 (SaveDataV1 은 마이그레이션 문서/테스트에서 참조)
/* ───────────────────────────── 무한 모드 결과 ───────────────────────────── */

export interface EndlessResultInput {
  missionId: string;
  /** [0] = 주력(100%), 나머지 = 부관(50%) */
  commanderIds: string[];
  wavesCleared: number;
  reward: { commanderExp: number; frontierData: number };
  progression: ProgressionDef;
  /** 테스트 옵션(전체 해금) 사용 시 보상 없음, 기록도 남기지 않음 */
  noReward?: boolean;
}

/** 무한 모드는 패배·자진 종료 모두 막은 웨이브만큼 전액 지급 (끝이 반드시 오는 모드이므로) */
export function applyEndlessResult(save: SaveData, input: EndlessResultInput): MissionResultOutput {
  if (input.noReward) return { save, levelUps: [], gainedFrontierData: 0 };
  const rr = researchRewardMul(save.account.research);
  const data = Math.round(input.reward.frontierData * rr.data);
  const commanders = { ...save.commanders };
  const levelUps: MissionResultOutput['levelUps'] = [];
  input.commanderIds.forEach((id, i) => {
    const prev = commanders[id] ?? { level: 1, exp: 0 };
    const gain = Math.round(input.reward.commanderExp * rr.exp * (i === 0 ? 1 : DEPUTY_RATIO));
    const exp = prev.exp + gain;
    const level = Math.max(prev.level, levelFromExp(exp, input.progression));
    if (level > prev.level) levelUps.push({ commanderId: id, from: prev.level, to: level });
    commanders[id] = { ...prev, level, exp };
  });
  const rec = save.missions[input.missionId] ?? { clears: 0, bestTimeSec: null, firstClearedAt: null };
  const missions = {
    ...save.missions,
    [input.missionId]: { ...rec, clears: rec.clears + 1, bestWaves: Math.max(rec.bestWaves ?? 0, input.wavesCleared) },
  };
  return {
    save: {
      ...save,
      commanders,
      missions,
      account: { ...save.account, frontierData: save.account.frontierData + data },
    },
    levelUps,
    gainedFrontierData: data,
  };
}

/** 업데이트 기록을 확인했음을 표시 (게임 버전 N.N.N) */
export function markChangelogSeen(save: SaveData, gameVersion: string): SaveData {
  return save.lastSeenGameVersion === gameVersion ? save : { ...save, lastSeenGameVersion: gameVersion };
}

export type { SaveDataV1 };

/** (3.20) 지휘 숙련 배분. 가진 점수를 넘으면 잘라 낸다. 다시 나누기는 공짜 */
export function setMastery(save: SaveData, commanderId: Id, alloc: Partial<MasteryAlloc>, progression: ProgressionDef): SaveData {
  const cur = save.commanders[commanderId];
  if (!cur) return save;
  const m = clampMastery(alloc, masteryPoints(cur.exp, progression));
  const next = { ...cur, masteryAt: new Date().toISOString() };
  if (masteryUsed(m)) next.mastery = m; else delete next.mastery;
  return { ...save, commanders: { ...save.commanders, [commanderId]: next } };
}

/** (3.20) 전투에 넘길 배분: 지금 가진 점수 안으로 맞춘 것 */
export function masteryFor(save: SaveData, commanderId: Id | undefined, progression: ProgressionDef): MasteryAlloc | undefined {
  const cur = commanderId ? save.commanders[commanderId] : undefined;
  if (!cur?.mastery) return undefined;
  const m = clampMastery(cur.mastery, masteryPoints(cur.exp, progression));
  return masteryUsed(m) ? m : undefined;
}

/** 5.8 승천 레벨 (주력·AI 아군). 승천하는 사령관만 0 보다 크다 */
export function ascFor(save: SaveData, mainId: Id | undefined, allyId: Id | undefined, progression: ProgressionDef): { main?: number; ally?: number } | undefined {
  const of = (id: Id | undefined) => (id ? ascensionOf(id, save.commanders[id]?.exp ?? 0, progression) : 0);
  const main = of(mainId), ally = allyId && allyId !== mainId ? of(allyId) : 0;
  return main > 0 || ally > 0 ? { main, ally } : undefined;
}
