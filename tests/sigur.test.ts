/** 5.114 시구르 (서리 · 얼음숲 나무꾼): 도끼 던지기 · 되부르기 · 나이테 · 교리 셋 · 장작 패기 · 나무 쓰러뜨리기 · 호통 · 천년목 · 부관 */
import { describe, expect, it } from 'vitest';
import { commanderById, missions, skillById, unitById } from '../src/data/registry';
import { BARE, FIST, ROOT, SG_HERO, TREE_LAND, axeMech, axeOut, axeSet, axesOf, fieldRadius, planAxe, useAxe } from '../src/engine/axes';
import { startEffect } from '../src/engine/effects';
import { keyedBuff } from '../src/engine/fear';
import { heroUnit } from '../src/engine/hero';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, canUlt, castUlt } from '../src/engine/ultimate';
import type { BattleCtx, BattleState } from '../src/engine/types';

function battle(doctrineId?: string, main = 'sigur', level = 20) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: main, deputyId: 'dp_hana', doctrineId }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy' && u.defId === SG_HERO);
  s.auto.produceSet = []; s.auto.skillSet = [];
  const h = heroUnit(s)!; if (h) { h.order = { type: 'idle' }; keyedBuff(s, h, 'quiet', 1e6, [{ stat: 'attackRange', op: 'mul', value: -0.99 }]); }
  return { s, ctx, h };
}
const foe = (s: BattleState, x: number, y: number, hp = 5000) => {
  const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, e, 'still', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'maxHp', op: 'add', value: hp - e.stats.maxHp }]);
  e.hp = e.stats.maxHp; return e;
};
const run = (s: BattleState, ctx: BattleCtx, sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
const cast = (s: BattleState, id: string, pos: { x: number; y: number }, dir = 0, uid?: number) => { for (const e of skillById.get(id)!.effects) startEffect(s, e, 'player', pos, dir, 1, id, uid); };
const ready = (s: BattleState) => { mstate(s, 'player').charge = 1; };
/** 앞 d 만큼에 던져 꽂힐 때까지 */
const plant = (s: BattleState, ctx: BattleCtx, x: number, y: number) => { ready(s); expect(useAxe(s, { x, y }, 'player')).toMatchObject({ ok: true, did: 'throw' }); run(s, ctx, 0.8); expect(axeSet(s)).toBe(true); };

describe('시구르 자료', () => {
  it('서리족의 영웅형이고 스킬 셋·교리 셋·궁극기를 갖췄다', () => {
    const c = commanderById.get('sigur')!;
    expect(c.origin).toBe('서리'); expect(c.hero!.unit.id).toBe(SG_HERO);
    expect(c.skills).toHaveLength(3); expect(c.doctrines!.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const u of c.units) expect(unitById.get(u.id)).toBeTruthy();
  });
});

describe('도끼 던지기', () => {
  it('던져 꽂으면 맨손이 되고, 다시 누르면 조준 없이 돌아온다', () => {
    const { s, ctx, h } = battle(), a0 = h.stats.attackDamage;
    ready(s);
    expect(useMechanicAt(s, ctx, { x: h.pos.x + 300, y: h.pos.y })).toMatchObject({ ok: true });
    expect(mstate(s, 'player').uses).toBe(1);
    run(s, ctx, 0.8);
    expect(axeSet(s)).toBe(true); expect(h.bareHands).toBe(true);
    expect(h.stats.attackDamage / a0).toBeCloseTo(1 + BARE.attack, 1);
    expect(useMechanicAt(s, ctx, { x: 0, y: 0 })).toMatchObject({ ok: true });
    run(s, ctx, 0.8);
    expect(axeOut(s)).toBe(false); expect(h.bareHands).toBeFalsy(); expect(h.stats.attackDamage).toBeGreaterThan(a0 * 1.2);
    expect(mstate(s, 'player').uses).toBe(1);
  });
  it('닿는 거리 밖이나 덜 찼을 때는 못 던진다', () => {
    const { s, h } = battle(); ready(s);
    expect(useAxe(s, { x: h.pos.x + 900, y: h.pos.y })).toMatchObject({ ok: false, reason: 'range' });
    mstate(s, 'player').charge = 0.5;
    expect(useAxe(s, { x: h.pos.x + 200, y: h.pos.y })).toMatchObject({ ok: false, reason: 'charge' });
  });
  it('꽂힌 도끼 둘레는 느려지고, 돌아오는 길의 적은 한 번씩 베이고 언다', () => {
    const { s, ctx, h } = battle(), e = foe(s, h.pos.x + 320, h.pos.y + 40), mid = foe(s, h.pos.x + 160, h.pos.y), off = foe(s, h.pos.x + 160, h.pos.y + 220);
    plant(s, ctx, h.pos.x + 330, h.pos.y); run(s, ctx, 0.6);
    expect(e.hp).toBeLessThan(e.stats.maxHp); expect(e.slowFactor).toBeLessThan(1); expect(s.time).toBeLessThan(e.slowUntil);
    const hp = mid.hp;
    useAxe(s, h.pos); run(s, ctx, 0.35);
    expect(mid.hp).toBeLessThan(hp); expect(mid.slowFactor).toBe(0);
    const after = mid.hp; run(s, ctx, 0.5); expect(after - mid.hp).toBeLessThan(60); expect(off.hp).toBe(off.stats.maxHp);
  });
  it('오래 두면 저절로 돌아오고, 시구르가 쓰러지면 도끼도 사라진다', () => {
    const { s, ctx, h } = battle();
    plant(s, ctx, h.pos.x + 200, h.pos.y); run(s, ctx, axeMech(s, 'player')!.stay + 1); expect(axeOut(s)).toBe(false);
    plant(s, ctx, h.pos.x + 200, h.pos.y); h.hp = 0; run(s, ctx, 0.3); expect(axeOut(s)).toBe(false);
  });
  it('나이테: 돌아오는 길에 벤 만큼 쌓여 세지고, 오래 못 베면 준다', () => {
    const { s, ctx, h } = battle(); for (let i = 1; i < 5; i++) foe(s, h.pos.x + i * 70, h.pos.y);
    plant(s, ctx, h.pos.x + 330, h.pos.y); useAxe(s, h.pos); run(s, ctx, 0.8);
    expect(mstate(s, 'player').rings).toBe(4); expect(h.stats.damageTaken).toBeLessThan(1);
    run(s, ctx, 15); expect(mstate(s, 'player').rings).toBeLessThan(4);
  });
  it('컴퓨터: 무리가 모이면 던지고, 돌아올 길에 셋이 서면 되부른다', () => {
    const { s, ctx, h } = battle(); for (let i = 2; i < 5; i++) foe(s, h.pos.x + i * 70, h.pos.y);
    ready(s); expect(planAxe(s, 'player')).toBe(true); expect(axeOut(s)).toBe(true);
    run(s, ctx, 0.8); expect(planAxe(s, 'player')).toBe(true); expect(axesOf(s)[0].phase).toBe('back');
  });
});

describe('교리', () => {
  it('쌍도끼: 두 자루가 벌어져 꽂히고 함께 돌아온다', () => {
    const { s, ctx, h } = battle('sg_docTwin'); plant(s, ctx, h.pos.x + 250, h.pos.y);
    expect(axesOf(s)).toHaveLength(2); expect(Math.abs(axesOf(s)[0].y - axesOf(s)[1].y)).toBeGreaterThan(100);
    useAxe(s, h.pos); run(s, ctx, 0.8); expect(axeOut(s)).toBe(false);
  });
  it('뿌리내린 도끼: 둘레가 넓어지고 오래 남아 있는다', () => {
    const { s, ctx, h } = battle('sg_docRoot'), m = axeMech(s, 'player')!;
    expect(fieldRadius(s, m, 'player')).toBeCloseTo(m.fieldRadius * ROOT.radius, 3);
    plant(s, ctx, h.pos.x + 250, h.pos.y); run(s, ctx, m.stay + 2); expect(axeSet(s)).toBe(true);
  });
  it('통나무 팔: 맨손일 때 오히려 빠르게 치고 회복한다', () => {
    const { s, ctx, h } = battle('sg_docFist'), cd = h.stats.attackCooldown, a = h.stats.attackDamage;
    plant(s, ctx, h.pos.x + 250, h.pos.y); h.hp = h.stats.maxHp * 0.5; const hp = h.hp; run(s, ctx, 2);
    expect(h.stats.attackCooldown).toBeCloseTo(cd * (1 + FIST.cooldown), 1); expect(h.stats.attackDamage).toBeGreaterThan(a); expect(h.hp).toBeGreaterThan(hp);
  });
});

describe('스킬', () => {
  it('장작 패기: 앞을 내려찍고, 도끼가 꽂혀 있으면 꽂힌 자리에서 솟아 얼린다', () => {
    const { s, ctx, h } = battle(), near = foe(s, h.pos.x + 70, h.pos.y), far = foe(s, h.pos.x + 330, h.pos.y);
    cast(s, 'sg_chop', h.pos, 0, h.uid); run(s, ctx, 0.3);
    expect(near.hp).toBeLessThan(near.stats.maxHp); expect(far.hp).toBe(far.stats.maxHp);
    plant(s, ctx, h.pos.x + 330, h.pos.y); const hp = far.hp;
    cast(s, 'sg_chop', h.pos, 0, h.uid); run(s, ctx, 0.2);
    expect(hp - far.hp).toBeGreaterThan(150); expect(far.slowFactor).toBe(0);
  });
  it('나무 쓰러뜨리기: 줄기에 깔린 적만 다치고 멈춘다', () => {
    const { s, ctx, h } = battle(), on = foe(s, h.pos.x + 200, h.pos.y), off = foe(s, h.pos.x + 200, h.pos.y + 160);
    cast(s, 'sg_timber', h.pos, 0, h.uid); run(s, ctx, 0.5); expect(on.stats.maxHp - on.hp).toBeLessThan(60);
    run(s, ctx, 0.5); expect(on.stats.maxHp - on.hp).toBeGreaterThan(150); expect(on.slowFactor).toBe(0); expect(off.hp).toBe(off.stats.maxHp);
  });
  it('나무꾼의 호통: 둘레의 적이 시구르를 노리고, 시구르는 단단해진다', () => {
    const { s, ctx, h } = battle(), e = foe(s, h.pos.x + 120, h.pos.y); h.hp = h.stats.maxHp * 0.4; const hp = h.hp;
    cast(s, 'sg_roar', h.pos, 0, h.uid); run(s, ctx, 0.2);
    expect(e.tauntBy ?? e.targetUid).toBe(h.uid); expect(h.stats.damageTaken).toBeLessThan(0.7); expect(h.hp).toBeGreaterThan(hp);
  });
  it('부관의 나무: 주력이 다른 사령관이어도 누른 자리에 쓰러진다', () => {
    const { s, ctx } = battle(undefined, 'valkyrie07'), e = foe(s, 900, 600);
    cast(s, 'sg_deputyTimber', { x: 900, y: 600 }); run(s, ctx, 1.1); expect(e.hp).toBeLessThan(e.stats.maxHp);
  });
});

describe('천년목', () => {
  it('세 번 찍은 뒤 넘어가 줄기에 깔린 적을 얼리고, 토막이 터지며 한 번 더 다친다', () => {
    const { s, ctx, h } = battle(undefined, 'sigur', ULT_UNLOCK), e = foe(s, h.pos.x + 500, h.pos.y, 20000), off = foe(s, h.pos.x + 500, h.pos.y + 300, 20000);
    s.ult.player.charge = 1; expect(canUlt(s, 'player')).toBeTruthy();
    castUlt(s, ctx, 'player', { x: h.pos.x + 400, y: h.pos.y });
    run(s, ctx, TREE_LAND - 0.3); expect(e.hp).toBe(e.stats.maxHp);
    run(s, ctx, 0.5); const a = e.stats.maxHp - e.hp; expect(a).toBeGreaterThan(400); expect(e.slowFactor).toBe(0);
    run(s, ctx, 2.5); expect(e.stats.maxHp - e.hp).toBeGreaterThan(a + 100); expect(off.hp).toBe(off.stats.maxHp);
  });
});
