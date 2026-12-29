/** 첫 화면의 셈: 오른쪽 아래 큰 단추가 무엇을 하나, 업데이트 기록을 이미 보았나 */
import { josa } from '../engine/josa';
import type { Way } from './Setup';

/** 이어할 수 있는 것: 보통 판 · 관문 돌파 */
export type Kind = 'one' | 'gate';
const LAST = 'astra-arena.lastKind', NEWS = 'astra-arena.news';
const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* 이번만 */ } };

/** 가장 나중에 시작하거나 이어한 것. 둘 다 남아 있을 때 큰 단추가 이것을 잇는다 */
export const lastKind = (): Kind | null => { const v = read(LAST); return v === 'one' || v === 'gate' ? v : null; };
export const noteKind = (k: Kind): void => write(LAST, k);

export interface Go {
  /** 큰 단추가 이을 것. null 이면 큰 단추가 곧 시작이다 */ back: Kind | null;
  /** 새로 시작하는 단추의 이름 */ label: string;
  /** 새로 시작하면 하던 것이 사라질 때 한 번 더 묻는 말 */ ask: string | null;
}
/** run, climb: 이어할 수 있는 판과 도전의 영웅 (없으면 null). want: 둘 다 있을 때 손으로 고른 것 */
export function goPlan(o: { way: Way; hero: string; name: string; run: string | null; climb: string | null; last: Kind | null; want: Kind | null }): Go {
  const live: Kind[] = [...(o.run ? ['one' as const] : []), ...(o.climb ? ['gate' as const] : [])], gated = o.way !== 'one', lost = gated ? o.climb : o.run;
  const back = [o.want, o.last].find((k): k is Kind => !!k && live.includes(k)) ?? live[0] ?? null;
  return {
    back, ask: lost ? (gated ? '하던 도전을 끝내고 시작할까요?' : '하던 판을 버리고 시작할까요?') : null,
    label: lost === o.hero ? (gated ? '관문 새로 시작' : '새로 시작') : `${josa(o.name, '으로/로')} ${gated ? '관문 ' : ''}시작`,
  };
}

/** 업데이트 기록 단추에 점을 찍을까. 처음 온 사람에게는 새것이랄 것이 없으므로 찍지 않는다 */
export function freshNews(version: string, played: boolean): boolean { const v = read(NEWS); if (v === null && !played) { write(NEWS, version); return false; } return v !== version; }
export const sawNews = (version: string): void => write(NEWS, version);
