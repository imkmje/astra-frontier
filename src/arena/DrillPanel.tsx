/** 연습 판의 도구 상자 */
import { useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { MAX_LEVEL } from './heroes';
import { drillRate, flip, levelUp, richer, toDummies, type DrillSwitch } from './practice';
import { regrade } from './grade';
import type { ArenaState } from './rules';
import { SpoilKit } from './Spoils';
import { AnnalKit } from './AnnalBar';
import { DuskKit } from './DuskBar';

const SWITCHES: Array<[DrillSwitch, string]> = [['free', '스킬 대기 없음'], ['tough', '쓰러지지 않음'], ['fight', '적이 맞서 싸움'], ['mates', '우리 편도 싸움'], ['waves', '병사 나옴']];

/** 한 번 더 눌러야 하는 단추: 처음 누르면 되묻는 말로 바뀌고, 3초 안에 다시 눌러야 실행된다 */
export function Sure({ label, ask, onYes, className }: { label: string; ask: string; onYes: () => void; className: string }) {
  const [on, set] = useState(false);
  useEffect(() => { if (!on) return; const t = window.setTimeout(() => set(false), 3000); return () => clearTimeout(t); }, [on]);
  return <button className={`${className}${on ? ' sure' : ''}`} onClick={() => { if (on) onYes(); else { sfx.ui('select'); set(true); } }}>{on ? ask : label}</button>;
}

export function DrillPanel({ a, onAgain }: { a: ArenaState; onAgain: () => void }) {
  // 낮은 화면에서는 펼친 상자가 조이스틱 자리까지 내려오므로 접어 둔 채 시작한다
  const [open, setOpen] = useState(() => window.innerHeight >= 900), d = a.drill!, h = a.heroes[0], { sum, rate } = drillRate(d), top = h.level >= MAX_LEVEL;
  const act = (f: () => void) => () => { sfx.ui('select'); f(); };
  // 상자가 화면보다 길어 아래가 잘렸으면 밀 수 있다고 알린다
  const box = useRef<HTMLElement>(null), [more, setMore] = useState(false);
  useEffect(() => {
    const el = box.current; if (!el) return; const see = () => setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 8);
    see(); el.addEventListener('scroll', see, { passive: true }); const ro = new ResizeObserver(see); ro.observe(el);
    return () => { el.removeEventListener('scroll', see); ro.disconnect(); };
  }, [open]);
  return (
    <section ref={box} className={`ar-drill${open ? '' : ' shut'}`} aria-label="연습 도구">
      <button className="ar-drill-top" aria-expanded={open} onClick={() => { sfx.ui(open ? 'back' : 'open'); setOpen(!open); }}>연습 도구<span>{open ? '접기' : `초당 피해 ${rate} · 펴기`}</span></button>
      {open && <>
        <dl><div><dt>준 피해</dt><dd>{sum}</dd></div><div><dt>초당 피해</dt><dd>{rate}</dd></div></dl>
        <div className="ar-drill-do">
          <button disabled={top} onClick={act(() => levelUp(a, 'one'))}>레벨 올리기</button>
          <button disabled={top} onClick={act(() => levelUp(a, 'max'))}>최고 레벨</button>
          <button onClick={act(() => richer(a))}>골드 3000</button>
          <button onClick={act(() => toDummies(a))}>허수아비 앞</button>
          <button className="wide" disabled={!h.picks.length} onClick={act(() => regrade(a, h))}>강화 다시 고르기</button>
        </div>
        {SWITCHES.map(([k, name]) => <button key={k} role="switch" aria-checked={d[k]} className="ar-drill-sw" onClick={act(() => flip(a, k))}><span>{name}</span><i /></button>)}
        <SpoilKit a={a} act={act} />
        <DuskKit a={a} act={act} />
        <AnnalKit a={a} act={act} />
        <Sure className="ar-drill-again" label="처음부터 다시" ask="정말 다시 할까요?" onYes={onAgain} />
        {more && <div className="ar-drill-more" aria-hidden="true"><span>밀면 더 있습니다</span></div>}
      </>}
    </section>
  );
}
