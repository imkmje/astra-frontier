/**
 * 5.13 작전 목록·불러오기 화면에 붙이는 짧은 꼬리표: 작전 종류(방어·호송·철수…), 보스 이름, 적 세력 이름.
 * 작전 데이터(목표·공세)에서 바로 읽는다 → 새 작전을 만들어도 따로 적을 필요가 없다.
 */
import type { MissionDef, ObjectiveDef, UnitDef } from '../engine/types';

const enemyFiles = import.meta.glob<{ default: UnitDef[] }>('../data/enemies/*.ts', { eager: true });
const FACTION_NAME: Record<string, string> = {
  hostiles: '잔해 군단', vanguard: '잔해 군단', hive: '결정 군체', sentinel: '파수대', hollow: '빈 갑옷', coldsun: '식은 해', hunger: '허기 무리',
  cradle: '요람 수호기', agwi: '아귀', union: '개척 연합 본대', homeGuard: '본국 친위대',
  corruptedDeep: '미친 심층 무리', corruptedDeepCh15: '미친 심층 무리',
};
const unitFaction = new Map<string, string>();
const unitDef = new Map<string, UnitDef>();
for (const [path, mod] of Object.entries(enemyFiles)) {
  const key = path.split('/').pop()!.replace('.ts', '');
  for (const u of mod.default) { unitFaction.set(u.id, FACTION_NAME[key] ?? key); unitDef.set(u.id, u); }
}

const TYPE_LABEL: Partial<Record<ObjectiveDef['type'], string>> = {
  holdOut: '버티기', giveBack: '빛 돌려주기', protect: '방어', intercept: '요격', escort: '호송', escape: '철수', chase: '추격',
  bossRush: '보스 연전', haul: '수거', race: '점수 겨루기', push: '수레 밀기', torch: '봉화 켜기', destroy: '파괴', capture: '점령',
};

/** 이 작전에 나오는 적 유닛 id (공세 + 보스 연전 + 추격 표적) */
function enemyIds(m: MissionDef): string[] {
  const ids = new Set<string>();
  for (const w of m.waves) if (!w.allied) for (const g of w.groups) ids.add(g.unitId);
  for (const o of m.objectives) {
    if (o.type === 'bossRush') o.stages.forEach((s) => ids.add(s.unitId));
    if (o.type === 'chase') ids.add(o.unitId);
  }
  return [...ids];
}

/** 작전 종류 꼬리표 하나. 흔한 작전(점령·버티기·요격·파괴)이면 undefined */
export function missionTypeLabel(m: MissionDef): string | undefined {
  if (m.mode === 'endless') return '무한';
  // 버티기·요격은 거의 모든 작전 중간에 끼어 있어 구분이 안 된다 → 생김새가 확 다른 종류만 붙인다
  const order: ObjectiveDef['type'][] = ['bossRush', 'chase', 'escape', 'escort', 'haul', 'race', 'push', 'torch'];
  const types = new Set(m.objectives.map((o) => o.type));
  const t = order.find((x) => types.has(x));
  return t ? TYPE_LABEL[t] : undefined;
}

/** 보스 이름들 ('boss' 꼬리표가 붙은 적) */
export function missionBosses(m: MissionDef): string[] {
  return [...new Set(enemyIds(m).map((id) => unitDef.get(id)).filter((u): u is UnitDef => !!u && u.tags.includes('boss')).map((u) => u.name))];
}

/** 적 세력 이름 (많이 나오는 순) */
export function missionFactions(m: MissionDef): string[] {
  const count = new Map<string, number>();
  for (const w of m.waves) if (!w.allied) for (const g of w.groups) {
    const f = unitFaction.get(g.unitId);
    if (f) count.set(f, (count.get(f) ?? 0) + g.count);
  }
  for (const id of enemyIds(m)) { const f = unitFaction.get(id); if (f && !count.has(f)) count.set(f, 0); }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([f]) => f);
}
