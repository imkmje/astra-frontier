// 아레나 위키 만들기: node scripts/wiki/arena.mjs [출력 폴더=wiki-arena]
// 게임 데이터(src/arena)를 읽어 index.html 한 장으로 쓰고, 쓰인 초상화와 그림 아이콘을 함께 둔다. 그 폴더를 아티팩트로 올린다.
import { createServer } from 'vite';
import { mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), out = resolve(process.argv[2] ?? `${root}/wiki-arena`);
const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', optimizeDeps: { noDiscovery: true } });
try {
  const { render } = await vite.ssrLoadModule('/scripts/wiki/arena.ts');
  const { html, portraits, icons, note } = render();
  for (const d of ['portraits', 'icons']) { rmSync(`${out}/${d}`, { recursive: true, force: true }); mkdirSync(`${out}/${d}`, { recursive: true }); }
  writeFileSync(`${out}/index.html`, html);
  copyFileSync(`${root}/public/title/keyart.webp`, `${out}/keyart.webp`);
  for (const p of portraits) copyFileSync(`${root}/public/portraits/${p}.webp`, `${out}/portraits/${p}.webp`);
  for (const i of icons) copyFileSync(`${root}/src/assets/icons/${i}.webp`, `${out}/icons/${i}.webp`);
  console.log(`${note} → ${out}`);
} finally { await vite.close(); }
