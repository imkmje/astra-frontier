/* 5.12: 영웅형 사령관 단계 완화 · 세기 조정 · 부관 조정 (모의전 근거) */
import { describe, expect, it } from 'vitest';
import { commanderById, commanders, missions } from '../src/data/registry';
import { heroCreditKill, heroState, heroTier, heroUnit } from '../src/engine/hero';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';

const heroes = commanders.filter((c) => c.hero);
const hero = (id: string) => commanderById.get(id)!.hero!;

describe('5.12 영웅 단계 완화', () => {
  it('영웅형 사령관은 열이고, 모두 단계 문턱이 다섯 칸으로 차례대로 커진다', () => {
    expect(heroes.map((c) => c.id).sort()).toEqual(['bran', 'charon', 'exmachina', 'halvar', 'ion', 'kaya', 'lennox', 'marta', 'mos', 'muyoung', 'rahun', 'sigur', 'teres', 'velo', 'zarkan']);
    for (const c of heroes) {
      const k = c.hero!.rankKills;
      expect(k.length).toBe(5);
      for (let i = 1; i < k.length; i++) expect(k[i]).toBeGreaterThan(k[i - 1]);
    }
  });

  it('최고 외형 단계(5단계)는 전과 57 이하에서 열린다 (예전 76·64 에서 약 25% 줄임)', () => {
    for (const id of ['bran', 'lennox', 'velo', 'zarkan', 'exmachina']) expect(hero(id).rankKills).toEqual([5, 12, 23, 38, 57]);
    for (const id of ['ion', 'charon', 'halvar']) expect(hero(id).rankKills).toEqual([5, 11, 20, 33, 50]);
    for (const c of heroes) expect(c.hero!.rankKills[4]).toBeLessThanOrEqual(57);
  });

  it('브란: 직접 잡은 적 57기에 최고 외형 단계, 56기면 한 칸 아래', () => {
    const { state: s, ctx } = createBattle({
      mission: missions[0], loadout: { mainCommanderId: 'bran', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    });
    step(s, ctx);
    const h = heroUnit(s)!;
    const kill = () => {
      const e = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: h.pos.x + 40, y: h.pos.y })!;
      e.lastAttacker = h.uid;
      heroCreditKill(s, e);
    };
    for (let i = 0; i < 5; i++) kill();
    expect(heroState(s)!.rank).toBe(1);
    for (let i = 5; i < 56; i++) kill();
    expect(heroState(s)!.rank).toBe(4);
    expect(heroTier(heroState(s)!.rank)).toBe(2);
    kill();
    expect(heroState(s)!.rank).toBe(5);
    expect(heroTier(heroState(s)!.rank)).toBe(3);
  });
});

describe('5.12 영웅 세기 조정', () => {
  const st = (id: string) => hero(id).unit.stats;
  it('브란 거신: 이동 속도 52 · 공격력 74 (5.198.7) (느리고 약해 작전이 가장 오래 걸렸다)', () => {
    expect(st('bran').moveSpeed).toBe(52);
    expect(st('bran').attackDamage).toBe(74);
  });
  it('레녹스 강화복: 체력 1990 (5.115) · 부활 36초 (어려움에서 자주 쓰러졌다)', () => {
    expect(st('lennox').maxHp).toBe(1990);
    expect(hero('lennox').respawnSec).toBe(36);
  });
  it('케일(할바르): 체력 2290 (5.119) · 부활 36초', () => {
    expect(st('halvar').maxHp).toBe(2290);
    expect(hero('halvar').respawnSec).toBe(36);
  });
  it('엑스마키나: 체력 1510 · 공격력 30 (5.115) (영웅 가운데 홀로 앞섰다)', () => {
    expect(st('exmachina').maxHp).toBe(1510);
    expect(st('exmachina').attackDamage).toBe(30);
  });
  it('엑스마키나 부관: 「먼 판결」 피해 290, 「먼 후광」 최대 체력 +4% (부관으로 홀로 앞섰다)', () => {
    const dep = commanderById.get('exmachina')!.deputy;
    const dmg = dep.skill.effects.find((e) => e.kind === 'damageArea');
    expect(dmg && 'damage' in dmg ? dmg.damage : 0).toBe(290);
    expect(dep.passive.modifiers.find((m) => m.stat === 'maxHp')?.value).toBe(0.04);
  });
  it('카론 부관 「먼 조종 울림」 피해 140 (부관으로 가장 약했다)', () => {
    const dmg = commanderById.get('charon')!.deputy.skill.effects.find((e) => e.kind === 'damageArea');
    expect(dmg && 'damage' in dmg ? dmg.damage : 0).toBe(140);
  });
});
