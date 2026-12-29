/** 첫 화면의 전장 고르기와 불러오기 화면에 쓰는 풍경 사진. 게임을 띄워 다섯 전장을 찍는다 → <폴더>/<전장>-<번호>.png
 *  쓰는 법: vite 를 띄운 뒤  NODE_PATH=<playwright 가 있는 곳> node scripts/arena/scenes.cjs http://127.0.0.1:5173 <폴더>
 *  마음에 드는 자리를 잘라 public/arena/<전장>.webp (240x320) 로 둔다: python3 scripts/arena/scenes.py <폴더>
 *  끝에 wide 를 붙이면 불러오기 화면에 까는 넓은 사진을 찍는다. 왼쪽은 해가 드는 우리 땅, 오른쪽은 밤에 잠긴 적의 땅이다: python3 scripts/arena/scenes.py <폴더> wide → public/arena/<전장>-wide.webp */
const { chromium } = require('playwright'), fs = require('fs');
const [url, out, wide] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const AT = wide ? { horizon: [[1700, 420]], sylvan: [[1500, 620]], glacia: [[1700, 900]], stellar: [[1700, 700]], solis: [[1700, 600]] } : { horizon: [[900, 500], [1900, 500]], sylvan: [[900, 825], [1500, 400]], glacia: [[700, 1000], [1700, 1000]], stellar: [[900, 800], [1700, 800]], solis: [[900, 700], [1700, 700]] };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [map, spots] of Object.entries(AT)) {
    const p = await b.newPage({ viewport: wide ? { width: 1600, height: 1120 } : { width: 1180, height: 820 } }); p.setDefaultTimeout(280000);
    await p.addInitScript((m) => { localStorage['astra-frontier.gfx'] = 'high'; localStorage['astra-frontier.arena.guide'] = '0'; localStorage['astra-arena.map'] = m; localStorage['astra-arena.sight'] = 'far'; }, map);
    await p.goto(`${url}/arena.html?debug`); await p.locator('.ar-start').click();
    await p.waitForSelector('.cv-go'); await p.evaluate(() => document.querySelector('.cv-go').click()); await p.waitForFunction(() => window.__arena.a.b.time > 0.3);
    await p.addStyleTag({ content: '.ar-match > :not(canvas), .ar-mini, .ar-top { visibility: hidden !important; }' });
    for (const [i, [x, y]] of spots.entries()) { await p.evaluate(([x, y]) => { __arena.glance = { x, y }; }, [x, y]); await p.waitForTimeout(6000); await p.screenshot({ path: `${out}/${map}-${wide ? 'wide' : i}.png` }); console.log(map, i); }
    await p.close();
  }
  await b.close();
})();
