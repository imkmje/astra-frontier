/** 연습 판의 도구 상자 */
import { useState } from 'react';
import { sfx } from '../audio/sfx';
import { MAX_LEVEL } from './heroes';
import { drillRate, flip, levelUp, richer, toDummies, type DrillSwitch } from './practice';
import type { ArenaState } from './rules';

const SWITCHES: Array<[DrillSwitch, string]> = [['free', '스킬 대기 없음'], ['tough', '쓰러지지 않음'], ['fight', '적이 맞서 싸움'], ['mates', '우리 편도 싸움'], ['waves', '병사 나옴']];

export function DrillPanel({ a, onAgain }: { a: ArenaState; onAgain: () => void }) {
  const [open, setOpen] = useState(true), d = a.drill!, h = a.heroes[0], { sum, rate } = drillRate(d), top = h.level >= MAX_LEVEL;
  const act = (f: () => void) => () => { sfx.ui('select'); f(); };
  return (
    <section className={`ar-drill${open ? '' : ' shut'}`} aria-label="연습 도구">
      <button className="ar-drill-top" aria-expanded={open} onClick={() => { sfx.ui(open ? 'back' : 'open'); setOpen(!open); }}>연습 도구<span aria-hidden>{open ? '접기' : '펴기'}</span></button>
      {open && <>
        <dl><div><dt>준 피해</dt><dd>{sum}</dd></div><div><dt>초당 피해</dt><dd>{rate}</dd></div></dl>
        <div className="ar-drill-do">
          <button disabled={top} onClick={act(() => levelUp(a, 'one'))}>레벨 올리기</button>
          <button disabled={top} onClick={act(() => levelUp(a, 'max'))}>최고 레벨</button>
          <button onClick={act(() => richer(a))}>금화 3000</button>
          <button onClick={act(() => toDummies(a))}>허수아비 앞</button>
        </div>
        {SWITCHES.map(([k, name]) => <button key={k} role="switch" aria-checked={d[k]} className="ar-drill-sw" onClick={act(() => flip(a, k))}><span>{name}</span><i /></button>)}
        <button className="ar-drill-again" onClick={onAgain}>처음부터 다시</button>
      </>}
    </section>
  );
}
