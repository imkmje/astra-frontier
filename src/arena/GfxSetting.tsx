/** 설정 「화질」. 본편의 설정과 같은 자리에 적으므로 한쪽에서 고르면 다른 쪽도 바뀐다 */
import { useState } from 'react';
import { sfx } from '../audio/sfx';
import { GFX_LABEL, loadGfx, saveGfx, type GfxQuality } from '../store/gfx';
import './records.css';

const NOTE: Record<GfxQuality, string> = { high: '가장 곱게 그립니다. 화면이 끊기거나 기기가 뜨거워지면 낮추세요.', normal: '화질과 속도를 고르게 맞춥니다.', saver: '그림자와 빛 효과를 줄여 기기가 덜 뜨거워집니다.' };
/** play: 판을 하는 중이다. 화질은 전장을 세울 때 정하므로 하던 판에는 바로 듣지 않는다 */
export function GfxSetting({ play }: { play?: boolean }) {
  const [q, set] = useState(loadGfx);
  return (
    <div className="ar-gfx">
      <div className="ar-sight" role="radiogroup" aria-label="화질"><span>화질</span>{(['high', 'normal', 'saver'] as const).map((k) => <button key={k} role="radio" aria-checked={k === q} className={k === q ? 'on' : ''} onClick={() => { sfx.ui('select'); saveGfx(k); set(k); }}>{GFX_LABEL[k]}</button>)}</div>
      <small>{NOTE[q]} {play ? '이 판을 나갔다 이어하면 바뀝니다.' : '다음에 여는 판부터 바뀝니다.'}</small>
    </div>
  );
}
