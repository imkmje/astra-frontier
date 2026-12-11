/**
 * 4.40 숫자가 바뀌면 이전 값에서 새 값까지 짧게 굴러가며 바뀐다 (자원·데이터 표시용).
 * 움직임 줄이기 설정이면 곧바로 바뀐다.
 */
import { useEffect, useRef, useState } from 'react';

const reduce = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function CountUp({ value, ms = 450, className }: { value: number; ms?: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const [dir, setDir] = useState<'' | 'up' | 'down'>('');
  const from = useRef(value);
  useEffect(() => {
    const a = from.current, b = value;
    if (a === b) return;
    from.current = b;
    setDir(b > a ? 'up' : 'down');
    if (reduce()) { setShown(b); return; }
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - (1 - k) ** 3;
      setShown(Math.round(a + (b - a) * e));
      if (k < 1) raf = requestAnimationFrame(step); else setDir('');
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <b className={`tnum count-up ${dir} ${className ?? ''}`}>{shown}</b>;
}
