import { createServer } from 'vite';
const root = '/home/user/game-prototype';
const vite = await createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const m = await vite.ssrLoadModule('/scripts/sim/_diag.ts');
const [cmd, mission, seed, level, noMech] = process.argv.slice(2);
console.log(m.diag(cmd, mission, +seed, +level, noMech === '1'));
await vite.close(); process.exit(0);
