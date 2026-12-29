/** 판이 끝난 순간 화면 위에 얹는 연출. 싸움터는 관문이다: 이기면 문턱에서 해가 뜨고, 지면 해가 지며 양쪽 돌문이 닫힌다. 결과 화면이 뜨기 전 2초쯤 보인다 */
import { josa } from '../engine/josa';
import { BASE_NAME } from './map';
import './finale.css';

export function Finale({ win, goal = 0 }: { win: boolean; /** 결투에서 이만큼 먼저 쓰러뜨려 끝났다 */ goal?: number }) {
  const fallen = BASE_NAME[win ? 'enemy' : 'player'];
  return (
    <div className={`fin ${win ? 'win' : 'lose'}`}>
      <i className="fin-sky" /><i className="fin-sun" />{!win && <><i className="fin-door" /><i className="fin-door r" /></>}
      <div className="fin-mid" role="status"><b>{win ? '승리' : '패배'}</b><span>{goal ? `${win ? '우리 편이' : '적이'} 먼저 ${goal}번 쓰러뜨렸습니다` : `${josa(fallen, '이/가')} 무너졌습니다`}</span></div>
    </div>
  );
}
