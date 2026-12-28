import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';

describe('작전 설명과 「알아 둘 것」 (5.183)', () => {
  it('작전 설명은 190자, 알아 둘 것은 한 줄 85자에 세 줄을 넘지 않는다', () => {
    for (const m of missions) {
      expect(m.briefing.length, `${m.name} 설명`).toBeLessThanOrEqual(190);
      expect((m.notes ?? []).length, `${m.name} 줄 수`).toBeLessThanOrEqual(3);
      for (const n of m.notes ?? []) expect(n.length, `${m.name}: ${n}`).toBeLessThanOrEqual(85);
    }
  });
  it('같은 말을 설명과 알아 둘 것에 되풀이하지 않는다', () => {
    const lines = (t: string) => t.split(/(?<=[.다라])\s/).map((x) => x.trim()).filter((x) => x.length > 8);
    for (const m of missions) for (const n of m.notes ?? []) for (const x of lines(n)) expect(m.briefing.includes(x), `${m.name}: ${x}`).toBe(false);
  });
});
