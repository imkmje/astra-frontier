/** 판 고르기: 방식과 규칙을 정한다 */
import type { ReactNode } from 'react';
import { GateAbout } from './GateRoom';
import { MAP_IDS, type MapId } from './map';
import { Panel } from './Panel';
import { RULES, RULE_KEYS, type RuleKey } from './modes';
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
export const ANY = { name: '무작위 전장', note: '판을 시작할 때마다 전장 다섯 가운데 하나를 뽑습니다. 바로 앞에 한 전장은 빼고 뽑습니다.' };
/** 바로 앞 전장을 빼고 하나를 뽑는다 */
export const drawMap = (last: MapId | null, r = Math.random()): MapId => { const all = MAP_IDS.filter((m) => m !== last); return all[Math.min(all.length - 1, Math.floor(r * all.length))]; };

/** 가끔만 바꾸는 것(방식, 규칙)만 여기서 정한다. 난이도와 전장은 첫 화면에 바로 있다. start: 「이대로 시작」 단추 */
export function Setup({ way, setWay, rule, setRule, start, onClose }: { way: Way; setWay: (w: Way) => void; rule: RuleKey; setRule: (r: RuleKey) => void; start: ReactNode; onClose: () => void }) {
  const say = (f: () => void) => () => { sfx.ui('select'); f(); };
  return (
    <Panel title="방식과 규칙" width={600} className="ar-setup" main={start} onClose={onClose}>
      <h3 id="su-way">방식</h3>
      <div className="su-row" role="radiogroup" aria-labelledby="su-way">{(Object.keys(WAYS) as Way[]).map((w) => <button key={w} className="one" role="radio" aria-checked={w === way} onClick={say(() => setWay(w))}>{WAYS[w].name}</button>)}</div>
      <p className="su-note">{WAYS[way].note}.</p>
      {way !== 'one' && <GateAbout key={way} day={way === 'today'} />}
      {way === 'one' && <><h3 id="su-rule">규칙</h3>
        <div className="su-row" role="radiogroup" aria-labelledby="su-rule">{RULE_KEYS.map((r) => <button key={r} className="one" role="radio" aria-checked={r === rule} onClick={say(() => setRule(r))}>{RULES[r].name}</button>)}</div>
        <p className="su-note">{RULES[rule].note}.{rule !== 'std' && ' 숙련 점수를 7할만 주고, 도전 과제는 「규칙이 바뀌어도」만 셉니다.'}</p></>}
    </Panel>
  );
}
