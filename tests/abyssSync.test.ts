/** 5.27 기기 연동으로 합칠 때 진행 중인 심연 등반이 지워져 1층으로 돌아가던 문제 */
import { describe, expect, it } from 'vitest';
import { commanders, missions, researchNodes } from '../src/data/registry';
import { abyssPool, startAbyss } from '../src/data/abyssClimb';
import { createDefaultSave, importSaveJson } from '../src/store/saveManager';
import { mergeSaves } from '../src/store/mergeSave';
import type { SaveData } from '../src/engine/types';

const base = () => createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: commanders[0].id, deputyId: commanders[1].id });
const run = (floor: number) => ({ ...startAbyss(abyssPool(missions, () => 1), 7, commanders[0].id, 'normal')!, floor });
const at = (s: SaveData, t: string, runs = 0): SaveData => ({ ...s, updatedAt: t, records: { ...(s.records ?? { battles: 0, wins: 0, kills: 0, playSeconds: 0, winsBy: {} }), abyssRuns: runs } });

describe('심연 등반 기기 연동', () => {
  it('등반하지 않은 기기의 더 나중 저장과 합쳐도 등반이 남는다', () => {
    const climbing = at({ ...base(), abyss: run(8) }, '2026-12-20T01:00:00Z');
    const other = at(base(), '2026-12-20T02:00:00Z');
    expect(mergeSaves(climbing, other, researchNodes).abyss?.floor).toBe(8);
    expect(mergeSaves(other, climbing, researchNodes).abyss?.floor).toBe(8);
  });
  it('두 기기 모두 같은 등반이면 더 높이 오른 쪽', () => {
    const a = at({ ...base(), abyss: run(5) }, '2026-12-20T03:00:00Z');
    const b = at({ ...base(), abyss: run(9) }, '2026-12-20T01:00:00Z');
    expect(mergeSaves(a, b, researchNodes).abyss?.floor).toBe(9);
  });
  it('다른 기기에서 이미 끝낸 등반은 되살리지 않는다', () => {
    const stale = at({ ...base(), abyss: run(6) }, '2026-12-20T01:00:00Z', 2);
    const ended = at(base(), '2026-12-20T02:00:00Z', 3);
    expect(mergeSaves(stale, ended, researchNodes).abyss).toBeUndefined();
    expect(mergeSaves(ended, stale, researchNodes).abyss).toBeUndefined();
  });
  it('저장을 글로 바꿨다 다시 읽어도(다음 날 앱을 다시 열 때·내려받을 때) 등반이 그대로', () => {
    const r = { ...run(12), relics: ['x1', 'x2'], awaitingRelic: true, carry: { baseHp: 0.6, units: [{ defId: 'u1', hp: 0.5 }] } };
    const s = at({ ...base(), abyss: r }, '2026-12-19T23:00:00Z', 4);
    const back = importSaveJson(JSON.stringify(s));
    expect(back.ok).toBe(true);
    if (back.ok) {
      expect(back.data.abyss?.floor).toBe(12);
      expect(back.data.abyss?.relics).toEqual(['x1', 'x2']);
      expect(back.data.abyss?.awaitingRelic).toBe(true);
      expect(back.data.abyss?.carry.baseHp).toBeCloseTo(0.6);
    }
  });
  it('다음 날 처음 동기화: 다른 기기가 등반 없이 더 나중에 올린 저장이어도 등반이 남는다', () => {
    const ipad = at({ ...base(), abyss: run(7) }, '2026-12-19T23:00:00Z', 1);
    const tab = at(base(), '2026-12-20T09:00:00Z', 1);
    expect(mergeSaves(ipad, tab, researchNodes).abyss?.floor).toBe(7);
  });
});
