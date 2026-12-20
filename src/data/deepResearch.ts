/**
 * 심화 연구: 궤도 연구의 한 갈래를 끝까지 올리면 열리는, 끝없이 올리는 단계 연구.
 * - 저장은 궤도 연구와 같은 칸(account.research)에 id → 단계로 둔다 (옛 저장은 그대로 0단계).
 * - 효과는 줄어드는 곡선: 단계 L 의 누적 효과 = 상한 × (1 − DEEP_RATIO^L).
 *   첫 단계는 상한의 4%, 50단계에서 상한의 약 87%, 100단계에서 약 98%. 상한을 넘지 않는다.
 * - 값은 단계마다 6%씩 오른다: deepCost(L) = 150 × 1.06^L (10 단위 반올림).
 */
import type { Id, StatKey, StatModifier, UnitFilter } from '../engine/types';

export interface DeepResearchDef {
  id: Id;
  name: string;
  /** 효과 한 줄. {v} 자리에 누적 효과가 들어간다 */
  text: string;
  stat: StatKey;
  op: 'add' | 'mul';
  /** 효과의 방향: 1 = 늘림, -1 = 줄임 (재사용 대기 같은 것) */
  sign: 1 | -1;
  /** 누적 효과의 상한 (op 가 mul 이면 비율, add 면 수량) */
  cap: number;
  /** 화면에 쓰는 단위: % 면 비율을 백분율로, 아니면 정수 수량 */
  unit: '%' | '';
  filter?: UnitFilter;
  /** 이 궤도 연구를 이 단계까지 올려야 열린다 */
  requires: { nodeId: Id; rank: number };
}

/** 단계마다 남은 몫의 4%씩 다가간다 */
export const DEEP_RATIO = 0.96;
/** 저장·계산을 위한 안전 상한 (값이 너무 비싸 실제로는 닿기 어렵다) */
export const DEEP_MAX_LEVEL = 100;

export const DEEP_RESEARCH: DeepResearchDef[] = [
  { id: 'dr_hull', name: '심화 외골격', text: '모든 아군의 체력 {v}', stat: 'maxHp', op: 'mul', sign: 1, cap: 0.12, unit: '%',
    filter: { side: 'player' }, requires: { nodeId: 'rs_hullPlating', rank: 4 } },
  { id: 'dr_fire', name: '심화 화력 교본', text: '모든 아군의 공격력 {v}', stat: 'attackDamage', op: 'mul', sign: 1, cap: 0.12, unit: '%',
    filter: { side: 'player' }, requires: { nodeId: 'rs_firepower', rank: 4 } },
  { id: 'dr_relay', name: '심화 궤도 통신', text: '스킬 재사용 대기 {v}', stat: 'skillCooldown', op: 'mul', sign: -1, cap: 0.1, unit: '%',
    requires: { nodeId: 'rs_skillCooldown', rank: 3 } },
  { id: 'dr_ult', name: '심화 궁극기 축전', text: '궁극기 충전 속도 {v}', stat: 'ultCharge', op: 'mul', sign: 1, cap: 0.12, unit: '%',
    requires: { nodeId: 'rs3_ultCapacitor', rank: 3 } },
  { id: 'dr_stock', name: '심화 비축', text: '전투 시작 자재 {v}', stat: 'startAlloy', op: 'add', sign: 1, cap: 250, unit: '',
    requires: { nodeId: 'rs_startAlloy', rank: 3 } },
  { id: 'dr_data', name: '심화 데이터 수집', text: '작전에서 받는 개척 데이터 {v}', stat: 'dataReward', op: 'mul', sign: 1, cap: 0.15, unit: '%',
    requires: { nodeId: 'rs3_dataMining', rank: 3 } },
];

export const deepById = (id: Id) => DEEP_RESEARCH.find((d) => d.id === id);

const clampLevel = (n: number | undefined) => Math.max(0, Math.min(DEEP_MAX_LEVEL, Math.floor(n ?? 0)));

/** 단계 L 의 누적 효과 크기 (부호 없음). add 수량은 정수로 내린다 */
export function deepEffect(def: DeepResearchDef, level: number): number {
  const v = def.cap * (1 - DEEP_RATIO ** clampLevel(level));
  return def.unit === '%' ? v : Math.floor(v);
}

/** 단계 L 에서 L+1 로 올리는 값 */
export const deepCost = (level: number) => Math.round((150 * 1.06 ** Math.max(0, level)) / 10) * 10;

/** 효과를 사람이 읽는 꼴로 (+3.4%, −1.2%, +48) */
export function deepEffectLabel(def: DeepResearchDef, level: number): string {
  const v = deepEffect(def, level);
  const sign = def.sign < 0 ? '−' : '+';
  return def.unit === '%' ? `${sign}${(v * 100).toFixed(1)}%` : `${sign}${v}`;
}

/** 연구 기록에서 심화 연구에 쓴 데이터 합계 (기기 연동 합치기·화면 표시) */
export function deepSpent(research: Record<Id, number> | undefined): number {
  let sum = 0;
  for (const d of DEEP_RESEARCH) {
    const n = clampLevel(research?.[d.id]);
    for (let l = 0; l < n; l++) sum += deepCost(l);
  }
  return sum;
}

/** 심화 연구 → 전투 수정자 (갈래마다 하나) */
export function deepModifiers(research: Record<Id, number> | undefined): StatModifier[] {
  const out: StatModifier[] = [];
  for (const d of DEEP_RESEARCH) {
    const n = clampLevel(research?.[d.id]);
    if (n <= 0) continue;
    out.push({ stat: d.stat, op: d.op, value: d.sign * deepEffect(d, n), ...(d.filter ? { filter: d.filter } : {}) });
  }
  return out;
}

/** 열렸는지: 필요한 궤도 연구를 그 단계까지 올렸는지 */
export const deepOpen = (def: DeepResearchDef, research: Record<Id, number> | undefined) =>
  (research?.[def.requires.nodeId] ?? 0) >= def.requires.rank;
