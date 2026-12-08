/**
 * 흔들리지 않는 숫자: 글꼴에 따라 숫자마다 폭이 달라(1 이 0 보다 좁다) 초가 바뀔 때마다 글자가 좌우로 떨린다.
 * 숫자 한 글자씩 같은 폭의 칸에 넣어, 값이 바뀌어도 자리가 움직이지 않게 한다.
 */
import type { CSSProperties } from 'react';

const cell: CSSProperties = { display: 'inline-block', width: '0.62em', textAlign: 'center' };

export function Num({ children, style }: { children: string | number; style?: CSSProperties }) {
  const text = String(children);
  return (
    <span style={{ whiteSpace: 'nowrap', ...style }} aria-label={text}>
      {[...text].map((ch, i) => (/[0-9]/.test(ch)
        ? <span key={i} style={cell} aria-hidden>{ch}</span>
        : <span key={i} aria-hidden>{ch}</span>))}
    </span>
  );
}
