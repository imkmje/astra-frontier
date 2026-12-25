import { describe, expect, it } from 'vitest';
import { HERO_KEYS, HEROES } from '../src/arena/heroes';
import { passiveIcon, passiveOf } from '../src/arena/passive';
import { paintedName } from '../src/ui/SkillIcon';

/** 아직 그림이 없어 얼굴로 대신하는 영웅. 그림을 넣으면 여기서도 지워야 시험이 통과한다. 다 채우면 빈 목록이 된다 */
const UNPAINTED = ['velo', 'charon', 'halvar', 'ion', 'teres', 'zarkan', 'exmachina', 'bran', 'skadi', 'ursha', 'valkyrie07', 'grida', 'orr', 'nox', 'kecht', 'janu', 'miro', 'seraph', 'odra', 'borea', 'veil', 'marta', 'volkova', 'echo', 'evan', 'maren', 'magna', 'aster'];

describe('고유 패시브의 이름·설명·그림', () => {
  it('50명 모두 이름 붙은 패시브가 있고, 소개 글에는 패시브 문장이 남지 않는다', () => {
    const all = HERO_KEYS.map((k) => ({ k, h: HEROES[k], p: passiveOf(HEROES[k]) }));
    expect(all.length).toBe(50);
    expect(all.filter((x) => !x.p.named).map((x) => x.k)).toEqual([]);
    expect(new Set(all.map((x) => x.p.name)).size).toBe(50);
    for (const { k, h, p } of all) {
      expect(p.intro, k).not.toBe(''); expect(p.intro, k).not.toContain(`「${p.name}」`); expect(p.intro, k).not.toContain(p.text);
      expect(`${p.intro} 「${p.name}」: ${p.text}`, k).toBe(h.blurb);
    }
    expect(passiveOf(HEROES.aster).name).toBe('궤도 관측'); // 소개에 배 이름 「트와일라잇」이 먼저 나온다
  });
  it('그림이 있는 패시브는 같은 영웅의 스킬이나 다른 패시브와 그림을 나눠 쓰지 않는다', () => {
    const pics = HERO_KEYS.flatMap((k) => paintedName(passiveIcon(k)) ?? []);
    expect(new Set(pics).size).toBe(pics.length);
    for (const k of HERO_KEYS) { const pic = paintedName(passiveIcon(k)); if (pic) expect(HEROES[k].skills.map((s) => paintedName(s.icon)), k).not.toContain(pic); }
  });
  it('그림이 없는 패시브는 적어 둔 것뿐이다', () => {
    expect(HERO_KEYS.filter((k) => !paintedName(passiveIcon(k))).sort()).toEqual([...UNPAINTED].sort());
  });
});
