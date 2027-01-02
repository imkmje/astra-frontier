import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';
import { HERO_KEYS } from '../src/arena/heroes';
import { MAPS } from '../src/arena/map';
import { offState, wanted, whyOf, type Sheet } from '../src/arena/offline';
import { battleAssetUrls } from '../src/render3d/prefetch';
import { reach } from '../vite.offline';

const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(`${d}/${f.name}`) : [`${d}/${f.name}`]));
const files = Object.fromEntries(walk('public').map((p) => [p.slice(7), ['aa', 1] as [string, number]])), sheet: Sheet = { id: 'n', page: ['arena.html'], files: { ...files, 'arena.html': ['aa', 1] } };

describe('오프라인: 받을 파일', () => {
  const l = new Set(wanted(sheet));
  it('모든 전장의 땅과 하늘, 모든 영웅의 초상, 소리, 글꼴이 들어 있다', () => {
    for (const m of Object.values(MAPS)) for (const u of battleAssetUrls(m.mission).filter((x) => !/\/(mechs|ships)\//.test(x))) expect(l.has(u.replace(/^\.?\//, '')), u).toBe(true);
    for (const k of HERO_KEYS) for (const p of [`portraits/small/${k}.webp`, `portraits/${k}.webp`, `portraits/wide/${k}.webp`]) if (existsSync(`public/${p}`)) expect(l.has(p), p).toBe(true);
    for (const p of walk('public/audio')) expect(l.has(p.slice(7)), p).toBe(true);
    for (const p of ['fonts/hahmlet-arena.woff2', 'assets3d/arena/rig.bin', 'assets3d/arena/troops.bin', 'assets3d/humans/ual.bin', 'arena/horizon-wide.webp', 'arena.html']) expect(l.has(p), p).toBe(true);
  });
  it('본편만 쓰는 것은 받지 않는다', () => { for (const p of l) expect(p).not.toMatch(/^(units|fields)\/|assets3d\/(mechs|ships)\//); });
  it('빌드 목록은 글 속의 이름을 끝까지 따라간다', () => {
    const t: Record<string, string> = { 'arena.html': 'src="./assets/a-1.js"', 'assets/a-1.js': 'import("./b-2.js");new URL("w-3.js")', 'assets/b-2.js': 'url:"p-4.webp"', 'assets/w-3.js': '' };
    expect(reach('arena.html', ['assets/a-1.js', 'assets/b-2.js', 'assets/w-3.js', 'assets/p-4.webp', 'assets/main-9.js'], (p) => t[p])).toEqual(['assets/a-1.js', 'assets/b-2.js', 'assets/p-4.webp', 'assets/w-3.js']);
  });
  it('멈춘 까닭을 알린다', () => {
    expect(whyOf(new TypeError('x'), false)).toContain('인터넷이 끊겼습니다'); expect(whyOf(new TypeError('x'), true)).toContain('이어집니다');
    const q = new Error('q'); q.name = 'QuotaExceededError'; expect(whyOf(q, true)).toContain('저장 공간'); expect(offState().can).toBe(false);
  });
});

describe('오프라인: 문지기', () => {
  const at = 'https://x.test/g/', box = new Map<string, Response>(); let net: (u: string) => Promise<Response>, hear: Record<string, (e: unknown) => void>, online: boolean;
  const put = (k: string, body: string, type = 'text/plain') => box.set(new URL(k, at).href, new Response(body, { headers: { 'content-type': type } }));
  const ask = async (path: string, o: { mode?: string; referrer?: string; range?: string } = {}): Promise<Response | null> => {
    let out: Promise<Response> | null = null; const q = { url: new URL(path, at).href, method: 'GET', mode: o.mode ?? 'cors', referrer: o.referrer ?? `${at}arena.html`, headers: new Headers(o.range ? { range: o.range } : {}) };
    hear.fetch({ request: q, respondWith: (r: Promise<Response>) => { out = r; } }); return out;
  };
  const text = async (r: Response | null) => (r ? r.text() : null);
  beforeEach(() => {
    box.clear(); hear = {}; online = true; net = async () => { throw new TypeError('offline'); };
    const href = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, at).href;
    const self = { location: new URL('arena-sw.js', at), navigator: { get onLine() { return online; } }, addEventListener: (k: string, f: (e: unknown) => void) => { hear[k] = f; }, skipWaiting() {}, clients: { claim() {} } };
    runInNewContext(readFileSync('public/arena-sw.js', 'utf8'), { self, URL, Response, Error, String, Number, Math, Promise, setTimeout, clearTimeout, fetch: (r: string | { url: string }) => net(href(r)), caches: { open: async () => ({ match: async (r: string) => box.get(href(r))?.clone(), put: async (r: string, v: Response) => { box.set(href(r), v); } }) } });
  });
  const stock = () => { put('__offline/index', JSON.stringify({ id: 'old', files: { 'arena.html': 'h1', 'assets3d/arena/rig.bin': 'h2', 'assets/a-1.js': 'h3', 'audio/b.mp3': 'h4' } })); put('arena.html?h=h1', 'kept page', 'text/html'); put('assets3d/arena/rig.bin?h=h2', 'kept rig'); put('assets/a-1.js?h=h3', 'kept js', 'text/javascript'); put('audio/b.mp3?h=h4', '0123456789', 'audio/mpeg'); };

  it('인터넷이 없으면 받아 둔 첫 화면과 파일을 연다', async () => {
    stock(); online = false; expect(await text(await ask('arena.html?v=1', { mode: 'navigate' }))).toBe('kept page');
    const js = (await ask('assets/a-1.js'))!; expect(js.headers.get('content-type')).toBe('text/javascript'); expect(await js.text()).toBe('kept js'); expect(await text(await ask('assets3d/arena/rig.bin'))).toBe('kept rig');
  });
  it('인터넷이 되면 새 첫 화면을 열고, 새 화면에는 옛 자료를 섞지 않는다', async () => {
    stock(); net = async (u) => new Response(u.includes('arena.html') ? '<meta name="arena-build" content="new" />' : 'net file');
    expect(await text(await ask('arena.html', { mode: 'navigate' }))).toContain('new'); expect(await text(await ask('assets3d/arena/rig.bin'))).toBe('net file'); expect(await text(await ask('assets/a-1.js'))).toBe('kept js');
    net = async () => { throw new TypeError('offline'); }; expect(await text(await ask('assets3d/arena/rig.bin'))).toBe('kept rig');
  });
  it('같은 판이면 받아 둔 것을 쓴다', async () => {
    stock(); net = async (u) => new Response(u.includes('arena.html') ? '<meta name="arena-build" content="old" />' : 'net file');
    await ask('arena.html', { mode: 'navigate' }); expect(await text(await ask('assets3d/arena/rig.bin'))).toBe('kept rig');
  });
  it('음악은 달라는 조각만 준다 (사파리)', async () => {
    stock(); online = false; await ask('arena.html', { mode: 'navigate' }); const r = (await ask('audio/b.mp3', { range: 'bytes=2-5' }))!;
    expect(r.status).toBe(206); expect(r.headers.get('content-range')).toBe('bytes 2-5/10'); expect(await r.text()).toBe('2345'); const e = (await ask('audio/b.mp3', { range: 'bytes=7-' }))!; expect(await e.text()).toBe('789');
  });
  it('본편이 부르는 것과 받지 않은 기기에는 끼어들지 않는다', async () => {
    stock(); expect(await ask('assets/a-1.js', { referrer: at })).toBeNull(); expect(await ask('assets/a-1.js', { referrer: `${at}index.html?v=1` })).toBeNull(); expect(await ask('offline.json?t=1')).toBeNull();
    expect(await text(await ask('index.html', { mode: 'navigate' }))).toContain('본편은 인터넷에 연결되어 있어야'); box.clear(); hear.message({ data: 'index' }); net = async () => new Response('net'); expect(await text(await ask('assets/a-1.js'))).toBe('net');
  });
});
