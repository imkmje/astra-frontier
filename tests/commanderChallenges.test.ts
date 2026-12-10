import { describe, expect, it } from 'vitest';
import { COMMANDER_CHALLENGES, challengesOf, earnedTitle, COMMANDER_TITLE } from '../src/data/commanderChallenges';
import { commanders } from '../src/data/registry';
import { applyBattleRecords } from '../src/store/records';
import { sanitizeSave } from '../src/store/saveManager';

const facts = (over: Record<string, unknown> = {}) => ({
  missionId: 'm1', victory: true, difficulty: 'normal' as const, time: 600, kills: 40, baseHpRatio: 0.8, allBonus: false,
  daily: false, doctrine: false, endless: false, chapterMissions: {}, commanderIds: commanders.map((c) => c.id),
  mainCommanderId: 'borea', noReward: false, mechanicUses: 0, ...over,
});

describe('4.11 사령관별 도전 과제', () => {
  it('모든 사령관에게 4개씩, id 는 겹치지 않고 칭호가 있다', () => {
    for (const c of commanders) {
      expect(challengesOf(c.id).length, c.id).toBe(4);
      expect(COMMANDER_TITLE[c.id], c.id).toBeTruthy();
    }
    expect(new Set(COMMANDER_CHALLENGES.map((c) => c.id)).size).toBe(COMMANDER_CHALLENGES.length);
    const ids = new Set(commanders.map((c) => c.id));
    for (const c of COMMANDER_CHALLENGES) expect(ids.has(c.commanderId), c.commanderId).toBe(true);
  });

  it('그 사령관이 주력일 때만 이룬다', () => {
    const s = sanitizeSave({});
    const a = applyBattleRecords(s, facts({ mainCommanderId: 'skadi' }));
    expect(a.unlocked.map((u) => u.id)).toContain('cc_skadi_win');
    expect(a.unlocked.map((u) => u.id)).not.toContain('cc_borea_win');
  });

  it('고유 장치 횟수·어려움·고유 과제를 판정한다', () => {
    const s = sanitizeSave({});
    const r = applyBattleRecords(s, facts({ difficulty: 'hard', mechanicUses: 6, baseHpRatio: 0.95 }));
    const ids = r.unlocked.map((u) => u.id);
    expect(ids).toEqual(expect.arrayContaining(['cc_borea_win', 'cc_borea_mech', 'cc_borea_hard', 'cc_borea_sig']));
    expect(r.title).toBe(COMMANDER_TITLE.borea);
    expect(earnedTitle('borea', r.save.achievements)).toBe(COMMANDER_TITLE.borea);
    // 같은 판을 또 해도 칭호를 다시 주지 않는다
    expect(applyBattleRecords(r.save, facts({ difficulty: 'hard', mechanicUses: 6, baseHpRatio: 0.95 })).title).toBeUndefined();
  });

  it('패배·보상 없는 출격·끝없는 전선은 승리 과제를 주지 않는다', () => {
    const s = sanitizeSave({});
    expect(applyBattleRecords(s, facts({ victory: false })).unlocked.some((u) => u.id.startsWith('cc_'))).toBe(false);
    expect(applyBattleRecords(s, facts({ noReward: true })).unlocked).toHaveLength(0);
    expect(applyBattleRecords(s, facts({ endless: true, difficulty: 'hard' })).unlocked.map((u) => u.id)).not.toContain('cc_borea_hard');
  });

  it('고유 장치가 없는 사령관은 대신 전선 유지 과제', () => {
    expect(challengesOf('morgan').map((c) => c.id)).toContain('cc_morgan_normal');
  });
});
