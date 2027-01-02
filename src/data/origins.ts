/**
 * 기원 특성 (3.5.0): 같은 기원 병력은 같은 규칙 하나를 따른다. 사령관 개인 능력(패시브)과 따로 더해진다.
 * 사령관이 직접 거느리는 병종(그 사령관의 units)에만 붙는다. 공생은 생체 태그로 정해 소환된 새끼까지 포함.
 */
import type { CommanderDef, Origin, StatModifier } from '../engine/types';

export interface OriginDef {
  id: Origin;
  /** 기원 설명 (한 줄) */
  blurb: string;
  trait: { name: string; description: string };
  /** 그 사령관 병력에 붙일 수치 (unitIds 는 적용할 때 채운다) */
  modifiers: (unitIds: string[]) => StatModifier[];
  /** 5.8 전장에 나오는 사령관 본인(영웅)에게도 특성을 붙인다 */
  withHero?: boolean;
}

export const ORIGINS: Partial<Record<Origin, OriginDef>> = {
  강철: {
    id: '강철', blurb: '개척 연합의 표준 기계화 부대. 장갑과 화력으로 밀어붙입니다.',
    trait: { name: '단단한 차체', description: '병력의 장갑이 1 늘어납니다.' },
    modifiers: (unitIds) => [{ stat: 'armor', op: 'add', value: 1, filter: { unitIds } }],
  },
  공생: {
    id: '공생', blurb: '길들인 군체 생물과 함께 싸웁니다. 상처를 스스로 메웁니다.',
    trait: { name: '생체 재생', description: '생체 병력이 초당 최대 체력의 0.3%씩 스스로 회복하고, 적에게 입힌 피해의 5%만큼 체력을 회복합니다(흡혈).' },
    modifiers: () => [
      { stat: 'regen', op: 'add', value: 0.003, filter: { tagsAny: ['bio'] } },
      { stat: 'lifesteal', op: 'add', value: 0.05, filter: { tagsAny: ['bio'] } },
    ],
  },
  위상: {
    id: '위상', blurb: '공간을 접는 위상 기술. 맞기 직전 몸을 비켜 흘리고, 관문으로 전장을 건너뜁니다.',
    trait: { name: '위상 회피', description: '병력이 8초마다 한 번, 받는 공격 하나를 몸을 비켜 흘려 보냅니다(피해 없음).' },
    modifiers: (unitIds) => [{ stat: 'phaseEvade', op: 'add', value: 8, filter: { unitIds } }],
  },
  항성: {
    id: '항성', blurb: '항성 빛을 모아 쓰는 부대. 얇은 빛의 막이 먼저 맞아 줍니다.',
    trait: { name: '항성 보호막', description: '병력이 보호막 30을 두르고, 보호막은 초당 3씩 다시 찹니다.' },
    modifiers: (unitIds) => [
      { stat: 'maxShield', op: 'add', value: 30, filter: { unitIds } },
      { stat: 'shieldRegen', op: 'add', value: 3, filter: { unitIds } },
    ],
  },
  잔향: {
    id: '잔향', blurb: '사라진 것의 메아리를 붙잡아 싸웁니다. 쓰러져도 흔적이 남습니다.',
    trait: { name: '잔향 파동', description: '병력이 쓰러지면 그 자리에서 최대 체력의 25%만큼 주변(반경 80) 적에게 피해를 줍니다.' },
    modifiers: (unitIds) => [{ stat: 'echoPulse', op: 'add', value: 0.25, filter: { unitIds } }],
  },
  고철: {
    id: '고철', blurb: '버려진 잔해를 주워 고쳐 쓰는 부대. 부서져도 빨리 다시 세워집니다.',
    trait: { name: '고철 회수', description: '병력이 쓰러지면 그 자재 비용의 15%를 돌려받습니다.' },
    modifiers: (unitIds) => [{ stat: 'scrapRefund', op: 'add', value: 0.15, filter: { unitIds } }],
  },
  서리: {
    id: '서리', blurb: '얼음 행성의 혹한을 견뎌 낸 부대. 맞은 적의 발을 얼려 묶어 둡니다.',
    trait: { name: '냉기', description: '병력에게 맞은 적이 2초 동안 15% 느려집니다. 계속 맞으면 겹쳐서 최대 30%까지 느려집니다.' },
    modifiers: (unitIds) => [{ stat: 'chill', op: 'add', value: 0.15, filter: { unitIds } }],
  },
  심층: {
    id: '심층', blurb: '땅속 깊이 사는 하나의 거대한 정신. 숨어서 기다렸다가 덮칩니다.',
    trait: { name: '잠복', description: '병력이 2초 동안 움직이지도 공격하지도 않으면 땅속에 숨습니다. 숨은 병력은 적이 120 안에 와야 노릴 수 있고, 숨은 채 하는 첫 공격은 피해가 30% 늘어납니다. 공격하면 1.2초 드러납니다.' },
    modifiers: (unitIds) => [{ stat: 'burrow', op: 'add', value: 0.3, filter: { unitIds } }],
  },
  천인: {
    id: '천인', blurb: '하늘에서 내려온 기계 천사들. 쓰러져도 한 번은 빛으로 다시 일어섭니다.',
    trait: { name: '부활의 빛 · 성광 · 후광', description: '병력과 사령관이 ① 전투마다 처음 쓰러질 때 체력 30%로 다시 일어서고, ② 최대 체력 10%만큼 성광 보호막을 둘러 4초 동안 안 맞으면 다시 채우며, ③ 곁(150)의 아군이 받는 피해를 5% 줄여 줍니다(후광, 겹치지 않음).' },
    modifiers: (unitIds) => [
      { stat: 'revive', op: 'add', value: 0.3, filter: { unitIds } },
      { stat: 'grace', op: 'add', value: 0.1, filter: { unitIds } },
      { stat: 'halo', op: 'add', value: 0.05, filter: { unitIds } },
    ],
    withHero: true,
  },
  폭풍: {
    id: '폭풍', blurb: '천 년 동안 구름 위를 떠돈 뱃사람들. 움직일수록 몸에 전기가 쌓입니다.',
    trait: { name: '정전기', description: '병력이 움직이면 전기가 쌓이고, 싸우는 동안에도 조금씩 찹니다. 가득 차면 다음 공격이 번개가 되어 곁(140)의 적 둘에게 피해의 40%로 옮겨붙습니다.' },
    modifiers: (unitIds) => [{ stat: 'static', op: 'add', value: 0.4, filter: { unitIds } }],
    withHero: true,
  },
  파수: {
    id: '파수', blurb: '하늘문을 지키던 돌 파수꾼들. 함께 서 있을수록 단단합니다.',
    trait: { name: '대열', description: '병력은 곁(110)에 있는 아군 하나마다 공격력이 3% 오르고 받는 피해가 3% 줄어듭니다. 다섯까지 셉니다.' },
    modifiers: (unitIds) => [{ stat: 'rank', op: 'add', value: 0.03, filter: { unitIds } }],
    withHero: true,
  },
  물결: {
    id: '물결', blurb: '다른 별의 바다에서 건너온 물의 생명. 한 몸이 쓰러져도 그 물은 곁의 몸으로 이어집니다.',
    trait: { name: '흘러듦', description: '병력이 쓰러지면 그 물이 주변(반경 160)에서 가장 많이 다친 아군에게 흘러들어, 쓰러진 병력 최대 체력의 20%만큼 회복시킵니다.' },
    modifiers: (unitIds) => [{ stat: 'inflow', op: 'add', value: 0.2, filter: { unitIds } }],
  },
};

export const originOf = (c: CommanderDef): Origin => c.origin ?? '강철';
/** (3.31) 화면에 보이는 세력 이름. 데이터 속 기원 id(강철·공생 …)는 저장 호환을 위해 그대로 둔다 */
export const ORIGIN_NAME: Record<Origin, string> = {
  강철: '개척 연합', 공생: '군체', 위상: '위상', 항성: '태양족', 잔향: '망령', 결정: '위상', 고철: '유랑단', 서리: '서리족', 심층: '심층족', 천인: '천인', 폭풍: '폭풍족', 파수: '파수대', 물결: '물결족',
};
export const originName = (o: Origin | undefined): string => ORIGIN_NAME[o ?? '강철'];
export function originModifiers(c: CommanderDef): StatModifier[] {
  const o = ORIGINS[originOf(c)];
  if (!o) return [];
  const ids = c.units.map((u) => u.id);
  // 5.34 야누: 숨은 쌍둥이 병종도 같은 기원 특성을 받는다
  for (const u of c.twinUnits ?? []) ids.push(u.id);
  if (o.withHero && c.hero) ids.push(c.hero.unit.id);
  return o.modifiers(ids);
}

/** 3.36.3: 부관 고르기 — 기원별로 묶는다(ORIGINS 차례). 기원이 없는 전속 부관은 맨 뒤 '전속 부관' 묶음 */
export function groupDeputiesByOrigin<T extends { origin?: Origin }>(list: T[]): Array<{ key: string; label: string; items: T[] }> {
  const order = Object.keys(ORIGINS) as Origin[];
  const groups = new Map<string, T[]>();
  for (const d of list) {
    const k = d.origin ?? '';
    const g = groups.get(k);
    if (g) g.push(d); else groups.set(k, [d]);
  }
  const rank = (k: string) => (k === '' ? 999 : (order.indexOf(k as Origin) + 99) % 99);
  return [...groups.entries()].sort((a, b) => rank(a[0]) - rank(b[0]))
    .map(([k, items]) => ({ key: k || 'dedicated', label: k ? originName(k as Origin) : '전속 부관', items }));
}

/** 3.12: 고르기 화면용 — 기원별로 묶는다. 순서는 ORIGINS 에 적은 차례, 묶음 안은 원래 차례 */
export function groupByOrigin<T extends CommanderDef>(list: T[]): Array<{ origin: Origin; def?: OriginDef; items: T[] }> {
  const order = Object.keys(ORIGINS) as Origin[];
  const groups = new Map<Origin, T[]>();
  for (const c of list) {
    const o = originOf(c);
    const g = groups.get(o);
    if (g) g.push(c); else groups.set(o, [c]);
  }
  return [...groups.entries()]
    .sort((a, b) => (order.indexOf(a[0]) + 99) % 99 - (order.indexOf(b[0]) + 99) % 99)
    .map(([origin, items]) => ({ origin, def: ORIGINS[origin], items }));
}

/* ───────────── 기원 시너지 (4.29) ───────────── */
/**
 * 주력 · AI 아군 · 부관 중 주력과 같은 기원이 몇인지 센다 (주력 포함, 1~3).
 * 2 = 주력 병력의 기원 특성 1.5배. 3 = 기원 특성 2배 + 기원별 추가 효과, AI 아군 병력도 같이 받는다.
 * 부관 전용 인물(하나·룩·벡스)은 기원이 없어 세지 않는다.
 */
export interface SynergyBonus { name: string; description: string; modifiers: (unitIds: string[]) => StatModifier[] }

export const SYNERGY_BONUS: Partial<Record<Origin, SynergyBonus>> = {
  강철: { name: '합동 포화', description: '병력 공격력 +6%', modifiers: (unitIds) => [{ stat: 'attackDamage', op: 'mul', value: 0.06, filter: { unitIds } }] },
  공생: { name: '군체 공명', description: '병력 최대 체력 +7%', modifiers: (unitIds) => [{ stat: 'maxHp', op: 'mul', value: 0.07, filter: { unitIds } }] },
  위상: { name: '접힌 행군', description: '병력 이동 속도 +10%', modifiers: (unitIds) => [{ stat: 'moveSpeed', op: 'mul', value: 0.1, filter: { unitIds } }] },
  항성: { name: '삼중 집광', description: '모든 스킬 재사용 -8%', modifiers: () => [{ stat: 'skillCooldown', op: 'mul', value: -0.08 }] },
  잔향: { name: '겹친 메아리', description: '병력이 받는 피해 -6%', modifiers: (unitIds) => [{ stat: 'damageTaken', op: 'mul', value: -0.06, filter: { unitIds } }] },
  고철: { name: '공동 폐기장', description: '병력 비용 -6%', modifiers: (unitIds) => [{ stat: 'unitCost', op: 'mul', value: -0.06, filter: { unitIds } }] },
  서리: { name: '혹한 전선', description: '병력 공격 속도 +8%', modifiers: (unitIds) => [{ stat: 'attackCooldown', op: 'mul', value: -0.07, filter: { unitIds } }] },
  천인: { name: '천상 합창', description: '병력 재생 +0.5%(초당 최대 체력의 0.5%)', modifiers: (unitIds) => [{ stat: 'regen', op: 'add', value: 0.005, filter: { unitIds } }] },
  심층: { name: '두꺼운 갑각', description: '병력 장갑 +1', modifiers: (unitIds) => [{ stat: 'armor', op: 'add', value: 1, filter: { unitIds } }] },
  파수: { name: '한 몸처럼', description: '병력 최대 체력 +7%', modifiers: (unitIds) => [{ stat: 'maxHp', op: 'mul', value: 0.07, filter: { unitIds } }] },
  물결: { name: '같은 바다', description: '병력 재생 +0.5%(초당 최대 체력의 0.5%)', modifiers: (unitIds) => [{ stat: 'regen', op: 'add', value: 0.005, filter: { unitIds } }] },
  폭풍: { name: '한 바람', description: '병력 이동 속도 +10%', modifiers: (unitIds) => [{ stat: 'moveSpeed', op: 'mul', value: 0.1, filter: { unitIds } }] },
};

export interface SynergyInfo { origin: Origin; count: 1 | 2 | 3; ally: boolean; deputy: boolean }

export function originSynergy(main: CommanderDef, ally: CommanderDef | null | undefined, deputyOrigin: Origin | undefined): SynergyInfo {
  const o = originOf(main);
  const a = !!ally && ally.id !== main.id && originOf(ally) === o;
  const d = deputyOrigin === o;
  return { origin: o, count: (1 + (a ? 1 : 0) + (d ? 1 : 0)) as 1 | 2 | 3, ally: a, deputy: d };
}

/** 기원 특성을 k 배로 만들기 위한 덧붙임 (k-1 만큼). 위상 회피는 '몇 초마다'라 간격을 1/k 로 줄인다 */
function traitExtra(c: CommanderDef, k: number): StatModifier[] {
  return originModifiers(c).map((m) => (m.stat === 'phaseEvade'
    ? { ...m, value: m.value / k - m.value }
    : { ...m, value: m.value * (k - 1) }));
}

/** 시너지 수정자: player = 주력 병력에, ally = AI 아군 병력에 (3일 때만) */
export function synergyModifiers(info: SynergyInfo, main: CommanderDef, ally: CommanderDef | null | undefined): { player: StatModifier[]; ally: StatModifier[] } {
  if (info.count < 2) return { player: [], ally: [] };
  const k = info.count === 3 ? 2 : 1.5;
  const bonus = info.count === 3 ? SYNERGY_BONUS[info.origin] : undefined;
  const player = [...traitExtra(main, k), ...(bonus?.modifiers([...main.units, ...(main.twinUnits ?? [])].map((u) => u.id)) ?? [])];
  const allyMods = info.count === 3 && ally ? [...traitExtra(ally, 2), ...(bonus?.modifiers([...ally.units, ...(ally.twinUnits ?? [])].map((u) => u.id)) ?? []).filter((m) => m.stat !== 'skillCooldown')] : [];
  return { player, ally: allyMods };
}

/** 화면 설명 한 줄 */
export function synergyText(info: SynergyInfo): string {
  const t = ORIGINS[info.origin]?.trait.name ?? '기원 특성';
  if (info.count === 3) return `${t} 2배 · ${SYNERGY_BONUS[info.origin]?.name ?? ''}(${SYNERGY_BONUS[info.origin]?.description ?? ''}) — AI 아군도 함께`;
  if (info.count === 2) return `${t} 1.5배 (주력 병력)`;
  return `주력과 같은 세력의 AI 아군·부관을 고르면 시너지가 생깁니다`;
}
