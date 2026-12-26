/* 5.1.1: 마렌 초반 생존 · 헬리아 소폭 · 아이언클레드 정리 속도 (모의전 근거로 조정) */
import { describe, it, expect } from 'vitest';
import { commanders } from '../src/data/registry';

const cmd = (id: string) => commanders.find((c) => c.id === id)!;
const unit = (c: string, u: string) => cmd(c).units.find((x) => x.id === u)!;

describe('5.1.1 사령관 조정', () => {
  it('마렌: 잠수병 체력 220·장갑 2, 병력 장갑 +1 은 5레벨', () => {
    const d = unit('maren', 'mar_diver').stats;
    expect(d.maxHp).toBe(280); // 5.19 220→250, 5.119 265, 5.127 280
    expect(d.armor).toBe(2);
    const lv = (n: number) => cmd('maren').levels.find((l) => l.level === n)!.perks;
    const armorAt = (n: number) => lv(n).some((p) => p.type === 'modifier' && p.modifier.stat === 'armor');
    expect(armorAt(5)).toBe(true);
    expect(armorAt(7)).toBe(false);
    expect(lv(7).some((p) => p.type === 'modifier' && p.modifier.stat === 'startEther')).toBe(true);
  });
  it('헬리아: 광선 소총병 공격력 19 (5.117 17→19, 시작 6명 그대로)', () => {
    expect(unit('helia', 'hel_ray').stats.attackDamage).toBe(19);
    expect(cmd('helia').startingSquad).toEqual([{ unitId: 'hel_ray', count: 6 }]);
  });
  it('아이언클레드: 정찰차 5대로 시작, 공성 보행기갑 공격 간격 2.1초 (레일건은 그대로)', () => {
    expect(cmd('ironclad').startingSquad).toEqual([{ unitId: 'icl_scoutCar', count: 5 }]);
    expect(unit('ironclad', 'icl_siegeWalker').stats.attackCooldown).toBe(2.1);
    expect(unit('ironclad', 'icl_railTank').stats.attackCooldown).toBe(4.5);
  });
});
