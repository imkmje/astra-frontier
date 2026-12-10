/** 3.20.0: 지휘 숙련 (레벨 10 이후 숙련 점수 → 세 갈래) + 새 궤도 연구 */
import { describe, expect, it } from 'vitest';
import { commanders, missions, progression, researchNodes } from '../src/data/registry';
import {
  MASTERY_EXP_PER_POINT, MASTERY_MAX_POINTS, MASTERY_TRACKS, MASTERY_TREES, clampMastery, expToNextPoint, masteryPoints, masteryModifiers,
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
  it('레벨 10 뒤 500 경험치마다 1점, 최대 30점', () => {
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

  it('수정자형 갈래는 전투 수정자로 들어간다 (모르간 생산 시간·세라프 공중 공격력)', () => {
    const base = battle('morgan');
    const s = battle('morgan', { main: { troops: 0, command: 10, signature: 0 } });
    expect(resolveGlobal('buildTime', 100, s.modifiers.player)).toBeCloseTo(resolveGlobal('buildTime', 100, base.modifiers.player) * 0.8, 5);
    const air = masteryModifiers({ id: 'seraph' }, { troops: 0, command: 0, signature: 10 });
    expect(air).toEqual([{ stat: 'attackDamage', op: 'mul', value: 0.15, filter: { side: 'player', tagsAny: ['air'] } }]);
    // 리엔 잔향 파동은 리엔 병력에만
    const rien = commanders.find((c) => c.id === 'rien')!;
    const echo = masteryModifiers(rien, { troops: 5, command: 0, signature: 0 });
    expect(echo[0].filter?.unitIds).toEqual(rien.units.map((u) => u.id));
  });

  it('장치형 갈래는 전용 장치 수치를 바꾼다 (주력·AI 아군 따로, 여러 갈래가 겹친다)', () => {
    const plain = mechanicOf(battle('veil'), 'player');
    const s = battle('veil', { main: { troops: 0, command: 10, signature: 10 } }, 'helia');
    const m = mechanicOf(s, 'player');
    if (m?.type !== 'phaseGate' || plain?.type !== 'phaseGate') throw new Error('관문 아님');
    expect(m.recharge).toBeCloseTo(plain.recharge * 0.7, 5);
    // 3.45 범위 성장: 숙련 점수만큼 반경이 더 넓어진다 (두 전투의 배수 비율을 곱한다)
    const ps = battle('veil');
    expect(m.radius).toBeCloseTo(plain.radius * 1.3 * (s.areaMul!.player! / ps.areaMul!.player!), 5);
    const lens = mechanicOf(s, 'allyAI');
    const lensDef = commanders.find((c) => c.id === 'helia')!.mechanic;
    if (lens?.type !== 'solarLens' || lensDef?.type !== 'solarLens') throw new Error('렌즈 아님');
    expect(lens.radius).toBeCloseTo(lensDef.radius * s.areaMul!.allyAI!, 5);
    const s2 = battle('veil', { ally: { troops: 5, command: 0, signature: 0 } }, 'helia');
    const l2 = mechanicOf(s2, 'allyAI');
    if (l2?.type !== 'solarLens') throw new Error('렌즈 아님');
    expect(l2.radius).toBeCloseTo(lensDef.radius * 1.1 * s2.areaMul!.allyAI!, 5);
  });

  it('셀린 흡수 갈래는 변이를 더 빨리 채운다 (필요량이 줄어든다)', () => {
    const selin = commanders.find((c) => c.id === 'selin')!;
    const m = MASTERY_TREES.selin.signature.mechanic!(selin.mechanic!, 10);
    if (m.type !== 'biomass' || selin.mechanic?.type !== 'biomass') throw new Error('생체량 아님');
    expect(m.capacity).toBeLessThan(selin.mechanic.capacity);
  });

  it('사령관마다 세 갈래가 모두 있고, 이름이 서로 겹치지 않으며, 장치형은 그 사령관 장치와 맞는다', () => {
    const names = new Set<string>();
    for (const c of commanders) {
      const tree = MASTERY_TREES[c.id];
      expect(tree, c.id).toBeDefined();
      for (const k of MASTERY_TRACKS) {
        const t = tree[k];
        expect(!!t.mechanic || !!t.modifiers, `${c.id}.${k}`).toBe(true);
        expect(names.has(t.name), t.name).toBe(false);
        names.add(t.name);
        if (t.mechanic) {
          expect(c.mechanic, c.id).toBeDefined();
          expect(t.mechanic(c.mechanic!, 10), `${c.id}.${k}`).not.toEqual(c.mechanic);
        }
      }
    }
  });

  it('3.20 이어 하기 저장(숫자 하나)도 읽는다', () => {
    const s = battle('logan');
    s.mastery = { player: 4 };
    const m = mechanicOf(s, 'player');
    const plain = commanders.find((c) => c.id === 'logan')!.mechanic;
    expect(m).not.toEqual(plain);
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

describe('3.23 숙련 점수 필요 경험치', () => {
  it('점수당 500, 30점 전부는 레벨 10 뒤 15,000', () => {
    expect(MASTERY_EXP_PER_POINT).toBe(500);
    expect(masteryPoints(CAP + 15000, progression)).toBe(30);
    expect(masteryPoints(CAP + 14999, progression)).toBe(29);
  });
});
