/** 4.27.1: 기기 연동 중에 교리 선택이 되돌아가지 않는다 */
import { describe, expect, it } from 'vitest';
import { keepDeviceChoices, mergeSaves } from '../src/store/mergeSave';
import { createDefaultSave } from '../src/store/saveManager';
import { researchNodes } from '../src/data/registry';
import type { SaveData } from '../src/engine/types';

const make = (at: string, doctrine?: string): SaveData => {
  const s = createDefaultSave({ commanderIds: ['borea'], mainCommanderId: 'borea', deputyId: 'dp_hana' } as never);
  s.updatedAt = at;
  s.commanders.borea = { level: 6, exp: 2100, ...(doctrine ? { doctrine } : {}) };
  return s;
};

describe('교리 선택 연동 (4.27.1)', () => {
  it('나중에 저장한 쪽이 기본 패시브를 골랐으면 다른 기기 교리로 되돌아가지 않는다', () => {
    const phone = make('2026-12-11T10:00:00Z', 'bor_docDeep');
    const tablet = make('2026-12-11T11:00:00Z');
    expect(mergeSaves(tablet, phone, researchNodes).commanders.borea.doctrine).toBeUndefined();
  });

  it('기기 시계가 앞선 다른 기기의 옛 선택보다 이 기기에서 고른 교리가 남는다', () => {
    const mine = make('2026-12-11T10:00:00Z', 'bor_docWinter');
    const other = make('2026-12-11T12:00:00Z', 'bor_docDeep'); // 시계가 두 시간 빠른 기기
    const merged = mergeSaves(mine, other, researchNodes);
    expect(merged.commanders.borea.doctrine).toBe('bor_docDeep');
    const kept = keepDeviceChoices(merged, mine);
    expect(kept.commanders.borea.doctrine).toBe('bor_docWinter');
    expect(kept.commanders.borea.exp).toBe(2100);
    const passive = keepDeviceChoices(merged, make('2026-12-11T10:00:00Z'));
    expect(passive.commanders.borea.doctrine).toBeUndefined();
  });
});
