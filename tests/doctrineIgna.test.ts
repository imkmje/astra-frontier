/* 이그나 교리 — 열기 장막 · 들불 · 쇠 녹이기 (교리가 없으면 달군 쇠 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { BURN_DPS, BURN_MAX, BURN_TIME, applyBurn, burning, damageUnit } from '../src/engine/combat';
import { MELT_ARMOR, MELT_BURN, MELT_TAKEN, SMOTHER_ATK, SMOTHER_SLOW, WILD_R, WILD_TIME, ignDoctrine } from '../src/engine/ignaDoc';
import { missions, commanderById } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doc?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'igna', doctrineId: doc } as never,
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
const foe = (s: BattleState, x: number, y: number, opts: { armor?: number; mute?: boolean; hp?: number } = {}): UnitState => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  const hp = opts.hp ?? 5000;
  keyedBuff(s, u, 'test', 1e6, [
    { stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: (opts.armor ?? 0) - u.stats.armor },
    ...(opts.mute === false ? [] : [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }, { stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }]),
  ]);
  u.hp = u.stats.maxHp; return u;
};

describe('이그나 교리', () => {
  it('데이터: id·레벨은 그대로, 셋 다 달군 쇠 대신이고 수정자가 없다', () => {
    const c = commanderById.get('igna')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['ign_docBellows', 'ign_docSpread', 'ign_docAnvil']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['열기 장막 교리', '들불 교리', '쇠 녹이기 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) {
      expect(d.description.startsWith('달군 쇠 대신:'), d.id).toBe(true);
      expect(d.modifiers).toEqual([]);
    }
  });

  it('교리 없음: 달군 쇠(체력·공격력) 그대로, 5겹으로 쓰러지면 터지고 화상은 3초 간다', () => {
    const { s, ctx, at } = setup();
    expect(ignDoctrine(s)).toBeNull();
    const me = spawnUnit(s, 'ign_flamer', 'player', 'player', at, { type: 'idle' })!;
    expect(me.stats.maxHp).toBeGreaterThan(920 * 1.07);
    const a = foe(s, at.x + 300, at.y, { hp: 50 });
    const b = foe(s, at.x + 330, at.y);
    applyBurn(s, a, 5);
    expect(a.burnUntil! - s.time).toBeCloseTo(BURN_TIME, 5);
    damageUnit(s, ctx, a, 9999, null, 999);
    expect(burning(s, b)).toBe(2); // 터지며 곁으로 2겹
    // 들불이 없다
    const c = foe(s, at.x + 700, at.y);
    const d = foe(s, at.x + 730, at.y);
    applyBurn(s, c, 5);
    run(s, ctx, 1.5);
    expect(burning(s, d)).toBe(0);
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('ign_docAnvil', 10);
    expect(ignDoctrine(s)).toBeNull();
  });

  it('열기 장막: 불타는 적이 겹만큼 느려지고 덜 자주 쏘며, 5겹으로 쓰러져도 터지지 않는다', () => {
    const { s, ctx, at } = setup('ign_docBellows');
    expect(ignDoctrine(s)).toBe('smother');
    const me = spawnUnit(s, 'ign_flamer', 'player', 'player', at, { type: 'idle' })!;
    const ref = setup();
    const refU = spawnUnit(ref.s, 'ign_flamer', 'player', 'player', ref.at, { type: 'idle' })!;
    expect(me.stats.maxHp).toBeLessThan(refU.stats.maxHp); // 달군 쇠(체력 +8%) 꺼짐
    const e = foe(s, at.x + 120, at.y, { mute: false });
    keyedBuff(s, me, 'mute', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]);
    applyBurn(s, e, 5);
    run(s, ctx, 0.6);
    expect(e.slowFactor).toBeCloseTo(1 - SMOTHER_SLOW * 5, 5);
    expect(e.slowUntil).toBeGreaterThan(s.time);
    // 쏜 뒤 다음 공격까지 1.3배
    let seen = 0;
    for (let i = 0; i < 90 && !seen; i++) { applyBurn(s, e, 5); step(s, ctx); if (e.cooldown > e.stats.attackCooldown * 1.05) seen = e.cooldown; }
    expect(seen).toBeCloseTo(e.stats.attackCooldown * (1 / (1 - SMOTHER_ATK * 5)), 1);
    // 5겹으로 쓰러져도 곁으로 옮지 않는다
    const a = foe(s, at.x + 700, at.y, { hp: 50 });
    const b = foe(s, at.x + 730, at.y);
    applyBurn(s, a, 5);
    damageUnit(s, ctx, a, 9999, null, 999);
    expect(burning(s, b)).toBe(0);
  });

  it('들불: 3겹 이상 타는 적이 1초마다 곁의 적에게 불을 옮기고, 화상은 2초 만에 꺼진다', () => {
    const { s, ctx, at } = setup('ign_docSpread');
    expect(ignDoctrine(s)).toBe('wild');
    const a = foe(s, at.x + 300, at.y);
    const b = foe(s, at.x + 300 + WILD_R * 0.6, at.y);
    const far = foe(s, at.x + 300 + WILD_R * 3, at.y);
    applyBurn(s, a, 2);
    expect(a.burnUntil! - s.time).toBeCloseTo(WILD_TIME, 5);
    run(s, ctx, 0.6);
    expect(burning(s, b)).toBe(0); // 2겹은 번지지 않는다
    applyBurn(s, a, 1);
    run(s, ctx, 0.6);
    expect(burning(s, b)).toBe(1);
    expect(burning(s, far)).toBe(0);
    // 아무도 다시 치지 않으면 2초 남짓에 모두 꺼진다
    run(s, ctx, 4.5);
    expect(burning(s, a)).toBe(0);
    expect(burning(s, b)).toBe(0);
  });

  it('들불: 옮겨붙은 불이 3겹이 되면 그 적도 다시 번진다 (5겹 적에게는 옮기지 않는다)', () => {
    const { s, ctx, at } = setup('ign_docSpread');
    const a = foe(s, at.x + 300, at.y);
    const b = foe(s, at.x + 360, at.y);
    const c = foe(s, at.x + 420, at.y);
    for (let i = 0; i < 8 * 2; i++) { applyBurn(s, a, 5); run(s, ctx, 0.5); }
    expect(burning(s, b)).toBeGreaterThanOrEqual(3);
    expect(burning(s, c)).toBeGreaterThan(0);
  });

  it('쇠 녹이기: 겹마다 장갑 -1·받는 피해 +4% (누가 치든), 화상 피해는 절반', () => {
    const base = setup();
    const melt = setup('ign_docAnvil');
    expect(ignDoctrine(melt.s)).toBe('melt');
    const hit = (o: ReturnType<typeof setup>, stacks: number) => {
      const e = foe(o.s, o.at.x + 300, o.at.y, { armor: 6 });
      if (stacks) applyBurn(o.s, e, stacks);
      const h = e.hp;
      damageUnit(o.s, o.ctx, e, 20, null, 0);
      return h - e.hp;
    };
    expect(hit(base, 5)).toBeCloseTo(20 - 6, 5);
    expect(hit(melt, 0)).toBeCloseTo(20 - 6, 5);
    expect(hit(melt, 3)).toBeCloseTo(20 * (1 + MELT_TAKEN * 3) - (6 - MELT_ARMOR * 3), 5);
    expect(hit(melt, 5)).toBeCloseTo(Math.max(20 * (1 + MELT_TAKEN * 5) - Math.max(0, 6 - MELT_ARMOR * 5), 0), 5);
    // 화상 틱: 5겹 × 4 × 0.5초 × 절반 × 받는 피해 +20%
    const { s, ctx, at } = melt;
    const e = foe(s, at.x + 700, at.y);
    applyBurn(s, e, BURN_MAX);
    const h = e.hp;
    run(s, ctx, 0.55);
    expect(h - e.hp).toBeCloseTo(BURN_DPS * BURN_MAX * 0.5 * MELT_BURN * (1 + MELT_TAKEN * BURN_MAX), 3);
  });

  it('쇠 녹이기·들불은 내 병력의 화상에는 붙지 않는다', () => {
    const { s, ctx, at } = setup('ign_docAnvil');
    const me = spawnUnit(s, 'ign_flamer', 'player', 'player', at, { type: 'idle' })!;
    keyedBuff(s, me, 'mute', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]);
    applyBurn(s, me, 5);
    const h = me.hp;
    damageUnit(s, ctx, me, 20, null, 0);
    expect(h - me.hp).toBeCloseTo(Math.max(20 - me.stats.armor, 4), 5);
  });
});
