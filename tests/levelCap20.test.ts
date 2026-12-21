/** 4.25 만렙 20: 레벨표 · 11~20 보상 · 15레벨 교리 · 20레벨 강화판 · 저장 레벨 따라잡기 */
import { describe, expect, it } from 'vitest';
import { commanders } from '../src/data/registry';
import { progression } from '../src/data/upgrades';
import { masteryPoints } from '../src/data/mastery';
import { APEX_LEVEL, ULT_EFFECT_SCALE, isApex } from '../src/data/levelsBeyond';
import { skillTweakOf, perkModifiers } from '../src/engine/perks';
import { levelFromExp, reconcileSave, sanitizeSave } from '../src/store/saveManager';
import { readFileSync, readdirSync } from 'node:fs';
const ENGINE_SRC = readdirSync('src/engine').filter((f) => f.endsWith('.ts')).map((f) => readFileSync(`src/engine/${f}`, 'utf8')).join('\n');

describe('만렙 20 (4.25)', () => {
  it('레벨표는 20까지, 한 칸씩 늘어난다', () => {
    expect(progression.maxCommanderLevel).toBe(20);
    const t = progression.expToReachLevel;
    expect(t).toHaveLength(21);
    for (let l = 3; l <= 20; l++) expect(t[l]).toBeGreaterThan(t[l - 1]);
    expect(levelFromExp(t[20], progression)).toBe(20);
    expect(levelFromExp(t[20] - 1, progression)).toBe(19);
  });

  it('모든 사령관이 1~20레벨 보상을 가진다', () => {
    for (const c of commanders) {
      const lv = new Set(c.levels.map((l) => l.level));
      for (let l = 1; l <= 20; l++) expect(lv.has(l), `${c.id} Lv.${l}`).toBe(true);
    }
  });

  it('15레벨 교리가 사령관마다 하나씩 있다', () => {
    for (const c of commanders) {
      const d = (c.doctrines ?? []).filter((x) => x.unlockLevel === 15);
      expect(d, c.id).toHaveLength(1);
      // 수치 없이 엔진이 직접 처리하는 교리(5.28 개편)는 엔진 코드에 그 id 가 있어야 한다
      if (d[0].modifiers.length === 0) expect(ENGINE_SRC.includes(`${d[0].id}:`) || ENGINE_SRC.includes(`'${d[0].id}'`), d[0].id).toBe(true);
      expect(d[0].description).toContain('대신');
    }
  });

  it('20레벨에 마지막 스킬이 강화판이 된다', () => {
    for (const c of commanders) {
      const ult = c.skills[c.skills.length - 1];
      expect(skillTweakOf(c, 19, ult.id).effectScale).toBeCloseTo(skillTweakOf(c, 10, ult.id).effectScale);
      expect(skillTweakOf(c, 20, ult.id).effectScale).toBeCloseTo(skillTweakOf(c, 19, ult.id).effectScale * ULT_EFFECT_SCALE);
    }
    expect(isApex(APEX_LEVEL)).toBe(true);
    expect(isApex(19)).toBe(false);
  });

  it('11~20 강화는 그 사령관 병력에만 걸린다', () => {
    const c = commanders.find((x) => x.id === 'borea')!;
    const extra = perkModifiers(c, 20).length - perkModifiers(c, 10).length;
    expect(extra).toBe(9);
    const hp = perkModifiers(c, 20).filter((m) => m.stat === 'maxHp' && m.filter?.unitIds?.includes('bor_rifle'));
    expect(hp.length).toBeGreaterThanOrEqual(2);
  });

  it('숙련은 20레벨이 넘은 뒤부터 쌓인다', () => {
    const cap = progression.expToReachLevel[20];
    expect(masteryPoints(cap - 1, progression)).toBe(0);
    expect(masteryPoints(progression.expToReachLevel[10] + 5000, progression)).toBe(0); // 예전에는 10점이던 경험치
    expect(masteryPoints(cap + 1000, progression)).toBe(2);
  });

  it('저장된 레벨이 10에 묶여 있어도 경험치만큼 따라 올라간다', () => {
    const raw = { version: 99, commanders: { borea: { level: 10, exp: 12200, mastery: { troops: 5 } } } };
    const s = sanitizeSave(raw, 20);
    expect(s.commanders.borea.level).toBe(10);
    expect(s.commanders.borea.mastery?.troops).toBe(5); // 숙련 배분은 지우지 않는다(쓸 때만 막힘)
    const r = reconcileSave(s, { commanderIds: ['borea'], researchNodeIds: [], expTable: progression.expToReachLevel });
    expect(r.commanders.borea.level).toBe(16);
  });
});
