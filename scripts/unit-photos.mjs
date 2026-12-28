import { chromium } from 'playwright';
import fs from 'fs';
// 병력 그림 찍기: 개발 서버(npx vite --port 5542)를 띄운 뒤 node scripts/unit-photos.mjs <사령관 id,사령관 id…>
// 전장의 3D 모양을 찍어 public/units/<병력 id>.webp 에 넣는다. 병력 모양을 바꾸거나 새 사령관을 넣으면 다시 찍는다.
const ids = (process.argv[2] ?? '').split(',').filter(Boolean);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const q = await b.newPage({ viewport: { width: 640, height: 420 } }); q.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 200)));
for (const c of ids) {
  await q.goto('http://localhost:5542/?debug'); await q.waitForFunction(() => window.__startBattle, null, { timeout: 60000 }); await q.evaluate((c) => window.__startBattle('frostLanding', c), c);
  await q.waitForFunction(() => window.__loop?.state?.time > 0, null, { timeout: 90000 });
  const r = await q.evaluate(async (c) => {
    const T = await import('/src/render3d/thumbs.ts'), R = await import('/src/data/roster.ts');
    const list = R.commanders ?? R.COMMANDERS ?? Object.values(R).find((v) => Array.isArray(v) && v[0]?.units);
    const us = list.find((x) => x.id === c).units.filter((u) => u.side === 'player').map((u) => u.id);
    for (let i = 0; i < 60 && us.some((u) => !T.thumbOf(u)); i++) await new Promise((r) => setTimeout(r, 500));
    const out = {};
    for (const u of us) { const s = T.thumbOf(u); if (!s) { out[u] = null; continue; } const im = new Image(); im.src = s; await im.decode(); const k = document.createElement('canvas'); k.width = k.height = 128; const g = k.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, 128, 128); out[u] = k.toDataURL('image/webp', 0.86); }
    return out;
  }, c);
  for (const [u, d] of Object.entries(r)) if (d) fs.writeFileSync(`public/units/${u}.webp`, Buffer.from(d.split(',')[1], 'base64'));
  console.log(c, Object.entries(r).map(([u, d]) => u + (d ? '' : ' 없음')).join(' '));
}
await b.close();
