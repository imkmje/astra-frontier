/**
 * 출격 보급품 (4.19): 출격 준비 화면에서 개척 데이터로 사서 그 한 판에만 쓰는 물품.
 * - 한 번 출격에 서로 다른 물품을 최대 SORTIE_SUPPLY_MAX 개까지.
 * - 출격하는 순간 값을 치르고, 이기든 지든 돌려받지 않는다. 재도전에는 따라가지 않는다.
 * - (4.21) 원정은 시작할 때 EXPEDITION_SUPPLY_MUL 배 값으로 사서 세 작전 내내 쓴다.
 * - 효과는 전투 시작 때 수정자(mods)·추가 병력(extraUnits)·규칙(rules, engine/sortieFx.ts)으로 얹는다.
 * - 특수 보급품(special): 비싸지만 판을 크게 바꾼다. 한 번에 하나만 (최대 개수 안에서 센다).
 * - 등급: 일반 보급품은 일반·고급·최상급 셋 가운데 골라 산다. 등급마다 효과 자체가 다르다.
 *   일반 = 단순 수치, 고급 = 조건이 붙거나 운영이 바뀌는 효과, 최상급 = 발동형·판을 바꾸는 규칙. 같은 보급품은 주제를 지킨다.
 *   고른 것은 'ss_stim@2'(고급)·'ss_stim@3'(최상급)처럼 id 뒤에 등급을 붙여 둔다. '@' 없는 옛 id 는 일반 등급이다.
 *   보상형(데이터·경험치)과 특수 보급품은 등급이 없다.
 */
import type { Id, SortieRule, StatModifier } from '../engine/types';

/** 등급 하나의 내용 (일반 등급은 SortieSupplyDef 자신) */
export interface SupplyTierDef {
  /** 등급 효과의 이름 (예: 처치 흥분제) */
  title: string;
  short: string;
  text: string;
  price: number;
  mods?: StatModifier[];
  extraUnits?: number;
  rules?: SortieRule[];
}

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
  /** 특수 보급품: 등급이 없고, 한 번에 하나만 고를 수 있다 */
  special?: boolean;
  /** 지금 뽑을 수 있는 병종 가운데 가장 비싼 것을 이만큼 데리고 시작한다 */
  eliteUnits?: number;
  /** 고급·최상급 규칙 (engine/sortieFx.ts) */
  rules?: SortieRule[];
  /** 고급(2)·최상급(3) 등급의 효과. 없으면 등급이 없다 */
  tiers?: { 2: SupplyTierDef; 3: SupplyTierDef };
  /** 등급 (1 일반, 2 고급, 3 최상급). sortieSupplyById 가 등급을 붙여 만든 것에만 있다 */
  tier?: SupplyTier;
  /** 등급 효과의 이름 (고급·최상급) */
  tierTitle?: string;
  /** 등급이 붙은 것이면 본래(일반 등급) id */
  baseId?: Id;
}

export type SupplyTier = 1 | 2 | 3;
export const SUPPLY_TIER_NAMES: Record<SupplyTier, string> = { 1: '일반', 2: '고급', 3: '최상급' };

/** 5.12: 2 → 3 (종류가 15가지로 늘어 조합할 거리가 생겼다) */
export const SORTIE_SUPPLY_MAX = 3;

const P = { side: 'player' as const };
const t = (title: string, price: number, short: string, text: string, more: Omit<SupplyTierDef, 'title' | 'price' | 'short' | 'text'> = {}): SupplyTierDef =>
  ({ title, price, short, text, ...more });

export const SORTIE_SUPPLIES: SortieSupplyDef[] = [
  { id: 'ss_reinforce', name: '증원 분대', short: '시작 병력 +3', price: 70, extraUnits: 3,
    text: '주력 사령관의 기본 병종 3기를 더 데리고 시작합니다.',
    tiers: {
      2: t('순환 보충', 130, '공세마다 기본 병력 1기', '적 공세가 시작될 때마다 기본 병종 1기가 기지 앞에 공짜로 나옵니다.',
        { rules: [{ kind: 'onWave', units: 1 }] }),
      3: t('긴급 강하', 190, '기지 위기 때 정예 4기 강하', '기지 내구가 처음 50% 아래로 떨어지는 순간, 지금 뽑을 수 있는 가장 비싼 병종 4기가 기지 앞에 강하합니다.',
        { rules: [{ kind: 'baseLow', below: 0.5, elite: 4, say: '긴급 강하! 정예 분대가 기지 앞에 내립니다.' }] }),
    } },
  { id: 'ss_stock', name: '비축 물자', short: '시작 자재 +200, 에테르 +40', price: 50,
    text: '전투를 시작할 때 자재 200과 에테르 40을 더 가지고 들어갑니다.',
    mods: [{ stat: 'startAlloy', op: 'add', value: 200 }, { stat: 'startEther', op: 'add', value: 40 }],
    tiers: {
      2: t('보급 호송', 100, '공세마다 자재 60·에테르 10', '적 공세가 시작될 때마다 호송대가 자재 60과 에테르 10을 실어 옵니다.',
        { rules: [{ kind: 'onWave', alloy: 60, ether: 10 }] }),
      3: t('선금 계약', 150, '자재 +700·에테르 +120, 수입 -20%', '전투를 시작할 때 자재 700과 에테르 120을 한꺼번에 받습니다. 그 대신 이번 전투 내내 자재 수입이 20% 줄어듭니다.',
        { mods: [{ stat: 'startAlloy', op: 'add', value: 700 }, { stat: 'startEther', op: 'add', value: 120 }, { stat: 'alloyIncome', op: 'mul', value: -0.2 }] }),
    } },
  { id: 'ss_stim', name: '전투 자극제', short: '공격력 +8%', price: 80,
    text: '이번 전투 동안 내 병력의 공격력이 8% 높아집니다.',
    mods: [{ stat: 'attackDamage', op: 'mul', value: 0.08, filter: P }],
    tiers: {
      2: t('처치 흥분제', 140, '처치한 병력 4초 공격 속도 +25%', '적을 쓰러뜨린 병력은 4초 동안 공격 속도가 25% 빨라집니다.',
        { rules: [{ kind: 'onKill', to: 'killer', sec: 4, mods: [{ stat: 'attackCooldown', op: 'mul', value: -0.2 }] }] }),
      3: t('돌격 주사', 200, '첫 60초 공격력 +30%', '전투를 시작하고 첫 60초 동안 내 병력의 공격력이 30% 높아집니다. 초반에 몰아치는 데 씁니다.',
        { rules: [{ kind: 'timed', until: 60, mods: [{ stat: 'attackDamage', op: 'mul', value: 0.3, filter: P }], say: '돌격 주사의 약효가 끝났습니다.' }] }),
    } },
  { id: 'ss_plating', name: '임시 장갑판', short: '받는 피해 -8%', price: 80,
    text: '이번 전투 동안 내 병력이 받는 피해가 8% 줄어듭니다.',
    mods: [{ stat: 'damageTaken', op: 'mul', value: -0.08, filter: P }],
    tiers: {
      2: t('위기 장갑', 140, '체력 50% 아래면 받는 피해 -20%', '체력이 절반 아래로 떨어진 병력은 받는 피해가 20% 줄어듭니다.',
        { rules: [{ kind: 'lowHp', below: 0.5, mods: [{ stat: 'damageTaken', op: 'mul', value: -0.2 }] }] }),
      3: t('충격 흡수판', 210, '처음 받는 큰 피해 한 번 무효', '병력마다 처음 받는 큰 피해(최대 체력의 25% 이상) 한 번을 흡수판이 통째로 막아 냅니다.',
        { rules: [{ kind: 'bigHit', ratio: 0.25 }] }),
    } },
  { id: 'ss_capacitor', name: '충전 축전기', short: '스킬 대기 -15%', price: 60,
    text: '이번 전투 동안 스킬 재사용 대기 시간이 15% 짧아집니다.',
    mods: [{ stat: 'skillCooldown', op: 'mul', value: -0.15 }],
    tiers: {
      2: t('연쇄 회로', 120, '스킬을 쓰면 다른 스킬 대기 -3초', '스킬을 하나 쓸 때마다 다른 스킬의 남은 대기 시간이 3초씩 줄어듭니다. 스킬을 번갈아 쓸수록 이득입니다.',
        { rules: [{ kind: 'onSkill', cdCut: 3 }] }),
      3: t('과충전 개시', 180, '스킬 준비된 채 시작, 첫 90초 대기 -35%', '모든 스킬이 바로 쓸 수 있는 채로 전투를 시작하고, 첫 90초 동안 스킬 대기 시간이 35% 짧아집니다.',
        { rules: [{ kind: 'start', skillsReady: true }, { kind: 'timed', until: 90, mods: [{ stat: 'skillCooldown', op: 'mul', value: -0.35 }], say: '과충전이 끝났습니다. 스킬 대기가 평소대로 돌아갑니다.' }] }),
    } },
  { id: 'ss_fuel', name: '기동 연료', short: '이동 속도 +10%', price: 60,
    text: '이번 전투 동안 내 병력의 이동 속도가 10% 빨라집니다.',
    mods: [{ stat: 'moveSpeed', op: 'mul', value: 0.1, filter: P }],
    tiers: {
      2: t('강하 추진기', 110, '나온 뒤 15초 이동 속도 +40%', '새로 나온 병력은 나온 뒤 15초 동안 이동 속도가 40% 빨라집니다. 전선까지 빨리 달려갑니다.',
        { mods: [{ stat: 'moveSpeed', op: 'mul', value: 0.4, filter: P, durationAfterSpawn: 15 }] }),
      3: t('긴급 귀환', 170, '기지 위기 때 15초 이동 +60%·피해 -20%', '기지 내구가 처음 50% 아래로 떨어지는 순간, 모든 병력이 15초 동안 이동 속도 +60%, 받는 피해 -20%로 기지로 달려옵니다.',
        { rules: [{ kind: 'baseLow', below: 0.5, buff: { sec: 15, mods: [{ stat: 'moveSpeed', op: 'mul', value: 0.6 }, { stat: 'damageTaken', op: 'mul', value: -0.2 }] }, say: '기지가 위험합니다! 전 병력 긴급 귀환.' }] }),
    } },
  { id: 'ss_ultWarm', name: '궁극기 예열', short: '궁극기 30% 찬 채 시작', price: 70,
    text: '궁극기 게이지가 30% 차 있는 채로 전투를 시작합니다. (궁극기가 열린 사령관만)',
    mods: [{ stat: 'ultStart', op: 'add', value: 0.3 }],
    tiers: {
      2: t('초반 예열', 120, '첫 120초 궁극기 충전 +60%', '전투를 시작하고 첫 120초 동안 궁극기 게이지가 60% 빨리 찹니다. (궁극기가 열린 사령관만)',
        { rules: [{ kind: 'timed', until: 120, mods: [{ stat: 'ultCharge', op: 'mul', value: 0.6 }] }] }),
      3: t('반격 장전', 190, '기지 위기 때 궁극기 가득', '기지 내구가 처음 50% 아래로 떨어지는 순간 궁극기 게이지가 가득 찹니다. (궁극기가 열린 사령관만)',
        { rules: [{ kind: 'baseLow', below: 0.5, ult: 1, say: '반격 장전 완료! 궁극기를 쓸 수 있습니다.' }] }),
    } },
  { id: 'ss_mechAmp', name: '장치 증폭기', short: '고유 장치 충전 +20%', price: 70,
    text: '이번 전투 동안 고유 장치가 20% 빨리 충전됩니다.',
    mods: [{ stat: 'mechCharge', op: 'mul', value: 0.2 }],
    tiers: {
      2: t('공세 감지기', 130, '공세마다 장치 충전 +20%', '적 공세가 시작될 때마다 고유 장치 충전이 20% 찹니다. (충전하는 장치만)',
        { rules: [{ kind: 'onWave', mech: 0.2 }] }),
      3: t('예열된 장치', 170, '고유 장치가 가득 찬 채 시작', '고유 장치가 가득 충전된 채로 전투를 시작합니다. 첫 수를 장치로 엽니다. (충전하는 장치만)',
        { rules: [{ kind: 'start', mechFull: true }] }),
    } },
  { id: 'ss_baseBrace', name: '기지 보강재', short: '기지 받는 피해 -25%', price: 50,
    text: '이번 전투 동안 아군 기지가 받는 피해가 25% 줄어듭니다.',
    mods: [{ stat: 'baseDamageTaken', op: 'mul', value: -0.25 }],
    tiers: {
      2: t('자가 수리', 110, '30초마다 기지 내구 3% 회복', '30초마다 기지 내구가 최대치의 3%씩 회복됩니다.',
        { rules: [{ kind: 'pulse', every: 30, baseHeal: 0.03 }] }),
      3: t('비상 격벽', 170, '기지 위기 때 내구 30% 회복', '기지 내구가 처음 50% 아래로 떨어지는 순간 비상 격벽이 내려와 내구를 30% 되살립니다.',
        { rules: [{ kind: 'baseLow', below: 0.5, baseHeal: 0.3, say: '비상 격벽 작동! 기지 내구를 되살렸습니다.' }] }),
    } },
  { id: 'ss_drill', name: '채굴 드릴', short: '자재 수입 +15%', price: 60,
    text: '이번 전투 동안 기지 보급과 광맥에서 들어오는 자재가 15% 늘어납니다.',
    mods: [{ stat: 'alloyIncome', op: 'mul', value: 0.15 }],
    tiers: {
      2: t('초반 굴착', 110, '첫 3분 자재 수입 +40%', '전투를 시작하고 첫 3분 동안 자재 수입이 40% 늘어납니다.',
        { rules: [{ kind: 'timed', until: 180, mods: [{ stat: 'alloyIncome', op: 'mul', value: 0.4 }], say: '초반 굴착이 끝났습니다.' }] }),
      3: t('심부 광맥', 170, '3분 뒤 자재 +45%·에테르 +25%', '3분이 지나면 심부 광맥이 열려 남은 전투 동안 자재 수입 +45%, 에테르 수입 +25%가 됩니다. 긴 전투에서 빛납니다.',
        { rules: [{ kind: 'timed', from: 180, mods: [{ stat: 'alloyIncome', op: 'mul', value: 0.45 }, { stat: 'etherIncome', op: 'mul', value: 0.25 }], say: '심부 광맥이 뚫렸습니다! 수입이 크게 늘어납니다.' }] }),
    } },
  { id: 'ss_medic', name: '야전 의무대', short: '초당 체력 0.5% 회복', price: 70,
    text: '이번 전투 동안 내 병력이 초당 최대 체력의 0.5%씩 체력을 회복합니다.',
    mods: [{ stat: 'regen', op: 'add', value: 0.005, filter: P }],
    tiers: {
      2: t('야전 천막', 120, '멈춰 있으면 초당 2% 회복', '제자리에 멈춰 진형을 지키는 병력은 초당 최대 체력의 2%씩 회복합니다. 버티는 싸움에 씁니다.',
        { mods: [{ stat: 'regen', op: 'add', value: 0.02, filter: P, whenHolding: true }] }),
      3: t('구급 펄스', 200, '40초마다 모든 병력 체력 25% 회복', '40초마다 의무대가 구급 펄스를 보내 모든 병력의 체력을 최대치의 25%씩 되살립니다.',
        { rules: [{ kind: 'pulse', every: 40, heal: 0.25 }] }),
    } },
  { id: 'ss_scope', name: '정밀 조준경', short: '사거리 +8%', price: 80,
    text: '이번 전투 동안 내 병력의 사거리가 8% 늘어납니다.',
    mods: [{ stat: 'attackRange', op: 'mul', value: 0.08, filter: P }],
    tiers: {
      2: t('거치 사격', 130, '멈춰 있으면 사거리 +20%', '제자리에 멈춰 진형을 지키는 병력은 사거리가 20% 늘어납니다.',
        { mods: [{ stat: 'attackRange', op: 'mul', value: 0.2, filter: P, whenHolding: true }] }),
      3: t('표적 추적', 190, '처치한 병력 8초 사거리 +30%·공격력 +15%', '적을 쓰러뜨린 병력은 8초 동안 사거리 +30%, 공격력 +15%로 다음 표적을 노립니다.',
        { rules: [{ kind: 'onKill', to: 'killer', sec: 8, mods: [{ stat: 'attackRange', op: 'mul', value: 0.3 }, { stat: 'attackDamage', op: 'mul', value: 0.15 }] }] }),
    } },
  { id: 'ss_rapidBuild', name: '신속 조립', short: '생산 시간 -12%', price: 70,
    text: '이번 전투 동안 병력을 만드는 시간이 12% 짧아집니다.',
    mods: [{ stat: 'buildTime', op: 'mul', value: -0.12 }],
    tiers: {
      2: t('초반 증산', 120, '첫 3분 생산 시간 -35%', '전투를 시작하고 첫 3분 동안 병력을 만드는 시간이 35% 짧아집니다.',
        { rules: [{ kind: 'timed', until: 180, mods: [{ stat: 'buildTime', op: 'mul', value: -0.35 }], say: '초반 증산이 끝났습니다.' }] }),
      3: t('공세 즉응', 180, '공세마다 만드는 병력 2기 즉시 완성', '적 공세가 시작될 때마다, 만들고 있던 병력 가운데 앞의 2기가 그 자리에서 완성됩니다.',
        { rules: [{ kind: 'onWave', rush: 2 }] }),
    } },
  { id: 'ss_lootDeal', name: '전리품 계약', short: '보상형, 데이터 +30%', price: 40, reward: { data: 0.3 },
    text: '전투는 그대로이고, 이번 판에 받는 개척 데이터가 30% 늘어납니다. 보상형은 한 번에 하나만 고를 수 있습니다.' },
  { id: 'ss_recorder', name: '전투 기록기', short: '보상형, 경험치 +25%', price: 50, reward: { exp: 0.25 },
    text: '전투는 그대로이고, 이번 판에 받는 사령관 경험치가 25% 늘어납니다. 보상형은 한 번에 하나만 고를 수 있습니다.' },
  { id: 'ss_vital', name: '강화 혈청', short: '체력 +10%', price: 80,
    text: '이번 전투 동안 내 병력의 최대 체력이 10% 늘어납니다.',
    mods: [{ stat: 'maxHp', op: 'mul', value: 0.1, filter: P }],
    tiers: {
      2: t('보병 강화', 120, '보병·강하병 체력 +25%', '보병과 강하병의 최대 체력이 25% 늘어납니다. 다른 병력은 그대로입니다.',
        { mods: [{ stat: 'maxHp', op: 'mul', value: 0.25, filter: { side: 'player', tagsAny: ['infantry', 'dropTroop'] } }] }),
      3: t('응급 주사', 190, '체력 30% 아래면 초당 4% 회복', '체력이 30% 아래로 떨어진 병력에게 응급 주사가 놓여, 30%를 넘을 때까지 초당 최대 체력의 4%씩 회복합니다.',
        { rules: [{ kind: 'lowHp', below: 0.3, mods: [{ stat: 'regen', op: 'add', value: 0.04 }] }] }),
    } },
  { id: 'ss_trigger', name: '경량 방아쇠', short: '공격 속도 +9%', price: 80,
    text: '이번 전투 동안 내 병력의 공격 간격이 8% 짧아집니다.',
    mods: [{ stat: 'attackCooldown', op: 'mul', value: -0.08, filter: P }],
    tiers: {
      2: t('기계 연동', 120, '차량·기갑 공격 속도 +20%', '차량과 기갑 병력의 공격 간격이 20% 짧아집니다. 다른 병력은 그대로입니다.',
        { mods: [{ stat: 'attackCooldown', op: 'mul', value: -0.17, filter: { side: 'player', tagsAny: ['vehicle', 'mech'] } }] }),
      3: t('탄막 개시', 190, '공세마다 8초 공격 속도 +40%', '적 공세가 시작될 때마다 모든 병력이 8초 동안 공격 속도 +40%로 탄막을 퍼붓습니다.',
        { rules: [{ kind: 'onWave', buff: { sec: 8, mods: [{ stat: 'attackCooldown', op: 'mul', value: -0.29 }] } }] }),
    } },
  { id: 'ss_etherTap', name: '에테르 도관', short: '에테르 +20, 수입 +20%', price: 60,
    text: '전투를 시작할 때 에테르 20을 더 갖고, 이번 전투 동안 에테르 수입이 20% 늘어납니다.',
    mods: [{ stat: 'etherIncome', op: 'mul', value: 0.2 }, { stat: 'startEther', op: 'add', value: 20 }],
    tiers: {
      2: t('절약 회로', 110, '스킬 에테르 소모 -20%', '스킬을 쓸 때 드는 에테르가 20% 줄어듭니다.',
        { mods: [{ stat: 'skillEtherCost', op: 'mul', value: -0.2 }] }),
      3: t('에테르 분출', 170, '45초마다 에테르 +35', '45초마다 도관에서 에테르가 분출해 에테르 35를 얻습니다.',
        { rules: [{ kind: 'pulse', every: 45, ether: 35 }] }),
    } },
  { id: 'ss_bargain', name: '납품 계약', short: '병력 비용 -8%', price: 70,
    text: '이번 전투 동안 병력을 뽑는 값이 8% 싸집니다.',
    mods: [{ stat: 'unitCost', op: 'mul', value: -0.08 }],
    tiers: {
      2: t('기갑 할인', 120, '차량·기갑 비용 -18%', '차량과 기갑 병력을 뽑는 값이 18% 싸집니다. 다른 병력은 그대로입니다.',
        { mods: [{ stat: 'unitCost', op: 'mul', value: -0.18, filter: { tagsAny: ['vehicle', 'mech'] } }] }),
      3: t('장기 계약', 170, '3분 뒤 병력 비용 -22%', '3분이 지나면 장기 계약이 발효되어 남은 전투 동안 병력을 뽑는 값이 22% 싸집니다.',
        { rules: [{ kind: 'timed', from: 180, mods: [{ stat: 'unitCost', op: 'mul', value: -0.22 }], say: '장기 계약 발효! 병력 값이 내려갑니다.' }] }),
    } },
  { id: 'ss_breach', name: '공성 폭약', short: '건물 피해 +20%', price: 60,
    text: '이번 전투 동안 적 건물·둥지·거점에 주는 피해가 20% 늘어납니다.',
    mods: [{ stat: 'siegeDamage', op: 'mul', value: 0.2, filter: P }],
    tiers: {
      2: t('거치 폭파', 110, '멈춰 있으면 건물 피해 +45%', '제자리에 멈춰 자리를 잡은 병력은 적 건물·둥지에 주는 피해가 45% 늘어납니다.',
        { mods: [{ stat: 'siegeDamage', op: 'mul', value: 0.45, filter: P, whenHolding: true }] }),
      3: t('폭파 신호', 160, '적 건물을 부수면 10초 공격력 +20%', '적 건물·둥지 하나를 무너뜨릴 때마다 모든 병력이 10초 동안 공격력이 20% 오릅니다.',
        { rules: [{ kind: 'onKill', to: 'all', tagsAny: ['structure'], sec: 10, mods: [{ stat: 'attackDamage', op: 'mul', value: 0.2 }] }] }),
    } },
  { id: 'ss_veil', name: '휴대 방어막', short: '보호막 +20', price: 70,
    text: '이번 전투 동안 내 병력이 보호막 20을 두르고, 1초마다 2씩 다시 채웁니다.',
    mods: [{ stat: 'maxShield', op: 'add', value: 20, filter: P }, { stat: 'shieldRegen', op: 'add', value: 2, filter: P }],
    tiers: {
      2: t('두꺼운 막', 120, '보호막 +60, 다시 차지 않음', '병력마다 두꺼운 보호막 60을 두르고 나옵니다. 한 번 깎이면 다시 차지 않습니다.',
        { mods: [{ stat: 'maxShield', op: 'add', value: 60, filter: P }] }),
      3: t('방어막 재충전', 180, '공세마다 보호막 +40, 가득 채움', '적 공세가 시작될 때마다 모든 병력이 25초 동안 보호막 40을 더 두르고, 보호막이 가득 찹니다.',
        { rules: [{ kind: 'onWave', buff: { sec: 25, mods: [{ stat: 'maxShield', op: 'add', value: 40 }] }, shieldFill: true }] }),
    } },
  { id: 'ss_ultCell', name: '궁극기 축전지', short: '궁극기 충전 +20%', price: 70,
    text: '이번 전투 동안 궁극기 게이지가 20% 빨리 찹니다. (궁극기가 열린 사령관만)',
    mods: [{ stat: 'ultCharge', op: 'mul', value: 0.2 }],
    tiers: {
      2: t('공세 충전', 130, '공세마다 궁극기 +10%', '적 공세가 시작될 때마다 궁극기 게이지가 10% 찹니다. (궁극기가 열린 사령관만)',
        { rules: [{ kind: 'onWave', ult: 0.1 }] }),
      3: t('궁극 고양', 190, '궁극기를 쓰면 15초 공격력 +20%·피해 -15%', '궁극기를 쓸 때마다 모든 병력이 15초 동안 공격력 +20%, 받는 피해 -15%로 몰아칩니다. (궁극기가 열린 사령관만)',
        { rules: [{ kind: 'onUlt', sec: 15, mods: [{ stat: 'attackDamage', op: 'mul', value: 0.2 }, { stat: 'damageTaken', op: 'mul', value: -0.15 }] }] }),
    } },
  { id: 'ss_fortKit', name: '방어 시설 키트', short: '시설 값 -25%, 체력 +20%', price: 60,
    text: '이번 전투 동안 방어 시설을 짓는 값이 25% 싸지고, 지은 방어 시설의 체력이 20% 늘어납니다.',
    mods: [{ stat: 'defenseCost', op: 'mul', value: -0.25 }, { stat: 'maxHp', op: 'mul', value: 0.2, filter: { side: 'player', tagsAny: ['structure'] } }],
    tiers: {
      2: t('포탑 개량', 110, '방어 시설 공격력 +25%·사거리 +20%', '지은 방어 시설의 공격력이 25%, 사거리가 20% 늘어납니다.',
        { mods: [{ stat: 'attackDamage', op: 'mul', value: 0.25, filter: { side: 'player', tagsAny: ['structure'] } }, { stat: 'attackRange', op: 'mul', value: 0.2, filter: { side: 'player', tagsAny: ['structure'] } }] }),
      3: t('비상 수리반', 160, '30초마다 방어 시설 체력 20% 회복', '30초마다 수리반이 돌며 지은 방어 시설의 체력을 최대치의 20%씩 회복시킵니다.',
        { rules: [{ kind: 'pulse', every: 30, heal: 0.2, who: 'defense' }] }),
    } },
  { id: 'ss_bounty', name: '현상금 계약', short: '처치 보상 +25%', price: 60,
    text: '이번 전투 동안 적을 쓰러뜨렸을 때 떨어지는 잔해 자재와 에테르가 25% 늘어납니다.',
    mods: [{ stat: 'killBounty', op: 'mul', value: 0.25 }],
    tiers: {
      2: t('사냥 수당', 110, '처치마다 에테르 +1', '적을 하나 쓰러뜨릴 때마다 에테르 1을 바로 받습니다. 많이 잡을수록 스킬을 더 씁니다.',
        { rules: [{ kind: 'killRes', ether: 1 }] }),
      3: t('현상수배', 170, '25기 처치마다 자재 150·에테르 25', '적을 25기 쓰러뜨릴 때마다 현상금으로 자재 150과 에테르 25를 받습니다.',
        { rules: [{ kind: 'killEvery', n: 25, alloy: 150, ether: 25, say: '현상금 지급: 자재 150, 에테르 25.' }] }),
    } },
  { id: 'ss_triage', name: '전장 수습반', short: '처치 시 곁의 병력 회복 2%', price: 70,
    text: '이번 전투 동안 적이 쓰러지면 그 곁의 내 병력이 최대 체력의 2%를 회복합니다.',
    mods: [{ stat: 'killHeal', op: 'add', value: 0.02 }],
    tiers: {
      2: t('전우 구호', 110, '병력이 쓰러지면 곁의 병력 10% 회복', '내 병력이 쓰러지면 그 곁의 병력이 최대 체력의 10%를 되찾습니다. 버티는 싸움에 씁니다.',
        { rules: [{ kind: 'onLoss', heal: 0.1 }] }),
      3: t('승전 회복', 180, '30기 처치마다 모든 병력 30% 회복', '적을 30기 쓰러뜨릴 때마다 모든 병력의 체력이 최대치의 30%씩 회복합니다.',
        { rules: [{ kind: 'killEvery', n: 30, heal: 0.3, say: '승전 회복! 전 병력의 상처를 돌봅니다.' }] }),
    } },
  { id: 'ss_scrapNet', name: '회수 그물', short: '쓰러지면 비용 12% 회수', price: 60,
    text: '이번 전투 동안 내 병력이 쓰러지면 자재 비용의 12%를 돌려받습니다.',
    mods: [{ stat: 'scrapRefund', op: 'add', value: 0.12, filter: P }],
    tiers: {
      2: t('기갑 회수', 110, '차량·기갑이 쓰러지면 비용 35% 회수', '차량과 기갑 병력이 쓰러지면 자재 비용의 35%를 돌려받습니다. 다른 병력은 돌려받지 않습니다.',
        { mods: [{ stat: 'scrapRefund', op: 'add', value: 0.35, filter: { side: 'player', tagsAny: ['vehicle', 'mech'] } }] }),
      3: t('완전 보상', 170, '처음 쓰러진 6기는 비용 전부 환불', '처음으로 쓰러진 병력 6기는 자재·에테르 비용을 전부 돌려받습니다.',
        { rules: [{ kind: 'onLoss', refundFirst: 6 }] }),
    } },
  { id: 'ss_mechLens', name: '장치 확장 렌즈', short: '고유 장치 범위 +15%', price: 70,
    text: '이번 전투 동안 고유 장치의 범위가 15% 넓어집니다.',
    mods: [{ stat: 'mechArea', op: 'mul', value: 0.15 }],
    tiers: {
      2: t('광역 조정', 120, '장치 범위 +35%, 충전 -10%', '고유 장치의 범위가 35% 넓어지는 대신 충전이 10% 느려집니다.',
        { mods: [{ stat: 'mechArea', op: 'mul', value: 0.35 }, { stat: 'mechCharge', op: 'mul', value: -0.1 }] }),
      3: t('공세 증폭', 180, '공세마다 20초 장치 범위 +50%', '적 공세가 시작될 때마다 20초 동안 고유 장치의 범위가 50% 넓어집니다.',
        { rules: [{ kind: 'onWave', gbuff: { sec: 20, mods: [{ stat: 'mechArea', op: 'mul', value: 0.5 }] } }] }),
    } },
  { id: 'ss_heroBeacon', name: '귀환 신호기', short: '영웅 재투입 -25%', price: 60,
    text: '이번 전투 동안 쓰러진 영웅이 기지에서 다시 나오는 시간이 25% 줄어듭니다. (영웅형 사령관만)',
    mods: [{ stat: 'heroRespawn', op: 'mul', value: -0.25 }],
    tiers: {
      2: t('영웅 장갑', 110, '영웅 체력 +20%·받는 피해 -10%', '전장에 나오는 사령관(영웅)의 체력이 20% 늘고, 받는 피해가 10% 줄어듭니다. (영웅형 사령관만)',
        { mods: [{ stat: 'maxHp', op: 'mul', value: 0.2, filter: { side: 'player', tagsAny: ['hero'] } }, { stat: 'damageTaken', op: 'mul', value: -0.1, filter: { side: 'player', tagsAny: ['hero'] } }] }),
      3: t('불사 신호', 170, '영웅이 처음 쓰러질 때 50%로 일어섬', '영웅이 처음 쓰러질 때 그 자리에서 체력 50%로 다시 일어섭니다. (영웅형 사령관만)',
        { mods: [{ stat: 'revive', op: 'add', value: 0.5, filter: { side: 'player', tagsAny: ['hero'] } }] }),
    } },
  // ── 특수 보급품 3종: 비싸지만 판을 크게 바꾼다. 등급이 없고, 한 번에 하나만 ──
  { id: 'ss_pUltCore', name: '이중 축전 코어', short: '궁극기 가득, 충전 +25%', price: 300, special: true,
    text: '궁극기 게이지가 가득 찬 채로 전투를 시작하고, 이번 전투 동안 25% 빨리 찹니다. 한 판에 궁극기를 한 번 더 쓰는 셈입니다. (궁극기가 열린 사령관만)',
    mods: [{ stat: 'ultStart', op: 'add', value: 1 }, { stat: 'ultCharge', op: 'mul', value: 0.25 }] },
  { id: 'ss_pProto', name: '시제 기체 투입', short: '가장 비싼 병종 2기로 시작', price: 340, special: true, eliteUnits: 2,
    text: '지금 뽑을 수 있는 병종 가운데 가장 비싼 것 2기를 공짜로 데리고 시작합니다.' },
  { id: 'ss_pRevive', name: '부활 규약', short: '쓰러지면 한 번 부활 (30%)', price: 380, special: true,
    text: '이번 전투 동안 내 병력이 각각 처음 쓰러질 때 최대 체력의 30%로 한 번 다시 일어섭니다.',
    mods: [{ stat: 'revive', op: 'add', value: 0.3, filter: P }] },
];

/** 5.28.1 보급품 고르기 화면의 갈래 (모든 보급품이 꼭 한 갈래에 든다, tests/sortieSupplies) */
export const SUPPLY_GROUPS: { id: string; name: string; ids: Id[] }[] = [
  { id: 'attack', name: '공격', ids: ['ss_stim', 'ss_trigger', 'ss_scope', 'ss_breach', 'ss_reinforce', 'ss_fuel'] },
  { id: 'guard', name: '생존·기지', ids: ['ss_plating', 'ss_vital', 'ss_veil', 'ss_medic', 'ss_triage', 'ss_baseBrace', 'ss_fortKit'] },
  { id: 'skill', name: '스킬·장치', ids: ['ss_capacitor', 'ss_ultWarm', 'ss_ultCell', 'ss_mechAmp', 'ss_mechLens', 'ss_heroBeacon'] },
  { id: 'eco', name: '자원', ids: ['ss_stock', 'ss_drill', 'ss_etherTap', 'ss_bargain', 'ss_rapidBuild', 'ss_bounty', 'ss_scrapNet'] },
  { id: 'reward', name: '보상', ids: ['ss_lootDeal', 'ss_recorder'] },
  { id: 'special', name: '특수', ids: ['ss_pUltCore', 'ss_pProto', 'ss_pRevive'] },
];

const baseById = new Map(SORTIE_SUPPLIES.map((s) => [s.id, s]));

/** 등급을 고를 수 있는지 (보상형·특수 보급품은 일반 등급뿐) */
export const tierable = (d: SortieSupplyDef) => !!d.tiers;

/** 'ss_stim@2' → { base: 'ss_stim', tier: 2 }. '@' 가 없거나 이상하면 일반 */
export function parseSupplyId(id: Id): { base: Id; tier: SupplyTier } {
  const at = id.lastIndexOf('@');
  if (at < 0) return { base: id, tier: 1 };
  const n = Number(id.slice(at + 1));
  return { base: id.slice(0, at), tier: n === 2 || n === 3 ? n : 1 };
}
export const supplyIdOf = (base: Id, tier: SupplyTier) => (tier === 1 ? base : `${base}@${tier}`);

/** 등급이 붙은 보급품 정의 (등급 1 은 목록 그대로). 효과는 일반 등급을 물려받지 않고 그 등급 것만 쓴다 */
function withTier(d: SortieSupplyDef, tier: SupplyTier): SortieSupplyDef {
  if (tier === 1 || !d.tiers) return d;
  const x = d.tiers[tier];
  return {
    id: supplyIdOf(d.id, tier), baseId: d.id, tier, tierTitle: x.title,
    name: `${d.name} (${SUPPLY_TIER_NAMES[tier]})`,
    short: x.short, text: `${SUPPLY_TIER_NAMES[tier]} 「${x.title}」: ${x.text}`, price: x.price,
    ...(x.mods ? { mods: x.mods } : {}), ...(x.extraUnits ? { extraUnits: x.extraUnits } : {}), ...(x.rules ? { rules: x.rules } : {}),
  };
}

/** id(등급이 붙었을 수도 있다)로 보급품을 찾는다. 등급을 붙일 수 없는 것에 붙은 등급은 없는 것으로 본다 */
export function sortieSupplyById(id: Id): SortieSupplyDef | undefined {
  const { base, tier } = parseSupplyId(id);
  const d = baseById.get(base);
  if (!d) return undefined;
  if (tier !== 1 && !tierable(d)) return undefined;
  return withTier(d, tier);
}

/** 겹친 것·없는 것을 빼고 최대 개수까지만. 같은 보급품은 등급이 달라도 하나만 (먼저 고른 것) */
export function cleanSupplies(ids: readonly Id[] | undefined): Id[] {
  const out: Id[] = [];
  const bases: Id[] = [];
  for (const id of ids ?? []) {
    const d = sortieSupplyById(id);
    const base = parseSupplyId(id).base;
    if (!d || bases.includes(base) || out.length >= SORTIE_SUPPLY_MAX) continue;
    if (d.reward && out.some((o) => sortieSupplyById(o)?.reward)) continue; // 보상형은 하나만
    if (d.special && out.some((o) => sortieSupplyById(o)?.special)) continue; // 특수는 하나만
    out.push(id);
    bases.push(base);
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
