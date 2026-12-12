/** 4.47: 대검 결투 기사 (벨로) — 결투 선포 · 근접 베기 · 마지막 버티기 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { heroUnit } from '../src/engine/hero';
import { damageUnit } from '../src/engine/combat';
import { duelOf, duelPick, useDuel } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import type { UnitState } from '../src/engine/types';

function battle() {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'velo', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 5,
  });
  step(s, ctx);
  // 시험이 흔들리지 않게 처음부터 있던 적은 치운다
  s.units = s.units.filter((u) => u.side !== 'enemy');
  return { s, ctx };
}
const near = (h: UnitState, dx: number, dy = 0) => ({ x: h.pos.x + dx, y: h.pos.y + dy });

describe('결투 기사 (4.47)', () => {
  it('첫 틱에 기사가 나온다', () => {
    const { s } = battle();
    expect(heroUnit(s)?.defId).toBe('vlo_knight');
  });

  it('결투 상대는 보스 > 중장갑 > 장갑 > 체력 순으로 고른다', () => {
    const { s } = battle();
    const h = heroUnit(s)!;
    const m = { pickRadius: 260 };
    spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', near(h, 80));
    expect(duelPick(s, h, m)?.defId).toBe('en_mite');
    spawnUnit(s, 'en_hullguard', 'enemy', 'enemyAI', near(h, 100));
    expect(duelPick(s, h, m)?.defId).toBe('en_hullguard');
    spawnUnit(s, 'en_carapace', 'enemy', 'enemyAI', near(h, 120));
    expect(duelPick(s, h, m)?.defId).toBe('en_carapace');
    // 너무 먼 보스는 고르지 않는다
    spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', near(h, 900));
    expect(duelPick(s, h, m)?.defId).toBe('en_carapace');
  });

  it('상대가 없으면 선포할 수 없고, 선포하면 대기시간이 돈다', () => {
    const { s } = battle();
    const h = heroUnit(s)!;
    expect(useDuel(s)).toEqual({ ok: false, reason: 'noTarget' });
    spawnUnit(s, 'en_carapace', 'enemy', 'enemyAI', near(h, 100));
    expect(useDuel(s).ok).toBe(true);
    expect(duelOf(s).active).toBeGreaterThan(11);
    expect(useDuel(s)).toEqual({ ok: false, reason: 'charge' });
  });

  it('결투 중: 상대에게 주는 피해 2배, 다른 적에게 받는 피해 절반', () => {
    const { s, ctx } = battle();
    const h = heroUnit(s)!;
    const foe = spawnUnit(s, 'en_carapace', 'enemy', 'enemyAI', near(h, 100));
    const other = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', near(h, -100));
    useDuel(s);
    const f0 = foe.hp; damageUnit(s, ctx, foe, 100, h.uid, 999); const dFoe = f0 - foe.hp;
    const o0 = other.hp; damageUnit(s, ctx, other, 100, h.uid, 999); const dOther = o0 - other.hp;
    expect(dFoe).toBeGreaterThan(dOther * 1.8);
    const h0 = h.hp; damageUnit(s, ctx, h, 100, other.uid, 999); const fromOther = h0 - h.hp;
    const h1 = h.hp; damageUnit(s, ctx, h, 100, foe.uid, 999); const fromFoe = h1 - h.hp;
    expect(fromOther).toBeLessThan(fromFoe * 0.6);
  });

  it('상대를 쓰러뜨리면 체력 회복 · 대기시간 절반 반환 · 곁 아군 공격 속도 상승', () => {
    const { s, ctx } = battle();
    const h = heroUnit(s)!;
    const foe = spawnUnit(s, 'en_carapace', 'enemy', 'enemyAI', near(h, 60));
    const squire = s.units.find((u) => u.defId === 'vlo_squire')!;
    squire.pos = near(h, -40);
    const cd0 = squire.stats.attackCooldown;
    useDuel(s);
    h.hp = h.stats.maxHp * 0.4;
    const wait0 = duelOf(s).wait;
    foe.hp = 0;
    step(s, ctx);
    expect(duelOf(s).active).toBe(0);
    expect(duelOf(s).wins).toBe(1);
    expect(h.hp).toBeGreaterThan(h.stats.maxHp * 0.65);
    expect(duelOf(s).wait).toBeLessThan(wait0 * 0.55);
    expect(squire.stats.attackCooldown).toBeLessThan(cd0);
  });

  it('마지막 버티기: 체력이 25% 아래로 처음 떨어질 때 한 번만 3초 버틴다', () => {
    const { s, ctx } = battle();
    const h = heroUnit(s)!;
    const foe = spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', near(h, 300));
    h.hp = h.stats.maxHp * 0.3;
    damageUnit(s, ctx, h, 99999, foe.uid, 999);
    expect(h.hp).toBeGreaterThan(0);
    expect(h.lastStandUsed).toBe(true);
    damageUnit(s, ctx, h, 99999, foe.uid, 999);
    expect(h.hp).toBeGreaterThan(0); // 무적 중
    s.time += 3.5;
    damageUnit(s, ctx, h, 99999, foe.uid, 999);
    expect(h.hp).toBeLessThanOrEqual(0);
  });

  it('근접 베기: 앞쪽 반원의 적은 여럿 맞고, 등 뒤의 적은 맞지 않는다', () => {
    const { s, ctx } = battle();
    const h = heroUnit(s)!;
    s.units = s.units.filter((u) => u === h || u.side === 'enemy');
    h.pos = { x: h.pos.x + 700, y: h.pos.y }; // 기지 포탑 사거리 밖에서
    const a = spawnUnit(s, 'en_carapace', 'enemy', 'enemyAI', near(h, 40));
    const b = spawnUnit(s, 'en_carapace', 'enemy', 'enemyAI', near(h, 35, 25));
    const back = spawnUnit(s, 'en_carapace', 'enemy', 'enemyAI', near(h, -45));
    for (const e of [a, b, back]) { e.stats.moveSpeed = 0; e.stats.attackDamage = 0; }
    const hp = [a.hp, b.hp, back.hp];
    h.order = { type: 'attack', targetUid: a.uid }; h.targetUid = a.uid; h.cooldown = 0;
    for (let i = 0; i < 6 && a.hp === hp[0]; i++) step(s, ctx);
    expect(a.hp).toBeLessThan(hp[0]);
    expect(b.hp).toBeLessThan(hp[1]);
    expect(back.hp).toBe(hp[2]);
  });

  it('AI 아군 판단: 강한 적이 곁에 오면 결투를 선포한다', () => {
    const { s, ctx } = battle();
    const h = heroUnit(s)!;
    spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', near(h, 120));
    expect(planMechanic(s, ctx, 'player')).toBe(false); // 약한 적 하나로는 아끼고
    spawnUnit(s, 'en_carapace', 'enemy', 'enemyAI', near(h, 140));
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(duelOf(s).target?.defId).toBe('en_carapace');
  });
});
