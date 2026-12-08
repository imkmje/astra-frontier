import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string };

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: './',
  define: {
    // 게임 버전(N.N.N). src/data/changelog.ts 최상단 항목과 반드시 일치해야 한다(registry 검증).
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
});
