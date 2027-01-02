/**
 * 외전 「아레나」의 오프라인 문지기. 설정에서 「내려받기」를 누른 기기에만 놓인다 (src/arena/offline.ts).
 * - 인터넷이 되면 첫 화면(arena.html)은 언제나 새것을 먼저 받는다. 옛 판이 계속 열리는 일이 없게 하려는 것이다.
 * - 열린 화면과 받아 둔 것이 같은 판이면 받아 둔 것을 쓰고, 화면이 더 새 판이면 인터넷을 먼저 쓴다.
 * - 본편과 시안 화면이 부르는 파일에는 끼어들지 않는다.
 */
const STORE = 'astra-arena-offline', ROOT = new URL('./', self.location.href).pathname, INDEX = `${ROOT}__offline/index`, LIVE = `${ROOT}__offline/live`;
/** 새 화면을 이만큼 기다려도 안 오면 받아 둔 것을 연다 (밀리초) */
const WAIT = 4000;
let memo = null, live = null;

const keyOf = (path, hash) => `${ROOT}${path}?h=${hash}`;
const store = () => caches.open(STORE);
async function index(again) {
  if (memo && !again) return memo;
  const r = await (await store()).match(INDEX); memo = r ? await r.json() : null; return memo;
}
async function setLive(id) { live = id; await (await store()).put(LIVE, new Response(id)); }
async function getLive() { if (live === null) { const r = await (await store()).match(LIVE); live = r ? await r.text() : ''; } return live; }
const within = (job, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('late')), ms); job.then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); }); });
const html = (t) => new Response(t, { headers: { 'content-type': 'text/html; charset=utf-8' } });

/** 받아 둔 파일. 아이패드의 음악은 조각으로 나누어 달라고 하므로 그 조각만 잘라 준다 */
async function kept(ix, path, range) {
  const hash = ix.files[path], m = hash && await (await store()).match(keyOf(path, hash)); if (!m) return null;
  const head = { 'content-type': m.headers.get('content-type') || 'application/octet-stream', 'accept-ranges': 'bytes' }, w = /^bytes=(\d*)-(\d*)$/.exec(range || '');
  if (!w || (!w[1] && !w[2])) return new Response(m.body, { headers: head });
  const all = await m.arrayBuffer(), n = all.byteLength, from = w[1] ? Number(w[1]) : Math.max(0, n - Number(w[2])), to = w[1] && w[2] ? Math.min(n - 1, Number(w[2])) : n - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${n}` } });
  return new Response(all.slice(from, to + 1), { status: 206, headers: { ...head, 'content-range': `bytes ${from}-${to}/${n}`, 'content-length': String(to - from + 1) } });
}

/** 아레나 첫 화면 */
async function open(req) {
  const ix = await index(true); if (!ix) return fetch(req);
  if (self.navigator.onLine !== false) {
    try {
      const t = await within(fetch(req.url, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.text(); }), WAIT);
      await setLive((/name="arena-build" content="(\w+)"/.exec(t) || [])[1] || ''); return html(t);
    } catch { /* 받아 둔 것을 연다 */ }
  }
  const r = await kept(ix, 'arena.html'); if (!r) return fetch(req);
  await setLive(ix.id); return r;
}
/** 본편 같은 다른 화면: 그대로 받고, 인터넷이 없을 때만 까닭을 알린다 */
const away = (req) => fetch(req).catch(() => html(`<!doctype html><html lang="ko"><meta name="viewport" content="width=device-width, initial-scale=1"><title>인터넷 연결 없음</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:24px;padding:24px;box-sizing:border-box;background:#0a1120;color:#e9e2d2;font:18px/1.6 system-ui,sans-serif"><p style="margin:0">본편은 인터넷에 연결되어 있어야 열립니다.</p><a href="${ROOT}arena.html" style="color:inherit;min-height:44px">받아 둔 아레나 열기</a></body></html>`));

async function serve(req, path) {
  const ix = await index(); if (!ix || !ix.files[path]) return fetch(req);
  // assets/ 의 파일은 이름에 내용이 적혀 있어 판이 달라도 섞이지 않는다
  if (!path.startsWith('assets/') && await getLive() !== ix.id) { try { const r = await fetch(req); if (r.ok) return r; } catch { /* 받아 둔 것을 쓴다 */ } }
  return await kept(ix, path, req.headers.get('range')) || fetch(req);
}

self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener('message', (e) => { if (e.data === 'index') memo = null; });
self.addEventListener('fetch', (e) => {
  const q = e.request; if (q.method !== 'GET') return;
  const u = new URL(q.url); if (u.origin !== self.location.origin || !u.pathname.startsWith(ROOT)) return;
  const path = u.pathname.slice(ROOT.length);
  if (q.mode === 'navigate') { e.respondWith(path === 'arena.html' ? open(q) : away(q)); return; }
  if (path === 'offline.json' || path === 'version.json' || u.searchParams.has('h')) return;
  let from = ''; try { from = new URL(q.referrer).pathname.slice(ROOT.length); } catch { /* 모름 */ }
  if (from === '' && q.referrer || from === 'index.html' || from === 'mockup.html') return;
  e.respondWith(serve(q, path));
});
