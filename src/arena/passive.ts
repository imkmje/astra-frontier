import type { ArenaHero, HeroKey } from './heroes';

/** 영웅 소개 글(blurb)은 「앞머리 소개. 「이름」: 설명」 꼴이다. 이름 안에 다른 낱말표가 끼지 않게 낱말표 글자는 뺀다 (소개에 「트와일라잇」이 먼저 나오는 아스테르) */
const FORM = /「([^「」]+)」:\s*(.+)$/;

export interface Passive { /** 패시브 문장을 뺀 소개 글 */ intro: string; name: string; text: string; named: boolean }

/** 영웅의 고유 패시브. 이름 붙은 힘이 없는 영웅은 소개 글을 그대로 보여 준다 */
export const passiveOf = (h: Pick<ArenaHero, 'name' | 'blurb'>): Passive => {
  const m = h.blurb.match(FORM);
  return m ? { intro: h.blurb.slice(0, m.index).trim(), name: m[1], text: m[2], named: true } : { intro: h.blurb, name: h.name, text: h.blurb, named: false };
};

/** 고유 패시브 그림의 이름. 그림은 src/assets/icons/pas_<영웅>.webp 이거나 SkillIcon.tsx 의 ALIAS 로 이어진다 */
export const passiveIcon = (k: HeroKey): string => k === 'calix' ? 'mech_calix' /* 원작의 「적 익히기」 그림이 이미 있다 */ : `pas_${k}`;
