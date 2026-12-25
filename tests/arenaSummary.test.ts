/** 아레나 전적 창: 요약의 셈과, 기기 연동이 지금 어떤지 알리는 줄 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readArenaLogs, recordArena, syncArena } from '../src/arena/record';
import { RECENT, rate, summaryOf } from '../src/arena/summary';
import { linkSync, unlinkSync } from '../src/arena/synclink';
import { loadSyncConfig } from '../src/store/cloudSync';
import { noteSync, syncLook, whenWord } from '../src/arena/syncnote';
import type { ArenaLog } from '../src/engine/types';

const log = (n: number, c = 'velo', w = true, o: Partial<ArenaLog> = {}): ArenaLog => ({ at: new Date(1.8e12 + n * 1000).toISOString(), m: 'arena_horizonRoad', c, w, t: 600, k: 3, d: 2, s: 4, l: 9, ...o });

describe('전적 요약', () => {
  it('치른 판이 없거나 관문 돌파뿐이면 요약이 없다', () => {
    expect(summaryOf([])).toBeNull(); expect(summaryOf([log(1, 'velo', true, { r: 'gate' })])).toBeNull(); expect(rate(0, 0)).toBe(0);
  });
  it('판 수와 승률, 평균을 세고 관문 돌파는 넣지 않는다', () => {
    const s = summaryOf([log(1, 'velo', true, { k: 6 }), log(2, 'velo', false, { k: 1, d: 7 }), log(3, 'charon', true, { k: 50, r: 'gate' }), log(4, 'charon', false, { k: 2, s: 1 })])!;
    expect([s.n, s.w, rate(s.w, s.n)]).toEqual([3, 1, 33]); expect(s.k).toBe(3); expect(s.d).toBeCloseTo(11 / 3); expect(s.s).toBe(3);
  });
  it('최근 열 판을 가까운 판부터 보여 준다. 들어온 차례는 상관없다', () => {
    const s = summaryOf(Array.from({ length: 14 }, (_, i) => log(i, 'velo', i % 2 === 0)))!;
    expect(s.recent).toHaveLength(RECENT); expect(s.recent[0]).toEqual(log(13, 'velo', false)); expect(s.recent[9]).toEqual(log(4));
  });
  it('많이 쓴 영웅 셋: 판 수, 이긴 수, 요즘 쓴 차례로 가린다', () => {
    const s = summaryOf([log(1, 'a'), log(2, 'a', false), log(3, 'b'), log(4, 'b'), log(5, 'c', false), log(6, 'd', false), log(7, 'e', false)])!;
    expect(s.heroes).toEqual([{ c: 'b', n: 2, w: 2 }, { c: 'a', n: 2, w: 1 }, { c: 'e', n: 1, w: 0 }]);
  });
});

describe('기기 연동 알림', () => {
  let box: Map<string, string>;
  const SYNC = 'astra-frontier.sync', secret = 'github_pat_SECRET', turnOn = (at: string | null = null) => box.set(SYNC, JSON.stringify({ token: secret, gistId: 'g', lastSyncAt: at }));
  beforeEach(() => {
    box = new Map();
    vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k), key: () => null, length: 0, clear: () => box.clear() });
    vi.stubGlobal('window', { localStorage: globalThis.localStorage });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('꺼짐, 켜짐, 실패를 가리고 토큰은 내보내지 않는다', () => {
    expect(syncLook()).toEqual({ on: false, at: null, fail: null });
    turnOn('2026-06-01T00:00:00.000Z'); expect(syncLook()).toEqual({ on: true, at: '2026-06-01T00:00:00.000Z', fail: null });
    noteSync('인터넷 연결을 확인해 주세요.', new Date('2026-06-02T00:00:00Z')); expect(syncLook().fail).toBe('인터넷 연결을 확인해 주세요.');
    turnOn('2026-06-03T00:00:00.000Z'); expect(syncLook().fail).toBeNull(); // 그 뒤에 본편이 맞췄다
    box.set('astra-arena.sync', '{깨짐'); expect(syncLook().fail).toBeNull();
    expect(JSON.stringify(syncLook())).not.toContain(secret);
  });
  it('맞추다 실패하면 까닭이 남고, 다시 맞추면 지워지고 때가 적힌다', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    turnOn(); vi.stubGlobal('fetch', async () => new Response('{}', { status: 401 }));
    expect(await syncArena()).toBe('error'); expect(syncLook()).toMatchObject({ on: true, at: null }); expect(syncLook().fail).toContain('토큰이 올바르지 않거나');
    expect(box.get('astra-arena.sync')).not.toContain(secret);
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ files: { 'astra-frontier-save.json': { content: '' } } }), { status: 200 }));
    expect(await syncArena()).toBe('ok'); expect(syncLook().fail).toBeNull(); expect(syncLook().at).not.toBeNull(); expect(box.has('astra-arena.sync')).toBe(false);
    box.delete(SYNC); expect(await syncArena()).toBe('off'); expect(syncLook().on).toBe(false);
  });
  it('아레나에서 연결: 틀린 토큰은 적어 두지 않고 까닭만 알린다. 어디에도 토큰을 찍지 않는다', async () => {
    const said: unknown[] = []; for (const k of ['log', 'warn', 'error'] as const) vi.spyOn(console, k).mockImplementation((...x) => void said.push(...x));
    const ask = vi.fn(async () => new Response('{}', { status: 401 })); vi.stubGlobal('fetch', ask);
    expect(await linkSync('  ')).toContain('붙여 넣어'); expect(await linkSync('토큰 아님')).toContain('들어갈 수 없는 글자'); expect(ask).not.toHaveBeenCalled();
    const why = await linkSync(secret); expect(why).toContain('토큰이 올바르지 않거나'); expect(why).not.toContain(secret);
    expect(loadSyncConfig()).toBeNull(); expect(JSON.stringify([...box])).not.toContain(secret); expect(said.map(String).join()).not.toContain(secret);
  });
  it('아레나에서 연결: 본편과 같은 자리에 적고 바로 맞춘다. 같은 토큰을 넣은 두 번째 기기는 같은 곳에 이어진다', async () => {
    const FILE = 'astra-frontier-save.json'; let cloud: string | null = null, made = 0;
    vi.stubGlobal('fetch', async (u: string, o: RequestInit = {}) => {
      if (o.method === 'POST' || o.method === 'PATCH') { cloud = JSON.parse(String(o.body)).files[FILE].content; if (o.method === 'POST') made++; return new Response(JSON.stringify({ id: 'g1' }), { status: 200 }); }
      return new Response(JSON.stringify(u.includes('?per_page') ? (cloud ? [{ id: 'g1', files: { [FILE]: {} } }] : []) : { files: { [FILE]: { content: cloud } } }), { status: 200 });
    });
    recordArena(log(1)); expect(await linkSync(` ${secret}\n`)).toBeNull();
    expect(loadSyncConfig()).toMatchObject({ token: secret, gistId: 'g1' }); expect(syncLook()).toMatchObject({ on: true, fail: null }); expect(syncLook().at).not.toBeNull();
    box.clear(); recordArena(log(2, 'lennox')); expect(await linkSync(secret)).toBeNull(); // 다른 기기
    expect(made).toBe(1); expect(readArenaLogs().map((l) => l.c)).toEqual(['lennox', 'velo']); expect(cloud).not.toContain(secret);
    unlinkSync(); expect(syncLook().on).toBe(false); expect(readArenaLogs()).toHaveLength(2);
  });
  it('맞춘 때를 오늘과 다른 날로 나누어 적는다', () => {
    const now = new Date(2026, 11, 25, 20, 0);
    expect(whenWord(new Date(2026, 11, 25, 9, 5).toISOString(), now)).toBe('오늘 9:05'); expect(whenWord(new Date(2026, 11, 24, 23, 59).toISOString(), now)).toBe('12월 24일 23:59');
  });
});
