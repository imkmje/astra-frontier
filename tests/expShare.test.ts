/* 3.36.1: 경험치 나눔 — 주력 100%, 부관(사령관) 50%, AI 협동 사령관 50% */
import { describe, it, expect } from 'vitest';
import { applyEndlessResult, applyMissionResult, createDefaultSave, expRecipients } from '../src/store/saveManager';
import { commanders, missions, progression } from '../src/data/registry';

const ids = commanders.map((c) => c.id);

describe('경험치 나눔 (3.36.1)', () => {
  it('주력·부관·협동 순서로, 주력만 100% 나머지는 50%', () => {
    expect(expRecipients({ mainCommanderId: 'magna', deputyId: 'grit', allyId: 'echo' }, ids)).toEqual([
      { id: 'magna', role: 'main', ratio: 1 }, { id: 'grit', role: 'deputy', ratio: 0.5 }, { id: 'echo', role: 'ally', ratio: 0.5 },
    ]);
  });

  it('부관 전용 인물은 빠지고, 같은 사령관은 한 번만 받는다', () => {
    const r = expRecipients({ mainCommanderId: 'magna', deputyId: 'dp_hana', allyId: 'magna' }, ids);
    expect(r).toEqual([{ id: 'magna', role: 'main', ratio: 1 }]);
    expect(expRecipients({ mainCommanderId: 'magna', deputyId: 'dp_hana', allyId: 'nox' }, ids).map((x) => x.ratio)).toEqual([1, 0.5]);
  });

  it('미션 결과: 협동 사령관도 주력의 절반을 받는다', () => {
    const save = createDefaultSave({ commanderIds: ids, mainCommanderId: 'magna', deputyId: 'grit' });
    const m = missions.find((x) => x.mode !== 'endless')!;
    const who = expRecipients({ mainCommanderId: 'magna', deputyId: 'grit', allyId: 'echo' }, ids).map((r) => r.id);
    const out = applyMissionResult(save, { missionId: m.id, commanderIds: who, rewards: { ...m.rewards, firstClearBonus: undefined }, clearTimeSec: 300, victory: true, progression });
    const main = out.save.commanders.magna.exp;
    expect(main).toBeGreaterThan(0);
    expect(out.save.commanders.grit.exp).toBe(Math.round(main * 0.5));
    expect(out.save.commanders.echo.exp).toBe(Math.round(main * 0.5));
    expect(out.save.commanders.nox.exp).toBe(0);
  });

  it('무한 모드 결과도 같다', () => {
    const save = createDefaultSave({ commanderIds: ids, mainCommanderId: 'magna', deputyId: 'grit' });
    const m = missions.find((x) => x.mode === 'endless')!;
    const out = applyEndlessResult(save, { missionId: m.id, commanderIds: ['magna', 'echo'], wavesCleared: 5, reward: { commanderExp: 200, frontierData: 10 }, progression });
    expect(out.save.commanders.magna.exp).toBe(200);
    expect(out.save.commanders.echo.exp).toBe(100);
  });
});
