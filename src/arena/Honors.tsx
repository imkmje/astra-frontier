/** 숙련도 문양과 막대, 영웅 과제, 기록 창(전적·숙련도·도전 과제), 판이 끝난 뒤의 얻은 것 */
import { useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ArenaLog } from '../engine/types';
import { sfx } from '../audio/sfx';
import { HEROES, HERO_KEYS } from './heroes';
import { GateLogs } from './GateRoom';
import { Panel } from './Panel';
import { isGateLog } from '../store/arenaRecords';
import { CHALLENGES, TOP, doneIds, gainOf, masteryOf, taskCount, taskRows, type Mastery } from './mastery';

const vars = (v: Record<string, string | number>) => v as CSSProperties;
/** 숙련도: 단계와 이름, 다음 단계까지의 줄. 과제를 모두 이룬 영웅은 이름이 금빛이다. from: 줄이 여기(0~1)서부터 차오른다 */
export const MasteryBar = ({ m, from = 0, children }: { m: Mastery; from?: number; children?: ReactNode }) => (
  <div className={`ar-mastery${m.crown ? ' crown' : ''}`}><b aria-label={`숙련도 ${m.step}단계 ${m.tier.name}${m.crown ? ', 영웅 과제를 모두 이룸' : ''}`}>{m.step}단계 {m.tier.name}</b><small>{children ?? (m.step >= TOP ? '가장 높은 단계입니다' : `다음 단계까지 ${m.left}`)}</small><em role="img" aria-label={`${Math.round(m.fill * 100)}% 채움`}><i style={vars({ width: `${m.fill * 100}%`, '--from': m.fill ? Math.min(1, from / m.fill) : 0 })} /></em></div>
);

/** 「과제 n/4」 단추. 누르면 그 영웅의 과제 넷과 한 만큼이 뜬다. children 을 주면 단추의 속을 그것으로 한다 */
export function HeroTasks({ logs, hero, className = 'ar-tasks', children }: { logs: ArenaLog[]; hero: string; className?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false), rows = taskRows(logs, hero), n = rows.filter((r) => r.ok).length, name = HEROES[hero as keyof typeof HEROES]?.name ?? '';
  if (!rows.length) return null;
  return (
    <>
      <button className={`${className}${n >= rows.length ? ' all' : ''}`} aria-label={`${name}의 영웅 과제, ${rows.length}개 가운데 ${n}개 이룸`} onClick={(e) => { e.stopPropagation(); sfx.ui('open'); setOpen(true); }}>{children ?? <>과제 <b>{n}/{rows.length}</b></>}</button>
      {open && createPortal(
        <Panel title={`${name}의 과제`} note={`${n} / ${rows.length}`} width={520} className="ar-taskbox" onClose={() => setOpen(false)}>
          <p>이 영웅으로 끝까지 치른 정규전만 셉니다. 넷을 모두 이루면 숙련도 이름이 금빛이 됩니다. 힘은 세지지 않습니다.</p>
          <ul className="ar-deeds">{rows.map((r) => <li key={r.task.id} className={r.ok ? 'ok' : ''}><div><strong>{r.task.name}</strong><small>{r.task.note}</small></div><b>{r.ok ? '이룸' : taskCount(r)}</b></li>)}</ul>
        </Panel>, document.body)}
    </>
  );
}

/** 아직 한 판도 치르지 않은 사람에게 보이는, 첫 판에도 이룰 수 있는 것 */
export const FIRST_DEEDS = ['first', 'giant', 'double', 'full'];
const TABS = { logs: '지난 판', gates: '관문', mastery: '숙련도', deeds: '도전 과제' } as const;
export function Honors({ logs, top, table, tail, foot, face, onClose }: { logs: ArenaLog[]; /** 「지난 판」 갈래의 맨 위 */ top: ReactNode; table: ReactNode; /** 표가 비어도 그 아래에 둘 것 */ tail: ReactNode; /** 닫기 단추의 왼쪽 */ foot: ReactNode; face: (k: string) => string; onClose: () => void }) {
  const [tab, setTab] = useState<keyof typeof TABS>('logs'), done = doneIds(logs);
  const heroes = HERO_KEYS.map((k) => ({ k, m: masteryOf(logs, k), n: logs.filter((l) => l.c === k).length })).sort((a, b) => b.m.points - a.m.points);
  const deeds = (list: readonly (typeof CHALLENGES)[number][]) => <ul className="ar-deeds">{list.map((c) => { const ok = done.has(c.id), have = Math.min(c.goal, c.have(logs)); return <li key={c.id} className={ok ? 'ok' : ''}><div><strong>{c.name}</strong><small>{c.note}</small></div>{!ok && c.goal > 1 && <b>{have} / {c.goal}</b>}</li>; })}</ul>;
  return (
    <Panel title="전적" width={860} className="ar-result ar-honors" side={foot} onClose={onClose} top={
      <div className="ar-tabs" role="tablist">{(Object.keys(TABS) as Array<keyof typeof TABS>).map((k) => <button key={k} role="tab" aria-selected={tab === k} className="one" onClick={() => { sfx.ui('select'); setTab(k); }}>{TABS[k]}{k === 'deeds' ? ` ${done.size}/${CHALLENGES.length}` : ''}</button>)}</div>}>
      <div className="ar-scroll" key={tab}>{/* 갈래를 바꾸면 맨 위부터 보인다 */}
        {tab === 'logs' && top}
        {tab === 'logs' && (logs.some((l) => !isGateLog(l)) ? table : <p className="rc-none">{logs.some(isGateLog) ? '끝까지 치른 한 판이 아직 없습니다. 한 판을 마치면 여기에 적힙니다. 관문 돌파의 기록은 위의 「관문」 갈래에 있습니다.' : '아직 끝까지 치른 판이 없습니다. 한 판을 마치면 여기에 적힙니다.'}</p>)}
        {tab === 'logs' && !logs.length && <section className="rc-try"><h3>첫 판에 노려 볼 도전 과제</h3>{deeds(CHALLENGES.filter((c) => FIRST_DEEDS.includes(c.id)))}</section>}
        {tab === 'logs' && tail}
        {tab === 'gates' && <GateLogs logs={logs} />}
        {tab === 'mastery' && <>
          <p>판을 마칠 때마다 그 영웅의 숙련도가 오릅니다. 이기거나, 처치와 도움이 많거나, 난이도가 높으면 더 오릅니다. 과제 넷을 모두 이루면 숙련도 이름이 금빛이 됩니다. 힘은 세지지 않습니다.</p>
          {heroes.some((h) => h.n) && <ul className="ar-ranks">{heroes.filter((h) => h.n).map(({ k, m }) => <li key={k}><img src={face(k)} alt="" /><div><strong>{HEROES[k].name}<HeroTasks logs={logs} hero={k} /></strong><MasteryBar m={m} /></div></li>)}</ul>}
          {heroes.some((h) => !h.n) && <><h3>아직 쓰지 않은 영웅 <small>누르면 그 영웅의 과제가 나옵니다</small></h3><div className="ar-idle">{heroes.filter((h) => !h.n).map(({ k }) => <HeroTasks key={k} logs={logs} hero={k} className=""><img src={face(k)} alt="" loading="lazy" /><small>{HEROES[k].name}</small></HeroTasks>)}</div></>}
        </>}
        {tab === 'deeds' && ([['이룬 것', CHALLENGES.filter((c) => done.has(c.id))], ['아직 이루지 못한 것', CHALLENGES.filter((c) => !done.has(c.id))]] as const).map(([name, list]) => list.length > 0 && <section key={name}><h3>{name}</h3>{deeds(list)}</section>)}
      </div>
    </Panel>
  );
}

/** 판이 끝난 뒤: 오른 숙련도와 새로 이룬 과제 */
export function Gain({ before, log }: { before: ArenaLog[]; log: ArenaLog }) {
  const [g] = useState(() => gainOf(before, log)), up = g.to.step > g.from.step, crown = !!g.to.crown && !g.from.crown;
  return (
    <div className="ar-gain">
      <MasteryBar m={g.to} from={up ? 0 : g.from.fill}>{`숙련 점수 +${g.got}${up ? `, ${g.to.step}단계가 되었습니다` : g.to.left ? `, 다음 단계까지 ${g.to.left}` : ''}`}</MasteryBar>
      {g.tasks.length > 0 && <p><b>이룬 영웅 과제</b> {g.tasks.map((c) => c.name).join(', ')}{crown ? '. 넷을 모두 이루어 숙련도 이름이 금빛이 됩니다' : ''}</p>}
      {g.fresh.length > 0 && <p><b>이룬 도전 과제</b> {g.fresh.slice(0, 3).map((c) => c.name).join(', ')}{g.fresh.length > 3 ? `, 그 밖에 ${g.fresh.length - 3}개` : ''}</p>}
    </div>
  );
}
