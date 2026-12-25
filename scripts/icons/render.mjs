import { createRequire } from 'module'; import fs from 'fs'; const { chromium } = createRequire('/tmp/x.js')('playwright');
// 스킬 아이콘을 three.js 장면으로 그린다: node scripts/icons/render.mjs <나올 폴더> [id,id…]
const H = import.meta.dirname + '/', T = H + '../../node_modules/three/', D = process.argv[2].replace(/\/?$/, '/');
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}); const p=await b.newPage();
p.on('console',m=>m.type()==='error'&&console.log(m.text().slice(0,300))); p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,400)));
await p.route('http://x.test/**',r=>{const u=new URL(r.request().url()).pathname; if(u==='/')return r.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/t/build/three.module.js","three/addons/":"/t/examples/jsm/"}}</script><body><script type="module" src="/s.js"></script>'});
 const f=u.startsWith('/t/')?T+u.slice(3):H+'scenes.js'; return fs.existsSync(f)?r.fulfill({contentType:'text/javascript',body:fs.readFileSync(f)}):r.fulfill({status:404});});
await p.goto('http://x.test/'); await p.waitForFunction(()=>window.ids,null,{timeout:60000});
const ids=process.argv[3]?process.argv[3].split(','):await p.evaluate(()=>window.ids);
for(const i of ids){ try{const d=await p.evaluate(i=>window.draw(i),i); fs.writeFileSync(D+i+'.png',Buffer.from(d.split(',')[1],'base64'));}catch(e){console.log(i,String(e).slice(0,300));} }
await b.close(); console.log('done',ids.length);
