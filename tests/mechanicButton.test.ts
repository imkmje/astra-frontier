/** 5.135 고유 장치 설명·안내문: 문장으로 끝나고, 그림이 빠지지 않는다 */
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';
import { endDot } from '../src/ui/endDot';
import { mechanicInfo } from '../src/ui/MechanicButton';

const front = missions.find((m) => m.id === 'endlessFront')!;

describe('고유 장치 단추 (5.135)', () => {
  it('빠진 마침표만 채운다', () => {
    expect(endDot('눌러 보세요')).toBe('눌러 보세요.');
    expect(endDot('적을 벱니다')).toBe('적을 벱니다.');
    expect(endDot('적을 벱니다.')).toBe('적을 벱니다.');
    expect(endDot('도끼가 돌아옵니다! 길에 적 3')).toBe('도끼가 돌아옵니다! 길에 적 3');
    expect(endDot('준비 완료')).toBe('준비 완료');
  });
  it.each(commanders.map((c) => [c.name, c.id]))('%s: 쓰는 법이 온전한 문장이고 그림이 있다', (_, id) => {
    const { state } = createBattle({ mission: front, loadout: { mainCommanderId: id, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20 });
    const info = mechanicInfo(state)!;
    expect(info.how).toMatch(/[.!)]$/);
    expect(existsSync(`src/assets/icons/mech_${id}.webp`), `mech_${id}`).toBe(true);
    expect(existsSync(`src/assets/icons/ult_${id}.webp`), `ult_${id}`).toBe(true);
  });
});
