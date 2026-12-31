/**
 * 아레나 오리지널: 원작 사령관이 아니라 이 외전에서 처음 나온 영웅의 신상.
 * 신상은 본편 사령관 파일(src/data/commanders/<이름>.ts)과 사연(src/data/lore/commanderStories.ts)의 말과 모양을 그대로 쓴다.
 * 그래서 나중에 본편으로 옮길 때 다시 쓰지 않아도 된다. 아레나 수치와 스킬은 heroes.ts 에, 규칙은 영웅마다의 규칙 파일에 따로 둔다.
 * 이 폴더는 본편 명부(src/data/roster.ts)가 읽지 않으므로 본편과 본편 위키에는 나타나지 않는다.
 *
 * 새 오리지널을 더하는 법: 이 폴더에 <이름>.ts 하나를 두고(저절로 모인다), heroes.ts 에 영웅을 적는다(born 을 꼭 적는다).
 * 초상은 public/portraits/<이름>.webp, 그림 아이콘은 src/assets/icons/ 에 둔다.
 * 이야기는 본편의 장들과 어긋나지 않게 쓰고, 아레나에서만 참인 일은 적지 않는다.
 */
import type { CommanderStory } from '../../data/lore/commanderStories';
import { commanders } from '../../data/roster';
import type { CommanderDef, HeroDef, Origin } from '../../engine/types';

export interface Original extends Pick<CommanderDef, 'id' | 'name' | 'title' | 'description' | 'themeColor'> {
  origin: Origin;
  /** 한마디 · 사연 · 말투. 본편 사연과 같은 모양 */ story: CommanderStory;
  /** 전장에서 하는 말. 본편 영웅형의 대사와 같은 모양 */ lines: NonNullable<HeroDef['lines']>;
}
export const ORIGINAL_MARK = '아레나 오리지널';
/** 모으는 말은 묶을 때도 통하는 꼴로 쓴다: './!(index).ts' 는 개발 때만 통하고 배포판에서는 빈 목록이 됐다 (1.31.2) */
export const ORIGINALS: ReadonlyMap<string, Original> = new Map(Object.values(import.meta.glob<{ default: Original }>(['./*.ts', '!./index.ts'], { eager: true })).map((m) => [m.default.id, m.default]));
export const originalOf = (k: string): Original | undefined => ORIGINALS.get(k);
/** 원작 엔진이 전투 상태를 만들 때 넘길 사령관. 명부에 없는 영웅은 이름만 빌린다 (병력도 특성도 가져오지 않는다) */
export const loadoutKey = (k: string): string => (commanders.some((c) => c.id === k) ? k : commanders[0].id);
