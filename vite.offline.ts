/**
 * 아레나 오프라인 목록. 빌드가 끝나면 아레나 화면이 부르는 코드와 그림을 따라가 offline.json 에 적고, arena.html 에 그 판의 표를 단다.
 * 어떤 파일을 받을지는 게임 안(src/arena/offline.ts)이 이 목록에서 고른다.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

const hash = (b: Buffer | string) => createHash('sha256').update(b).digest('hex').slice(0, 16);
const walk = (root: string, d = ''): string[] => readdirSync(join(root, d), { withFileTypes: true }).flatMap((f) => { const p = d ? `${d}/${f.name}` : f.name; return f.isDirectory() ? walk(root, p) : [p]; });
/** 본편만 쓰는 것은 목록에 넣지 않는다 */
const OURS = /^(arena|portraits|audio|assets3d|fonts)\/|^(icon\.svg|apple-touch-icon\.png)$/;

/** start 에서 시작해 글 속에 이름이 나오는 assets/ 파일을 끝까지 따라간다 */
export function reach(start: string, assets: string[], read: (p: string) => string): string[] {
  const byName = new Map(assets.map((p) => [p.split('/').pop()!, p])), seen = new Set<string>(), todo = [start];
  for (let p = todo.pop(); p; p = todo.pop()) {
    if (!/\.(js|css|html)$/.test(p)) continue;
    for (const w of read(p).match(/[\w.-]+\.\w+/g) ?? []) { const a = byName.get(w); if (a && !seen.has(a)) { seen.add(a); todo.push(a); } }
  }
  return [...seen].sort();
}

export const arenaOffline = (): Plugin => ({
  name: 'arena-offline',
  apply: 'build',
  writeBundle(o) {
    const dir = o.dir!; const all = walk(dir); if (!all.includes('arena.html')) return;
    const read = (p: string) => readFileSync(join(dir, p));
    const page = reach('arena.html', all.filter((p) => p.startsWith('assets/')), (p) => read(p).toString('utf8'));
    const files: Record<string, [string, number]> = {}; for (const p of [...page, ...all.filter((f) => OURS.test(f))].sort()) { const b = read(p); files[p] = [hash(b), b.length]; }
    const bare = read('arena.html').toString('utf8'), id = hash(bare + JSON.stringify(files)), out = bare.replace('</title>', `</title>\n    <meta name="arena-build" content="${id}" />`);
    writeFileSync(join(dir, 'arena.html'), out); files['arena.html'] = [hash(out), Buffer.byteLength(out)];
    writeFileSync(join(dir, 'offline.json'), JSON.stringify({ id, page: ['arena.html', ...page], files }));
  },
});
