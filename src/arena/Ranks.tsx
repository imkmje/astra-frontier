/** 한쪽 편 셋이 벽처럼 나란히 선 그림. 우리 편은 오른쪽으로, 적은 왼쪽으로 기울어 둘을 마주 세우면 사이가 관문이 된다. 불러오기와 관문 방이 함께 쓴다 (look.css 의 .rk) */
import type { ReactNode } from 'react';
import { CLASSES } from './classes';
import { HEROES, type HeroKey } from './heroes';
import { Mark } from './HeroCard';
import { bust } from './pics';

export function Ranks({ list, foe, me, chief, under }: { list: HeroKey[]; foe?: boolean; me?: HeroKey; /** 적장 */ chief?: HeroKey | null; /** 영웅마다 발밑에 붙는 글 */ under?: (k: HeroKey) => ReactNode }) {
  return (
    <ul className={foe ? 'rk them' : 'rk us'} aria-label={foe ? '적군' : '아군'}>
      {list.map((k) => <li key={k} className={k === me ? 'me' : k === chief ? 'chief' : undefined}>
        <div className="rk-pic"><img src={bust(k)} alt="" draggable={false} /><h3>{HEROES[k].name}<small><Mark k={HEROES[k].cls} size={15} />{CLASSES[HEROES[k].cls].name}{k === me ? ', 나' : k === chief ? ', 적장' : ''}</small></h3></div>
        {under && <div className="rk-say">{under(k)}</div>}
      </li>)}
    </ul>
  );
}
