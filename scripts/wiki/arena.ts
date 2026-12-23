/** 아레나 위키 한 장. 숫자는 모두 src/arena 에서 읽는다 (글로 적은 규칙은 rules.ts·sim.ts 와 같아야 한다) */
import { CLASSES, CLASS_KEYS } from '../../src/arena/classes';
import { HERO_KEYS, HEROES, MAX_LEVEL, UNLOCK, type ArenaHero, type ArenaSkill } from '../../src/arena/heroes';
import { BUILD, ITEMS, SELL, SLOTS, TRAIT_TEXT, itemById, statText, type Item } from '../../src/arena/items';
import { ARENA_MISSION, BASE_BREAKS, BASE_NAME, BUSHES, CAMPS, CORE_POS, MAP, MAPS, RUIN_GATE, MAP_H, MAP_IDS, MAP_W, TOWER_NAME, TOWER_POS, enterMap, laneY, towerName, type MapId } from '../../src/arena/map';
import { BEASTS, LEVELS, RECALL, XP_RANGE, xpNeed } from '../../src/arena/rules';
import { CORE, CORE_SPLASH, RUSH, TOWERS, TROOPS, WAVE_EVERY, WAVE_FIRST } from '../../src/arena/sim';
import { SIGNALS, SIGNAL_CD, SIGNAL_KEYS } from '../../src/arena/signals';
import { CHALLENGES, STEPS_AT, TIERS } from '../../src/arena/mastery';
import { ARENA_CHANGELOG, ARENA_VERSION } from '../../src/arena/version';
import { DARK, GARDEN, RAIL } from '../../src/arena/ground';
import { BROOD, CLOUD, HUSK } from '../../src/arena/brood';
import { BEYOND, FOLD, LAYER, MARCH, REFUGE, SIEGE, SLIP, TRAP } from '../../src/arena/phase';

const e = (s: string | number) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const LV = [1, 5, MAX_LEVEL], n = (v: number) => String(+v.toFixed(2)), at = (b: number, up: number, l: number) => Math.round(b + up * (l - 1));
const AIM = { self: '제자리', point: '땅 한 곳', dir: '한 방향' }, icon = (i: string) => `<img class="ic" src="icons/${i}.webp" alt="" width="56" height="56" loading="lazy">`;
const table = (head: string[], rows: Array<Array<string | number>>) => `<div class="scroll"><table class="stack"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? '' : ' class="k"'}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

/** 전장 그림: 실제 좌표 그대로. 파랑이 우리 편, 빨강이 적 */
function mapArt(id: MapId): string {
  enterMap(id);
  const road = (r: number) => Array.from({ length: 69 }, (_, i) => `${i ? 'L' : 'M'}${250 + i * 50} ${Math.round(laneY(r, 250 + i * 50))}`).join('');
  const side = (k: 'player' | 'enemy', c: string) => `<g fill="${c}"><path d="M${CORE_POS[k].x} ${CORE_POS[k].y - 92}l70 48v92l-70 48l-70-48v-92z"/>${TOWER_POS[k].map((t) => `<path d="M${t.x} ${t.y - 58}l34 92h-68z"/>`).join('')}</g>
<g class="lb"><text x="${CORE_POS[k].x}" y="${CORE_POS[k].y + 136}">${BASE_NAME[k]}</text>${TOWER_POS[k].map((t) => `<text x="${t.x}" y="${t.y + 78}">${towerName(t.tier, t.road)}</text>`).join('')}</g>`;
  return `<svg class="map" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="${e(MAP.mission.name)} 전장 지도. 왼쪽 끝에 데이브레이크, 오른쪽 끝에 나이트폴이 있고 길 ${MAP.roads.length > 1 ? '둘이' : '하나가'} 둘을 잇는다">
<rect width="${MAP_W}" height="${MAP_H}" fill="#4c5a43"/>${MAP.roads.map((_, r) => `<path d="${road(r)}" fill="none" stroke="#8d8062" stroke-width="74" stroke-linecap="round"/>`).join('')}
<g fill="#2f3830">${(ARENA_MISSION.map.terrain.blockers ?? []).map((p) => `<polygon points="${p.map((v) => `${v.x},${v.y}`).join(' ')}"/>`).join('')}</g>
<g fill="#86a35a">${BUSHES.map((b) => `<ellipse cx="${b.x}" cy="${b.y}" rx="${b.rx}" ry="${b.ry}"/>`).join('')}</g><g class="lb dk">${BUSHES.map((b) => `<text x="${b.x}" y="${b.y + 12}">풀숲</text>`).join('')}</g>
${RUIN_GATE.y > 60 ? `<g class="lb"><text x="${RUIN_GATE.x}" y="${RUIN_GATE.y - 44}">옛 별문</text></g>` : ''}${side('player', '#7cc0ff')}${side('enemy', '#ff7a5c')}
${CAMPS.map((c) => `<circle cx="${c.pos.x}" cy="${c.pos.y}" r="${c.kind === 'giant' ? 40 : 24}" fill="#ffe08a" stroke="#1d2a2a" stroke-width="8"/>`).join('')}
<g class="lb">${CAMPS.map((c) => c.kind === 'giant' ? `<text x="${c.pos.x}" y="${c.pos.y + 84}">${BEASTS.giant.name}</text>` : `<text x="${c.pos.x + (c.side === 'player' ? -38 : 38)}" y="${c.pos.y + 12}" style="text-anchor:${c.side === 'player' ? 'end' : 'start'}">${BEASTS[c.kind].name}</text>`).join('')}</g></svg>`;
}

const total = (s: ArenaSkill, l: number): number => Math.round(s.dmg * (1 + 0.1 * (l - 1)));
const skill = (s: ArenaSkill, i: number) => `<li>${icon(s.icon)}<div><h4>${e(s.name)}${i === 3 ? ' <small>궁극기</small>' : ''}</h4><p>${e(s.desc)}</p>
<dl><div><dt>열리는 레벨</dt><dd>${UNLOCK[i]}</dd></div><div><dt>쓰는 법</dt><dd>${AIM[s.aim]}</dd></div><div><dt>대기</dt><dd>${s.cd}초</dd></div>${s.aim === 'self' ? '' : `<div><dt>거리</dt><dd>${s.range}</dd></div>`}<div><dt>${s.cone ? '벌어진 각도' : s.aim === 'dir' ? '폭' : '반지름'}</dt><dd>${s.cone ? `좌우 ${s.size}도` : s.size}</dd></div>
${s.dmg ? `<div><dt>피해 (레벨 ${LV.join(' / ')})</dt><dd>${LV.map((l) => total(s, l)).join(' / ')}${s.hits ? `, 최대 ${s.hits}번` : ''}</dd></div>` : ''}</dl></div></li>`;
const hero = (h: ArenaHero, portrait: string) => `<article class="hero" id="hero-${h.key}" style="--h:${h.color}"><figure><img src="portraits/${portrait}.webp" alt="${e(h.name)} 초상" loading="lazy"></figure><div class="ab"><h3>${e(h.name)} <small>${e(CLASSES[h.cls].name)}, ${e(h.role)}</small></h3><p>${e(h.blurb)}</p>
${table(['능력', ...LV.map((l) => `레벨 ${l}`)], [['체력', ...LV.map((l) => at(h.hp, h.hpUp, l))], ['공격력', ...LV.map((l) => at(h.atk, h.atkUp, l))], ['방어력', ...LV.map((l) => at(h.armor, h.armorUp, l))]]).replace(' class="stack"', '')}
<p class="sub">이동 속도 ${h.speed}, 평타 거리 ${h.range}, 평타 간격 ${n(h.atkCd)}초${h.lifesteal ? `, 준 피해의 ${Math.round(h.lifesteal * 100)}% 회복` : ''}${h.splash ? `, 평타가 둘레 ${h.splash}까지 번짐` : ''}</p>
<h4>추천 아이템 순서</h4><ol class="build">${BUILD[h.key].map((i) => `<li>${icon(itemById.get(i)!.icon)}<span>${e(itemById.get(i)!.name)}</span></li>`).join('')}</ol></div><ul class="skills">${h.skills.map(skill).join('')}</ul></article>`;
const item = (i: Item) => `<li id="item-${i.id}">${icon(i.icon)}<div><h4>${e(i.name)} <b>${i.cost}</b></h4><p>${e(statText(i.stats))}</p>${i.trait ? `<p class="tr">${e(TRAIT_TEXT[i.trait])}</p>` : ''}${i.from ? `<p class="sub">재료: ${i.from.map((f) => e(itemById.get(f)!.name)).join(' + ')}</p>` : ''}</div></li>`;

export function render() {
  const heroes = HERO_KEYS.map((k) => HEROES[k]), face = (h: ArenaHero) => h.key;
  const html = `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><title>포르타 아스트라: 아레나 위키</title>
<meta name="claude:search" content="태블릿 3대3 대전 게임(AOS) 「포르타 아스트라: 아레나」의 위키. 맵 지도, 영웅 능력치와 스킬 피해, 아이템 값과 조합, 괴수와 보상, 레벨·골드·귀환 규칙, 난이도, 업데이트 기록을 한 장에서 읽는다. 게임 공략, 영웅 도감, 아이템 표.">
<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@400;600;800&display=swap">
<style>
:root{color-scheme:light dark;--bg:light-dark(#ffffff,#10131f);--ink:light-dark(#171b2e,#e9ebf5);--mute:light-dark(#5d6379,#a4aac0);--line:light-dark(#dde0ea,#2b3047);--soft:light-dark(#fff0dc,#1a1f33);--dusk:light-dark(#a8501a,#ffb469);--band:#1b2140}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}html{scroll-padding-top:64px}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;overflow-x:clip;word-break:keep-all;overflow-wrap:anywhere}
.w{max-width:1200px;margin:auto;padding:0 max(16px,3vw)}
header{background:#0d1226 url(keyart.webp) 70% 45%/cover;color:#fff6e8;height:min(56vw,620px);min-height:340px}header .w{padding-top:clamp(24px,5vw,64px);display:grid;gap:10px}header h1,header p{max-width:11em;text-shadow:0 2px 14px #0d1226}header p{max-width:30em}
h1,h2{font-family:"Black Han Sans","Noto Sans KR",sans-serif;font-weight:400;line-height:1.1;margin:0}h1{font-size:clamp(32px,5vw,50px)}h2{font-size:34px;margin:56px 0 14px}
header p{margin:0;color:#dfe3f2}.map{display:block;width:100%;height:auto;border-radius:10px;margin-top:16px}
.lb text{font:600 34px "Noto Sans KR",sans-serif;text-anchor:middle;fill:#fff;paint-order:stroke;stroke:#1d1520;stroke-width:9px;stroke-linejoin:round}.lb.dk text{fill:#203015;stroke:none;font-size:28px}
nav{background:var(--band);position:sticky;top:0;z-index:2}nav .w{display:flex;gap:4px;overflow-x:auto}nav a{flex:none;color:#fff6e8;text-decoration:none;font-weight:600;padding:12px;min-height:44px}nav a:hover{text-decoration:underline}
a{color:var(--dusk)}a:focus-visible{outline:3px solid #ffb347;outline-offset:-3px}
h3{font-size:22px;margin:26px 0 8px;line-height:1.25}h4{font-size:17px;margin:0;line-height:1.35}small{color:var(--mute);font-weight:400;font-size:15px}p{margin:6px 0;max-width:68ch}.sub{color:var(--mute);font-size:15px}
ul,ol{list-style:none;margin:0;padding:0}.ic{width:56px;height:56px;border-radius:8px;display:block;background:#17131a;flex:none}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:15px;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:8px 12px 8px 0;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--mute);font-weight:600}.k{font-weight:600}
.win{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:18px 32px;margin-top:28px}.win b{display:block;font-size:19px;line-height:1.35}
.hero{display:grid;grid-template-columns:minmax(0,300px) minmax(0,1fr);gap:20px 32px;padding:28px 0;border-top:1px solid var(--line)}.hero:first-of-type{border:0;padding-top:8px}
figure{margin:0}figure img{width:100%;aspect-ratio:4/5;object-fit:cover;display:block;border-radius:10px;border-bottom:8px solid var(--h)}.ab h3{font-size:30px;margin:0 0 4px;font-weight:800}.ab h4{margin:14px 0 8px}
.build{display:flex;flex-wrap:wrap;gap:12px}.build li{width:76px;text-align:center;font-size:13px;line-height:1.3}.build .ic{margin:0 auto 4px}
.skills{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(440px,100%),1fr));gap:22px 32px}.skills li,.items li{display:flex;gap:14px}.skills p{margin:3px 0 6px}
dl{margin:0;display:flex;flex-wrap:wrap;gap:4px 18px;font-size:14px;font-variant-numeric:tabular-nums}dl div{display:flex;gap:6px}dt{color:var(--mute)}dd{margin:0;font-weight:600}
.items{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(330px,100%),1fr));gap:20px 28px;margin:10px 0 26px}.items p{margin:2px 0}.items h4 b{color:var(--dusk);margin-left:6px}.tr{font-weight:600}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(420px,100%),1fr));gap:8px 40px}.two li{padding:9px 0;border-bottom:1px solid var(--line)}
.soft{background:var(--soft);margin-top:56px;padding:1px 0 44px}.log li{padding:4px 0;max-width:80ch}.log b{color:var(--dusk);margin-right:6px}
footer{background:var(--band);color:#dfe3f2;padding:22px 0;font-size:14px}footer a{color:#ffc56b}
@media(max-width:700px){header{background-position:78% 50%;height:420px}.hero{grid-template-columns:minmax(0,1fr)}figure img{aspect-ratio:1;object-position:50% 20%}.lb text{font-size:52px;stroke-width:12px}.lb.dk{display:none}h2{font-size:28px}.stack thead{display:none}.stack tr{display:grid;padding-block:10px;border-bottom:1px solid var(--line)}.stack td{display:flow-root;border:0;padding:3px 0 3px 8em}.stack td::before{content:attr(data-l);float:left;width:7.5em;margin-left:-8em;color:var(--mute)}}
</style><script>new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])'))c.dataset.l=c.closest('table').rows[0].cells[c.cellIndex]?.textContent||''}).observe(document,{childList:true,subtree:true})</script></head><body>
<header><div class="w"><h1>포르타 아스트라: 아레나 위키</h1><p>「포르타 아스트라」의 사령관들이 3대3으로 겨루는 외전입니다. 정사와는 이어지지 않습니다. 아래 숫자는 모두 ${ARENA_VERSION} 판의 것입니다.</p></div></header>
<nav aria-label="차례"><div class="w"><a href="#map">맵</a><a href="#classes">병과</a><a href="#heroes">영웅</a><a href="#items">아이템</a><a href="#mastery">숙련도</a><a href="#beasts">괴수</a><a href="#troops">병사와 건물</a><a href="#rules">규칙</a><a href="#levels">난이도</a><a href="#log">업데이트 기록</a></div></nav>
<main><div class="w">
<div class="win"><div><b>이기는 법</b>바깥, 안쪽, 본진 포탑을 차례로 부수고 적의 본진 ${BASE_NAME.enemy}을 무너뜨립니다. 20분이 지나면 「균열 범람」으로 양쪽의 맨 앞 건물이 같은 빠르기로 타들어 갑니다.</div><div><b>강해지는 법</b>병사·괴수·적 영웅을 잡아 레벨을 올리고, 골드로 아이템을 삽니다.</div><div><b>숨는 법</b>풀숲에 들어가면 바로 곁이나 같은 풀숲의 적에게만 보입니다. 공격하면 잠깐 드러납니다.</div></div>
<h2 id="map">맵</h2><p>전장은 ${MAP_IDS.length}곳이고 영웅 고르기 화면에서 고릅니다. 왼쪽이 우리 본진 ${BASE_NAME.player}, 오른쪽이 적의 본진 ${BASE_NAME.enemy}입니다. 좌우가 거울처럼 같습니다.</p>
${MAP_IDS.map((k) => `<h3>${e(MAPS[k].mission.name)}</h3><p>${e(MAPS[k].mission.briefing)}입니다.${MAPS[k].roads.length > 1 ? ' 병사는 두 길로 나뉘어 나옵니다. 한 길의 포탑 둘을 모두 부수면 본진 포탑을 칠 수 있습니다.' : ''}</p>${mapArt(k)}`).join('\n')}
<p>본진과 포탑은 남은 체력이 ${BASE_BREAKS.map((b) => `${b * 100}%`).join(', ')} 아래로 떨어질 때마다 모습이 한 단계씩 무너집니다. 본진은 외벽, 탑, 핵 순서로 드러납니다.</p>
<h2 id="classes">병과</h2><p>영웅마다 싸움에서 맡는 몫이 있습니다. 병과의 힘은 배우지 않아도 처음부터 켜져 있습니다. 컴퓨터가 고르는 편은 되도록 세 영웅의 병과가 서로 다릅니다.</p>${table(['병과', '맡는 일', '고유한 힘', '영웅'], CLASS_KEYS.map((k) => { const c = CLASSES[k]; return [c.name, `${c.note}.`, `${c.trait}: ${c.desc}`, HERO_KEYS.filter((q) => HEROES[q].cls === k).map((q) => HEROES[q].name).join(', ')]; }))}
<h2 id="heroes">영웅</h2><p>지금 ${heroes.length}명: ${heroes.map((h) => `<a href="#hero-${h.key}">${e(h.name)}</a>`).join(', ')}. 이름과 모습은 본편과 같고, 수치는 대결에 맞춰 새로 정했습니다. 스킬 피해는 아이템 없이 방어력을 빼기 전 값이며, 레벨마다 10%씩 늘어납니다.</p>
${heroes.map((h) => hero(h, face(h))).join('')}
<h2 id="items">아이템</h2><p>가방은 ${SLOTS}칸입니다. 본진에 있을 때와 쓰러져 기다릴 때 살 수 있고, 재료를 가지고 있으면 완성품 값에서 그만큼 빠집니다. 팔면 값의 ${SELL * 100}%를 돌려받습니다. 같은 완성품은 하나만, 이동 속도는 가장 빠른 장화 하나만 듣습니다.</p>
<h3>재료</h3><ul class="items">${ITEMS.filter((i) => !i.from).map(item).join('')}</ul><h3>완성품</h3><p>상점의 추천은 상대 구성을 봅니다. 회복하는 상대가 많으면 핏빛 맹세를, 스킬 위주가 많으면 에테르 장막을 앞당겨 권합니다.</p><ul class="items">${ITEMS.filter((i) => i.from).map(item).join('')}</ul>
<h2 id="beasts">괴수</h2>${table(['괴수', '잡으면', '이어지는 시간', '처음 나오는 때', '다시 나오기까지', '골드·경험치', '체력'], (Object.keys(BEASTS) as Array<keyof typeof BEASTS>).map((k) => { const b = BEASTS[k]; return [`${b.name}${b.n > 1 ? ` ${b.n}마리` : ''}`, b.buff, `${b.lasts}초`, `${b.first}초`, `${b.again}초`, `${b.gold}·${b.xp}${b.n > 1 ? '씩' : k === 'giant' ? ' (우리 편 모두)' : ''}`, `${b.hp}, 1분마다 +${b.hpMin}`]; }))}
<p class="sub">먼저 건드리지 않으면 덤비지 않습니다. 힘은 마지막 일격을 넣은 영웅이 얻고, 거수의 힘은 살아 있는 우리 편 모두가 얻습니다. 쓰러지면 힘도 사라집니다.</p>
<h2 id="troops">병사와 건물</h2>${table(['이름', '체력', '공격력', '공격 간격', '거리', '방어력', '골드·경험치'], [...([['방패병', TROOPS.melee], ['소총병', TROOPS.ranged], ['공성병', TROOPS.siege]] as const).map(([k, t]) => [k, t.hp, t.atk, `${t.cd}초`, t.range, t.armor, `${t.gold}·${t.xp}`]), ...TOWERS.map((t, i) => [TOWER_NAME[i], t.hp, t.atk, `${t.cd}초`, t.range, 40, '130·60']), ['본진', CORE.hp, CORE.atk, `${CORE.cd}초`, CORE.range, 40, '없음']])}
<p class="sub">병사는 시작 ${WAVE_FIRST}초 뒤 처음 나오고 ${WAVE_EVERY}초마다 다시 나옵니다. 포탑 보상은 부순 편 영웅 모두가 받습니다.</p>
</div>
<div class="soft"><div class="w"><h2 id="rules">규칙</h2><div class="two"><ul><li><b>레벨</b>은 ${MAX_LEVEL}까지입니다. 레벨 1에서 2로는 경험치 ${xpNeed(1)}, 9에서 10으로는 ${xpNeed(9)}이 듭니다.</li><li><b>골드</b>는 가만히 있어도 10초에 16씩 들어옵니다.</li><li><b>병사 경험치</b>는 ${XP_RANGE} 안에 있는 우리 편이 나눠 갖습니다. 골드는 마지막 일격을 넣은 영웅이 다 받고, 곁에 있던 영웅은 35%를 받습니다.</li><li><b>영웅 처치</b>는 190골드가 바탕이고, 나보다 레벨이 높은 적이면 더, 낮으면 덜 받습니다. 거든 영웅은 절반을 받고, 첫 처치에는 80이 더 붙습니다.</li><li><b>쓰러지면</b> 6초에 레벨마다 2.2초와 지난 시간 1분마다 1초(최대 12초)를 더해 기다립니다.</li></ul>
<ul><li><b>귀환</b>은 ${RECALL}초 동안 가만히 있어야 합니다. 움직이거나 공격하거나 맞으면 끊깁니다.</li><li><b>본진</b>에서는 1초에 체력 13%를 되찾고, 나선 뒤 ${RUSH.sec}초 동안 ${Math.round((RUSH.k - 1) * 100)}% 빨리 달립니다. 밖에서는 6초 동안 맞지 않으면 1초에 0.8%씩 찹니다.</li><li><b>포탑</b>은 같은 영웅을 이어 때릴수록 아파져 최대 2.4배까지 오릅니다. 병사를 앞세우세요.</li><li><b>본진</b>도 싸웁니다. 포탑보다 멀리 닿는 불덩이가 터지며 반경 ${CORE_SPLASH} 안의 적까지 절반의 피해를 줍니다. 같은 영웅을 이어 때리면 최대 2배까지 아파집니다.</li><li><b>3분이 지나면</b> 건물이 받는 피해가 1분마다 50%씩 늘어 판이 끝없이 늘어지지 않습니다.</li><li><b>방어력</b> 100이면 받는 피해가 절반입니다. 50이면 3분의 2가 됩니다.</li><li><b>선로</b>(로코)는 ${RAIL.sec}초 동안 남고, 위에 선 우리 편 영웅과 병사가 ${RAIL.speed * 100}% 빨리 걷습니다. 적과 괴수에게는 아무 일도 없습니다. 한 영웅의 선로는 하나뿐이라 새로 깔면 옛것은 걷힙니다.</li><li><b>층</b>(야누): 빛의 층은 앞에서 싸우며 공격력 +${Math.round(LAYER.atk * 100)}%, 방어력 +${LAYER.armor}입니다. 그늘의 층은 사거리 ${LAYER.range}입니다. 두 세계의 행군 ${MARCH.sec}초 동안은 두 층의 이로움을 모두 얻고 공격력이 ${Math.round(MARCH.atk * 100)}% 더 오르며, 평타가 ${Math.round(MARCH.twin * 100)}% 피해로 한 번 더 때립니다. 피신은 ${REFUGE.sec}초입니다.</li><li><b>공성 모드</b>(아이언클레드)는 최대 ${SIEGE.sec}초입니다. 걷지 못하고, 사거리 +${Math.round(SIEGE.range * 100)}%, 공격력 +${Math.round(SIEGE.atk * 100)}%, 방어력 +${SIEGE.armor}입니다.</li><li><b>덫</b>(미로)은 ${TRAP.max}개까지 ${TRAP.sec}초 동안 남습니다. 놓고 ${TRAP.arm}초 뒤부터 영웅에게만 걸리고, 밟으면 ${TRAP.throw}만큼 끌려가 ${TRAP.daze}초 묶입니다. 적의 덫은 ${TRAP.near} 안으로 다가가야 희미하게 보입니다.</li><li><b>저편</b>(미로)에 간 적은 ${BEYOND.sec}초 동안 맞지도 때리지도 못합니다. 돌아온 영웅은 최대 체력의 ${Math.round(BEYOND.share * 100)}%만큼 피해를 더 받습니다. 접힌 길은 ${FOLD.sec}초 안에 되돌아올 수 있고, 틈새 걸음은 ${SLIP}초마다 찹니다.</li><li><b>어둠</b>(녹스) 안에 든 적 영웅·병사와 괴수는 사거리가 ${DARK.range * 100}% 줄어듭니다. 포탑과 본진은 줄지 않습니다. 어둠 안의 우리 영웅은 ${DARK.near} 안으로 다가온 적과, 사거리 안에 둔 포탑에게만 보입니다. 공격하거나 스킬을 쓰면 1.5초 동안 드러납니다.</li><li><b>식물</b>(루엔)은 싹 ${GARDEN.stay[0]}초, 덤불 ${GARDEN.stay[1]}초, 나무 ${GARDEN.stay[2]}초를 살고 시듭니다. 한 영웅이 ${GARDEN.max}그루까지 둘 수 있고 넷째를 심으면 맨 먼저 심은 것이 시듭니다. 체력(레벨 1)은 ${GARDEN.hp.join(' / ')}이고 적의 병사·포탑·영웅이 때려 부술 수 있습니다. 부숴도 골드와 경험치는 없습니다. 밀리거나 묶이지 않고, 괴수는 식물을 건드리지 않습니다.</li><li><b>허물</b>(케흐트)은 싸우지 않는 미끼입니다. ${HUSK.lure} 안의 적 병사는 허물부터 칩니다. 괴수는 싸우는 중에 곁에 선 허물을 한 마리가 한 번만 칩니다. 영웅과 포탑, 본진은 속지 않습니다. 한 영웅이 ${HUSK.max}개까지 둘 수 있고(대탈피의 ${HUSK.ult}개는 따로), 길을 막지 않습니다. 부서지거나 독 껍질로 터지면 반경 ${HUSK.r}에 ${CLOUD.sec}초 동안 독 가루가 남고, 시간이 다해 바스러질 때는 독이 없습니다. 독 가루는 여러 겹에 서 있어도 한 겹만 듭니다. 부숴도 골드와 경험치는 없습니다.</li><li><b>빼앗긴 병사</b>(베스파)는 ${BROOD.takeSec}초 동안 베스파 편으로 싸우다 사라집니다. 골드와 경험치는 빼앗는 순간 베스파 쪽이 처치한 것으로 한 번만 받고, 그 뒤에 누가 쓰러뜨려도 아무것도 얻지 못합니다. 발밑이 분홍빛입니다. 유충은 ${BROOD.sec}초 동안 싸우고, 유충이 준 피해는 베스파의 흡혈에 치지 않습니다.</li></ul></div>
<h3>우리 편 신호</h3><p>동료 초상 옆 단추로 보냅니다. 한 번 보내면 ${SIGNAL_CD}초 뒤에 다시 보낼 수 있습니다. 체력이 낮은 동료는 따르지 않습니다.</p>${table(['신호', '글쇠', '하는 일', '이어지는 시간'], SIGNAL_KEYS.map((k) => { const s = SIGNALS[k]; return [s.name, s.key, `${s.note}.`, `${s.sec}초`]; }))}
<h2 id="mastery">숙련도와 도전 과제</h2><p>판을 마치면 그 영웅의 숙련 점수가 오릅니다. 이기거나, 처치와 도움이 많거나, 난이도가 높으면 더 오릅니다. 힘은 세지지 않습니다.</p>${table(['이름', '단계', '드는 점수'], TIERS.map((t) => [t.name, `${t.from}단계부터`, `${STEPS_AT[t.from - 1].toLocaleString()}`]))}
<h3>도전 과제</h3>${table(['이름', '이루는 법'], CHALLENGES.map((c) => [c.name, c.note]))}
<h2 id="levels">난이도</h2><p>적 컴퓨터에게만 듣습니다. 우리 편 컴퓨터는 늘 보통입니다.</p>${table(['난이도', '설명', '생각하는 간격', '바닥 예고를 피할 확률', '적에게 저절로 들어오는 골드', '내가 받는 피해'], Object.values(LEVELS).map((l) => [l.name, l.note, `${l.think}초`, `${l.dodge * 10}%`, `${Math.round(l.income * 100)}%`, `${l.dmg * 100}%`]))}
</div></div>
<div class="w log"><h2 id="log">업데이트 기록</h2>${ARENA_CHANGELOG.map((v) => `<h3>${v.version} ${e(v.title)} <small>${v.date}</small></h3><ul>${v.changes.map((c) => `<li><b>${c.category}</b>${e(c.text)}</li>`).join('')}</ul>`).join('')}<p>&nbsp;</p></div></main>
<footer><div class="w">게임하기: <a href="https://imkmje.github.io/astra-frontier/arena.html">imkmje.github.io/astra-frontier/arena.html</a></div></footer></body></html>`;
  return { html, portraits: heroes.map(face), icons: [...new Set([...heroes.flatMap((h) => h.skills.map((s) => s.icon)), ...ITEMS.map((i) => i.icon)])], note: `아레나 위키 ${ARENA_VERSION}: 영웅 ${heroes.length}, 아이템 ${ITEMS.length}` };
}
