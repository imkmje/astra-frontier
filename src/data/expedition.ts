/**
 * 원정 (4.15): 이미 깬 작전 3개를 이어서 치르는 긴 도전.
 * - 한 작전을 이기면 살아남은 병력과 기지 내구가 다음 작전으로 이어진다.
 * - 작전 사이에 보급 하나를 고른다 (후보 3개).
 * - 지거나 물러나면 원정은 거기서 끝난다. 끝까지 해내면 개척 데이터를 더 준다.
 * 작전마다 받는 보상은 평소와 같다 (원정이라고 따로 깎거나 늘리지 않는다).
 */
import type { Difficulty, ExpeditionSave, Id, MissionDef, SaveData } from '../engine/types';
import { chapterOf, isSideOp, SPECIAL_CHAPTER } from './chapters';

export const EXPEDITION_LEN = 3;
/** 원정을 끝까지 해냈을 때 더 주는 개척 데이터 (작전 한 판 ≈ 90) */
export const EXPEDITION_BONUS = 120;
/** 특수 작전(호송·전선 돌파)처럼 규칙이 다른 묶음은 원정에 넣지 않는다 */

export interface SupplyDef {
  id: Id;
  name: string;
  text: string;
  /** 좁은 단추에 넣을 짧은 설명 */
  short: string;
  apply: (c: ExpeditionSave['carry']) => ExpeditionSave['carry'];
}

export const SUPPLIES: SupplyDef[] = [
  { id: 'sp_repair', name: '기지 수리', text: '기지 내구를 40% 채웁니다', short: '기지 +40%', apply: (c) => ({ ...c, baseHp: Math.min(1, c.baseHp + 0.4) }) },
  { id: 'sp_alloy', name: '자재 수송', text: '다음 작전을 자재 250 더 갖고 시작', short: '자재 +250', apply: (c) => ({ ...c, alloy: c.alloy + 250 }) },
  { id: 'sp_ether', name: '에테르 저장고', text: '다음 작전을 에테르 100 더 갖고 시작', short: '에테르 +100', apply: (c) => ({ ...c, ether: c.ether + 100 }) },
  { id: 'sp_medic', name: '야전 정비', text: '데려가는 병력의 체력을 모두 채웁니다', short: '병력 체력 회복', apply: (c) => ({ ...c, units: c.units.map((u) => ({ ...u, hp: 1 })) }) },
];
export const supplyById = new Map(SUPPLIES.map((s) => [s.id, s]));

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

/** 원정에 나올 수 있는 작전: 이야기 작전 중 한 번이라도 깬 것 */
export function expeditionPool(missions: MissionDef[], clears: (id: Id) => number): MissionDef[] {
  return missions.filter((m) => m.mode !== 'endless' && chapterOf(m) > 0 && chapterOf(m) !== SPECIAL_CHAPTER && !isSideOp(m) && !m.convoy && clears(m.id) > 0);
}

/** 원정 시작: 후보에서 서로 다른 작전 3개를 뽑아 작전 순서대로 늘어놓는다 */
export function startExpedition(pool: MissionDef[], seed: number, commanderId: Id, difficulty: Difficulty): ExpeditionSave | null {
  if (pool.length < EXPEDITION_LEN) return null;
  const r = rng(seed);
  const bag = [...pool];
  const picked: MissionDef[] = [];
  while (picked.length < EXPEDITION_LEN) picked.push(bag.splice(Math.floor(r() * bag.length), 1)[0]);
  picked.sort((a, b) => a.order - b.order);
  return {
    seed, missionIds: picked.map((m) => m.id), stage: 0, commanderId, difficulty,
    carry: { baseHp: 1, units: [], alloy: 0, ether: 0 }, picks: [],
  };
}

/** 이번 단계의 보급 후보 3개 */
export function supplyChoices(exp: ExpeditionSave): SupplyDef[] {
  const r = rng(exp.seed * 31 + exp.stage * 7 + 3);
  const bag = [...SUPPLIES];
  const out: SupplyDef[] = [];
  while (out.length < 3 && bag.length) out.push(bag.splice(Math.floor(r() * bag.length), 1)[0]);
  return out;
}

/** 보급 고르기. 후보에 없는 것이면 그대로 둔다 */
export function pickSupply(exp: ExpeditionSave, id: Id): ExpeditionSave {
  if (!exp.awaitingSupply) return exp;
  const s = supplyChoices(exp).find((x) => x.id === id);
  if (!s) return exp;
  return { ...exp, carry: s.apply(exp.carry), picks: [...exp.picks, id], awaitingSupply: false };
}

export type ExpeditionStep =
  | { kind: 'continue'; exp: ExpeditionSave; wins: number }
  | { kind: 'complete'; wins: number }
  | { kind: 'failed'; wins: number };

/** 원정 작전 하나가 끝났을 때 */
export function afterExpeditionBattle(exp: ExpeditionSave, r: { victory: boolean; carry: { baseHp: number; units: Array<{ defId: Id; hp: number }> } }): ExpeditionStep {
  if (!r.victory) return { kind: 'failed', wins: exp.stage };
  const wins = exp.stage + 1;
  if (wins >= exp.missionIds.length) return { kind: 'complete', wins };
  return {
    kind: 'continue', wins,
    exp: { ...exp, stage: wins, carry: { baseHp: Math.max(0.05, r.carry.baseHp), units: r.carry.units, alloy: 0, ether: 0 }, awaitingSupply: true },
  };
}

/** 원정이 끝났을 때(완수·실패·포기) 기록과 완수 보상을 저장에 반영한다 */
export function closeExpedition(save: SaveData, wins: number, complete: boolean): SaveData {
  const rec = save.records ?? { battles: 0, wins: 0, kills: 0, playSeconds: 0, winsBy: {} };
  const next: SaveData = {
    ...save,
    account: complete ? { ...save.account, frontierData: save.account.frontierData + EXPEDITION_BONUS } : save.account,
    records: {
      ...rec,
      expeditionBest: Math.max(rec.expeditionBest ?? 0, wins),
      ...(complete ? { expeditionsDone: (rec.expeditionsDone ?? 0) + 1 } : {}),
    },
  };
  delete next.expedition;
  return next;
}
