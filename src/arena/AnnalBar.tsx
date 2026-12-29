/** 칼릭스의 기록 띠: 적 셋을 저마다 얼마나 적었고 누구를 다 익혔는지 한눈에 보인다 */
import { LEARN, learned, studyAll } from './annal';
import { face } from './pics';
import type { ArenaState } from './rules';

export function AnnalBar({ a }: { a: ArenaState }) {
  const h = a.heroes[0]; if (h.def.key !== 'calix' || h.respawnAt > a.b.time) return null; // 쓰러져 있으면 다시 나오는 때를 적은 칸에 자리를 내준다
  const now = a.b.time;
  return (
    <ul className="ar-band ar-annal" aria-label="적의 기록">
      {a.heroes.filter((o) => o.side !== h.side).map((o) => {
        const n = h.annal.lines[o.id], on = learned(h, o), fresh = now - h.annal.at[o.id] < 0.35;
        return <li key={o.id} className={`${on ? 'on' : ''}${fresh ? ' fresh' : ''}${o.uid === null ? ' away' : ''}`} aria-label={on ? `${o.def.name} 익힘` : `${o.def.name} 기록 ${LEARN.full}줄 가운데 ${n}줄`}><img src={face(o.def.key)} alt="" draggable={false} /><i>{Array.from({ length: LEARN.full }, (_, i) => <u key={i} className={i < n ? 'x' : ''} />)}</i><span>{on ? '익힘' : `${n}/${LEARN.full}`}</span></li>;
      })}
    </ul>
  );
}
/** 연습 판: 상대를 모두 익히거나 잊어 본다 */
export function AnnalKit({ a, act }: { a: ArenaState; act: (f: () => void) => () => void }) {
  const h = a.heroes[0]; if (h.def.key !== 'calix') return null; const all = a.heroes.every((o) => o.side === h.side || learned(h, o));
  return <button role="switch" aria-checked={all} className="ar-drill-sw" onClick={act(() => studyAll(a, h, !all))}><span>적 모두 익히기</span><i /></button>;
}
