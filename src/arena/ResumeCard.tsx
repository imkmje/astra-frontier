/** 고르기 화면 위쪽: 하던 판 이어하기 */
import { sfx } from '../audio/sfx';
import { Sure } from './DrillPanel';
import { HEROES } from './heroes';
import { face } from './pics';
import { MAPS } from './map';
import { RULES } from './modes';
import type { Found } from './resume';
import { LEVELS } from './rules';

export function ResumeCard({ run, onGo, onDrop }: { run: NonNullable<Found>; onGo: () => void; onDrop: () => void }) {
  const { head: r, old } = run, name = HEROES[r.hero]?.name ?? '', min = Math.floor(r.t / 60), long = `${min ? `${min}분 ` : ''}${r.t % 60}초`;
  return (
    <section className={`ar-back${old ? ' old' : ''}`} aria-label="하던 판">
      <img src={face(r.hero)} alt="" draggable={false} />
      {old
        ? <p><b>하던 판을 이어할 수 없습니다</b><span>게임이 새로워져 {name}의 {long}짜리 판을 그대로 옮길 수 없습니다.</span></p>
        : <p><b>하던 판이 있습니다</b><span>{name}, {MAPS[r.map].mission.name}, {RULES[r.rule].name}, {LEVELS[r.level].name}</span></p>}
      {!old && <dl><div><dt>지난 시간</dt><dd>{long}</dd></div><div><dt>아군 대 적군</dt><dd>{r.score[0]} 대 {r.score[1]}</dd></div><div><dt>내 처치 / 쓰러짐 / 도움</dt><dd>{r.me.join(' / ')}</dd></div></dl>}
      {old
        ? <button className="ar-btn" onClick={() => { sfx.ui('back'); onDrop(); }}>알겠습니다</button>
        : <><Sure className="ar-btn" label="버리기" ask="정말 버릴까요?" onYes={() => { sfx.ui('back'); onDrop(); }} /><button className="ar-btn main" onClick={onGo}>하던 판 이어하기</button></>}
    </section>
  );
}
