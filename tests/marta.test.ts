/** 5.84 마르타 (개척 연합 · 격벽지기): 내 뒤로 · 격벽 내리기 · 문짝 후려치기 · 붙어 서! · 업어 나르기 · 열하루째 · 교리 셋 */
import { describe, expect, it } from 'vitest';
import { commanderById, missions, unitById } from '../src/data/registry';
import { BARE, BEHIND_CUT, MTA_HERO, QUICK_HOLD, bulkMech, pushDamage, wallOf } from '../src/engine/bulkhead';
import { damageUnit } from '../src/engine/combat';
import { startEffect } from '../src/engine/effects';
import { keyedBuff } from '../src/engine/fear';
import { heroUnit } from '../src/engine/hero';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, canUlt, castUlt } from '../src/engine/ultimate';
import type { BattleCtx, BattleState, UnitState } from '../src/engine/types';

function battle(doctrineId?: string, level = 20) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'marta', deputyId: 'dp_hana', doctrineId }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy' && u.defId === MTA_HERO);
  s.auto.produceSet = []; s.auto.skillSet = [];
  const h = heroUnit(s)!; h.order = { type: 'idle' };
  return { s, ctx, h };
}
/** 때리지 않는 적 (mobile 이면 걷기만 한다) */
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry', mobile = false) => {
  const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, e, 'still', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }, ...(mobile ? [] : [{ stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }])]);
  return e;
};
const tough = (s: BattleState, u: UnitState, hp = 9999) => { keyedBuff(s, u, 'tough', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }]); u.hp = u.stats.maxHp; return u; };
const ally = (s: BattleState, x: number, y: number, id = 'mta_rivet') => spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
const run = (s: BattleState, ctx: ReturnType<typeof battle>['ctx'], sec: number, each?: () => void) => { const end = s.time + sec; while (s.time < end) { step(s, ctx); each?.(); } };
const lost = (s: BattleState, ctx: BattleCtx, u: UnitState, dmg: number, from: number | null) => { const a = u.hp; damageUnit(s, ctx, u, dmg, from); return a - u.hp; };
const charge = (s: BattleState) => { mstate(s, 'player').charge = 1; };

describe('마르타 자료', () => {
  it('개척 연합의 영웅형이고 스킬 셋·교리 셋·궁극기를 갖췄다', () => {
    const c = commanderById.get('marta')!;
    expect(c.origin).toBe('강철');
    expect(c.hero!.unit.id).toBe(MTA_HERO);
    expect(c.skills).toHaveLength(3); expect(c.doctrines!.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(c.ultimate!.special).toMatchObject({ kind: 'eleventh', duration: 10, radius: 300 });
    for (const u of c.units) expect(unitById.get(u.id)).toBeTruthy();
  });
});

describe('내 뒤로', () => {
  it('등 뒤의 아군만 덜 맞는다', () => {
    const { s, ctx, h } = battle();
    foe(s, h.pos.x + 200, h.pos.y); h.facing = 0;
    const back = ally(s, h.pos.x - 80, h.pos.y), front = ally(s, h.pos.x + 80, h.pos.y);
    const b = lost(s, ctx, back, 100, null), f = lost(s, ctx, front, 100, null);
    expect(b / f).toBeCloseTo(1 - BEHIND_CUT, 2);
  });
  it('교리를 고르면 사라진다', () => {
    const { s, ctx, h } = battle('mta_docHold');
    h.facing = 0;
    const back = ally(s, h.pos.x - 80, h.pos.y), front = ally(s, h.pos.x + 80, h.pos.y);
    expect(lost(s, ctx, back, 100, null)).toBeCloseTo(lost(s, ctx, front, 100, null), 3);
  });
});

describe('격벽 내리기', () => {
  it('벽 너머의 공격은 막고 막아 낸 피해를 쌓는다. 벽 뒤에서 쏘는 내 병력은 그대로 맞힌다', () => {
    const { s, ctx, h } = battle(); charge(s);
    const e = foe(s, h.pos.x + 300, h.pos.y);
    expect(useMechanicAt(s, ctx, { x: h.pos.x + 60, y: h.pos.y }).ok).toBe(true);
    const w = wallOf(s, 'player')!;
    expect(Math.cos(w.dir)).toBeGreaterThan(0.9);
    const a = ally(s, w.pos.x - 60, w.pos.y);
    expect(lost(s, ctx, a, 100, e.uid)).toBe(0);
    expect(w.blocked).toBeGreaterThan(0);
    expect(lost(s, ctx, e, 100, a.uid)).toBeGreaterThan(0);
  });
  it('걸어온 적은 벽에 붙들리고, 끝나면 밀려나며 다치고 멈춘다', () => {
    const { s, ctx, h } = battle(); charge(s);
    const e = tough(s, foe(s, h.pos.x + 200, h.pos.y, 'en_infantry', true));
    useMechanicAt(s, ctx, { x: h.pos.x + 40, y: h.pos.y });
    const w = wallOf(s, 'player')!;
    e.order = { type: 'move', pos: { x: h.pos.x - 300, y: h.pos.y } };
    run(s, ctx, 6);
    const side = (u: UnitState) => (u.pos.x - w.pos.x) * Math.cos(w.dir) + (u.pos.y - w.pos.y) * Math.sin(w.dir);
    expect(side(e)).toBeGreaterThan(0);
    tough(s, e);
    const hp = e.hp, x = e.pos.x; e.order = { type: 'idle' };
    useMechanicAt(s, ctx, w.pos);          // 다시 누르면 바로 밀고 나간다
    run(s, ctx, 0.8);
    run(s, ctx, 0.8);
    expect(wallOf(s, 'player')).toBeFalsy();
    expect(hp - e.hp).toBeGreaterThan(50);
    expect(e.pos.x).toBeGreaterThan(x + 60);
  });
  it('많이 막을수록 세게 민다 (120~400)', () => {
    const { s, ctx, h } = battle(); charge(s);
    useMechanicAt(s, ctx, { x: h.pos.x + 40, y: h.pos.y });
    const w = wallOf(s, 'player')!, m = bulkMech(s, 'player')!;
    expect(pushDamage(s, m, { ...w, blocked: 0 })).toBeCloseTo(m.dmgMin);
    expect(pushDamage(s, m, { ...w, blocked: 1e6 })).toBeCloseTo(m.dmgMax);
  });
  it('벽이 서 있는 동안은 충전되지 않고, 8초 뒤 저절로 끝난다', () => {
    const { s, ctx, h } = battle(); charge(s);
    useMechanicAt(s, ctx, { x: h.pos.x + 40, y: h.pos.y });
    run(s, ctx, 7); expect(wallOf(s, 'player')).toBeTruthy(); expect(mstate(s, 'player').charge).toBe(0);
    run(s, ctx, 3); expect(wallOf(s, 'player')).toBeFalsy(); expect(mstate(s, 'player').charge).toBeGreaterThan(0);
  });
  it('마르타가 쓰러지면 벽도 무너진다', () => {
    const { s, ctx, h } = battle(); charge(s);
    useMechanicAt(s, ctx, { x: h.pos.x + 40, y: h.pos.y });
    h.hp = 0; run(s, ctx, 0.3);
    expect(wallOf(s, 'player')).toBeFalsy();
  });
  it('봇(AI 아군)도 적이 몰려오면 벽을 세운다', () => {
    const { s, ctx, h } = battle(); charge(s);
    for (let i = 0; i < 6; i++) foe(s, h.pos.x + 140, h.pos.y - 60 + i * 24);
    planMechanic(s, ctx, 'player');
    expect(wallOf(s, 'player')).toBeTruthy();
  });
});

describe('스킬', () => {
  const fx = (s: BattleState, ctx: BattleCtx, id: string, i = 0) => { const h = heroUnit(s)!, k = commanderById.get('marta')!.skills.find((x) => x.id === id)!; startEffect(s, k.effects[i], 'player', h.pos, 0, 1, k.id, h.uid); };
  it('문짝 후려치기: 앞의 적만 다치고 멈춘다', () => {
    const { s, ctx, h } = battle();
    const f = foe(s, h.pos.x + 90, h.pos.y, 'en_infantry', true), b = foe(s, h.pos.x - 90, h.pos.y); tough(s, f); tough(s, b);
    fx(s, ctx, 'mta_bash'); step(s, ctx);
    expect(f.hp).toBeLessThan(f.stats.maxHp); expect(b.stats.maxHp - b.hp).toBeLessThan(60);
    expect(f.dazedUntil ?? 0).toBeGreaterThan(s.time);
  });
  it('붙어 서!: 곁의 아군이 보호막을 얻고 6초 뒤 사라진다', () => {
    const { s, ctx, h } = battle(); const a = ally(s, h.pos.x - 50, h.pos.y), far = ally(s, h.pos.x - 500, h.pos.y);
    fx(s, ctx, 'mta_close'); step(s, ctx);
    expect(a.shield).toBeGreaterThan(80); expect(far.shield).toBe(0);
    run(s, ctx, 6.5); expect(a.shield).toBeLessThan(5);
  });
  it('붙어 서!의 비상등: 곁의 적이 마르타를 노린다', () => {
    const { s, ctx, h } = battle(); const a = ally(s, h.pos.x + 60, h.pos.y); tough(s, a);
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: h.pos.x + 100, y: h.pos.y }, { type: 'idle' })!;
    run(s, ctx, 0.5);
    fx(s, ctx, 'mta_close', 1); run(s, ctx, 0.3);
    expect(e.targetUid).toBe(h.uid);
  });
  it('업어 나르기: 크게 다친 아군 셋만 데려와 회복시킨다', () => {
    const { s, ctx, h } = battle();
    const hurt = [0.1, 0.2, 0.3, 0.4].map((r, i) => { const a = ally(s, h.pos.x + 300, h.pos.y + i * 30); a.hp = a.stats.maxHp * r; return a; });
    const well = ally(s, h.pos.x + 320, h.pos.y - 40);
    const hp = hurt.map((u) => u.hp);
    fx(s, ctx, 'mta_carry'); step(s, ctx);
    const near = (u: UnitState) => Math.hypot(u.pos.x - h.pos.x, u.pos.y - h.pos.y) < 120;
    expect(hurt.map(near)).toEqual([true, true, true, false]); expect(near(well)).toBe(false);
    for (let i = 0; i < 3; i++) expect(hurt[i].hp - hp[i]).toBeGreaterThan(hurt[i].stats.maxHp * 0.3);
  });
});

describe('궁극기 열하루째', () => {
  it('10초 동안 곁의 아군은 쓰러지지 않고, 끝나면 충격파가 터진다', () => {
    const { s, ctx, h } = battle(undefined, Math.max(20, ULT_UNLOCK));
    const a = ally(s, h.pos.x - 60, h.pos.y), far = ally(s, h.pos.x - 700, h.pos.y), e = foe(s, h.pos.x + 200, h.pos.y); tough(s, e);
    s.ult!.player!.charge = 1; expect(canUlt(s, 'player').ok).toBe(true); expect(castUlt(s, ctx, 'player', h.pos).ok).toBe(true);
    run(s, ctx, 2.5);
    damageUnit(s, ctx, a, 99999, null); damageUnit(s, ctx, far, 99999, null); damageUnit(s, ctx, h, 99999, null);
    expect(a.hp).toBe(1); expect(h.hp).toBe(1); expect(far.hp).toBeLessThanOrEqual(0);
    const hp = e.hp;
    run(s, ctx, 11);
    expect(hp - e.hp).toBeGreaterThan(300); expect(s.eleventhOn).toBeFalsy();
    damageUnit(s, ctx, a, 99999, null); expect(a.hp).toBeLessThanOrEqual(0);
  });
});

describe('교리', () => {
  it('굳게 닫힌 문: 16초 서 있고, 거둘 때 밀지 않는다', () => {
    const { s, ctx, h } = battle('mta_docHold'); charge(s);
    const e = foe(s, h.pos.x + 80, h.pos.y); tough(s, e);
    useMechanicAt(s, ctx, { x: h.pos.x + 20, y: h.pos.y });
    run(s, ctx, 14); expect(wallOf(s, 'player')).toBeTruthy();
    s.units = s.units.filter((u) => u.uid !== h.uid || u.hp > 0);
    const w = wallOf(s, 'player')!; useMechanicAt(s, ctx, w.pos); run(s, ctx, 0.3);
    expect(wallOf(s, 'player')).toBeFalsy(); expect(w.push).toBeUndefined();
  });
  it('굳게 닫힌 문: 벽 뒤의 아군만 체력을 되찾는다', () => {
    const { s, ctx, h } = battle('mta_docHold'); charge(s);
    useMechanicAt(s, ctx, { x: h.pos.x + 20, y: h.pos.y });
    const w = wallOf(s, 'player')!;
    const back = ally(s, w.pos.x - Math.cos(w.dir) * 90, w.pos.y - Math.sin(w.dir) * 90), front = ally(s, w.pos.x + Math.cos(w.dir) * 90, w.pos.y + Math.sin(w.dir) * 90);
    back.hp = back.stats.maxHp * 0.3; front.hp = front.stats.maxHp * 0.3;
    run(s, ctx, 5);
    expect(back.hp / back.stats.maxHp).toBeGreaterThan(front.hp / front.stats.maxHp + 0.05);
  });
  it('빠른 여닫이: 충전이 두 배 빠르고 벽은 짧고 좁다', () => {
    const { s, ctx, h } = battle('mta_docQuick'), n = battle();
    run(s, ctx, 5); run(n.s, n.ctx, 5);
    expect(mstate(s, 'player').charge / mstate(n.s, 'player').charge).toBeCloseTo(2, 1);
    charge(s); useMechanicAt(s, ctx, { x: h.pos.x + 20, y: h.pos.y });
    const w = wallOf(s, 'player')!; expect(w.half * 2).toBeLessThan(200); expect(w.until - w.start).toBeCloseTo(QUICK_HOLD);
  });
  it('떼어 낸 문짝: 던진 문짝이 길 위의 적을 치고, 마르타가 빨라진다', () => {
    const { s, ctx, h } = battle('mta_docBare'), n = battle();
    run(s, ctx, 1); run(n.s, n.ctx, 1);
    expect(h.stats.attackDamage).toBeGreaterThan(n.h.stats.attackDamage * (1 + BARE.attack * 0.6)); expect(h.stats.moveSpeed).toBeGreaterThan(n.h.stats.moveSpeed * 1.2);
    const on = foe(s, h.pos.x + 250, h.pos.y), off = foe(s, h.pos.x + 250, h.pos.y + 200); tough(s, on); tough(s, off);
    charge(s); expect(useMechanicAt(s, ctx, { x: h.pos.x + 300, y: h.pos.y }).ok).toBe(true);
    const a = on.hp, b = off.hp; let blocked = false; const m8 = ally(s, h.pos.x - 60, h.pos.y);
    run(s, ctx, 1, () => { if (wallOf(s, 'player') && lost(s, ctx, m8, 1, on.uid) === 0) blocked = true; });
    expect(a - on.hp).toBeGreaterThan(BARE.damage * 0.6); expect(b - off.hp).toBe(0); expect(blocked).toBe(false);
  });
});
