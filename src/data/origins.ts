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
}

export const ORIGINS: Partial<Record<Origin, OriginDef>> = {
  강철: {
    id: '강철', blurb: '개척 연합의 표준 기계화 부대. 장갑과 화력으로 밀어붙인다.',
    trait: { name: '단단한 차체', description: '병력의 장갑이 1 늘어난다.' },
    modifiers: (unitIds) => [{ stat: 'armor', op: 'add', value: 1, filter: { unitIds } }],
  },
  공생: {
    id: '공생', blurb: '길들인 군체 생물과 함께 싸운다. 상처를 스스로 메운다.',
    trait: { name: '생체 재생', description: '생체 병력이 초당 최대 체력의 0.3%씩 스스로 회복한다.' },
    modifiers: () => [{ stat: 'regen', op: 'add', value: 0.003, filter: { tagsAny: ['bio'] } }],
  },
  위상: {
    id: '위상', blurb: '공간을 접는 위상 기술. 맞기 직전 몸을 비켜 흘리고, 관문으로 전장을 건너뛴다.',
    trait: { name: '위상 회피', description: '병력이 8초마다 한 번, 받는 공격 하나를 몸을 비켜 흘려 보낸다(피해 없음).' },
    modifiers: (unitIds) => [{ stat: 'phaseEvade', op: 'add', value: 8, filter: { unitIds } }],
  },
  항성: {
    id: '항성', blurb: '항성 빛을 모아 쓰는 부대. 얇은 빛의 막이 먼저 맞아 준다.',
    trait: { name: '항성 보호막', description: '병력이 보호막 30을 두르고, 보호막은 초당 3씩 다시 찬다.' },
    modifiers: (unitIds) => [
      { stat: 'maxShield', op: 'add', value: 30, filter: { unitIds } },
      { stat: 'shieldRegen', op: 'add', value: 3, filter: { unitIds } },
    ],
  },
  잔향: {
    id: '잔향', blurb: '사라진 것의 메아리를 붙잡아 싸운다. 쓰러져도 흔적이 남는다.',
    trait: { name: '잔향 파동', description: '병력이 쓰러지면 그 자리에서 최대 체력의 25%만큼 주변(반지름 80) 적에게 피해를 준다.' },
    modifiers: (unitIds) => [{ stat: 'echoPulse', op: 'add', value: 0.25, filter: { unitIds } }],
  },
  고철: {
    id: '고철', blurb: '버려진 잔해를 주워 고쳐 쓰는 부대. 잃어도 빨리 다시 선다.',
    trait: { name: '고철 회수', description: '병력이 쓰러지면 그 자재 비용의 15%를 돌려받는다.' },
    modifiers: (unitIds) => [{ stat: 'scrapRefund', op: 'add', value: 0.15, filter: { unitIds } }],
  },
  서리: {
    id: '서리', blurb: '얼음 행성의 혹한을 견뎌 낸 부대. 맞은 적의 발을 얼려 묶어 둔다.',
    trait: { name: '냉기', description: '병력에게 맞은 적이 2초 동안 15% 느려진다. 계속 맞으면 겹쳐서 최대 30%까지 느려진다.' },
    modifiers: (unitIds) => [{ stat: 'chill', op: 'add', value: 0.15, filter: { unitIds } }],
  },
};

export const originOf = (c: CommanderDef): Origin => c.origin ?? '강철';
/** (3.31) 화면에 보이는 세력 이름. 데이터 속 기원 id(강철·공생 …)는 저장 호환을 위해 그대로 둔다 */
export const ORIGIN_NAME: Record<Origin, string> = {
  강철: '개척 연합', 공생: '군체', 위상: '결정체', 항성: '태양족', 잔향: '망령', 결정: '결정체', 고철: '유랑단', 서리: '서리족',
};
export const originName = (o: Origin | undefined): string => ORIGIN_NAME[o ?? '강철'];
export function originModifiers(c: CommanderDef): StatModifier[] {
  return ORIGINS[originOf(c)]?.modifiers(c.units.map((u) => u.id)) ?? [];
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
