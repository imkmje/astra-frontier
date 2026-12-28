import { describe, expect, it } from 'vitest';
import { commanders, missions, enemyUnits } from '../src/data/registry';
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
  const keys = [1, 2, 3, 4, 5, 6, 7].flatMap((n) => [`ch${n}_start`, `ch${n}_end`]);
  it('모든 사령관이 1~7장 처음·끝 대사를 다 가진다', () => {
    for (const c of commanders) for (const k of keys) {
      const t = (COMMANDER_LINES[c.id] as Record<string, string> | undefined)?.[k];
      expect(t && t.length > 0, `${c.id}.${k}`).toBe(true);
    }
  });
  it('장 처음·끝 작전 id 가 실제 작전이다', () => {
    for (const id of [...Object.keys(CHAPTER_START), ...Object.keys(CHAPTER_END)]) expect(missions.some((m) => m.id === id), id).toBe(true);
  });
  it('7장 전에는 숨긴 이름을 쓰지 않는다', () => {
    // 진실은 7장 첫 작전이 끝날 때 밝혀진다: ch7_end 만 그 이름을 써도 된다
    for (const v of Object.values(COMMANDER_LINES)) for (const [k, t] of Object.entries(v)) if (k !== 'ch7_end') expect(t, k).not.toMatch(/아귀/);
    for (const m of missions) if ((m.chapter ?? 1) < 7) {
      const all = [...(m.dialogue?.intro ?? []), ...(m.dialogue?.outro ?? []), ...(m.radioScript ?? [])].map((l) => l.text).join(' ') + [m.briefing, ...(m.notes ?? [])].join(' ');
      expect(all, m.id).not.toMatch(/아귀/);
    }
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

describe('7장 마지막 봉인 (4.61)', () => {
  const ch7 = missions.filter((m) => m.chapter === 7).sort((a, b) => a.order - b.order);
  it('작전 셋이 순서대로 있고 마지막에 아귀가 나온다', () => {
    expect(ch7.map((m) => m.id)).toEqual(['truthConvoy', 'sealConduit', 'beyondGate']);
    const boss = ch7[2].waves.find((w) => w.groups.some((g) => g.unitId === 'en_agwi'));
    expect(boss).toBeTruthy();
    const obj = ch7[2].objectives.find((o) => o.type === 'intercept') as { waveIds: string[] };
    expect(obj.waveIds).toContain(boss!.id);
  });
  it('7장 작전이 부르는 병종은 모두 있다', () => {
    const ids = new Set([...enemyUnits.map((u) => u.id), 'cv_hauler']);
    for (const m of ch7) {
      for (const w of m.waves) for (const g of w.groups) expect(ids.has(g.unitId), `${m.id}:${g.unitId}`).toBe(true);
      for (const p of m.map.points) for (const g of p.garrison ?? []) expect(ids.has(g.unitId), `${m.id}:${g.unitId}`).toBe(true);
    }
  });
  it('7장 첫·마지막 작전에 사령관 대사가 붙는다', () => {
    const cmd = { id: 'borea', name: '보레아' };
    expect(introWithCommander(ch7[0], cmd).at(-1)?.who).toBe('보레아');
    expect(outroWithCommander(ch7[2], cmd)!.at(-2)?.text).toBe(COMMANDER_LINES.borea.ch7_end);
  });
});
