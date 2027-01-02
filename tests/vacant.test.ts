/* 6.4: 바칸트 (교대를 기다리는 갑옷) — 입혀 주기 · 교리 셋 · 스킬 셋 · 돌아온 의장대 */
import { describe, it, expect } from 'vitest';
import { armyCount, castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { damageUnit, killUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { missions, commanders, unitById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import { freeArmors, planWear, useWear, wearPlan, wornCount } from '../src/engine/wear';
import { mechanicAimRadius, rechargeSeconds, useMechanicAt } from '../src/engine/mechanics';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(level = 10, doctrineId?: string, main = 'vacant') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#f2cf7a', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = []; s.resources.ether = 999;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  step(s, ctx);
  return { s, ctx, at: { x: base.pos.x + 400, y: base.pos.y } };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const foe = (s: BattleState, x: number, y: number, hp = 50000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp; u.shield = 0; return u;
};
const mine = (s: BattleState, x: number, y: number, id = 'vc_lancer', who: 'player' | 'allyAI' = 'player') => spawnUnit(s, id, 'player', who, { x, y }, { type: 'idle' })!;
const slot = (s: BattleState, id: string) => s.skills.findIndex((k) => k.skillId === id);
const full = (s: BattleState) => { s.mechanic.charge = 1; };
/** 입히고 갑옷이 닿을 때까지 기다린다 */
const dress = (s: BattleState, ctx: Ctx, u: UnitState) => { full(s); const r = useWear(s, u.pos); run(s, ctx, 1.5); return r; };
const bare = (u: UnitState) => { u.shield = 0; u.stats.maxShield = 0; u.stats.shieldRegen = 0; };

describe('6.4 바칸트', () => {
  it('병력 셋과 짝이 있다', () => {
    expect(commanders.find((c) => c.id === 'vacant')?.units).toHaveLength(3);
    for (const o of ['velo', 'meridia', 'grit']) expect(pairOf('vacant', o), o).toBeTruthy();
  });
  it('누른 아군에게 빈 갑옷이 달려가 감싸고 공격력이 40% 늘어난다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y), a = mine(s, at.x + 150, at.y, 'vc_armor'); run(s, ctx, 0.1); const atk = u.stats.attackDamage;
    full(s); expect(useMechanicAt(s, ctx, { ...u.pos })).toBeTruthy(); expect(a.vcGoal?.uid).toBe(u.uid); expect(s.mechanic.charge).toBe(0);
    run(s, ctx, 1.5); expect(u.worn).toHaveLength(1); expect(s.units).not.toContain(a); expect(u.stats.attackDamage / atk).toBeCloseTo(1.4, 3);
    expect(rechargeSeconds(s)).toBeCloseTo(5, 3); expect(mechanicAimRadius(s)).toBe(70);
  });
  it('갑옷이 먼저 닳고, 갑옷을 부순 공격도 안에는 닿지 않는다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y); mine(s, at.x + 60, at.y, 'vc_armor'); dress(s, ctx, u); const hp = u.hp, w = u.worn![0].hp;
    damageUnit(s, ctx, u, 104, 0); expect(u.hp).toBe(hp); expect(w - u.worn![0].hp).toBeCloseTo(100, 3);
    damageUnit(s, ctx, u, 1e6, 0); expect(u.hp).toBe(hp); expect(u.worn).toBeUndefined(); expect(wornCount(s)).toBe(0); expect(u.buffs.some((b) => b.key === 'vcWorn')).toBe(false);
    damageUnit(s, ctx, u, 1e6, 0); expect(u.hp).toBeLessThanOrEqual(0);
  });
  it('다시 누르면 남은 체력으로 내린다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y); mine(s, at.x + 60, at.y, 'vc_armor'); dress(s, ctx, u); u.worn![0].hp = u.worn![0].maxHp / 2;
    full(s); expect(useWear(s, u.pos)).toEqual({ ok: true }); expect(u.worn).toBeUndefined(); const a = freeArmors(s, 'player'); expect(a).toHaveLength(1); expect(a[0].hp / a[0].stats.maxHp).toBeCloseTo(0.5, 2);
  });
  it('안의 병력이 사라지면 갑옷은 남는다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y); mine(s, at.x + 60, at.y, 'vc_armor'); dress(s, ctx, u); killUnit(s, ctx, u); run(s, ctx, 0.2); expect(freeArmors(s, 'player')).toHaveLength(1); expect(s.worn).toBeUndefined();
  });
  it('동맹 병력에게도 입히고, 입은 갑옷도 병력 수에 든다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y, 'v07_assaultTrooper', 'allyAI') ?? mine(s, at.x, at.y, 'vc_lancer', 'allyAI'); mine(s, at.x + 60, at.y, 'vc_armor'); const n = armyCount(s); dress(s, ctx, u); expect(u.worn).toHaveLength(1); expect(armyCount(s)).toBe(n);
  });
  it('빈 갑옷·적은 입지 못하고, 600 안에 빈 갑옷이 없으면 입힐 수 없다', () => {
    const { s, ctx, at } = setup(); const a = mine(s, at.x, at.y, 'vc_armor'); full(s); expect(wearPlan(s, a.pos)).toEqual({ ok: false, reason: 'noTarget' });
    const u = mine(s, at.x + 700, at.y); full(s); expect(useWear(s, u.pos)).toEqual({ ok: false, reason: 'range' }); void ctx;
  });
  it('달려가는 갑옷에게 다른 명령을 내리면 그쪽을 따른다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y), a = mine(s, at.x + 400, at.y, 'vc_armor'); full(s); useWear(s, u.pos); run(s, ctx, 0.2); a.order = { type: 'move', pos: { x: at.x + 600, y: at.y } }; run(s, ctx, 0.5); expect(a.vcGoal).toBeUndefined(); expect(a.order.type).toBe('move');
  });
  it('맞춤 갑옷: 공격력 80%, 한 병력만', () => {
    const { s, ctx, at } = setup(15, 'vc_docFitted'); const u = mine(s, at.x, at.y), v = mine(s, at.x, at.y + 120); mine(s, at.x + 60, at.y, 'vc_armor'); run(s, ctx, 0.1); const atk = u.stats.attackDamage; dress(s, ctx, u); expect(u.stats.attackDamage / atk).toBeCloseTo(1.8, 3);
    dress(s, ctx, v); expect(v.worn).toHaveLength(1); expect(u.worn).toBeUndefined();
  });
  it('겹쳐 입기: 두 벌까지, 한 벌마다 25%', () => {
    const { s, ctx, at } = setup(15, 'vc_docLayer'); const u = mine(s, at.x, at.y); for (let i = 0; i < 3; i++) mine(s, at.x + 60, at.y + i * 30, 'vc_armor'); run(s, ctx, 0.1); const atk = u.stats.attackDamage; dress(s, ctx, u); dress(s, ctx, u);
    expect(u.worn).toHaveLength(2); expect(u.stats.attackDamage / atk).toBeCloseTo(1.5, 3); full(s); useWear(s, u.pos); expect(u.worn).toBeUndefined(); expect(freeArmors(s, 'player')).toHaveLength(3);
  });
  it('빈 채로: 갑옷이 세지고, 셋이 곁으로 달려가 덜 맞는다', () => {
    const { s, ctx, at } = setup(15, 'vc_docHollow'), p = setup(15); const a = mine(s, at.x, at.y, 'vc_armor'), b = mine(p.s, at.x, at.y, 'vc_armor'); expect(a.stats.maxHp / b.stats.maxHp).toBeCloseTo(1.25, 3);
    for (let i = 1; i < 4; i++) mine(s, at.x, at.y + i * 40, 'vc_armor'); const u = mine(s, at.x + 250, at.y); dress(s, ctx, u); expect(u.worn).toBeUndefined(); expect(s.units.filter((x) => x.buffs.some((k) => k.key === 'vcGuard'))).toHaveLength(3);
  });
  it('닦아 둔 갑옷: 빈 갑옷의 보호막만 두 배 빨리 찬다', () => { const { s, at } = setup(); expect(mine(s, at.x, at.y, 'vc_armor').stats.shieldRegen).toBeCloseTo(6, 3); expect(mine(s, at.x, at.y).stats.shieldRegen).toBeCloseTo(3, 3); });
  it('받들어 창: 줄 안의 적만 190 피해', () => {
    const { s, ctx, at } = setup(); const e = foe(s, at.x + 200, at.y), side = foe(s, at.x + 200, at.y + 160); run(s, ctx, 0.1); castSkill(s, ctx, slot(s, 'vc_present'), at, 0); run(s, ctx, 0.5); expect(e.stats.maxHp - e.hp).toBeGreaterThan(185); expect(side.hp).toBe(side.stats.maxHp);
  });
  it('근무 교대: 5초 동안 35% 덜 맞는다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y); castSkill(s, ctx, slot(s, 'vc_relief'), at, 0); run(s, ctx, 0.2); expect(u.stats.damageTaken).toBeCloseTo(0.65, 3); run(s, ctx, 6); expect(u.stats.damageTaken ?? 1).toBeCloseTo(1, 3);
  });
  it('거울 닦기: 눈이 부신 적의 공격은 두 번에 한 번 빗나간다', () => {
    const { s, ctx, at } = setup(); const e = foe(s, at.x, at.y), u = mine(s, at.x + 500, at.y); bare(u); castSkill(s, ctx, slot(s, 'vc_polish'), at, 0); run(s, ctx, 0.2); expect(e.glareUntil).toBeGreaterThan(s.time); u.shield = 0;
    let hit = 0; for (let i = 0; i < 6; i++) { const h = u.hp; damageUnit(s, ctx, u, 10, e.uid); if (u.hp < h) hit++; } expect(hit).toBe(3); run(s, ctx, 5); u.shield = 0; const h = u.hp; damageUnit(s, ctx, u, 10, e.uid); damageUnit(s, ctx, u, 10, e.uid); expect(u.hp).toBeLessThan(h - 12);
  });
  it('돌아온 의장대: 최대 체력 35%의 빛 갑옷, 끝날 때 남은 만큼 터진다', () => {
    const { s, ctx, at } = setup(Math.max(10, ULT_UNLOCK)); const u = mine(s, at.x, at.y, 'vc_bearer'); bare(u); const e = foe(s, at.x + 90, at.y); s.ult!.player!.charge = 1; castUlt(s, ctx, 'player', at); run(s, ctx, 0.5);
    expect(u.dress!.max / u.stats.maxHp).toBeCloseTo(0.35, 2); const hp = u.hp; damageUnit(s, ctx, u, 100, 0); expect(u.hp).toBe(hp); const before = e.hp; u.stats.attackDamage = 0; run(s, ctx, 14.5); expect(u.dress).toBeUndefined(); expect(before - e.hp).toBeGreaterThan(100);
  });
  it('컴퓨터는 싸우는 병력 가운데 센 이에게 입힌다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y, 'vc_armor'); const u = mine(s, at.x, at.y + 40), b = mine(s, at.x, at.y - 40, 'vc_bearer'); full(s); expect(planWear(s, 'player')).toBe(false); foe(s, at.x + 150, at.y); expect(planWear(s, 'player')).toBe(true); expect(s.units.find((x) => x.vcGoal)?.vcGoal?.uid).toBe(b.uid); void u; void ctx;
  });
  it('의장 기수는 곁의 아군 공격력을 올린다', () => { expect(unitById.get('vc_bearer')!.aura?.modifiers[0].value).toBe(0.06); });
});
