// node scripts/sim/_trace.mjs <cmd> <mission> <seed>
import { createServer } from 'vite';
const vite = await createServer({ root: process.cwd(), logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' });
const m = await vite.ssrLoadModule('/scripts/sim/_trace.ts');
console.log(m.trace(process.argv[2], process.argv[3], +process.argv[4]));
await vite.close(); process.exit(0);
