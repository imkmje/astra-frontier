/** 4.70 할바르 (서리 영웅): 빙창 돌격 · 유성락 */
import { describe, expect, it } from 'vitest';
import { commanderById, missions } from '../src/data/registry';
import { damageUnit } from '../src/engine/combat';
import { heroState, heroUnit } from '../src/engine/hero';
import { mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, aiUlt, canUlt, castUlt } from '../src/engine/ultimate';
import type { BattleState } from '../src/engine/types';

function battle(level = ULT_UNLOCK) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'halvar', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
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
const run = (s: BattleState, ctx: ReturnType<typeof battle>['ctx'], sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };

describe('할바르 (4.70)', () => {
  it('서리 영웅형이고, 창 사거리가 칼잡이 영웅보다 길다', () => {
    const c = commanderById.get('halvar')!;
    expect(c.origin).toBe('서리');
    expect(c.hero?.unit.id).toBe('hlv_hero');
    expect(c.hero!.unit.stats.attackRange).toBeGreaterThan(commanderById.get('ion')!.hero!.unit.stats.attackRange);
    expect(c.ultimate?.targeting.type).toBe('point');
  });

  it('빙창 돌격: 누른 곳까지 내달리고, 지나온 길의 적을 꿰뚫어 얼린다', () => {
    const { s, ctx, h } = battle();
    const m = mechanicOf(s)!;
    if (m.type !== 'phaseDash') throw new Error('mech');
    const start = { ...h.pos };
    const onPath = foe(s, start.x + 150, start.y);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: start.x + 300, y: start.y }).ok).toBe(true);
    expect(Math.hypot(h.pos.x - start.x, h.pos.y - start.y)).toBeGreaterThan(200);
    expect(onPath.hp).toBeLessThan(onPath.stats.maxHp);
    expect(onPath.chilledUntil ?? 0).toBeGreaterThan(s.time);
  });

  it('유성락: 뛰어오른 동안 맞지 않고, 고른 곳에 내려앉아 둘레를 치고 얼리며 밀쳐 낸다', () => {
    const { s, ctx, h } = battle();
    s.ult!.player!.charge = 1;
    const start = { ...h.pos };
    const at = { x: start.x + 400, y: start.y };
    s.units = s.units.filter((u) => u === h || u.side !== 'player' || u.stats.moveSpeed === 0);
    const near = foe(s, at.x + 40, at.y, 'en_crusher');
    const far = foe(s, at.x + 600, at.y);
    const hp0 = near.hp;
    expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
    // 하늘에 있는 동안: 아직 자리는 그대로, 맞지 않는다
    run(s, ctx, 0.5);
    const mid = h.hp;
    damageUnit(s, ctx, h, 500, null, 0);
    expect(h.hp).toBe(mid);
    expect(near.hp).toBe(hp0);
    run(s, ctx, 1.0);
    expect(Math.hypot(h.pos.x - at.x, h.pos.y - at.y)).toBeLessThan(30);
    expect(near.hp).toBeLessThan(hp0);
    expect(near.chilledUntil ?? 0).toBeGreaterThan(s.time);
    expect(Math.hypot(near.pos.x - at.x, near.pos.y - at.y)).toBeGreaterThan(40);   // 밀려났다
    expect(far.hp).toBe(far.stats.maxHp);
    expect(s.ultRuns?.some((r) => r.kind === 'meteorDive') ?? false).toBe(false);
    // 내려앉은 뒤 예전 자리로 걸어 돌아가지 않는다
    run(s, ctx, 2);
    expect(Math.hypot(h.pos.x - at.x, h.pos.y - at.y)).toBeLessThan(120);
  });

  it('유성락: 할바르가 쓰러져 있으면 쓸 수 없다 (게이지는 그대로)', () => {
    const { s, ctx, h } = battle();
    s.ult!.player!.charge = 1;
    h.hp = 0;
    step(s, ctx);
    expect(canUlt(s, 'player')).toEqual({ ok: false, reason: 'hero' });
    expect(castUlt(s, ctx, 'player', { x: 500, y: 500 }).ok).toBe(false);
    expect(s.ult!.player!.charge).toBe(1);
    expect(heroState(s)!.respawnAt).not.toBeNull();
  });

  it('AI 아군 할바르도 적이 몰린 곳에 유성락을 쓴다', () => {
    const { s, ctx, h } = battle();
    s.ult!.player!.charge = 1;
    for (let i = 0; i < 12; i++) foe(s, h.pos.x + 350 + (i % 4) * 15, h.pos.y + Math.floor(i / 4) * 15);
    aiUlt(s, ctx, 'player');
    expect(s.ult!.player!.charge).toBe(0);
    expect(s.ultRuns?.some((r) => r.kind === 'meteorDive')).toBe(true);
  });
});
