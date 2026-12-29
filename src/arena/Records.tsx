/** 전적 창: 요약, 지난 판의 표, 기기 연동. 영웅 고르는 화면, 멈춤 창, 판이 끝난 화면에서 연다 */
import { useState } from 'react';
import type { ArenaLog } from '../engine/types';
import { sfx } from '../audio/sfx';
import { ARENA_REVIEWS, arenaTally, isGateLog } from '../store/arenaRecords';
import { LastDiaryRow, diaryOfLog } from './DiaryCopy';
import { HEROES, type HeroKey } from './heroes';
import { Honors } from './Honors';
import { MAPS, MAP_IDS } from './map';
import { RULES, type RuleKey } from './modes';
import { Show } from './motion';
import { face } from './pics';
import { readArenaLogs } from './record';
import { PastReview } from './ReviewView';
import { LEVELS } from './rules';
import { rate, summaryOf } from './summary';
import { SyncRow } from './SyncBox';
import './records.css';

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
/** 전적에 적힌 작전 이름표 → 전장 이름 */
const mapName = (id: string): string => MAP_IDS.map((k) => MAPS[k].mission).find((m) => m.id === id)?.name ?? '';
const nameOf = (c: string): string => HEROES[c as HeroKey]?.name ?? c;
/** 표 위의 안내. 돌아볼 수 있는 판이 없으면 줄을 누르라고 하지 않는다 */
export const rowHint = (l: ArenaLog[]): string => (l.some((x) => x.v) ? `줄을 누르면 그 판을 돌아봅니다. 최근 ${ARENA_REVIEWS}판까지 남습니다.` : `이 표에는 돌아볼 수 있는 판이 없습니다. 돌아보기는 최근 ${ARENA_REVIEWS}판까지 남습니다.`);
/** 표에 한 번에 보이는 판 수 */
const PAGE = 50;

/** 요약: 승패 한 줄과 최근 열 판. 열 판은 지평선 하나에 걸린 얼굴들이다: 이긴 판은 그 위로 떠 있고 진 판은 그 아래로 졌다 */
function Brief({ logs }: { logs: ArenaLog[] }) {
  const s = summaryOf(logs); if (!s) return null;
  return (
    <section className="rc-sum" aria-label="전적 요약">
      <div><p className="rc-big">{s.n}판 {s.w}승 {s.n - s.w}패</p><p>승률 {rate(s.w, s.n)}%</p><p>한 판에 처치 {s.k.toFixed(1)}, 쓰러짐 {s.d.toFixed(1)}, 도움 {s.s.toFixed(1)}</p></div>
      <figure><ol className="rc-sky">{s.recent.map((l) => <li key={l.at + l.c} className={l.w ? 'win' : 'lose'}><img src={face(l.c)} alt={`${nameOf(l.c)}, ${l.w ? '승리' : '패배'}`} /></li>)}</ol><figcaption>최근 {s.recent.length}판. 선 위는 이긴 판, 아래는 진 판이고 왼쪽이 가장 최근입니다</figcaption></figure>
    </section>
  );
}

/** 써 본 영웅을 많이 쓴 차례로. 누르면 표가 그 영웅만으로 걸러진다 */
function Who({ tally, who, pick }: { tally: ReturnType<typeof arenaTally>; who: string; pick: (c: string) => void }) {
  const list = [...tally].filter(([c]) => c).sort((a, b) => b[1].n - a[1].n || b[1].w - a[1].w);
  const one = (c: string, name: string) => <button key={c} className="one rc-hero" role="radio" aria-checked={who === c} onClick={() => { sfx.ui('select'); pick(c); }}>{c ? <img src={face(c)} alt="" loading="lazy" /> : <span>모두</span>}<small>{name}</small></button>;
  return list.length < 2 ? null : <div className="rc-heroes" role="radiogroup" aria-label="영웅 하나만 보기">{one('', `${tally.get('')!.n}판`)}{list.map(([c, x]) => one(c, `${nameOf(c)} ${x.n}`))}</div>;
}

function Table({ logs, who, pick, onSee }: { logs: ArenaLog[]; who: string; pick: (c: string) => void; onSee: (l: ArenaLog) => void }) {
  const [n, more] = useState(PAGE), all = logs.filter((l) => !isGateLog(l)), list = who ? all.filter((l) => l.c === who) : all, tally = arenaTally(all), one = tally.get(who);
  return (
    <>
      <Who tally={tally} who={who} pick={(c) => { pick(c); more(PAGE); }} />
      <p className="rc-hint">{one && who && <b>{nameOf(who)} {one.n}판 {one.w}승, 승률 {rate(one.w, one.n)}%</b>}<small>{rowHint(list)}</small></p>
      <table className="rc-table">
        <thead><tr><th>영웅</th><th>결과</th><th>처치 / 쓰러짐 / 도움</th><th>레벨</th><th>시간</th><th>전장</th><th>날짜</th><th aria-label="돌아보기" /></tr></thead>
        {/* 줄 어디를 눌러도 열린다. 끝의 단추는 자판과 화면 낭독기를 위한 것이고, 누르면 줄이 함께 받는다 */}
        <tbody>{list.slice(0, n).map((l) => <tr key={l.at + l.c} className={l.v ? 'see' : undefined} onClick={l.v ? () => { sfx.ui('open'); onSee(l); } : undefined}><td><div className="ar-who"><img src={face(l.c)} alt="" loading="lazy" /><span>{nameOf(l.c)}</span></div></td><td className={l.w ? 'win' : 'lose'}>{l.w ? '승리' : '패배'}</td><td>{l.k} / {l.d} / {l.s}</td><td>{l.l}</td><td>{clock(l.t)}</td><td>{mapName(l.m)}<small>{LEVELS[l.g ?? 'normal'].name}{l.r && l.r in RULES ? `, ${RULES[l.r as RuleKey].name}` : ''}</small></td><td>{new Date(l.at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}</td><td>{l.v && <button className="ar-btn low">돌아보기</button>}</td></tr>)}</tbody>
      </table>
      {list.length > n && <button className="ar-btn rc-more" onClick={() => { sfx.ui('select'); more(n + PAGE); }}>지난 판 더 보기 ({list.length - n}판 남음)</button>}
    </>
  );
}

export function Records({ onClose }: { onClose: () => void }) {
  const [logs, setLogs] = useState(readArenaLogs), [past, setPast] = useState<ArenaLog | null>(null), [who, pick] = useState(''), [fresh] = useState(() => () => setLogs(readArenaLogs()));
  // 마지막 판을 돌아볼 수 있으면 판 기록 복사는 그 안에 있다
  const inside = logs.some((l) => l.v && diaryOfLog(l, nameOf(l.c), mapName(l.m)));
  return (
    <>
      <Honors logs={logs} face={face} onClose={onClose} top={<Brief logs={logs} />} table={<Table logs={logs} who={who} pick={pick} onSee={setPast} />} tail={!inside && <LastDiaryRow />} foot={<SyncRow auto onDone={fresh} />} />
      <Show>{past && <PastReview log={past} map={mapName(past.m)} note={clock(past.t)} onClose={() => setPast(null)} />}</Show>
    </>
  );
}
