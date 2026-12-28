/** 5.5.2 조준하는 고유 장치마다 전투 화면에 제 안내 문구가 있어야 한다.
 * (5.5.0 심층족 장치 셋이 목록에서 빠져, 로건 바위성채의 「포탄을 떨어뜨릴 곳」 안내가 대신 떴다) */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { commanders } from '../src/data/registry';

/** 조준 없이 쓰거나(버튼만), 맨 끝의 기본 문구가 제 것인 장치 */
const NO_AIM = new Set(['hand', 'brawl', 'duel', 'overdrive', 'raiseDead', 'siegeMode', 'titanCannon', 'scrapGrab', 'tanker', 'scales', 'crystalChain', 'lightningNet', 'phaseShift', 'maskDance', 'boltDash']);

describe('고유 장치 조준 안내 문구', () => {
  const src = readFileSync(new URL('../src/ui/BattleScreen.tsx', import.meta.url), 'utf8');
  const types = [...new Set(commanders.map((c) => c.mechanic?.type).filter((t): t is NonNullable<typeof t> => !!t))].filter((t) => !NO_AIM.has(t));

  it('조준하는 장치가 하나 이상 있다', () => expect(types.length).toBeGreaterThan(10));
  for (const t of types) {
    it(`${t}: 조준 안내와 잘못 고른 곳 안내가 모두 있다`, () => {
      expect(src.includes(`mech.type === '${t}' ?`), '조준 안내').toBe(true);
      expect(src.includes(`mech?.type === '${t}' ?`), '잘못 고른 곳 안내').toBe(true);
    });
  }
});
