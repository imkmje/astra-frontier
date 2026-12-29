/* 5.193: 파수대 기원 특성 「대열」 · 도르 (대열장) — 어깨 맞대기 · 줄 맞춰 서기 · 교리 셋 · 스킬 셋 · 성문이 걷는다 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import { callPhalanx, LINE, phalanxOf, planPhalanx, RANK, slotsOf, WALL } from '../src/engine/phalanx';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, doctrineId?: string, main = 'dor') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#8fb4ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  step(s, ctx);
  return { s, ctx, at: { x: base.pos.x + 300, y: base.pos.y } };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const mine = (s: BattleState, x: number, y: number, id = 'dr_shield', mute = true) => { const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!; if (mute) keyedBuff(s, u, 'mute', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const foe = (s: BattleState, x: number, y: number, mute = true) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 50000 - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'moveSpeed', op: 'mul', value: -0.98 }, ...(mute ? [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }] : [])]);
  u.hp = u.stats.maxHp; return u;
};
const lost = (u: UnitState) => u.stats.maxHp - u.hp;
const squad = (s: BattleState, at: { x: number; y: number }, n = 5) => Array.from({ length: n }, (_, i) => mine(s, at.x + (i % 2) * 24, at.y + (i - (n - 1) / 2) * 26, i > 2 ? 'dr_pike' : 'dr_shield'));
const slot = (s: BattleState, id: string) => { s.resources.ether = 999; const i = s.skills.findIndex((k) => k.skillId === id); s.skills[i].cooldownLeft = 0; return i; };

describe('도르 (5.193)', () => {
  it('데이터: 파수 기원, 병력 셋, 어깨 맞대기, 성문이 걷는다, 관계 셋', () => {
    const c = commanderById.get('dor')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['도르', '대열장', '파수', 67]);
    expect(c.units.map((u) => u.id)).toEqual(['dr_shield', 'dr_pike', 'dr_gate']);
    expect(c.mechanic?.type).toBe('phalanx');
    expect(c.ultimate?.special?.kind).toBe('gateWalk');
    expect(['ivar', 'marta', 'ruen'].map((id) => pairOf('dor', id)?.kind)).toEqual(['전우', '숙적', '전우']);
  });
  it('대열: 곁의 아군 하나마다 공격력이 오르고 덜 맞는다. 다섯까지, 멀면 세지 않는다', () => {
    const { s, ctx, at } = setup(1);
    const a = mine(s, at.x, at.y, 'dr_shield', false); run(s, ctx, 0.5);
    const base = a.stats.attackDamage, guard = a.stats.damageTaken ?? 1;
    const b = mine(s, at.x + 30, at.y); run(s, ctx, 0.5);
    expect(a.rankN).toBe(1); expect(a.stats.attackDamage).toBeCloseTo(base * 1.03, 3); expect(a.stats.damageTaken ?? 1).toBeCloseTo(guard * 0.97, 3);
    for (let i = 0; i < 7; i++) mine(s, at.x - 40 + i * 12, at.y + 40);
    run(s, ctx, 0.5);
    expect(a.rankN).toBe(RANK.max);
    s.units = s.units.filter((u) => u === a || u === b); b.pos.x = a.pos.x + 400; run(s, ctx, 0.5);
    expect(a.rankN).toBe(0); expect(a.stats.attackDamage).toBeCloseTo(base, 3);
  });
  it('어깨 맞대기: 방패병이 앞줄, 창병이 뒷줄에 서고 누른 쪽으로 밀고 나간다. 적이 밀려나며 다친다', () => {
    const { s, ctx, at } = setup(3); const us = squad(s, at), e = foe(s, at.x + 90, at.y);
    s.mechanic.charge = 1;
    expect(callPhalanx(s, { x: at.x + 300, y: at.y }).ok).toBe(true);
    const p = phalanxOf(s)!; expect(p.slots.length).toBe(5);
    expect(Math.min(...p.slots.filter((q) => us.find((u) => u.uid === q.uid)!.defId === 'dr_shield').map((q) => q.f))).toBeGreaterThan(Math.max(...p.slots.filter((q) => us.find((u) => u.uid === q.uid)!.defId === 'dr_pike').map((q) => q.f)));
    const x0 = us[0].pos.x, ex = e.pos.x; run(s, ctx, LINE.form + 6.2);
    expect(phalanxOf(s)).toBeUndefined();
    expect(us[0].pos.x - x0).toBeGreaterThan(180); expect(e.pos.x - ex).toBeGreaterThan(100); expect(lost(e)).toBeGreaterThan(100);
    expect(us.every((u) => !u.inLine)).toBe(true); expect(s.mechanic.charge).toBeLessThan(0.1);
  });
  it('줄 자리는 서로 겹치지 않고, 병력이 많으면 여러 줄이 된다', () => {
    const { s, at } = setup(3); const us = squad(s, at, 10), q = slotsOf(us, 0.7);
    expect(new Set(q.map((v) => v.f)).size).toBeGreaterThan(1);
    for (const a of q) for (const b of q) if (a !== b && a.f === b.f) expect(Math.abs(a.l - b.l)).toBeGreaterThan(us.find((u) => u.uid === a.uid)!.radius + us.find((u) => u.uid === b.uid)!.radius);
  });
  it('줄에 선 병력도 싸운다 · 병력에서 너무 먼 곳은 못 누른다', () => {
    const { s, ctx, at } = setup(3); for (let i = 0; i < 4; i++) mine(s, at.x, at.y + i * 26, 'dr_shield', false);
    const e = foe(s, at.x + 60, at.y + 40); s.mechanic.charge = 1;
    expect(callPhalanx(s, { x: at.x + 1200, y: at.y }).ok).toBe(false);
    expect(callPhalanx(s, { x: at.x + 200, y: at.y + 40 }).ok).toBe(true); run(s, ctx, 5);
    expect(lost(e)).toBeGreaterThan(30 * 5);
  });
  it('줄 맞춰 서기: 곁에 셋 이상 있으면 회복한다', () => {
    const { s, ctx, at } = setup(1); const us = squad(s, at, 4); us[0].hp = 100; run(s, ctx, 3);
    expect(us[0].hp).toBeGreaterThan(105);
    const lone = mine(s, at.x, at.y + 500); lone.hp = 100; run(s, ctx, 3); expect(lone.hp).toBeCloseTo(100, 1);
  });
  it('넓은 이랑 교리: 열넷까지 서고 지나간 땅이 적을 느리게 한다', () => {
    const { s, ctx, at } = setup(10, 'dr_docWide'); squad(s, at, 14); s.mechanic.charge = 1; callPhalanx(s, { x: at.x + 300, y: at.y });
    expect(phalanxOf(s)!.slots.length).toBeGreaterThan(10); run(s, ctx, 4);
    expect(s.furrows!.length).toBeGreaterThan(3); const f = s.furrows![0], e = foe(s, (f.x + f.x2) / 2, (f.y + f.y2) / 2); run(s, ctx, 0.5); expect(e.slowFactor).toBeLessThan(0.8);
  });
  it('돌담 교리: 나아가지 않고 버티며, 가까이서 때린 적에게 되돌린다', () => {
    const { s, ctx, at } = setup(10, 'dr_docWall'); const us = squad(s, at, 4), e = foe(s, at.x + 60, at.y, false); s.mechanic.charge = 1;
    callPhalanx(s, { x: at.x + 300, y: at.y }); const x = phalanxOf(s)!.x; run(s, ctx, 3);
    expect(phalanxOf(s)!.x).toBe(x); expect(us[0].stats.damageTaken ?? 1).toBeLessThan(1 - WALL.guard + 0.05);
    keyedBuff(s, e, 'near', 9, [{ stat: 'attackRange', op: 'mul', value: -0.5 }]); const was = lost(e); run(s, ctx, 5); expect(lost(e) - was).toBeGreaterThan(20);
  });
  it('되돌아오는 쟁기 교리: 물러나며 적을 끌고 온다', () => {
    const { s, ctx, at } = setup(15, 'dr_docPlough'); squad(s, at, 5); const e = foe(s, at.x + 90, at.y); s.mechanic.charge = 1;
    callPhalanx(s, { x: at.x + 300, y: at.y }); run(s, ctx, LINE.form + 6); const far = e.pos.x; run(s, ctx, 3.8); expect(far - e.pos.x).toBeGreaterThan(120);
  });
  it('발 구르기: 여럿이 겹칠수록 아프고, 병력이 없으면 아무 일도 없다', () => {
    const { s, ctx, at } = setup(4); const e = foe(s, at.x + 40, at.y); castSkill(s, ctx, slot(s, 'dr_stomp'), at); run(s, ctx, 0.2); expect(lost(e)).toBe(0);
    mine(s, at.x, at.y); castSkill(s, ctx, slot(s, 'dr_stomp'), at); run(s, ctx, 0.2); const one = lost(e); expect(one).toBeGreaterThan(60);
    e.hp = e.stats.maxHp; mine(s, at.x, at.y + 26); mine(s, at.x, at.y - 26); castSkill(s, ctx, slot(s, 'dr_stomp'), at); run(s, ctx, 0.2); expect(lost(e)).toBeGreaterThan(one * 1.5);
  });
  it('이랑 갈기: 길게 치고 띄우며, 땅이 남아 느리게 한다', () => {
    const { s, ctx, at } = setup(4); mine(s, at.x, at.y); const a = foe(s, at.x + 100, at.y), b = foe(s, at.x + 300, at.y), c = foe(s, at.x + 200, at.y + 120);
    castSkill(s, ctx, slot(s, 'dr_furrow'), { x: at.x + 200, y: at.y }); run(s, ctx, 0.2);
    expect(lost(a)).toBeGreaterThan(100); expect(lost(b)).toBeGreaterThan(100); expect(lost(c)).toBe(0); expect(a.slowFactor).toBe(0);
    run(s, ctx, 3); expect(a.slowFactor).toBeGreaterThan(0.5); expect(a.slowFactor).toBeLessThan(0.8); run(s, ctx, 4); expect(s.furrows).toBeUndefined();
  });
  it('새참: 회복하고, 곁에 셋 이상이면 보호막도 두른다', () => {
    const { s, ctx, at } = setup(10, 'dr_docWall'); const us = squad(s, at, 4), lone = mine(s, at.x - 160, at.y - 60);
    for (const u of [...us, lone]) u.hp = u.stats.maxHp * 0.3;
    castSkill(s, ctx, slot(s, 'dr_snack'), { x: at.x - 60, y: at.y }); run(s, ctx, 0.2); expect(us[0].shield).toBeGreaterThan(20); expect(lone.shield).toBe(0);
    run(s, ctx, 5.2); expect(us[0].hp / us[0].stats.maxHp).toBeGreaterThan(0.5); expect(lone.hp / lone.stats.maxHp).toBeCloseTo(0.56, 1);
  });
  it('성문이 걷는다: 적을 밀며 걷고 끝에서 닫히며 크게 친다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK); mine(s, at.x, at.y); const e = foe(s, at.x + 200, at.y), side = foe(s, at.x + 200, at.y + 260);
    s.ult!.player!.charge = 1; expect(castUlt(s, ctx, 'player', { x: at.x + 330, y: at.y }).ok).toBe(true);
    const x0 = e.pos.x; run(s, ctx, 6); expect(e.pos.x - x0).toBeGreaterThan(150); const mid = lost(e); run(s, ctx, 3.5);
    expect(lost(e) - mid).toBeGreaterThan(350); expect(lost(side)).toBe(0); expect(s.ultRuns?.some((r) => r.kind === 'gateWalk') ?? false).toBe(false);
  });
  it('컴퓨터: 적 셋이 붙었을 때만 줄을 세운다 · 안내가 나온다', () => {
    const { s, at } = setup(3); squad(s, at, 5); s.mechanic.charge = 1; expect(planPhalanx(s, 'player')).toBe(false);
    for (let i = 0; i < 3; i++) foe(s, at.x + 110, at.y + i * 24); expect(mechanicHint(s)?.key).toBe('dr-ready'); expect(planPhalanx(s, 'player')).toBe(true);
  });
});
