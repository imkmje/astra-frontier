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

import { COMMANDER_LINES, CHAPTER_END, CHAPTER_START, introWithCommander, outroWithCommander } from '../src/data/lore/commanderLines';

describe('사령관 대사 (4.60)', () => {
  const keys = [1, 2, 3, 4, 5, 6].flatMap((n) => [`ch${n}_start`, `ch${n}_end`]);
  it('모든 사령관이 1~6장 처음·끝 대사를 다 가진다', () => {
    for (const c of commanders) for (const k of keys) {
      const t = (COMMANDER_LINES[c.id] as Record<string, string> | undefined)?.[k];
      expect(t && t.length > 0, `${c.id}.${k}`).toBe(true);
    }
  });
  it('장 처음·끝 작전 id 가 실제 작전이다', () => {
    for (const id of [...Object.keys(CHAPTER_START), ...Object.keys(CHAPTER_END)]) expect(missions.some((m) => m.id === id), id).toBe(true);
  });
  it('7장 전에는 숨긴 이름을 쓰지 않는다', () => {
    for (const v of Object.values(COMMANDER_LINES)) for (const t of Object.values(v)) expect(t).not.toMatch(/아귀/);
  });
  it('장 첫 작전은 교신 끝에, 마지막 작전은 끝에서 둘째 줄로 들어간다', () => {
    const cmd = { id: 'logan', name: '로건' };
    const first = missions.find((m) => m.id === 'crystalFoothold')!;
    const intro = introWithCommander(first, cmd);
    expect(intro.at(-1)).toEqual({ who: '로건', text: COMMANDER_LINES.logan.ch2_start });
    expect(intro.length).toBe((first.dialogue?.intro?.length ?? 0) + 1);
    const last = missions.find((m) => m.id === 'cradleHeart')!;
    const outro = outroWithCommander(last, cmd)!;
    expect(outro.at(-2)?.who).toBe('로건');
    expect(outro.at(-1)).toEqual(last.dialogue!.outro!.at(-1));
    const mid = missions.find((m) => m.id === 'shadowCanyon')!;
    expect(introWithCommander(mid, cmd)).toEqual(mid.dialogue?.intro ?? []);
    expect(outroWithCommander(mid, cmd)).toEqual(mid.dialogue?.outro);
  });
});
