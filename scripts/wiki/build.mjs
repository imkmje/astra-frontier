// 위키 만들기: node scripts/wiki/build.mjs [출력 폴더]
// 게임 데이터를 data.json 으로 뽑고, 초상화와 page.html 을 함께 출력 폴더에 둔다. 그 폴더를 아티팩트로 올린다.
import { createServer } from 'vite';
import { mkdirSync, writeFileSync, copyFileSync, readdirSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = resolve(process.argv[2] ?? `${root}/wiki-out`);
const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' });
try {
  const { extract } = await vite.ssrLoadModule('/scripts/wiki/extract.ts');
  const data = extract();
  mkdirSync(`${out}/portraits`, { recursive: true });
  writeFileSync(`${out}/data.json`, JSON.stringify(data));
  copyFileSync(`${root}/scripts/wiki/page.html`, `${out}/index.html`);
  // 아레나 오리지널(src/arena/originals)의 초상은 본편 위키에 싣지 않는다
  const mine = new Set(readdirSync(`${root}/src/arena/originals`).map((f) => f.replace('.ts', '')));
  for (const f of readdirSync(`${root}/public/portraits`).filter((f) => f.includes('.') && !mine.has(f.replace(/\.\w+$/, '')))) copyFileSync(`${root}/public/portraits/${f}`, `${out}/portraits/${f}`);
  // 병력 그림
  // 병력 그림은 장수가 많아 한 파일로 묶는다 (page.html 이 읽어서 끼운다)
  writeFileSync(`${out}/units.json`, JSON.stringify(Object.fromEntries(readdirSync(`${root}/public/units`).map((f) => [f.replace('.webp', ''), readFileSync(`${root}/public/units/${f}`).toString('base64')]))));
  mkdirSync(`${out}/history`, { recursive: true });
  for (const f of readdirSync(`${root}/scripts/wiki/history`).filter((f) => f.endsWith('.webp'))) copyFileSync(`${root}/scripts/wiki/history/${f}`, `${out}/history/${f}`);
  console.log(`wiki ${data.version}: 사령관 ${data.commanders.length}, 작전 ${data.chapters.reduce((n, c) => n + c.missions.length, 0) + data.others.length}, 기록 ${data.changelog.length} → ${out}`);
} finally { await vite.close(); }
