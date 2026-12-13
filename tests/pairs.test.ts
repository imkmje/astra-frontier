/** 4.81 전우·숙적 조합 */
import { describe, expect, it } from 'vitest';
import { COMMANDER_PAIRS, pairOf } from '../src/data/pairs';
import { commanderById, missions } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';

describe('전우·숙적 조합 (4.81)', () => {
  it('모든 조합의 두 사람은 실제 사령관이고, 한 쌍은 한 번만 나온다', () => {
    const seen = new Set<string>();
    for (const p of COMMANDER_PAIRS) {
      expect(commanderById.get(p.a)).toBeTruthy();
      expect(commanderById.get(p.b)).toBeTruthy();
      expect(p.a).not.toBe(p.b);
      const k = [p.a, p.b].sort().join('+');
      expect(seen.has(k)).toBe(false); seen.add(k);
      expect(p.trait.modifiers.length).toBeGreaterThan(0);
    }
  });
  it('순서와 상관없이 찾는다', () => {
    expect(pairOf('logan', 'valkyrie07')?.id).toBe('pr_lastOut');
    expect(pairOf('valkyrie07', 'logan')?.id).toBe('pr_lastOut');
    expect(pairOf('logan', 'dp_hana')).toBeUndefined();
  });
  it('함께 출격하면 시작 대사 두 줄과 합동 특성이 붙는다', () => {
    const mk = (dep: string) => createBattle({ mission: missions[0], loadout: { mainCommanderId: 'logan', deputyId: dep }, theme: { player: '#fff', enemy: '#f00' } }).state;
    const s = mk('valkyrie07');
    const said = s.radio.filter((r) => r.cmd === 'logan' || r.cmd === 'valkyrie07');
    expect(said.length).toBe(2);
    expect(said[0].cmd).toBe('logan');
    const other = mk('dp_hana');
    expect(other.radio.some((r) => r.cmd === 'valkyrie07')).toBe(false);
    const n = (st: typeof s) => st.modifiers.player.filter((m) => m.stat === 'damageTaken').length;
    expect(n(s)).toBeGreaterThan(n(other));
  });
});
