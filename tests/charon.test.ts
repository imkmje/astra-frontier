/** 4.56 카론 (넋을 거두는 거인): 넋 흡수 · 영혼 수확 · 망자의 행진 */
import { describe, expect, it } from 'vitest';
import { commanderById, missions } from '../src/data/registry';
import { damageUnit, killUnit } from '../src/engine/combat';
import { heroState, heroUnit } from '../src/engine/hero';
import { planMechanic } from '../src/engine/mechanicAI';
import { harvestVictims, mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import type { BattleState } from '../src/engine/types';

function battle(level = ULT_UNLOCK) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'charon', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  return { s, ctx, h: heroUnit(s)! };
}
const foe = (s: BattleState, x: number, y: number) => {
  const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y })!;
  e.stats.moveSpeed = 0; e.stats.attackDamage = 0;
  return e;
};
const mine = (s: BattleState, id: string, x: number, y: number) => spawnUnit(s, id, 'player', 'player', { x, y })!;

describe('카론 (4.56)', () => {
  it('잔향 기원이고, 영혼 수확 장치와 망자의 행진 궁극기를 가진다', () => {
    const c = commanderById.get('charon')!;
    expect(c.origin).toBe('잔향');
    expect(c.mechanic?.type).toBe('soulHarvest');
    expect(c.ultimate?.special?.kind).toBe('deadMarch');
  });

  it('곁에서 내 병력이 쓰러지면 넋을 거두어 커지고 단단해진다', () => {
    const { s, ctx, h } = battle();
    const hp0 = h.stats.maxHp, r0 = h.radius, dmg0 = h.stats.attackDamage;
    for (let i = 0; i < 3; i++) killUnit(s, ctx, mine(s, 'cha_thrall', h.pos.x + 60, h.pos.y + i * 10));
    expect(heroState(s)!.souls).toBe(3);
    expect(h.stats.maxHp).toBeGreaterThan(hp0);
    expect(h.stats.attackDamage).toBeGreaterThan(dmg0);
    expect(h.radius).toBeGreaterThan(r0);
    // 멀리서 쓰러진 것은 거두지 못한다
    killUnit(s, ctx, mine(s, 'cha_thrall', h.pos.x + 2000, h.pos.y));
    expect(heroState(s)!.souls).toBe(3);
  });

  it('넋은 최대치를 넘지 않는다', () => {
    const { s, ctx, h } = battle();
    const m = mechanicOf(s)!;
    if (m.type !== 'soulHarvest') throw new Error('mech');
    for (let i = 0; i < m.growMax + 5; i++) killUnit(s, ctx, mine(s, 'cha_thrall', h.pos.x + 50, h.pos.y));
    expect(heroState(s)!.souls).toBe(m.growMax);
  });

  it('영혼 수확: 가장 약한 내 병력을 거두어 카론을 고치고, 곁의 적에게 넋 화살을 쏜다', () => {
    const { s, ctx, h } = battle();
    const m = mechanicOf(s)!;
    if (m.type !== 'soulHarvest') throw new Error('mech');
    const p = { x: h.pos.x + 150, y: h.pos.y };
    const weak = Array.from({ length: m.maxUnits + 2 }, (_, i) => { const u = mine(s, 'cha_thrall', p.x + i * 8, p.y); u.hp = 5 + i * 5; return u; });
    const e = foe(s, p.x + 120, p.y);
    damageUnit(s, ctx, h, h.stats.maxHp * 0.6, null);
    const hpBefore = h.hp;
    const victims = harvestVictims(s, m, p, 'player');
    expect(victims.length).toBe(m.maxUnits);
    expect(victims).not.toContain(h);
    expect(useMechanicAt(s, ctx, p).ok).toBe(false); // 충전 전
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, p).ok).toBe(true);
    expect(weak.filter((u) => u.hp <= 0).length).toBe(m.maxUnits);
    expect(weak[weak.length - 1].hp).toBeGreaterThan(0); // 가장 튼튼한 것은 남는다
    expect(h.hp).toBeGreaterThan(hpBefore);
    expect(e.hp).toBeLessThan(e.stats.maxHp);
  });

  it('영혼 수확은 사거리 밖이나 거둘 병력이 없으면 쓰지 못한다', () => {
    const { s, ctx, h } = battle();
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: h.pos.x + 200, y: h.pos.y + 200 }).ok).toBe(false);
    mine(s, 'cha_thrall', h.pos.x + 3000, h.pos.y);
    expect(useMechanicAt(s, ctx, { x: h.pos.x + 3000, y: h.pos.y }).ok).toBe(false);
  });

  it('카론이 쓰러지면 넋이 절반으로 줄고, 되살아나면 남은 넋이 다시 걸린다', () => {
    const { s, ctx, h } = battle();
    for (let i = 0; i < 6; i++) killUnit(s, ctx, mine(s, 'cha_thrall', h.pos.x + 40, h.pos.y));
    expect(heroState(s)!.souls).toBe(6);
    h.hp = 0;
    for (let i = 0; i < 3; i++) step(s, ctx);
    expect(heroState(s)!.souls).toBe(3);
    // 되살아날 때까지 돌린다
    for (let i = 0; i < 60 * 80 && !heroUnit(s); i++) step(s, ctx);
    const h2 = heroUnit(s)!;
    expect(h2).toBeTruthy();
    expect(h2.radius).toBeGreaterThan(commanderById.get('charon')!.hero!.unit.visual.size);
  });

  it('망자의 행진: 최근 쓰러진 내 병력이 무적 망령으로 돌아와 싸우다 끝에 터진다', () => {
    const { s, ctx, h } = battle();
    for (let i = 0; i < 5; i++) killUnit(s, ctx, mine(s, 'cha_ossuary', h.pos.x + 1500, h.pos.y + i * 30));
    expect(s.graves?.length).toBe(5);
    const e = foe(s, h.pos.x + 90, h.pos.y);
    e.stats.maxHp = e.hp = 100000;
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', h.pos).ok).toBe(true);
    const ghosts = s.units.filter((u) => u.echo && u.defId === 'cha_ossuary' && u.hp > 0);
    expect(ghosts.length).toBe(5);
    expect(s.graves?.length).toBe(0);
    const g = ghosts[0];
    damageUnit(s, ctx, g, 99999, null);
    expect(g.hp).toBeGreaterThan(0); // 무적
    const before = e.hp;
    for (let i = 0; i < 60 * 11; i++) step(s, ctx);
    expect(s.units.filter((u) => u.echo && u.defId === 'cha_ossuary' && u.hp > 0).length).toBe(0);
    expect(e.hp).toBeLessThan(before);
  });

  it('오래된 망자는 행진에 돌아오지 않는다', () => {
    const { s, ctx, h } = battle();
    killUnit(s, ctx, mine(s, 'cha_thrall', h.pos.x + 1500, h.pos.y));
    s.time += 30;
    s.ult!.player!.charge = 1;
    castUlt(s, ctx, 'player', h.pos);
    expect(s.units.filter((u) => u.echo && u.defId === 'cha_thrall').length).toBe(0);
  });

  it('AI 도 다친 병력이 몰려 있으면 영혼 수확을 쓴다', () => {
    const { s, ctx, h } = battle();
    s.mechanic.charge = 1;
    const p = { x: h.pos.x + 150, y: h.pos.y };
    for (let i = 0; i < 4; i++) { const u = mine(s, 'cha_thrall', p.x + i * 10, p.y); u.hp = u.stats.maxHp * 0.2; }
    foe(s, p.x + 150, p.y);
    expect(planMechanic(s, ctx, 'player')).toBe(true);
  });
});

describe('카론 지휘 숙련 (4.72)', () => {
  it('빠른 거둠: 3점마다 거두는 병력이 1기씩 늘고 충전도 빨라진다', async () => {
    const { masteredMechanic } = await import('../src/data/mastery');
    const c = commanderById.get('charon')!;
    const base = c.mechanic!;
    if (base.type !== 'soulHarvest') throw new Error('mech');
    const m10 = masteredMechanic(c, { command: 10 })!;
    if (m10.type !== 'soulHarvest') throw new Error('mech');
    expect(m10.maxUnits).toBe(base.maxUnits + 3);
    expect(m10.recharge).toBeLessThan(base.recharge);
    const m2 = masteredMechanic(c, { command: 2 })!;
    if (m2.type !== 'soulHarvest') throw new Error('mech');
    expect(m2.maxUnits).toBe(base.maxUnits);
  });
});
