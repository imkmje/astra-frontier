/**
 * 말하는 사람의 이름 → 초상과 색 (6.0.6).
 * 브리핑 대화와 전투 무전이 같은 규칙을 쓴다. 얼굴이 없는 사람은 undefined.
 */
import { deputyOptions } from '../data/registry';
import { NPC_PORTRAIT } from './Portrait';

export interface Speaker { id: string; color: string }

const BY_NAME = new Map<string, Speaker>(deputyOptions.map((d) => [d.name, { id: d.id, color: d.themeColor }]));

export const speakerOf = (name: string): Speaker | undefined => BY_NAME.get(name) ?? NPC_PORTRAIT[name];
