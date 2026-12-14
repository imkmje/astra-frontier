// 5.3.1 3D 예열 목록: 이번 판에 나올 수 있는 병종을 빠짐없이 모으는가
import { describe, expect, it } from 'vitest';
import { commanderById, missions, unitById } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';
import { prewarmList } from '../src/render3d/prewarmList';

describe('3D 예열 목록 (5.3.1)', () => {
  const mission = missions.find((m) => m.id === 'ashDig')!;
  const { state: s } = createBattle({
    mission, loadout: { mainCommanderId: 'selin', deputyId: 'dp_hana', allyId: 'zarkan' },
    theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20, seed: 1,
  });
  const list = prewarmList(s, mission);

  it('주력 사령관 병력은 내 병력으로, AI 아군 병력은 AI 아군으로 들어간다', () => {
    for (const u of commanderById.get('selin')!.units.filter((x) => x.side === 'player'))
      expect(list.some((w) => w.id === u.id && w.ctl === 'player')).toBe(true);
    const z = commanderById.get('zarkan')!.units.find((x) => x.side === 'player')!;
    expect(list.some((w) => w.id === z.id && w.ctl === 'allyAI')).toBe(true);
  });
  it('작전의 적 병종이 적으로 들어간다', () => {
    expect(list.some((w) => w.ctl === 'enemyAI' && w.side === 'enemy')).toBe(true);
  });
  it('시작할 때 있는 유닛은 모두 들어 있고, 모든 항목은 실제 병종이며 겹치지 않는다', () => {
    for (const u of s.units) expect(list.some((w) => w.id === u.defId && w.ctl === u.controller)).toBe(true);
    for (const w of list) expect(unitById.has(w.id)).toBe(true);
    expect(new Set(list.map((w) => `${w.id}:${w.ctl}`)).size).toBe(list.length);
  });
});
