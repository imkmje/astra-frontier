import { describe, expect, it } from 'vitest';
import { commanders, progression, researchNodes } from '../src/data/registry';
import { createDefaultSave, sanitizeSave, setMastery } from '../src/store/saveManager';
import { mergeSaves } from '../src/store/mergeSave';

const base = () => {
  const s = createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: commanders[0].id, deputyId: commanders[1].id });
  const id = commanders[0].id;
  s.commanders[id] = { level: 10, exp: (progression.expToReachLevel[progression.maxCommanderLevel] ?? 0) + 5000 };
  return { s, id };
};

describe('지휘 숙련이 기기 연동에서 지워지지 않는다 (3.44.1)', () => {
  it('한쪽에서 찍은 숙련이 합친 뒤에도 남는다', () => {
    const { s, id } = base();
    const local = setMastery(s, id, { troops: 3, command: 2, signature: 0 }, progression);
    const remote = { ...s, updatedAt: '2099-01-01T00:00:00.000Z' }; // 상대 기기가 나중에 저장했어도
    const m = mergeSaves(local, remote, researchNodes);
    expect(m.commanders[id].mastery).toEqual({ troops: 3, command: 2, signature: 0 });
    expect(mergeSaves(remote, local, researchNodes).commanders[id].mastery).toEqual({ troops: 3, command: 2, signature: 0 });
  });
  it('나중에 다시 나눈 쪽을 따른다 (초기화 포함)', () => {
    const { s, id } = base();
    const a = setMastery(s, id, { troops: 5 }, progression);
    a.commanders[id].masteryAt = '2026-01-01T00:00:00.000Z';
    const b = setMastery(s, id, {}, progression);
    b.commanders[id].masteryAt = '2026-02-01T00:00:00.000Z';
    expect(mergeSaves(a, b, researchNodes).commanders[id].mastery).toBeUndefined();
  });
  it('저장했다 불러와도 남는다', () => {
    const { s, id } = base();
    const a = setMastery(s, id, { signature: 4 }, progression);
    const r = sanitizeSave(JSON.parse(JSON.stringify(a)));
    expect(r.commanders[id].mastery?.signature).toBe(4);
    expect(r.commanders[id].masteryAt).toBeTruthy();
  });
});
