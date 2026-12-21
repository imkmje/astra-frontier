/* 5.38: 케흐트 (심층 · 허물 벗는 자) — 탈피(절반 아래만 · 60%까지 · 빨라짐 · 허물 30%) · 모아 두기 · 허물 상한 12 · 적 끌기(보스 제외)
 *       · 깨지면 독 가루(초당 20, 4초) · 수명이 다하면 독 없음 · 투척수 작은 허물 · 거구 껍질 두 겹 · 독 껍질 · 허물 벽 · 껍질 굳히기
 *       · 대탈피 · 부관 허물 벗기기 · 봇 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicOf, mstate } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { burstWantedHusk, liveHusks, placeHusk, shedCharges, useShed, wallSpot } from '../src/engine/shed';
import { planSkill } from '../src/engine/autoplay';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById, skillById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, main = 'kecht', deputy?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: deputy, allyId: undefined } as never,
    theme: { player: '#b8e86a', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at, base };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
/** 내 병력: 움직이지 않고, 치지 않고, 스스로 회복하지 않는다. hp 비율로 다친 채 */
const mine = (s: BattleState, x: number, y: number, id = 'kt_crab', hp = 1) => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'regen', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp * hp;
  return u;
};
/** 적: 공격하지 않고 거의 움직이지 않는다 */
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry', armor = 0) => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'armor', op: 'add', value: armor }]);
  u.hp = u.stats.maxHp;
  return u;
};
const husks = (s: BattleState): UnitState[] => liveHusks(s);
const R = (s: BattleState) => { const m = mechanicOf(s); if (m?.type !== 'shed') throw new Error('mech'); return m; };

describe('케흐트 (5.38)', () => {
  it('데이터: 심층 기원, 병력 셋, 탈피, 대탈피, 교리 6·10·15, 부관, 짝', () => {
    const c = commanderById.get('kecht')!;
    expect([c.name, c.title, c.origin]).toEqual(['케흐트', '허물 벗는 자', '심층']);
    expect(c.units.map((u) => u.id)).toEqual(['kt_crab', 'kt_thrower', 'kt_giant']);
    expect(c.units.map((u) => [u.stats.maxHp, u.stats.attackDamage])).toEqual([[300, 14], [190, 17], [1500, 42]]);
    expect(c.units.map((u) => u.buildTime)).toEqual([3.5, 5, 8]);
    expect(c.units.map((u) => [u.cost.alloy, u.cost.ether ?? 0])).toEqual([[80, 0], [100, 15], [240, 50]]);
    expect(c.units.find((u) => u.id === 'kt_crab')!.stats.armor).toBe(2);
    expect(c.units.find((u) => u.id === 'kt_thrower')!.stats.attackRange).toBe(240);
    expect(c.units.find((u) => u.id === 'kt_giant')!.maxActive).toBe(3);
    expect(c.units.find((u) => u.id === 'kt_giant')!.projectile.cleave).toBeTruthy();
    expect(c.units.find((u) => u.id === 'kt_thrower')!.huskToss).toEqual({ every: 6, hp: 80, life: 10, dist: 90 });
    expect(c.units.find((u) => u.id === 'kt_giant')!.layerShed).toEqual({ at: [0.66, 0.33], heal: 0.2 });
    const m = c.mechanic!;
    if (m.type !== 'shed') throw new Error('mech');
    expect([m.recharge, m.maxCharges, m.radius, m.hpBelow, m.healTo, m.haste, m.hasteFor]).toEqual([30, 2, 300, 0.5, 0.6, 0.25, 4]);
    expect([m.huskHp, m.huskLife, m.maxHusks, m.lure, m.poisonRadius, m.poisonDps, m.poisonFor]).toEqual([0.3, 20, 12, 150, 100, 20, 4]);
    expect(c.ultimate?.special).toEqual({ kind: 'greatShed', heal: 0.4, husks: 10, huskHp: 250, life: 15, poisonMul: 2, poisonFor: 10 });
    expect(c.skills.map((k) => k.id)).toEqual(['kt_venom', 'kt_wall', 'kt_harden']);
    expect(c.skills.map((k) => [k.cooldown, k.etherCost])).toEqual([[24, 20], [28, 25], [22, 15]]);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(c.deputy?.skill.id).toBe('kt_deputyShed');
    expect(pairOf('kecht', 'ursha')).toBeTruthy();
    expect(pairOf('kecht', 'odra')).toBeTruthy();
    expect(pairOf('kecht', 'selin')).toBeTruthy();
  });

  it('탈피: 둘레 안 체력 절반 아래만 벗는다 — 60%까지 차오르고(넘으면 그대로) 4초 동안 빨라지며, 자리에 최대 체력 30% 허물', () => {
    const { s, at } = setup();
    const m = R(s);
    const a = mine(s, at.x, at.y, 'kt_crab', 0.2);
    const b = mine(s, at.x + 60, at.y, 'kt_giant', 0.45);
    const fine = mine(s, at.x - 60, at.y, 'kt_crab', 0.55);
    const far = mine(s, at.x + m.radius + 80, at.y, 'kt_crab', 0.2);
    mstate(s).shedCharges = 2;
    const spd = a.stats.moveSpeed;
    const r = useShed(s, at);
    expect(r.ok).toBe(true);
    expect(a.hp / a.stats.maxHp).toBeCloseTo(0.6, 5);
    expect(b.hp / b.stats.maxHp).toBeCloseTo(0.6, 5);
    expect(fine.hp / fine.stats.maxHp).toBeCloseTo(0.55, 5);
    expect(far.hp / far.stats.maxHp).toBeCloseTo(0.2, 5);
    expect(a.stats.moveSpeed).toBeCloseTo(spd * 1.25, 3);
    const hs = husks(s);
    expect(hs.length).toBe(2);
    expect(hs.map((h) => h.husk).sort()).toEqual(['crab', 'giant']);
    const hb = hs.find((h) => h.husk === 'giant')!;
    expect(hb.stats.maxHp).toBeCloseTo(b.stats.maxHp * 0.3, 3);
    expect(hb.hp).toBeCloseTo(hb.stats.maxHp, 3);
    expect(shedCharges(s)).toBe(1);
    expect(mstate(s).uses).toBe(1);
    // 이미 60%를 넘었던 병력은 그대로 (healTo 는 아래에서만 끌어올린다)
    b.hp = b.stats.maxHp * 0.49; mstate(s).shedCharges = 1;
    useShed(s, { x: at.x + 60, y: at.y });
    expect(b.hp / b.stats.maxHp).toBeCloseTo(0.6, 5);
  });

  it('탈피: 벗을 병력이 없으면 쓰지 않고(모아 둔 것 그대로), 4초 뒤 빠르기는 돌아온다. 30초에 하나, 둘까지 모인다', () => {
    const { s, ctx, at } = setup(1);
    const a = mine(s, at.x, at.y, 'kt_crab', 0.9);
    mstate(s).shedCharges = 1;
    const r = useShed(s, at);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('noTarget');
    expect(shedCharges(s)).toBe(1);
    a.hp = a.stats.maxHp * 0.3;
    const spd = a.stats.moveSpeed;
    expect(useShed(s, at).ok).toBe(true);
    run(s, ctx, 3.5);
    expect(a.stats.moveSpeed).toBeCloseTo(spd * 1.25, 5);
    run(s, ctx, 1.6); // 버프가 끝난 뒤 다음 스탯 재계산까지
    expect(a.stats.moveSpeed).toBeCloseTo(spd, 5);
    mstate(s).shedCharges = 0; mstate(s).charge = 0;
    run(s, ctx, 30.3);
    expect(shedCharges(s)).toBe(1);
    run(s, ctx, 60);
    expect(shedCharges(s)).toBe(2);
  });

  it('허물 상한: 지도 전체 12개 — 넘으면 가장 오래된 것부터 독 없이 사라진다', () => {
    const { s, ctx, at } = setup();
    const ids: number[] = [];
    for (let i = 0; i < 14; i++) ids.push(placeHusk(s, 'player', { x: at.x + (i % 7) * 40, y: at.y + Math.floor(i / 7) * 40 }, 100, 20, 'crab', 10)!.uid);
    expect((s.husks ?? []).length).toBe(12);
    run(s, ctx, 0.2);
    expect(husks(s).length).toBe(12);
    expect(husks(s).some((h) => h.uid === ids[0] || h.uid === ids[1])).toBe(false);
    expect(s.poisonClouds?.length ?? 0).toBe(0);
  });

  it('적 끌기: 둘레 150 안의 적은 허물을 먼저 노린다. 보스는 끌리지 않는다', () => {
    const { s, ctx, at } = setup();
    const ally = mine(s, at.x + 30, at.y, 'kt_crab');
    const h = placeHusk(s, 'player', { x: at.x + 150, y: at.y }, 300, 20, 'crab', 10)!;
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 250, y: at.y }, { type: 'idle' })!;
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x + 260, y: at.y + 60 }, { type: 'idle' })!;
    const far = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 150, y: at.y + 400 }, { type: 'idle' })!;
    run(s, ctx, 0.5);
    expect(e.targetUid).toBe(h.uid);
    expect(boss.tauntUid === h.uid).toBe(false);
    expect(far.tauntUid === h.uid).toBe(false);
    void ally;
  });

  it('깨지면 독 가루: 둘레 100 안 적이 4초 동안 초당 20 (장갑 무시). 수명이 다해 사라지면 독은 없다', () => {
    const { s, ctx, at } = setup();
    const h = placeHusk(s, 'player', { x: at.x, y: at.y }, 100, 20, 'crab', 10)!;
    const near = foe(s, at.x + 60, at.y, 5000, 'en_infantry', 10);
    const out = foe(s, at.x + 200, at.y);
    h.hp = 0;
    run(s, ctx, 5);
    expect(near.stats.maxHp - near.hp).toBeCloseTo(80, -1);
    expect(out.hp).toBe(out.stats.maxHp);
    expect(mstate(s).huskBroken).toBe(1);
    // 수명
    const h2 = placeHusk(s, 'player', { x: at.x, y: at.y + 300 }, 100, 2, 'crab', 10)!;
    const n2 = foe(s, at.x + 40, at.y + 300);
    run(s, ctx, 2.5);
    expect(h2.hp).toBe(0);
    run(s, ctx, 2);
    expect(n2.hp).toBe(n2.stats.maxHp);
    expect(s.huskFx?.some((f) => f.kind === 'fade')).toBe(true);
  });

  it('허물 투척수: 노리는 적이 있으면 6초마다 그 쪽 앞에 작은 허물(체력 80, 10초)을 던진다', () => {
    const { s, ctx, at } = setup(1);
    const t = spawnUnit(s, 'kt_thrower', 'player', 'player', { x: at.x, y: at.y }, { type: 'idle' })!;
    keyedBuff(s, t, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.999 }]);
    run(s, ctx, 7);
    expect(husks(s).length).toBe(0); // 적이 없으면 던지지 않는다
    foe(s, at.x + 200, at.y, 50000);
    run(s, ctx, 1);
    const one = husks(s);
    expect(one.length).toBe(1);
    expect(one[0].husk).toBe('small');
    expect(one[0].stats.maxHp).toBeCloseTo(80, 3);
    expect(one[0].pos.x).toBeGreaterThan(at.x + 40);
    run(s, ctx, 6.2);
    expect(husks(s).length).toBe(2);
    run(s, ctx, 4);
    expect(husks(s).length).toBe(1); // 첫 허물은 10초에 사라졌다
    run(s, ctx, 1.5);
    expect(husks(s).length).toBe(2); // 셋째가 섰다
  });

  it('겹껍질 거구: 66%·33% 아래로 처음 떨어질 때마다 껍질 하나(허물)를 벗고 20% 회복 — 각 한 번', () => {
    const { s, ctx, at } = setup(1);
    const g = mine(s, at.x, at.y, 'kt_giant');
    const max = g.stats.maxHp;
    g.hp = max * 0.6;
    run(s, ctx, 0.1);
    expect(g.ktLayers).toBe(1);
    expect(g.hp / max).toBeCloseTo(0.8, 2);
    expect(husks(s).length).toBe(1);
    expect(husks(s)[0].husk).toBe('giant');
    g.hp = max * 0.6;
    run(s, ctx, 0.1);
    expect(g.ktLayers).toBe(1);
    g.hp = max * 0.3;
    run(s, ctx, 0.1);
    expect(g.ktLayers).toBe(2);
    expect(g.hp / max).toBeCloseTo(0.5, 2);
    g.hp = max * 0.1;
    run(s, ctx, 0.1);
    expect(g.ktLayers).toBe(2);
    expect(g.hp / max).toBeCloseTo(0.1, 2);
    expect(husks(s).length).toBe(2);
  });

  it('독 껍질: 지금 있는 내 허물이 모두 그 자리에서 터진다 (허물마다 독 가루)', () => {
    const { s, ctx, at } = setup();
    s.resources.ether = 500;
    for (let i = 0; i < 3; i++) placeHusk(s, 'player', { x: at.x + i * 250, y: at.y }, 300, 20, 'crab', 10);
    const e = foe(s, at.x + 250 + 50, at.y);
    const slot = s.skills.findIndex((k) => k.skillId === 'kt_venom');
    expect(castSkill(s, ctx, slot, at, 0).ok).toBe(true);
    run(s, ctx, 0.2);
    expect(husks(s).length).toBe(0);
    expect(s.poisonClouds?.length).toBe(3);
    run(s, ctx, 4.5);
    expect(e.stats.maxHp - e.hp).toBeGreaterThan(70);
  });

  it('허물 벽: 누른 곳에 큰 허물 셋(체력 300, 15초)을 내 병력 쪽과 직각으로 세운다', () => {
    const { s, ctx, at } = setup();
    s.resources.ether = 500;
    mine(s, at.x, at.y);
    const slot = s.skills.findIndex((k) => k.skillId === 'kt_wall');
    expect(castSkill(s, ctx, slot, { x: at.x + 300, y: at.y }, 0).ok).toBe(true);
    run(s, ctx, 0.2);
    const hs = husks(s);
    expect(hs.length).toBe(3);
    expect(hs.every((h) => h.husk === 'wall')).toBe(true);
    expect(hs[0].stats.maxHp).toBeGreaterThanOrEqual(300);
    // 일렬: x 는 같고 y 가 벌어진다 (병력 → 누른 곳이 +x 방향)
    const xs = hs.map((h) => h.pos.x), ys = hs.map((h) => h.pos.y).sort((a, b) => a - b);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(2);
    expect(ys[2] - ys[0]).toBeGreaterThan(100);
    run(s, ctx, 15.5);
    expect(husks(s).length).toBe(0);
    expect(s.poisonClouds?.length ?? 0).toBe(0);
  });

  it('껍질 굳히기: 둘레 250 안 아군 8초 장갑 +3', () => {
    const { s, ctx, at } = setup();
    s.resources.ether = 500;
    const a = mine(s, at.x, at.y);
    const far = mine(s, at.x + 600, at.y);
    const a0 = a.stats.armor, f0 = far.stats.armor;
    const slot = s.skills.findIndex((k) => k.skillId === 'kt_harden');
    expect(castSkill(s, ctx, slot, at, 0).ok).toBe(true);
    run(s, ctx, 0.2);
    expect(a.stats.armor).toBeCloseTo(a0 + 3 * (s.skills[slot].effectScale ?? 1), 5);
    expect(far.stats.armor).toBe(f0);
    run(s, ctx, 9.2);
    expect(a.stats.armor).toBe(a0);
  });

  it('대탈피: 내 병력 모두 40% 회복(최대치 넘지 않음), 전선에 허물 10개(상한 무시, 15초), 10초 동안 독 가루 2배', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const a = mine(s, at.x, at.y, 'kt_crab', 0.3);
    const b = mine(s, at.x, at.y + 60, 'kt_giant', 0.9);
    foe(s, at.x + 500, at.y, 50000);
    for (let i = 0; i < 12; i++) placeHusk(s, 'player', { x: at.x - 300 + (i % 6) * 30, y: at.y + 300 + Math.floor(i / 6) * 30 }, 100, 20, 'crab', 10);
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at, 0).ok).toBe(true);
    expect(a.hp / a.stats.maxHp).toBeCloseTo(0.7, 3);
    expect(b.hp).toBeCloseTo(b.stats.maxHp, 3);
    const ult = (s.husks ?? []).filter((h) => h.ult);
    expect(ult.length).toBe(10);
    expect((s.husks ?? []).filter((h) => !h.ult).length).toBe(12); // 상한에 든 허물은 그대로
    // 전선: 내 병력보다 적 쪽 (+x)
    for (const h of ult) expect(h.x).toBeGreaterThan(at.x);
    // 독 가루 2배: 깨지면 4초 동안 160
    const e = foe(s, at.x - 300, at.y + 300 + 60);
    const own = (s.husks ?? []).filter((h) => !h.ult);
    for (const h of own) s.units.find((u) => u.uid === h.uid)!.hp = 0;
    run(s, ctx, 0.1);
    const e0 = e.hp;
    run(s, ctx, 1);
    // 여러 구름이 겹치므로 1초 피해가 구름 수 × 40 쯤
    const clouds = (s.poisonClouds ?? []).filter((c) => (c.x - e.pos.x) ** 2 + (c.y - e.pos.y) ** 2 <= (c.r + e.radius) ** 2).length;
    expect(e0 - e.hp).toBeCloseTo(clouds * 40, -1);
    run(s, ctx, 16);
    expect((s.husks ?? []).filter((h) => h.ult).length).toBe(0);
  });

  it('부관 허물 벗기기: 다른 사령관이 써도 둘레 200 안 절반 아래 병력이 50%로 벗고 허물이 남는다', () => {
    const { s, ctx, at } = setup(10, 'grida', 'kecht');
    const a = mine(s, at.x, at.y, 'gd_infantry', 0.2);
    const sk = skillById.get('kt_deputyShed')!;
    expect(planSkill(sk, [a], [], [a.pos], s, 'player')).toBeNull(); // 한 기뿐이면 봇은 쓰지 않는다
    const slot = s.skills.findIndex((k) => k.skillId === 'kt_deputyShed');
    expect(slot).toBeGreaterThanOrEqual(0);
    s.resources.ether = 500;
    expect(castSkill(s, ctx, slot, at, 0).ok).toBe(true);
    run(s, ctx, 0.2);
    expect(a.hp / a.stats.maxHp).toBeGreaterThanOrEqual(0.5 - 1e-6);
    expect(husks(s).length).toBe(1);
  });

  it('봇: 다친 병력이 셋 몰린 곳에서 탈피 (가득 모였으면 둘). 독 껍질·허물 벽도 때를 본다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y, 'kt_crab', 0.3);
    mine(s, at.x + 40, at.y, 'kt_crab', 0.3);
    mstate(s).shedCharges = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(false);
    mine(s, at.x + 20, at.y + 40, 'kt_crab', 0.3);
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(shedCharges(s)).toBe(0);
    expect(husks(s).length).toBe(3);
    expect(burstWantedHusk(s, 'player')).toBe(false);
    for (let i = 0; i < 6; i++) foe(s, at.x + (i % 3) * 20, at.y + 10 + Math.floor(i / 3) * 20);
    expect(burstWantedHusk(s, 'player')).toBe(true);
    const spot = wallSpot(s, 'player');
    expect(spot).toBeTruthy();
  });

  it('장치 안내: 모이는 중 · 쓸 준비', () => {
    const { s } = setup();
    mstate(s).shedCharges = 0;
    const k0 = mechanicHint(s)?.key;
    mstate(s).shedCharges = 1;
    const k1 = mechanicHint(s)?.key;
    expect(k0).toBe('shed-charge');
    expect(k1).toBe('shed-ready');
  });
});
