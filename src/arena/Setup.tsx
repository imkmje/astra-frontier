/** 판 고르기: 방식·전장·규칙·난이도를 한 창에서 정한다 */
import { GateAbout } from './GateRoom';
import { MAPS, MAP_IDS, type MapId } from './map';
import { Roads } from './Roads';
import { RULES, RULE_KEYS, type RuleKey } from './modes';
import { LEVELS, type Level } from './rules';
import { sfx } from '../audio/sfx';

/** 한 판 · 관문 돌파 · 오늘의 관문 */
export type Way = 'one' | 'gate' | 'today';
export const WAYS: Record<Way, { name: string; note: string }> = {
  one: { name: '한 판', note: '본진을 두고 겨룹니다. 12분 안팎' },
  gate: { name: '관문 돌파', note: '짧은 관문 다섯을 이어서 깹니다. 관문 하나에 3~5분' },
  today: { name: '오늘의 관문', note: '하루 동안 같은 관문 다섯에 도전합니다' },
};

/** 고른 전장. any 는 판마다 뽑는다 */
export type MapPick = MapId | 'any';
export const ANY = { name: '무작위 전장', note: '판을 시작할 때마다 전장 넷 가운데 하나를 뽑습니다. 바로 앞에 한 전장은 빼고 뽑습니다.' };
/** 바로 앞 전장을 빼고 하나를 뽑는다 */
export const drawMap = (last: MapId | null, r = Math.random()): MapId => { const all = MAP_IDS.filter((m) => m !== last); return all[Math.min(all.length - 1, Math.floor(r * all.length))]; };

export function Setup({ way, setWay, map, setMap, rule, setRule, level, setLevel, onClose }: { way: Way; setWay: (w: Way) => void; map: MapPick; setMap: (m: MapPick) => void; rule: RuleKey; setRule: (r: RuleKey) => void; level: Level; setLevel: (l: Level) => void; onClose: () => void }) {
  const say = (f: () => void) => () => { sfx.ui('select'); f(); };
  return (
    <div className="ar-modal" onClick={onClose}><div className="ar-setup" role="dialog" aria-label="판 고르기" onClick={(e) => e.stopPropagation()}>
      <h2>판 고르기</h2>
      <div className="ar-scroll">
        <h3 id="su-way">방식</h3>
        <div className="ar-opts three" role="radiogroup" aria-labelledby="su-way">{(Object.keys(WAYS) as Way[]).map((w) => <button key={w} role="radio" aria-checked={w === way} onClick={say(() => setWay(w))}><b>{WAYS[w].name}</b><small>{WAYS[w].note}</small></button>)}</div>
        {way !== 'one' && <GateAbout key={way} day={way === 'today'} />}
        {way === 'one' && <><h3 id="su-map">전장</h3>
        <button className="ar-any" role="radio" aria-checked={map === 'any'} aria-labelledby="su-map su-any" onClick={say(() => setMap('any'))}><span aria-hidden>{MAP_IDS.map((m) => <Roads key={m} m={MAPS[m]} />)}</span><b id="su-any">{ANY.name}</b><small>{ANY.note}</small></button>
        <div className="ar-opts four" role="radiogroup" aria-labelledby="su-map">{MAP_IDS.map((m) => <button key={m} role="radio" aria-checked={m === map} onClick={say(() => setMap(m))}><Roads m={MAPS[m]} /><b>{MAPS[m].mission.name}</b><small>{MAPS[m].mission.briefing}</small></button>)}</div>
        <h3 id="su-rule">규칙</h3>
        <div className="ar-opts two" role="radiogroup" aria-labelledby="su-rule">{RULE_KEYS.map((r) => <button key={r} role="radio" aria-checked={r === rule} onClick={say(() => setRule(r))}><b>{RULES[r].name}</b><small>{RULES[r].note}</small></button>)}</div></>}
        <h3 id="su-level">난이도</h3>
        <div className="ar-opts three" role="radiogroup" aria-labelledby="su-level">{(Object.keys(LEVELS) as Level[]).map((l) => <button key={l} role="radio" aria-checked={l === level} onClick={say(() => setLevel(l))}><b>{LEVELS[l].name}</b><small>{LEVELS[l].note}</small></button>)}</div>
        {way === 'one' && rule !== 'std' && <p className="ar-setup-note">특별 규칙 판은 숙련 점수를 7할만 주고, 도전 과제는 「규칙이 바뀌어도」만 셉니다.</p>}
      </div>
      <div className="ar-row"><button className="ar-btn main" onClick={onClose}>정하기</button></div>
    </div></div>
  );
}
