/** 숙련도 문양과 막대, 기록 창(전적·숙련도·도전 과제), 판이 끝난 뒤의 얻은 것 */
import { useState, type CSSProperties, type ReactNode } from 'react';
import type { ArenaLog } from '../engine/types';
import { sfx } from '../audio/sfx';
import { HEROES, HERO_KEYS } from './heroes';
import { LastDiaryRow } from './DiaryCopy';
import { GateLogs } from './GateRoom';
import { isGateLog } from '../store/arenaRecords';
import { CHALLENGES, TOP, doneIds, gainOf, masteryOf, type Mastery } from './mastery';

const vars = (v: Record<string, string | number>) => v as CSSProperties;
/** 숙련도 단계 문양 */
export const Badge = ({ m }: { m: Mastery }) => <i className={`ar-badge t${m.step >= 7 ? 3 : m.step >= 5 ? 2 : 1}`} style={vars({ '--tier': m.tier.color })} aria-label={`숙련도 ${m.step}단계 ${m.tier.name}`}>{m.step}</i>;
/** from: 막대가 여기(0~1)서부터 차오른다 */
export const MasteryBar = ({ m, from = 0, children }: { m: Mastery; from?: number; children?: ReactNode }) => (
  <div className="ar-mastery" style={vars({ '--tier': m.tier.color })}><Badge m={m} /><span><b>{m.tier.name}</b><small>{children ?? (m.step >= TOP ? '가장 높은 단계입니다' : `다음 단계까지 ${m.left}`)}</small><em role="img" aria-label={`${Math.round(m.fill * 100)}% 채움`}><i style={vars({ width: `${m.fill * 100}%`, '--from': m.fill ? Math.min(1, from / m.fill) : 0 })} /></em></span></div>
);

const TABS = { logs: '전적', gates: '관문', mastery: '숙련도', deeds: '도전 과제' } as const;
export function Honors({ logs, top, table, foot, face, onClose }: { logs: ArenaLog[]; /** 전적 갈래의 맨 위 */ top: ReactNode; table: ReactNode; /** 닫기 단추의 왼쪽 */ foot: ReactNode; face: (k: string) => string; onClose: () => void }) {
  const [tab, setTab] = useState<keyof typeof TABS>('logs'), done = doneIds(logs);
  const heroes = HERO_KEYS.map((k) => ({ k, m: masteryOf(logs, k), n: logs.filter((l) => l.c === k).length })).sort((a, b) => b.m.points - a.m.points);
  return (
    <div className="ar-modal" onClick={onClose}><div className="ar-result ar-honors" role="dialog" aria-label="기록" onClick={(e) => e.stopPropagation()}>
      <div className="ar-tabs" role="tablist">{(Object.keys(TABS) as Array<keyof typeof TABS>).map((k) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { sfx.ui('select'); setTab(k); }}>{TABS[k]}{k === 'deeds' ? ` ${done.size}/${CHALLENGES.length}` : ''}</button>)}</div>
      <div className="ar-scroll" key={tab}>{/* 갈래를 바꾸면 맨 위부터 보인다 */}
        {tab === 'logs' && top}
        {tab === 'logs' && <LastDiaryRow />}
        {tab === 'logs' && (logs.some((l) => !isGateLog(l)) ? table : <p>{logs.some(isGateLog) ? '끝까지 치른 한 판이 아직 없습니다. 한 판을 마치면 여기에 적힙니다. 관문 돌파의 기록은 위의 「관문」 갈래에 있습니다.' : '아직 끝까지 치른 판이 없습니다. 한 판을 마치면 여기에 적힙니다.'}</p>)}
        {tab === 'gates' && <GateLogs logs={logs} />}
        {tab === 'mastery' && <><p>판을 마칠 때마다 그 영웅의 숙련도가 오릅니다. 이기거나, 처치와 도움이 많거나, 난이도가 높으면 더 오릅니다. 힘은 세지지 않습니다.</p><ul className="ar-ranks">{heroes.map(({ k, m, n }) => <li key={k} className={n ? '' : 'none'}><img src={face(k)} alt="" /><div><strong>{HEROES[k].name}</strong><MasteryBar m={m}>{n ? undefined : '아직 쓰지 않았습니다'}</MasteryBar></div></li>)}</ul></>}
        {tab === 'deeds' && <ul className="ar-deeds">{[...CHALLENGES].sort((a, b) => +done.has(b.id) - +done.has(a.id)).map((c) => { const ok = done.has(c.id), have = Math.min(c.goal, c.have(logs)); return <li key={c.id} className={ok ? 'ok' : ''}><span aria-hidden>{ok ? '✓' : ''}</span><div><strong>{c.name}</strong><small>{c.note}</small></div>{!ok && c.goal > 1 && <b>{have} / {c.goal}</b>}{ok && <b>이룸</b>}</li>; })}</ul>}
      </div>
      <div className="ar-row">{foot}<button className="ar-btn main" onClick={onClose}>닫기</button></div>
    </div></div>
  );
}

/** 판이 끝난 뒤: 오른 숙련도와 새로 이룬 과제 */
export function Gain({ before, log }: { before: ArenaLog[]; log: ArenaLog }) {
  const [g] = useState(() => gainOf(before, log)), up = g.to.step > g.from.step;
  return (
    <div className="ar-gain">
      <MasteryBar m={g.to} from={up ? 0 : g.from.fill}>{`숙련 점수 +${g.got}${up ? `, ${g.to.step}단계가 되었습니다` : g.to.left ? `, 다음 단계까지 ${g.to.left}` : ''}`}</MasteryBar>
      {g.fresh.length > 0 && <ul>{g.fresh.slice(0, 3).map((c) => <li key={c.id}><b>도전 과제</b> {c.name}</li>)}{g.fresh.length > 3 && <li>그 밖에 {g.fresh.length - 3}개</li>}</ul>}
    </div>
  );
}
