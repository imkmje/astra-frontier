import { describe, expect, it } from 'vitest';
import { HERO_KEYS, UNLOCK } from '../src/arena/heroes';
import { autoUpgrade, dmgOf } from '../src/arena/grade';
import { duelMul, heroArmor, heroAtk, heroHp, skillMul } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

/** 같은 레벨 맨몸끼리: 평타 한 대와 가장 센 보통 스킬이 상대 최대 체력에서 차지하는 몫의 가운데 값 */
const share = (level: number) => {
  const all = HERO_KEYS.map((k) => { const a = createArena({ hero: k, seed: 1, auto: true }), h = a.heroes[0]; h.level = level; h.picks = []; autoUpgrade(a, h); return h; });
  const swing: number[] = [], art: number[] = [], mid = (l: number[]) => l.sort((p, q) => p - q)[l.length >> 1];
  for (const h of all) for (const t of all) if (t !== h) {
    const f = 100 / (100 + heroArmor(t)) * duelMul(h) / heroHp(t); swing.push(heroAtk(h) * f);
    art.push(Math.max(0, ...h.def.skills.slice(0, 3).map((s, j) => (level >= UNLOCK[j] ? s.dmg * (s.hits ?? 1) * skillMul(h) * dmgOf(h, j) * f : 0))));
  }
  return { swing: mid(swing), art: mid(art) };
};
describe('레벨이 오를수록 시원해진다', () => {
  it('적 영웅에게 들어가는 한 방의 몫이 레벨마다 줄지 않고, 레벨 10에서는 뚜렷이 커진다', () => {
    const l = [1, 3, 5, 7, 10].map(share); for (let i = 1; i < l.length; i++) { expect(l[i].swing).toBeGreaterThan(l[i - 1].swing); expect(l[i].art).toBeGreaterThan(l[i - 1].art); }
    expect(l[4].swing / l[0].swing).toBeGreaterThan(1.35); expect(l[4].art / l[0].art).toBeGreaterThan(2);
  });
});
describe('아이템 자동 구매', () => {
  const play = (on: boolean, drill = false) => { const a = createArena({ hero: 'velo', seed: 3, practice: drill } as never), h = a.heroes[0]; h.shopAuto = on; h.gold = 3000; for (let i = 0; i < 20; i++) stepArena(a); return h; };
  it('켜 두면 쉼터에서 추천 아이템을 저절로 사고, 끄면 사지 않는다. 연습 판에서는 듣지 않는다', () => {
    const h = play(true); expect(h.items.length).toBeGreaterThan(0); expect(h.gold).toBeLessThan(3000); expect(play(false).items).toEqual([]); expect(play(true, true).items).toEqual([]);
  });
});
