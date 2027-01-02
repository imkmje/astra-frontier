/* 6.3: 요람 (등불을 켜는 관리 지능) — 냉동실 · 등불 · 교리 셋 · 스킬 셋 · 전원 기상 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { missions, commanders, unitById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import { mimicable } from '../src/engine/mimic';
import { bedCount, coldMech, coldOf, coldValid, planCold, useColdRoom, wakeBoost } from '../src/engine/coldRoom';
import { mechanicAimRadius, rechargeSeconds, useMechanicAt } from '../src/engine/mechanics';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(level = 10, doctrineId?: string, main = 'yoram') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#ffc978', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = []; s.resources.ether = 999;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  step(s, ctx);
  return { s, ctx, at: { x: base.pos.x + 400, y: base.pos.y } };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const foe = (s: BattleState, x: number, y: number, hp = 50000, id = 'en_infantry', speed = 0) => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'moveSpeed', op: 'add', value: speed - u.stats.moveSpeed }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp; u.shield = 0; return u;
};
const mine = (s: BattleState, x: number, y: number, id = 'yr_guard') => spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
const lost = (u: UnitState) => u.stats.maxHp - u.hp;
const slot = (s: BattleState, id: string) => s.skills.findIndex((k) => k.skillId === id);
const full = (s: BattleState) => { s.mechanic.charge = 1; };
const fell = (s: BattleState, ctx: Ctx, u: UnitState) => damageUnit(s, ctx, u, 1e6, 0);
const beds = (s: BattleState) => coldOf(s).beds.length;

describe('6.3 요람', () => {
  it('짝과 그림 자료가 있다', () => {
    expect(commanders.find((c) => c.id === 'yoram')?.units).toHaveLength(4);
    for (const o of ['lethe', 'edict', 'logan']) expect(pairOf('yoram', o), o).toBeTruthy();
  });
  it('쓰러질 만큼 맞은 병력은 침대에 담긴다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y);
    fell(s, ctx, u); expect(beds(s)).toBe(1); expect(coldOf(s).beds[0].unitId).toBe('yr_guard'); step(s, ctx);
    expect(s.units).not.toContain(u);
  });
  it('침대는 여덟. 다 차면 여느 병력처럼 쓰러진다', () => {
    const { s, ctx, at } = setup(); for (let i = 0; i < 9; i++) fell(s, ctx, mine(s, at.x + i * 20, at.y)); step(s, ctx);
    expect(beds(s)).toBe(8); expect(s.units.filter((u) => u.side === 'player')).toHaveLength(0);
  });
  it('적과 시간이 정해진 소환물은 담기지 않는다', () => {
    const { s, ctx, at } = setup(); const e = foe(s, at.x, at.y, 100), g = mine(s, at.x, at.y + 30); g.expireAt = s.time + 9; fell(s, ctx, e); fell(s, ctx, g); expect(beds(s)).toBe(0);
  });
  it('40초마다, 아군 500 안에서, 체력 60%로 한꺼번에 깨어난다. 공격력은 한 기마다 5%', () => {
    const { s, ctx, at } = setup(); for (let i = 0; i < 4; i++) fell(s, ctx, mine(s, at.x + i * 20, at.y)); const k = mine(s, at.x, at.y); step(s, ctx);
    expect(rechargeSeconds(s)).toBeCloseTo(40, 3); s.mechanic.charge = 0.5; expect(useColdRoom(s, ctx, at)).toEqual({ ok: false, reason: 'charge' }); full(s);
    expect(coldValid(s, coldMech(s, 'player')!, { x: k.pos.x + 620, y: k.pos.y })).toBe(false); expect(useColdRoom(s, ctx, { x: k.pos.x + 620, y: k.pos.y })).toEqual({ ok: false, reason: 'range' });
    const atk = k.stats.attackDamage; expect(useMechanicAt(s, ctx, at)).toBeTruthy(); expect(beds(s)).toBe(0); expect(s.mechanic.charge).toBe(0);
    const w = s.units.filter((u) => u.coldUntil); expect(w).toHaveLength(4); for (const u of w) expect(u.hp / u.stats.maxHp).toBeCloseTo(0.6, 2);
    step(s, ctx); expect(w[0].stats.attackDamage / atk).toBeCloseTo(1.2, 3); expect(k.stats.attackDamage).toBeCloseTo(atk, 3); run(s, ctx, 6.5); expect(w[0].stats.attackDamage).toBeCloseTo(atk, 3);
    expect(mechanicAimRadius(s)).toBeGreaterThan(0);
  });
  it('공격력은 40%까지만 는다', () => { const { s } = setup(); const m = coldMech(s, 'player')!; expect(wakeBoost(s, m, 'player', 8)).toBeCloseTo(0.4, 6); expect(wakeBoost(s, m, 'player', 12)).toBeCloseTo(0.4, 6); });
  it('깨어난 병력은 90초 동안 다시 담기지 않는다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y); fell(s, ctx, mine(s, at.x, at.y)); full(s); useColdRoom(s, ctx, at);
    const u = s.units.find((v) => v.coldUntil)!; fell(s, ctx, u); expect(beds(s)).toBe(0);
    const v = mine(s, at.x, at.y); v.coldUntil = s.time - 0.1; fell(s, ctx, v); expect(beds(s)).toBe(1);
  });
  it('자는 병력도 동시에 둘 수 있는 수에 든다', () => {
    const { s, ctx, at } = setup(); expect(unitById.get('yr_hangar')!.maxActive).toBe(4); fell(s, ctx, mine(s, at.x, at.y, 'yr_hangar')); expect(beds(s)).toBe(1);
  });
  it('등불: 적이 곁에 없고 3초 동안 안 맞으면 1초에 1.5% 회복', () => {
    const { s, ctx, at } = setup(1); const u = mine(s, at.x, at.y); damageUnit(s, ctx, u, 200, 0); const h = u.hp; run(s, ctx, 2.5); expect(u.hp).toBeCloseTo(h, 1);
    run(s, ctx, 0.7); const h2 = u.hp; run(s, ctx, 2); expect((u.hp - h2) / u.stats.maxHp).toBeCloseTo(0.03, 2); foe(s, at.x + 200, at.y); step(s, ctx); const h3 = u.hp; run(s, ctx, 1); expect(u.hp).toBeCloseTo(h3, 1);
  });
  it('깊은 잠: 체력을 가득 채워 깨어나고 침대는 다섯. 등불은 없다', () => {
    const { s, ctx, at } = setup(10, 'yr_docDeep'); expect(bedCount(s, coldMech(s, 'player')!, 'player')).toBe(5); const k = mine(s, at.x, at.y); k.hp *= 0.5; const h = k.hp; run(s, ctx, 4); expect(k.hp).toBeCloseTo(h, 1);
    for (let i = 0; i < 6; i++) fell(s, ctx, mine(s, at.x, at.y)); expect(beds(s)).toBe(5); full(s); useColdRoom(s, ctx, at); for (const u of s.units.filter((v) => v.coldUntil)) expect(u.hp / u.stats.maxHp).toBeCloseTo(1, 3);
  });
  it('이른 기상: 20초, 체력 40%, 공격력은 그대로', () => {
    const { s, ctx, at } = setup(10, 'yr_docEarly'); expect(rechargeSeconds(s)).toBeCloseTo(20, 3); const k = mine(s, at.x, at.y); for (let i = 0; i < 3; i++) fell(s, ctx, mine(s, at.x, at.y)); full(s); useColdRoom(s, ctx, at);
    const u = s.units.find((v) => v.coldUntil)!; expect(u.hp / u.stats.maxHp).toBeCloseTo(0.4, 2); step(s, ctx); expect(u.stats.attackDamage).toBeCloseTo(k.stats.attackDamage, 3);
  });
  it('야간 순찰: 자는 병력 하나마다 공격력 2%', () => {
    const { s, ctx, at } = setup(15, 'yr_docPatrol'); const k = mine(s, at.x, at.y); step(s, ctx); const a = k.stats.attackDamage; for (let i = 0; i < 5; i++) fell(s, ctx, mine(s, at.x, at.y)); run(s, ctx, 0.2);
    expect(k.stats.attackDamage / a).toBeCloseTo(1.1, 3); full(s); useColdRoom(s, ctx, at); run(s, ctx, 0.3); expect(k.stats.attackDamage).toBeCloseTo(a, 3);
  });
  it('냉각수: 110 피해, 4초 동안 35% 느려진다', () => {
    const { s, ctx, at } = setup(1); const e = foe(s, at.x, at.y), far = foe(s, at.x + 400, at.y); castSkill(s, ctx, slot(s, 'yr_coolant'), at, 0); run(s, ctx, 0.3);
    expect(lost(e)).toBeCloseTo(110, 0); expect(lost(far)).toBe(0); expect(e.slowFactor).toBeCloseTo(0.65, 3); expect(e.slowUntil - s.time).toBeGreaterThan(3.3);
  });
  it('비상 격벽: 적 쪽을 막고, 적의 포탄을 대신 맞으며, 7초 뒤나 체력이 다하면 내려간다', () => {
    const { s, ctx, at } = setup(); foe(s, at.x + 300, at.y); castSkill(s, ctx, slot(s, 'yr_hatch'), at, 0); run(s, ctx, 0.3);
    const w = s.walls!.find((q) => q.free)!; expect(Math.cos(w.dir)).toBeGreaterThan(0.9); expect(w.maxHp).toBeCloseTo(900, 0); run(s, ctx, 7.2); expect(s.walls?.some((q) => q.free) ?? false).toBe(false);
  });
  it('걷는 적은 격벽을 지나지 못한다', () => {
    const { s, ctx, at } = setup(); const e = foe(s, at.x + 150, at.y, 50000, 'en_infantry', 90); e.order = { type: 'move', pos: { x: at.x - 300, y: at.y } } as never; castSkill(s, ctx, slot(s, 'yr_hatch'), at, 0); run(s, ctx, 4);
    expect(e.pos.x).toBeGreaterThan(at.x - 5);
  });
  it('이름 부르기: 가장 많이 다친 셋을 35% 회복', () => {
    const { s, ctx, at } = setup(); const f = foe(s, at.x + 250, at.y); const us = [0.1, 0.5, 0.3, 0.7].map((h, i) => { const u = mine(s, at.x, at.y + i * 30, 'yr_keeper'); u.hp = u.stats.maxHp * h; return u; }); void f;
    expect(castSkill(s, ctx, slot(s, 'yr_name'), at, 0)).toEqual({ ok: true }); step(s, ctx); const r = us.map((u) => u.hp / u.stats.maxHp); expect(r[0]).toBeCloseTo(0.45, 1); expect(r[1]).toBeCloseTo(0.85, 1); expect(r[2]).toBeCloseTo(0.65, 1); expect(r[3]).toBeCloseTo(0.7, 1);
  });
  it('다친 아군이 없으면 이름 부르기는 쓰이지 않는다', () => { const { s, ctx, at } = setup(); mine(s, at.x, at.y); expect(castSkill(s, ctx, slot(s, 'yr_name'), at, 0)).toMatchObject({ ok: false }); });
  it('전원 기상: 빈 침대는 경비기로 채워 여덟이 깨어나고, 경비기만 30초 뒤 돌아간다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK); foe(s, at.x + 250, at.y); for (let i = 0; i < 3; i++) fell(s, ctx, mine(s, at.x, at.y, 'yr_keeper')); s.ult!.player!.charge = 1; expect(castUlt(s, ctx, 'player', at)).toBeTruthy(); run(s, ctx, 1.1);
    const w = s.units.filter((u) => u.coldUntil); expect(w).toHaveLength(8); expect(w.filter((u) => u.defId === 'yr_keeper')).toHaveLength(3); for (const u of w) expect(u.hp / u.stats.maxHp).toBeGreaterThan(0.98);
    const g = w.find((u) => u.defId === 'yr_guard')!, h = g.hp; damageUnit(s, ctx, g, 102, 0); expect(h - g.hp).toBeLessThan(75); expect(h - g.hp).toBeGreaterThan(60);
    run(s, ctx, 31); const left = s.units.filter((u) => u.side === 'player' && u.hp > 0); expect(left.filter((u) => u.defId === 'yr_keeper')).toHaveLength(3); expect(left.filter((u) => u.defId === 'yr_guard')).toHaveLength(0);
  });
  it('컴퓨터는 침대가 웬만큼 차면 싸우는 곳에서 깨운다', () => {
    const { s, ctx, at } = setup(); for (let i = 0; i < 6; i++) mine(s, at.x, at.y + i * 20); foe(s, at.x + 150, at.y); fell(s, ctx, mine(s, at.x, at.y)); full(s); expect(planCold(s, ctx, 'player')).toBe(false);
    for (let i = 0; i < 5; i++) fell(s, ctx, mine(s, at.x, at.y)); expect(planCold(s, ctx, 'player')).toBe(true); expect(beds(s)).toBe(0);
  });
  it('아나포라가 냉각수와 비상 격벽을 따라 할 수 있다', () => { const k = (id: string) => commanders.flatMap((c) => c.skills).find((q) => q.id === id)!; expect(mimicable(k('yr_coolant'))).toBe(true); expect(mimicable(k('yr_hatch'))).toBe(true); });
});
