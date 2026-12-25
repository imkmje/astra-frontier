/* 5.110: 누비 (공생 · 홀씨 배달부) — 홀씨 떼 · 교리 셋 · 스킬 셋 · 궁극기 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import { flockFill, flocksOf, planFlock, sendFlock } from '../src/engine/flock';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, doctrineId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'nubi', deputyId: undefined, allyId: undefined, doctrineId } as never,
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
const mine = (s: BattleState, x: number, y: number, id = 'nb_porter') => spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
const foe = (s: BattleState, x: number, y: number, hp = 5000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'moveSpeed', op: 'mul', value: -0.98 }, { stat: 'attackDamage', op: 'mul', value: -0.95 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const lost = (u: UnitState) => u.stats.maxHp - u.hp;
/** 보내고 닿을 때까지 */
const go = (s: BattleState, ctx: Ctx, x: number, y: number) => { const r = sendFlock(s, ctx, { x, y }); for (let i = 0; i < 300 && flocksOf(s).some((f) => f.moving); i++) step(s, ctx); return r; };

describe('누비 (5.110)', () => {
  it('데이터: 공생 기원, 순서 60, 병력 셋, 홀씨 떼, 하늘 가득한 답장', () => {
    const c = commanderById.get('nubi')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['누비', '홀씨 배달부', '공생', 60]);
    expect(c.units.map((u) => u.id)).toEqual(['nb_porter', 'nb_blower', 'nb_wagon']);
    expect([c.mechanic?.type, c.ultimate?.special?.kind]).toEqual(['sporeFlock', 'replySky']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(pairOf('nubi', 'ruen')?.kind).toBe('숙적');
  });

  it('떼는 처음부터 하나 떠 있고, 누른 곳으로 날아가며, 병력에게서 먼 곳에는 못 보낸다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y);
    expect(flocksOf(s).length).toBe(1);
    expect(go(s, ctx, at.x + 200, at.y).ok).toBe(true);
    expect(flocksOf(s)[0].x).toBeCloseTo(at.x + 200, 0);
    run(s, ctx, 1); s.points = {};
    expect(sendFlock(s, ctx, { x: at.x + 900, y: at.y })).toEqual({ ok: false, reason: 'noTarget' });
  });

  it('적 위에서는 초당 15 피해를 주며 준 만큼 모으고, 적을 느리게 하고 표시한다', () => {
    const { s, ctx, at } = setup(); const e = foe(s, at.x + 200, at.y), u = mine(s, at.x - 200, at.y); void u;
    go(s, ctx, e.pos.x, e.pos.y); const h = lost(e), p = flocksOf(s)[0].pollen; run(s, ctx, 6);
    expect(lost(e) - h).toBeGreaterThan(85); expect(lost(e) - h).toBeLessThan(110);
    expect(flocksOf(s)[0].pollen - p).toBeCloseTo(lost(e) - h, 0);
    expect(e.slowFactor).toBeCloseTo(0.85, 2);
    expect(e.stats.damageTaken).toBeCloseTo(1.08, 2);
  });

  it('적이 없는 아군 곁에서는 꽃가루를 풀어 고치고, 푼 만큼 줄어든다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y); u.hp = 50;
    const f = flocksOf(s)[0]; f.x = f.tx = at.x; f.y = f.ty = at.y; f.pollen = 100; run(s, ctx, 5);
    expect(u.hp).toBeGreaterThan(148); expect(u.hp).toBeLessThan(162); expect(f.pollen).toBeCloseTo(0, 1); // 공생 병력의 자연 회복이 조금 더해진다
  });

  it('가득 찬 채로 멀리서 불려 오면 한꺼번에 쏟아진다. 가까이서 부르면 아니다', () => {
    const { s, ctx, at } = setup(); const u = mine(s, at.x, at.y), dmg = u.stats.attackDamage; u.hp = u.stats.maxHp * 0.3;
    const f = flocksOf(s)[0]; f.x = f.tx = at.x + 60; f.y = f.ty = at.y; foe(s, at.x + 60, at.y); f.pollen = f.cap;
    go(s, ctx, at.x, at.y); expect(s.mechanic.deliveries ?? 0).toBe(0);
    f.pollen = f.cap; f.x = at.x + 300; f.sentAt = -9; const h = u.hp;
    go(s, ctx, at.x, at.y);
    expect(s.mechanic.deliveries).toBe(1); expect(f.pollen).toBeLessThan(20);
    expect(u.hp - h).toBeGreaterThan(u.stats.maxHp * 0.12); expect(u.stats.attackDamage / dmg).toBeCloseTo(1.2, 2);
  });

  it('두 갈래 배달 교리: 떼가 둘이고 번갈아 간다', () => {
    const { s, ctx, at } = setup(10, 'nb_docTwin'); mine(s, at.x, at.y); const [a, b] = flocksOf(s);
    expect(flocksOf(s).length).toBe(2); expect(a.cap).toBeCloseTo(360, 0);
    sendFlock(s, ctx, { x: at.x + 100, y: at.y }); step(s, ctx); sendFlock(s, ctx, { x: at.x - 100, y: at.y });
    expect([a.tx, b.tx].sort((p, q) => p - q)).toEqual([at.x - 100, at.x + 100]);
  });

  it('남기고 가는 씨앗 교리: 떼 안에서 쓰러진 자리에서 터진다', () => {
    const { s, ctx, at } = setup(10, 'nb_docSeed'); mine(s, at.x - 200, at.y); const weak = foe(s, at.x + 200, at.y, 40), by = foe(s, at.x + 250, at.y);
    go(s, ctx, weak.pos.x, weak.pos.y); run(s, ctx, 0.6); weak.hp = 0; step(s, ctx); step(s, ctx);
    expect(s.podSeeds?.length).toBe(1); const h = lost(by); run(s, ctx, 1.4); expect(lost(by) - h).toBeGreaterThan(90);
  });

  it('빠른 등기 교리: 스친 적이 한 번씩 다친다', () => {
    const { s, ctx, at } = setup(15, 'nb_docExpress'); mine(s, at.x, at.y); const e = foe(s, at.x + 150, at.y), f = flocksOf(s)[0]; f.x = at.x - 100; f.y = at.y;
    go(s, ctx, at.x + 400, at.y); expect(lost(e)).toBeGreaterThanOrEqual(60); expect(lost(e)).toBeLessThan(90);
  });

  it('씨앗 소포 · 순풍 · 재채기 가루', () => {
    const { s, ctx, at } = setup(); s.ether = 500; const p = { x: at.x + 420, y: at.y }, e = foe(s, p.x, p.y), u = mine(s, at.x, at.y);
    expect(castSkill(s, ctx, 0, p).ok).toBe(true); run(s, ctx, 0.4); expect(lost(e)).toBe(0); run(s, ctx, 0.4); expect(lost(e)).toBeGreaterThanOrEqual(150);
    const h = lost(e); run(s, ctx, 5.2); expect(lost(e) - h).toBeGreaterThan(80); expect(s.sprouts).toBeUndefined();
    const v = u.stats.moveSpeed; expect(castSkill(s, ctx, 1, u.pos).ok).toBe(true); step(s, ctx);
    expect(u.stats.moveSpeed / v).toBeCloseTo(1.35, 2); expect(flocksOf(s)[0].windUntil! > s.time).toBe(true);
    const h2 = lost(e); expect(castSkill(s, ctx, 2, p).ok).toBe(true); run(s, ctx, 0.4);
    expect(e.slowFactor).toBe(0); expect(lost(e) - h2).toBeGreaterThanOrEqual(16); run(s, ctx, 5.5); expect(s.sneezes).toBeUndefined(); expect(lost(e) - h2).toBeGreaterThanOrEqual(64);
  });

  it('하늘 가득한 답장: 안의 적을 깎고 온 아군을 고치며, 끝에 터지고 꽃가루가 가득 찬다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK); const u = mine(s, at.x - 100, at.y); u.hp = u.stats.maxHp * 0.3; const p = { x: at.x + 500, y: at.y }, e = foe(s, p.x, p.y), off = foe(s, p.x + 420, p.y);
    s.ult!.player!.charge = 1; expect(castUlt(s, ctx, 'player', p).ok).toBe(true); run(s, ctx, 8.8);
    const h = lost(e); expect(h).toBeGreaterThan(320); expect(u.hp / u.stats.maxHp).toBeGreaterThan(0.48);
    run(s, ctx, 0.5); expect(lost(e) - h).toBeGreaterThan(230); expect(lost(off)).toBe(0); expect(flockFill(s)).toBeGreaterThan(0.9);
  });

  it('컴퓨터는 적 무리 위로 보내고, 가득 차면 다친 아군에게 부른다', () => {
    const { s, ctx, at } = setup(); const us = [0, 1, 2].map((i) => mine(s, at.x, at.y + i * 20)); for (let i = 0; i < 4; i++) foe(s, at.x + 300, at.y + i * 25);
    s.time += 2; expect(planFlock(s, ctx, 'player')).toBe(true); const f = flocksOf(s)[0]; expect(f.tx).toBeGreaterThan(at.x + 250);
    for (let i = 0; i < 90; i++) step(s, ctx); f.pollen = f.cap; for (const u of us) u.hp = u.stats.maxHp * 0.4;
    expect(mechanicHint(s)?.key).toBe('flk-full');
    expect(planFlock(s, ctx, 'player')).toBe(true); expect(f.tx).toBeLessThan(at.x + 150);
  });
});
