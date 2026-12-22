/* 5.13: 오연 (망령 · 종지기) — 공포 · 겁먹음 · 흐느끼는 종 · 궁극기 백 번의 종소리 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicOf, mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { damageUnit } from '../src/engine/combat';
import { applyFear, FEAR_SHAKEN, isFeared, isShaken, keyedBuff, KNELL_KEY } from '../src/engine/fear';
import { bellOwner, liveBells, readyBells, ringAll, ringBell } from '../src/engine/bell';
import { startEffect } from '../src/engine/effects';
import { missions, commanders, commanderById } from '../src/data/registry';
import type { BattleState, MissionDef, UnitState } from '../src/engine/types';

function setup(level = 10, mission?: MissionDef) {
  const m = mission ?? missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'oyeon', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** 시험 동안 쓰러지지 않게: 최대 체력을 크게 늘리는 버프 (스탯을 다시 계산해도 남는다) */
const tough = (s: BattleState, u: UnitState, hp = 5000) => { keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }]); u.hp = u.stats.maxHp; return u; };

describe('오연 (5.13)', () => {
  it('데이터: 잔향 기원, 종 장치, 병력 셋, 궁극기는 지도 전체 공포', () => {
    const c = commanderById.get('oyeon')!;
    expect(c.origin).toBe('잔향');
    expect(c.title).toBe('종지기');
    expect(c.mechanic?.type).toBe('wailingBell');
    expect(c.units.map((u) => u.id)).toEqual(['oy_keener', 'oy_chain', 'oy_bearer']);
    expect(c.ultimate?.targeting.type).toBe('global');
    expect(c.ultimate?.effects[0]?.kind).toBe('fear');
    expect(commanders.filter((x) => x.order === c.order)).toHaveLength(1);
  });

  it('공포: 적은 공격을 멈추고 근원에서 곧장 멀어진다. 끝나면 10초 겁먹음 (받는 피해 +15%)', () => {
    const { s, ctx, at } = setup();
    const me = tough(s, spawnUnit(s, 'oy_chain', 'player', 'player', { ...at }, { type: 'idle' })!);
    const e = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 50, y: at.y }, { type: 'idle' })!);
    me.stats.attackDamage = 0;
    expect(applyFear(s, e, me.pos, 2)).toBe('fear');
    const hp0 = me.hp, x0 = e.pos.x;
    run(s, ctx, 1.5);
    expect(isFeared(s, e)).toBe(true);
    expect(e.pos.x).toBeGreaterThan(x0 + 20); // 오른쪽(근원 반대)으로 달아난다
    expect(me.hp).toBe(hp0);                  // 그동안 쏘지 않는다
    run(s, ctx, 1);
    expect(isFeared(s, e)).toBe(false);
    expect(isShaken(s, e)).toBe(true);
    // 겁먹은 적은 15% 더 아프다
    const before = e.hp; damageUnit(s, ctx, e, 100, null);
    const shakenHit = before - e.hp;
    run(s, ctx, FEAR_SHAKEN + 0.5);
    expect(isShaken(s, e)).toBe(false);
    const b2 = e.hp; damageUnit(s, ctx, e, 100, null);
    expect(shakenHit / (b2 - e.hp)).toBeCloseTo(1.15, 2);
  });

  it('종지기의 곡: 오연 병력은 공포·겁먹음에 걸린 적에게 25% 더 세게 친다', () => {
    const { s, ctx, at } = setup(1);
    const me = spawnUnit(s, 'oy_chain', 'player', 'player', { ...at }, { type: 'idle' })!;
    expect(me.stats.dread).toBeCloseTo(0.25, 5);
    const a = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 300, y: at.y }, { type: 'idle' })!);
    const b = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 300, y: at.y + 200 }, { type: 'idle' })!);
    applyFear(s, a, me.pos, 5);
    damageUnit(s, ctx, a, 100, me.uid); damageUnit(s, ctx, b, 100, me.uid);
    expect((5000 - a.hp) / (5000 - b.hp)).toBeCloseTo(1.25, 2);
  });

  it('보스는 공포 대신 느려지고, 시설은 받지 않는다', () => {
    const { s, ctx, at } = setup();
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x + 60, y: at.y }, { type: 'idle' })!;
    expect(applyFear(s, boss, at, 2.5)).toBe('slow');
    expect(boss.fearUntil).toBeUndefined();
    expect(boss.slowFactor).toBeLessThan(1);
    expect(isShaken(s, boss)).toBe(true); // 5.47 달아나지 않는 대신 곧바로 겁먹는다: 종지기의 곡이 보스에게도 통한다
    const bell = spawnUnit(s, 'oy_bell', 'player', 'defense', { ...at })!;
    expect(applyFear(s, bell, at, 2)).toBeNull();
    run(s, ctx, 0.2);
  });

  it('경로를 따라가는 적은 길을 잃지 않는다: 명령은 그대로, 느려지기만 하고 계속 나아간다', () => {
    const base = missions.find((x) => x.id === 'relayCapture')!;
    const mission = { ...base, map: { ...base.map, paths: [{ id: 'run', points: ['spE', 'playerBase'] }] } } as MissionDef;
    const { s, ctx } = setup(10, mission);
    const e = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: 2300, y: 720 }, { type: 'followPath', pathId: 'run', index: 1 })!);
    run(s, ctx, 0.5);
    const x0 = e.pos.x;
    expect(applyFear(s, e, { x: 2000, y: 720 }, 3)).toBe('slow');
    run(s, ctx, 2);
    expect(e.order.type).toBe('followPath');
    expect(e.fearUntil).toBeUndefined();
    expect(e.pos.x).toBeLessThan(x0 - 10); // 근원 쪽(경로 방향)으로 계속 간다
  });

  it('흐느끼는 종: 충전이 차면 세우고, 누르면 둘레 적이 달아난다. 종마다 25초 쉬고, 셋째 종은 가장 오래된 종을 무너뜨린다', () => {
    const { s, ctx, at } = setup();
    const m = mechanicOf(s)!;
    if (m.type !== 'wailingBell') throw new Error('mech');
    spawnUnit(s, 'oy_keener', 'player', 'player', { ...at }, { type: 'idle' });
    mstate(s, 'player').charge = 0;
    expect(useMechanicAt(s, ctx, { x: at.x + 40, y: at.y }).ok).toBe(false);
    mstate(s, 'player').charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x + 40, y: at.y }).ok).toBe(true);
    expect(mstate(s, 'player').charge).toBe(0);
    const [b] = liveBells(s);
    expect(b.unit.defId).toBe('oy_bell');
    expect(bellOwner(s, b.unit.uid)).toBe('player');
    expect(b.unit.hp).toBe(600);
    const near = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: b.unit.pos.x + 100, y: b.unit.pos.y }, { type: 'idle' })!);
    const far = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: b.unit.pos.x + 400, y: b.unit.pos.y }, { type: 'idle' })!);
    expect(ringBell(s, b.unit.uid)).toBe(true);
    expect(isFeared(s, near)).toBe(true);
    expect(isFeared(s, far)).toBe(false);
    expect(ringBell(s, b.unit.uid)).toBe(false);  // 쉬는 중
    expect(readyBells(s)).toHaveLength(0);
    expect(mstate(s, 'player').uses).toBe(2); // 세우기 한 번 + 울리기 한 번
    run(s, ctx, m.ringCooldown + 0.2);
    expect(readyBells(s)).toHaveLength(1);
    // 종 셋째: 가장 오래된 것이 무너진다
    mstate(s, 'player').charge = 1; expect(useMechanicAt(s, ctx, { x: at.x - 60, y: at.y }).ok).toBe(true);
    mstate(s, 'player').charge = 1; expect(useMechanicAt(s, ctx, { x: at.x, y: at.y + 60 }).ok).toBe(true);
    run(s, ctx, 0.2);
    const bells = liveBells(s);
    expect(bells).toHaveLength(m.maxBells);
    expect(bells.some((x) => x.unit.uid === b.unit.uid)).toBe(false);
    expect(ringAll(s)).toBe(2); // 막 세운 종은 곧바로 울릴 수 있다
  });

  it('종은 부술 수 있다: 부서지면 목록에서 빠진다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'oy_keener', 'player', 'player', { ...at }, { type: 'idle' });
    mstate(s, 'player').charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x + 40, y: at.y }).ok).toBe(true);
    const [b] = liveBells(s);
    damageUnit(s, ctx, b.unit, 5000, null);
    run(s, ctx, 0.2);
    expect(liveBells(s)).toHaveLength(0);
    expect(ringAll(s)).toBe(0);
  });

  it('AI 아군 오연: 싸우는 무리 곁에 종을 세우고, 적이 몰리면 울린다', () => {
    const mission = missions.find((x) => x.id === 'relayCapture')!;
    const { state: s, ctx } = createBattle({
      mission, loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana', allyId: 'oyeon' }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
      commanderLevel: 5, allyLevel: 5,
    });
    s.units = [];
    expect(mechanicOf(s, 'allyAI')?.type).toBe('wailingBell');
    const at = { x: 620, y: 700 };
    for (let i = 0; i < 4; i++) spawnUnit(s, 'oy_keener', 'player', 'allyAI', { x: at.x, y: at.y + i * 20 }, { type: 'idle' });
    const foes = [0, 1, 2, 3].map((i) => tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 200, y: at.y + i * 20 }, { type: 'idle' })!));
    mstate(s, 'allyAI').charge = 1;
    expect(planMechanic(s, ctx, 'allyAI')).toBe(true);
    const [b] = liveBells(s, 'allyAI');
    expect(b).toBeTruthy();
    expect(liveBells(s, 'player')).toHaveLength(0);
    for (const f of foes) f.pos = { x: b.unit.pos.x + 70, y: b.unit.pos.y + (f.uid % 4) * 10 };
    expect(planMechanic(s, ctx, 'allyAI')).toBe(true);
    expect(foes.filter((f) => isFeared(s, f)).length).toBeGreaterThanOrEqual(3);
    run(s, ctx, 0.5);
  });

  it('AI(플레이어 자동): 종을 세운 뒤 적이 셋 이상 다가오면 울린다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 4; i++) spawnUnit(s, 'oy_keener', 'player', 'player', { x: at.x, y: at.y + i * 20 }, { type: 'idle' });
    const foes = [0, 1, 2, 3].map((i) => tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 300, y: at.y + i * 20 }, { type: 'idle' })!));
    mstate(s, 'player').charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    const [b] = liveBells(s);
    expect(b).toBeTruthy();
    for (const f of foes) { f.pos = { x: b.unit.pos.x + 80, y: b.unit.pos.y + (f.uid % 3) * 10 }; }
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(foes.filter((f) => isFeared(s, f)).length).toBeGreaterThanOrEqual(3);
  });

  it('조종 스킬: 작은 둘레의 적만 공포', () => {
    const { s, ctx, at } = setup();
    const toll = commanderById.get('oyeon')!.skills.find((k) => k.id === 'oy_toll')!;
    const a = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 20, y: at.y }, { type: 'idle' })!);
    const b = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 400, y: at.y }, { type: 'idle' })!);
    startEffect(s, toll.effects[0], 'player', at, 0, 1, toll.id);
    run(s, ctx, 0.1);
    expect(isFeared(s, a)).toBe(true);
    expect(isFeared(s, b)).toBe(false);
  });

  it('마지막 배웅: 둘레의 위태로운 내 병력만 잠깐 무적', () => {
    const { s, ctx, at } = setup();
    const fare = commanderById.get('oyeon')!.skills.find((k) => k.id === 'oy_farewell')!;
    const low = spawnUnit(s, 'oy_chain', 'player', 'player', { ...at }, { type: 'idle' })!;
    const full = spawnUnit(s, 'oy_chain', 'player', 'player', { x: at.x + 30, y: at.y }, { type: 'idle' })!;
    low.hp = low.stats.maxHp * 0.2;
    startEffect(s, fare.effects[0], 'player', at, 0, 1, fare.id);
    run(s, ctx, 0.1);
    expect((low.invulnUntil ?? 0)).toBeGreaterThan(s.time);
    expect((full.invulnUntil ?? 0)).toBeLessThanOrEqual(s.time);
    const hp = low.hp; damageUnit(s, ctx, low, 500, null);
    expect(low.hp).toBe(hp);
  });

  it('궁극기 백 번의 종소리: 지도 위 모든 적이 달아나고(보스는 느려짐), 그 뒤 받는 피해 +25%', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    spawnUnit(s, 'oy_keener', 'player', 'player', { ...at }, { type: 'idle' });
    const near = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 100, y: at.y }, { type: 'idle' })!);
    const far = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: 2000, y: 300 }, { type: 'idle' })!);
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: 1800, y: 900 }, { type: 'idle' })!;
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
    run(s, ctx, 0.2);
    expect(isFeared(s, near)).toBe(true);
    expect(isFeared(s, far)).toBe(true);
    expect(isFeared(s, boss)).toBe(false);
    expect(boss.slowFactor).toBeLessThan(1);
    expect(boss.buffs.some((b) => b.key === KNELL_KEY)).toBe(true);
    const x0 = near.pos.x;
    run(s, ctx, 1.5);
    expect(near.pos.x).toBeGreaterThan(x0 + 20);
    run(s, ctx, 3);
    expect(near.buffs.some((b) => b.key === KNELL_KEY && b.until > s.time)).toBe(true);
  });
});
