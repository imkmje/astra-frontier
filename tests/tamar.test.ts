/* 5.190: 폭풍족 (정전기 · 번개 기둥 · 돛대 망루) · 타마르 (폭풍 항해사) — 바람 부르기 · 교리 셋 · 스킬 셋 · 폭풍 전선 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById, unitById } from '../src/data/registry';
import { DEFENSE_SETS } from '../src/data/defenses';
import { pairOf } from '../src/data/pairs';
import { callWind, inWind, planWind, SCENT, STATIC, voltArc, windFrom, WIND_BACK } from '../src/engine/storm';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, doctrineId?: string, main = 'tamar') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#8fb4ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 300, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const mine = (s: BattleState, x: number, y: number, id = 'tm_harpooner') => spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
const foe = (s: BattleState, x: number, y: number, speed = 0.02, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 50000 - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'moveSpeed', op: 'mul', value: speed - 1 }, { stat: 'attackDamage', op: 'mul', value: -0.99 }]);
  u.hp = u.stats.maxHp; return u;
};
const lost = (u: UnitState) => u.stats.maxHp - u.hp;
const call = (s: BattleState, ctx: Ctx, x: number, y: number) => { s.mechanic.charge = 1; return callWind(s, ctx, { x, y }); };
/** 때리지 않게 묶어 둔다 */
const mute = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'mute', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };

describe('폭풍족과 타마르 (5.190)', () => {
  it('데이터: 폭풍 기원, 병력 셋, 바람 부르기, 폭풍 전선, 방어 시설 둘', () => {
    const c = commanderById.get('tamar')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['타마르', '폭풍 항해사', '폭풍', 64]);
    expect(c.units.map((u) => u.id)).toEqual(['tm_hooker', 'tm_harpooner', 'tm_sailcar']);
    expect([c.mechanic?.type, c.ultimate?.special?.kind]).toEqual(['windCall', 'stormFront']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(pairOf('tamar', 'maren')?.kind).toBe('전우'); expect(pairOf('tamar', 'seraph')?.kind).toBe('숙적');
    expect(DEFENSE_SETS['폭풍']).toEqual(['df_boltPillar', 'df_mastTower']);
    expect(unitById.get('df_boltPillar')?.stats.static).toBeGreaterThan(0);
  });

  it('바람길 안에서 기절한 적은 제때 깨어난다 (느려짐이 기절을 늘리지 않는다)', () => {
    const { s, ctx, at } = setup(); mute(s, mine(s, at.x, at.y)); const e = foe(s, at.x + 200, at.y); call(s, ctx, at.x + 200, at.y);
    step(s, ctx); e.slowFactor = 0; e.slowUntil = s.time + 1; run(s, ctx, 0.8); expect(e.slowFactor).toBe(0); run(s, ctx, 0.8); expect(e.slowFactor).toBeGreaterThan(0.3); expect(e.slowFactor).toBeLessThan(1);
  });
  it('정전기: 움직인 만큼 차고, 가득 차면 다음 공격이 곁의 적 둘에게 옮겨붙는다. 다른 기원 병력은 차지 않는다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y);
    u.order = { type: 'move', pos: { x: at.x + 600, y: at.y } }; run(s, ctx, 1);
    const part = u.volt ?? 0; expect(part).toBeGreaterThan(0.1); expect(part).toBeLessThan(0.7);
    run(s, ctx, 3); expect(u.volt).toBe(1);
    u.order = { type: 'idle' }; u.pos = { ...at }; s.units = [u]; step(s, ctx); expect(u.volt).toBe(1);
    const near = [0, 1, 2].map((i) => foe(s, u.pos.x + 160 + i * 40, u.pos.y)), far = foe(s, u.pos.x + 160, u.pos.y + STATIC.range + 80);
    run(s, ctx, 2.4);
    expect(u.volt).toBeLessThan(1); expect(near.filter((e) => lost(e) > 0).length).toBe(3); expect(lost(far)).toBe(0);
    const other = setup(10, undefined, 'ivar'), w = mine(other.s, other.at.x, other.at.y, 'iv_warden');
    w.order = { type: 'move', pos: { x: other.at.x + 500, y: other.at.y } }; run(other.s, other.ctx, 3); expect(w.volt ?? 0).toBe(0);
  });

  it('번개 기둥은 가만히 서 있어도 싸우는 동안 3초마다 전기가 찬다', () => {
    const { s, ctx, at } = setup(); const p = spawnUnit(s, 'df_boltPillar', 'player', 'defense', at)!;
    run(s, ctx, 3); expect(p.volt ?? 0).toBe(0);
    foe(s, at.x + 150, at.y); const b = foe(s, at.x + 190, at.y + 60); s.stormFx = undefined; run(s, ctx, 4.4);
    expect((s.stormFx ?? []).some((f) => (f as { kind: string }).kind === 'arc')).toBe(true); expect(lost(b)).toBeGreaterThan(0);
  });

  it('바람길: 가장 가까운 병력 조금 뒤에서 누른 쪽으로 열린다. 안의 아군은 빨라지고 적은 느려진다', () => {
    const { s, ctx, at } = setup(); const u = mute(s, mine(s, at.x, at.y)), e = foe(s, at.x + 300, at.y, 0.3), off = foe(s, at.x + 200, at.y + 260, 0.3), v0 = u.stats.moveSpeed;
    expect(callWind(s, ctx, { x: at.x + 200, y: at.y })).toEqual({ ok: false, reason: 'charge' });
    expect(windFrom(s, { x: at.x + 200, y: at.y })!.x).toBeCloseTo(at.x - WIND_BACK, 0);
    expect(call(s, ctx, at.x + 200, at.y).ok).toBe(true); expect(s.mechanic.charge).toBe(0);
    expect([inWind(s.winds![0], u.pos), inWind(s.winds![0], e.pos), inWind(s.winds![0], off.pos)]).toEqual([true, true, false]);
    run(s, ctx, 0.5); expect(u.stats.moveSpeed / v0).toBeCloseTo(1.4, 1);
    expect(e.slowFactor).toBeCloseTo(0.65, 2); expect(off.slowUntil > s.time).toBe(false);
    run(s, ctx, 12); expect(s.winds).toBeUndefined();
  });

  it('바람 냄새: 번개가 옮겨붙을 때마다 0.4초, 1초에 1.2초까지. 교리를 고르면 없다', () => {
    const go = (doc?: string) => { const { s, ctx, at } = setup(15, doc); const u = mute(s, mine(s, at.x, at.y)); foe(s, at.x + 420, at.y); s.mechanic.charge = 0; for (let i = 0; i < 6; i++) voltArc(s, ctx, u, 'player', { x: at.x + 420, y: at.y }, new Set(), 1); return s.mechanic.charge * 24; };
    expect(go()).toBeCloseTo(SCENT.perSec, 3); expect(go('tm_docGale')).toBe(0);
  });

  it('교리: 맞바람은 적을 밀고, 순항은 길고 공격력을 올리고, 폭풍의 눈은 둥글고 아군을 지킨다', () => {
    const a = setup(15, 'tm_docGale'); mute(a.s, mine(a.s, a.at.x, a.at.y)); const e = foe(a.s, a.at.x + 200, a.at.y), x0 = e.pos.x;
    call(a.s, a.ctx, a.at.x + 200, a.at.y); run(a.s, a.ctx, 3); expect(e.pos.x - x0).toBeGreaterThan(60);
    const b = setup(15, 'tm_docCruise'), u = mute(b.s, mine(b.s, b.at.x, b.at.y)), h = mine(b.s, b.at.x, b.at.y + 30), d0 = h.stats.attackDamage;
    call(b.s, b.ctx, b.at.x + 200, b.at.y); expect(b.s.winds![0].until - b.s.time).toBeCloseTo(20, 3); run(b.s, b.ctx, 0.5); expect(h.stats.attackDamage / d0).toBeCloseTo(1.15, 2); expect(u.hp).toBeGreaterThan(0);
    const c = setup(15, 'tm_docEye'), w = mute(c.s, mine(c.s, c.at.x, c.at.y)), rim = foe(c.s, c.at.x + 210, c.at.y), mid = foe(c.s, c.at.x + 90, c.at.y);
    const t0 = w.stats.damageTaken; call(c.s, c.ctx, c.at.x, c.at.y); expect(c.s.winds![0].eye).toBe(true); run(c.s, c.ctx, 1.1); expect(w.stats.damageTaken / t0).toBeCloseTo(0.78, 2); expect(lost(rim)).toBeGreaterThan(10); expect(lost(mid)).toBe(0);
  });

  it('작살 세례: 다섯 번 꽂히며 가운데로 끌어당긴다. 시설은 끌리지 않는다', () => {
    const { s, ctx, at } = setup(); const e = foe(s, at.x + 80, at.y + 10), x0 = e.pos.x; s.resources.ether = 200;
    expect(castSkill(s, ctx, 0, at, 0).ok).toBe(true); step(s, ctx); expect(s.harpoons).toHaveLength(5);
    run(s, ctx, 1.4); expect(s.harpoons).toBeUndefined(); expect(lost(e)).toBeGreaterThan(50); expect(e.pos.x).toBeLessThan(x0 - 20);
  });

  it('돛 펴기: 보호막이 생기고 전기가 바로 가득 찬다', () => {
    const { s, ctx, at } = setup(); const u = mute(s, mine(s, at.x, at.y)); s.resources.ether = 200;
    castSkill(s, ctx, 1, at, 0); step(s, ctx); expect(u.volt).toBe(1); expect(u.shield).toBeGreaterThan(50);
    run(s, ctx, 8.5); expect(u.shield).toBe(0);
  });

  it('회오리: 적 쪽으로 나아가고, 작은 적은 떠오르지만 큰 적은 느려지기만 한다', () => {
    const { s, ctx, at } = setup(); mute(s, mine(s, at.x - 150, at.y)); const e = foe(s, at.x + 20, at.y), big = foe(s, at.x + 40, at.y + 30, 0.3, 'en_colossus'); s.resources.ether = 200;
    castSkill(s, ctx, 2, at, 0); step(s, ctx); step(s, ctx); const x0 = s.twisters![0].x; expect(e.slowFactor).toBe(0); expect(e.lofted).toBeTruthy(); expect(big.lofted).toBeFalsy();
    run(s, ctx, 2); expect(s.twisters![0].x - x0).toBeGreaterThan(60); expect(lost(e)).toBeGreaterThan(40);
  });

  it('폭풍 전선: 지나가며 적을 한 번씩 치고 밀며, 아군의 전기를 채우고, 벼락을 떨어뜨린다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK); const u = mute(s, mine(s, at.x, at.y)), e = foe(s, at.x + 260, at.y), x0 = e.pos.x; s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', { x: at.x + 300, y: at.y }).ok).toBe(true); run(s, ctx, 5.2);
    expect(s.ultRuns?.some((r) => r.kind === 'stormFront') ?? false).toBe(false); expect(lost(e)).toBeGreaterThan(400); expect(e.pos.x - x0).toBeGreaterThan(40); expect(u.volt).toBe(1);
  });

  it('컴퓨터는 병력이 모이고 적이 가까울 때 바람을 연다. 안내는 찬 뒤에 권한다', () => {
    const { s, ctx, at } = setup(); s.mechanic.charge = 0; expect(mechanicHint(s, ctx)?.now).toBe(false);
    s.mechanic.charge = 1; expect(mechanicHint(s, ctx)?.now).toBe(true); mine(s, at.x, at.y); foe(s, at.x + 200, at.y); expect(planWind(s, ctx, 'player')).toBe(false);
    for (let i = 1; i < 5; i++) mine(s, at.x, at.y + i * 25); expect(planWind(s, ctx, 'player')).toBe(true);
  });
});
