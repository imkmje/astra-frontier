/** 3.20.0: 지휘 숙련 (레벨 10 이후 숙련 점수 → 세 갈래) + 새 궤도 연구 */
import { describe, expect, it } from 'vitest';
import { commanders, missions, progression, researchNodes } from '../src/data/registry';
import {
  MASTERY_EXP_PER_POINT, MASTERY_MAX_POINTS, SIGNATURES, clampMastery, expToNextPoint, masteryPoints, masteryModifiers,
} from '../src/data/mastery';
import { createBattle } from '../src/engine/simulation';
import { mechanicOf } from '../src/engine/mechanics';
import { resolveGlobal } from '../src/engine/stats';
import { researchModifiers } from '../src/engine/perks';
import { createDefaultSave, masteryFor, sanitizeSave, setMastery } from '../src/store/saveManager';

const CAP = progression.expToReachLevel[progression.maxCommanderLevel];
const battle = (main: string, mastery?: Parameters<typeof createBattle>[0]['mastery'], ally?: string) => createBattle({
  mission: missions[0], loadout: { mainCommanderId: main, deputyId: 'dp_hana', allyId: ally }, theme: { player: '#fff', enemy: '#f00' },
  commanderLevel: 10, allyLevel: 10, mastery,
}).state;

describe('3.20 지휘 숙련', () => {
  it('레벨 10 뒤 1,600 경험치마다 1점, 최대 30점', () => {
    expect(masteryPoints(CAP - 1, progression)).toBe(0);
    expect(masteryPoints(CAP + MASTERY_EXP_PER_POINT - 1, progression)).toBe(0);
    expect(masteryPoints(CAP + MASTERY_EXP_PER_POINT, progression)).toBe(1);
    expect(masteryPoints(CAP + 999999, progression)).toBe(MASTERY_MAX_POINTS);
    expect(expToNextPoint(CAP + 100, progression)).toBe(MASTERY_EXP_PER_POINT - 100);
    expect(expToNextPoint(CAP + 999999, progression)).toBe(0);
  });

  it('갈래마다 10점, 합은 가진 점수까지만', () => {
    expect(clampMastery({ troops: 15, command: 3, signature: 2 }, 30)).toEqual({ troops: 10, command: 3, signature: 2 });
    expect(clampMastery({ troops: 5, command: 5, signature: 5 }, 8)).toEqual({ troops: 5, command: 3, signature: 0 });
    expect(clampMastery({ troops: -3, command: 1.7, signature: NaN }, 30)).toEqual({ troops: 0, command: 1, signature: 0 });
  });

  it('배분은 저장되고, 다시 읽어도 남으며, 점수가 모자라면 잘린다', () => {
    let s = createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: 'veil', deputyId: 'dp_hana' });
    s = { ...s, commanders: { ...s.commanders, veil: { ...s.commanders.veil, level: 10, exp: CAP + 5 * MASTERY_EXP_PER_POINT } } };
    s = setMastery(s, 'veil', { troops: 3, command: 4, signature: 9 }, progression);
    expect(s.commanders.veil.mastery).toEqual({ troops: 3, command: 2, signature: 0 });
    const back = sanitizeSave(JSON.parse(JSON.stringify(s)));
    expect(back.commanders.veil.mastery).toEqual({ troops: 3, command: 2, signature: 0 });
    // 되돌리기 (공짜)
    s = setMastery(s, 'veil', { troops: 0, command: 0, signature: 0 }, progression);
    expect(s.commanders.veil.mastery).toBeUndefined();
    expect(masteryFor(s, 'veil', progression)).toBeUndefined();
  });

  it('병력 단련·지휘 숙달이 전투 수정자로 들어간다', () => {
    const base = battle('logan');
    const s = battle('logan', { main: { troops: 10, command: 10, signature: 0 } });
    expect(resolveGlobal('skillCooldown', 1, s.modifiers.player)).toBeCloseTo(resolveGlobal('skillCooldown', 1, base.modifiers.player) * 0.85, 5);
    expect(masteryModifiers({ id: 'logan' }, { troops: 10, command: 0, signature: 0 })).toEqual([
      { stat: 'maxHp', op: 'mul', value: 0.1, filter: { side: 'player' } },
    ]);
  });

  it('고유 특성은 전용 장치 수치를 바꾼다 (주력·AI 아군 따로)', () => {
    const plain = mechanicOf(battle('veil'), 'player');
    const s = battle('veil', { main: { troops: 0, command: 0, signature: 10 } }, 'helia');
    const m = mechanicOf(s, 'player');
    expect(plain?.type).toBe('phaseGate');
    if (m?.type !== 'phaseGate' || plain?.type !== 'phaseGate') throw new Error('관문 아님');
    expect(m.recharge).toBeCloseTo(plain.recharge * 0.7, 5);
    // 아군 헬리아는 숙련 없음 → 원래 반경
    const lens = mechanicOf(s, 'allyAI');
    expect(lens).toBe(commanders.find((c) => c.id === 'helia')!.mechanic);
    // 아군 헬리아 숙련
    const s2 = battle('veil', { ally: { troops: 0, command: 0, signature: 5 } }, 'helia');
    const l2 = mechanicOf(s2, 'allyAI');
    if (l2?.type !== 'solarLens' || lens?.type !== 'solarLens') throw new Error('렌즈 아님');
    expect(l2.radius).toBeCloseTo(lens.radius * 1.1, 5);
  });

  it('모든 사령관에게 고유 특성이 있고, 장치형 특성은 그 사령관 장치와 맞는다', () => {
    for (const c of commanders) {
      const sig = SIGNATURES[c.id];
      expect(sig, c.id).toBeDefined();
      expect(!!sig.mechanic || !!sig.modifiers, c.id).toBe(true);
      if (sig.mechanic) {
        expect(c.mechanic, c.id).toBeDefined();
        expect(sig.mechanic(c.mechanic!, 10), c.id).not.toEqual(c.mechanic);
      }
    }
  });
});

describe('3.20 새 궤도 연구', () => {
  it('다섯 갈래가 추가되고 선행 연구가 실제로 있다', () => {
    const ids = ['rs_lightDrive', 'rs_assemblyLine', 'rs_standardParts', 'rs_compositeArmor', 'rs_nanoRepair'];
    for (const id of ids) expect(researchNodes.some((n) => n.id === id), id).toBe(true);
    for (const n of researchNodes) for (const r of n.requires ?? []) expect(researchNodes.some((x) => x.id === r.nodeId), r.nodeId).toBe(true);
    const mods = researchModifiers({ rs_assemblyLine: 3, rs_lightDrive: 2 });
    expect(resolveGlobal('buildTime', 100, mods)).toBeCloseTo(100 * 0.96 ** 3, 5);
  });
});
