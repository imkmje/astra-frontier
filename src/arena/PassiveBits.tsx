import { paintedName, SkillIcon } from '../ui/SkillIcon';
import { face } from './pics';
import type { CSSProperties } from 'react';
import type { ArenaHero, HeroKey } from './heroes';
import { useHint } from './hint';
import { passiveIcon, passiveOf } from './passive';

/** 고유 패시브 그림. 아직 그리지 못한 영웅은 얼굴을 보여 준다 */
export function PassiveIcon({ k, size }: { k: HeroKey; size: number }) {
  const id = passiveIcon(k);
  return paintedName(id) ? <SkillIcon id={id} size={size} /> : <img className="ar-pas-face" src={face(k)} alt="" width={size} height={size} draggable={false} />;
}

/** 영웅 고르기 화면: 스킬 목록 맨 위의 한 줄 */
export function PassiveRow({ h }: { h: ArenaHero }) {
  const p = passiveOf(h);
  return <li><div><PassiveIcon k={h.key} size={52} /><span className="ar-sk"><b>{p.name}</b><small>고유 패시브</small><span>{p.text}</span></span></div></li>;
}

/** 전투 화면: 스킬 묶음 곁의 작은 칸. 누르고 있거나 마우스를 올리면 설명이 뜬다 */
export function PassiveSlot({ h, pc }: { h: ArenaHero; pc: boolean }) {
  const p = passiveOf(h), [hint, on] = useHint<'passive'>();
  return <>
    <button className="ar-pas" aria-label={`고유 패시브 ${p.name} 설명 보기`} {...on('passive')}><PassiveIcon k={h.key} size={38} /></button>
    {hint && <div className="ar-tip" role="tooltip" style={{ '--hero': h.color } as CSSProperties}>
      <h3>{p.name}<small>고유 패시브</small></h3>
      <p>{p.text}</p>
      {!pc && <p className="ar-tip-end">{hint.pin ? '다른 곳을 누르면 닫힙니다.' : '손을 떼면 닫힙니다.'}</p>}
    </div>}
  </>;
}
