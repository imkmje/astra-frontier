/* 레녹스 교리 — 과열 운전 · 무인 편대 · 낙하 충격. 교리가 없으면 가슴 반응로·과부하 폭주 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { mstate, overdriveOf, useOverdrive } from '../src/engine/mechanics';
import { heroLeap, heroUnit } from '../src/engine/hero';
import { DROP_DELAY, DROP_DMG, DROP_R, HEAT_K0, HEAT_SEC, LAND_GUARD, LAND_KEY, STALL_SEC, VENT_HEAL, WING, WING_OD, lxDoctrine } from '../src/engine/lennoxDoc';
import { missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'lennox', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.auto.produceSet = []; s.auto.skillSet = [];
  step(s, ctx);
  const hero = heroUnit(s)!;
  s.units = s.units.filter((u) => u === hero);
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  hero.pos = { ...at };
  return { s, ctx, at, hero };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const still = [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }, { stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }];
const foe = (s: BattleState, x: number, y: number, hp = 50000, walk = false) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, ...(walk ? still.slice(0, 1) : still)]);
  u.hp = u.stats.maxHp; return u;
};
const dmgMul = (u: UnitState, key: string) => u.buffs.find((b) => b.key === key)?.modifiers.find((m) => m.stat === 'attackDamage')?.value ?? 0;

describe('레녹스 교리', () => {
  it('교리 없음: 가슴 반응로(스스로 고침)와 12초 폭주 그대로, 편대·충격 없음', () => {
    const { s, ctx, hero } = setup();
    expect(lxDoctrine(s)).toBeNull();
    expect(hero.stats.regen).toBeGreaterThan(0);
    expect(hero.stats.drone ?? 0).toBe(0);
    s.mechanic.charge = 1;
    expect(useOverdrive(s).ok).toBe(true);
    expect(overdriveOf(s).active).toBeCloseTo(12, 1);
    expect(overdriveOf(s).level).toBeUndefined();
    run(s, ctx, 12.2);
    expect(overdriveOf(s).active).toBe(0);
    expect(overdriveOf(s).heat).toBeGreaterThan(4);
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('lnx_docTeam', 10);
    expect(lxDoctrine(s)).toBeNull();
  });

  it('과열 운전: 저절로 끝나지 않고 열만큼 세지며, 다시 누르면 찬 열만큼만 과열', () => {
    const { s, ctx, hero } = setup('lnx_docSquad');
    expect(lxDoctrine(s)).toBe('heat');
    expect(hero.stats.regen ?? 0).toBe(0); // 가슴 반응로 꺼짐
    s.mechanic.charge = 1;
    expect(useOverdrive(s).ok).toBe(true);
    expect(dmgMul(hero, 'overdrive')).toBeCloseTo(0.3 * HEAT_K0, 5);
    run(s, ctx, 12.5);
    expect(overdriveOf(s).active).toBeGreaterThan(100); // 12초가 지나도 켜져 있다
    expect(overdriveOf(s).level!).toBeGreaterThan(0.75);
    expect(dmgMul(hero, 'overdrive')).toBeGreaterThan(0.3); // 기본 폭주보다 세다
    hero.hp = hero.stats.maxHp * 0.5;
    const lv = overdriveOf(s).level!;
    expect(useOverdrive(s).ok).toBe(true); // 식히기
    expect(hero.hp).toBeCloseTo(hero.stats.maxHp * (0.5 + VENT_HEAL * lv), 0); // 찬 열만큼 고친다
    const od = overdriveOf(s);
    expect(od.active).toBe(0);
    expect(od.heat).toBeGreaterThan(3); expect(od.heat).toBeLessThan(4.2); // 5 × 0.78
    // 이동 속도는 세기와 상관없이 기본 폭주 그대로였다
    expect(hero.buffs.some((b) => b.key === 'overdrive')).toBe(false);
    expect(od.stall).toBe(0);
  });

  it('과열 운전: 열이 가득 차면 3초 멈춰 서고 그 뒤 과열', () => {
    const { s, ctx, hero } = setup('lnx_docSquad');
    const e = foe(s, hero.pos.x + 150, hero.pos.y);
    keyedBuff(s, hero, 'stay', 1e6, still.slice(1));
    s.mechanic.charge = 1;
    useOverdrive(s);
    run(s, ctx, HEAT_SEC + 0.1);
    const od = overdriveOf(s);
    expect(od.active).toBe(0);
    expect(od.stall).toBeGreaterThan(2.5);
    expect(od.heat).toBeGreaterThan(STALL_SEC + 4);
    expect(hero.slowFactor).toBe(0); // 움직이지 못한다
    expect(hero.slowUntil).toBeGreaterThan(s.time + 2.5);
    run(s, ctx, 0.6); // 날아가던 탄·광선은 마저 닿는다
    const h = e.hp;
    run(s, ctx, 2);
    expect(e.hp).toBe(h); // 쏘지 못한다
    run(s, ctx, 1.5);
    expect(e.hp).toBeLessThan(h); // 다시 싸운다
    expect(mstate(s).charge).toBe(0);
  });

  it('무인 편대: 강화복에 무인기 4기, 폭주 동안 8기. 노리는 적을 함께 쏜다', () => {
    const { s, ctx, hero } = setup('lnx_docShowoff');
    expect(lxDoctrine(s)).toBe('wing');
    run(s, ctx, 0.2);
    expect(hero.stats.drone).toBe(WING);
    expect(hero.stats.regen ?? 0).toBe(0);
    keyedBuff(s, hero, 'mute', 1e6, still);
    const e = foe(s, hero.pos.x + 150, hero.pos.y);
    run(s, ctx, 0.6);
    const h0 = e.hp;
    run(s, ctx, 4);
    expect(h0 - e.hp).toBeGreaterThanOrEqual(5 * WING * 3); // 강화복은 피해 0, 무인기만
    s.mechanic.charge = 1;
    useOverdrive(s);
    run(s, ctx, 0.1);
    expect(hero.stats.drone).toBe(WING + WING_OD);
    run(s, ctx, 12.2);
    expect(hero.stats.drone).toBe(WING);
  });

  it('낙하 충격: 추진 강하로 내려앉으면 둘레 적에게 피해·밀쳐내기, 다시 출격하면 싸우는 병력 곁으로 떨어진다', () => {
    const { s, ctx, hero, at } = setup('lnx_docTeam');
    expect(lxDoctrine(s)).toBe('drop');
    const to = { x: at.x + 250, y: at.y + 160 }; // 합금 바위(950,700)에서 비켜선 빈터
    const near = foe(s, to.x + 40, to.y, 5000, true);
    const far = foe(s, to.x + DROP_R + 120, to.y, 5000);
    const x0 = near.pos.x;
    expect(heroLeap(s, ctx, to)).toBe(true);
    expect(near.hp).toBe(near.stats.maxHp);
    run(s, ctx, DROP_DELAY + 0.1);
    expect(near.stats.maxHp - near.hp).toBeGreaterThanOrEqual(DROP_DMG * 0.9);
    expect(near.pos.x).toBeGreaterThan(x0 + 30);
    expect(hero.buffs.find((b) => b.key === LAND_KEY)?.modifiers[0].value).toBe(-LAND_GUARD); // 충격 흡수
    expect(far.hp).toBe(far.stats.maxHp);
    // 다시 출격: 싸우는 내 병력 곁
    near.hp = 0; far.hp = 0; run(s, ctx, 0.1);
    const ally = spawnUnit(s, 'lnx_exo', 'player', 'player', { x: at.x + 600, y: at.y }, { type: 'idle' })!;
    const e2 = foe(s, ally.pos.x + 60, ally.pos.y, 5000);
    ally.targetUid = e2.uid;
    keyedBuff(s, ally, 'mute', 1e6, still);
    hero.hp = 0;
    run(s, ctx, 60);
    const h2 = heroUnit(s)!;
    expect(h2).toBeTruthy();
    expect(Math.hypot(h2.pos.x - ally.pos.x, h2.pos.y - ally.pos.y)).toBeLessThan(80);
    expect(e2.hp).toBeLessThan(e2.stats.maxHp);
  });

  it('교리 없음: 추진 강하로 내려앉아도 충격 없음, 다시 출격은 기지 앞', () => {
    const { s, ctx, at } = setup();
    const to = { x: at.x + 250, y: at.y };
    const near = foe(s, to.x + 40, to.y, 5000);
    heroLeap(s, ctx, to); heroUnit(s)!.cooldown = 99; // 5.191.1 부터 내린 자리에 머물며 바로 쏘므로, 충격만 보려고 평소 공격은 막는다
    run(s, ctx, 0.6);
    expect(near.hp).toBe(near.stats.maxHp);
    expect(s.lxDrops).toBeUndefined();
  });
});
