/* 마렌 교리 — 맑은 샘 · 소용돌이 · 물길 (교리가 없으면 물장구 박자 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { activeSpring, useMechanicAt } from '../src/engine/mechanics';
import { CLEAR_HEAL, WET_KEY, WET_LIFE, WET_SLOW, WET_SPEED, WHIRL_DMG, marDoctrine } from '../src/engine/marenDoc';
import { missions, commanderById } from '../src/data/registry';
import { resolveGlobal } from '../src/engine/stats';
import type { BattleState, UnitState, Vec2 } from '../src/engine/types';

function setup(doc?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'maren', doctrineId: doc } as never,
    theme: { player: '#38c8ff', enemy: '#ff5c5c' }, commanderLevel: level,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const d = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
const mine = (s: BattleState, at: Vec2, id = 'mar_diver'): UnitState => {
  const u = spawnUnit(s, id, 'player', 'player', { ...at }, { type: 'idle' })!;
  keyedBuff(s, u, 'mute', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]);
  return u;
};
const foe = (s: BattleState, at: Vec2): UnitState => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { ...at }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 1e6 - u.stats.maxHp }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -0.95 }]);
  u.hp = u.stats.maxHp;
  return u;
};
/** 샘을 터뜨리고 첫 물보라(0.6초) 직후까지 돌린다 */
function pulse(o: ReturnType<typeof setup>, me: UnitState, e: UnitState) {
  o.s.mechanic.charge = 1;
  expect(useMechanicAt(o.s, o.ctx, o.at).ok).toBe(true);
  const p0 = { ...e.pos }, hp0 = e.hp, mine0 = me.hp;
  run(o.s, o.ctx, 0.8);
  return { moved: d(e.pos, o.at) - d(p0, o.at), dmg: hp0 - e.hp, healed: me.hp - mine0 };
}

describe('마렌 교리', () => {
  it('데이터: id·레벨은 그대로, 셋 다 물장구 박자 대신', () => {
    const c = commanderById.get('maren')!;
    expect(c.doctrines?.map((x) => x.id)).toEqual(['mar_docCurrent', 'mar_docTide', 'mar_docDeep']);
    expect(c.doctrines?.map((x) => x.name)).toEqual(['맑은 샘 교리', '소용돌이 교리', '물길 교리']);
    expect(c.doctrines?.map((x) => x.unlockLevel)).toEqual([6, 10, 15]);
    for (const x of c.doctrines ?? []) expect(x.description.startsWith('물장구 박자 대신:'), x.id).toBe(true);
  });

  it('교리 없음: 물장구 박자 그대로, 물보라는 적을 치고 밀어내며 내 병력을 고치지 않고, 물길이 없다', () => {
    const o = setup();
    expect(marDoctrine(o.s)).toBeNull();
    const me = mine(o.s, o.at);
    expect(me.stats.moveSpeed).toBeGreaterThan(76 * 1.1);
    me.hp = me.stats.maxHp * 0.5;
    const e = foe(o.s, { x: o.at.x + 60, y: o.at.y });
    const r = pulse(o, me, e);
    expect(r.dmg).toBeGreaterThan(0);
    expect(r.moved).toBeGreaterThan(15);
    expect(r.healed).toBe(0);
    me.order = { type: 'move', pos: { x: o.at.x + 400, y: o.at.y } };
    run(o.s, o.ctx, 2);
    expect(Object.keys(o.s.marWet ?? {}).length).toBe(0);
  });

  it('맑은 샘: 물보라가 안의 내 병력을 고치고, 적은 치지도 밀지도 않는다 (느려짐은 그대로)', () => {
    const o = setup('mar_docCurrent');
    expect(marDoctrine(o.s)).toBe('clear');
    const me = mine(o.s, o.at);
    expect(me.stats.moveSpeed).toBeLessThan(76 * 1.1); // 물장구 박자 꺼짐 (샘 밖)
    me.hp = me.stats.maxHp * 0.5;
    const e = foe(o.s, { x: o.at.x + 60, y: o.at.y });
    const r = pulse(o, me, e);
    expect(r.dmg).toBe(0);
    expect(Math.abs(r.moved)).toBeLessThan(5);
    expect(r.healed).toBeCloseTo(me.stats.maxHp * CLEAR_HEAL, 3);
    expect(e.slowUntil).toBeGreaterThan(o.s.time);
    expect(activeSpring(o.s)).not.toBeNull();
  });

  it('소용돌이: 물보라가 적을 가운데로 끌어당기고 더 아프며, 안의 내 병력은 빨라지지 않는다', () => {
    const ref = setup();
    const r0 = pulse(ref, mine(ref.s, ref.at), foe(ref.s, { x: ref.at.x + 120, y: ref.at.y }));
    const o = setup('mar_docTide');
    expect(marDoctrine(o.s)).toBe('whirl');
    const me = mine(o.s, o.at);
    const speed = me.stats.moveSpeed;
    const e = foe(o.s, { x: o.at.x + 120, y: o.at.y });
    const r = pulse(o, me, e);
    expect(r.moved).toBeLessThan(-20);
    expect(r.dmg / r0.dmg).toBeCloseTo(WHIRL_DMG, 1);
    expect(me.stats.moveSpeed).toBeCloseTo(speed, 5);
  });

  it('물길: 달려간 자리에 물길이 남아 마렌 병력은 빨라지고 적은 느려지며, 4초 뒤 마른다. 샘 충전은 느리다', () => {
    const o = setup('mar_docDeep');
    expect(marDoctrine(o.s)).toBe('stream');
    expect(resolveGlobal('mechCharge', 1, o.s.modifiers.player)).toBeCloseTo(0.5, 5);
    const me = spawnUnit(o.s, 'mar_diver', 'player', 'player', { ...o.at }, { type: 'idle' })!;
    const speed = me.stats.moveSpeed;
    me.order = { type: 'move', pos: { x: o.at.x + 300, y: o.at.y } };
    run(o.s, o.ctx, 1);
    const wet = Object.keys(o.s.marWet ?? {}).length;
    expect(wet).toBeGreaterThan(1);
    expect(me.buffs.some((b) => b.key === WET_KEY)).toBe(true);
    expect(me.stats.moveSpeed).toBeCloseTo(speed * (1 + WET_SPEED), 3);
    // 지나간 자리에 선 적은 느려진다
    const e = foe(o.s, { x: o.at.x + 55, y: o.at.y });
    keyedBuff(o.s, e, 'free', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: 10 }]);
    run(o.s, o.ctx, 0.3);
    expect(e.slowFactor).toBeCloseTo(1 - WET_SLOW, 5);
    // 멈춰 있으면 WET_LIFE 초 뒤 모두 마른다
    me.order = { type: 'idle' } as never;
    run(o.s, o.ctx, WET_LIFE + 2);
    expect(Object.keys(o.s.marWet ?? {}).length).toBe(0);
  });
});
