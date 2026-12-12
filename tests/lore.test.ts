import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { COMMANDER_STORIES } from '../src/data/lore/commanderStories';
import { CODEX, CODEX_KINDS, codexUnlocked } from '../src/data/lore/codex';

describe('세계관 (4.59)', () => {
  it('모든 사령관에게 사연·한마디·말투가 있다', () => {
    for (const c of commanders) {
      const s = COMMANDER_STORIES[c.id];
      expect(s, c.id).toBeTruthy();
      expect(s.quote.length, c.id).toBeGreaterThan(0);
      expect(s.bio.length, c.id).toBeGreaterThan(30);
      expect(s.voice.length, c.id).toBeGreaterThan(0);
    }
    expect(Object.keys(COMMANDER_STORIES).every((id) => commanders.some((c) => c.id === id))).toBe(true);
  });

  it('기록 보관소: id 가 겹치지 않고, 여는 작전이 실제로 있다', () => {
    const ids = CODEX.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of CODEX) {
      expect(CODEX_KINDS).toContain(e.kind);
      if (e.unlock !== 'start') expect(missions.some((m) => m.id === e.unlock), `${e.id} → ${e.unlock}`).toBe(true);
    }
  });

  it('이야기 작전마다 열리는 기록이 하나 이상 있다', () => {
    const story = missions.filter((m) => (m.chapter ?? 0) >= 1 && (m.chapter ?? 0) <= 9 && m.mode !== 'endless');
    for (const m of story) expect(CODEX.some((e) => e.unlock === m.id), m.id).toBe(true);
  });

  it('깬 작전의 기록만 열린다', () => {
    const e = CODEX.find((x) => x.unlock === 'cradleHeart')!;
    expect(codexUnlocked(e, {})).toBe(false);
    expect(codexUnlocked(e, { cradleHeart: { clears: 1 } })).toBe(true);
    expect(codexUnlocked(CODEX.find((x) => x.unlock === 'start')!, {})).toBe(true);
  });
});
