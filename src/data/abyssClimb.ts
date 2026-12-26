/**
 * 심연 등반: 끝없이 이어지는 층을 하나씩 올라가는 긴 도전.
 * - 한 층 = 이미 깬 이야기 작전 하나 (특수 작전·외전·끝없는 전선은 빠진다). 바로 앞 층과 다른 땅(바이옴)을 고른다.
 * - 층이 오를수록 적이 강해진다: 체력 +7%, 공격력 +5% (층마다 곱해서 쌓인다).
 *   (봇 측정, 20레벨·유물 층마다 하나: 10층은 대개 이기고, 15층은 반반, 20층은 자주 지고, 25층은 거의 진다)
 * - 3층마다 작전 변수(작전 변수·주간 규칙과 같은 묶음) 하나가 더 붙는다. 5층마다는 보스가 나오는 작전.
 * - 층 사이에 유물 셋 가운데 하나를 고른다. 유물은 등반 내내 쌓인다.
 * - 원정처럼 살아남은 병력과 기지 내구가 다음 층으로 이어진다. 층 사이에 기지를 조금 고친다.
 * - 지거나 물러나거나 스스로 끝내면 등반은 끝난다. 끝날 때 오른 층 수만큼 개척 데이터를 더 준다.
 * 층마다 받는 보상은 평소와 같다.
 */
import type { AbyssSave, Difficulty, Id, MissionDef, SaveData, StatModifier } from '../engine/types';
export type { AbyssSave };
import { unitById } from './roster';
import { expeditionPool } from './expedition';
import { combineRules, mutators, type Mutator } from './weekly';

/** 이 작전을 한 번 깨면 열린다 (3장 마지막 작전 「성소의 문」) */
export const ABYSS_UNLOCK_MISSION = 'sanctumGate';
export const ABYSS_UNLOCK_TEXT = '3장 「성소의 문」을 깨면 열립니다';
/** 층마다 적 체력·공격력이 오르는 비율 (곱해서 쌓인다) */
export const ABYSS_HP_STEP = 0.07;
export const ABYSS_DMG_STEP = 0.05;
/** 이 층 수마다 작전 변수가 하나 더 붙는다 */
export const ABYSS_RULE_EVERY = 3;
/** 이 층 수마다 보스 층 */
export const ABYSS_BOSS_EVERY = 5;
/** 층을 넘어갈 때 기지를 이만큼(최대 내구의 비율) 고친다 */
export const ABYSS_BASE_MEND = 0.25;
/** 고를 유물 후보 수 */
export const ABYSS_RELIC_CHOICES = 3;
/** 바로 앞 몇 층에 나온 작전은 다시 고르지 않는다 (후보가 모자라면 허용) */
const RECENT_AVOID = 4;

/* ───────────── 유물 ───────────── */

export interface AbyssRelic {
  id: Id;
  name: string;
  /** 좁은 칸에 넣는 짧은 효과 */
  short: string;
  /** 설명 한 줄 */
  text: string;
  /** 그림 대신 쓰는 기호 한 글자 */
  glyph: string;
  /** 전투에 얹는 수정자 (내 병력·전역) */
  mods?: StatModifier[];
  /** 고르는 순간 한 번: 이어 가는 기지·병력을 고친다 */
  mend?: { baseHp?: number; unitsHp?: number };
  /** 이미 가졌어도 다시 나올 수 있다 (한 번 더 고르면 한 번 더 쌓인다) */
  repeat?: boolean;
}

const P = { side: 'player' as const };
export const ABYSS_RELICS: AbyssRelic[] = [
  { id: 'ar_trigger', name: '가벼운 방아쇠', glyph: '↯', short: '공격 속도 +11%', text: '모든 병력의 공격 간격이 10% 짧아집니다.',
    mods: [{ stat: 'attackCooldown', op: 'mul', value: -0.1, filter: P }] },
  { id: 'ar_edge', name: '벼린 탄두', glyph: '▲', short: '공격력 +10%', text: '모든 병력의 공격력이 10% 오릅니다. 여러 번 고를 수 있습니다.', repeat: true,
    mods: [{ stat: 'attackDamage', op: 'mul', value: 0.1, filter: P }] },
  { id: 'ar_vital', name: '생명 결정', glyph: '✚', short: '체력 +12%', text: '모든 병력의 최대 체력이 12% 오릅니다. 여러 번 고를 수 있습니다.', repeat: true,
    mods: [{ stat: 'maxHp', op: 'mul', value: 0.12, filter: P }] },
  { id: 'ar_carapace', name: '심연 갑피', glyph: '⬢', short: '받는 피해 -8%', text: '모든 병력이 받는 피해가 8% 줄어듭니다.',
    mods: [{ stat: 'damageTaken', op: 'mul', value: -0.08, filter: P }] },
  { id: 'ar_heart', name: '끓는 심장', glyph: '★', short: '궁극기 충전 2배', text: '궁극기 게이지가 두 배 빨리 찹니다.',
    mods: [{ stat: 'ultCharge', op: 'mul', value: 1 }] },
  { id: 'ar_resonator', name: '공명 축전지', glyph: '⬡', short: '고유 장치 충전 +30%', text: '고유 장치가 30% 빨리 충전됩니다.',
    mods: [{ stat: 'mechCharge', op: 'mul', value: 0.3 }] },
  { id: 'ar_cache', name: '숨겨 둔 자재', glyph: '▣', short: '시작 자재 +200', text: '층을 시작할 때 자재 200을 더 가지고 들어갑니다. 여러 번 고를 수 있습니다.', repeat: true,
    mods: [{ stat: 'startAlloy', op: 'add', value: 200 }] },
  { id: 'ar_spring', name: '에테르 샘', glyph: '◆', short: '시작 에테르 +60, 수입 +15%', text: '층을 시작할 때 에테르 60을 더 갖고, 에테르 수입이 15% 늘어납니다.',
    mods: [{ stat: 'startEther', op: 'add', value: 60 }, { stat: 'etherIncome', op: 'mul', value: 0.15 }] },
  { id: 'ar_vein', name: '광맥 지도', glyph: '◈', short: '자재 수입 +15%', text: '자재 수입이 15% 늘어납니다. 여러 번 고를 수 있습니다.', repeat: true,
    mods: [{ stat: 'alloyIncome', op: 'mul', value: 0.15 }] },
  { id: 'ar_bulwark', name: '기지 보강판', glyph: '▥', short: '기지 체력 +25%', text: '기지가 받는 피해가 20% 줄어듭니다. 기지 체력이 25% 늘어난 것과 같습니다.',
    mods: [{ stat: 'baseDamageTaken', op: 'mul', value: -0.2 }] },
  { id: 'ar_mason', name: '석공의 망치', glyph: '⌂', short: '방어 시설 비용 -20%', text: '방어 시설을 짓는 값이 20% 싸집니다.',
    mods: [{ stat: 'defenseCost', op: 'mul', value: -0.2 }] },
  { id: 'ar_oath', name: '피의 서약', glyph: '♥', short: '처치 시 곁의 병력 회복', text: '적이 쓰러지면 그 곁의 내 병력이 최대 체력의 3%를 회복합니다.',
    mods: [{ stat: 'killHeal', op: 'add', value: 0.03 }] },
  { id: 'ar_nerve', name: '질주 신경', glyph: '»', short: '이동 속도 +12%', text: '모든 병력의 이동 속도가 12% 빨라집니다.',
    mods: [{ stat: 'moveSpeed', op: 'mul', value: 0.12, filter: P }] },
  { id: 'ar_scope', name: '긴 조준경', glyph: '◎', short: '사거리 +8%', text: '모든 병력의 사거리가 8% 늘어납니다.',
    mods: [{ stat: 'attackRange', op: 'mul', value: 0.08, filter: P }] },
  { id: 'ar_assembly', name: '빠른 조립대', glyph: '⊕', short: '생산 시간 -15%', text: '병력을 뽑는 시간이 15% 짧아집니다.',
    mods: [{ stat: 'buildTime', op: 'mul', value: -0.15 }] },
  { id: 'ar_ledger', name: '흥정꾼의 장부', glyph: '¤', short: '병력 비용 -10%', text: '병력을 뽑는 값이 10% 싸집니다.',
    mods: [{ stat: 'unitCost', op: 'mul', value: -0.1 }] },
  { id: 'ar_focus', name: '명상 결정', glyph: '◇', short: '스킬 대기 -15%', text: '스킬 재사용 대기 시간이 15% 짧아집니다.',
    mods: [{ stat: 'skillCooldown', op: 'mul', value: -0.15 }] },
  { id: 'ar_wedge', name: '공성 쐐기', glyph: '◤', short: '건물 피해 +25%', text: '적 건물·거점에 주는 피해가 25% 늘어납니다.',
    mods: [{ stat: 'siegeDamage', op: 'mul', value: 0.25, filter: P }] },
  { id: 'ar_moss', name: '재생 이끼', glyph: '❦', short: '초당 체력 0.4% 회복', text: '내 병력이 1초마다 최대 체력의 0.4%씩 스스로 회복합니다.',
    mods: [{ stat: 'regen', op: 'add', value: 0.004, filter: P }] },
  { id: 'ar_veil', name: '위상 막', glyph: '◯', short: '보호막 +25', text: '모든 병력이 보호막 25를 두르고, 1초마다 2씩 다시 채웁니다.',
    mods: [{ stat: 'maxShield', op: 'add', value: 25, filter: P }, { stat: 'shieldRegen', op: 'add', value: 2, filter: P }] },
  { id: 'ar_repair', name: '수리반 호출', glyph: '✦', short: '기지 +40%, 병력 회복', text: '지금 바로 기지 내구도를 40% 회복시키고, 데려가는 병력의 체력을 모두 채웁니다. 여러 번 고를 수 있습니다.', repeat: true,
    mend: { baseHp: 0.4, unitsHp: 1 } },
];
export const abyssRelicById = new Map(ABYSS_RELICS.map((r) => [r.id, r]));

/* ───────────── 칭호·테두리 ───────────── */

/** 사령관이 이 층까지 오르면 받는 칭호와 초상 테두리 색 */
export interface AbyssTier { floor: number; title: string; color: string }
export const ABYSS_TIERS: AbyssTier[] = [
  { floor: 10, title: '심연 탐사자', color: '#5ee0c8' },
  { floor: 20, title: '심연 정복자', color: '#b48cff' },
  { floor: 30, title: '심연의 주인', color: '#ff5c8a' },
];
/** 오른 층 수로 받은 가장 높은 칭호 (없으면 null) */
export function abyssTierOf(best: number): AbyssTier | null {
  let t: AbyssTier | null = null;
  for (const x of ABYSS_TIERS) if (best >= x.floor) t = x;
  return t;
}

/* ───────────── 세이브 ───────────── */

/* ───────────── 규칙 ───────────── */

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

/** 열렸는가 */
export const abyssUnlocked = (clears: (id: Id) => number) => clears(ABYSS_UNLOCK_MISSION) > 0;

/** 층에 나올 수 있는 작전: 원정과 같다 (이야기 작전 중 깬 것, 특수 작전·외전·호송 제외) */
export const abyssPool = expeditionPool;

/** 그 작전에 보스가 나오는가 (공세·수비대에 보스 병종) */
export function hasBoss(m: MissionDef): boolean {
  const boss = (id: Id) => unitById.get(id)?.tags.includes('boss') ?? false;
  return m.waves.some((w) => w.groups.some((g) => boss(g.unitId))) || m.map.points.some((p) => (p.garrison ?? []).some((g) => boss(g.unitId)));
}

export const isBossFloor = (floor: number) => floor > 0 && floor % ABYSS_BOSS_EVERY === 0;

/** 층의 적 강화 배율: 체력·공격력 */
export function floorScale(floor: number): { hp: number; dmg: number } {
  const n = Math.max(0, floor - 1);
  return { hp: (1 + ABYSS_HP_STEP) ** n, dmg: (1 + ABYSS_DMG_STEP) ** n };
}

/** 그 층에 붙는 작전 변수 수 (4층부터 하나, 7층부터 둘 …, 규칙이 다 떨어지면 그대로) */
export const ruleCountAt = (floor: number) => Math.min(mutators.length, Math.floor(Math.max(0, floor - 1) / ABYSS_RULE_EVERY));

/** 이 등반에서 작전 변수가 붙는 순서 (seed 로 섞는다). 층이 오르면 앞에서부터 하나씩 더해진다 */
export function ruleOrder(seed: number): Mutator[] {
  const r = rng(seed * 13 + 5);
  const bag = [...mutators];
  const out: Mutator[] = [];
  while (bag.length) out.push(bag.splice(Math.floor(r() * bag.length), 1)[0]);
  return out;
}
/** 그 층의 작전 변수 */
export const rulesAt = (seed: number, floor: number): Mutator[] => ruleOrder(seed).slice(0, ruleCountAt(floor));

const biomeOf = (m: MissionDef) => m.map.terrain.biome ?? 'dust';

/**
 * 그 층의 작전 고르기.
 * - 보스 층: 보스가 나오는 작전에서 (없으면 아무 작전).
 * - 바로 앞 RECENT_AVOID 층의 작전과 바로 앞 층과 같은 땅은 피한다. 후보가 없으면 조건을 하나씩 푼다.
 */
export function pickFloorMission(pool: MissionDef[], seed: number, floor: number, history: Id[]): MissionDef | null {
  if (!pool.length) return null;
  const r = rng(seed * 7919 + floor * 104729);
  const prev = pool.find((m) => m.id === history[history.length - 1]);
  const recent = new Set(history.slice(-RECENT_AVOID));
  const bossOnly = isBossFloor(floor) ? pool.filter(hasBoss) : pool;
  const base = bossOnly.length ? bossOnly : pool;
  const tries = [
    base.filter((m) => !recent.has(m.id) && (!prev || biomeOf(m) !== biomeOf(prev))),
    base.filter((m) => !recent.has(m.id)),
    base.filter((m) => m.id !== prev?.id),
    base,
  ];
  const list = tries.find((t) => t.length > 0)!;
  return list[Math.floor(r() * list.length)];
}

/** 등반 시작. 후보 작전이 없으면 null */
export function startAbyss(pool: MissionDef[], seed: number, commanderId: Id, difficulty: Difficulty): AbyssSave | null {
  const m = pickFloorMission(pool, seed, 1, []);
  if (!m) return null;
  return { seed, floor: 1, missionId: m.id, history: [], relics: [], commanderId, difficulty, carry: { baseHp: 1, units: [] } };
}

/** 이번에 고를 유물 후보 (같은 등반·같은 층이면 늘 같다). 가진 유물은 다시 나오지 않는다 (repeat 인 것만 다시) */
export function relicChoices(run: AbyssSave): AbyssRelic[] {
  const r = rng(run.seed * 31 + run.floor * 977 + 3);
  const owned = new Set(run.relics);
  const bag = ABYSS_RELICS.filter((x) => x.repeat || !owned.has(x.id));
  const out: AbyssRelic[] = [];
  while (out.length < ABYSS_RELIC_CHOICES && bag.length) out.push(bag.splice(Math.floor(r() * bag.length), 1)[0]);
  return out;
}

/** 유물 고르기. 고를 때가 아니거나 후보에 없으면 그대로 둔다 */
export function pickRelic(run: AbyssSave, id: Id): AbyssSave {
  if (!run.awaitingRelic) return run;
  const relic = relicChoices(run).find((x) => x.id === id);
  if (!relic) return run;
  let carry = run.carry;
  if (relic.mend) {
    carry = {
      baseHp: Math.min(1, carry.baseHp + (relic.mend.baseHp ?? 0)),
      units: relic.mend.unitsHp ? carry.units.map((u) => ({ ...u, hp: Math.min(1, Math.max(u.hp, relic.mend!.unitsHp!)) })) : carry.units,
    };
  }
  return { ...run, relics: [...run.relics, id], carry, awaitingRelic: false };
}

/** 가진 유물들의 수정자를 모두 모은다 (같은 유물을 여러 번 가졌으면 여러 번 쌓인다) */
export function relicMods(relics: readonly Id[]): StatModifier[] {
  return relics.flatMap((id) => abyssRelicById.get(id)?.mods ?? []);
}

/** 그 층의 전투 설정: 내 쪽 유물 수정자, 적 강화 + 작전 변수, 공세 배율 */
export function abyssBattleMods(run: Pick<AbyssSave, 'seed' | 'floor' | 'relics'>) {
  const sc = floorScale(run.floor);
  const rules = combineRules(rulesAt(run.seed, run.floor));
  const enemy: StatModifier[] = [];
  if (sc.hp !== 1) enemy.push({ stat: 'maxHp', op: 'mul', value: sc.hp - 1 });
  if (sc.dmg !== 1) enemy.push({ stat: 'attackDamage', op: 'mul', value: sc.dmg - 1 });
  return {
    player: [...relicMods(run.relics), ...rules.extraModifiers.player],
    enemyAI: [...enemy, ...rules.extraModifiers.enemyAI],
    waveMods: rules.waveMods,
  };
}

export type AbyssStep =
  | { kind: 'continue'; run: AbyssSave; cleared: number }
  | { kind: 'failed'; cleared: number };

/**
 * 층 하나가 끝났을 때. 이기면 다음 층 작전을 정하고 유물을 고를 차례로, 지거나 물러나면 끝.
 * cleared = 이 등반에서 돌파한 층 수.
 */
export function afterAbyssBattle(run: AbyssSave, pool: MissionDef[], r: { victory: boolean; carry: { baseHp: number; units: Array<{ defId: Id; hp: number }> } }): AbyssStep {
  if (!r.victory) return { kind: 'failed', cleared: run.floor - 1 };
  const cleared = run.floor;
  const history = [...run.history, run.missionId].slice(-12);
  const next = pickFloorMission(pool, run.seed, run.floor + 1, history) ?? pool.find((m) => m.id === run.missionId);
  return {
    kind: 'continue', cleared,
    run: {
      ...run, floor: run.floor + 1, missionId: next?.id ?? run.missionId, history,
      carry: { baseHp: Math.min(1, Math.max(0.05, r.carry.baseHp) + ABYSS_BASE_MEND), units: r.carry.units },
      awaitingRelic: true,
    },
  };
}

/** 등반이 끝났을 때 더 주는 개척 데이터: 층 n 개면 25n + 2n² (10층 450, 20층 1300, 30층 2550) */
export const abyssBonus = (cleared: number) => {
  const n = Math.max(0, Math.floor(cleared));
  return 25 * n + 2 * n * n;
};

/** 층을 돌파하면 바로: 사령관별·전체 최고 층을 적는다 (도전 과제 판정보다 먼저) */
export function recordAbyssFloor(save: SaveData, commanderId: Id, cleared: number): SaveData {
  const rec = save.records ?? { battles: 0, wins: 0, kills: 0, playSeconds: 0, winsBy: {} };
  const by = rec.abyssBestBy ?? {};
  if ((rec.abyssBest ?? 0) >= cleared && (by[commanderId] ?? 0) >= cleared) return save;
  return {
    ...save,
    records: { ...rec, abyssBest: Math.max(rec.abyssBest ?? 0, cleared), abyssBestBy: { ...by, [commanderId]: Math.max(by[commanderId] ?? 0, cleared) } },
  };
}

/** 등반이 끝났을 때(실패·물러남·스스로 끝냄): 최고 기록·횟수를 적고 끝 보상을 주고 진행 중 등반을 지운다 */
export function closeAbyss(save: SaveData, cleared: number): { save: SaveData; bonus: number } {
  const run = save.abyss;
  const withBest = run && cleared > 0 ? recordAbyssFloor(save, run.commanderId, cleared) : save;
  const rec = withBest.records ?? { battles: 0, wins: 0, kills: 0, playSeconds: 0, winsBy: {} };
  const bonus = abyssBonus(cleared);
  const next: SaveData = {
    ...withBest,
    account: bonus ? { ...withBest.account, frontierData: withBest.account.frontierData + bonus } : withBest.account,
    records: { ...rec, abyssRuns: (rec.abyssRuns ?? 0) + 1 },
  };
  delete next.abyss;
  return { save: next, bonus };
}
