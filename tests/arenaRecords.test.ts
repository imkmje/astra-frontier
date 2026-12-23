/** 외전 아레나 전적: 본편 세이브에 저장되고, 기기끼리 합쳐도 사라지지 않는다 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { recordArena, syncArena, readArenaLogs } from '../src/arena/record';
import { researchNodes } from '../src/data/registry';
import type { ArenaLog, SaveData } from '../src/engine/types';
import { ARENA_LOG_MAX, arenaTally, mergeArenaLogs, sanitizeArenaLog, withArenaLogs } from '../src/store/arenaRecords';
import { mergeSaves } from '../src/store/mergeSave';
import { saveCtx } from '../src/store/saveCtx';
import { SAVE_KEY, createDefaultSave, importSaveJson, loadSave, writeSave } from '../src/store/saveManager';

const log = (n: number, c = 'velo', w = true): ArenaLog => ({ at: new Date(1.8e12 + n * 1000).toISOString(), m: 'arena_horizonRoad', c, w, t: 600, k: 3, d: 2, s: 4, l: 9 });
let box: Map<string, string>;
beforeEach(() => {
  box = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k), key: () => null, length: 0, clear: () => box.clear() });
  vi.stubGlobal('window', { localStorage: globalThis.localStorage });
});
afterEach(() => vi.unstubAllGlobals());

describe('아레나 전적', () => {
  it('판마다 쌓이고, 본편의 승리 수·저장 시각은 바뀌지 않는다', () => {
    const base = createDefaultSave(saveCtx); base.updatedAt = '2026-01-01T00:00:00.000Z'; base.records.wins = 7;
    box.set(SAVE_KEY, JSON.stringify(base));
    expect(recordArena(log(1))).toBe(true); expect(recordArena(log(2, 'lennox', false))).toBe(true);
    const s = loadSave(saveCtx).save;
    expect(s.records.arena!.map((l) => l.c)).toEqual(['lennox', 'velo']);
    expect(s.records.wins).toBe(7); expect(s.updatedAt).toBe(base.updatedAt);
    expect(arenaTally(s.records.arena).get('')).toEqual({ n: 2, w: 1 });
  });

  it('본편을 켜 둔 채 아레나를 해도, 본편이 저장할 때 전적이 지워지지 않는다', () => {
    writeSave(createDefaultSave(saveCtx));
    const app = loadSave(saveCtx).save;
    recordArena(log(1));
    const w = writeSave({ ...app, account: { ...app.account, frontierData: 50 } });
    expect(w.ok && w.save.records.arena).toHaveLength(1);
    expect(loadSave(saveCtx).save.account.frontierData).toBe(50);
  });

  it('두 기기의 전적을 모두 남기고 같은 판은 한 번만 센다', () => {
    const a = withArenaLogs(createDefaultSave(saveCtx), [log(1), log(2)]), b = withArenaLogs(createDefaultSave(saveCtx), [log(2), log(3, 'charon')]);
    const ab = mergeSaves(a, b, researchNodes).records.arena, ba = mergeSaves(b, a, researchNodes).records.arena;
    expect(ab).toHaveLength(3); expect(ab).toEqual(ba);
    expect(mergeArenaLogs(Array.from({ length: ARENA_LOG_MAX + 100 }, (_, i) => log(i)))).toHaveLength(ARENA_LOG_MAX);
  });

  it('세이브 코드로 옮겨도 남고, 깨진 줄은 버린다', () => {
    const s = withArenaLogs(createDefaultSave(saveCtx), [log(1)]);
    const r = importSaveJson(JSON.stringify(s)); expect(r.ok && r.data.records.arena).toEqual([log(1)]);
    expect(sanitizeArenaLog([log(1), null, { at: 'x' }, { ...log(2), t: 'a' }, { ...log(3), k: -1 }])).toEqual([log(1)]);
    expect(createDefaultSave(saveCtx).records.arena).toBeUndefined();
  });

  it('기기 연동: 다른 기기의 전적을 받고 내 전적을 올린다. 나중에 저장한 기기의 설정을 되돌리지 않는다', async () => {
    const mine = createDefaultSave(saveCtx); mine.updatedAt = '2026-01-01T00:00:00.000Z'; writeSave(mine, { keepStamp: true });
    const far = withArenaLogs(createDefaultSave(saveCtx), [log(5, 'charon')]); far.updatedAt = '2026-06-01T00:00:00.000Z'; far.settings = { ...far.settings, sfxVolume: 0.25 };
    let cloud = JSON.stringify(far), pushes = 0;
    vi.stubGlobal('fetch', async (_u: string, init: RequestInit = {}) => {
      if (init.method === 'PATCH') { cloud = JSON.parse(String(init.body)).files['astra-frontier-save.json'].content; pushes++; }
      return new Response(JSON.stringify({ files: { 'astra-frontier-save.json': { content: cloud } } }), { status: 200 });
    });
    recordArena(log(6));
    expect(await syncArena()).toBe('off');
    box.set('astra-frontier.sync', JSON.stringify({ token: 'dummy', gistId: 'g', lastSyncAt: null }));
    expect(await syncArena()).toBe('ok');
    expect(readArenaLogs().map((l) => l.c)).toEqual(['velo', 'charon']);
    expect((JSON.parse(cloud) as SaveData).records.arena).toHaveLength(2); expect(pushes).toBe(1);
    expect(loadSave(saveCtx).save.settings.sfxVolume).toBe(0.25); // 더 나중에 저장한 쪽(다른 기기)의 설정
    expect(await syncArena()).toBe('ok'); expect(pushes).toBe(1); // 달라진 것이 없으면 다시 올리지 않는다
  });
});
