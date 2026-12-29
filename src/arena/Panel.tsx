/** 창 하나의 틀: 제목, 내용, 아래 단추 줄. 새 창은 모두 이것으로 만든다. 닫는 말은 「닫기」, 자리는 오른쪽 아래, 창 밖을 누르거나 Esc 를 눌러도 닫힌다 (Panel 은 panel.css 의 .pn) */
import { useContext, useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { sfx } from '../audio/sfx';
import { Leaving } from './motion';

/** 지금 떠 있는 창들. Esc 는 맨 나중에 뜬 것만 닫고, 밑의 창과 판의 글쇠(pc.ts)에는 닿지 않는다 */
const open: Array<{ shut: () => void }> = [];
const key = (e: KeyboardEvent) => {
  const top = open[open.length - 1]; if (e.code !== 'Escape' || !top) return;
  e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) top.shut();
};
/** 이 창이 떠 있는 동안 Esc 를 받는다. on 이 아니면 받지 않는다. Panel 을 쓰지 않는 창도 이것으로 맞춘다 */
export function useEsc(shut: () => void, on = true): void {
  const me = useRef({ shut }); me.current.shut = shut; if (useContext(Leaving)) on = false;
  useEffect(() => {
    if (!on) return; const m = me.current;
    if (!open.length) window.addEventListener('keydown', key, true);
    open.push(m);
    return () => { open.splice(open.indexOf(m), 1); if (!open.length) window.removeEventListener('keydown', key, true); };
  }, [on]);
}

export function Panel({ title, note, top, children, side, main, still, width = 640, className = '', style, onClose }: {
  /** 창 제목. 화면 낭독기도 이 이름으로 읽는다 */ title: string;
  /** 제목 곁의 작은 글 */ note?: ReactNode;
  /** 제목 아래에 붙박인 것 (갈래 단추, 요약). 내용을 밀어도 그대로 있다 */ top?: ReactNode;
  /** 내용. 길면 이 자리만 밀린다 */ children: ReactNode;
  /** 아래 줄의 왼쪽에 둘 것 */ side?: ReactNode;
  /** 앞으로 가는 단추 하나 (금색 ar-btn main). 「닫기」의 오른쪽, 맨 끝에 선다 */ main?: ReactNode;
  /** 「닫기」가 없고, 밖을 누르거나 Esc 를 눌러도 닫히지 않는다 (멈춤 창처럼 main 으로만 나가는 창) */ still?: boolean;
  /** 가장 넓을 때의 너비(px). 화면이 좁으면 줄어든다 */ width?: number;
  className?: string; style?: CSSProperties;
  /** 닫기. 소리는 창이 낸다 */ onClose: () => void;
}) {
  const shut = () => { sfx.ui('back'); onClose(); };
  useEsc(shut, !still);
  return (
    <div className="ar-modal" onClick={still ? undefined : (e) => { e.stopPropagation(); shut(); }}>
      <div className={`pn ${className}`} role="dialog" aria-modal="true" aria-label={title} style={{ '--pn-w': `${width}px`, ...style } as CSSProperties} onClick={(e) => e.stopPropagation()}>
        <h2>{title}{note && <small>{note}</small>}</h2>
        {top}
        <div className="pn-body">{children}</div>
        <div className="pn-foot">{side && <div className="pn-side">{side}</div>}{!still && <button className="ar-btn" onClick={shut}>닫기</button>}{main}</div>
      </div>
    </div>
  );
}
