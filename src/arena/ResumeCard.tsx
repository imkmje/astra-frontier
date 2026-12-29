/** 첫 화면의 시작 단추 바로 위: 하던 판과 하던 관문. 잇는 일은 그 아래 큰 단추가 한다. 둘 다 있으면 눌러서 큰 단추가 이을 것을 고른다 */
import { sfx } from '../audio/sfx';
import { Sure } from './DrillPanel';
import { gateTitle } from './GateRoom';
import { cleared, type GateRun } from './gates';
import { HEROES } from './heroes';
import { MAPS } from './map';
import { RULES } from './modes';
import type { Kind } from './picker';
import { face } from './pics';
import type { Found } from './resume';
import { LEVELS } from './rules';

export function Unfinished({ run, climb, back, onPick, onDropRun, onDropClimb }: { run: Found; climb: GateRun | null; /** 큰 단추가 이을 것 */ back: Kind | null; onPick: (k: Kind) => void; onDropRun: () => void; onDropClimb: () => void }) {
  const r = run?.head, two = !!climb && !!run && !run.old, drop = (f: () => void) => () => { sfx.ui('back'); f(); };
  const line = (k: Kind, img: string, name: string, first: string, rest: string) => {
    const body = <><img src={img} alt="" draggable={false} /><span><b>{name}</b><small>{first}<i>{rest}</i></small></span></>;
    return two ? <button className="bk-say" role="radio" aria-checked={back === k} onClick={() => { if (back !== k) sfx.ui('select'); onPick(k); }}>{body}</button> : <div className="bk-say">{body}</div>;
  };
  return (
    <div className={climb && run ? 'bk two' : 'bk'} role={two ? 'radiogroup' : undefined} aria-label="하던 판">
      {climb && <section>{line('gate', face(climb.hero), two ? '하던 관문' : `하던 ${gateTitle(climb)}`, `${HEROES[climb.hero].name}, 관문 ${cleared(climb)}개 깸`, `, ${LEVELS[climb.level].name}${climb.falls ? ', 한 번 짐' : ''}`)}<Sure className="bk-drop" label="그만두기" ask="끝낼까요?" onYes={drop(onDropClimb)} /></section>}
      {r && (run!.old
        ? <section><div className="bk-say"><span><b>하던 판을 이어할 수 없습니다</b><small>게임이 새로워졌습니다</small></span></div><button className="bk-drop" onClick={drop(onDropRun)}>알겠습니다</button></section>
        : <section>{line('one', face(r.hero), '하던 판', `${HEROES[r.hero]?.name ?? ''}, ${Math.floor(r.t / 60) ? `${Math.floor(r.t / 60)}분 ` : ''}${r.t % 60}초`, `, ${r.score[0]} 대 ${r.score[1]}, ${MAPS[r.map].mission.name}, ${r.rule === 'std' ? '' : `${RULES[r.rule].name}, `}${LEVELS[r.level].name}`)}<Sure className="bk-drop" label="버리기" ask="버릴까요?" onYes={drop(onDropRun)} /></section>)}
    </div>
  );
}
