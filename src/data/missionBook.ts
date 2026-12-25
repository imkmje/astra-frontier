/** 작전 찾아보기. 엔진과 3D 그림이 작전 자료 전체를 끌어오지 않고도 작전을 볼 수 있게, registry.ts 가 읽힐 때 여기에 꽂아 둔다 (외전 아레나에서는 비어 있다) */
import type { Id, MissionDef } from '../engine/types';

let book: ReadonlyMap<Id, MissionDef> = new Map();
export const fillMissionBook = (all: ReadonlyMap<Id, MissionDef>): void => { book = all; };
export const missionOf = (id: Id): MissionDef | undefined => book.get(id);
