/** 첫판 안내 카드: 오른쪽 위에 할 일 하나, 그 단추는 화면에서 숨 쉬듯 빛난다 (arena.css .g-*) */
import { useEffect, useRef } from 'react';
import { sfx } from '../audio/sfx';
import { CORE, setGuide, type Guide } from './guide';

export function GuideCard({ g, pc, onOff }: { g: Guide; pc: boolean; onOff: () => void }) {
  const s = g.cheer ?? g.now, last = useRef(''), n = CORE.filter((k) => g.did(k)).length;
  const key = g.cheer ? `${g.cheer.id}!` : g.now?.id ?? '';
  useEffect(() => { if (key && key !== last.current) sfx.ui(key.endsWith('!') ? 'confirm' : 'open'); last.current = key; }, [key]);
  if (!s) return null;
  return (
    <section key={key} className={`ar-guide${g.cheer ? ' ok' : ''}`} aria-live="polite" aria-label="첫판 안내">
      <h3>{g.cheer ? '잘했습니다' : s.title}<small>{Math.min(n + (g.cheer ? 0 : 1), CORE.length)} / {CORE.length}</small></h3>
      {!g.cheer && <><p>{s.text(pc)}</p>
        <div><button onClick={() => { sfx.ui('back'); g.skip(); }}>넘기기</button><button onClick={() => { sfx.ui('back'); setGuide(false); onOff(); }}>안내 끄기</button></div></>}
    </section>
  );
}
