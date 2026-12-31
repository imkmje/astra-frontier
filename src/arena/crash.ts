/**
 * 화면 오류가 났을 때 복사해 보낼 글. 판 번호, 시각, 영웅, 전장, 오류 내용만 넣는다.
 * 이름, 계정, 연동 토큰, 저장 자료, 접속한 주소는 넣지 않는다. 오류가 나면 판 화면이 사라지므로 어디였는지는 미리 적어 둔다.
 */
import { HEROES, type HeroKey } from './heroes';
import { MAPS, type MapId } from './map';
import { RULES, type RuleKey } from './modes';
import { LEVELS, type ArenaState, type Level } from './rules';
import { ARENA_VERSION } from './version';
import { clock } from './words';

/** 지금 보고 있는 곳 */
export interface Place { screen: '영웅 고르기' | '관문 사이' | '판'; hero: HeroKey; map: MapId; rule: RuleKey; level: Level; practice?: boolean; gate?: number }
let place: Place | null = null, field: ArenaState | null = null;
/** 화면이 바뀔 때마다 적는다. 판이 아닌 곳으로 나오면 지난 판은 놓는다 */
export function notePlace(p: Place): void { place = p; if (p.screen !== '판') field = null; }
/** 시작한 판. 오류가 난 때의 판 시간을 읽는다 */
export function noteField(a: ArenaState): void { field = a; }

/** 전장이 멈춘 까닭 (오류 화면이 아니라 「전장을 그리다가 멈췄습니다」 창이 뜬 때) */
let stop: { e: Error; at: Date } = { e: new Error('그림 장치가 돌아오지 않음'), at: new Date(0) };
export function noteStop(e: unknown): void { stop = { e: e instanceof Error ? e : new Error(e === undefined ? '그림 장치가 돌아오지 않음' : String(e)), at: new Date() }; }
export const stopText = (): string => crashText(stop.e, stop.at);

/** 주소는 파일 이름과 줄 번호만 남긴다 (주소 뒤에 붙은 말에 무엇이 들었을지 모른다) */
const bare = (s: string): string => s.replace(/(?:https?|blob|file|capacitor):[^\s)'"]*/g, (u) => { const [, name, line = ''] = /([^/?#:]*)(?:[?#][^:]*)?((?::\d+)*)$/.exec(u) ?? []; return name ? name + line : '(주소)'; });
const two = (n: number): string => String(n).padStart(2, '0');
const when = (d: Date): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;

export function crashText(e: Error, at: Date): string {
  const p = place, l = [`포르타 아스트라: 아레나 ${ARENA_VERSION} 화면 오류`, `시각: ${when(at)}`];
  if (p) {
    l.push(`화면: ${p.screen}${p.practice ? ' (연습 판)' : p.gate ? ` (${p.gate}관문)` : ''}`, `영웅: ${HEROES[p.hero].name}`, `전장: ${MAPS[p.map].mission.name}, ${RULES[p.rule].name}, ${LEVELS[p.level].name}`);
    if (field) l.push(`판 시간: ${clock(field.b.time)}`, `나온 영웅: ${field.heroes.map((h) => h.def.name).join(', ')}`);
  }
  const what = bare(`${e?.message ?? e}`), stack = bare(e?.stack ?? '');
  l.push(`오류: ${what}`); if (stack) l.push(stack);
  return l.join('\n').slice(0, 3000);
}
