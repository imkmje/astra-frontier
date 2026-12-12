/** 4.55 이온 (위상 칼날 결정): 위상 돌진 · 진화(연쇄 베기 · 잔상 분신) · 위상 폭풍 */
import { describe, expect, it } from 'vitest';
import { commanderById, missions } from '../src/data/registry';
import { damageUnit } from '../src/engine/combat';
import { heroCreditKill, heroState, heroUnit } from '../src/engine/hero';
import { planMechanic } from '../src/engine/mechanicAI';
import { dashLanding, mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { commandAttack, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import type { BattleState, UnitState } from '../src/engine/types';

function battle(level = ULT_UNLOCK) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'ion', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  return { s, ctx, h: heroUnit(s)! };
}
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry') => {
  const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y })!;
  e.stats.moveSpeed = 0; e.stats.attackDamage = 0;
  return e;
};
/** 처치 경험을 채워 rank 단계로 올린다 */
function rankUp(s: BattleState, h: UnitState, rank: number) {
  const def = commanderById.get('ion')!.hero!;
  const st = heroState(s)!;
  st.xp = def.rankKills[rank - 1] - 1;
  const v = foe(s, h.pos.x + 2000, h.pos.y);
  v.lastAttacker = h.uid;
  heroCreditKill(s, v);
  v.hp = 0;
  expect(st.rank).toBe(rank);
}

describe('이온 (4.55)', () => {
  it('결정체(위상 기원) 영웅형이고, 사람 병종 태그가 없다', () => {
    const c = commanderById.get('ion')!;
    expect(c.origin).toBe('위상');
    expect(c.hero?.unit.tags).not.toContain('infantry');
    for (const u of c.units) expect(u.tags, u.id).not.toContain('infantry');
  });

  it('위상 돌진: 누른 곳으로 건너뛰고, 지나온 길의 적을 베고 묶는다', () => {
    const { s, ctx, h } = battle();
    const m = mechanicOf(s)!;
    if (m.type !== 'phaseDash') throw new Error('mech');
    const start = { ...h.pos };
    const onPath = foe(s, start.x + 150, start.y);
    const off = foe(s, start.x + 150, start.y + 200);
    expect(useMechanicAt(s, ctx, { x: start.x + 300, y: start.y }).ok).toBe(false); // 충전 전
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: start.x + 300, y: start.y }).ok).toBe(true);
    expect(Math.hypot(h.pos.x - start.x, h.pos.y - start.y)).toBeGreaterThan(200);
    expect(onPath.hp).toBeLessThan(onPath.stats.maxHp);
    expect(onPath.slowFactor).toBe(0);
    expect(onPath.slowUntil).toBeGreaterThan(s.time + m.stun - 0.01);
    expect(off.hp).toBe(off.stats.maxHp);
    expect(s.mechanic.charge).toBe(0);
  });

  it('위상 돌진: 최대 거리에서 멈추고, 너무 가까운 곳은 안 된다', () => {
    const { s, ctx, h } = battle();
    const m = mechanicOf(s)!;
    if (m.type !== 'phaseDash') throw new Error('mech');
    expect(dashLanding(s, ctx, m, { x: h.pos.x + 10, y: h.pos.y })).toBeNull();
    const far = dashLanding(s, ctx, m, { x: h.pos.x + 3000, y: h.pos.y });
    if (far) expect(Math.hypot(far.x - h.pos.x, far.y - h.pos.y)).toBeLessThanOrEqual(m.maxDistance + 1);
  });

  it('AI: 돌진 길에 적이 둘 이상 걸리면 스스로 쓴다', () => {
    const { s, ctx, h } = battle();
    s.mechanic.charge = 1;
    foe(s, h.pos.x + 140, h.pos.y);
    foe(s, h.pos.x + 220, h.pos.y + 10);
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(s.mechanic.charge).toBe(0);
  });

  it('진화 2단계(연쇄 위상 베기): 벤 칼날이 곁의 다른 적에게 튄다', () => {
    const { s, ctx, h } = battle();
    expect(h.stats.chain ?? 0).toBe(0);
    rankUp(s, h, 3);
    expect(h.stats.chain).toBe(2);
    for (const u of s.units) if (u !== h && u.side === 'player') u.stats.attackDamage = 0; // 이온만 친다 (포탑·병력이 대신 치지 않게)
    const a = foe(s, h.pos.x + 30, h.pos.y);
    // 칼날 부채꼴 밖: b 는 a 곁, c 는 b 곁 (a 에서는 멀다) — a → b → c 로 이어 튄다
    const b = foe(s, h.pos.x + 30, h.pos.y + 100);
    const c = foe(s, h.pos.x + 120, h.pos.y + 160);
    a.stats.maxHp = a.hp = 1e6; b.stats.maxHp = b.hp = 1e6; c.stats.maxHp = c.hp = 1e6;
    commandAttack(s, [h.uid], a.uid);
    for (let i = 0; i < 90 && a.hp === 1e6; i++) step(s, ctx);
    expect(a.hp).toBeLessThan(1e6);
    expect(b.hp).toBeLessThan(1e6);
    expect(c.hp).toBeLessThan(1e6);
  });

  it('진화 3단계(잔상 분신): 곁에 적이 있으면 잔상 결정이 나와 잠시 뒤 사라진다', () => {
    const { s, ctx, h } = battle();
    rankUp(s, h, 5);
    const e = foe(s, h.pos.x + 200, h.pos.y);
    e.stats.maxHp = e.hp = 1e6;
    for (let i = 0; i < 30 * 2; i++) step(s, ctx);
    const shades = s.units.filter((u) => u.defId === 'ion_shade' && u.hp > 0);
    expect(shades.length).toBe(2);
    expect(shades.every((u) => u.echo && u.controller === 'player' && u.expireAt !== undefined)).toBe(true);
    for (let i = 0; i < 30 * 9; i++) step(s, ctx);
    // 처음 둘은 사라졌고(8초), 10초 주기라 아직 다음 둘은 안 나왔다
    expect(s.units.filter((u) => u.defId === 'ion_shade' && u.hp > 0).length).toBe(0);
  });

  it('위상 폭풍: 4초 동안 맞지 않고, 둘레 적 사이를 건너다니며 벤다', () => {
    const { s, ctx, h } = battle();
    const es = [0, 1, 2, 3].map((i) => foe(s, h.pos.x + Math.cos(i * 1.6) * 150, h.pos.y + Math.sin(i * 1.6) * 150));
    for (const e of es) e.stats.maxHp = e.hp = 1e6;
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', h.pos).ok).toBe(true);
    const hp = h.hp;
    damageUnit(s, ctx, h, 500, null, 0);
    expect(h.hp).toBe(hp);
    for (let i = 0; i < 30 * 3; i++) step(s, ctx);
    expect(es.filter((e) => e.hp < 1e6).length).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < 30 * 2; i++) step(s, ctx);
    expect(s.ultRuns?.some((r) => r.kind === 'phaseStorm') ?? false).toBe(false);
    damageUnit(s, ctx, h, 50, null, 0);
    expect(h.hp).toBeLessThan(h.stats.maxHp);
  });
});
