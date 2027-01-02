/** 설정의 「오프라인 플레이」 한 줄: 받아 두었나, 얼마나 받았나, 받기와 지우기 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { sfx } from '../audio/sfx';
import { Sure } from './DrillPanel';
import { offDrop, offLoad, offSize, offState, offStop, offWatch } from './offline';
import './sync.css';

const mb = (n: number) => `${Math.max(1, Math.round(n / 1e6))}MB`;
/** 아이폰·아이패드의 사파리로 연 것 (홈 화면에서 연 것은 저장이 따로다) */
const inSafari = () => (navigator as { standalone?: boolean }).standalone === false;

export function OfflineRow() {
  const o = useSyncExternalStore(offWatch, offState), [size, setSize] = useState<number | null>(null), none = o.can && o.phase === 'none';
  useEffect(() => { if (!none) return; let on = true; void offSize().then((n) => { if (on) setSize(n); }); return () => { on = false; }; }, [none]);
  if (!o.can) return <div className="sy-row off"><p>이 브라우저에서는 게임을 받아 둘 수 없습니다.</p></div>;
  const load = () => { sfx.ui('confirm'); void offLoad(); };
  return (
    <div className={`sy-row ${o.fail ? 'bad' : o.phase === 'ready' ? 'on' : 'off'}`}>
      <p role="status">{o.phase === 'load' ? <><b>{o.old ? '새 판을 받는 중' : '받는 중'}</b> {o.total ? `${mb(o.total)} 가운데 ${mb(o.done)}. ` : ''}{o.old ? '받는 동안에도 게임을 할 수 있습니다.' : '다 받을 때까지 게임을 닫지 마세요.'}</>
        : o.phase === 'ready' ? <><b>받아 둠</b> {o.fail ? `새 판을 받지 못했습니다. ${o.fail}` : '인터넷이 없어도 열립니다. 새 판이 나오면 게임을 열 때 저절로 받습니다.'}</>
          : o.fail ? <><b>받지 못함</b> {o.fail}</>
            : <><b>받지 않음</b> 게임 파일{size ? ` ${mb(size)}` : ''}를 이 기기에 받아 두면 인터넷 없이 할 수 있습니다.{inSafari() ? ' 홈 화면에 추가해 쓰신다면 그 아이콘으로 연 뒤에 받으세요.' : ''}</>}</p>
      {o.phase === 'load' ? <button className="ar-btn low" onClick={() => { sfx.ui('back'); offStop(); }}>멈추기</button>
        : o.phase === 'ready' ? <>{o.fail && <button className="ar-btn low" onClick={load}>다시 받기</button>}<Sure className="ar-btn low" label="지우기" ask="정말 지울까요? 전적은 남습니다" onYes={() => { sfx.ui('back'); void offDrop(); }} /></>
          : <button className="ar-btn low" onClick={load}>내려받기</button>}
    </div>
  );
}
