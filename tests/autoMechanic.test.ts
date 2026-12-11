/** 4.26: 주력 사령관의 고유 장치도 자동으로 쓸 수 있다 (AI 아군과 같은 판단) */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { createBattle, step } from '../src/engine/simulation';
import { mechanicOf, mstate } from '../src/engine/mechanics';
import { spawnUnit } from '../src/engine/spawn';

function battle(main: string) {
  const mission = missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: main, deputyId: 'dp_hana' }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: 10,
  });
  return { s, ctx };
}

/** 내 병력 곁에 적을 세우고 n초 돌린다 */
function fight(main: string, auto: boolean, sec = 12) {
  const { s, ctx } = battle(main);
  s.auto.mechanic = auto;
  mstate(s, 'player').charge = 1;
  const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
  const c = mine[0].pos;
  for (let i = 0; i < 8; i++) expect(spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: c.x + 140 + (i % 3) * 20, y: c.y + (i - 4) * 18 }, { type: 'idle' })).toBeTruthy();
  const before = JSON.stringify({ m: s.mechanic, sieged: s.units.filter((u) => u.siegeState === 'sieged').length });
  for (let t = 0; t < sec * 20; t++) step(s, ctx);
  const after = JSON.stringify({ m: s.mechanic, sieged: s.units.filter((u) => u.siegeState === 'sieged').length });
  return { s, changed: before !== after };
}

describe('고유 장치 자동 사용 (4.26)', () => {
  it('꺼 두면 쓰지 않는다', () => {
    const { s } = fight('valkyrie07', false);
    expect(s.mechanic.beacon ?? null).toBeNull();
  });

  it('발키리: 자동이면 병력 곁에 강하 신호기를 놓는다', () => {
    const { s } = fight('valkyrie07', true);
    expect(s.mechanic.beacon).toBeTruthy();
  });

  for (const id of ['helia', 'veil', 'borea']) {
    it(`${id}: 충전이 차 있고 적과 맞붙으면 장치를 쓴다`, () => {
      const { s } = battle(id);
      expect(mechanicOf(s)).toBeTruthy();
      const r = fight(id, true);
      expect(r.changed).toBe(true);
      expect(mstate(r.s, 'player').charge).toBeLessThan(1);
    });
  }
});
