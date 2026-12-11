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
}

export const SORTIE_SUPPLY_MAX = 2;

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
];

export const sortieSupplyById = (id: Id) => SORTIE_SUPPLIES.find((s) => s.id === id);

/** 겹친 것·없는 것을 빼고 최대 개수까지만 */
export function cleanSupplies(ids: readonly Id[] | undefined): Id[] {
  const out: Id[] = [];
  for (const id of ids ?? []) if (sortieSupplyById(id) && !out.includes(id) && out.length < SORTIE_SUPPLY_MAX) out.push(id);
  return out;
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
