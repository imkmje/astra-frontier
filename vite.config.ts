import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { arenaOffline } from './vite.offline';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string };

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      // 배포본에 현재 버전을 적은 파일을 함께 넣는다 → 열려 있는 게임이 새 버전이 나온 것을 알아챈다
      name: 'emit-version-json',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: pkg.version }) });
      },
    },
    arenaOffline(),
  ],
  base: './',
  // 3.0 시안 페이지(mockup.html)와 외전 「아레나」(arena.html)를 게임과 함께 배포한다
  build: {
    rollupOptions: { input: { main: 'index.html', mockup: 'mockup.html', arena: 'arena.html' } },
    // 4KB 보다 작은 스킬 그림 130여 장이 글자로 바뀌어 첫 화면 코드에 통째로 박혔다 (압축해도 460KB). 큰 그림들처럼 쓸 때 파일로 받는다
    assetsInlineLimit: (file) => (file.includes('/src/assets/icons/') ? false : undefined),
  },
  // 아레나의 모형 짓는 일꾼(src/arena/hero/smith.worker.ts)은 안에서 코드를 나누어 받으므로 모듈 꼴이어야 한다
  worker: { format: 'es' },
  define: {
    // 게임 버전(N.N.N). src/data/changelog.ts 최상단 항목과 반드시 일치해야 한다(registry 검증).
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
});
