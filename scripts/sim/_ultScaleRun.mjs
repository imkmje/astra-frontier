import { createServer } from 'vite';
const vite = await createServer({ root: '/home/user/game-prototype', logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const m = await vite.ssrLoadModule('/scripts/sim/_ultScale.ts');
console.log(m.ultScale());
await vite.close(); process.exit(0);
