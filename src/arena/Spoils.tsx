/** 도하의 전리품 줄: 넷 가운데 무엇을 얻었고 남은 것은 어디서 얻는지, 쇳조각은 몇인지 한눈에 보인다 */
import { SkillIcon } from '../ui/SkillIcon';
import { SPOIL, TROPHIES, TROPHY, has, nextMade, trail, tryOn } from './hunt';
import type { ArenaState } from './rules';

const PREY = { shell: '수호충', acid: '포자충', giant: '거수' } as const;
const SHORT = { shell: '껍질', acid: '산', spring: '용수철', giant: '턱' } as const;
export function Spoils({ a }: { a: ArenaState }) {
  const h = a.heroes[0]; if (h.def.key !== 'doha' || h.respawnAt > a.b.time) return null; // 쓰러져 있으면 다시 나오는 때를 적은 칸에 자리를 내준다
  const left = trail(a, h), next = nextMade(h), now = a.b.time;
  return (
    <ul className="ar-band ar-spoils" aria-label="전리품">
      {TROPHIES.map((k) => {
        const t = TROPHY[k], own = has(h, k), way = left.find((w) => w.kind === k), fresh = own && now - (h.hunt.got.find((g) => g.kind === k)?.at ?? -99) < 3;
        const note = own ? SHORT[k] : k === 'spring' ? '쇳조각' : way?.up ? `${PREY[k]} 있음` : `${PREY[k]} ${Number.isFinite(way?.wait) ? Math.ceil(way!.wait) : '-'}초`;
        return <li key={k} className={`${own ? 'own' : way?.up ? 'up' : ''}${fresh ? ' fresh' : ''}`} aria-label={own ? `${t.name} 얻음` : `${t.name} 아직 없음, ${note}`}><SkillIcon id={h.def.skills[t.slot].icon} size={26} /><span>{note}</span></li>;
      })}
      {next && <li className="bits" aria-label={`쇳조각 ${h.hunt.bits}개, ${SPOIL.need}개면 ${TROPHY[next].name}`}><i>{Array.from({ length: SPOIL.need }, (_, i) => <u key={i} className={i < h.hunt.bits ? 'on' : ''} />)}</i><span>다음: {SHORT[next]}</span></li>}
    </ul>
  );
}
/** 연습 판: 전리품을 달고 떼어 본다 */
export function SpoilKit({ a, act }: { a: ArenaState; act: (f: () => void) => () => void }) {
  const h = a.heroes[0]; if (h.def.key !== 'doha') return null;
  return <>{TROPHIES.map((k) => <button key={k} role="switch" aria-checked={has(h, k)} className="ar-drill-sw" onClick={act(() => tryOn(a, h, k))}><span>{TROPHY[k].name}</span><i /></button>)}</>;
}
