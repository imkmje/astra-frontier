/**
 * 병력 명부: 사령관·병력·스킬·부관·연구. 작전만 빼고 모두 모은다.
 *
 * - commanders/*.ts, enemies/*.ts, deputies/*.ts 를 Vite 의 import.meta.glob 으로 자동 수집한다.
 * - 작전(missions)은 registry.ts 에 있다. 작전 자료가 커서, 작전을 쓰지 않는 외전 아레나가 함께 받지 않도록 나누었다.
 *   engine·render3d·store·arena 는 registry.ts 가 아니라 이 파일을 가져온다 (tests/arenaLight.test.ts 가 지켜본다).
 */
import type {
  BattleUpgradeDef, CommanderDef, DeputyDef, Id, SkillDef, UnitDef, PassiveDef, Origin,
} from '../engine/types';
import { commonBattleUpgrades, researchNodes, progression } from './upgrades';
import { defenses } from './defenses';
import { summons } from './summons';

export type Module<T> = { default: T };

import { extendedLevels } from './levelsBeyond';

const commanderModules = import.meta.glob<Module<CommanderDef>>('./commanders/*.ts', { eager: true });
const enemyModules = import.meta.glob<Module<UnitDef[]>>('./enemies/*.ts', { eager: true });
/** 부관 전용 인물(선택). deputies/ 폴더가 비어 있어도 된다 */
const deputyModules = import.meta.glob<Module<DeputyDef>>('./deputies/*.ts', { eager: true });

export const defaults = <T>(mods: Record<string, Module<T>>): T[] =>
  Object.keys(mods).sort().map((k) => mods[k].default);

export const commanders: CommanderDef[] = defaults(commanderModules).sort((a, b) => a.order - b.order)
  .map((c) => ({ ...c, levels: extendedLevels(c) }));
export const enemyUnits: UnitDef[] = defaults(enemyModules).flat();
export const deputyOnly: DeputyDef[] = defaults(deputyModules);
/** 전투 업그레이드 = 공용 + 각 사령관 파일에 적힌 전용 (commanderId 자동 기입) */
export const battleUpgrades: BattleUpgradeDef[] = [
  ...commonBattleUpgrades,
  ...commanders.flatMap((c) => (c.battleUpgrades ?? []).map((u) => ({ ...u, commanderId: c.id }))),
];
export { researchNodes, progression, defenses };

/* ───────────── 색인 (id → 정의) ───────────── */

export const index = <T extends { id: Id }>(list: T[]) => new Map(list.map((x) => [x.id, x] as const));

// 4.85 영웅 유닛에 'hero' 꼬리표 (지휘 궤도 연구가 영웅만 골라 키운다)
for (const c of commanders) if (c.hero && !c.hero.unit.tags.includes('hero')) c.hero.unit.tags.push('hero');
export const unitById = index([...commanders.flatMap((c) => [...c.units, ...(c.hero ? [c.hero.unit] : []), ...(c.twinUnits ?? [])]), ...enemyUnits, ...defenses, ...summons]);
export const skillById = index([
  ...commanders.flatMap((c) => [...c.skills, c.deputy.skill]),
  ...deputyOnly.map((d) => d.skill),
]);
export const commanderById = index(commanders);

/** 부관 후보 = 모든 사령관의 deputy 프로필 + 부관 전용 인물 */
/** origin: 사령관 겸 부관이면 그 사령관의 기원, 전속 부관(하나·룩·벡스)은 비어 있다 */
export interface DeputyOption { id: Id; name: string; title: string; themeColor: string; passive: PassiveDef; skill: SkillDef; origin?: Origin }
export const deputyOptions: DeputyOption[] = [
  ...commanders.map((c) => ({ id: c.id, name: c.name, title: c.title, themeColor: c.themeColor, ...c.deputy, origin: c.origin ?? ('강철' as Origin) })),
  ...deputyOnly,
];
export const deputyById = index(deputyOptions);
