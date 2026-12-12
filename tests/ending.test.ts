import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { COMMANDER_EPILOGUE, ENDING_MISSION, WORLD_EPILOGUE, endingUnlocked } from '../src/data/lore/ending';

describe('결말 (4.65)', () => {
  it('결말을 여는 작전이 있고 7장 마지막 작전이다', () => {
    const m = missions.find((x) => x.id === ENDING_MISSION);
    expect(m).toBeTruthy();
    const ch7 = missions.filter((x) => x.chapter === 7).sort((a, b) => a.order - b.order);
    expect(ch7[ch7.length - 1].id).toBe(ENDING_MISSION);
  });
  it('모든 사령관에게 그 뒤 이야기가 있고, 없는 사령관 이름은 없다', () => {
    for (const c of commanders) expect(COMMANDER_EPILOGUE[c.id], c.id).toBeTruthy();
    const ids = new Set(commanders.map((c) => c.id));
    for (const k of Object.keys(COMMANDER_EPILOGUE)) expect(ids.has(k), k).toBe(true);
  });
  it('세상의 그 뒤 카드는 제목과 본문이 있다', () => {
    expect(WORLD_EPILOGUE.length).toBeGreaterThanOrEqual(5);
    for (const e of WORLD_EPILOGUE) { expect(e.title.length).toBeGreaterThan(0); expect(e.text.length).toBeGreaterThan(20); }
  });
  it('마지막 작전을 한 번이라도 깨야 결말이 열린다', () => {
    expect(endingUnlocked({})).toBe(false);
    expect(endingUnlocked({ [ENDING_MISSION]: { clears: 0 } })).toBe(false);
    expect(endingUnlocked({ [ENDING_MISSION]: { clears: 1 } })).toBe(true);
  });
});
