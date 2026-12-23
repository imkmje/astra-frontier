/** 아레나 위키 한 장. 숫자는 모두 src/arena 에서 읽는다 (글로 적은 규칙은 rules.ts·sim.ts 와 같아야 한다) */
import { CLASSES, CLASS_KEYS } from '../../src/arena/classes';
import { HERO_KEYS, HEROES, MAX_LEVEL, UNLOCK, type ArenaHero, type ArenaSkill } from '../../src/arena/heroes';
import { BUILD, ITEMS, SELL, SLOTS, TRAIT_TEXT, itemById, statText, type Item } from '../../src/arena/items';
import { RULES, RULE_KEYS } from '../../src/arena/modes';
import { ARENA_MISSION, BASE_BREAKS, BASE_NAME, BUSHES, CAMPS, CORE_POS, MAP, MAPS, RUIN_GATE, MAP_H, MAP_IDS, MAP_W, TOWER_NAME, TOWER_POS, enterMap, laneY, towerName, type MapId } from '../../src/arena/map';
import { BEASTS, LEVELS, RECALL, XP_RANGE, xpNeed } from '../../src/arena/rules';
import { CORE, CORE_SPLASH, RUSH, TOWERS, TROOPS, WAVE_EVERY, WAVE_FIRST } from '../../src/arena/sim';
import { SIGNALS, SIGNAL_CD, SIGNAL_KEYS } from '../../src/arena/signals';
import { CHALLENGES, STEPS_AT, TIERS } from '../../src/arena/mastery';
import { ARENA_CHANGELOG, ARENA_VERSION } from '../../src/arena/version';
import { DARK, GARDEN, RAIL } from '../../src/arena/ground';
import { BROOD, CLOUD, HUSK } from '../../src/arena/brood';
import { BEYOND, FOLD, LAYER, MARCH, REFUGE, SIEGE, SLIP, TRAP } from '../../src/arena/phase';
import { AIR, CARRIER, CLIMB, COCOON, DEN, DIG, DRONE, KNOT, MOUTH, THREAD, WEB, WORM } from '../../src/arena/links';

const e = (s: string | number) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!).replace(/%(?=[가-힣])/g, '%\u2060');
const LV = [1, 5, MAX_LEVEL], n = (v: number) => String(+v.toFixed(2)), at = (b: number, up: number, l: number) => Math.round(b + up * (l - 1));
const AIM = { self: '제자리', point: '땅 한 곳', dir: '한 방향' }, icon = (i: string) => `<img class="ic" src="icons/${i}.webp" alt="" width="48" height="48" loading="lazy">`;
const table = (head: string[], rows: Array<Array<string | number>>) => `<div class="scroll"><table class="stack"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? '' : ' class="k"'}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

/** 전장 그림: 실제 좌표 그대로. 파랑이 우리 편, 빨강이 적 */
function mapArt(id: MapId): string {
  enterMap(id);
  const road = (r: number) => Array.from({ length: 69 }, (_, i) => `${i ? 'L' : 'M'}${250 + i * 50} ${Math.round(laneY(r, 250 + i * 50))}`).join('');
  const side = (k: 'player' | 'enemy', c: string) => `<g fill="${c}"><path d="M${CORE_POS[k].x} ${CORE_POS[k].y - 92}l70 48v92l-70 48l-70-48v-92z"/>${TOWER_POS[k].map((t) => `<path d="M${t.x} ${t.y - 58}l34 92h-68z"/>`).join('')}</g>
<g class="lb"><text x="${CORE_POS[k].x}" y="${CORE_POS[k].y + 150}">${BASE_NAME[k]}</text></g>`;
  return `<svg class="map" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="${e(MAP.mission.name)} 전장 지도. 왼쪽 끝에 데이브레이크, 오른쪽 끝에 나이트폴이 있고 길 ${['하나가', '둘이', '셋이'][MAP.roads.length - 1]} 둘을 잇는다">
<rect width="${MAP_W}" height="${MAP_H}" fill="${MAP.hues[0]}"/>${MAP.roads.map((_, r) => `<path d="${road(r)}" fill="none" stroke="${MAP.hues[1]}" stroke-width="74" stroke-linecap="round"/>`).join('')}
<g fill="${MAP.hues[2]}">${(ARENA_MISSION.map.terrain.blockers ?? []).map((p) => `<polygon points="${p.map((v) => `${v.x},${v.y}`).join(' ')}"/>`).join('')}</g>
<g fill="${MAP.hues[3]}">${BUSHES.map((b) => `<ellipse cx="${b.x}" cy="${b.y}" rx="${b.rx}" ry="${b.ry}"/>`).join('')}</g>
${RUIN_GATE.y > 60 ? `<g class="lb"><text x="${RUIN_GATE.x}" y="${RUIN_GATE.y - 44}">옛 별문</text></g>` : ''}${side('player', '#7cc0ff')}${side('enemy', '#ff7a5c')}
${CAMPS.map((c) => `<circle cx="${c.pos.x}" cy="${c.pos.y}" r="${c.kind === 'giant' ? 40 : 24}" fill="#ffc94d" stroke="#1d2a2a" stroke-width="8"/>`).join('')}
</svg><ul class="key"><li><svg viewBox="0 0 20 20"><path d="M10 1l8 4.5v9l-8 4.5-8-4.5v-9z" fill="#7cc0ff"/></svg>우리 본진</li><li><svg viewBox="0 0 20 20"><path d="M10 1l8 4.5v9l-8 4.5-8-4.5v-9z" fill="#ff7a5c"/></svg>적의 본진</li><li><svg viewBox="0 0 20 20"><path d="M10 2l7 16H3z" fill="currentColor"/></svg>포탑</li><li><svg viewBox="0 0 20 20"><ellipse cx="10" cy="10" rx="9" ry="5" fill="${MAP.hues[3]}"/></svg>풀숲</li><li><svg viewBox="0 0 20 20"><path d="M2 12l4-7 9 1 3 7-7 4z" fill="${MAP.hues[2]}" stroke="var(--mute)"/></svg>바위 언덕</li><li><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="5" fill="#ffc94d"/></svg>작은 괴수</li><li><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#ffc94d"/></svg>${BEASTS.giant.name}</li></ul>`;
}

const total = (s: ArenaSkill, l: number): number => Math.round(s.dmg * (1 + 0.1 * (l - 1)));
const face = (h: ArenaHero, cls = 'face') => `<a class="${cls}" href="#hero-${h.key}" data-cls="${h.cls}"><img src="portraits/${h.key}.webp" alt="" loading="lazy" width="400" height="500"><b>${e(h.name)}</b><small>${e(CLASSES[h.cls].name)}</small></a>`;
const cell = (k: string, v: string | number) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
const skill = (s: ArenaSkill, i: number) => `<li>${icon(s.icon)}<div><h4>${e(s.name)}${i === 3 ? '<small>궁극기</small>' : ''}</h4><p>${e(s.desc)}</p>
<dl>${cell('열리는 레벨', UNLOCK[i])}${cell('대기', `${s.cd}초`)}${cell('쓰는 법', AIM[s.aim])}${s.aim === 'self' ? '' : cell('거리', s.range)}${cell(s.cone ? '벌어진 각도' : s.aim === 'dir' ? '폭' : '반지름', s.cone ? `좌우 ${s.size}도` : s.size)}${s.dmg ? cell('피해', `${LV.map((l) => total(s, l)).join(' / ')}${s.hits ? ` <small>최대 ${s.hits}번</small>` : ''}`) : ''}</dl></div></li>`.replace('<div><dt>피해', '<div class="dmg"><dt>피해');
const pc = (v: number) => `${Math.round(v * 100)}%`;
/** 그 영웅에게만 있는 규칙. 영웅 문서 안에 둔다 */
const OWN: Partial<Record<string, [string, string[]]>> = {
  loco: ['선로', [`${RAIL.sec}초 동안 남고, 위에 선 우리 편 영웅과 병사가 ${pc(RAIL.speed)} 빨리 걷습니다.`, '적과 괴수에게는 아무 일도 없습니다.', '하나만 둘 수 있어 새로 깔면 옛것은 걷힙니다.']],
  janu: ['두 층', [`빛의 층은 앞에서 싸우며 공격력 +${pc(LAYER.atk)}, 방어력 +${LAYER.armor}입니다. 그늘의 층은 사거리 ${LAYER.range}입니다.`, `두 세계의 행군 ${MARCH.sec}초 동안은 두 층의 이로움을 모두 얻고 공격력이 ${pc(MARCH.atk)} 더 오르며, 평타가 ${pc(MARCH.twin)} 피해로 한 번 더 때립니다.`, `피신은 ${REFUGE.sec}초입니다.`]],
  ironclad: ['공성 모드', [`최대 ${SIEGE.sec}초이고 그동안 걷지 못합니다.`, `사거리 +${pc(SIEGE.range)}, 공격력 +${pc(SIEGE.atk)}, 방어력 +${SIEGE.armor}입니다.`]],
  miro: ['덫과 저편', [`덫은 ${TRAP.max}개까지 ${TRAP.sec}초 동안 남습니다. 놓고 ${TRAP.arm}초 뒤부터 영웅에게만 걸립니다.`, `밟으면 ${TRAP.throw}만큼 끌려가 ${TRAP.daze}초 묶입니다. 적의 덫은 ${TRAP.near} 안으로 다가가야 희미하게 보입니다.`, `저편에 간 적은 ${BEYOND.sec}초 동안 맞지도 때리지도 못합니다. 돌아온 영웅은 최대 체력의 ${pc(BEYOND.share)}만큼 피해를 더 받습니다.`, `접힌 길은 ${FOLD.sec}초 안에 되돌아올 수 있고, 틈새 걸음은 ${SLIP}초마다 찹니다.`]],
  silla: ['신경 실', [`${THREAD.r} 안의 우리 영웅과 저절로 이어집니다. 실 한 가닥마다 이어진 둘이 받는 피해가 ${pc(THREAD.taken)}씩 줄고, 한 영웅이 ${THREAD.max}가닥까지 셈합니다.`, `번개는 ${KNOT.every}초마다 치고, 여러 가닥에 걸쳐 있어도 한 번에 한 번만 다칩니다. 실라와 매듭에서 ${KNOT.near} 안의 적도 맞습니다. 매듭은 ${KNOT.reach} 안에 있어야 실라와 이어집니다.`, `전 군체 동기화 ${KNOT.sync}초 동안은 가닥 수와 상관없이 받는 피해가 ${pc(KNOT.taken)} 줄어듭니다. 실라가 쓰러지면 끝납니다.`, `거미줄에 묶인 ${WEB.root}초 동안은 걷거나 뛰어드는 스킬을 쓰지 못합니다. 공격과 다른 스킬은 쓸 수 있습니다.`, `고치가 받아 내는 피해(레벨 1 / 5 / 10)는 ${[1, 5, 10].map((l) => COCOON.flat + COCOON.up * l).join(' / ')}이고 ${COCOON.sec}초 뒤에 풀립니다.`]],
  seraph: ['하늘의 편대', [`제공권의 센 평타는 쓰고 나서 ${AIR.sec}초 뒤에 다시 찹니다. 그사이 맞으면 ${AIR.sec}초를 처음부터 다시 셉니다.`, `드론은 ${DRONE.every}초마다 한 발씩, 모두 ${DRONE.sec / DRONE.every}발까지 쏩니다. 둘레에 적이 없으면 쏘지 않습니다.`, `급상승은 ${CLIMB.air}초 동안 떠 있습니다.`, `하늘정원은 ${CARRIER.sec}초 동안 폭탄을 ${CARRIER.n}번 떨어뜨립니다. 전투기와 하늘정원은 세라프가 쓰러져도 끝까지 날아갑니다.`]],
  odra: ['굴 입구', [`${MOUTH.max}개까지 ${MOUTH.sec}초 동안 남고, 넷째를 파면 가장 오래된 것이 닫힙니다. 지반 붕락의 큰 입구는 따로 셈하며 ${MOUTH.big}초 동안 남습니다.`, `오드라가 ${DEN.r} 안에 없을 때 적 영웅이 ${MOUTH.shut}초 동안 밟고 서 있으면 닫힙니다. 큰 입구는 밟아도 닫히지 않습니다.`, `땅속에 있는 시간은 지하 갱도 ${DIG.near}초, 입구에서 입구로 건너갈 때 ${DIG.far}초입니다. 건너갈 때는 새 입구를 남기지 않습니다.`, `입구 곁에서 가까운 적 영웅 없이 짧게 누르면 가려는 쪽의 입구로 건너갑니다.`, `굴벌레(레벨 1)는 체력 ${WORM.hp + WORM.hpUp}, 공격력 ${Math.round(WORM.atk + WORM.atkUp)}입니다. 쓰러뜨려도 골드와 경험치는 없습니다.`, '오드라가 쓰러져도 굴 입구는 남습니다.']],
  nox: ['어둠', [`안에 든 적 영웅·병사와 괴수는 사거리가 ${pc(DARK.range)} 줄어듭니다. 포탑과 본진은 줄지 않습니다.`, `어둠 안의 우리 영웅은 ${DARK.near} 안으로 다가온 적과, 사거리 안에 둔 포탑에게만 보입니다.`, '공격하거나 스킬을 쓰면 1.5초 동안 드러납니다.']],
  ruen: ['식물', [`싹 ${GARDEN.stay[0]}초, 덤불 ${GARDEN.stay[1]}초, 나무 ${GARDEN.stay[2]}초를 살고 시듭니다.`, `${GARDEN.max}그루까지 둘 수 있고 넷째를 심으면 맨 먼저 심은 것이 시듭니다.`, `체력(레벨 1)은 ${GARDEN.hp.join(' / ')}이고 적의 병사·포탑·영웅이 때려 부술 수 있습니다. 부숴도 골드와 경험치는 없습니다.`, '밀리거나 묶이지 않고, 괴수는 식물을 건드리지 않습니다.']],
  kecht: ['허물', [`싸우지 않는 미끼입니다. ${HUSK.lure} 안의 적 병사는 허물부터 칩니다. 영웅과 포탑, 본진은 속지 않습니다.`, '괴수는 싸우는 중에 곁에 선 허물을 한 마리가 한 번만 칩니다.', `${HUSK.max}개까지 둘 수 있고(대탈피의 ${HUSK.ult}개는 따로), 길을 막지 않습니다. 부숴도 골드와 경험치는 없습니다.`, `부서지거나 독 껍질로 터지면 반경 ${HUSK.r}에 ${CLOUD.sec}초 동안 독 가루가 남습니다. 시간이 다해 바스러질 때는 독이 없고, 여러 겹에 서 있어도 한 겹만 듭니다.`]],
  vespa: ['빼앗긴 병사와 유충', [`빼앗긴 병사는 ${BROOD.takeSec}초 동안 베스파 편으로 싸우다 사라집니다. 발밑이 분홍빛입니다.`, '골드와 경험치는 빼앗는 순간 한 번만 받고, 그 뒤에는 누가 쓰러뜨려도 아무것도 얻지 못합니다.', `유충은 ${BROOD.sec}초 동안 싸우고, 유충이 준 피해는 베스파의 흡혈에 치지 않습니다.`]],
};
const hero = (h: ArenaHero, i: number, all: ArenaHero[]) => {
  const cut = h.blurb.indexOf('「'), c = CLASSES[h.cls], own = OWN[h.key], prev = all[(i + all.length - 1) % all.length], next = all[(i + 1) % all.length], [name, text] = cut > 0 ? h.blurb.slice(cut + 1).split(/」:?\s*/, 2) : ['', ''];
  return `<article class="hero" id="hero-${h.key}"><div class="step"><a href="#heroes">영웅 모두 보기</a><span><a href="#hero-${prev.key}">이전: ${e(prev.name)}</a><a href="#hero-${next.key}">다음: ${e(next.name)}</a></span></div>
<div class="top"><img src="portraits/${h.key}.webp" alt="${e(h.name)} 초상" loading="lazy" width="400" height="500"><div><h2>${e(h.name)}</h2><p class="sub">${e(c.name)}, ${e(h.role)}</p><p>${e(cut > 0 ? h.blurb.slice(0, cut).trim() : h.blurb)}</p>
<dl class="own">${name ? `<div><dt>${e(name)}</dt><dd>${e(text)}</dd></div>` : ''}<div><dt>${e(c.trait)}</dt><dd>${e(c.desc)} <small>${e(c.name)} 병과 공통</small></dd></div></dl></div></div>
<div class="nums"><div><h3>능력치</h3>${flat(['', ...LV.map((l) => `레벨 ${l}`)], [['체력', ...LV.map((l) => at(h.hp, h.hpUp, l))], ['공격력', ...LV.map((l) => at(h.atk, h.atkUp, l))], ['방어력', ...LV.map((l) => at(h.armor, h.armorUp, l))]])}</div>
<div><h3>움직임과 평타</h3>${flat([], [['이동 속도', h.speed], ['평타 거리', h.range], ['평타 간격', `${n(h.atkCd)}초`], ...(h.lifesteal ? [['흡혈', `준 피해의 ${pc(h.lifesteal)}`]] : []), ...(h.splash ? [['평타 번짐', `둘레 ${h.splash}`]] : [])])}</div></div>
<h3>스킬</h3><ul class="skills">${h.skills.map(skill).join('')}</ul>
${own ? `<h3>${own[0]}</h3><ul class="dots">${own[1].map((t) => `<li>${t}</li>`).join('')}</ul>` : ''}
<h3>추천 아이템 순서</h3><ol class="build">${BUILD[h.key].map((k) => `<li><a href="#item-${k}">${icon(itemById.get(k)!.icon)}<span>${e(itemById.get(k)!.name)}</span></a></li>`).join('')}</ol></article>`;
};
const flat = (head: string[], rows: Array<Array<string | number>>) => table(head, rows).replace(' class="stack"', '').replace(head.length ? '\u0000' : /<thead>.*?<\/thead>/, '');
const item = (i: Item) => `<li id="item-${i.id}">${icon(i.icon)}<div><h4>${e(i.name)}<b>${i.cost}</b></h4><p>${e(statText(i.stats))}</p>${i.trait ? `<p class="tr">${e(TRAIT_TEXT[i.trait])}</p>` : ''}${i.from ? `<p class="from">${i.from.map((f) => `<span><img src="icons/${itemById.get(f)!.icon}.webp" alt="" width="24" height="24" loading="lazy">${e(itemById.get(f)!.name)}</span>`).join('')}</p>` : ''}</div></li>`;
const rules = (t: string, l: string[]) => `<section><h3>${t}</h3><ul class="dots">${l.map((x) => `<li>${x}</li>`).join('')}</ul></section>`;

const CSS = `
:root{color-scheme:light dark;--bg:light-dark(#fff,#0f1219);--ink:light-dark(#1a1e2a,#e8eaf1);--mute:light-dark(#5c6375,#a2a8b8);--line:light-dark(#dfe2ea,#2a2f3d);--soft:light-dark(#f4f5f9,#181c26);--link:light-dark(#8c4210,#ffb765);--band:#151a2c}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}html{scroll-padding-top:72px}[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;overflow-x:clip;word-break:keep-all;overflow-wrap:anywhere}
.w{max-width:1160px;margin:auto;padding:0 max(16px,3vw)}img{display:block;max-width:100%}
a{color:var(--link);text-underline-offset:3px}a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid #ffb347;outline-offset:2px}
header{background:#0d1226 url(keyart.webp) 70% 42%/cover;color:#fff}header .w{min-height:clamp(260px,34vw,400px);display:grid;align-content:center;gap:12px}
h1{font:400 clamp(34px,5vw,52px)/1.08 "Black Han Sans","Noto Sans KR",sans-serif;margin:0;max-width:9em;text-shadow:0 2px 18px #0d1226}header p{margin:0;max-width:24em;text-shadow:0 1px 10px #0d1226}
nav{background:var(--band);position:sticky;top:0;z-index:2}nav .w{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none}nav a{flex:none;color:#d5d9e6;text-decoration:none;font-weight:600;padding:14px 12px 11px;border-bottom:3px solid transparent}nav a:hover{color:#fff}nav a[aria-current]{color:#fff;border-color:#ffb347}
main.w{padding-block:36px 72px}h2{font-size:32px;line-height:1.2;font-weight:800;margin:0 0 8px}h3{font-size:20px;line-height:1.3;font-weight:800;margin:40px 0 12px}h4{font-size:17px;line-height:1.35;margin:0}h4 small{margin-left:8px;color:var(--link);font-weight:600}
p{margin:0 0 10px;max-width:68ch}small{font-size:14px;font-weight:400}.sub{color:var(--mute)}ul,ol{list-style:none;margin:0;padding:0}.dots{display:grid;gap:8px;max-width:76ch}.dots li{padding-left:16px;position:relative}.dots li::before{content:"";position:absolute;left:2px;top:.72em;width:5px;height:5px;border-radius:50%;background:var(--mute)}
.ic{width:48px;height:48px;border-radius:6px;background:#17131a;flex:none}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:15px;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:10px 16px 10px 0;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--mute);font-weight:600;font-size:14px}.k{font-weight:600;white-space:nowrap}
.how{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr));gap:24px 40px}.how b{display:block;font-size:18px;margin-bottom:4px}.how p{margin:0}
.cls{border-top:1px solid var(--line)}.cls>li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:12px 40px;padding:20px 0;border-bottom:1px solid var(--line);align-items:center}.cls h4{font-size:19px}.cls p{margin:2px 0}.mini{display:flex;flex-wrap:wrap;gap:8px}.mini a{width:72px;color:var(--ink);text-decoration:none;text-align:center;font-size:13px;line-height:1.3}.mini img{width:72px;height:72px;object-fit:cover;object-position:50% 18%;border-radius:6px;margin-bottom:4px}.mini b{font-weight:600}.mini small{display:none}.mini a:hover b{text-decoration:underline}
.pick{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 20px}.pick button{font:600 15px/1 "Noto Sans KR",sans-serif;color:var(--ink);background:var(--soft);border:1px solid var(--line);border-radius:6px;min-height:44px;padding:0 16px;cursor:pointer}.pick button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.faces{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:20px 16px}.face{color:var(--ink);text-decoration:none}.face img{width:100%;height:auto;aspect-ratio:4/5;object-fit:cover;border-radius:6px;margin-bottom:8px}.face b{display:block;font-size:17px;line-height:1.3}.face small{color:var(--mute)}.face:hover b{text-decoration:underline}
.step{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 24px;margin-bottom:16px}.step a{display:inline-block;padding:10px 0}.step span{display:flex;gap:24px}
.top{display:grid;grid-template-columns:minmax(0,280px) minmax(0,1fr);gap:20px 36px;align-items:center}.top img{width:100%;height:auto;aspect-ratio:4/5;object-fit:cover;border-radius:6px}.top h2{font-size:40px;margin:0}.own{display:grid;gap:14px;margin:20px 0 0;max-width:62ch}.own dt{font-weight:800}.own dd{margin:0}.own small{color:var(--mute);margin-left:4px}
.nums{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 48px}
.skills{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:32px 48px}.skills li,.items li{display:flex;gap:16px}.skills li>div,.items li>div{flex:1}.skills p{margin:4px 0 12px}.skills dl{margin:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 16px;padding-top:12px;border-top:1px solid var(--line);font-variant-numeric:tabular-nums}.skills dt{color:var(--mute);font-size:13px;line-height:1.3}.skills dd{margin:0;font-weight:600;font-size:15px}
.build{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:16px 8px}.build a{display:grid;justify-items:start;gap:6px;color:var(--ink);text-decoration:none;font-size:14px;line-height:1.3}
.items{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr));gap:28px 40px}.items h4{display:flex;justify-content:space-between;gap:12px}.items h4 b{color:var(--link);font-variant-numeric:tabular-nums}.items p{margin:4px 0;font-size:15px;line-height:1.5}.items .tr{color:var(--mute)}.from{display:flex;flex-wrap:wrap;gap:4px 14px;color:var(--mute)}.from span{display:flex;align-items:center;gap:6px;font-size:14px}.from img{border-radius:3px}
.map{display:block;width:100%;height:auto;border-radius:6px;margin-top:12px}.key{display:flex;flex-wrap:wrap;gap:6px 20px;margin-top:12px;font-size:14px;color:var(--mute)}.key li{display:flex;align-items:center;gap:6px}.key svg{width:18px;height:18px}.lb text{font:600 46px "Noto Sans KR",sans-serif;text-anchor:middle;fill:#fff;paint-order:stroke;stroke:#171219;stroke-width:9px;stroke-linejoin:round}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 56px}
details{border-bottom:1px solid var(--line)}summary{cursor:pointer;display:flex;gap:16px;align-items:baseline;padding:14px 0;font-weight:600;font-size:17px;list-style:none}summary::-webkit-details-marker{display:none}summary b{min-width:4.2em;font-variant-numeric:tabular-nums}summary small{margin-left:auto;color:var(--mute);white-space:nowrap}summary:hover span{text-decoration:underline}.log li{display:grid;grid-template-columns:4.2em minmax(0,1fr);gap:16px;padding:6px 0;max-width:86ch}.log ul{padding:0 0 18px}.log li b{color:var(--mute);font-weight:600;font-size:14px;line-height:1.85}
footer{background:var(--band);color:#d5d9e6;padding:24px 0;font-size:15px}footer a{color:#ffc56b}
@media(max-width:760px){main.w{padding-block:28px 56px}nav .w{padding:0 4px;gap:0;justify-content:space-between}nav a{font-size:15px;padding:14px 6px 11px}h2{font-size:28px}.nums,.skills,.pair{grid-template-columns:minmax(0,1fr)}.cls>li{grid-template-columns:minmax(0,1fr)}.top{grid-template-columns:minmax(0,1fr)}.top img{aspect-ratio:1;object-position:50% 15%}.faces{grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:16px 10px}.lb{display:none}.log li{gap:8px;grid-template-columns:3.4em minmax(0,1fr)}summary{gap:10px}
.dmg{grid-column:1/-1}.mini{display:grid;grid-template-columns:repeat(5,minmax(0,1fr))}.mini a{width:auto}.mini img{width:100%;height:auto;aspect-ratio:1}
.stack thead{display:none}.stack tr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 14px;padding-block:16px;border-bottom:1px solid var(--line)}.stack td{border:0;padding:0;font-weight:600}.stack td::before{content:attr(data-l);display:block;color:var(--mute);font-weight:400;font-size:13px;line-height:1.35}.stack .k{grid-column:1/-1;font-size:17px}.stack .k::before{display:none}.stack .long{grid-column:1/-1;font-weight:400}.stack .long::before{display:none}}`;
/** 탭: 주소의 # 뒤를 보고 그 묶음만 보인다. 스크립트가 없으면 모두 이어 보인다 */
const JS = `{const V=[...document.querySelectorAll('.v')],H=[...document.querySelectorAll('.hero')],list=document.getElementById('list'),N=[...document.querySelectorAll('nav a')];
for(const c of document.querySelectorAll('.stack td')){c.dataset.l=c.closest('table').rows[0].cells[c.cellIndex]?.textContent||'';if(c.textContent.length>16)c.classList.add('long')}
const show=(id,move)=>{const t=document.getElementById(id)||V[0],v=t.closest('.v')||V[0],one=t.classList.contains('hero');for(const x of V)x.hidden=x!==v;for(const h of H)h.hidden=h!==t;list.hidden=one;for(const a of N){const on=a.hash==='#'+v.id;on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');if(on&&move)a.scrollIntoView({block:'nearest',inline:'nearest'})}
if(move){const top=document.querySelector('nav').offsetTop;t===v||one?scrollTo(0,v===V[0]?0:document.querySelector('header').offsetHeight):t.scrollIntoView()}};
const now=()=>decodeURIComponent(location.hash.slice(1));show(now(),!!location.hash);
addEventListener('click',e=>{const a=e.target.closest?.('a[href^="#"]');if(!a)return;e.preventDefault();const id=a.getAttribute('href').slice(1);try{history.pushState(null,'','#'+id)}catch{}show(id,true)});addEventListener('popstate',()=>show(now(),true));
const P=[...document.querySelectorAll('.pick button')];for(const b of P)b.onclick=()=>{for(const q of P)q.setAttribute('aria-pressed',q===b);for(const f of document.querySelectorAll('.faces .face'))f.hidden=!!b.value&&f.dataset.cls!==b.value}}`;

export function render() {
  const heroes = HERO_KEYS.map((k) => HEROES[k]);
  const html = `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><title>포르타 아스트라: 아레나 위키</title>
<meta name="claude:search" content="태블릿 3대3 대전 게임(AOS) 「포르타 아스트라: 아레나」의 위키. 탭을 눌러 영웅별 능력치와 스킬, 아이템 값과 조합, 전장 지도와 괴수, 규칙과 난이도, 숙련도와 도전 과제, 업데이트 기록을 찾아본다. 게임 공략, 영웅 도감, 아이템 표.">
<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@400;600;800&display=swap">
<style>${CSS}</style></head><body>
<header><div class="w"><h1>포르타 아스트라: 아레나 위키</h1><p>사령관들이 3대3으로 겨루는 외전입니다. 정사와는 이어지지 않습니다. 숫자는 모두 ${ARENA_VERSION} 판의 것입니다.</p></div></header>
<nav aria-label="차례"><div class="w"><a href="#start">시작하기</a><a href="#heroes">영웅</a><a href="#items">아이템</a><a href="#maps">전장</a><a href="#rules">규칙</a><a href="#mastery">숙련도</a><a href="#log">업데이트</a></div></nav>
<main class="w">
<section class="v" id="start"><h2>시작하기</h2><div class="how"><div><b>이기는 법</b><p>바깥, 안쪽, 본진 포탑을 차례로 부수고 적의 본진 ${BASE_NAME.enemy}을 무너뜨립니다.</p></div><div><b>강해지는 법</b><p>병사·괴수·적 영웅을 잡아 레벨을 올리고, 모은 골드로 아이템을 삽니다.</p></div><div><b>숨는 법</b><p>풀숲에 들어가면 바로 곁이나 같은 풀숲의 적에게만 보입니다. 공격하면 잠깐 드러납니다.</p></div></div>
<h3>병과</h3><p>영웅마다 싸움에서 맡는 몫이 있고, 병과의 힘은 처음부터 켜져 있습니다.</p><ul class="cls">${CLASS_KEYS.map((k) => { const c = CLASSES[k]; return `<li><div><h4>${e(c.name)}</h4><p class="sub">${e(c.note)}.</p><p><b>${e(c.trait)}</b> ${e(c.desc)}</p></div><div class="mini">${heroes.filter((h) => h.cls === k).map((h) => face(h, '')).join('')}</div></li>`; }).join('')}</ul></section>
<section class="v" id="heroes"><div id="list"><h2>영웅</h2><p>모두 ${heroes.length}명입니다. 초상을 누르면 능력치와 스킬이 나옵니다.</p><div class="pick" role="group" aria-label="병과로 고르기"><button value="" aria-pressed="true">모두</button>${CLASS_KEYS.map((k) => `<button value="${k}" aria-pressed="false">${e(CLASSES[k].name)}</button>`).join('')}</div><div class="faces">${heroes.map((h) => face(h)).join('')}</div>
<p class="sub" style="margin-top:28px">이름과 모습은 본편과 같고, 수치는 대결에 맞춰 새로 정했습니다. 스킬 피해는 레벨 ${LV.join(' / ')}의 값이며, 아이템 없이 방어력을 빼기 전입니다.</p></div>
${heroes.map(hero).join('\n')}</section>
<section class="v" id="items"><h2>아이템</h2><ul class="dots"><li>가방은 ${SLOTS}칸입니다. 본진에 있을 때와 쓰러져 기다릴 때 살 수 있습니다.</li><li>재료를 가지고 있으면 완성품 값에서 그만큼 빠지고, 팔면 값의 ${SELL * 100}%를 돌려받습니다.</li><li>같은 완성품은 하나만, 이동 속도는 가장 빠른 장화 하나만 듣습니다.</li><li>상점의 추천은 상대 구성을 봅니다. 회복하는 상대가 많으면 핏빛 맹세를, 스킬 위주가 많으면 에테르 장막을 앞당겨 권합니다.</li></ul>
<h3>재료</h3><ul class="items">${ITEMS.filter((i) => !i.from).map(item).join('')}</ul><h3>완성품</h3><ul class="items">${ITEMS.filter((i) => i.from).map(item).join('')}</ul></section>
<section class="v" id="maps"><h2>전장</h2><p>모두 ${MAP_IDS.length}곳이고 「판 고르기」에서 고릅니다. 왼쪽이 우리 본진 ${BASE_NAME.player}, 오른쪽이 적의 본진 ${BASE_NAME.enemy}이며 좌우가 거울처럼 같습니다.</p>
${MAP_IDS.map((k) => `<h3>${e(MAPS[k].mission.name)}</h3><p>${e(MAPS[k].mission.briefing)}입니다.${MAPS[k].roads.length > 1 ? ` 병사는 ${MAPS[k].roads.length === 2 ? '두' : '세'} 길로 나뉘어 나옵니다. 한 길의 포탑 둘을 모두 부수면 본진 포탑을 칠 수 있습니다.` : ''}</p>${mapArt(k)}`).join('\n')}
<h3 id="beasts">괴수</h3><p>먼저 건드리지 않으면 덤비지 않습니다. 힘은 마지막 일격을 넣은 영웅이 얻고, 거수의 힘은 살아 있는 우리 편 모두가 얻습니다. 쓰러지면 힘도 사라집니다.</p>${table(['괴수', '잡으면', '이어지는 시간', '처음 나오는 때', '다시 나오기까지', '골드·경험치', '체력'], (Object.keys(BEASTS) as Array<keyof typeof BEASTS>).map((k) => { const b = BEASTS[k]; return [`${b.name}${b.n > 1 ? ` ${b.n}마리` : ''}`, b.buff, `${b.lasts}초`, `${b.first}초`, `${b.again}초`, `${b.gold}·${b.xp}${b.n > 1 ? '씩' : k === 'giant' ? ' (우리 편 모두)' : ''}`, `${b.hp}, 1분마다 +${b.hpMin}`]; }))}
<h3 id="troops">병사와 건물</h3><p>병사는 시작 ${WAVE_FIRST}초 뒤 처음 나오고 ${WAVE_EVERY}초마다 다시 나옵니다. 포탑 보상은 부순 편 영웅 모두가 받습니다. 건물은 남은 체력이 ${BASE_BREAKS.map((b) => `${b * 100}%`).join(', ')} 아래로 떨어질 때마다 한 단계씩 무너집니다.</p>${table(['이름', '체력', '공격력', '공격 간격', '거리', '방어력', '골드·경험치'], [...([['방패병', TROOPS.melee], ['소총병', TROOPS.ranged], ['공성병', TROOPS.siege]] as const).map(([k, t]) => [k, t.hp, t.atk, `${t.cd}초`, t.range, t.armor, `${t.gold}·${t.xp}`]), ...TOWERS.map((t, i) => [TOWER_NAME[i], t.hp, t.atk, `${t.cd}초`, t.range, 40, '130·60']), ['본진', CORE.hp, CORE.atk, `${CORE.cd}초`, CORE.range, 40, '없음']])}</section>
<section class="v" id="rules"><h2>규칙</h2><div class="pair"><div>${rules('레벨과 골드', [`레벨은 ${MAX_LEVEL}까지입니다. 1에서 2로는 경험치 ${xpNeed(1)}, 9에서 10으로는 ${xpNeed(9)}이 듭니다.`, '골드는 가만히 있어도 10초에 16씩 들어옵니다.', `병사 경험치는 ${XP_RANGE} 안에 있는 우리 편이 나눠 갖습니다. 골드는 마지막 일격을 넣은 영웅이 다 받고, 곁에 있던 영웅은 35%를 받습니다.`, '영웅을 쓰러뜨리면 190골드가 바탕이고, 나보다 레벨이 높은 적이면 더, 낮으면 덜 받습니다. 거든 영웅은 절반을 받고, 첫 처치에는 80이 더 붙습니다.'])}${rules('쓰러짐과 귀환', ['쓰러지면 6초에 레벨마다 2.2초와 지난 시간 1분마다 1초(최대 12초)를 더해 기다립니다.', `귀환은 ${RECALL}초 동안 가만히 있어야 합니다. 움직이거나 공격하거나 맞으면 끊깁니다.`, `본진에서는 1초에 체력 13%를 되찾고, 나선 뒤 ${RUSH.sec}초 동안 ${pc(RUSH.k - 1)} 빨리 달립니다.`, '본진 밖에서는 6초 동안 맞지 않으면 1초에 0.8%씩 찹니다.'])}</div>
<div>${rules('포탑과 본진', ['포탑은 같은 영웅을 이어 때릴수록 아파져 최대 2.4배까지 오릅니다. 병사를 앞세우세요.', `본진도 싸웁니다. 포탑보다 멀리 닿는 불덩이가 터지며 반경 ${CORE_SPLASH} 안의 적까지 절반의 피해를 줍니다. 이어 때리면 최대 2배까지 아파집니다.`, '3분이 지나면 건물이 받는 피해가 1분마다 50%씩 늘어납니다.', `${RULES.std.flood / 60}분이 지나면 「균열 범람」으로 양쪽의 맨 앞 건물이 같은 빠르기로 타들어 갑니다.`])}${rules('방어력', ['방어력 100이면 받는 피해가 절반, 50이면 3분의 2가 됩니다.'])}${rules('영웅마다 다른 규칙', [`선로·층·공성 모드·덫·신경 실·굴 입구·어둠·식물·허물처럼 한 영웅에게만 있는 것은 그 영웅 문서에 있습니다: ${heroes.filter((h) => OWN[h.key]).map((h) => `<a href="#hero-${h.key}">${e(h.name)}</a>`).join(', ')}`])}</div></div>
<h3 id="modes">특별 규칙 판</h3><p>「판 고르기」에서 정합니다. 숙련 점수를 7할만 주고, 도전 과제는 「규칙이 바뀌어도」만 셉니다.</p>${table(['규칙', '내용', '시작', '골드', '경험치', '스킬 대기', '되살아나는 시간', '건물이 받는 피해'], RULE_KEYS.map((k) => { const r = RULES[k]; return [r.name, r.note, `레벨 ${r.level}`, `${r.gold}배`, `${r.xp}배`, `${r.cd}배`, `${r.back}배`, `${r.raze}배`]; }))}
<h3 id="levels">난이도</h3><p>적 컴퓨터에게만 듣습니다. 우리 편 컴퓨터는 늘 보통입니다.</p>${table(['난이도', '설명', '생각하는 간격', '바닥 예고를 피할 확률', '적에게 저절로 들어오는 골드', '내가 받는 피해'], Object.values(LEVELS).map((l) => [l.name, l.note, `${l.think}초`, `${l.dodge * 10}%`, pc(l.income), pc(l.dmg)]))}
<h3 id="signals">우리 편 신호</h3><p>동료 초상 옆 단추로 보냅니다. 한 번 보내면 ${SIGNAL_CD}초 뒤에 다시 보낼 수 있습니다. 체력이 낮은 동료는 따르지 않습니다.</p>${table(['신호', '글쇠', '하는 일', '이어지는 시간'], SIGNAL_KEYS.map((k) => { const s = SIGNALS[k]; return [s.name, s.key, `${s.note}.`, `${s.sec}초`]; }))}</section>
<section class="v" id="mastery"><h2>숙련도와 도전 과제</h2><p>판을 마치면 그 영웅의 숙련 점수가 오릅니다. 이기거나, 처치와 도움이 많거나, 난이도가 높으면 더 오릅니다. 힘은 세지지 않습니다.</p>${flat(['이름', '단계', '드는 점수'], TIERS.map((t) => [t.name, `${t.from}단계부터`, `${STEPS_AT[t.from - 1].toLocaleString()}`]))}
<h3>도전 과제 ${CHALLENGES.length}개</h3>${flat(['이름', '이루는 법'], CHALLENGES.map((c) => [c.name, c.note]))}</section>
<section class="v log" id="log"><h2>업데이트</h2>${ARENA_CHANGELOG.map((v, i) => `<details${i ? '' : ' open'}><summary><b>${v.version}</b><span>${e(v.title)}</span><small>${v.date}</small></summary><ul>${v.changes.map((c) => `<li><b>${c.category}</b><span>${e(c.text)}</span></li>`).join('')}</ul></details>`).join('')}</section>
</main>
<footer><div class="w">게임하기: <a href="https://imkmje.github.io/astra-frontier/arena.html">imkmje.github.io/astra-frontier/arena.html</a></div></footer><script>${JS}</script></body></html>`;
  return { html, portraits: heroes.map((h) => h.key as string), icons: [...new Set([...heroes.flatMap((h) => h.skills.map((s) => s.icon)), ...ITEMS.map((i) => i.icon)])], note: `아레나 위키 ${ARENA_VERSION}: 영웅 ${heroes.length}, 아이템 ${ITEMS.length}` };
}
