/** 3.5.0: 기원 특성 + 위상 기원 베일 (위상 회피 · 위상 관문) */
import { describe, expect, it } from 'vitest';
import { missions, unitById } from '../src/data/registry';
import { armyCount, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { baseGate, echoSources, mechanicTargetValid, useMechanicAt, wrecksIn } from '../src/engine/mechanics';
import { startBot } from './bot';

const setup = (main: string) => {
  const r = startBot({ missionId: missions[0].id, main, deputy: 'dp_hana', level: 5 });
  r.s.auto.produceSet = []; r.s.auto.skillSet = [];
  r.s.units = r.s.units.filter((u) => u.side !== 'player' || u.controller !== 'player'); // 시작 분대 치우기
  const base = r.ctx.mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + base.radius + 160, y: base.pos.y };
  // 지도 안쪽의 먼 전선 자리 (기지에서 900 이상)
  const W = r.ctx.mission.map.width;
  const far = { x: Math.min(W - 120, base.pos.x + 1000), y: base.pos.y + 60 };
  return { ...r, at, far };
};

describe('3.5 기원 특성', () => {
  it('강철: 자기 병력 장갑 +1', () => {
    const { s, ctx, at } = setup('ironclad');
    const u = spawnUnit(s, 'icl_scoutCar', 'player', 'player', at, { type: 'idle' })!;
    step(s, ctx);
    expect(u.stats.armor).toBeGreaterThanOrEqual(unitById.get('icl_scoutCar')!.stats.armor + 1);
  });

  it('공생: 생체 병력 재생에 0.3% 가 더해진다', () => {
    const { s, ctx, at } = setup('selin');
    const u = spawnUnit(s, 'sel_stalker', 'player', 'player', at, { type: 'idle' })!;
    step(s, ctx);
    expect(u.stats.regen).toBeCloseTo(0.013, 5);
  });

  it('5.7.0 공생: 생체 병력은 흡혈 5% 를 더 얻는다', () => {
    const { s, ctx, at } = setup('selin');
    const u = spawnUnit(s, 'sel_stalker', 'player', 'player', at, { type: 'idle' })!;
    step(s, ctx);
    expect(u.stats.lifesteal ?? 0).toBeGreaterThanOrEqual((unitById.get('sel_stalker')!.stats.lifesteal ?? 0) + 0.05 - 1e-9);
  });

  it('위상: 첫 공격은 흘리고, 바로 다음 공격은 맞는다. 8초 뒤 다시 흘린다', () => {
    const { s, ctx, at } = setup('veil');
    const u = spawnUnit(s, 'vel_lancer', 'player', 'player', at, { type: 'idle' })!;
    step(s, ctx);
    expect(u.stats.phaseEvade).toBe(8);
    const hp0 = u.hp;
    damageUnit(s, ctx, u, 50);
    expect(u.hp).toBe(hp0);
    damageUnit(s, ctx, u, 50);
    expect(u.hp).toBeLessThan(hp0);
    const hp1 = u.hp;
    s.time += 8.1;
    damageUnit(s, ctx, u, 50);
    expect(u.hp).toBe(hp1);
  });

  it('위상 회피는 잔피해(5 미만)에는 쓰이지 않는다', () => {
    const { s, ctx, at } = setup('veil');
    const u = spawnUnit(s, 'vel_warden', 'player', 'player', at, { type: 'idle' })!;
    step(s, ctx);
    damageUnit(s, ctx, u, 3);
    expect(u.phaseReadyAt ?? 0).toBe(0);
  });
});

describe('3.5 위상 관문', () => {
  it('기지 관문이 처음부터 서 있고, 충전 전에는 전선 관문을 세울 수 없다', () => {
    const { s, ctx, at } = setup('veil');
    spawnUnit(s, 'vel_lancer', 'player', 'player', at, { type: 'idle' });
    step(s, ctx);
    expect(s.mechanic.gates).toEqual([baseGate(ctx)]);
    expect(mechanicTargetValid(s, ctx, at)).toBe(false);
    expect(useMechanicAt(s, ctx, at)).toEqual({ ok: false, reason: 'charge' });
  });

  it('충전되면 아군 곁에만 세울 수 있고, 세우면 충전이 비고 관문이 둘이 된다', () => {
    const { s, ctx, far } = setup('veil');
    spawnUnit(s, 'vel_lancer', 'player', 'player', far, { type: 'idle' });
    step(s, ctx);
    s.mechanic.charge = 1;
    expect(mechanicTargetValid(s, ctx, { x: far.x, y: far.y - 900 })).toBe(false);
    expect(useMechanicAt(s, ctx, far)).toEqual({ ok: true });
    expect(s.mechanic.gates?.length).toBe(2);
    expect(s.mechanic.charge).toBe(0);
  });

  it('먼 곳으로 가는 병력은 기지 관문으로 들어가 전선 관문으로 건너간다', () => {
    const { s, ctx, far } = setup('veil');
    spawnUnit(s, 'vel_lancer', 'player', 'player', far, { type: 'idle' });
    step(s, ctx);
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, far);
    const g0 = baseGate(ctx);
    const walker = spawnUnit(s, 'vel_lancer', 'player', 'player', { x: g0.x - 30, y: g0.y }, { type: 'move', pos: { x: far.x + 60, y: far.y + 40 } })!;
    for (let i = 0; i < 30 * 3; i++) step(s, ctx);
    expect(walker.gateAt).toBeDefined();
    expect(Math.hypot(walker.pos.x - far.x, walker.pos.y - far.y)).toBeLessThan(260);
  });

  it('가까운 곳으로 가는 병력이나 다른 사령관의 병력은 관문을 타지 않는다', () => {
    const { s, ctx, far } = setup('veil');
    spawnUnit(s, 'vel_lancer', 'player', 'player', far, { type: 'idle' });
    step(s, ctx);
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, far);
    const g0 = baseGate(ctx);
    const near = spawnUnit(s, 'vel_lancer', 'player', 'player', g0, { type: 'move', pos: { x: g0.x, y: g0.y + 150 } })!;
    const ally = spawnUnit(s, 'vel_lancer', 'player', 'allyAI', g0, { type: 'move', pos: { x: far.x + 60, y: far.y + 40 } })!;
    for (let i = 0; i < 30 * 2; i++) step(s, ctx);
    expect(near.gateAt).toBeUndefined();
    expect(ally.gateAt).toBeUndefined();
  });

  it('관문 상태는 저장·이어 하기(JSON)를 거쳐도 그대로다', () => {
    const { s, ctx, at } = setup('veil');
    spawnUnit(s, 'vel_lancer', 'player', 'player', at, { type: 'idle' });
    step(s, ctx);
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, at);
    expect(JSON.parse(JSON.stringify(s.mechanic))).toEqual(s.mechanic);
  });
});

describe('3.6 고철 기원 그리트', () => {
  it('고철 회수: 내 병력이 쓰러지면 합금 비용의 15% 를 돌려받는다', () => {
    const { s, ctx, at } = setup('grit');
    const u = spawnUnit(s, 'grt_buggy', 'player', 'player', at, { type: 'idle' })!;
    step(s, ctx);
    const a0 = s.resources.alloy;
    damageUnit(s, ctx, u, 99999);
    expect(s.resources.alloy - a0).toBe(Math.round(85 * 0.15));
  });

  it('쓰러진 생산 병력은 잔해로 남고, 소환물·적은 남지 않는다', () => {
    const { s, ctx, at } = setup('grit');
    const u = spawnUnit(s, 'grt_scrapper', 'player', 'player', at, { type: 'idle' })!;
    const kid = spawnUnit(s, 'grt_scrapper', 'player', 'player', at, { type: 'idle' })!; kid.parentUid = 1;
    const foe = spawnUnit(s, 'en_lancer', 'enemy', 'enemyAI', { x: at.x, y: at.y - 300 }, { type: 'idle' })!;
    step(s, ctx);
    for (const x of [u, kid, foe]) damageUnit(s, ctx, x, 99999);
    expect(s.mechanic.wrecks?.map((w) => w.defId)).toEqual(['grt_scrapper']);
  });

  it('재조립: 충전이 차야 하고, 구역 안 잔해를 체력 50% 로 다시 세우며 잔해는 사라진다', () => {
    const { s, ctx, at } = setup('grit');
    const us = [0, 1, 2].map((i) => spawnUnit(s, 'grt_scrapper', 'player', 'player', { x: at.x + i * 20, y: at.y }, { type: 'idle' })!);
    step(s, ctx);
    for (const u of us) damageUnit(s, ctx, u, 99999);
    step(s, ctx);
    expect(wrecksIn(s, at, 160).length).toBe(3);
    s.mechanic.charge = 0.5;
    expect(useMechanicAt(s, ctx, at)).toEqual({ ok: false, reason: 'charge' });
    s.mechanic.charge = 1;
    const before = s.units.filter((u) => u.defId === 'grt_scrapper' && u.hp > 0).length;
    expect(useMechanicAt(s, ctx, at)).toEqual({ ok: true });
    const back = s.units.filter((u) => u.defId === 'grt_scrapper' && u.hp > 0);
    expect(back.length - before).toBe(3);
    expect(back[back.length - 1].hp).toBeCloseTo(back[back.length - 1].stats.maxHp * 0.5, 0);
    expect(s.mechanic.wrecks?.length).toBe(0);
    expect(s.mechanic.charge).toBe(0);
  });

  it('잔해는 60초 뒤 녹슬어 사라진다', () => {
    const { s, ctx, at } = setup('grit');
    const u = spawnUnit(s, 'grt_scrapper', 'player', 'player', at, { type: 'idle' })!;
    step(s, ctx);
    damageUnit(s, ctx, u, 99999);
    expect(s.mechanic.wrecks?.length).toBe(1);
    s.time += 61; step(s, ctx);
    expect(s.mechanic.wrecks?.length).toBe(0);
  });
});

describe('3.7 항성 기원 헬리아', () => {
  it('항성 보호막: 보호막 30(+광휘 15)을 두르고 다시 찬다', () => {
    const { s, ctx, far } = setup('helia');
    const u = spawnUnit(s, 'hel_ray', 'player', 'player', far, { type: 'idle' })!;
    step(s, ctx);
    expect(u.stats.maxShield).toBe(45);
    u.shield = 0;
    for (let i = 0; i < 30; i++) step(s, ctx);
    expect(u.shield).toBeGreaterThan(1.5);
  });

  it('렌즈는 처음에 기지 앞을 비추고, 원 안의 내 병력만 강해진다', () => {
    const { s, ctx, far } = setup('helia');
    step(s, ctx);
    const L = s.mechanic.lens!;
    expect(L).toEqual(baseGate(ctx));
    const inside = spawnUnit(s, 'hel_ray', 'player', 'player', { x: L.x + 20, y: L.y }, { type: 'idle' })!;
    const outside = spawnUnit(s, 'hel_ray', 'player', 'player', far, { type: 'idle' })!;
    for (let i = 0; i < 15; i++) step(s, ctx);
    expect(inside.stats.attackDamage).toBeCloseTo(19 * 1.25, 5);
    expect(outside.stats.attackDamage).toBeCloseTo(19, 5);
  });

  it('충전되면 아군 곁으로 옮기고, 원을 벗어난 병력은 보너스를 잃는다', () => {
    const { s, ctx, far } = setup('helia');
    step(s, ctx);
    const L = s.mechanic.lens!;
    const u = spawnUnit(s, 'hel_ray', 'player', 'player', { x: L.x + 20, y: L.y }, { type: 'idle' })!;
    spawnUnit(s, 'hel_ray', 'player', 'player', far, { type: 'idle' });
    for (let i = 0; i < 15; i++) step(s, ctx);
    expect(useMechanicAt(s, ctx, far)).toEqual({ ok: false, reason: 'charge' });
    s.mechanic.charge = 1;
    expect(mechanicTargetValid(s, ctx, { x: far.x, y: far.y - 1000 })).toBe(false);
    expect(useMechanicAt(s, ctx, far)).toEqual({ ok: true });
    for (let i = 0; i < 15; i++) step(s, ctx);
    expect(u.stats.attackDamage).toBeCloseTo(19, 5);
    expect(JSON.parse(JSON.stringify(s.mechanic))).toEqual(s.mechanic);
  });
});

describe('3.8 잔향 기원 리엔', () => {
  it('잔향 파동: 쓰러지면 최대 체력 25% 만큼 주변 적에게 피해', () => {
    const { s, ctx, far } = setup('rien');
    const u = spawnUnit(s, 'rie_wisp', 'player', 'player', far, { type: 'idle' })!;
    const foe = spawnUnit(s, 'en_lancer', 'enemy', 'enemyAI', { x: far.x + 40, y: far.y }, { type: 'idle' })!;
    step(s, ctx);
    const hp0 = foe.hp;
    damageUnit(s, ctx, u, 99999);
    expect(hp0 - foe.hp).toBeGreaterThan(0);
  });

  it('잔향 분신: 구역 안 병력마다 분신 하나, 약하고 15초 뒤 사라지며 병력 수에 들지 않는다', () => {
    const { s, ctx, far } = setup('rien');
    const us = [0, 1, 2].map((i) => spawnUnit(s, 'rie_wisp', 'player', 'player', { x: far.x + i * 25, y: far.y }, { type: 'idle' })!);
    step(s, ctx);
    const n0 = armyCount(s);
    expect(useMechanicAt(s, ctx, far)).toEqual({ ok: false, reason: 'charge' });
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, far)).toEqual({ ok: true });
    const clones = s.units.filter((u) => u.echo && u.hp > 0);
    expect(clones.length).toBe(3);
    expect(clones[0].stats.maxHp).toBeCloseTo(us[0].stats.maxHp * 0.5, 0);
    expect(armyCount(s)).toBe(n0);
    // 분신은 다시 분신을 내지 않는다
    expect(echoSources(s, far, 200).every((u) => !u.echo)).toBe(true);
    for (let i = 0; i < 30 * 16; i++) step(s, ctx);
    expect(s.units.filter((u) => u.echo && u.hp > 0).length).toBe(0);
  });

  it('분신은 쓰러져도 파동·잔해를 남기지 않는다', () => {
    const { s, ctx, far } = setup('rien');
    spawnUnit(s, 'rie_wisp', 'player', 'player', far, { type: 'idle' });
    const foe = spawnUnit(s, 'en_lancer', 'enemy', 'enemyAI', { x: far.x + 400, y: far.y }, { type: 'idle' })!;
    step(s, ctx);
    s.mechanic.charge = 1;
    useMechanicAt(s, ctx, far);
    const c = s.units.find((u) => u.echo)!;
    foe.pos = { x: c.pos.x + 30, y: c.pos.y };
    const hp0 = foe.hp;
    damageUnit(s, ctx, c, 99999);
    expect(foe.hp).toBe(hp0);
    expect(JSON.parse(JSON.stringify(s.mechanic))).toEqual(s.mechanic);
  });
});

import { commanders } from '../src/data/registry';
import { groupByOrigin, ORIGINS } from '../src/data/origins';
describe('3.12 기원별 묶기', () => {
  it('모든 사령관이 한 번씩, 기원 차례대로 묶인다', () => {
    const g = groupByOrigin(commanders);
    expect(g.flatMap((x) => x.items).length).toBe(commanders.length);
    expect(g[0].origin).toBe('강철');
    const order = Object.keys(ORIGINS);
    const idx = g.map((x) => order.indexOf(x.origin));
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
    for (const x of g) for (const c of x.items) expect(c.origin ?? '강철').toBe(x.origin);
  });
});
