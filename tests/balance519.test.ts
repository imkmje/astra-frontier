/* 5.19.0 밸런스 패치: 사령관 37명 봇 대전(17작전×3판, 연구 없음/연구 완료 두 번) 근거 */
import { describe, it, expect } from 'vitest';
import { commanders, missions, unitById } from '../src/data/registry';

const cmd = (id: string) => commanders.find((c) => c.id === id)!;
const unit = (c: string, u: string) => cmd(c).units.find((x) => x.id === u)!.stats;
const heroStats = (c: string) => cmd(c).hero!.unit.stats;

describe('5.19.0 약한 사령관 상향', () => {
  it('헬리아(55%): 보병·차량·포대·보행기 모두 강해진다', () => {
    expect(unit('helia', 'hel_ray')).toMatchObject({ maxHp: 260, attackDamage: 19 });
    expect(unit('helia', 'hel_skiff')).toMatchObject({ maxHp: 440, attackDamage: 23 });
    expect(unit('helia', 'hel_corona')).toMatchObject({ maxHp: 520, attackDamage: 64 });
    expect(unit('helia', 'hel_eclipse')).toMatchObject({ maxHp: 1470, attackDamage: 40 });
  });
  it('마렌(57%): 병력 강화 + 물보라 샘 충전 20초·피해 55 + 수룡 기갑 값 270/50', () => {
    expect(unit('maren', 'mar_skiff')).toMatchObject({ maxHp: 675, attackDamage: 25 });
    expect(unit('maren', 'mar_spout')).toMatchObject({ maxHp: 900, attackDamage: 52 });
    expect(unit('maren', 'mar_serpent')).toMatchObject({ maxHp: 2810, attackDamage: 70 });
    expect(cmd('maren').units.find((u) => u.id === 'mar_serpent')!.cost).toEqual({ alloy: 270, ether: 50 });
    const m = cmd('maren').mechanic!;
    if (m.type !== 'tideSpring') throw new Error('mech');
    expect(m.recharge).toBe(20);
    expect(m.pulseDamage).toBe(55);
  });
  it('아르케·오드라·크쉬르·리엔·로건: 주력 병력 체력·공격력 소폭', () => {
    expect(unit('arche', 'arc_swarmling')).toMatchObject({ maxHp: 190, attackDamage: 10 });
    expect(unit('arche', 'arc_mother')).toMatchObject({ maxHp: 2950, attackDamage: 47 });
    expect(unit('odra', 'odr_worm')).toMatchObject({ maxHp: 280, attackDamage: 15 });
    expect(unit('odra', 'odr_digger')).toMatchObject({ maxHp: 1770, attackDamage: 36 });
    expect(unit('kshir', 'ksh_jaw')).toMatchObject({ maxHp: 360, attackDamage: 22 });
    expect(unit('kshir', 'ksh_maw')).toMatchObject({ maxHp: 2310, attackDamage: 85 });
    expect(unit('rien', 'rie_chorus')).toMatchObject({ maxHp: 550, attackDamage: 48 });
    expect(unit('logan', 'lgn_bulwarkGuard')).toMatchObject({ maxHp: 355, attackDamage: 20 });
    // 5.120: 화력이 모자라 지던 것을 고침
    expect(unit('logan', 'lgn_ironHowitzer')).toMatchObject({ attackDamage: 50, attackCooldown: 2.1 });
    expect(unit('logan', 'lgn_rockCitadel')).toMatchObject({ attackDamage: 46 });
    const lm = cmd('logan').mechanic!;
    if (lm.type !== 'titanCannon') throw new Error('mech');
    expect([lm.chargeTime, lm.damage]).toEqual([34, 560]);
  });
});

describe('5.19.0 너무 센 영웅 소폭 하향 (약 5%)', () => {
  it('카론·할바르·자르칸', () => {
    expect(heroStats('charon')).toMatchObject({ maxHp: 1900, attackDamage: 46 });
    expect(heroStats('halvar')).toMatchObject({ maxHp: 2290, attackDamage: 42 });
    expect(heroStats('zarkan')).toMatchObject({ maxHp: 1920, attackDamage: 31 });
  });
});

describe('5.19.0 어려운 작전 셋: 기지가 더 버틴다', () => {
  const base = (id: string) => missions.find((m) => m.id === id)!.map.points.find((p) => p.kind === 'playerBase')!;
  it('총독의 열쇠·첫 일제사격·갈증의 탑 기지 내구도와 포탑', () => {
    expect(base('governorsKey').hp).toBe(8500);
    expect(base('firstSalvo').hp).toBe(7800);
    expect(base('thirstTower').hp).toBe(9200); // 5.197.5
    for (const id of ['governorsKey', 'firstSalvo']) expect(base(id).turret).toMatchObject({ damage: 50, range: 280 });
    expect(base('thirstTower').turret).toMatchObject({ damage: 56, range: 280 });
  });
  it('「목마름」 회복이 느려진다 (최대 체력의 0.2%/초)', () => {
    const t = unitById.get('un_thirst')!;
    expect(t.phases![0].modifiers).toEqual([{ stat: 'regen', op: 'add', value: 0.002 }]);
  });
});
