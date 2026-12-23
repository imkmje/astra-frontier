/* 스카디 교리 — 덫 사냥 · 몰이 사냥 · 썰매 길 (교리가 없으면 파쇄 · 빙판 사냥터 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { damageUnit } from '../src/engine/combat';
import { activeHunt, mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { DRIVE_CHARGE, DRIVE_SPEED, SLED_SLOW, TRAIL_LIFE, TRAP_LONG, skaDoctrine } from '../src/engine/skadiDoc';
import { missions, commanderById } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doc?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'skadi', doctrineId: doc } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const foe = (s: BattleState, x: number, y: number, hp = 5000): UnitState => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp; return u;
};

describe('스카디 교리', () => {
  it('데이터: id·레벨은 그대로, 셋 다 파쇄 대신이다 (썰매 길만 파쇄 절반)', () => {
    const c = commanderById.get('skadi')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['ska_docPack', 'ska_docSplinter', 'ska_docHowl']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['덫 사냥 교리', '몰이 사냥 교리', '썰매 길 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) {
      expect(d.description.startsWith('파쇄 대신:'), d.id).toBe(true);
      expect(d.modifiers.map((m) => m.value), d.id).toEqual(d.id === 'ska_docHowl' ? [0.15] : []); // 썰매 길만 파쇄 절반
    }
  });

  it('교리 없음: 파쇄가 있고, 빙판 사냥터는 9초·이동 속도 보너스 그대로, 얼려 붙이지 않는다', () => {
    const { s, ctx, at } = setup();
    expect(skaDoctrine(s)).toBeNull();
    const me = spawnUnit(s, 'ska_hunter', 'player', 'player', at, { type: 'idle' })!;
    expect(me.stats.shatter).toBeCloseTo(0.3, 5);
    const m = mechanicOf(s)!;
    expect(m.type === 'iceHunt' && m.duration).toBe(9);
    expect(m.type === 'iceHunt' && m.recharge).toBe(22);
    const e = foe(s, at.x + 100, at.y);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, 0.5);
    expect(e.slowFactor).toBeCloseTo(0.65, 2);
    expect(e.skaTrap).toBeUndefined();
    run(s, ctx, 5);
    expect(s.mechanic.charge).toBe(0); // 깔려 있는 동안은 충전되지 않는다
    expect(s.skaTrail).toBeUndefined();
  });

  it('덫 사냥: 14초 남고, 처음 밟은 적은 2초 얼어붙는다(한 번만). 내 병력은 빨라지지 않는다', () => {
    const { s, ctx, at } = setup('ska_docPack');
    expect(skaDoctrine(s)).toBe('trap');
    const me = spawnUnit(s, 'ska_hunter', 'player', 'player', { ...at }, { type: 'idle' })!;
    expect(me.stats.shatter ?? 0).toBe(0);
    const sp = me.stats.moveSpeed, cd = me.stats.attackCooldown;
    const m = mechanicOf(s)!;
    expect(m.type === 'iceHunt' && m.duration).toBeCloseTo(9 * TRAP_LONG, 5);
    const e = foe(s, at.x + 100, at.y);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, 0.3);
    expect(e.slowFactor).toBe(0);
    expect(e.skaTrap).toBe(activeHunt(s)!.until);
    expect(me.stats.moveSpeed).toBeCloseTo(sp, 3);
    expect(me.stats.attackCooldown).toBeLessThan(cd);
    run(s, ctx, 2);
    // 얼음이 풀린 뒤에는 미끄러지기만 한다 (다시 얼지 않는다)
    expect(e.slowFactor).toBeCloseTo(0.65, 2);
    run(s, ctx, 10);
    expect(activeHunt(s)).not.toBeNull(); // 9초가 넘어도 남아 있다
    expect(s.mechanic.charge).toBeGreaterThan(0.4); // 깔려 있는 동안에도 충전된다
    run(s, ctx, 3);
    expect(activeHunt(s)).toBeNull();
  });

  it('몰이 사냥: 스카디 병력이 적을 쓰러뜨리면 곁의 스카디 병력이 빨라지고 충전이 앞당겨진다', () => {
    const { s, ctx, at } = setup('ska_docSplinter');
    expect(skaDoctrine(s)).toBe('drive');
    const a = spawnUnit(s, 'ska_hunter', 'player', 'player', { ...at }, { type: 'idle' })!;
    const b = spawnUnit(s, 'ska_sled', 'player', 'player', { x: at.x + 60, y: at.y }, { type: 'idle' })!;
    const far = spawnUnit(s, 'ska_sled', 'player', 'player', { x: at.x - 600, y: at.y }, { type: 'idle' })!;
    expect(a.stats.shatter ?? 0).toBe(0);
    const spA = a.stats.moveSpeed, spB = b.stats.moveSpeed, spF = far.stats.moveSpeed;
    s.mechanic.charge = 0.2;
    const e = foe(s, at.x + 100, at.y, 50);
    damageUnit(s, ctx, e, 9999, a.uid, 999);
    step(s, ctx);
    expect(a.stats.moveSpeed).toBeCloseTo(spA * (1 + DRIVE_SPEED), 1);
    expect(b.stats.moveSpeed).toBeCloseTo(spB * (1 + DRIVE_SPEED), 1);
    expect(far.stats.moveSpeed).toBeCloseTo(spF, 3);
    expect(s.mechanic.charge).toBeGreaterThan(0.2 + DRIVE_CHARGE / 22 - 0.01);
    // 다른 것이 쓰러뜨리면 아무 일도 없다
    const c0 = s.mechanic.charge;
    const e2 = foe(s, at.x + 100, at.y, 50);
    damageUnit(s, ctx, e2, 9999, null, 999);
    expect(s.mechanic.charge).toBeLessThan(c0 + 0.01);
    run(s, ctx, 5);
    expect(a.stats.moveSpeed).toBeCloseTo(spA, 1);
  });

  it('썰매 길: 달리는 질주차가 얼음 길을 남기고, 그 위의 적은 느려지고 내 병력은 빨라진다. 충전은 느리다', () => {
    const { s, ctx, at } = setup('ska_docHowl');
    expect(skaDoctrine(s)).toBe('sled');
    const m = mechanicOf(s)!;
    expect(m.type === 'iceHunt' && m.recharge).toBeCloseTo(22 * SLED_SLOW, 5);
    const sled = spawnUnit(s, 'ska_sled', 'player', 'player', { ...at }, { type: 'move', pos: { x: at.x + 400, y: at.y } })!;
    run(s, ctx, 2);
    expect(s.skaTrail!.length).toBeGreaterThan(2);
    const p = s.skaTrail![1];
    const e = foe(s, p.x, p.y);
    const me = spawnUnit(s, 'ska_hunter', 'player', 'player', { x: p.x, y: p.y + 10 }, { type: 'idle' })!;
    const sp = me.stats.moveSpeed;
    run(s, ctx, 0.5);
    expect(e.slowFactor).toBeLessThan(0.7);
    expect(me.stats.moveSpeed).toBeGreaterThan(sp * 1.3);
    void sled;
    // 길이 녹으면 풀린다
    run(s, ctx, TRAIL_LIFE + 1);
    expect(me.stats.moveSpeed).toBeLessThan(sp * 1.05);
  });
});
