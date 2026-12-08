/**
 * 기기 연동: 플레이어의 GitHub 계정에 "비밀 gist"(본인만 주소를 아는 메모) 하나를 만들어
 * 세이브를 올리고 내려받는다. 서버 없이 정적 페이지(GitHub Pages)에서 동작한다.
 *
 * - 토큰은 이 기기 브라우저에만 저장한다(별도 키). 세이브 JSON 내보내기에는 절대 들어가지 않는다.
 * - 필요한 권한은 fine-grained 토큰의 계정 권한 "Gists: 쓰기" 하나뿐이다.
 * - 동기화 = 내려받기 → 합치기(mergeSaves) → 달라졌으면 올리기. 어느 기기에서 먼저 했든 진행이 사라지지 않는다.
 */
import type { SaveData } from '../engine/types';
import { importSaveJson } from './saveManager';

const SYNC_KEY = 'astra-frontier.sync';
const FILE = 'astra-frontier-save.json';
const DESC = '아스트라 개척 전선 세이브 (자동 연동)';
const API = 'https://api.github.com';

export interface SyncConfig {
  token: string;
  gistId: string;
  lastSyncAt: string | null;
}

/** GitHub 개인 토큰 만들기 페이지: 이름·설명·권한(Gists 쓰기)·만료 없음을 미리 채운 주소 */
export const TOKEN_CREATE_URL =
  'https://github.com/settings/personal-access-tokens/new'
  + `?name=${encodeURIComponent('아스트라 개척 전선 연동')}`
  + `&description=${encodeURIComponent('게임 세이브를 비밀 gist 에 저장')}`
  + '&expires_in=none&gists=write';

export function loadSyncConfig(): SyncConfig | null {
  try {
    const raw = localStorage.getItem(SYNC_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as Partial<SyncConfig>;
    return c.token && c.gistId ? { token: c.token, gistId: c.gistId, lastSyncAt: c.lastSyncAt ?? null } : null;
  } catch {
    return null;
  }
}

export function saveSyncConfig(c: SyncConfig | null): void {
  try {
    if (c) localStorage.setItem(SYNC_KEY, JSON.stringify(c));
    else localStorage.removeItem(SYNC_KEY);
  } catch { /* 저장소 불가: 이번 실행 동안만 유지 */ }
}

export class SyncError extends Error {
  constructor(message: string, readonly kind: 'auth' | 'network' | 'newer' | 'missing' | 'other') { super(message); }
}

async function gh(token: string, path: string, init: RequestInit = {}): Promise<any> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      cache: 'no-store',
    });
  } catch {
    throw new SyncError('인터넷 연결을 확인해 주세요.', 'network');
  }
  if (res.status === 401) throw new SyncError('토큰이 올바르지 않거나 만료되었습니다. 새 토큰을 넣어 주세요.', 'auth');
  if ((res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0') {
    throw new SyncError('GitHub 요청 한도를 넘었습니다. 잠시 뒤 다시 시도해 주세요.', 'network');
  }
  if (res.status === 403) {
    throw new SyncError('토큰에 Gists 권한이 없습니다. 토큰을 만들 때 Gists 권한을 꼭 추가해 주세요.', 'auth');
  }
  if (res.status === 404) throw new SyncError('연동 저장소(gist)를 찾지 못했습니다.', 'missing');
  if (!res.ok) throw new SyncError(`GitHub 응답 오류 (${res.status}). 잠시 뒤 다시 시도해 주세요.`, 'other');
  return res.status === 204 ? null : res.json();
}

/** 토큰으로 연결: 기존 세이브 gist 를 찾고, 없으면 만든다 */
export async function connect(token: string, current: SaveData): Promise<SyncConfig> {
  const t = token.trim();
  if (!t) throw new SyncError('토큰을 붙여 넣어 주세요.', 'auth');
  for (let page = 1; page <= 5; page++) {
    const list: Array<{ id: string; files: Record<string, unknown> }> = await gh(t, `/gists?per_page=100&page=${page}`);
    const found = list.find((g) => g.files && FILE in g.files);
    if (found) return { token: t, gistId: found.id, lastSyncAt: null };
    if (list.length < 100) break;
  }
  const created = await gh(t, '/gists', {
    method: 'POST',
    body: JSON.stringify({ description: DESC, public: false, files: { [FILE]: { content: JSON.stringify(current, null, 2) } } }),
  });
  return { token: t, gistId: created.id, lastSyncAt: null };
}

/** 원격 세이브 읽기. 아직 내용이 없으면 null */
export async function pull(c: SyncConfig, maxLevel: number): Promise<SaveData | null> {
  const g = await gh(c.token, `/gists/${c.gistId}`);
  const f = g?.files?.[FILE];
  if (!f) return null;
  let text: string = f.content ?? '';
  if (f.truncated && f.raw_url) {
    // 큰 파일은 본문이 잘려 온다 → 원본 주소에서 다시 받는다
    const r = await fetch(f.raw_url, { cache: 'no-store' });
    text = await r.text();
  }
  if (!text.trim()) return null;
  const parsed = importSaveJson(text, { maxLevel });
  if (!parsed.ok) {
    if (parsed.newerVersion) throw new SyncError('다른 기기의 게임이 더 새 버전입니다. 이 페이지를 새로고침해 주세요.', 'newer');
    throw new SyncError(`연동된 세이브를 읽지 못했습니다: ${parsed.error}`, 'other');
  }
  return parsed.data;
}

export async function push(c: SyncConfig, save: SaveData): Promise<void> {
  await gh(c.token, `/gists/${c.gistId}`, {
    method: 'PATCH',
    body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(save, null, 2) } } }),
  });
}

/**
 * 한 번 동기화: 내려받기 → 합치기 → 필요하면 올리기.
 * merge 는 호출 측이 넘긴다(연구 비용표·reconcile 이 데이터 레지스트리에 있으므로).
 * 반환: 합친 세이브와 갱신된 설정. 저장된 gist 가 지워졌으면 새로 만든다.
 */
export async function syncOnce(
  c: SyncConfig,
  local: SaveData,
  opts: { maxLevel: number; merge: (a: SaveData, b: SaveData) => SaveData; same: (a: SaveData, b: SaveData) => boolean },
): Promise<{ save: SaveData; config: SyncConfig }> {
  let cfg = c;
  let remote: SaveData | null;
  try {
    remote = await pull(cfg, opts.maxLevel);
  } catch (e) {
    if (!(e instanceof SyncError) || e.kind !== 'missing') throw e;
    cfg = await connect(cfg.token, local); // gist 가 지워졌다 → 다시 찾거나 만든다
    remote = await pull(cfg, opts.maxLevel);
  }
  const merged = remote ? opts.merge(local, remote) : local;
  if (!remote || !opts.same(merged, remote)) await push(cfg, merged);
  return { save: merged, config: { ...cfg, lastSyncAt: new Date().toISOString() } };
}
