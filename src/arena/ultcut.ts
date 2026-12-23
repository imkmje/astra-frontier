/**
 * 궁극기 컷신의 셈: 어떤 궁극기를 띄울지, 내 궁극기 때 전장이 얼마나 느려지고 카메라가 얼마나 당겨지는지.
 * 규칙은 건드리지 않는다. 규칙이 남긴 알림(a.calls 의 'ult': 내 것과 눈앞에서 보인 것만 남는다)을 화면이 읽어 간다.
 * 여기서 시간은 모두 실제 초다 (판의 시간이 아니다).
 */
import type { ArenaState } from './rules';

/** 컷신을 볼지: 끄면 띠도 느린 화면도 없다 (기본 켬) */
const KEY = 'astra-frontier.arena.ultCut';
let on: boolean | null = null;
export const ultCut = (): boolean => { if (on === null) { try { on = localStorage.getItem(KEY) !== '0'; } catch { on = true; } } return on; };
export const setUltCut = (v: boolean): void => { on = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* 저장이 막힌 곳 */ } };

/** 움직임을 줄이는 설정을 켜 둔 기기인가: 카메라를 당기지 않는다 */
let still: boolean | null = null;
const calm = (): boolean => still ??= typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** mine·side 띠가 떠 있는 시간 · gap 큰 컷신 사이의 최소 간격 · slow 가장 느릴 때의 빠르기 · zoom 카메라가 당겨지는 정도 */
export const CUT = { mine: 0.9, side: 1, gap: 6, slow: 0.15, zoom: 0.07 } as const;
const S = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 내 컷신이 시작된 뒤 t초의 게임 빠르기: 곧바로 느려졌다가 띠가 빠질 때 풀린다 */
export function slowOf(t: number): number {
  if (!(t >= 0) || t >= CUT.mine) return 1;
  return t < 0.06 ? 1 - (1 - CUT.slow) * (t / 0.06) : CUT.slow + (1 - CUT.slow) * S(0.52, CUT.mine, t);
}
/** 카메라 당김 0~1: 훅 당겼다가 천천히 돌아온다 */
export function pullOf(t: number): number { return !(t >= 0) || t >= 1.2 ? 0 : S(0, 0.16, t) * (1 - S(0.55, 1.2, t)); }
/** 느린 화면 탓에 판이 밀리는 시간. 내 궁극기 소리를 이만큼 늦춰야 뒤따르는 타격과 맞는다 */
export const CUT_LAG = ((): number => { let s = 0; for (let t = 0; t < CUT.mine; t += 0.005) s += (1 - slowOf(t)) * 0.005; return s; })();

/** 화면에 띄울 컷신 하나. kind: mine 화면을 가로지르는 큰 띠 / us·them 한쪽을 스치는 작은 띠. row: 작은 띠가 놓일 줄 */
export interface Cut { key: number; hero: number; text: string; kind: 'mine' | 'us' | 'them'; at: number; row: number }

export class UltCuts {
  private seen = -1;
  mine: Cut | null = null;
  side: Cut[] = [];
  /** 느린 화면이 시작된 때 */
  slowAt = -99;

  /** 새로 남은 궁극기 알림을 거두고 다 지나간 띠를 치운다. 띠가 바뀌었으면 true */
  take(a: ArenaState, now: number, show = ultCut()): boolean {
    let changed = false;
    if (this.mine && now - this.mine.at >= CUT.mine) { this.mine = null; changed = true; }
    const n = this.side.length; this.side = this.side.filter((c) => now - c.at < CUT.side); if (this.side.length !== n) changed = true;
    const quiet = !show || !!a.winner;
    if (quiet && (this.mine || this.side.length)) { this.mine = null; this.side = []; changed = true; }
    if (!show) this.slowAt = -99;
    for (const c of a.calls) {
      if (c.key <= this.seen) continue;
      this.seen = c.key;
      if (c.kind !== 'ult' || quiet) continue;
      const h = a.heroes[c.hero];
      changed = true;
      // 연습 판에서 연달아 쓸 때 화면이 내내 느려지지 않게, 큰 컷신은 간격을 두고 그 사이의 것은 작은 띠로 보인다
      if (h.me && now - this.slowAt >= CUT.gap) { this.mine = { key: c.key, hero: c.hero, text: c.text, kind: 'mine', at: now, row: 0 }; this.slowAt = now; continue; }
      const kind = h.side === 'player' ? 'us' : 'them', same = this.side.filter((x) => x.kind === kind);
      let row = [0, 1].find((r) => !same.some((x) => x.row === r));
      if (row === undefined) { const old = same[0]; row = old.row; this.side = this.side.filter((x) => x !== old); } // 두 줄이 다 찼으면 오래된 것을 바꾼다
      this.side.push({ key: c.key, hero: c.hero, text: c.text, kind, at: now, row });
    }
    return changed;
  }
  /** 지금의 게임 빠르기 (1 = 보통) */
  pace(now: number): number { return slowOf(now - this.slowAt); }
  /** 지금 카메라가 당겨진 정도 0~1 */
  pull(now: number): number { return calm() ? 0 : pullOf(now - this.slowAt); }
}
