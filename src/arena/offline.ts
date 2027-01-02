/**
 * 오프라인 플레이: 아레나에 필요한 파일을 기기에 받아 두고, 인터넷이 없을 때 그것으로 연다 (문지기는 public/arena-sw.js).
 * 파일은 내용으로 만든 표(h)와 함께 쌓는다. 그래서 받다가 끊겨도 이어 받고, 새 판은 달라진 것만 받으며, 다 받은 뒤에야 목록을 바꿔 두 판이 섞이지 않는다.
 */
import { BATTLE_TRACKS } from '../audio/sfx';
import { battleAssetUrls } from '../render3d/prefetch';
import { FIELD_FILES, OLD_MODELS } from './fetchfield';
import { HERO_KEYS } from './heroes';
import { MAPS } from './map';
import { bust, face } from './pics';

export interface Sheet { /** 판의 표 */ id: string; /** 아레나 화면이 부르는 코드와 그림 */ page: string[]; /** 파일마다 [내용의 표, 크기] */ files: Record<string, [string, number]> }
interface Index { id: string; files: Record<string, string>; size: number }

const STORE = 'astra-arena-offline', INDEX = './__offline/index', SW = './arena-sw.js';
const bare = (u: string) => u.replace(/^\.?\//, '');

/** 이 판에서 받을 파일. 폴더째 쓰는 것은 목록에서 고르고, 본편만 쓰는 전장과 기체는 뺀다 */
export function wanted(s: Sheet): string[] {
  const art = new Set(HERO_KEYS.flatMap((k) => [face(k), bust(k), `./portraits/wide/${k}.webp`]).map(bare));
  const land = new Set([...Object.values(MAPS).flatMap((m) => battleAssetUrls(m.mission)), ...FIELD_FILES.map((f) => `assets3d/${f}`)].filter((u) => !OLD_MODELS.test(u)).map(bare));
  const songs = new Set(BATTLE_TRACKS.map(bare));
  const mine = (p: string) => art.has(p) || land.has(p) || songs.has(p) || /^(arena|assets3d\/arena|audio\/sfx|fonts)\//.test(p) && !p.endsWith('.txt') || /^(audio\/menu_theme\.mp3|icon\.svg|apple-touch-icon\.png)$/.test(p);
  return [...new Set([...s.page, ...Object.keys(s.files).filter(mine)])].filter((p) => s.files[p]);
}
const sizeOf = (s: Sheet, l: string[]) => l.reduce((n, p) => n + s.files[p][1], 0);

/** none: 받은 것 없음 · load: 받는 중 · ready: 받아 둠 */
export interface Off { can: boolean; phase: 'none' | 'load' | 'ready'; /** 이미 받아 둔 것이 있고 새 판으로 바꾸는 중이거나 바꾸다 말았다 */ old: boolean; done: number; total: number; fail: string | null }
const can = () => import.meta.env.PROD && typeof caches !== 'undefined' && 'serviceWorker' in navigator && window.isSecureContext;
let now: Off = { can: typeof window !== 'undefined' && can(), phase: 'none', old: false, done: 0, total: 0, fail: null }, halt: AbortController | null = null;
const ears = new Set<() => void>();
const put = (v: Partial<Off>) => { now = { ...now, ...v }; ears.forEach((f) => f()); };
export const offState = () => now;
export const offWatch = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };

class Say extends Error {}
/** 멈춘 까닭을 사용자의 말로 */
export const whyOf = (e: unknown, online = navigator.onLine): string => e instanceof Say ? e.message
  : e instanceof Error && e.name === 'QuotaExceededError' ? '기기의 저장 공간이 모자랍니다. 빈 공간을 늘린 뒤 다시 눌러 주세요.'
    : online ? '받다가 멈췄습니다. 다시 누르면 받던 데서 이어집니다.' : '인터넷이 끊겼습니다. 연결한 뒤 다시 누르면 받던 데서 이어집니다.';
const hex = async (b: ArrayBuffer) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('');
const readSheet = async (signal?: AbortSignal): Promise<Sheet> => { const r = await fetch(`./offline.json?t=${Date.now()}`, { cache: 'no-store', signal }); if (!r.ok) throw new Error(String(r.status)); return await r.json() as Sheet; };
const readIndex = async (): Promise<Index | null> => { const r = await (await caches.open(STORE)).match(INDEX); return r ? await r.json() as Index : null; };
/** 지금 열려 있는 화면의 판 */
const pageId = () => document.querySelector<HTMLMetaElement>('meta[name="arena-build"]')?.content ?? '';

/** 받는다. 이미 있는 것은 건너뛴다. lanes: 한꺼번에 받는 수 */
async function load(s: Sheet, signal: AbortSignal, lanes: number): Promise<void> {
  const box = await caches.open(STORE), list = wanted(s), key = (p: string) => `./${p}?h=${s.files[p][0]}`, abs = (p: string) => new URL(key(p), location.href).href;
  const have = new Set((await box.keys()).map((r) => r.url)), todo = list.filter((p) => !have.has(abs(p))), total = sizeOf(s, list); let done = total - sizeOf(s, todo); put({ done, total });
  const one = async (p: string, tries = 2): Promise<void> => {
    try {
      const r = await fetch(key(p), { cache: 'no-store', signal }); if (!r.ok) throw r.status === 404 ? new Say('새 판이 올라오는 중입니다. 몇 분 뒤에 다시 눌러 주세요.') : new Error(String(r.status));
      const b = await r.arrayBuffer(); if (await hex(b) !== s.files[p][0]) throw new Say('새 판이 올라오는 중입니다. 몇 분 뒤에 다시 눌러 주세요.');
      await box.put(key(p), new Response(b, { headers: { 'content-type': r.headers.get('content-type') ?? 'application/octet-stream' } }));
    } catch (e) { if (signal.aborted || tries < 1 || e instanceof Error && e.name === 'QuotaExceededError') throw e; await new Promise((f) => setTimeout(f, 600)); return one(p, tries - 1); }
    done += s.files[p][1]; if (!signal.aborted) put({ done });
  };
  await Promise.all(Array.from({ length: lanes }, async () => { for (let p = todo.shift(); p; p = todo.shift()) { if (signal.aborted) throw new Error('halt'); await one(p); } }));
  if (signal.aborted) throw new Error('halt');
  const ix: Index = { id: s.id, files: Object.fromEntries(list.map((p) => [p, s.files[p][0]])), size: total };
  await box.put(INDEX, new Response(JSON.stringify(ix), { headers: { 'content-type': 'application/json' } })); navigator.serviceWorker.controller?.postMessage('index'); (await navigator.serviceWorker.getRegistration())?.active?.postMessage('index');
  const live = new Set(list.map(abs)); for (const r of await box.keys()) if (!r.url.includes('/__offline/') && !live.has(r.url)) await box.delete(r); // 옛 판의 것을 치운다
}

/** 「내려받기」. quiet: 게임을 열 때 저절로 새 판으로 바꾸는 것이라 천천히 받고, 실패해도 받아 둔 것은 그대로 쓴다 */
async function run(sheet: () => Promise<Sheet>, old: boolean, lanes: number): Promise<void> {
  if (!now.can || halt) return; const h = halt = new AbortController(); put({ phase: 'load', old, fail: null, done: 0, total: 0 });
  try {
    await navigator.serviceWorker.register(SW, { updateViaCache: 'none' }); await navigator.serviceWorker.ready;
    void navigator.storage?.persist?.().catch(() => false); // 사파리가 오래 안 쓴 것을 지우지 않게 부탁한다
    await load(await sheet(), h.signal, lanes); put({ phase: 'ready', old: false });
  } catch (e) { h.abort(); put({ phase: old ? 'ready' : 'none', old, fail: e instanceof Error && e.message === 'halt' || e instanceof Error && e.name === 'AbortError' ? null : whyOf(e) }); } finally { if (halt === h) halt = null; }
}
export const offLoad = (): Promise<void> => run(() => readSheet(halt?.signal), now.phase === 'ready', 6);
export const offStop = (): void => { halt?.abort(); };
/** 받아 둔 것을 모두 지우고 문지기도 거둔다 */
export async function offDrop(): Promise<void> {
  halt?.abort(); await caches.delete(STORE); const r = await navigator.serviceWorker.getRegistration(SW); if (r?.active?.scriptURL.endsWith('/arena-sw.js')) await r.unregister();
  put({ phase: 'none', old: false, fail: null, done: 0, total: 0 });
}
/** 게임을 열 때: 받아 둔 것이 있나 보고, 지금 화면이 더 새 판이면 달라진 파일만 받는다 */
export async function offStart(): Promise<void> {
  if (!now.can || now.phase === 'load') return;
  try {
    const ix = await readIndex(); if (!ix) return; put({ phase: 'ready', total: ix.size, done: ix.size });
    if (ix.id === pageId() || !navigator.onLine) return;
    const s = await readSheet(); if (s.id === pageId() && s.id !== ix.id) await run(() => Promise.resolve(s), true, 2);
  } catch { /* 다음에 열 때 다시 본다 */ }
}
/** 받기 전에 알려 줄 크기 (바이트). 모르면 null */
export const offSize = async (): Promise<number | null> => { try { const s = await readSheet(); return sizeOf(s, wanted(s)); } catch { return null; } };
