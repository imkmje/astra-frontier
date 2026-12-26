/** 한 판의 전적을 본편 세이브에 적고, 기기 연동을 켜 두었으면 다른 기기와 맞춘다 */
import { researchNodes } from '../data/roster';
import type { ArenaLog, SaveData } from '../engine/types';
import { ARENA_REVIEW_MAX, withArenaLogs } from '../store/arenaRecords';
import { SyncError, loadSyncConfig, saveSyncConfig, syncOnce } from '../store/cloudSync';
import { keepDeviceChoices, mergeSaves, sameProgress } from '../store/mergeSave';
import { saveCtx } from '../store/saveCtx';
import { loadSave, reconcileSave, writeSave } from '../store/saveManager';
import { ARENA_MISSION } from './map';
import { packReview } from './review';
import type { ArenaState } from './rules';
import { noteSync } from './syncnote';

export const readArenaLogs = (): ArenaLog[] => { const r = loadSave(saveCtx); return r.save.records.arena ?? []; };

export function logOf(a: ArenaState, now = new Date()): ArenaLog {
  const h = a.heroes[0];
  return { at: now.toISOString(), m: ARENA_MISSION.id, c: h.def.key, w: a.winner === 'player', t: Math.floor(a.b.time), k: h.kills, d: h.deaths, s: h.assists, l: h.level, g: a.level, ...(a.rule !== 'std' ? { r: a.rule } : {}), ...(a.deeds.got.size ? { x: [...a.deeds.got] } : {}), n: [h.cs, Math.round(h.dealt), Math.round(h.taken)], ...reviewText(a) };
}

/** 돌아보기를 줄여 적은 글. 한도를 넘으면 적지 않는다 */
const reviewText = (a: ArenaState): { v?: string } => { const v = a.tape?.out ? packReview(a.tape.out) : ''; return v && v.length <= ARENA_REVIEW_MAX ? { v } : {}; };

/** 이 기기에 적는다. 저장 시각은 그대로 둔다: 아레나만 한 기기의 옛 편성·원정이 '더 최신'으로 뽑히면 안 된다 */
export function recordArena(log: ArenaLog): boolean {
  const r = loadSave(saveCtx);
  if (r.status === 'unavailable' || r.status === 'newerVersion') return false;
  return writeSave(withArenaLogs(r.save, [log]), { keepStamp: true }).ok;
}

let running: Promise<'off' | 'ok' | 'error'> | null = null;
/** 다른 기기와 맞추기. 연동을 켜 두지 않았으면 아무것도 하지 않는다 */
export function syncArena(): Promise<'off' | 'ok' | 'error'> {
  // 앞의 맞추기가 끝나기 전에 또 부르면, 그 뒤에 한 번 더 한다 (방금 끝난 판이 빠지지 않게)
  const next = (running ?? Promise.resolve('off' as const)).then(syncNow);
  running = next;
  return next;
}
async function syncNow(): Promise<'off' | 'ok' | 'error'> {
  const cfg = loadSyncConfig();
  if (!cfg) return 'off';
  try {
    const r = loadSave(saveCtx);
    if (r.status === 'unavailable' || r.status === 'newerVersion' || r.status === 'corrupt') { noteSync('이 기기의 저장을 읽지 못했습니다.'); return 'error'; }
    const merge = (x: SaveData, y: SaveData) => reconcileSave(mergeSaves(x, y, researchNodes), saveCtx);
    const mine = (x: SaveData, y: SaveData) => (r.status === 'new' ? merge(x, y) : reconcileSave(keepDeviceChoices(merge(x, y), x), saveCtx));
    const out = await syncOnce(cfg, r.save, { maxLevel: saveCtx.maxLevel, merge: mine, same: sameProgress });
    // 내려받는 사이에 본편(다른 탭)이나 다음 판이 저장한 것이 있으면 그것과 한 번 더 합친다
    const cur = loadSave(saveCtx);
    const put = writeSave(cur.status === 'new' ? out.save : mine(cur.save, out.save), { keepStamp: true });
    if (!put.ok) { noteSync('합친 전적을 이 기기에 저장하지 못했습니다. 저장 공간을 확인해 주세요.'); return 'error'; }
    if (loadSyncConfig()?.token === cfg.token) saveSyncConfig(out.config); // 그 사이 연결을 끊었으면 되살리지 않는다
    noteSync(null);
    return 'ok';
  } catch (e) { console.warn('[아레나] 연동 실패', e); noteSync(e instanceof SyncError ? e.message : '알 수 없는 오류로 맞추지 못했습니다.'); return 'error'; }
}
