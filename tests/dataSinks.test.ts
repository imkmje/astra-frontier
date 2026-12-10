import { describe, expect, it } from 'vitest';
import { sanitizeSave, trainCommander, trainCost, buyUnitColor, levelFromExp, TRAIN_EXP } from '../src/store/saveManager';
import { mergeSaves } from '../src/store/mergeSave';
import { progression, researchNodes } from '../src/data/registry';
import { UNIT_COLORS, colorUnlocked } from '../src/data/cosmetics';

const base = (data: number, exp = 0) => {
  const s = sanitizeSave({ account: { frontierData: data, research: {} }, commanders: { nox: { level: 1, exp } } });
  return s;
};

describe('4.10 개척 데이터 쓸 곳', () => {
  it('옛 저장(새 항목 없음)도 그대로 열린다', () => {
    const s = sanitizeSave({ saveVersion: 2, account: { frontierData: 50, research: {} } });
    expect(s.account.frontierData).toBe(50);
    expect(s.account.ownedColors).toBeUndefined();
    expect(s.account.spent).toBeUndefined();
  });

  it('산 색·쓴 데이터는 저장되고 이상한 값은 걸러진다', () => {
    const s = sanitizeSave({ account: { frontierData: 1, research: {}, ownedColors: ['jade', 3, '', 'jade'], spent: -5 } });
    expect(s.account.ownedColors).toEqual(['jade']);
    expect(s.account.spent).toBeUndefined();
  });

  it('훈련: 데이터를 내고 경험치를 얻는다, 레벨이 오를수록 비싸다', () => {
    const r = trainCommander(base(500), 'nox', progression);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.save.account.frontierData).toBe(500 - trainCost(1));
    expect(r.save.commanders.nox.exp).toBe(TRAIN_EXP);
    expect(r.save.account.spent).toBe(trainCost(1));
    expect(trainCost(5)).toBeGreaterThan(trainCost(1));
  });

  it('훈련: 최대 레벨을 넘지 않고, 최대면 살 수 없다', () => {
    const cap = progression.expToReachLevel[progression.maxCommanderLevel];
    const r = trainCommander(base(9999, cap - 10), 'nox', progression);
    expect(r.ok && r.save.commanders.nox.exp).toBe(cap);
    if (!r.ok) return;
    expect(levelFromExp(r.save.commanders.nox.exp, progression)).toBe(progression.maxCommanderLevel);
    expect(trainCommander(r.save, 'nox', progression).ok).toBe(false);
  });

  it('훈련: 데이터가 모자라면 거절', () => {
    expect(trainCommander(base(10), 'nox', progression).ok).toBe(false);
  });

  it('부대 색: 사야 쓸 수 있다, 두 번 살 수 없다', () => {
    const c = UNIT_COLORS.find((x) => x.price !== undefined)!;
    const s0 = base(1000);
    expect(colorUnlocked(c, {}, s0.account.ownedColors)).toBe(false);
    const r = buyUnitColor(s0, c.id, c.price!);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(colorUnlocked(c, {}, r.save.account.ownedColors)).toBe(true);
    expect(r.save.account.frontierData).toBe(1000 - c.price!);
    expect(buyUnitColor(r.save, c.id, c.price!).ok).toBe(false);
  });

  it('파는 색은 빨강·주황이 아니다 (적 색과 헷갈리지 않게)', () => {
    for (const c of UNIT_COLORS.filter((x) => x.price !== undefined)) {
      const n = parseInt(c.color.slice(1), 16);
      const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
      expect(r > 200 && g < 150 && b < 150).toBe(false);
    }
  });

  it('두 기기 합치기: 쓴 데이터를 반영하고 산 색은 합친다', () => {
    const a0 = base(500);
    const r = buyUnitColor(a0, 'jade', 120);
    if (!r.ok) throw new Error();
    const b = { ...a0, account: { ...a0.account, ownedColors: ['deep'] } };
    const m = mergeSaves(r.save, b, researchNodes);
    expect(m.account.ownedColors?.sort()).toEqual(['deep', 'jade']);
    expect(m.account.frontierData).toBe(380);
  });
});
