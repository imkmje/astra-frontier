/** 첫판 안내 카드: 오른쪽 위에(휴대폰에서는 왼쪽 작은 지도 밑에) 할 일 하나, 그 단추는 화면에서 숨 쉬듯 빛난다. 8초 뒤 제목 한 줄로 줄고, 누르면 다시 펼친다 (hud.css .g-*) */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { CORE, setGuide, type Guide } from './guide';
import type { ArenaView } from './view';

/** 이만큼(ms) 펼쳐 두었다가 제목 한 줄로 줄인다 */
export const FOLD = 8000;
/** 줄여 둔 안내. 상점이나 점수판을 열면 카드가 사라졌다 다시 생기므로, 그때 도로 펼쳐지지 않게 따로 적어 둔다 */
const folded = new WeakMap<Guide, string>();

/** 휴대폰: 펼친 안내를 왼쪽 작은 지도 밑에 둘 만큼 내 영웅이 오른쪽에 서 있나. 본진에서는 화면이 왼쪽 끝이라 영웅이 그 자리에 서므로 가운데로 비킨다. 문턱에서 오락가락하지 않게 넘는 값과 돌아오는 값을 달리한다 */
export const aside = (x: number | null, was: boolean): boolean => x !== null && x > (was ? 330 : 338);

export function GuideCard({ g, pc, view, onOff }: { g: Guide; pc: boolean; view: ArenaView; onOff: () => void }) {
  const s = g.cheer ?? g.now, last = useRef(''), n = CORE.filter((k) => g.did(k)).length;
  const key = g.cheer ? `${g.cheer.id}!` : g.now?.id ?? '';
  useEffect(() => { if (key && key !== last.current) sfx.ui(key.endsWith('!') ? 'confirm' : 'open'); last.current = key; }, [key]);
  const [open, setOpen] = useState(() => folded.get(g) !== key);
  useEffect(() => { setOpen(folded.get(g) !== key); }, [g, key]);
  const fold = (on: boolean) => { if (on) folded.set(g, key); else folded.delete(g); setOpen(!on); };
  useEffect(() => { if (!open || key.endsWith('!')) return; const id = setTimeout(() => { folded.set(g, key); setOpen(false); }, FOLD); return () => clearTimeout(id); }, [open, key, g]);
  // 카드가 놓인 자리를 전장에 알려, 괴수 이름표가 카드 밑으로 들어가지 않게 한다. 스킬 설명이나 조준에 자리를 내준 동안은 없는 셈 친다
  const el = useRef<HTMLElement>(null);
  useLayoutEffect(() => { const c = el.current; view.card = c && getComputedStyle(c).visibility !== 'hidden' ? { x0: c.offsetLeft, y0: c.offsetTop, x1: c.offsetLeft + c.offsetWidth, y1: c.offsetTop + c.offsetHeight } : null; });
  useEffect(() => () => { view.card = null; }, [view]);
  const left = useRef(false); left.current = aside(view.myX, left.current);
  if (!s) return null;
  // 차례는 꼭 해 볼 여섯에만 매긴다. 그때그때 나오는 안내에도 적으면 같은 번호가 되풀이된다
  const count = CORE.includes(s.id) && <small>{Math.min(n + (g.cheer ? 0 : 1), CORE.length)} / {CORE.length}</small>;
  return (
    <section ref={el} key={key} className={`ar-guide${left.current ? '' : ' mid'}${g.cheer ? ' ok' : open ? '' : ' fold'}`} aria-live="polite" aria-label="첫판 안내">
      <h3>{g.cheer ? <span><b>잘했습니다</b>{count}</span> : <button aria-expanded={open} onClick={() => { sfx.ui(open ? 'back' : 'open'); fold(open); }}><b>{s.title}</b>{count}<svg viewBox="0 0 12 8" width="12" height="8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2 2l4 4 4-4" /></svg></button>}</h3>
      {!g.cheer && open && <><p>{s.text(pc)}</p>
        <div><button onClick={() => { sfx.ui('back'); g.skip(); }}>넘기기</button><button onClick={() => { sfx.ui('back'); setGuide(false); onOff(); }}>안내 끄기</button></div></>}
    </section>
  );
}
