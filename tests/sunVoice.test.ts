/** 태양족(항성) 사령관은 약간 예스러운 말투를 쓴다 — 요즘 존댓말 끝(~요, ~습니다. 옛말투 ~지요 는 허용)이 섞이지 않게. */
import { describe, expect, it } from 'vitest';
import { COMMANDER_LINES } from '../src/data/lore/commanderLines';
import { COMMANDER_STORIES } from '../src/data/lore/commanderStories';
import { commanders } from '../src/data/registry';

const SUN = commanders.filter((c) => c.origin === '항성').map((c) => c.id);
const MODERN = /((?<!지)요|니다)[.!?…]*$|((?<!지)요|니다)[.,!?] /;

describe('태양족 말투', () => {
  it('태양족 사령관은 넷 이상', () => expect(SUN.length).toBeGreaterThanOrEqual(4));
  it('장 대사·인용구에 요즘 존댓말 끝이 없다', () => {
    for (const id of SUN) {
      for (const [k, t] of Object.entries(COMMANDER_LINES[id] ?? {})) expect(t, `${id}.${k}`).not.toMatch(MODERN);
      const q = (COMMANDER_STORIES as Record<string, { quote?: string }>)[id]?.quote ?? '';
      expect(q, `${id}.quote`).not.toMatch(MODERN);
    }
  });
});
