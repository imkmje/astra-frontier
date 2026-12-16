/**
 * 출격 보급품 (4.19): 출격 준비 화면에서 개척 데이터로 사서 그 한 판에만 쓰는 물품.
 * - 한 번 출격에 서로 다른 물품을 최대 SORTIE_SUPPLY_MAX 개까지.
 * - 출격하는 순간 값을 치르고, 이기든 지든 돌려받지 않는다. 재도전에는 따라가지 않는다.
 * - (4.21) 원정은 시작할 때 EXPEDITION_SUPPLY_MUL 배 값으로 사서 세 작전 내내 쓴다.
 * - 효과는 전투 시작 때 수정자(mods)와 추가 병력(extraUnits)으로 얹는다.
 */
import type { Id, StatModifier } from '../engine/types';

export interface SortieSupplyDef {
  id: Id;
  name: string;
  /** 단추에 쓰는 짧은 효과 */
  short: string;
  /** 설명 한 줄 */
  text: string;
  price: number;
  mods?: StatModifier[];
  /** 주력 사령관의 첫 병종을 이만큼 더 데리고 시작한다 */
  extraUnits?: number;
  /** 5.12 보상형: 전투는 그대로, 이번 판 보상만 늘린다. 한 번에 하나만 고를 수 있다 */
  reward?: { data?: number; exp?: number };
}

/** 5.12: 2 → 3 (종류가 15가지로 늘어 조합할 거리가 생겼다) */
export const SORTIE_SUPPLY_MAX = 3;

export const SORTIE_SUPPLIES: SortieSupplyDef[] = [
  { id: 'ss_reinforce', name: '증원 분대', short: '시작 병력 +3', price: 70, extraUnits: 3,
    text: '주력 사령관의 기본 병종 3기를 더 데리고 시작합니다.' },
  { id: 'ss_stock', name: '비축 물자', short: '시작 자재 +200, 에테르 +40', price: 50,
    text: '전투를 시작할 때 자재 200과 에테르 40을 더 가지고 들어갑니다.',
    mods: [{ stat: 'startAlloy', op: 'add', value: 200 }, { stat: 'startEther', op: 'add', value: 40 }] },
  { id: 'ss_stim', name: '전투 자극제', short: '공격력 +8%', price: 80,
    text: '이번 전투 동안 내 병력의 공격력이 8% 높아집니다.',
    mods: [{ stat: 'attackDamage', op: 'mul', value: 0.08, filter: { side: 'player' } }] },
  { id: 'ss_plating', name: '임시 장갑판', short: '받는 피해 -8%', price: 80,
    text: '이번 전투 동안 내 병력이 받는 피해가 8% 줄어듭니다.',
    mods: [{ stat: 'damageTaken', op: 'mul', value: -0.08, filter: { side: 'player' } }] },
  { id: 'ss_capacitor', name: '충전 축전기', short: '스킬 대기 -15%', price: 60,
    text: '이번 전투 동안 스킬 재사용 대기 시간이 15% 짧아집니다.',
    mods: [{ stat: 'skillCooldown', op: 'mul', value: -0.15 }] },
  // 5.12 새 보급품 10종 (엔진에 이미 있는 능력치만 쓴다)
  { id: 'ss_fuel', name: '기동 연료', short: '이동 속도 +10%', price: 60,
    text: '이번 전투 동안 내 병력의 이동 속도가 10% 빨라집니다.',
    mods: [{ stat: 'moveSpeed', op: 'mul', value: 0.1, filter: { side: 'player' } }] },
  { id: 'ss_ultWarm', name: '궁극기 예열', short: '궁극기 30% 찬 채 시작', price: 70,
    text: '궁극기 게이지가 30% 차 있는 채로 전투를 시작합니다. (궁극기가 열린 사령관만)',
    mods: [{ stat: 'ultStart', op: 'add', value: 0.3 }] },
  { id: 'ss_mechAmp', name: '장치 증폭기', short: '고유 장치 충전 +20%', price: 70,
    text: '이번 전투 동안 고유 장치가 20% 빨리 충전됩니다.',
    mods: [{ stat: 'mechCharge', op: 'mul', value: 0.2 }] },
  { id: 'ss_baseBrace', name: '기지 보강재', short: '기지 받는 피해 -25%', price: 50,
    text: '이번 전투 동안 아군 기지가 받는 피해가 25% 줄어듭니다.',
    mods: [{ stat: 'baseDamageTaken', op: 'mul', value: -0.25 }] },
  { id: 'ss_drill', name: '채굴 드릴', short: '자재 수입 +15%', price: 60,
    text: '이번 전투 동안 기지 보급과 광맥에서 들어오는 자재가 15% 늘어납니다.',
    mods: [{ stat: 'alloyIncome', op: 'mul', value: 0.15 }] },
  { id: 'ss_medic', name: '야전 의무대', short: '초당 체력 0.5% 회복', price: 70,
    text: '이번 전투 동안 내 병력이 초당 최대 체력의 0.5%씩 체력을 되찾습니다.',
    mods: [{ stat: 'regen', op: 'add', value: 0.005, filter: { side: 'player' } }] },
  { id: 'ss_scope', name: '정밀 조준경', short: '사거리 +8%', price: 80,
    text: '이번 전투 동안 내 병력의 사거리가 8% 늘어납니다.',
    mods: [{ stat: 'attackRange', op: 'mul', value: 0.08, filter: { side: 'player' } }] },
  { id: 'ss_rapidBuild', name: '신속 조립', short: '생산 시간 -12%', price: 70,
    text: '이번 전투 동안 병력을 만드는 시간이 12% 짧아집니다.',
    mods: [{ stat: 'buildTime', op: 'mul', value: -0.12 }] },
  { id: 'ss_lootDeal', name: '전리품 계약', short: '보상형, 데이터 +30%', price: 40, reward: { data: 0.3 },
    text: '전투는 그대로이고, 이번 판에 받는 개척 데이터가 30% 늘어납니다. 보상형은 한 번에 하나만 고를 수 있습니다.' },
  { id: 'ss_recorder', name: '전투 기록기', short: '보상형, 경험치 +25%', price: 50, reward: { exp: 0.25 },
    text: '전투는 그대로이고, 이번 판에 받는 사령관 경험치가 25% 늘어납니다. 보상형은 한 번에 하나만 고를 수 있습니다.' },
];

export const sortieSupplyById = (id: Id) => SORTIE_SUPPLIES.find((s) => s.id === id);

/** 겹친 것·없는 것을 빼고 최대 개수까지만 */
export function cleanSupplies(ids: readonly Id[] | undefined): Id[] {
  const out: Id[] = [];
  for (const id of ids ?? []) {
    const d = sortieSupplyById(id);
    if (!d || out.includes(id) || out.length >= SORTIE_SUPPLY_MAX) continue;
    if (d.reward && out.some((o) => sortieSupplyById(o)?.reward)) continue; // 보상형은 하나만
    out.push(id);
  }
  return out;
}

/** 5.12 보상형 보급품의 보상 배율 (보너스 목표 보상에는 걸지 않는다) */
export function supplyRewardMul(ids: readonly Id[] | undefined): { data: number; exp: number } {
  let data = 1, exp = 1;
  for (const id of cleanSupplies(ids)) {
    const r = sortieSupplyById(id)?.reward;
    if (r?.data) data *= 1 + r.data;
    if (r?.exp) exp *= 1 + r.exp;
  }
  return { data, exp };
}

export const suppliesPrice = (ids: readonly Id[] | undefined) =>
  cleanSupplies(ids).reduce((t, id) => t + (sortieSupplyById(id)?.price ?? 0), 0);

/** (4.21) 원정용 값 배수: 세 작전 내내 쓰므로 한 판 값의 두 배 */
export const EXPEDITION_SUPPLY_MUL = 2;

/** 고른 것 가운데 가진 데이터로 앞에서부터 살 수 있는 것만 (mul: 값 배수) */
export function affordableSupplies(ids: readonly Id[] | undefined, data: number, mul = 1): Id[] {
  const out: Id[] = [];
  let left = data;
  for (const id of cleanSupplies(ids)) {
    const pr = (sortieSupplyById(id)?.price ?? 0) * mul;
    if (pr <= left) { out.push(id); left -= pr; }
  }
  return out;
}
