/** 잠시 멈춤 창: 설정과 조작, 내 영웅, 적 알기, 낱말 풀이 */
import { LogMark } from './Records';
import { SyncRow } from './SyncBox';
import { useState, type CSSProperties } from 'react';
import { sfx } from '../audio/sfx';
import { CLASSES, CLASS_KEYS } from './classes';
import { HEROES } from './heroes';
import { lastFoe } from './mystate';
import { FoeBook, HeroPowers, Mark } from './HeroCard';
import { KEY_HELP, mouseAim } from './pc';
import { BEASTS } from './rules';
import { BuySetting, CoachSetting, GradeSetting } from './GradeBits';
import type { ArenaView } from './view';
import { SIGHTS, savedSight, type Sight } from './sight';
import { Sure } from './DrillPanel';
import { sortWords } from './wordorder';
import { Boons } from './GateRoom';
import { clock, WORDS, TOUCH_HELP } from './words';
import { CutSwitch, AimSwitch, Volume } from './Settings';
import { BUFF } from './Hud';

const vars = (o: Record<string, string>) => o as CSSProperties;

/** 컴퓨터 글쇠 안내 */
const Keys = () => <dl className="ar-keys">{KEY_HELP.map(([n, k]) => <div key={n}><dt>{n}</dt><dd>{k}</dd></div>)}</dl>;
const Touches = () => <dl className="ar-keys">{TOUCH_HELP.map(([n, k]) => <div key={n}><dt>{n}</dt><dd>{k}</dd></div>)}</dl>;

const TABS = [['set', '설정과 조작'], ['hero', '내 영웅'], ['foe', '적 알기'], ['words', '낱말 풀이']] as const;

export function Menu({ pc, view, back, onBook, onResume, onAgain, onLeave }: { pc: boolean; /** 전적 창을 연다 */ onBook: () => void; view: ArenaView; /** 되살린 판을 막 열었다 */ back: boolean; onResume: () => void; onAgain: () => void; onLeave: () => void }) {
  const [sight, setSight] = useState<Sight>(savedSight);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('set');
  const [aim, setAim] = useState(mouseAim);
  const h = view.a.heroes[0], d = h.def;
  return (
    <div className="ar-modal"><div className="ar-pause" role="dialog" aria-label="잠시 멈춤" style={vars({ '--hero': d.color })}>
      <h2>{back ? `하던 판을 ${clock(view.a.b.time)}부터 이어 합니다` : '잠시 멈춤'}</h2>
      <div className="ar-tabs" role="tablist">{TABS.map(([k, n]) => <button key={k} role="tab" aria-selected={k === tab} className={k === tab ? 'on' : ''} onClick={() => { sfx.ui('select'); setTab(k); }}>{n}</button>)}</div>
      <div className="ar-pane" role="tabpanel">
        {tab === 'set' && <div className="ar-set">
          <div>
            <div className="ar-sight" role="radiogroup" aria-label="시야"><span>시야</span>{(Object.keys(SIGHTS) as Sight[]).map((s) => <button key={s} role="radio" aria-checked={s === sight} className={s === sight ? 'on' : ''} onClick={() => { sfx.ui('select'); setSight(s); view.setSight(s); }}>{SIGHTS[s].name}</button>)}</div>
            <Volume />
            <GradeSetting h={h} />
            <BuySetting h={h} />
            <CoachSetting />
          </div>
          <div>
            {pc ? <><Keys /><AimSwitch on={aim} set={setAim} /></> : <Touches />}
            <CutSwitch />
          </div>
          <SyncRow />
        </div>}
        {tab === 'hero' && <>
          {view.a.gate && view.a.gate.boons.length > 0 && <><h3>지닌 축복</h3><Boons list={view.a.gate.boons} /></>}
          <HeroPowers d={d} mine={h} />
        </>}
        {tab === 'foe' && <FoeBook a={view.a} first={h.uid === null ? lastFoe(view.a, h) : null} />}
        {tab === 'words' && <>
          <h3>전장의 이름 옆에 뜨는 글자</h3>
          <dl className="ar-words">{sortWords(WORDS, Object.values(HEROES).map((x) => x.name), view.a.heroes.map((x) => x.def.name)).map(([w, t]) => <div key={w}><dt>{w}</dt><dd>{t}</dd></div>)}</dl>
          <h3>병과마다 지닌 힘</h3>
          <dl className="ar-words">{CLASS_KEYS.map((k) => <div key={k}><dt><Mark k={k} size={15} />{CLASSES[k].trait}<small>{CLASSES[k].name}</small></dt><dd>{CLASSES[k].desc}</dd></div>)}</dl>
          <h3>괴수를 쓰러뜨리면 얻는 힘</h3>
          <dl className="ar-words three">{(Object.keys(BUFF) as Array<keyof typeof BUFF>).map((k) => <div key={k}><dt>{BUFF[k].word}<small>{BEASTS[k].name}, {BEASTS[k].lasts}초</small></dt><dd>{BEASTS[k].buff}</dd></div>)}</dl>
        </>}
      </div>
      <div className="ar-row"><button className="ar-btn main" onClick={onResume}>계속하기</button><button className="ar-btn" onClick={onBook}><LogMark size={20} />전적</button>{view.a.gate ? <Sure className="ar-btn" label="이 관문 포기하기" ask="정말 포기할까요? 진 것으로 칩니다" onYes={onAgain} /> : <Sure className="ar-btn" label="처음부터 다시" ask="정말 처음부터 다시 할까요?" onYes={onAgain} />}<Sure className="ar-btn" label="영웅 고르기로 나가기" ask={view.a.drill ? '정말 나갈까요? 이 판은 사라집니다' : '나갈까요? 나중에 이어할 수 있습니다'} onYes={onLeave} /></div>
    </div></div>
  );
}
