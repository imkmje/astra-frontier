/**
 * 4.60 주력 사령관이 이야기 장의 처음과 끝 대화에 한 줄씩 끼어든다.
 * - 장 첫 작전: 출격 전 교신(intro) 맨 끝에 붙는다 (교신이 없는 작전이면 그 한 줄만).
 * - 장 마지막 작전: 승리 뒤 대화(outro)의 마지막 줄 바로 앞에 들어간다.
 * 대사 원문은 commanderLines.json (사령관 id → { ch1_start, ch1_end, … }). 말투 기준은 commanderStories.ts 의 voice.
 */
import type { DialogueLine, MissionDef } from '../../engine/types';
import LINES from './commanderLines.json';
import LINES_11_12 from './commanderLinesCh11to12.json';
import LINES_13_14 from './commanderLinesCh13to14.json';
import LINES_15_16 from './commanderLinesCh15to16.json';
import LINES_17_20 from './commanderLinesCh17to20.json';

export type LineKey = `ch${number}_${'start' | 'end'}`;
type LineBook = Record<string, Partial<Record<LineKey, string>>>;
/** 11~12장 대사는 그 장과 이어지는 사령관만 따로 적어 두고 여기서 합친다 */
const mergeLines = (...books: LineBook[]): LineBook => {
  const out: LineBook = {};
  for (const b of books) for (const [id, v] of Object.entries(b)) out[id] = { ...out[id], ...v };
  return out;
};
export const COMMANDER_LINES = mergeLines(LINES as LineBook, LINES_11_12 as LineBook, LINES_13_14 as LineBook, LINES_15_16 as LineBook, LINES_17_20 as LineBook);

/** 장 첫 작전 → 줄 이름 */
export const CHAPTER_START: Record<string, LineKey> = {
  relayCapture: 'ch1_start', crystalFoothold: 'ch2_start', ashDig: 'ch3_start',
  frostLanding: 'ch4_start', ashSky: 'ch5_start', cradleWake: 'ch6_start', truthConvoy: 'ch7_start',
  welcomeParade: 'ch8_start', dryVein: 'ch9_start', orbitalDrop: 'ch10_start', seventhAnchor: 'ch11_start', lastEvac: 'ch12_start',
  quakeNight: 'ch13_start', descent: 'ch14_start',
  kshirHunger: 'ch15_start', deepestDoor: 'ch16_start', knockNight: 'ch17_start', darkMirrors: 'ch18_start', stoneVoices: 'ch19_start', emberRoad: 'ch20_start',
};
/** 장 마지막 작전 → 줄 이름 */
export const CHAPTER_END: Record<string, LineKey> = {
  siegeRing: 'ch1_end', hiveHeart: 'ch2_end', sanctumGate: 'ch3_end',
  abyssRise: 'ch4_end', skyGate: 'ch5_end', cradleHeart: 'ch6_end', beyondGate: 'ch7_end',
  firstSalvo: 'ch8_end', thirstTower: 'ch9_end', governorsKey: 'ch10_end', theRift: 'ch11_end', theFork: 'ch12_end',
  swallower: 'ch13_end', blackMother: 'ch14_end',
  holdingHand: 'ch15_end', rootHeart: 'ch16_end', innerWarden: 'ch17_end', deadSun: 'ch18_end', weAreGate: 'ch19_end', dayReturn: 'ch20_end',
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
