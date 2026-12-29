/** 베스페르의 노을 띠: 얼마나 찼는지, 가득 차면 다음 스킬이 거칠게 나간다는 것을 한눈에 보인다 */
import { GLOW, ripe, setGlow } from './dusk';
import type { ArenaState } from './rules';

export function DuskBar({ a }: { a: ArenaState }) {
  const h = a.heroes[0]; if (h.def.key !== 'vesper' || h.respawnAt > a.b.time) return null; // 쓰러져 있으면 다시 나오는 때를 적은 칸에 자리를 내준다
  const g = h.dusk.glow, k = g / GLOW.full, full = ripe(h), sinking = !full && g > 0 && a.b.time - h.dusk.foughtAt > GLOW.calm;
  return (
    <div className={`ar-band ar-dusk${full ? ' full' : ''}`} role="meter" aria-label="노을" aria-valuemin={0} aria-valuemax={GLOW.full} aria-valuenow={Math.round(g)}>
      <b>노을</b><i><u style={{ transform: `scaleX(${Math.max(0.001, k)})` }} /><s style={{ left: `${k * 100}%` }} /></i><span>{full ? '다음 스킬이 거칠어집니다' : sinking ? '지는 중' : `${Math.floor(g)}%`}</span>
    </div>
  );
}
/** 연습 판: 노을을 채우고 비워 본다 */
export function DuskKit({ a, act }: { a: ArenaState; act: (f: () => void) => () => void }) {
  const h = a.heroes[0]; if (h.def.key !== 'vesper') return null;
  return <button role="switch" aria-checked={ripe(h)} className="ar-drill-sw" onClick={act(() => { const full = ripe(h); setGlow(a, h, full ? 0 : GLOW.full); h.dusk.foughtAt = a.b.time; })}><span>노을 채우기</span><i /></button>;
}
