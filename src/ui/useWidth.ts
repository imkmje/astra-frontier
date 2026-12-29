import { useEffect, useRef, useState } from 'react';

/** 화면에 실제로 놓인 너비(px). 그래프를 이 너비 그대로 그리면 좁은 화면에서도 글자가 같이 줄어들지 않는다. */
export function useWidth<T extends Element>(first: number, min: number) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(first);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => { const n = Math.round(el.getBoundingClientRect().width); if (n > 0) setW(Math.max(min, n)); };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [min]);
  return [ref, w] as const;
}
