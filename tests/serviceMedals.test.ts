/** 4.81 사령관 출격 훈장: 10·30·60승, 도전 과제 완수 */
import { describe, expect, it } from 'vitest';
import { SERVICE_MEDALS, nextServiceMedal, serviceMedalsGained } from '../src/data/serviceMedals';
import { applyBattleRecords, emptyRecords } from '../src/store/records';
import { createDefaultSave } from '../src/store/saveManager';

describe('출격 훈장 (4.81)', () => {
  it('문턱을 넘는 판에만 준다', () => {
    expect(serviceMedalsGained(9, 10).map((m) => m.id)).toEqual(['svc_bronze']);
    expect(serviceMedalsGained(10, 11)).toEqual([]);
    expect(nextServiceMedal(10)?.wins).toBe(30);
    expect(nextServiceMedal(999)).toBeUndefined();
    expect(SERVICE_MEDALS.map((m) => m.wins)).toEqual([10, 30, 60]);
  });
  it('10번째 승리에서 개척 데이터가 들어온다', () => {
    const base = createDefaultSave({ commanderIds: ['borea'], mainCommanderId: 'borea', deputyId: 'dp_hana' });
    const save = { ...base, records: { ...emptyRecords(), winsBy: { borea: 9 } } };
    const f = { missionId: 'frostLanding', victory: true, difficulty: 'normal' as const, time: 300, kills: 50, baseHpRatio: 1, allBonus: false,
      daily: false, chapterMissions: {}, commanderIds: ['borea'], mainCommanderId: 'borea', noReward: false };
    const r = applyBattleRecords(save, f as Parameters<typeof applyBattleRecords>[1]);
    expect(r.awards?.map((a) => a.name)).toContain('동 출격 훈장');
    expect(r.save.account.frontierData).toBe(save.account.frontierData + 300);
    const again = applyBattleRecords(r.save, f as Parameters<typeof applyBattleRecords>[1]);
    expect(again.awards ?? []).toEqual([]);
  });
});
