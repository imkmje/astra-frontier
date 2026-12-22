import { missions } from '../../../src/data/registry';
import { chapterOf, CHAPTERS, PHASES } from '../../../src/data/chapters';
import {
  WORLD_EPILOGUE, PHASE2_WORLD_EPILOGUE, PHASE3_WORLD_EPILOGUE, PHASE4_WORLD_EPILOGUE,
  PHASE2_LAST_LINE, PHASE3_LAST_LINE, PHASE4_LAST_LINE,
} from '../../../src/data/lore/ending';
import { PLOT1, MISSIONS1 } from './phase1';
import { PLOT2, MISSIONS2 } from './phase2';
import { PLOT3, MISSIONS3 } from './phase3';
import { PLOT4, MISSIONS4 } from './phase4';
import { PEOPLE } from './people';
import { PHASE_NOTE, SUMMARY, THREADS, TIMELINE } from './table';

const PLOT: Record<number, string[]> = { ...PLOT1, ...PLOT2, ...PLOT3, ...PLOT4 };
const MS = { ...MISSIONS1, ...MISSIONS2, ...MISSIONS3, ...MISSIONS4 };
type Mission = (typeof missions)[number];

/** 그 작전에 나오는 모든 대사 (작전 앞 → 작전 중 → 작전 뒤) */
type Line = { who: string; text: string };
/** 전장 장치(기록석·해 뜨는 연출)에 들어 있는 대사까지 찾는다 */
function inside(v: unknown, out: Line[] = []): Line[] {
  if (Array.isArray(v)) v.forEach((x) => inside(x, out));
  else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.who === 'string' && typeof o.text === 'string') out.push({ who: o.who, text: o.text });
    else Object.values(o).forEach((x) => inside(x, out));
  }
  return out;
}
const linesOf = (m: Mission): Line[] => {
  const { dialogue, radioScript, ...rest } = m;
  return [...(dialogue?.intro ?? []), ...(radioScript ?? []), ...inside(rest), ...(dialogue?.outro ?? [])];
};

const problems: string[] = [];
function quote(id: string, part: string) {
  const m = missions.find((x) => x.id === id);
  const hit = m && linesOf(m).find((l) => l.text.includes(part));
  if (!hit) { problems.push(`${id}: 대사에 없는 인용 「${part}」`); return { who: '', text: part }; }
  return { who: hit.who, text: hit.text };
}
export function missionStory(m: Mission) {
  const s = MS[m.id];
  if (!s) return null;
  const all = linesOf(m).map((l) => l.text);
  // 적은 순서가 아니라 게임에 나오는 순서로 싣는다
  const quotes = (s.quotes ?? []).map((q) => quote(m.id, q)).sort((a, b) => all.indexOf(a.text) - all.indexOf(b.text));
  return { what: s.what, quotes };
}
export const chapterPlot = (n: number) => PLOT[n] ?? null;

export function story() {
  for (const p of PHASES) for (const n of p.chapters) {
    if (!PLOT[n]) problems.push(`${n}장 줄거리(CHAPTER)가 없다`);
    for (const m of missions.filter((x) => chapterOf(x) === n)) if (!MS[m.id]) problems.push(`${n}장 ${m.id} 작전 글이 없다`);
  }
  for (const id of Object.keys(MS)) if (!missions.some((m) => m.id === id)) problems.push(`없는 작전 ${id}`);
  const inOrder = PHASES.flatMap((p) => p.chapters);
  const people = PEOPLE.map((p) => ({
    ...p, line: { ...quote(p.line[0], p.line[1]), mission: missions.find((m) => m.id === p.line[0])?.name ?? '', ch: chapterOf(missions.find((m) => m.id === p.line[0])!) },
    // 말이 나오는 장과 대사 수
    talks: inOrder.map((n) => [n, missions.filter((m) => chapterOf(m) === n).flatMap(linesOf).filter((l) => p.speakers.includes(l.who)).length] as const).filter(([, c]) => c > 0),
  }));
  const ends = [WORLD_EPILOGUE, PHASE2_WORLD_EPILOGUE, PHASE3_WORLD_EPILOGUE, PHASE4_WORLD_EPILOGUE];
  const last = [null, PHASE2_LAST_LINE, PHASE3_LAST_LINE, PHASE4_LAST_LINE];
  const phases = PHASES.map((p, i) => ({
    id: p.id, name: p.name, blurb: p.blurb, chapters: p.chapters.filter((n) => CHAPTERS[n]), note: PHASE_NOTE[p.id] ?? '',
    ending: ends[i] ? { cards: ends[i], last: last[i] ?? null } : null,
  }));
  if (problems.length) throw new Error(`위키 이야기 자료를 고쳐야 한다:\n- ${problems.join('\n- ')}`);
  return { summary: SUMMARY, phases, people, timeline: TIMELINE, threads: THREADS };
}
