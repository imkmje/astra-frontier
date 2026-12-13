/** 4.70 케일 (서리 영웅): 빙창 돌격 · 유성락 */
import { describe, expect, it } from 'vitest';
import { commanderById, missions } from '../src/data/registry';
import { damageUnit } from '../src/engine/combat';
import { heroState, heroUnit } from '../src/engine/hero';
import { mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, aiUlt, canUlt, castUlt, ultAimEnd, ultAimStart } from '../src/engine/ultimate';
import { DIVE_HOLD_MAX, DIVE_RISE_END } from '../src/engine/ultRun';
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

describe('케일 (4.70)', () => {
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
    const onPath = foe(s, start.x + 150, start.y, 'en_crusher');
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: start.x + 300, y: start.y }).ok).toBe(true);
    expect(Math.hypot(h.pos.x - start.x, h.pos.y - start.y)).toBeGreaterThan(200);
    expect(onPath.hp).toBeLessThan(onPath.stats.maxHp);
    expect(onPath.chilledUntil ?? 0).toBeGreaterThan(s.time);
  });

  it('빙창 돌격: 돌진 거리 밖의 적을 누르면 걸어가서, 거리 안에 들면 그 적까지 내달린다 (4.72)', () => {
    const { s, ctx, h } = battle();
    const m = mechanicOf(s)!;
    if (m.type !== 'phaseDash') throw new Error('mech');
    const { width, height } = ctx.mission.map;
    const start = { ...h.pos };
    const dx = width / 2 - start.x, dy = height / 2 - start.y, len = Math.hypot(dx, dy) || 1;
    const far = m.maxDistance + 260;
    const target = foe(s, start.x + (dx / len) * far, start.y + (dy / len) * far);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: target.pos.x + 10, y: target.pos.y }).ok).toBe(true);
    // 바로 건너뛰지 않는다: 충전은 그대로, 영웅은 걸어간다
    expect(s.mechanic.charge).toBe(1);
    expect(h.pos.x).toBeCloseTo(start.x, 0);
    let dashed = false;
    for (let i = 0; i < 600 && !dashed; i++) { step(s, ctx); dashed = s.mechanic.charge < 1; }
    expect(dashed).toBe(true);
    expect(Math.hypot(h.pos.x - target.pos.x, h.pos.y - target.pos.y)).toBeLessThan(40);
    expect(target.hp).toBeLessThan(target.stats.maxHp);
    expect(s.mechanic.dashPending ?? null).toBeNull();
  });

  it('빙창 돌격: 걸어가는 도중 다른 명령을 내리면 돌진을 그만둔다 (4.72)', () => {
    const { s, ctx, h } = battle();
    const m = mechanicOf(s)!;
    if (m.type !== 'phaseDash') throw new Error('mech');
    const { width, height } = ctx.mission.map;
    const start = { ...h.pos };
    const dx = width / 2 - start.x, dy = height / 2 - start.y, len = Math.hypot(dx, dy) || 1;
    s.mechanic.charge = 1;
    const far = m.maxDistance + 300;
    expect(useMechanicAt(s, ctx, { x: start.x + (dx / len) * far, y: start.y + (dy / len) * far }).ok).toBe(true);
    run(s, ctx, 0.3);
    h.order = { type: 'idle' };
    run(s, ctx, 6);
    expect(s.mechanic.charge).toBe(1);
    expect(s.mechanic.dashPending ?? null).toBeNull();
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
    run(s, ctx, 2.5);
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

  it('유성락: 케일이 쓰러져 있으면 쓸 수 없다 (게이지는 그대로)', () => {
    const { s, ctx, h } = battle();
    s.ult!.player!.charge = 1;
    h.hp = 0;
    step(s, ctx);
    expect(canUlt(s, 'player')).toEqual({ ok: false, reason: 'hero' });
    expect(castUlt(s, ctx, 'player', { x: 500, y: 500 }).ok).toBe(false);
    expect(s.ult!.player!.charge).toBe(1);
    expect(heroState(s)!.respawnAt).not.toBeNull();
  });

  it('AI 아군 케일도 적이 몰린 곳에 유성락을 쓴다', () => {
    const { s, ctx, h } = battle();
    s.ult!.player!.charge = 1;
    for (let i = 0; i < 12; i++) foe(s, h.pos.x + 350 + (i % 4) * 15, h.pos.y + Math.floor(i / 4) * 15);
    aiUlt(s, ctx, 'player');
    expect(s.ult!.player!.charge).toBe(0);
    expect(s.ultRuns?.some((r) => r.kind === 'meteorDive')).toBe(true);
  });

  it('4.76.2 버튼을 누르면 먼저 뛰어올라 떠 있고, 자리를 고르면 남은 마디만큼 걸려 내리꽂힌다', () => {
    const { s, ctx, h } = battle();
    s.ult!.player!.charge = 1;
    const rise = (commanderById.get('halvar')!.ultimate!.special as { rise: number }).rise;
    expect(ultAimStart(s, 'player')).toBe(true);
    expect(h.diveHold).toBe(s.time);
    expect(s.ult!.player!.charge).toBe(1);          // 떠 있기만 해서는 게이지를 쓰지 않는다
    run(s, ctx, 2);
    const hp = h.hp; damageUnit(s, ctx, h, 300, null, 0);
    expect(h.hp).toBe(hp);                          // 떠 있는 동안 맞지 않는다
    const t = s.time;
    expect(castUlt(s, ctx, 'player', { x: h.pos.x + 300, y: h.pos.y }).ok).toBe(true);
    expect(h.diveHold).toBeUndefined();
    expect(h.diveLand! - t).toBeCloseTo(rise * (1 - DIVE_RISE_END), 5);
    ultAimEnd(s, 'player');                         // 이미 썼으면 아무 일도 없다
    expect(h.diveTo!.x).toBeGreaterThan(h.pos.x);
  });

  it('4.76.2 조준을 취소하거나 너무 오래 두면 제자리로 내려온다 (게이지 그대로)', () => {
    const { s, ctx, h } = battle();
    s.ult!.player!.charge = 1;
    const p = { ...h.pos };
    ultAimStart(s, 'player');
    run(s, ctx, 1);
    ultAimEnd(s, 'player');
    expect(h.diveHold).toBeUndefined();
    expect(h.diveTo).toEqual(p);
    expect(s.ult!.player!.charge).toBe(1);
    run(s, ctx, 1.5);
    expect(h.invulnUntil ?? 0).toBeLessThanOrEqual(s.time);
    ultAimStart(s, 'player');
    run(s, ctx, DIVE_HOLD_MAX + 0.5);
    expect(h.diveHold).toBeUndefined();
  });

  it('4.76.2 게이지가 덜 찼으면 뛰어오르지 않는다', () => {
    const { s, h } = battle();
    s.ult!.player!.charge = 0.5;
    expect(ultAimStart(s, 'player')).toBe(false);
    expect(h.diveHold).toBeUndefined();
  });
  it('빙창 돌격·유성락 뒤에는 잠시 받는 피해가 줄었다가 시간이 지나면 돌아온다 (4.81)', () => {
    const { s, ctx, h } = battle();
    const base = h.stats.damageTaken ?? 1;
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: h.pos.x + 300, y: h.pos.y }).ok).toBe(true);
    expect(h.stats.damageTaken ?? 1).toBeCloseTo(base * 0.6, 5);
    run(s, ctx, 3);
    expect(h.stats.damageTaken ?? 1).toBeCloseTo(base, 5);
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', { x: h.pos.x + 200, y: h.pos.y }).ok).toBe(true);
    run(s, ctx, 3.2);
    expect(s.ultRuns?.some((r) => r.kind === 'meteorDive') ?? false).toBe(false);
    expect(h.stats.damageTaken ?? 1).toBeCloseTo(base * 0.5, 5);
    const hp = h.hp;
    damageUnit(s, ctx, h, 100, null, 0);
    expect(hp - h.hp).toBeLessThan(60);
  });
});
