import { describe, it, expect } from 'vitest';
import { commanders } from '../src/data/registry';
import { kitFor, ORIGIN_KITS } from '../src/render3d/originKits';

describe('기원별 유닛 외형', () => {
  it('네 기원 모두 장식 묶음이 있다', () => {
    expect(Object.keys(ORIGIN_KITS).sort()).toEqual(['echo', 'frost', 'phase', 'scrap', 'stellar']);
  });
  it('기원이 있는 사령관은 장식 묶음을 받는다', () => {
    for (const c of commanders) if (['위상', '항성', '잔향', '고철', '서리'].includes(c.origin ?? '')) expect(kitFor(c.id), c.id).toBeDefined();
  });
  it('모르는 사령관이면 장식 없음', () => {
    expect(kitFor('nobody')).toBeUndefined();
    expect(kitFor(undefined)).toBeUndefined();
  });
});

import { DEFENSE_SETS, defenseIdsFor } from '../src/data/defenses';
import { unitById, missions } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';

describe('기원별 방어 시설 (3.28)', () => {
  it('모든 기원 목록의 시설이 실제로 있고, 기원끼리 겹치지 않는다', () => {
    const seen = new Set<string>();
    for (const ids of Object.values(DEFENSE_SETS)) for (const id of ids!) {
      expect(unitById.get(id), id).toBeDefined();
      expect(seen.has(id), id).toBe(false); seen.add(id);
    }
  });
  it('기원이 없으면 강철 목록', () => {
    expect(defenseIdsFor(undefined)).toEqual(['df_turret', 'df_mortar']);
    expect(defenseIdsFor('위상')).toEqual(['df_phasePrism', 'df_phaseLance']);
  });
});

describe('전투의 [건설] 목록은 주력 사령관 기원을 따른다', () => {
  it('베일(위상) → 위상 시설, 로건(강철) → 기본 시설', () => {
    const mk = (id: string) => createBattle({
      mission: missions[0], loadout: { mainCommanderId: id, deputyId: undefined, allyId: undefined } as never,
      theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: 5, allyLevel: 5,
    }).state;
    expect(mk('veil').defenseIds).toEqual(['df_phasePrism', 'df_phaseLance']);
    expect(mk('logan').defenseIds).toEqual(['df_turret', 'df_mortar']);
    expect(mk('borea').defenseIds).toEqual(['df_frostSpire', 'df_hailMortar']);
  });
});

import { buildOriginModel } from '../src/render3d/originModels';
import { classify } from '../src/render3d/units3d';
import { commanders as allCommanders } from '../src/data/registry';

describe('기원 전용 모델 (3.29)', () => {
  it('위상·항성·잔향·고철 사령관의 지상 병종은 모두 전용 모델을 받는다', () => {
    const KIT: Record<string, 'phase' | 'stellar' | 'echo' | 'scrap'> = { 위상: 'phase', 항성: 'stellar', 잔향: 'echo', 고철: 'scrap' };
    for (const c of allCommanders) {
      const kit = c.origin ? KIT[c.origin] : undefined;
      if (!kit) continue;
      for (const u of c.units) {
        const { kind } = classify(u);
        if (!['soldier', 'apc', 'tank', 'walker'].includes(kind)) continue;
        for (const ph of [-1, 0.25]) {
          const m = buildOriginModel(kit, kind, ph, 0x55ccff);
          expect(m, `${c.id}/${u.id}/${kind}`).not.toBeNull();
          if (m && 'vehicle' in m) { expect(m.vehicle.turret).toBeDefined(); expect(m.vehicle.barrelTip).toBeDefined(); }
        }
      }
    }
  });
});
