import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
// 작전별 전장 사진 찍기. 개발 서버(포트 5541)를 띄운 뒤: OUT=<폴더> node scripts/field-photos.mjs <작전 id> ...
// 찍은 png 는 16:9 로 잘라 720x405 webp 로 줄여 public/fields/<작전 id>.webp 에 넣는다.
const S = process.env.OUT ?? 'field-shots'; mkdirSync(`${S}/fs`, { recursive: true });
const W = 1180, q = ''; const list = process.argv.slice(2); const Z = +(process.env.Z ?? 1.35);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const mission of list) { try {
const p = await b.newPage({ viewport: { width: +W, height: +W === 1376 ? 1032 : +W === 1024 ? 768 : 820 } });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('C', m.text().slice(0, 300)));
await p.goto('http://localhost:5541/?notitle&debug' + q); await p.waitForTimeout(1500);
await p.evaluate(async () => {
  const sm = await import('/src/store/saveManager.ts'); const reg = await import('/src/data/registry.ts');
  const s = sm.createDefaultSave({ commanderIds: reg.commanders.map((c) => c.id), mainCommanderId: 'valkyrie', deputyId: 'dp_hana' });
  for (const m of reg.missions) s.missions[m.id] = { clears: 1 }; s.tutorialDone = true; if (location.search.includes('gfx=saver')) localStorage.setItem('astra-frontier.gfx', 'saver');
  for (const c of Object.values(s.commanders)) { c.exp = 999999; c.level = 20; }
  localStorage.setItem('astra-frontier.save', JSON.stringify(s));
});
await p.reload(); await p.waitForTimeout(1500);
const go = async (m) => { const st = await p.evaluate(async () => Object.keys(await import('/src/store/gameStore.ts').catch(() => ({})))); return st; };
await p.getByRole('button', { name: '작전 고르기' }).click(); await p.waitForTimeout(1500);
let loc = p.locator(`[data-mission="${mission}"]`);
if (mission === 'endlessFront') { await p.getByRole('button', { name: /^특별/ }).click(); await p.waitForTimeout(500); loc = p.locator('.ops-sp', { hasText: '끝없는 전선' }); }
if (!(await loc.count())) { const chips = p.locator('button', { hasText: /장|외전|특수|특별/ }); for (let i = 0; i < await chips.count() && !(await loc.count()); i++) { await chips.nth(i).click().catch(() => {}); await p.waitForTimeout(250); } }
if (!(await loc.count())) loc = p.locator('.ops-sp', { hasText: '끝없는 전선' });
if (!(await loc.count())) { await p.screenshot({ path: `${S}/fail.png` }); console.log('no mission'); await p.close(); continue; }
await loc.first().click(); await p.waitForTimeout(300);
await p.getByRole('button', { name: '출격 준비' }).click(); await p.waitForTimeout(700);
await p.getByRole('button', { name: '출격', exact: true }).click();
for (let i = 0; i < 60; i++) {
  await p.waitForTimeout(700);
  for (const n of ['건너뛰기', '닫기', '시작', '전투 시작', '안내 끄기']) { const l = p.getByRole('button', { name: n, exact: true }); if (await l.count()) await l.first().click({ timeout: 500 }).catch(() => {}); }
  if (await p.evaluate(() => !!window.__loop)) break;
}
await p.waitForTimeout(12000);
await p.evaluate(() => { window.__loop.state.paused = true; });
await p.addStyleTag({ content: '.hideui *:not(canvas):not(:has(canvas)) { visibility: hidden !important; }' });


await p.evaluate(async (Z) => { const L = window.__loop, s = L.state, m = s.mission ?? s.def; document.body.classList.add('hideui');
  const M = (await import('/src/data/registry.ts')).missions.find((x) => x.id === s.missionId) ?? m, P = M.map.points, base = P.find((x) => x.kind === 'playerBase');
  const o = M.objectives.map((x) => P.find((y) => y.id === x.pointId)).find(Boolean) ?? P.find((x) => x.kind === 'core') ?? P.find((x) => x.kind === 'relay') ?? base;
  const t = o.pos; L.setCamera({ ...L.camera, x: t.x, y: t.y, zoom: Z }); s.paused = true; const cs = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height); const gl = cs.find((c) => c.getContext('webgl2')) ?? cs[0]; for (const c of cs) if (c !== gl) c.style.visibility = 'hidden'; }, Z);
await p.waitForTimeout(3500); await p.screenshot({ path: `${S}/fs/${mission}.png` }); console.log('ok', mission);
} catch (e) { console.log('FAIL', mission, String(e).slice(0, 160)); } for (const c of b.contexts()) for (const q of c.pages()) await q.close(); }
await b.close();
