/**
 * 5.20 개척 지도: 지역을 하나씩 점령해 가는 긴 도전.
 * - 지도 = 본진 하나 + 8열 × 2줄 지역 16개 + 맨 끝 거점(보스) 하나. 본진에서 거점까지 가장 짧게 가면 전투 9번.
 * - 내가 가진 지역과 길로 이어진 지역만 칠 수 있다. 길은 같은 줄 옆 열, 같은 열 위아래로만 나 있다
 *   (그래서 어느 줄을 따라갈지, 다른 줄로 건너가며 지역을 더 모을지가 갈림길이 된다).
 * - 지역 전투 = 이미 깬 이야기 작전 하나 (원정·심연과 같은 후보). 지도를 만들 때 정해 둔다.
 *   지역의 땅(바이옴)과 같은 작전을 먼저 고르고, 오른쪽 열일수록 뒤쪽(어려운) 작전을 고른다.
 * - 오른쪽 열일수록 적이 세진다: 열마다 체력 +6%, 공격력 +4%. 거점은 보스가 나오는 작전에 조금 더 세다.
 * - 지역을 점령하면 그 지역의 이점이 그 뒤 모든 전투에 붙는다 (같은 종류는 쌓인다).
 * - 보급 신호 3개: 지거나 물러나면 하나 잃는다. 다 잃으면 거기서 끝나고, 점령한 지역 수만큼 데이터를 더 준다.
 * - 거점을 점령하면 정복. 점령한 지역 보상에 정복 보상을 더 준다.
 * 사령관은 전투마다 마음대로 고른다. 전투마다 받는 보상은 평소와 같다.
 */
import type { Difficulty, FrontierSave, Id, MissionDef, SaveData, StatModifier } from '../engine/types';
export type { FrontierSave };
import { expeditionPool } from './expedition';
import { hasBoss } from './abyssClimb';

/** 이 작전을 한 번 깨면 열린다 (5장 마지막 작전 「하늘문」) */
export const FRONTIER_UNLOCK_MISSION = 'skyGate';
export const FRONTIER_UNLOCK_TEXT = '5장 「하늘문」을 깨면 열립니다';
/** 열 수 (본진과 거점 사이) */
export const FRONTIER_COLS = 8;
/** 처음 주는 보급 신호 */
export const FRONTIER_SIGNALS = 3;
/** 열마다 적이 세지는 정도 (더해서 쌓인다) */
export const FRONTIER_HP_STEP = 0.06;
export const FRONTIER_DMG_STEP = 0.04;
/** 거점에 더 얹는 적 강화 */
export const FRONTIER_BOSS_HP = 0.1;
export const FRONTIER_BOSS_DMG = 0.05;
/** 끝날 때: 점령한 지역 하나에 이만큼, 정복하면 이만큼 더 */
export const FRONTIER_PER_REGION = 20;
export const FRONTIER_CONQUEST_BONUS = 300;

export const HOME_ID = 'home';
export const BOSS_ID = 'boss';

/* ───────────── 지역 종류 ───────────── */

export type FrontierKind = 'mine' | 'spring' | 'yard' | 'watch' | 'fort' | 'lab';

export interface FrontierKindDef {
  id: FrontierKind;
  name: string;
  /** 지역 하나의 효과 (짧게) */
  short: string;
  /** 설명 한 줄 */
  text: string;
  color: string;
  /** 지역 n 개를 가졌을 때의 수정자 */
  mods: (n: number) => StatModifier[];
  /** 공세가 늦게 오는 정도 (지역 하나에) */
  waveTime?: number;
}

export const FRONTIER_KINDS: FrontierKindDef[] = [
  { id: 'mine', name: '광산', short: '시작 자재 +80', text: '전투를 자재 80 더 갖고 시작합니다.', color: '#e0b04f',
    mods: (n) => [{ stat: 'startAlloy', op: 'add', value: 80 * n }] },
  { id: 'spring', name: '에테르 샘', short: '시작 에테르 +40', text: '전투를 에테르 40 더 갖고 시작합니다.', color: '#6fd3ff',
    mods: (n) => [{ stat: 'startEther', op: 'add', value: 40 * n }] },
  { id: 'yard', name: '조선소', short: '생산 시간 -8%', text: '병력을 뽑는 시간이 8% 짧아집니다.', color: '#9fe07a',
    mods: (n) => [{ stat: 'buildTime', op: 'mul', value: -0.08 * n }] },
  { id: 'watch', name: '관측소', short: '공세 5% 늦게', text: '정해진 시각에 오는 적 공세가 5% 늦게 옵니다.', color: '#c3a6ff',
    mods: () => [], waveTime: 0.05 },
  { id: 'fort', name: '요새', short: '기지 내구 +10%', text: '기지가 받는 피해가 9% 줄어듭니다. 기지 내구가 10% 늘어난 것과 같습니다.', color: '#c9ced8',
    mods: (n) => [{ stat: 'baseDamageTaken', op: 'mul', value: Math.max(-0.6, -0.09 * n) }] },
  { id: 'lab', name: '연구소', short: '스킬 대기 -6%', text: '스킬 재사용 대기 시간이 6% 짧아집니다.', color: '#ff9fd6',
    mods: (n) => [{ stat: 'skillCooldown', op: 'mul', value: -0.06 * n }] },
];
export const frontierKindById = new Map(FRONTIER_KINDS.map((k) => [k.id, k]));

/* ───────────── 지도 ───────────── */

export type FrontierNode = FrontierSave['nodes'][number];

/** 지역 id: c{열}{a=윗줄|b=아랫줄} */
export const nodeId = (col: number, row: 0 | 1) => `c${col}${row ? 'b' : 'a'}`;
/** 지역의 열 (본진 0, 거점 FRONTIER_COLS+1) */
export function colOf(id: Id): number {
  if (id === HOME_ID) return 0;
  if (id === BOSS_ID) return FRONTIER_COLS + 1;
  return Number(id.slice(1, -1)) || 0;
}
export const rowOf = (id: Id): 0 | 1 => (id.endsWith('b') ? 1 : 0);

/** 길로 이어진 지역 */
export function neighbors(id: Id): Id[] {
  const c = colOf(id);
  if (id === HOME_ID) return [nodeId(1, 0), nodeId(1, 1)];
  if (id === BOSS_ID) return [nodeId(FRONTIER_COLS, 0), nodeId(FRONTIER_COLS, 1)];
  const r = rowOf(id);
  const out: Id[] = [nodeId(c, r === 0 ? 1 : 0)];
  out.push(c === 1 ? HOME_ID : nodeId(c - 1, r));
  out.push(c === FRONTIER_COLS ? BOSS_ID : nodeId(c + 1, r));
  return out;
}

/** 모든 길 (그리기용, 한 번씩) */
export function frontierEdges(): Array<[Id, Id]> {
  const ids = [HOME_ID, ...Array.from({ length: FRONTIER_COLS }, (_, i) => [nodeId(i + 1, 0), nodeId(i + 1, 1)]).flat(), BOSS_ID];
  const seen = new Set<string>();
  const out: Array<[Id, Id]> = [];
  for (const a of ids) for (const b of neighbors(a)) {
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (!seen.has(k)) { seen.add(k); out.push([a, b]); }
  }
  return out;
}

/** 작은 난수 (seed 가 같으면 같은 순서) */
function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const biomeOf = (m: MissionDef) => m.map.terrain.biome ?? 'dust';

/** 열렸는가 */
export const frontierUnlocked = (clears: (id: Id) => number) => clears(FRONTIER_UNLOCK_MISSION) > 0;
/** 지역에 나올 수 있는 작전: 원정과 같다 */
export const frontierPool = expeditionPool;

/**
 * 지도 만들기. 후보 작전이 없으면 null.
 * - 지역 16개의 종류: 여섯 종류를 두 번씩 + 넷을 더 (seed 로 섞는다). 같은 열 두 지역은 종류가 다르다.
 * - 땅: 후보 작전들에 있는 땅에서 고른다. 같은 열 두 지역은 되도록 다르게.
 * - 작전: 땅이 같고, 열에 맞는 난이도(작전 순서)이고, 아직 다른 지역에 안 쓴 것일수록 앞.
 * - 거점: 보스가 나오는 작전 가운데 뒤쪽 것.
 */
export function makeFrontierNodes(pool: MissionDef[], seed: number): FrontierNode[] | null {
  if (!pool.length) return null;
  const r = rng(seed * 7 + 11);
  const sorted = [...pool].sort((a, b) => a.order - b.order);
  const kinds: FrontierKind[] = [...FRONTIER_KINDS.map((k) => k.id), ...FRONTIER_KINDS.map((k) => k.id)];
  const extra = FRONTIER_KINDS.map((k) => k.id);
  while (kinds.length < FRONTIER_COLS * 2) kinds.push(extra.splice(Math.floor(r() * extra.length), 1)[0]);
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  // 같은 열 두 지역이 같은 종류면 다음 열과 바꾼다
  for (let c = 0; c < FRONTIER_COLS; c++) {
    if (kinds[c * 2] !== kinds[c * 2 + 1]) continue;
    const j = kinds.findIndex((k, i) => Math.floor(i / 2) !== c && k !== kinds[c * 2] && kinds[(i ^ 1)] !== kinds[c * 2]);
    if (j >= 0) [kinds[c * 2 + 1], kinds[j]] = [kinds[j], kinds[c * 2 + 1]];
  }
  const biomes = [...new Set(sorted.map(biomeOf))];
  const used = new Map<Id, number>();
  const pick = (cands: MissionDef[], target: number, biome: string | null) => {
    let best: MissionDef = cands[0], score = Infinity;
    for (const m of cands) {
      const rank = sorted.indexOf(m) / Math.max(1, sorted.length - 1);
      const s = Math.abs(rank - target) * 3 + (biome && biomeOf(m) !== biome ? 1.2 : 0) + (used.get(m.id) ?? 0) * 2 + r() * 0.6;
      if (s < score) { score = s; best = m; }
    }
    used.set(best.id, (used.get(best.id) ?? 0) + 1);
    return best;
  };
  const out: FrontierNode[] = [];
  for (let c = 1; c <= FRONTIER_COLS; c++) {
    const target = FRONTIER_COLS > 1 ? (c - 1) / (FRONTIER_COLS - 1) * 0.9 : 0;
    let prevBiome = '';
    for (const row of [0, 1] as const) {
      const choices = biomes.filter((b) => b !== prevBiome);
      const biome = (choices.length ? choices : biomes)[Math.floor(r() * (choices.length || biomes.length))];
      const m = pick(sorted, target, biome);
      prevBiome = biomeOf(m);
      out.push({ id: nodeId(c, row), kind: kinds[(c - 1) * 2 + row], biome: biomeOf(m), missionId: m.id });
    }
  }
  const bosses = sorted.filter(hasBoss);
  const late = bosses.slice(Math.floor(bosses.length / 2));
  const bm = late.length ? late[Math.floor(r() * late.length)] : sorted[sorted.length - 1];
  out.push({ id: BOSS_ID, biome: biomeOf(bm), missionId: bm.id });
  return out;
}

/** 지도 시작. 후보 작전이 없으면 null */
export function startFrontier(pool: MissionDef[], seed: number, difficulty: Difficulty): FrontierSave | null {
  const nodes = makeFrontierNodes(pool, seed);
  if (!nodes) return null;
  return { seed, nodes, owned: [HOME_ID], signals: FRONTIER_SIGNALS, difficulty, battles: 0 };
}

/** 지금 칠 수 있는 지역 (가진 지역과 이어진, 아직 안 가진 지역) */
export function attackable(run: Pick<FrontierSave, 'owned'>): Id[] {
  const owned = new Set(run.owned);
  const out = new Set<Id>();
  for (const o of run.owned) for (const n of neighbors(o)) if (!owned.has(n)) out.add(n);
  return [...out];
}

/** 지역의 적 강화 배율 */
export function nodeScale(id: Id): { hp: number; dmg: number } {
  const c = colOf(id);
  const boss = id === BOSS_ID;
  const n = Math.max(0, c - 1);
  return {
    hp: 1 + FRONTIER_HP_STEP * n + (boss ? FRONTIER_BOSS_HP : 0),
    dmg: 1 + FRONTIER_DMG_STEP * n + (boss ? FRONTIER_BOSS_DMG : 0),
  };
}

/** 가진 지역 종류별 수 */
export function ownedKinds(run: Pick<FrontierSave, 'owned' | 'nodes'>): Partial<Record<FrontierKind, number>> {
  const owned = new Set(run.owned);
  const out: Partial<Record<FrontierKind, number>> = {};
  for (const n of run.nodes) if (n.kind && owned.has(n.id)) out[n.kind] = (out[n.kind] ?? 0) + 1;
  return out;
}

/** 전투에 넘기는 것 (이어 하기 저장에도 들어간다) */
export interface FrontierBattle { nodeId: Id; kinds: Partial<Record<FrontierKind, number>> }

/** 그 지역 전투의 설정: 내 쪽 이점, 적 강화, 공세 늦춤 */
export function frontierBattleMods(b: FrontierBattle) {
  const player: StatModifier[] = [];
  let waveTime = 0;
  for (const k of FRONTIER_KINDS) {
    const n = b.kinds[k.id] ?? 0;
    if (n <= 0) continue;
    player.push(...k.mods(n));
    waveTime += (k.waveTime ?? 0) * n;
  }
  const sc = nodeScale(b.nodeId);
  const enemyAI: StatModifier[] = [];
  if (sc.hp !== 1) enemyAI.push({ stat: 'maxHp', op: 'mul', value: sc.hp - 1 });
  if (sc.dmg !== 1) enemyAI.push({ stat: 'attackDamage', op: 'mul', value: sc.dmg - 1 });
  return { player, enemyAI, waveMods: waveTime > 0 ? { time: 1 + waveTime } : undefined };
}

/** 이 지도를 칠 지역 정하기 (칠 수 없는 곳이면 그대로) */
export function setTarget(run: FrontierSave, id: Id): FrontierSave {
  if (!attackable(run).includes(id)) return run;
  return { ...run, target: id };
}

export type FrontierStep =
  | { kind: 'continue'; run: FrontierSave; captured?: Id }
  | { kind: 'conquered'; run: FrontierSave }
  | { kind: 'failed'; run: FrontierSave };

/** 지역 전투가 끝났을 때. 이기면 점령, 지면 신호 하나를 잃는다 */
export function afterFrontierBattle(run: FrontierSave, nodeIdFought: Id, victory: boolean): FrontierStep {
  const base = { ...run, battles: run.battles + 1 };
  delete base.target;
  if (victory) {
    if (run.owned.includes(nodeIdFought)) return { kind: 'continue', run: base };
    const next = { ...base, owned: [...run.owned, nodeIdFought] };
    return nodeIdFought === BOSS_ID ? { kind: 'conquered', run: next } : { kind: 'continue', run: next, captured: nodeIdFought };
  }
  const left = { ...base, signals: Math.max(0, run.signals - 1) };
  return left.signals <= 0 ? { kind: 'failed', run: left } : { kind: 'continue', run: left };
}

/** 점령한 지역 수 (본진 빼고, 거점 포함) */
export const capturedCount = (run: Pick<FrontierSave, 'owned'>) => run.owned.filter((x) => x !== HOME_ID).length;

/** 끝날 때 더 주는 개척 데이터 */
export const frontierBonus = (captured: number, conquered: boolean) =>
  Math.max(0, captured) * FRONTIER_PER_REGION + (conquered ? FRONTIER_CONQUEST_BONUS : 0);

/** 지도가 끝났을 때(정복·신호 소진·스스로 끝냄): 기록을 적고 보상을 주고 진행 중 지도를 지운다 */
export function closeFrontier(save: SaveData, run: FrontierSave, conquered: boolean): { save: SaveData; bonus: number } {
  const captured = capturedCount(run);
  const bonus = frontierBonus(captured, conquered);
  const rec = save.records ?? { battles: 0, wins: 0, kills: 0, playSeconds: 0, winsBy: {} };
  const next: SaveData = {
    ...save,
    account: bonus ? { ...save.account, frontierData: save.account.frontierData + bonus } : save.account,
    records: {
      ...rec,
      frontierRuns: (rec.frontierRuns ?? 0) + 1,
      frontierBest: Math.max(rec.frontierBest ?? 0, captured),
      ...(conquered ? { frontierConquests: (rec.frontierConquests ?? 0) + 1 } : {}),
    },
  };
  delete next.frontier;
  return { save: next, bonus };
}
