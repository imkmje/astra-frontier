/** 전적 창: 요약, 지난 판의 표, 기기 연동. 영웅 고르는 화면, 멈춤 창, 판이 끝난 화면에서 연다 */
import { useEffect, useState, type CSSProperties } from 'react';
import type { ArenaLog } from '../engine/types';
import { sfx } from '../audio/sfx';
import { isGateLog } from '../store/arenaRecords';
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

function Brief({ logs }: { logs: ArenaLog[] }) {
  const s = summaryOf(logs); if (!s) return null;
  const all = rate(s.w, s.n), blank = Math.max(0, 10 - s.recent.length);
  return (
    <section className="rc-sum" aria-label="전적 요약">
      <div><h3>모두</h3><p className="rc-big"><b>{s.n}</b>판 <b>{s.w}</b>승 <b>{s.n - s.w}</b>패</p><p className="rc-rate"><em style={fill(all)}><i /></em><b>승률 {all}%</b></p></div>
      <div><h3>최근 {s.recent.length}판 <small>왼쪽이 가장 최근</small></h3><ol className="rc-ten">{s.recent.map((l) => <li key={l.at + l.c} className={l.w ? 'win' : 'lose'}>{l.w ? '승' : '패'}</li>)}{Array.from({ length: blank }, (_, i) => <li key={i} aria-hidden />)}</ol></div>
      <div><h3>한 판 평균</h3><dl>{([['처치', s.k], ['쓰러짐', s.d], ['도움', s.s]] as const).map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v.toFixed(1)}</dd></div>)}</dl></div>
      <ul aria-label="많이 쓴 영웅">{s.heroes.map((h) => <li key={h.c}><img src={face(h.c)} alt="" /><div><p><b>{nameOf(h.c)}</b>{h.n}판 {h.w}승</p><p className="rc-rate"><em style={fill(rate(h.w, h.n))}><i /></em><b>{rate(h.w, h.n)}%</b></p></div></li>)}</ul>
    </section>
  );
}

function Table({ logs, onSee }: { logs: ArenaLog[]; onSee: (l: ArenaLog) => void }) {
  const [n, more] = useState(PAGE), list = logs.filter((l) => !isGateLog(l));
  return (
    <>
      <table className="rc-table">
        <thead><tr><th>영웅</th><th>결과</th><th>처치 / 쓰러짐 / 도움</th><th>레벨</th><th>시간</th><th>전장</th><th>날짜</th><th aria-label="돌아보기" /></tr></thead>
        <tbody>{list.slice(0, n).map((l) => <tr key={l.at + l.c}><td><div className="ar-who"><img src={face(l.c)} alt="" loading="lazy" /><span>{nameOf(l.c)}</span></div></td><td className={l.w ? 'win' : 'lose'}>{l.w ? '승리' : '패배'}</td><td>{l.k} / {l.d} / {l.s}</td><td>{l.l}</td><td>{clock(l.t)}</td><td>{mapName(l.m)}<small>{LEVELS[l.g ?? 'normal'].name}{l.r && l.r in RULES ? `, ${RULES[l.r as RuleKey].name}` : ''}</small></td><td>{new Date(l.at).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}</td><td>{l.v && <button className="rc-see" onClick={() => { sfx.ui('open'); onSee(l); }}>돌아보기</button>}</td></tr>)}</tbody>
      </table>
      {list.length > n && <button className="rc-more" onClick={() => { sfx.ui('select'); more(n + PAGE); }}>지난 판 더 보기 ({list.length - n}판 남음)</button>}
    </>
  );
}

export function Records({ onClose }: { onClose: () => void }) {
  const [logs, setLogs] = useState(readArenaLogs), [past, setPast] = useState<ArenaLog | null>(null), [fresh] = useState(() => () => setLogs(readArenaLogs()));
  const shut = () => { sfx.ui('back'); if (past) setPast(null); else onClose(); };
  // Esc 는 맨 위의 창만 닫는다. 멈춤 창까지 닫혀 판이 다시 흐르지 않게 먼저 받는다
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.code !== 'Escape' || document.querySelector('.sy')) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) shut(); }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); });
  return (
    <>
      <Honors logs={logs} face={face} onClose={shut} top={<Brief logs={logs} />} table={<Table logs={logs} onSee={setPast} />} foot={<SyncRow auto onDone={fresh} />} />
      <Show>{past && <PastReview log={past} note={`${mapName(past.m)}, 걸린 시간 ${clock(past.t)}`} onClose={shut} />}</Show>
    </>
  );
}
