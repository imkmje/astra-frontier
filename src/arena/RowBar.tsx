/** 도르의 줄 띠: 곁에 몇이 섰는지, 피해를 얼마나 덜 입는지, 체력이 차는지 한눈에 보인다 */
import { BESIDE } from './row';
import type { ArenaState } from './rules';

export function RowBar({ a }: { a: ArenaState }) {
  const h = a.heroes[0]; if (h.def.key !== 'dor' || h.respawnAt > a.b.time) return null; // 쓰러져 있으면 다시 나오는 때를 적은 칸에 자리를 내준다
  const now = a.b.time, n = Math.min(BESIDE.most, h.row.n), on = n >= BESIDE.mend, cut = Math.round(n * BESIDE.cut * 100);
  return (
    <ul className="ar-band ar-row" aria-label="줄 맞춰 서기">
      <li className={`${on ? 'on' : n ? '' : 'away'}${now - h.row.at < 0.35 ? ' fresh' : ''}`} aria-label={n ? `줄에 선 우리 편 ${h.row.n}, 받는 피해 ${cut}% 줄어듦${on ? ', 체력 회복 중' : ''}` : '곁에 우리 편이 없음'}>
        <i>{Array.from({ length: BESIDE.most }, (_, i) => <u key={i} className={i < n ? 'x' : ''} />)}</i>
        <span>{n ? `피해 −${cut}%` : '혼자'}</span><em>{on ? '회복 중' : n ? '하나 더 서면 회복' : '우리 편 곁으로'}</em>
      </li>
    </ul>
  );
}
