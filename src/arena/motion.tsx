/** 화면의 작은 움직임: 창이 사라질 때, 숫자가 바뀔 때, 결과의 숫자가 차오를 때. 「움직임 줄이기」를 켠 기기에서는 곧바로 바뀐다 */
import { createContext, useEffect, useRef, useState, type ReactNode } from 'react';
import './motion.css';

export const calm = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 이미 닫혀 흐려지는 중인가. 그런 창은 Esc 를 받지 않는다 (받으면 다음 창을 여닫는 Esc 가 헛눌린다) */
export const Leaving = createContext(false);
/** 안의 것이 없어지면 잠깐 남겨 두고 흐려지게 한다. 사라지는 동안에는 손가락과 마우스가 그대로 지나간다 (motion.css 의 .out) */
export function Show({ children, ms = 150 }: { children: ReactNode; ms?: number }) {
  const on = !!children, last = useRef<ReactNode>(null), [gone, setGone] = useState(true);
  if (on) last.current = children;
  useEffect(() => {
    if (on) { setGone(false); return; }
    const t = setTimeout(() => { last.current = null; setGone(true); }, calm() ? 0 : ms);
    return () => clearTimeout(t);
  }, [on, ms]);
  if (!on && gone) return null;
  return <div className={on ? 'ar-show' : 'ar-show out'} aria-hidden={!on || undefined}><Leaving.Provider value={!on}>{last.current}</Leaving.Provider></div>;
}

/** 숫자가 up 보다 많이 늘거나 down 보다 많이 줄면 한 번 튄다 */
export function Pop({ v, up, down, className = '', children }: { v: number; up?: number; down?: number; className?: string; children: ReactNode }) {
  const el = useRef<HTMLSpanElement>(null), was = useRef(v);
  useEffect(() => {
    const d = v - was.current; was.current = v;
    if (((up !== undefined && d > up) || (down !== undefined && -d > down)) && !calm()) el.current?.animate?.([{ transform: 'scale(1.32)' }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' });
  }, [v, up, down]);
  return <span ref={el} className={`ar-pop ${className}`}>{children}</span>;
}

/** 나타난 뒤 0에서 1까지 */
export function useGrow(ms = 350): number {
  const [p, set] = useState(() => (calm() ? 1 : 0));
  useEffect(() => {
    if (calm()) return;
    let id = 0, t0 = 0;
    const step = (t: number) => { t0 ||= t; const k = Math.min(1, (t - t0) / ms); set(1 - (1 - k) ** 3); if (k < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [ms]);
  return p;
}
/** 0에서 차오르는 숫자. 다 찬 숫자의 너비를 미리 잡아 두어 둘레가 흔들리지 않는다 */
export function Count({ to, say = (n) => n.toLocaleString('en-US') }: { to: number; say?: (n: number) => string }) {
  const p = useGrow();
  return p >= 1 ? <>{say(to)}</> : <span className="ar-count"><i>{say(to)}</i><span aria-hidden>{say(Math.round(to * p))}</span></span>;
}
