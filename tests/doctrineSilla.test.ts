/* 실라 교리 — 아픔 나누기 · 얽어매기 · 번개 실 (교리가 없으면 신경 실 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { damageUnit } from '../src/engine/combat';
import { HOOK_MAX, HOOK_SEC, HOOK_SLOW, HOOK_TAKEN, PULSE_DPS, SHARE_LOSS, SHARE_PART, hookCount, slDoctrine } from '../src/engine/sillaDoc';
import { NERVE_REACH, netOn } from '../src/engine/nerve';
import { missions, commanderById } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doc?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'silla', doctrineId: doc } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 700, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const still = [{ stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }, { stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }];
const mine = (s: BattleState, x: number, y: number, id = 'sl_spinner', mute = true): UnitState => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'pin', 1e6, [{ stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'moveSpeed', op: 'mul', value: -1 }, ...(mute ? [still[1]] : [])]);
  u.hp = u.stats.maxHp; return u;
};
const foe = (s: BattleState, x: number, y: number, move = false): UnitState => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 5000 - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, still[1], ...(move ? [] : [still[0]])]);
  u.hp = u.stats.maxHp; return u;
};
/** 셋을 촘촘히 세운다 (모두 서로 이어진다) */
const trio = (s: BattleState, ctx: Parameters<typeof step>[1], x: number, y: number) => {
  const a = mine(s, x, y), b = mine(s, x + 60, y), c = mine(s, x, y + 60);
  run(s, ctx, 0.3);
  return [a, b, c];
};

describe('실라 교리', () => {
  it('데이터: id·레벨은 그대로, 셋 다 신경 실 대신이고 실은 잇는다', () => {
    const c = commanderById.get('silla')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['sl_docWide', 'sl_docThick', 'sl_docPulse']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['아픔 나누기 교리', '얽어매기 교리', '번개 실 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) {
      expect(d.description.startsWith('신경 실 대신:'), d.id).toBe(true);
      expect(d.modifiers.some((m) => m.stat === 'nerveLink' && m.value > 0), d.id).toBe(true);
    }
  });

  it('교리 없음: 실 가닥마다 덜 맞고, 피해를 나누지 않으며, 적에게 실이 걸리지 않는다', () => {
    const { s, ctx, at } = setup();
    expect(slDoctrine(s)).toBeNull();
    const [a, b, c] = trio(s, ctx, at.x, at.y);
    expect(a.nerveLinks).toBe(2);
    expect(a.nerveGuard).toBeCloseTo(0.08, 5);
    const hb = b.hp, hc = c.hp, ha = a.hp;
    damageUnit(s, ctx, a, 100, null, 0);
    const k = a.stats.damageTaken ?? 1; // 레벨 보상 받는 피해 -5%
    expect(ha - a.hp).toBeCloseTo(100 * k * 0.92, 3);
    expect(b.hp).toBe(hb); expect(c.hp).toBe(hc);
    const atk = mine(s, at.x - 300, at.y, 'sl_webber', false);
    const e = foe(s, at.x - 300 + 200, at.y);
    run(s, ctx, 2);
    expect(e.hp).toBeLessThan(e.stats.maxHp);
    expect(e.slHooks).toBeUndefined();
    expect(atk.hp).toBeGreaterThan(0);
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('sl_docPulse', 10);
    expect(slDoctrine(s)).toBeNull();
  });

  it('아픔 나누기: 덜 맞는 효과 없이, 피해의 절반을 실 건너 곁이 나눠 받고 그 절반은 사라진다', () => {
    const { s, ctx, at } = setup('sl_docWide');
    expect(slDoctrine(s)).toBe('share');
    const [a, b, c] = trio(s, ctx, at.x, at.y);
    expect(a.nerveLinks).toBe(2);
    expect(a.nerveGuard).toBeUndefined();
    const ha = a.hp, hb = b.hp, hc = c.hp;
    const k = a.stats.damageTaken ?? 1; // 레벨 보상 받는 피해 -5%
    damageUnit(s, ctx, a, 100, null, 0);
    expect(ha - a.hp).toBeCloseTo(100 * k * (1 - SHARE_PART), 3);
    const each = (100 * k * SHARE_PART * (1 - SHARE_LOSS)) / 2;
    expect(hb - b.hp).toBeCloseTo(each, 3);
    expect(hc - c.hp).toBeCloseTo(each, 3);
    // 혼자 떨어진 병력은 나눌 곳이 없다
    const lone = mine(s, at.x + 600, at.y);
    run(s, ctx, 0.3);
    const h = lone.hp;
    damageUnit(s, ctx, lone, 100, null, 0);
    expect(h - lone.hp).toBeCloseTo(100 * k, 3);
    // 많이 다친 곁 병력(30% 아래)은 나눠 받지 않는다
    b.hp = b.stats.maxHp * 0.2; c.hp = c.stats.maxHp * 0.2;
    const ha2 = a.hp, hb2 = b.hp;
    damageUnit(s, ctx, a, 100, null, 0);
    expect(ha2 - a.hp).toBeCloseTo(100 * k, 3);
    expect(b.hp).toBe(hb2);
  });

  it('얽어매기: 실라 병력이 친 적에게 실이 걸려 더 아프게 맞고 느려지며, 3초 뒤 풀린다', () => {
    const { s, ctx, at } = setup('sl_docThick');
    expect(slDoctrine(s)).toBe('hook');
    const e = foe(s, at.x + 200, at.y, true);
    keyedBuff(s, e, 'root', 1e6, [still[0]]);
    const shooters = [0, 1, 2].map((i) => mine(s, at.x, at.y - 40 + i * 40, 'sl_webber', false));
    run(s, ctx, 0.3);
    expect(shooters[0].nerveGuard).toBeUndefined();
    run(s, ctx, 1.5);
    expect(hookCount(s, e)).toBe(3);
    const h = e.hp;
    damageUnit(s, ctx, e, 100, null, 0);
    expect(h - e.hp).toBeCloseTo(100 * (1 + HOOK_TAKEN * 3), 3);
    // 거미줄 사수의 끈적한 실(-40%) 보다 약하면 그쪽이 남는다: 실이 셋이면 -24%
    expect(1 - HOOK_SLOW * 3).toBeGreaterThan(0.6);
    // 쏘는 병력을 치우면 3초 뒤 풀린다
    for (const u of shooters) u.hp = 0;
    run(s, ctx, HOOK_SEC + 0.3);
    expect(hookCount(s, e)).toBe(0);
    const h2 = e.hp;
    damageUnit(s, ctx, e, 100, null, 0);
    expect(h2 - e.hp).toBeCloseTo(100, 3);
  });

  it('얽어매기: 가닥은 5까지, 실이 걸린 적은 이동이 느려진다', () => {
    const { s, ctx, at } = setup('sl_docThick');
    const e = foe(s, at.x + 30, at.y, true);
    const pack = Array.from({ length: 7 }, (_, i) => mine(s, at.x - 10 + (i % 3) * 10, at.y - 30 + i * 10, 'sl_spinner', false));
    run(s, ctx, 2);
    expect(pack.length).toBe(7);
    expect(hookCount(s, e)).toBe(HOOK_MAX);
    expect(e.slowFactor).toBeLessThanOrEqual(1 - HOOK_SLOW * HOOK_MAX + 1e-6);
  });

  it('번개 실: 그물을 켜지 않아도 실 위의 적이 초당 10 피해를 받고, 실이 220 까지 닿는다', () => {
    const { s, ctx, at } = setup('sl_docPulse');
    expect(slDoctrine(s)).toBe('pulse');
    const a = mine(s, at.x, at.y), b = mine(s, at.x + NERVE_REACH + 40, at.y);
    run(s, ctx, 0.3);
    expect(a.nerveLinks).toBe(1);
    expect(a.nerveGuard).toBeCloseTo(0.02, 5);
    expect(netOn(s, 'player')).toBe(false);
    const e = foe(s, at.x + (NERVE_REACH + 40) / 2, at.y);
    const off = foe(s, at.x + 100, at.y + 200);
    const h = e.hp;
    run(s, ctx, 2);
    expect(h - e.hp).toBeCloseTo(PULSE_DPS * 2, -1);
    expect(off.hp).toBe(off.stats.maxHp);
    // 기본은 그물을 켜야만 친다
    const base = setup();
    const a2 = mine(base.s, base.at.x, base.at.y), b2 = mine(base.s, base.at.x + 120, base.at.y);
    const e2 = foe(base.s, base.at.x + 60, base.at.y);
    run(base.s, base.ctx, 2);
    expect(a2.nerveLinks).toBe(1);
    expect(b2.hp).toBeGreaterThan(0);
    expect(e2.hp).toBe(e2.stats.maxHp);
  });
});
