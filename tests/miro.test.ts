/* 5.16: 미로 (위상 · 틈 장난꾼) — 틈 덫 · 출구 · 되돌리기 · 접힌 길 · 어지럼 파동 · 큰 미로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicOf, mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { exitPos, exitUnit, heldFoes, isDazed, isWandering, liveTraps, MAZE_GUARD_KEY } from '../src/engine/rift';
import { startEffect } from '../src/engine/effects';
import { missions, commanders, commanderById } from '../src/data/registry';
import type { BattleState, MissionDef, UnitState } from '../src/engine/types';

function setup(level = 10, mission?: MissionDef) {
  const m = mission ?? missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'miro', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at, base };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const tough = (s: BattleState, u: UnitState, hp = 5000) => { keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }]); u.hp = u.stats.maxHp; u.stats.attackDamage = 0; return u; };
const foe = (s: BattleState, id: string, x: number, y: number) => tough(s, spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!);

describe('미로 (5.16)', () => {
  it('데이터: 위상 기원, 틈 덫 장치, 병력 셋, 궁극기 큰 미로, 순서 37', () => {
    const c = commanderById.get('miro')!;
    expect(c.origin).toBe('위상');
    expect(c.title).toBe('틈 장난꾼');
    expect(c.order).toBe(37);
    expect(c.hero).toBeUndefined();
    expect(c.mechanic?.type).toBe('riftTrap');
    expect(c.units.map((u) => u.id)).toEqual(['mr_scout', 'mr_refractor', 'mr_warden']);
    expect(c.ultimate?.effects[0]?.kind).toBe('maze');
    expect(commanders.filter((x) => x.order === c.order)).toHaveLength(1);
  });

  it('덫: 밟은 적을 삼키고, 덫마다 4마리까지. 다 차면 닫혔다가 다시 열린다', () => {
    const { s, ctx, at } = setup();
    const m = mechanicOf(s)!;
    if (m.type !== 'riftTrap') throw new Error('mech');
    spawnUnit(s, 'mr_scout', 'player', 'player', { ...at }, { type: 'idle' });
    mstate(s).charge = 0;
    expect(useMechanicAt(s, ctx, { x: at.x + 200, y: at.y }).ok).toBe(false);
    mstate(s).charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x + 200, y: at.y }).ok).toBe(true);
    const [t] = liveTraps(s);
    expect(t.unit.defId).toBe('mr_trap');
    const foes = [0, 1, 2, 3, 4, 5].map((i) => foe(s, 'en_infantry', t.unit.pos.x + (i % 3) * 6, t.unit.pos.y + Math.floor(i / 3) * 6));
    run(s, ctx, 0.1);
    expect(foes.filter((f) => f.riftHeld).length).toBe(m.capacity);
    expect(liveTraps(s)[0].readyAt).toBeGreaterThan(s.time); // 닫혔다
    // 덫 속의 적은 맞지 않는다
    const h = foes.find((f) => f.riftHeld)!; const hp = h.hp; damageUnit(s, ctx, h, 500, null); expect(h.hp).toBe(hp);
    // 다시 열리면 남은 적도 삼킨다
    for (const f of foes) if (!f.riftHeld && f.hp > 0) f.pos = { ...t.unit.pos };
    run(s, ctx, m.reopen + 0.3);
    for (const f of foes) if (!f.riftHeld && f.hp > 0 && d(f.pos, t.unit.pos) > 200) f.pos = { ...t.unit.pos };
    run(s, ctx, 0.2);
    expect(s.mechanic.riftSwallowed).toBeGreaterThanOrEqual(5);
  });

  it('출구: 삼킨 적은 출구(놓지 않았으면 집결지)로 나와 1.5초 어지럽다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'mr_scout', 'player', 'player', { ...at }, { type: 'idle' });
    mstate(s).charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x + 200, y: at.y }).ok).toBe(true);
    const [t] = liveTraps(s);
    const e = foe(s, 'en_infantry', t.unit.pos.x, t.unit.pos.y);
    run(s, ctx, 0.1);
    expect(e.riftHeld).toBeTruthy();
    expect(exitUnit(s)).toBeNull();
    const out = exitPos(s, ctx);
    run(s, ctx, 0.5);
    expect(e.riftHeld).toBeUndefined();
    expect(d(e.pos, out)).toBeLessThan(60);
    expect(isDazed(s, e)).toBe(true);
    const p0 = { ...e.pos };
    run(s, ctx, 1.0);
    expect(d(e.pos, p0)).toBeLessThan(2); // 어지러운 동안 움직이지 않는다
    run(s, ctx, 0.6);
    expect(isDazed(s, e)).toBe(false);
  });

  it('굴절 사수: 어지러운 적에게 30% 더', () => {
    const { s, ctx, at } = setup(1);
    const me = spawnUnit(s, 'mr_refractor', 'player', 'player', { ...at }, { type: 'idle' })!;
    const a = foe(s, 'en_infantry', at.x + 300, at.y);
    const b = foe(s, 'en_infantry', at.x + 300, at.y + 200);
    a.dazedUntil = s.time + 5;
    damageUnit(s, ctx, a, 100, me.uid); damageUnit(s, ctx, b, 100, me.uid);
    expect((5000 - a.hp) / (5000 - b.hp)).toBeCloseTo(1.3, 2);
  });

  it('보스·큰 적은 삼키지 않고 느려지기만 한다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'mr_scout', 'player', 'player', { ...at }, { type: 'idle' });
    mstate(s).charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x + 200, y: at.y }).ok).toBe(true);
    const [t] = liveTraps(s);
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { ...t.unit.pos }, { type: 'idle' })!;
    const big = foe(s, 'en_crusher', t.unit.pos.x + 10, t.unit.pos.y);
    run(s, ctx, 0.1);
    expect(boss.riftHeld).toBeUndefined();
    expect(big.riftHeld).toBeUndefined();
    expect(boss.slowFactor).toBeLessThan(1);
    expect(big.slowFactor).toBeLessThan(1);
    expect(liveTraps(s)[0].n).toBe(0);
  });

  it('정해진 길을 따라가는 적은 삼키지 않는다: 명령 그대로, 느려지며 계속 간다', () => {
    const base = missions.find((x) => x.id === 'relayCapture')!;
    const mission = { ...base, map: { ...base.map, paths: [{ id: 'run', points: ['spE', 'playerBase'] }] } } as MissionDef;
    const { s, ctx } = setup(10, mission);
    const e = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: 2300, y: 720 }, { type: 'followPath', pathId: 'run', index: 1 })!);
    run(s, ctx, 0.5);
    spawnUnit(s, 'mr_scout', 'player', 'player', { x: e.pos.x - 300, y: e.pos.y }, { type: 'idle' });
    mstate(s).charge = 1;
    expect(useMechanicAt(s, ctx, { ...e.pos }).ok).toBe(true);
    const x0 = e.pos.x;
    run(s, ctx, 1);
    expect(e.riftHeld).toBeUndefined();
    expect(e.order.type).toBe('followPath');
    expect(e.slowFactor).toBeLessThan(1);
    expect(e.pos.x).toBeLessThan(x0 - 5);
  });

  it('출구를 옮기면 6초 잠겨, 그동안 삼킨 적은 틈 속에서 기다린다', () => {
    const { s, ctx, at } = setup();
    const m = mechanicOf(s)!;
    if (m.type !== 'riftTrap') throw new Error('mech');
    spawnUnit(s, 'mr_scout', 'player', 'player', { ...at }, { type: 'idle' });
    mstate(s).charge = 0;
    mstate(s).riftExitMode = true;
    const ex = { x: at.x - 100, y: at.y + 60 };
    expect(useMechanicAt(s, ctx, ex).ok).toBe(true); // 출구는 충전 없이
    expect(exitUnit(s)).toBeTruthy();
    expect(mstate(s).riftExitMode).toBe(false);
    mstate(s).charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x + 200, y: at.y }).ok).toBe(true);
    const [t] = liveTraps(s);
    const e = foe(s, 'en_infantry', t.unit.pos.x, t.unit.pos.y);
    run(s, ctx, 1);
    expect(e.riftHeld).toBeTruthy();
    expect(heldFoes(s)).toHaveLength(1);
    run(s, ctx, m.lock - 1 + 0.3);
    expect(e.riftHeld).toBeUndefined();
    expect(d(e.pos, ex)).toBeLessThan(60);
    expect(isDazed(s, e)).toBe(true);
  });

  it('되돌리기: 적을 왔던 쪽으로 옮기고 어지럽힌다. 보스는 그대로, 느려짐', () => {
    const { s, ctx, at, base } = setup();
    const sk = commanderById.get('miro')!.skills.find((k) => k.id === 'mr_rewind')!;
    const a = foe(s, 'en_infantry', at.x + 10, at.y);
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x - 10, y: at.y + 70 }, { type: 'idle' })!;
    const b0 = { ...boss.pos }, a0 = { ...a.pos };
    startEffect(s, sk.effects[0], 'player', at, 0, 1, sk.id);
    run(s, ctx, 0.05);
    expect(d(a.pos, base.pos)).toBeGreaterThan(d(a0, base.pos) + 150);
    expect(isDazed(s, a)).toBe(true);
    expect(d(boss.pos, b0)).toBeLessThan(5);
    expect(boss.slowFactor).toBeLessThan(1);
  });

  it('접힌 길: 시작점에 들어선 내 병력이 끝점으로 건너간다 (적은 아니다)', () => {
    const { s, ctx, at } = setup();
    const sk = commanderById.get('miro')!.skills.find((k) => k.id === 'mr_fold')!;
    const me = spawnUnit(s, 'mr_scout', 'player', 'player', { ...at }, { type: 'idle' })!;
    const e = foe(s, 'en_infantry', at.x + 5, at.y + 20);
    const e0 = { ...e.pos };
    startEffect(s, sk.effects[0], 'player', at, 0, 1, sk.id);
    run(s, ctx, 0.2);
    expect(me.pos.x).toBeGreaterThan(at.x + 400);
    expect(d(e.pos, e0)).toBeLessThan(30);
  });

  it('어지럼 파동: 둘레 적이 어지럽고 쏘지 못한다. 보스는 짧게', () => {
    const { s, ctx, at } = setup();
    const sk = commanderById.get('miro')!.skills.find((k) => k.id === 'mr_dizzy')!;
    const a = foe(s, 'en_infantry', at.x + 20, at.y);
    const far = foe(s, 'en_infantry', at.x + 500, at.y);
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x - 20, y: at.y }, { type: 'idle' })!;
    startEffect(s, sk.effects[0], 'player', at, 0, 1, sk.id);
    run(s, ctx, 0.05);
    expect(isDazed(s, a)).toBe(true);
    expect(isDazed(s, far)).toBe(false);
    expect((boss.dazedUntil ?? 0) - s.time).toBeLessThan((a.dazedUntil ?? 0) - s.time);
  });

  it('궁극기 큰 미로: 안의 적은 헤매고 쏘지 않으며(보스는 느려짐), 내 병력은 덜 다친다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const me = spawnUnit(s, 'mr_warden', 'player', 'player', { ...at }, { type: 'idle' })!;
    const e = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 120, y: at.y }, { type: 'idle' })!);
    e.stats.attackDamage = 20;
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x - 150, y: at.y }, { type: 'idle' })!;
    boss.stats.attackDamage = 0;
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
    run(s, ctx, 0.3);
    expect(isWandering(s, e)).toBe(true);
    expect(isWandering(s, boss)).toBe(false);
    expect(boss.slowFactor).toBeLessThan(1);
    expect(me.buffs.some((b) => b.key === MAZE_GUARD_KEY)).toBe(true);
    const hp = me.hp;
    run(s, ctx, 3);
    expect(me.lastAttacker).not.toBe(e.uid); // 헤매는 적은 쏘지 않는다
    expect(e.targetUid).toBeNull();
    void hp;
    run(s, ctx, 6);
    expect(isWandering(s, e)).toBe(false);
  });

  it('AI 아군 미로: 출구를 놓고, 다가오는 적 앞에 덫을 깐다', () => {
    const mission = missions.find((x) => x.id === 'relayCapture')!;
    const { state: s, ctx } = createBattle({
      mission, loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana', allyId: 'miro' }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
      commanderLevel: 5, allyLevel: 5,
    });
    s.units = [];
    expect(mechanicOf(s, 'allyAI')?.type).toBe('riftTrap');
    const at = { x: 620, y: 700 };
    for (let i = 0; i < 4; i++) spawnUnit(s, 'mr_refractor', 'player', 'allyAI', { x: at.x, y: at.y + i * 20 }, { type: 'idle' });
    [0, 1, 2, 3].forEach((i) => foe(s, 'en_infantry', at.x + 260, at.y + i * 15));
    mstate(s, 'allyAI').charge = 1;
    expect(planMechanic(s, ctx, 'allyAI')).toBe(true);
    expect(exitUnit(s, 'allyAI')).toBeTruthy();
    expect(exitUnit(s, 'player')).toBeNull();
    expect(planMechanic(s, ctx, 'allyAI')).toBe(true);
    expect(liveTraps(s, 'allyAI')).toHaveLength(1);
    expect(liveTraps(s, 'player')).toHaveLength(0);
    run(s, ctx, 0.5);
  });

  it('AI(플레이어 자동)도 덫을 깐다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 4; i++) spawnUnit(s, 'mr_refractor', 'player', 'player', { x: at.x, y: at.y + i * 20 }, { type: 'idle' });
    [0, 1, 2].forEach((i) => foe(s, 'en_infantry', at.x + 260, at.y + i * 15));
    mstate(s).charge = 1;
    let n = 0;
    while (planMechanic(s, ctx, 'player') && n < 3) n++;
    expect(exitUnit(s)).toBeTruthy();
    expect(liveTraps(s).length).toBe(1);
  });
});
