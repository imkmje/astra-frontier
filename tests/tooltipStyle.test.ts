/** 5.121 스킬·병력 설명의 말투 점검: 어색하다고 고친 표현이 다시 들어오지 않게 한다 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';

const BAD: [RegExp, string][] = [
  [/하나 (모이|생기)고, /, '「N초마다 1개씩 충전되며」로 쓴다'],
  [/까지 모아 둡니다/, '「최대 N개까지 쌓입니다」로 쓴다'],
  [/(판|장막|망령|종|벽|거인|해시계|이정표|탑)[이가] [^.]{0,20}섭니다/, '「세웁니다」·「유지됩니다」로 쓴다'],
  [/되찾[습고]/, '「회복」으로 쓴다'],
  [/반지름|둘레/, '「반경」·「주변」으로 쓴다'],
  [/저절로/, '「자동으로」로 쓴다'],
  [/피해 \d+\.(?: |$)|\d초 지속\.|(?:^|\. )대기 \d+초\./, '「피해 N을 줍니다」·「N초 동안 이어집니다」처럼 끝까지 쓴다'],
  [/아픕니다|아프게 맞/, '「피해를 받습니다」로 쓴다'],
];
const dir = 'src/data/commanders/';

describe('설명 말투', () => {
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts'))) {
    it(f, () => {
      const wrong: string[] = [];
      for (const m of readFileSync(dir + f, 'utf8').matchAll(/\bdescription: (['`])((?:(?!\1).)*)\1/g)) {
        const t = m[2].replace(/[“"][^”"]*[”"]/g, '');
        for (const [re, why] of BAD) if (re.test(t)) wrong.push(`${why}: ${t.slice(0, 80)}`);
      }
      expect(wrong).toEqual([]);
    });
  }
});
