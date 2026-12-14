/** 5.2 궁극기 세기: 고정 + 최대 체력 비례(보스 상한), 소환·강화형 레벨 보정 */
import { describe, expect, it } from 'vitest';
import { commanderById, missions } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import {
  inUlt, isDamageUlt, scaleUltEffect, ULT_BOSS_PCT_CAP, ULT_PCT_HIT_CAP, ULT_PCT_PER, ultDurationMul, ultLevelMul,
} from '../src/engine/ultPower';

function battle(level = 20) {
  return createBattle({
    mission: { ...missions[0], waves: [] }, loadout: { mainCommanderId: 'helia', deputyId: 'dp_hana' },
    theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level, seed: 1,
  });
}
const enemy = (s: ReturnType<typeof battle>['state'], id: string) => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x: 900, y: 500 }, { type: 'idle' })!;
  u.stats.armor = 0; u.shield = 0; u.stats.maxShield = 0; u.stats.damageTaken = 1; u.stats.lastStand = 0; u.stats.phaseEvade = 0;
  return u;
};

describe('궁극기 세기 (5.2)', () => {
  it('레벨 보정: 12레벨 1배 → 20레벨 1.48배, 지속 시간은 절반만큼', () => {
    expect(ultLevelMul(12)).toBe(1);
    expect(ultLevelMul(20)).toBeCloseTo(1.48, 5);
    expect(ultLevelMul(99)).toBeCloseTo(1.48, 5);
    expect(ultDurationMul(1.48)).toBeCloseTo(1.24, 5);
  });

  it('피해형·비피해형 구분', () => {
    expect(isDamageUlt(commanderById.get('helia')!.ultimate!)).toBe(true);
    expect(isDamageUlt(commanderById.get('maren')!.ultimate!)).toBe(true);
    expect(isDamageUlt(commanderById.get('orr')!.ultimate!)).toBe(false);
    expect(isDamageUlt(commanderById.get('seraph')!.ultimate!)).toBe(false);
  });

  it('궁극기 피해에는 최대 체력 비례 피해가 더해지고, 궁극기 밖에서는 붙지 않는다', () => {
    const { state: s, ctx } = battle();
    const a = enemy(s, 'en_crusher');
    const hp0 = a.hp;
    inUlt(1, () => damageUnit(s, ctx, a, 120, null));
    expect(hp0 - a.hp).toBeCloseTo(120 + a.stats.maxHp * (120 / ULT_PCT_PER), 3);
    const b = enemy(s, 'en_crusher');
    damageUnit(s, ctx, b, 120, null);
    expect(b.stats.maxHp - b.hp).toBeCloseTo(120, 3);
  });

  it('한 대의 비례 피해는 상한이 있다', () => {
    const { state: s, ctx } = battle();
    const a = enemy(s, 'en_crusher');
    a.stats.maxHp = 100000; a.hp = 100000;
    inUlt(1, () => damageUnit(s, ctx, a, 3000, null));
    expect(100000 - a.hp).toBeCloseTo(3000 + 100000 * ULT_PCT_HIT_CAP, 3);
  });

  it('보스는 20초 동안 비례 피해를 모두 합쳐 최대 체력의 5%까지', () => {
    const { state: s, ctx } = battle();
    const boss = enemy(s, 'en_hiveMother');
    const max = boss.stats.maxHp;
    for (let i = 0; i < 10; i++) inUlt(1, () => damageUnit(s, ctx, boss, 300, null));
    expect(max - boss.hp).toBeCloseTo(10 * 300 + max * ULT_BOSS_PCT_CAP, 3);
  });

  it('궤도 연구로 늘린 보스 상한을 따른다', () => {
    const { state: s, ctx } = battle();
    const boss = enemy(s, 'en_hiveMother');
    const max = boss.stats.maxHp;
    for (let i = 0; i < 10; i++) inUlt(1, () => damageUnit(s, ctx, boss, 300, null), 0.08);
    expect(max - boss.hp).toBeCloseTo(10 * 300 + max * 0.08, 3);
  });

  it('소환·강화형: 궁극기가 불러낸 병력은 레벨 보정만큼 체력·공격력이 크고, 스탯을 다시 계산해도 남는다', () => {
    const { state: s } = battle();
    const plain = spawnUnit(s, 'hel_ray', 'player', 'player', { x: 300, y: 300 })!;
    const big = inUlt(1.48, () => spawnUnit(s, 'hel_ray', 'player', 'player', { x: 320, y: 300 })!);
    expect(big.stats.maxHp).toBeCloseTo(plain.stats.maxHp * 1.48, 3);
    expect(big.stats.attackDamage).toBeCloseTo(plain.stats.attackDamage * 1.48, 3);
    expect(big.buffs.some((b) => b.key === 'ultLevel')).toBe(true);
    // 적은 키우지 않는다
    const foe = inUlt(1.48, () => spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: 900, y: 300 })!);
    expect(foe.buffs.length).toBe(0);
  });

  it('방벽 체력·회복량·지속 시간이 레벨 보정을 받는다', () => {
    const e = scaleUltEffect({ kind: 'barrier', radius: 100, hp: 1000, duration: 20 }, 1.48);
    expect(e.kind === 'barrier' && e.hp).toBeCloseTo(1480, 5);
    expect(e.kind === 'barrier' && e.duration).toBeCloseTo(24.8, 5);
    const h = scaleUltEffect({ kind: 'heal', amount: 300 }, 1.48);
    expect(h.kind === 'heal' && h.amount).toBeCloseTo(444, 5);
  });
});
