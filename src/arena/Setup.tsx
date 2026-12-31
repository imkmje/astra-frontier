/** 판 고르기: 방식과 규칙을 정한다. 고른 것이 보통 판과 무엇이 다른지 한 표로 보여 준다 */
import { coin } from './glue';
import { useState, type ReactNode } from 'react';
import { sfx } from '../audio/sfx';
import { GATES } from './gate';
import { useToday } from './day';
import { bestOf, daySeed, plansOf, type GateBest } from './gates';
import { MAPS, MAP_IDS, type MapId } from './map';
import { RULES, RULE_KEYS, type RuleKey } from './modes';
import { Panel } from './Panel';
import { scene, sceneWide } from './pics';
import { readArenaLogs } from './record';
import { clock } from './words';

/** 한 판 · 관문 돌파 · 오늘의 관문 */
export type Way = 'one' | 'gate' | 'today';
export const WAYS: Record<Way, { name: string; note: string }> = {
  one: { name: '한 판', note: '전장 하나에서 끝까지 겨룹니다' },
  gate: { name: '관문 돌파', note: '짧은 관문 다섯을 이어서 깹니다. 관문마다 이기는 조건과 전장, 적이 다릅니다' },
  today: { name: '오늘의 관문', note: '하루 동안은 몇 번을 해도 같은 관문 다섯이 나옵니다. 날짜는 이 기기를 따릅니다' },
};

/** 고른 전장. any 는 판마다 뽑는다 */
export type MapPick = MapId | 'any';
export const ANY = { name: '무작위 전장', note: '판을 시작할 때마다 전장 다섯 가운데 하나를 뽑습니다. 바로 앞에 한 전장은 빼고 뽑습니다.' };
/** 바로 앞 전장을 빼고 하나를 뽑는다 */
export const drawMap = (last: MapId | null, r = Math.random()): MapId => { const all = MAP_IDS.filter((m) => m !== last); return all[Math.min(all.length - 1, Math.floor(r * all.length))]; };

/** 여러 전장의 풍경을 세로로 길게 잘라 나란히 세운 그림 */
export const Mix = ({ maps = MAP_IDS }: { maps?: readonly MapId[] }) => <span className="pk-mix" aria-hidden="true">{maps.map((m, i) => <img key={i} src={scene(m)} alt="" draggable={false} />)}</span>;

/** 가끔만 바꾸는 것(방식, 규칙)만 여기서 정한다. 난이도와 전장은 첫 화면에 바로 있다. start: 「이대로 시작」 단추 */
export function Setup({ way, setWay, rule, setRule, map, start, onClose }: { way: Way; setWay: (w: Way) => void; rule: RuleKey; setRule: (r: RuleKey) => void; map: MapPick; start: ReactNode; onClose: () => void }) {
  const say = (f: () => void) => () => { sfx.ui('select'); f(); }, day = useToday();
  const pic: Record<Way, ReactNode> = { one: map === 'any' ? <Mix /> : <img src={sceneWide(map)} alt="" draggable={false} />, gate: <img className="door" src={sceneWide('stellar')} alt="" draggable={false} />, today: <Mix maps={plansOf(daySeed(day)).map((p) => p.map)} /> };
  return (
    <Panel title="방식과 규칙" width={680} className="ar-setup" main={start} onClose={onClose}>
      <div className="su-ways" role="radiogroup" aria-label="방식">{(Object.keys(WAYS) as Way[]).map((w) => <button key={w} className="one" role="radio" aria-checked={w === way} onClick={say(() => setWay(w))}>{pic[w]}<b>{WAYS[w].name}</b></button>)}</div>
      <p className="su-note">{WAYS[way].note}.</p>
      {way === 'one' ? <>
        <div className="su-row" role="radiogroup" aria-label="규칙">{RULE_KEYS.map((r) => <button key={r} className="one" role="radio" aria-checked={r === rule} onClick={say(() => setRule(r))}>{RULES[r].name}</button>)}</div>
        <Facts rows={[...ruleRows(rule).filter((r, i) => !i || r[2]), ...(rule === 'std' ? PLAIN : [])]} />
        {rule !== 'std' && <p className="su-note">이 규칙에서는 도전 과제 가운데 「규칙이 바뀌어도」만 셉니다.</p>}
      </> : <GateFacts key={way} day={way === 'today'} />}
    </Panel>
  );
}

/** 정규전에는 '보통과 다른 것'이 없으므로, 걸리는 시간과 나머지 규칙이 무엇인지를 대신 적는다 */
const PLAIN: Array<[string, string, boolean]> = [['걸리는 시간', '12분 안팎', false], ...RULE_KEYS.filter((k) => k !== 'std').map((k): [string, string, boolean] => [RULES[k].name, RULES[k].note, false])];

/** 고른 규칙에서 무엇이 어떻게 되나. 정규전과 다른 줄은 셋째가 참이다 */
export function ruleRows(k: RuleKey): Array<[string, string, boolean]> {
  const r = RULES[k], s = RULES.std, times = (v: number) => (v === 1 ? '보통' : `${v}배`), less = (v: number) => (v === 1 ? '보통' : v === 0.5 ? '절반' : `보통의 ${Math.round(v * 100)}%`);
  return [
    ['이기는 조건', r.kills ? `적 영웅을 먼저 ${r.kills}번 쓰러뜨리기` : '적의 본진 나이트폴 무너뜨리기', r.kills !== s.kills],
    ['시작', `레벨 ${r.level}${r.purse ? `, 골드 ${coin(r.purse)} 더` : ''}`, r.level !== s.level || r.purse !== s.purse],
    ['골드와 경험치', times(r.gold), r.gold !== s.gold], ['스킬 대기 시간', less(r.cd), r.cd !== s.cd], ['다시 나오는 시간', less(r.back), r.back !== s.back],
    ['건물이 받는 피해', less(r.raze) === '보통' || r.raze < 1 ? less(r.raze) : times(r.raze), r.raze !== s.raze], ['병사의 힘', times(r.horde), r.horde !== s.horde], ['숙련 점수', k === 'std' ? '보통' : '보통의 70%', k !== 'std'],
  ];
}

/** 이름과 값의 표. 셋째가 참이면 보통과 다른 것이라 밝게 적는다 */
const Facts = ({ rows }: { rows: Array<[string, string, boolean]> }) => <dl className="su-facts">{rows.map(([k, v, on]) => <div key={k} className={on ? 'on' : ''}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

/** 첫 화면의 오늘의 관문 밑에 적는 오늘의 결과. 아직 하지 않았으면 빈 글 */
export const todayWord = (b: GateBest): string => (!b.runs ? '' : `오늘 ${b.runs}번 도전해 ${b.t !== null ? `다섯을 모두 깼습니다 (${clock(b.t)})` : b.n ? `${b.n}관문까지 깼습니다` : '아직 깬 관문이 없습니다'}`);

/** 관문 돌파와 오늘의 관문: 오늘 나오는 관문, 규칙, 내 기록 */
function GateFacts({ day }: { day: boolean }) {
  const t = useToday(), [logs] = useState(readArenaLogs), b = bestOf(logs, day ? t : undefined);
  return <>
    {day && <ol className="su-gates">{plansOf(daySeed(t)).map((p, i) => <li key={i}><img src={sceneWide(p.map)} alt="" draggable={false} /><b>{GATES[p.kind].name}</b><small>{MAPS[p.map].mission.name}</small></li>)}</ol>}
    <Facts rows={[
      ['걸리는 시간', '관문 하나에 3~5분', false], ['축복', '관문을 깰 때마다 하나를 골라 점점 세집니다', false], ['기회', '한 번은 져도 다시 하고, 두 번 지면 끝납니다', false],
      [day ? '오늘의 최고 기록' : '최고 기록', b.t !== null ? `다섯을 모두 깸, ${clock(b.t)}` : b.n ? `${b.n}관문까지` : '아직 깬 관문이 없습니다', b.n > 0],
      ['도전한 횟수', `${b.runs}번`, b.runs > 0], ...(b.heroes.length ? [['모두 깬 영웅', `${b.heroes.length}명`, true] as [string, string, boolean]] : []),
    ]} />
  </>;
}
