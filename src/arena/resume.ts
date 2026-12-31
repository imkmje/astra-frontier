/**
 * 하던 판 이어하기. 태블릿 브라우저는 뒤로 보낸 탭을 말없이 버리므로, 판의 상태를 이 기기에 때때로 적어 둔다. 기기 사이에는 옮기지 않는다.
 * 넣는 곳은 localStorage: 화면이 사라지는 순간(pagehide)에도 그 자리에서 다 적힌다. IndexedDB 는 그때 끝난다는 보장이 없다.
 * 한 칸에 첫 줄은 고르기 화면에 보일 소개, 둘째 줄부터 판의 상태(snapshot.ts). 한꺼번에 적히므로 소개와 상태가 어긋나지 않는다.
 *
 * 전적이 두 번 남거나 진 판을 무르지 못하게
 *  - 승패가 갈리는 순간 전적을 적고 저장을 지운다. 결과 창을 기다리지 않는다
 *  - 판마다 번호가 있고, 끝난 판의 번호를 적어 두어 다시 적지 않는다
 *  - 같은 판을 두 창에서 이어 하면 나중에 연 창만 저장하고 전적을 적는다
 * 관문 돌파의 관문은 칸을 따로 쓴다 (slot '.gate'): 보통 판과 서로 지우지 않는다. 승패는 gatekeep.ts 가 도전에 적는다
 */
import type { ArenaLog } from '../engine/types';
import type { HeroKey } from './heroes';
import { MAP, type MapId } from './map';
import type { RuleKey } from './modes';
import { freshSeen, keepDiary, noteFps } from './diarytext';
import { endGate } from './gatekeep';
import { logOf, readArenaLogs, recordArena } from './record';
import { killsOf, type ArenaState, type Level } from './rules';
import { fromText, toText } from './snapshot';
import { ARENA_VERSION } from './version';

const KEY = 'astra-arena.run', OWNER = 'astra-arena.run.owner', DONE = 'astra-arena.run.done';
/** 판을 하는 동안 이만큼(초)마다 적는다 */
export const KEEP_EVERY = 5;

export interface RunHead {
  /** 적은 때의 게임 판 번호. 다르면 규칙이 달라졌을 수 있어 버린다 */ v: string;
  /** 판의 번호 */ id: string;
  /** 상태 글의 길이와 셈표: 깨졌는지 본다 */ len: number; sum: number;
  hero: HeroKey; map: MapId; rule: RuleKey; level: Level;
  /** 지난 시간(초) · 우리 편과 적의 처치 · 내 처치, 쓰러짐, 도움 */ t: number; score: [number, number]; me: [number, number, number];
}
/** 고르기 화면이 보는 것: 이어할 판이 있다 · 게임이 새로워져 버렸다 · 없다 */
export type Found = { head: RunHead; old: boolean } | null;

const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, s: string): boolean => { try { localStorage.setItem(k, s); return true; } catch { return false; } };
const erase = (k: string): void => { try { localStorage.removeItem(k); } catch { /* 저장을 못 쓰는 기기 */ } };
const token = (): string => Math.random().toString(36).slice(2, 12);
const sumOf = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const doneList = (): string[] => { try { const l: unknown = JSON.parse(read(DONE) ?? '[]'); return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : []; } catch { return []; } };

/** 저장하는 칸: 보통 판 · 관문 돌파의 관문 */
export type Slot = '' | '.gate';
function parse(slot: Slot): { head: RunHead; body: string } | null {
  const s = read(KEY + slot); if (!s) return null;
  try {
    const cut = s.indexOf('\n'), head = JSON.parse(s.slice(0, cut)) as RunHead, body = s.slice(cut + 1);
    if (typeof head.v === 'string' && typeof head.id === 'string' && !doneList().includes(head.id) && body.length === head.len && sumOf(body) === head.sum) return { head, body };
  } catch { /* 깨진 저장 */ }
  dropRun(slot); return null;
}
export function findRun(slot: Slot = ''): Found { const r = parse(slot); return r && { head: r.head, old: r.head.v !== ARENA_VERSION }; }
export function dropRun(slot: Slot = ''): void { erase(KEY + slot); erase(OWNER + slot); }

/** 적어 둔 판을 되살린다. 읽을 수 없으면 지우고 null */
export function openRun(slot: Slot = ''): { a: ArenaState; head: RunHead } | null {
  const r = parse(slot); if (!r) return null;
  try { if (r.head.v !== ARENA_VERSION) throw new Error('예전 판의 저장'); return { a: fromText(r.body), head: r.head }; } catch (e) { console.warn('[아레나] 하던 판을 되살리지 못함', e); dropRun(slot); return null; }
}

/** 끝난 판의 전적 적기 결과. again: 이미 적었거나 다른 창에서 이어 간 판이라 적지 않았다 */
export interface Settled { before: ArenaLog[]; log: ArenaLog; ok: boolean; again: boolean }

/** 판 하나를 맡아 때때로 적어 두고, 끝나면 전적을 한 번만 적는다. 연습 판에는 쓰지 않는다 */
export class Keeper {
  private readonly mine: string; private at: number; private end: Settled | null = null; private off = false; private readonly slot: Slot;
  /** id: 이어서 하는 판의 번호 */
  constructor(private a: ArenaState, private id = token()) { this.mine = `${id} ${token()}`; this.at = a.b.time; this.slot = a.gate ? '.gate' : ''; write(OWNER + this.slot, this.mine); freshSeen(); }

  /** 화면이 숫자를 고칠 때마다 부른다. fps: 요즘 초당 장면 수 (판 기록에 적는다) */
  watch(fps = 0): void {
    noteFps(fps, this.a.b.time);
    if (this.a.winner) this.settle(); else if (this.a.b.time - this.at >= KEEP_EVERY) this.save();
  }
  /** 지금 적는다. 한 걸음을 셈하는 도중이나 그리는 도중에 부르면 안 된다 */
  save(): boolean {
    const a = this.a; if (this.off || a.winner || read(OWNER + this.slot) !== this.mine) return false;
    this.at = a.b.time; keepDiary(a);
    try {
      const body = toText(a), h = a.heroes[0];
      const head: RunHead = { v: ARENA_VERSION, id: this.id, len: body.length, sum: sumOf(body), hero: h.def.key, map: MAP.id, rule: a.rule, level: a.level, t: Math.round(a.b.time), score: [killsOf(a, 'player'), killsOf(a, 'enemy')], me: [h.kills, h.deaths, h.assists] };
      const s = `${JSON.stringify(head)}\n${body}`;
      // 자리가 모자라면 옛것을 지우고 한 번 더. 그래도 안 되면 옛 저장을 남기지 않는다 (남기면 지난 때로 되돌아간다)
      const at = KEY + this.slot; if (write(at, s)) return true; erase(at); return write(at, s);
    } catch (e) { console.warn('[아레나] 판을 적어 두지 못함', e); this.off = true; return false; }
  }
  /** 셈하다 어긋난 판: 더 적지 않고, 멀쩡할 때 적어 둔 것을 남긴다 */
  hold(): void { this.off = true; }
  /** 스스로 그만둔 판: 남기지 않는다 */
  drop(): void { if (!this.off && !this.a.winner) keepDiary(this.a); this.off = true; if (read(OWNER + this.slot) === this.mine) dropRun(this.slot); }
  /** 승패가 갈렸다: 전적을 적고 저장을 지운다. 여러 번 불러도 한 번만 적는다 */
  settle(): Settled | null {
    const a = this.a; if (this.end || !a.winner) return this.end;
    // 관문: 어느 창이든 먼저 갈린 승패를 도전에 적는다. 그 관문의 저장은 이제 쓸모가 없다 (다른 창에서 이어 하던 것도)
    if (a.gate) { if (!this.off) { this.off = true; if (endGate(a)) { keepDiary(a); dropRun(this.slot); } } return null; }
    const own = read(OWNER), done = doneList(), again = done.includes(this.id) || (own !== null && own !== this.mine && own.startsWith(`${this.id} `));
    const before = readArenaLogs(), log = logOf(a), auto = a.heroes[0].ai; // 컴퓨터가 대신 둔 시험판은 적지 않는다
    if (!again) { keepDiary(a); write(DONE, JSON.stringify([this.id, ...done].slice(0, 12))); if (own === this.mine) dropRun(); }
    const ok = !again && !auto && recordArena(log);
    return this.end = { before, log, ok, again };
  }
}
