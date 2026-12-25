/** 판이 끝난 순간 화면 위에 얹는 연출: 큰 글자 "승리"/"패배", 가장자리 빛, 흩날리는 빛 조각·재. 결과 창이 뜨기 전 2초쯤 보인다 */
import { josa } from '../engine/josa';
import { BASE_NAME } from './map';
import './finale.css';

/** 흩날리는 조각의 자리와 때 (늘 같은 모양) */
const MOTES = Array.from({ length: 14 }, (_, i) => ({ x: (i * 37 + 11) % 100, d: (i * 0.37) % 2.6, s: 3 + (i * 5) % 6, t: 3.2 + (i % 5) * 0.55 }));

export function Finale({ win, goal = 0 }: { win: boolean; /** 결투에서 이만큼 먼저 쓰러뜨려 끝났다 */ goal?: number }) {
  const fallen = BASE_NAME[win ? 'enemy' : 'player'];
  return (
    <div className={`fin ${win ? 'win' : 'lose'}`}>
      <i className="fin-flash" /><i className="fin-edge" />
      <div className="fin-motes" aria-hidden="true">{MOTES.map((m, i) => <i key={i} style={{ left: `${m.x}%`, width: m.s, height: m.s, animationDelay: `${m.d}s`, animationDuration: `${m.t}s` }} />)}</div>
      <div className="fin-mid" role="status">
        <i className="fin-band" /><i className="fin-rays" />
        <b className="fin-word">{win ? '승리' : '패배'}</b>
        <span className="fin-line">{goal ? `${win ? '우리 편이' : '적이'} 먼저 ${goal}번 쓰러뜨렸습니다` : `${josa(fallen, '이/가')} 무너졌습니다`}</span>
      </div>
    </div>
  );
}
