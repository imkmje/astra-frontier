/** 전적 창: 요약, 지난 판의 표, 기기 연동. 영웅 고르는 화면, 멈춤 창, 판이 끝난 화면에서 연다 */
import { useState, type CSSProperties } from 'react';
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
const fill = (p: number) => ({ '--p': p / 100 }) as CSSProperties;
/** 표에 한 번에 보이는 판 수 */
const PAGE = 50;

/** 전적을 여는 단추의 그림: 막대 셋 */
export const LogMark = ({ size = 22 }: { size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M5 20v-6M12 20V4M19 20v-10" /></svg>;

/** who: 골라 본 영웅. 많이 쓴 영웅 셋은 표를 그 영웅만으로 거르는 단추다 */
function Brief({ logs, who, pick }: { logs: ArenaLog[]; who: string; pick: (c: string) => void }) {
  const s = summaryOf(logs); if (!s) return null;
  const all = rate(s.w, s.n), blank = Math.max(0, 10 - s.recent.length);
  return (
    <section className="rc-sum" aria-label="전적 요약">
      <div><p className="rc-big"><b>{s.n}</b>판 <b>{s.w}</b>승 <b>{s.n - s.w}</b>패</p><p className="rc-rate"><em style={fill(all)}><i /></em><b>승률 {all}%</b></p></div>
      <div><h3>최근 {s.recent.length}판 <small>왼쪽이 가장 최근</small></h3><ol className="rc-ten">{s.recent.map((l) => <li key={l.at + l.c} className={l.w ? 'win' : 'lose'}>{l.w ? '승' : '패'}</li>)}{Array.from({ length: blank }, (_, i) => <li key={i} aria-hidden />)}</ol></div>
      <div><h3>한 판 평균</h3><dl>{([['처치', s.k], ['쓰러짐', s.d], ['도움', s.s]] as const).map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v.toFixed(1)}</dd></div>)}</dl></div>
      <div className="rc-top" role="group" aria-label="많이 쓴 영웅만 보기">{s.heroes.map((h) => <button key={h.c} aria-pressed={who === h.c} onClick={() => { sfx.ui('select'); pick(who === h.c ? '' : h.c); }}><img src={face(h.c)} alt="" /><b>{nameOf(h.c)}</b><small>{h.n}판 {h.w}승, {rate(h.w, h.n)}%</small></button>)}</div>
    </section>
  );
}

function Table({ logs, who, pick, onSee }: { logs: ArenaLog[]; who: string; pick: (c: string) => void; onSee: (l: ArenaLog) => void }) {
  const [n, more] = useState(PAGE), all = logs.filter((l) => !isGateLog(l)), list = who ? all.filter((l) => l.c === who) : all, tally = arenaTally(all), one = tally.get(who);
  const played = [...tally.keys()].filter(Boolean).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'ko'));
  return (
    <>
      <div className="rc-sift">
        <label>영웅 <select value={who} onChange={(e) => { sfx.ui('select'); pick(e.target.value); more(PAGE); }}><option value="">모두</option>{played.map((c) => <option key={c} value={c}>{nameOf(c)} ({tally.get(c)!.n}판)</option>)}</select></label>
        {one && who && <><b>{one.n}판 {one.w}승, 승률 {rate(one.w, one.n)}%</b><button className="rc-see" onClick={() => { sfx.ui('back'); pick(''); }}>모두 보기</button></>}
        <small>줄을 누르면 그 판을 돌아봅니다. 돌아보기는 최근 {ARENA_REVIEWS}판만 남습니다.</small>
      </div>
      <table className="rc-table">
        <thead><tr><th>영웅</th><th>결과</th><th>처치 / 쓰러짐 / 도움</th><th>레벨</th><th>시간</th><th>전장</th><th>날짜</th><th aria-label="돌아보기" /></tr></thead>
        {/* 줄 어디를 눌러도 열린다. 끝의 단추는 자판과 화면 낭독기를 위한 것이고, 누르면 줄이 함께 받는다 */}
        <tbody>{list.slice(0, n).map((l) => <tr key={l.at + l.c} className={l.v ? 'see' : undefined} onClick={l.v ? () => { sfx.ui('open'); onSee(l); } : undefined}><td><div className="ar-who"><img src={face(l.c)} alt="" loading="lazy" /><span>{nameOf(l.c)}</span></div></td><td className={l.w ? 'win' : 'lose'}>{l.w ? '승리' : '패배'}</td><td>{l.k} / {l.d} / {l.s}</td><td>{l.l}</td><td>{clock(l.t)}</td><td>{mapName(l.m)}<small>{LEVELS[l.g ?? 'normal'].name}{l.r && l.r in RULES ? `, ${RULES[l.r as RuleKey].name}` : ''}</small></td><td>{new Date(l.at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}</td><td>{l.v && <button className="rc-see">돌아보기</button>}</td></tr>)}</tbody>
      </table>
      {list.length > n && <button className="rc-more" onClick={() => { sfx.ui('select'); more(n + PAGE); }}>지난 판 더 보기 ({list.length - n}판 남음)</button>}
    </>
  );
}

export function Records({ onClose }: { onClose: () => void }) {
  const [logs, setLogs] = useState(readArenaLogs), [past, setPast] = useState<ArenaLog | null>(null), [who, pick] = useState(''), [fresh] = useState(() => () => setLogs(readArenaLogs()));
  // 마지막 판을 돌아볼 수 있으면 판 기록 복사는 그 안에 있다
  const inside = logs.some((l) => l.v && diaryOfLog(l, nameOf(l.c), mapName(l.m)));
  return (
    <>
      <Honors logs={logs} face={face} onClose={onClose} top={<Brief logs={logs} who={who} pick={pick} />} table={<Table logs={logs} who={who} pick={pick} onSee={setPast} />} tail={!inside && <LastDiaryRow />} foot={<SyncRow auto onDone={fresh} />} />
      <Show>{past && <PastReview log={past} map={mapName(past.m)} note={clock(past.t)} onClose={() => setPast(null)} />}</Show>
    </>
  );
}
