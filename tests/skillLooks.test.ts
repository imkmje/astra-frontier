import { describe, expect, it } from 'vitest';
import { commanders } from '../src/data/registry';
import { lookOf } from '../src/data/skillLooks';

describe('4.75.1 스킬 연출 계열', () => {
  it('모든 사령관의 스킬·부관 스킬·궁극기에 계열이 정해져 있다', () => {
    for (const c of commanders) {
      for (const s of [...c.skills, c.deputy.skill]) expect(lookOf(s.id), `${c.id}/${s.id}`).toBeDefined();
      expect(lookOf(`ult_${c.id}`), c.id).toBeDefined();
    }
  });
  it('사령관 개념에 맞는 계열', () => {
    expect(lookOf('ign_breath')).toBe('flame');
    expect(lookOf('brn_furnace')).toBe('flame');
    expect(lookOf('brn_stomp')).toBe('quake');
    expect(lookOf('odr_quake')).toBe('quake');
    expect(lookOf('mar_jet')).toBe('water');
    expect(lookOf('ska_shardStorm')).toBe('ice');
    expect(lookOf('vel_rift')).toBe('rift');
    expect(lookOf('hel_focus')).toBe('solar');
    expect(lookOf('rie_burst')).toBe('echo');
    expect(lookOf('sel_sporeCloud')).toBe('spore');
    expect(lookOf(undefined)).toBeUndefined();
  });
});
