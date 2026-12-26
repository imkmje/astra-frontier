/** 5.136 설명 카드: 기본값이 아니라 지금 실제로 나오는 병력의 수치를 적는다 */
import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { heroInfo, skillCooldownFact, unitFacts } from '../src/ui/cardFacts';

const front = missions.find((m) => m.id === 'endlessFront')!;
const battle = (id: string, level: number) => createBattle({ mission: front, loadout: { mainCommanderId: id, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level }).state;

describe('설명 카드의 수치 (5.136)', () => {
  it.each(commanders.map((c) => [c.name, c.id]))('%s: 카드의 체력·사거리가 새로 나온 병력과 같다', (_, id) => {
    const s = battle(id, 20);
    for (const uid of s.buildable) {
      const u = spawnUnit(s, uid, 'player', 'player', { x: 300, y: 300 })!;
      const f = unitFacts(s, uid);
      expect(f.find((x) => x[0] === '체력')![1].split(' ')[0]).toBe(`${Math.round(u.stats.maxHp)}`);
      expect(f.find((x) => x[0] === '사거리')![1]).toBe(`${Math.round(u.stats.attackRange)}`);
      for (const [k, v, b] of f) { expect(`${k}${v}${b ?? ''}`).not.toMatch(/NaN|undefined/); expect(v).not.toBe(b); }
    }
    s.skills.forEach((_, i) => expect(skillCooldownFact(s, i)[1]).toMatch(/^[\d.]+초$/));
  });
  it('수정자가 붙으면 기본값을 곁에 적는다', () => {
    const s = battle('valkyrie07', 1), id = s.buildable[0];
    s.modifiers.player = [];
    expect(unitFacts(s, id).every((f) => f.length === 2)).toBe(true);
    s.modifiers.player = [{ stat: 'maxHp', op: 'mul', value: 0.5 }];
    expect(unitFacts(s, id)[0].length).toBe(3);
  });
  it('전장에 나오는 사령관만 카드가 있고, 문장이 온전하다', () => {
    const heroes = commanders.filter((c) => heroInfo(battle(c.id, 20)));
    expect(heroes.length).toBe(commanders.filter((c) => c.hero).length);
    for (const c of heroes) {
      const h = heroInfo(battle(c.id, 20))!;
      for (const line of h.body.split('\n')) expect(line).toMatch(/\.$/);
      expect(h.body + h.how).not.toMatch(/undefined|NaN|perRank/);
    }
  });
});
