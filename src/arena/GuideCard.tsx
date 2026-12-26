/** 첫판 안내 카드: 오른쪽 위에 할 일 하나, 그 단추는 화면에서 숨 쉬듯 빛난다 (arena.css .g-*) */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { sfx } from '../audio/sfx';
import { CORE, setGuide, type Guide } from './guide';
import type { ArenaView } from './view';

export function GuideCard({ g, pc, view, onOff }: { g: Guide; pc: boolean; view: ArenaView; onOff: () => void }) {
  const s = g.cheer ?? g.now, last = useRef(''), n = CORE.filter((k) => g.did(k)).length;
  const key = g.cheer ? `${g.cheer.id}!` : g.now?.id ?? '';
  useEffect(() => { if (key && key !== last.current) sfx.ui(key.endsWith('!') ? 'confirm' : 'open'); last.current = key; }, [key]);
  // 카드가 놓인 자리를 전장에 알려, 괴수 이름표가 카드 밑으로 들어가지 않게 한다
  const el = useRef<HTMLElement>(null);
  useLayoutEffect(() => { const c = el.current; view.card = c ? { x0: c.offsetLeft, y0: c.offsetTop, x1: c.offsetLeft + c.offsetWidth, y1: c.offsetTop + c.offsetHeight } : null; });
  useEffect(() => () => { view.card = null; }, [view]);
  if (!s) return null;
  return (
    <section ref={el} key={key} className={`ar-guide${g.cheer ? ' ok' : ''}`} aria-live="polite" aria-label="첫판 안내">
      <h3>{g.cheer ? '잘했습니다' : s.title}{CORE.includes(s.id) && <small>{Math.min(n + (g.cheer ? 0 : 1), CORE.length)} / {CORE.length}</small>}{/* 차례는 꼭 해 볼 여섯에만 매긴다. 그때그때 나오는 안내에도 적으면 같은 번호가 되풀이된다 */}</h3>
      {!g.cheer && <><p>{s.text(pc)}</p>
        <div><button onClick={() => { sfx.ui('back'); g.skip(); }}>넘기기</button><button onClick={() => { sfx.ui('back'); setGuide(false); onOff(); }}>안내 끄기</button></div></>}
    </section>
  );
}
