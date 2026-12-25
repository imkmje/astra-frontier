/** 기기 연동이 지금 어떤지: 켜졌나, 언제 맞췄나, 마지막에 실패했나. 이 기기에만 적고, 토큰은 돌려주지 않는다 */
import { loadSyncConfig } from '../store/cloudSync';

const KEY = 'astra-arena.sync';
export interface SyncLook { on: boolean; /** 마지막으로 맞춘 때 (ISO) */ at: string | null; /** 그 뒤에 실패했으면 그 까닭 */ fail: string | null }

/** 실패한 까닭을 적는다. 맞췄으면 null 로 지운다 */
export function noteSync(fail: string | null, now = new Date()): void {
  try { if (fail === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify({ at: now.toISOString(), why: fail })); } catch { /* 저장을 못 쓰는 기기 */ }
}
export function syncLook(): SyncLook {
  const c = loadSyncConfig(); if (!c) return { on: false, at: null, fail: null };
  let fail: string | null = null;
  // 본편도 같은 연동을 쓴다. 실패한 뒤에 본편이 맞췄으면 실패는 지난 일이다
  try { const f = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { at?: unknown; why?: unknown } | null; if (f && typeof f.at === 'string' && typeof f.why === 'string' && (!c.lastSyncAt || f.at > c.lastSyncAt)) fail = f.why; } catch { /* 깨진 줄 */ }
  return { on: true, at: c.lastSyncAt, fail };
}
/** 오늘 14:03 · 12월 24일 14:03 */
export function whenWord(iso: string, now = new Date()): string {
  const d = new Date(iso), hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${d.toDateString() === now.toDateString() ? '오늘' : `${d.getMonth() + 1}월 ${d.getDate()}일`} ${hm}`;
}
