/** 라훈의 기세 띠: 기세가 몇인지, 식고 있는지, 다음 평타에서 번개가 튀는지 한눈에 보인다 */
import { PACE } from './surge';
import type { ArenaState } from './rules';

export function SurgeBar({ a }: { a: ArenaState }) {
  const h = a.heroes[0]; if (h.def.key !== 'rahun' || h.respawnAt > a.b.time) return null;
  const S = h.surge, full = S.n >= PACE.most, cool = S.n > 0 && a.b.time - S.walkAt > PACE.keep, atk = Math.round(S.n * PACE.atk * 100);
  return (
    <div className={`ar-band ar-surge${full ? ' full' : ''}${cool ? ' cool' : ''}`} aria-label={`기세 ${S.n}, 공격력 ${atk}% 오름${S.ready ? ', 다음 평타에 번개' : ''}`}>
      <i>{Array.from({ length: PACE.most }, (_, i) => <u key={i} className={i < S.n ? 'x' : ''} />)}</i>
      <span>{S.ready ? '다음 평타에 번개' : S.n ? `공격력 +${atk}%` : '걸으면 쌓임'}</span>
    </div>
  );
}
