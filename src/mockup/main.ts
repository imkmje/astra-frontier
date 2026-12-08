// 3.0 시안 진입점 — 3D 전장 + 새 화면 디자인 세 장(전투·사령부·브리핑)
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './mockup.css';
import * as THREE from 'three';
import { createScene, type SceneApi } from './scene';
import { icon } from './icons';
import { drawTopo, heightAt, HIVE, PLAYER_BASE, W, D } from './terrain';

const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T;

// ---------- 전투 HUD ----------
const units = [
  { id: 'infantry', nm: '강습 보병', c: 60, e: 0, q: 2, b: 0.4 },
  { id: 'apc', nm: '부양 장갑차', c: 140, e: 0, q: 0, b: 0 },
  { id: 'tank', nm: '레일건 전차', c: 250, e: 20, q: 1, b: 0.75 },
  { id: 'walker', nm: '공성 보행기갑', c: 320, e: 60, q: 0, b: 0 },
  { id: 'artillery', nm: '자주포', c: 300, e: 40, q: 0, b: 0, dim: true },
  { id: 'turret', nm: '플라스마 포탑', c: 120, e: 0, q: 0, b: 0 },
];
const battleHtml = `
<div class="hud-top">
  <div class="res panel">
    <div>${icon('supply')}<div><b class="num">1,240</b><span class="rate num">+18</span><small>보급</small></div></div>
    <div>${icon('ether')}<div><b class="num">86</b><small>에테르</small></div></div>
    <div>${icon('troops')}<div><b class="num">34<span style="color:var(--muted);font-weight:500">/60</span></b><small>병력</small></div></div>
  </div>
  <div class="bearing panel" aria-label="방위와 적 공세 예고"><div class="ticks"></div><div class="center"></div></div>
  <div class="sys">
    <button class="btn-sq panel" aria-label="일시정지">${icon('pause')}</button>
    <button class="btn-sq panel on" aria-label="배속"><span class="x num">×2</span></button>
    <button class="btn-sq panel" aria-label="설정">${icon('gear')}</button>
  </div>
</div>
<div class="radio panel"><div class="who">${icon('radio', 20)}</div><div><b>통신 장교 · 하나</b><p>북동 능선 너머로 분쇄종 둘, 진드기 떼 다수. 고개를 막으면 버틸 수 있습니다.</p></div></div>
<section class="obj panel" aria-label="작전 목표">
  <h3>작전 목표 · 모태의 둥지</h3>
  <ol>
    <li class="done"><span class="dot"></span>남쪽 고개 확보<em></em></li>
    <li class="main"><span class="dot"></span>군체 둥지 파괴<em class="num">1/3</em><div class="prog"><i></i></div></li>
    <li><span class="dot"></span>지휘소 지키기<em class="num">92%</em></li>
    <li><span class="dot"></span>추가: 결정 3곳 점령<em class="num">2/3</em></li>
  </ol>
</section>
<div class="hint panel" hidden>포격할 땅을 누르세요</div>
<div class="hud-bottom">
  <div class="minimap panel"><canvas width="344" height="248"></canvas><div class="view"></div><div class="pips"></div></div>
  <div class="dock panel">
    ${units.map((u) => `<button class="card${u.dim ? ' dim' : ''}">${u.q ? `<span class="q num">${u.q}</span>` : ''}${icon(u.id, 30)}<span class="nm">${u.nm}</span><span class="cost num"><span>${u.c}</span>${u.e ? `<span>◆ ${u.e}</span>` : ''}</span>${u.b ? `<span class="build"><i style="width:${u.b * 100}%"></i></span>` : ''}</button>`).join('')}
  </div>
  <div class="skills panel">
    <button class="skill ready" data-skill="arty">${icon('strike', 26)}<span>포격 융단<small>눌러서 지정</small></span></button>
    <button class="skill">${icon('target', 26)}<span>일제 사격<small class="num">0:14</small></span><svg class="cd" viewBox="0 0 84 112" preserveAspectRatio="none"><rect x="1" y="1" width="82" height="110" fill="none" stroke="rgba(235,229,213,.55)" stroke-width="2" pathLength="100" stroke-dasharray="62 100"/></svg></button>
    <button class="skill">${icon('smoke', 26)}<span>연막<small class="num">0:32</small></span><svg class="cd" viewBox="0 0 84 112" preserveAspectRatio="none"><rect x="1" y="1" width="82" height="110" fill="none" stroke="rgba(235,229,213,.55)" stroke-width="2" pathLength="100" stroke-dasharray="28 100"/></svg></button>
  </div>
</div>`;

// ---------- 사령부 ----------
const ops = [
  { ch: '1장 · 잔해 군단', list: [['궤도 중계탑 탈환', '완료 · 별 3', 'clear'], ['열차 궤도 방어', '완료 · 별 2', 'clear'], ['협곡 돌파', '완료 · 별 3', 'clear'], ['포위망 사수', '완료 · 별 1', 'clear']] },
  { ch: '2장 · 결정 황무지', list: [['결정 평원 교두보', '완료 · 별 2', 'clear'], ['그림자 협곡 구조', '완료 · 별 2', 'clear'], ['모태의 둥지', '다음 작전 · 권장 9레벨', 'next']] },
  { ch: '상시', list: [['끝없는 전선', '최고 기록 14파', '']] },
];
const homeHtml = `
<div class="home-shade"></div>
<div class="home">
  <div class="left">
    <h1 class="wordmark"><span class="k">아스트라<br>개척 전선</span><span class="e">Astra Frontier · 제7개척 방위대</span></h1>
    <div class="cmdr panel">
      <div class="insignia"><img src="./portraits/ironclad.webp" alt=""></div>
      <div><b>아이언클레드</b><div class="meta">공성 기갑 사령관 · 8레벨 · 교리: 포격 전문</div></div>
      <div class="xp"><i></i></div>
    </div>
    <div class="ops">
      ${ops.map((c) => `<div class="chap">${c.ch}</div>${c.list.map(([n, s, k]) => `<button class="op ${k}"><span class="st"></span><span><b>${n}</b></span><em>${s}</em></button>`).join('')}`).join('')}
    </div>
    <div class="actions">
      <button class="cta" data-go="briefing">출격 준비 ${icon('chevron', 20)}</button>
      <button class="ghost">${icon('wrench', 20)}정비</button>
      <button class="ghost">${icon('records', 20)}기록</button>
    </div>
  </div>
  <div class="right"><div class="loc"><b>제7 전진 기지</b>아스트라 Ⅳ 남반구 · 결정 황무지 서쪽 끝</div></div>
</div>`;

// ---------- 브리핑 ----------
const briefHtml = `
<div class="brief-shade"></div>
<div class="tags"></div>
<div class="brief">
  <div><div class="kicker">2장 · 일곱 번째 작전</div><h2>모태의 둥지</h2></div>
  <p class="sum">황무지의 군체는 북동쪽 고원의 둥지 세 곳에서 계속 태어납니다. 남쪽 고개를 지키면서 기갑 부대로 능선을 넘어 둥지를 하나씩 무너뜨리십시오.</p>
  <div class="comms"><h4>출격 전 교신</h4>
    <p><b>하나</b>둥지 주변은 땅이 물러서 차량이 느려집니다.</p>
    <p><b>아이언클레드</b>그럼 포로 먼저 길을 내지. 자주포는 기지에 남긴다.</p>
  </div>
  <div><h4>부관</h4><div class="chips"><button class="chip on">하나 · 통신</button><button class="chip">룩 · 의무</button><button class="chip">벡스 · 폭파</button></div></div>
  <div><h4>교리</h4><div class="chips"><button class="chip on">포격 전문</button><button class="chip">기동 기갑</button></div></div>
  <div><h4>난이도</h4><div class="chips"><button class="chip">쉬움</button><button class="chip on">보통</button><button class="chip">어려움</button></div></div>
  <div class="go"><button class="ghost" data-go="home">돌아가기</button><button class="cta" data-go="battle">출격 ${icon('chevron', 20)}</button></div>
</div>`;

const tagsDef: { p: THREE.Vector3; t: string; k: 'e' | 'a' | 'o'; ic: string }[] = [
  { p: new THREE.Vector3(HIVE.x, 0, HIVE.y), t: '군체 둥지 ①', k: 'e', ic: 'hive' },
  { p: new THREE.Vector3(96, 0, 6), t: '둥지 ② (추정)', k: 'e', ic: 'hive' },
  { p: new THREE.Vector3(36, 0, -86), t: '둥지 ③ (추정)', k: 'e', ic: 'hive' },
  { p: new THREE.Vector3(PLAYER_BASE.x, 0, PLAYER_BASE.y), t: '제7 전진 기지', k: 'a', ic: 'flag' },
  { p: new THREE.Vector3(4, 0, 2), t: '남쪽 고개 — 지켜야 할 길목', k: 'o', ic: 'target' },
  { p: new THREE.Vector3(-46, 0, 0), t: '에테르 결정', k: 'a', ic: 'ether' },
];

async function boot() {
  const app = $('#app');
  app.innerHTML = `
    <div id="stage"></div>
    <div class="layer" id="L-battle">${battleHtml}</div>
    <div class="layer off" id="L-home">${homeHtml}</div>
    <div class="layer off" id="L-briefing">${briefHtml}</div>
    <div class="switch" role="tablist" aria-label="시안 화면 바꾸기"><span>시안</span><button data-go="battle" class="on">전투</button><button data-go="home">사령부</button><button data-go="briefing">브리핑</button></div>
    <div class="fps num"></div>
    <div id="loading"><div class="box"><b>전장 불러오는 중</b><div class="bar"><i></i></div><small>&nbsp;</small></div></div>`;
  const api: SceneApi = await createScene($('#stage'), (k, label) => {
    $('#loading .bar i').style.width = `${k * 100}%`; $('#loading small').textContent = label || ' ';
  });
  const ld = $('#loading'); ld.style.opacity = '0'; setTimeout(() => ld.remove(), 700);

  // 방위 띠
  const ticks = $('.bearing .ticks');
  const names = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  let tickHtml = '';
  for (let d = -90; d <= 90; d += 15) {
    const deg = (d + 360) % 360; const x = 50 + (d / 90) * 50;
    const major = deg % 45 === 0;
    tickHtml += `<i class="tick" style="left:${x}%;height:${major ? 10 : 5}px"></i>`;
    if (major && deg !== 45) tickHtml += `<span class="lab" style="left:${x}%">${names[deg / 45]}</span>`;
  }
  tickHtml += `<div class="threat" style="left:${50 + (52 / 90) * 50}%"><div class="bar"></div><b class="num">0:42</b><span>적 공세 · 북동</span></div>`;
  ticks.innerHTML = tickHtml;

  // 미니맵
  const mm = $<HTMLCanvasElement>('.minimap canvas'); drawTopo(mm);
  const mmEl = $('.minimap'); const view = $('.minimap .view'); const pipsEl = $('.minimap .pips');
  const toMM = (x: number, z: number) => ({ l: (x / W + 0.5) * 100, t: (z / D + 0.5) * 100 });
  setInterval(() => {
    const v = api.view(); const a = toMM(v.x - v.w / 2, v.z - v.h / 2);
    Object.assign(view.style, { left: `${a.l}%`, top: `${a.t}%`, width: `${(v.w / W) * 100}%`, height: `${(v.h / D) * 100}%` });
    pipsEl.innerHTML = api.pips().map((p) => { const q = toMM(p.x, p.z); return `<i class="pip" style="left:${q.l}%;top:${q.t}%;background:${p.ally ? 'var(--ally)' : 'var(--enemy)'}"></i>`; }).join('');
    $('.fps').textContent = `${api.stats().fps} fps`;
  }, 250);
  void mmEl;

  // 포격 지정
  const skill = $('[data-skill="arty"]'); const hint = $('.hint');
  skill.addEventListener('click', () => {
    const on = !skill.classList.contains('armed');
    skill.classList.toggle('armed', on); hint.hidden = !on; api.armArtillery(on);
  });
  api.onArtilleryDone = () => {
    skill.classList.remove('armed', 'ready'); hint.hidden = true;
    skill.querySelector('small')!.textContent = '재장전';
    setTimeout(() => { skill.classList.add('ready'); skill.querySelector('small')!.textContent = '눌러서 지정'; }, 6000);
  };

  // 브리핑 지도 표식
  const tagsEl = $('#L-briefing .tags');
  tagsEl.innerHTML = tagsDef.map((t) => `<div class="tag panel ${t.k}">${icon(t.ic, 16)}${t.t}</div>`).join('');
  const tagEls = [...tagsEl.children] as HTMLElement[];
  const placeTags = () => {
    tagsDef.forEach((t, i) => { t.p.y = heightAt(t.p.x, t.p.z) + 6; const s = api.project(t.p); const panelX = innerWidth - Math.min(440, innerWidth * 0.42);
      const ok = !!s && s.x > 60 && s.x < panelX - 60 && s.y > 80 && s.y < innerHeight - 20;
      tagEls[i].style.visibility = ok ? 'visible' : 'hidden';
      if (s) { tagEls[i].style.left = `${s.x}px`; tagEls[i].style.top = `${s.y}px`; } });
    requestAnimationFrame(placeTags);
  };
  placeTags();

  // 화면 바꾸기
  const go = (m: 'battle' | 'home' | 'briefing') => {
    for (const k of ['battle', 'home', 'briefing']) $(`#L-${k}`).classList.toggle('off', k !== m);
    document.querySelectorAll('.switch button').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.go === m));
    document.body.className = `${m}-mode`;
    api.setMode(m);
  };
  document.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('[data-go]') as HTMLElement | null;
    if (b) go(b.dataset.go as 'battle');
  });
  const start = new URLSearchParams(location.search).get('screen');
  if (start === 'home' || start === 'briefing') go(start);
}

boot().catch((e) => {
  document.body.innerHTML = `<pre style="color:#eee;padding:20px;white-space:pre-wrap">시안을 불러오지 못했습니다.\n${String(e?.stack ?? e)}</pre>`;
});
