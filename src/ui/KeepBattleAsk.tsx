/** 끝내지 못한 전투를 남겨 둔 채 새로 출격하려 할 때 한 번 묻는다 */
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  /** 하던 전투: 작전, 사령관, 지난 시간 */
  what: string;
  onResume: () => void;
  onLaunch: () => void;
  onClose: () => void;
}

export function KeepBattleAsk({ what, onResume, onLaunch, onClose }: Props) {
  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className="modal" style={S.box} role="dialog" aria-modal="true" aria-label="하던 전투가 있습니다" onClick={(e) => e.stopPropagation()}>
        <header><b>하던 전투가 있습니다</b><button className="ghost" data-sfx="back" onClick={onClose}>닫기</button></header>
        <p style={S.what}>{what}</p>
        <p style={S.note}>새로 출격하면 이 전투는 사라집니다.</p>
        <div style={S.row}>
          <button className="rs-retry" style={S.btn} data-sfx="confirm" onClick={onLaunch}>버리고 출격</button>
          <button className="cta" style={S.btn} data-sfx="confirm" onClick={onResume}>이어 하기</button>
        </div>
      </div>
    </div>, document.body);
}

const S = {
  box: { width: 'min(520px, 92vw)' },
  what: { margin: '18px 24px 4px', fontSize: 18, fontWeight: 700 },
  note: { margin: '0 24px 18px', fontSize: 15, color: 'var(--ink-dim)' },
  row: { display: 'flex', gap: 12, padding: '0 24px 22px' },
  btn: { flex: 1, minWidth: 0 },
} satisfies Record<string, CSSProperties>;
