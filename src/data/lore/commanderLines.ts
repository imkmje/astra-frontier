/**
 * 4.60 주력 사령관이 이야기 장의 처음과 끝 대화에 한 줄씩 끼어든다.
 * - 장 첫 작전: 출격 전 교신(intro) 맨 끝에 붙는다 (교신이 없는 작전이면 그 한 줄만).
 * - 장 마지막 작전: 승리 뒤 대화(outro)의 마지막 줄 바로 앞에 들어간다.
 * 대사 원문은 commanderLines.json (사령관 id → { ch1_start, ch1_end, … }). 말투 기준은 commanderStories.ts 의 voice.
 */
import type { DialogueLine, MissionDef } from '../../engine/types';
import LINES from './commanderLines.json';

export type LineKey = `ch${number}_${'start' | 'end'}`;
export const COMMANDER_LINES = LINES as Record<string, Partial<Record<LineKey, string>>>;

/** 장 첫 작전 → 줄 이름 */
export const CHAPTER_START: Record<string, LineKey> = {
  relayCapture: 'ch1_start', crystalFoothold: 'ch2_start', ashDig: 'ch3_start',
  frostLanding: 'ch4_start', ashSky: 'ch5_start', cradleWake: 'ch6_start', truthConvoy: 'ch7_start',
  welcomeParade: 'ch8_start',
};
/** 장 마지막 작전 → 줄 이름 */
export const CHAPTER_END: Record<string, LineKey> = {
  siegeRing: 'ch1_end', hiveHeart: 'ch2_end', sanctumGate: 'ch3_end',
  abyssRise: 'ch4_end', skyGate: 'ch5_end', cradleHeart: 'ch6_end', beyondGate: 'ch7_end',
  firstSalvo: 'ch8_end',
};

const lineOf = (commanderId: string, key: LineKey | undefined, name: string): DialogueLine | null => {
  const text = key ? COMMANDER_LINES[commanderId]?.[key] : undefined;
  return text ? { who: name, text } : null;
};

/** 출격 전 교신 + (장 첫 작전이면) 주력 사령관 한 줄 */
export function introWithCommander(m: Pick<MissionDef, 'id' | 'dialogue'>, commander: { id: string; name: string } | undefined): DialogueLine[] {
  const base = m.dialogue?.intro ?? [];
  const extra = commander ? lineOf(commander.id, CHAPTER_START[m.id], commander.name) : null;
  return extra ? [...base, extra] : base;
}

/** 승리 뒤 대화 + (장 마지막 작전이면) 주력 사령관 한 줄을 마지막 줄 앞에 */
export function outroWithCommander(m: Pick<MissionDef, 'id' | 'dialogue'>, commander: { id: string; name: string } | undefined): DialogueLine[] | undefined {
  const base = m.dialogue?.outro;
  const extra = commander ? lineOf(commander.id, CHAPTER_END[m.id], commander.name) : null;
  if (!extra) return base;
  if (!base || base.length === 0) return [extra];
  return [...base.slice(0, -1), extra, base[base.length - 1]];
}
