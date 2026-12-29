/** 아레의 경계선 줄: 선이 몇 초 남았는지, 누가 넘어서 얼마나 더 아프게 맞는지, 결투장이 몇 초 남았는지 한눈에 보인다 */
import { LINE, RING, crossers, lineOf, pending, ringOf } from './bound';
import { face } from './pics';
import type { ArenaState } from './rules';
import { SkillIcon } from '../ui/SkillIcon';

const sec = (v: number) => Math.max(0, v).toFixed(1);
export function Crossing({ a }: { a: ArenaState }) {
  const h = a.heroes[0]; if (h.def.key !== 'arae' || h.respawnAt > a.b.time) return null;
  const now = a.b.time, line = lineOf(a, h), ring = ringOf(a, h), out = crossers(a, h), shut = ring && ring.foe !== null && !pending(a, ring);
  return (
    <ul className="ar-band ar-cross" aria-label="경계선">
      <li className={line ? 'on' : ''} aria-label={line ? `경계선 ${sec(Math.min(LINE.stay, line.until - now))}초 남음` : '경계선 없음'}><SkillIcon id={h.def.skills[0].icon} size={26} /><span>{line ? `선 ${sec(Math.min(LINE.stay, line.until - now))}초` : '선 없음'}</span></li>
      {shut && <li className="on ring" aria-label={`결투장 ${sec(ring.until - now)}초 남음`}><SkillIcon id={h.def.skills[3].icon} size={26} /><span>벽 {sec(Math.min(RING.sec, ring.until - now))}초</span></li>}
      {out.length ? out.map((o) => <li key={o.h.id} className="over" aria-label={`${o.h.def.name} 넘은 자 ${sec(o.left)}초`}><img src={face(o.h.def.key)} alt="" draggable={false} /><span>넘음 {sec(o.left)}초</span></li>) : <li className="none"><i /><span>넘은 자 없음</span></li>}
    </ul>
  );
}
