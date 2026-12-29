/* 5.16: 미로 (위상 · 틈 장난꾼) — 틈 덫 · 출구 · 되돌리기 · 접힌 길 · 어지럼 파동 · (5.21) 궁극기 접힌 저편 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { updateCapture } from '../src/engine/objectives';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicOf, mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, aiUlt, castUlt } from '../src/engine/ultimate';
import { damageUnit, findNearestEnemy } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { BANISH_REND_KEY, banishedFoes, exitPos, exitUnit, heldFoes, isDazed, liveTraps } from '../src/engine/rift';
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
  it('(5.195.1) 덫은 자리를 지키지 못한다: 적 하나가 지점을 빼앗고 떠나며, 덫만으로는 지점을 얻지 못한다', () => {
    const { s, ctx } = setup();
    const p = ctx.mission.map.points.find((x) => x.kind === 'relay' || x.kind === 'alloyNode' || x.kind === 'etherNode')!;
    const st = s.points[p.id]; st.owner = 'player'; st.captureProgress = 1;
    const trap = spawnUnit(s, 'mr_trap', 'player', 'player', { ...p.pos }, { type: 'idle' })!;
    const e = spawnUnit(s, 'en_swarmDrone', 'enemy', 'enemyAI', { x: p.pos.x + 20, y: p.pos.y }, { type: 'advance', pointId: p.id })!;
    for (let i = 0; i < 900; i++) updateCapture(s, ctx, 1 / 30);
    expect(st.owner).toBe('enemy');
    s.units = [trap]; e.hp = 0; st.owner = null; st.captureProgress = 0;
    for (let i = 0; i < 900; i++) updateCapture(s, ctx, 1 / 30);
    expect(st.owner).toBeNull();
  });

  it('데이터: 위상 기원, 틈 덫 장치, 병력 셋, 궁극기 접힌 저편, 순서 37', () => {
    const c = commanderById.get('miro')!;
    expect(c.origin).toBe('위상');
    expect(c.title).toBe('틈 장난꾼');
    expect(c.order).toBe(37);
    expect(c.hero).toBeUndefined();
    expect(c.mechanic?.type).toBe('riftTrap');
    expect(c.units.map((u) => u.id)).toEqual(['mr_scout', 'mr_refractor', 'mr_warden']);
    expect(c.ultimate?.name).toBe('접힌 저편');
    expect(c.ultimate?.effects[0]?.kind).toBe('banish');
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

  const ultOf = () => { const e = commanderById.get('miro')!.ultimate!.effects[0]; if (e.kind !== 'banish') throw new Error('ult'); return e; };
  const castAt = (s: BattleState, ctx: Parameters<typeof step>[1], p: { x: number; y: number }) => { s.ult!.player!.charge = 1; expect(castUlt(s, ctx, 'player', p).ok).toBe(true); };

  it('궁극기 접힌 저편: 둘레의 적을 가까운 순으로 20기까지 보낸다. 보내진 적은 맞지도 쏘지도 노려지지도 않는다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const E = ultOf();
    expect(E.max).toBe(20);
    const me = spawnUnit(s, 'mr_refractor', 'player', 'player', { x: at.x - 360, y: at.y }, { type: 'idle' })!;
    // 25기를 가운데에서 점점 멀어지게 (모두 반지름 안)
    const foes = Array.from({ length: 25 }, (_, i) => foe(s, 'en_infantry', at.x + Math.cos(i * 2.4) * (20 + i * 8), at.y + Math.sin(i * 2.4) * (20 + i * 8)));
    const out = foe(s, 'en_infantry', at.x + E.radius + 80, at.y);
    castAt(s, ctx, at);
    run(s, ctx, 0.05);
    const gone = foes.filter((f) => f.riftHeld?.banish);
    expect(gone).toHaveLength(20);
    expect(foes.slice(0, 20).every((f) => f.riftHeld?.banish)).toBe(true); // 가까운 20기
    expect(foes.slice(20).some((f) => f.riftHeld)).toBe(false);
    expect(out.riftHeld).toBeUndefined();
    expect(banishedFoes(s)).toHaveLength(20);
    expect(heldFoes(s)).toHaveLength(0); // 덫이 삼킨 적과 따로 센다
    expect(mstate(s).banished).toBe(20);
    // 맞지 않고, 노려지지 않는다
    const g = gone[0]; const hp = g.hp; damageUnit(s, ctx, g, 999, me.uid); expect(g.hp).toBe(hp);
    for (const f of foes.slice(20)) f.hp = 0;
    out.hp = 0;
    expect(findNearestEnemy(s, me, 5000)).toBeNull();
    // 죽은 것으로 치지 않는다
    expect(gone.every((f) => f.hp > 0)).toBe(true);
  });

  it('6초 뒤 돌아오며 최대 체력의 45%를 잃고 1.5초 어지럽다. 출구가 없으면 제자리로', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const E = ultOf();
    const e = foe(s, 'en_infantry', at.x + 60, at.y + 30);
    const p0 = { ...e.pos };
    castAt(s, ctx, at);
    run(s, ctx, 0.05);
    expect(e.riftHeld?.banish).toBeTruthy();
    run(s, ctx, E.duration - 0.3);
    expect(e.riftHeld?.banish).toBeTruthy(); // 아직
    run(s, ctx, 0.4);
    expect(e.riftHeld).toBeUndefined();
    expect(exitUnit(s)).toBeNull();
    expect(d(e.pos, p0)).toBeLessThan(1);
    expect(e.hp).toBeCloseTo(e.stats.maxHp * (1 - E.hpLoss), 0);
    expect(isDazed(s, e)).toBe(true);
    expect((e.dazedUntil ?? 0) - s.time).toBeGreaterThan(1.2);
    expect(e.invulnUntil).toBeLessThanOrEqual(s.time);
    run(s, ctx, 1.6);
    expect(isDazed(s, e)).toBe(false);
  });

  it('남은 체력이 45% 이하인 적은 돌아오지 못하고 쓰러진다 (내 처치)', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const E = ultOf();
    const weak = foe(s, 'en_infantry', at.x + 40, at.y);
    const ok = foe(s, 'en_infantry', at.x - 40, at.y);
    weak.hp = weak.stats.maxHp * 0.3;
    ok.hp = ok.stats.maxHp * 0.5;
    castAt(s, ctx, at);
    const k0 = s.kills;
    run(s, ctx, E.duration + 0.2);
    expect(weak.hp).toBeLessThanOrEqual(0);
    expect(ok.hp).toBeCloseTo(ok.stats.maxHp * (0.5 - E.hpLoss), 0);
    expect(s.kills).toBe(k0 + 1);
  });

  it('출구가 놓여 있으면 출구로 돌아온다. 정해진 길을 따라가는 적은 늘 제자리로', () => {
    const base = missions.find((x) => x.id === 'relayCapture')!;
    const mission = { ...base, map: { ...base.map, paths: [{ id: 'run', points: ['spE', 'playerBase'] }] } } as MissionDef;
    const { s, ctx, at } = setup(ULT_UNLOCK, mission);
    spawnUnit(s, 'mr_scout', 'player', 'player', { ...at }, { type: 'idle' });
    mstate(s).riftExitMode = true;
    const ex = { x: at.x - 120, y: at.y + 60 };
    expect(useMechanicAt(s, ctx, ex).ok).toBe(true);
    const tgt = { x: at.x + 400, y: at.y };
    const e = foe(s, 'en_infantry', tgt.x + 30, tgt.y);
    const runner = tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: tgt.x - 30, y: tgt.y }, { type: 'followPath', pathId: 'run', index: 1 })!);
    const r0 = { ...runner.pos };
    castAt(s, ctx, tgt);
    run(s, ctx, 0.05);
    expect(e.riftHeld?.banish?.toExit).toBe(true);
    expect(runner.riftHeld?.banish?.toExit).toBe(false);
    run(s, ctx, ultOf().duration + 0.1);
    expect(e.riftHeld).toBeUndefined();
    expect(d(e.pos, ex)).toBeLessThan(60);
    expect(runner.riftHeld).toBeUndefined();
    expect(d(runner.pos, r0)).toBeLessThan(20);
    expect(runner.order.type).toBe('followPath');
  });

  it('보스·큰 적은 보내지 못하고 6초 동안 50% 느려지며 받는 피해 +20%', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const E = ultOf();
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x + 80, y: at.y }, { type: 'idle' })!;
    boss.stats.attackDamage = 0;
    const big = foe(s, 'en_crusher', at.x - 80, at.y);
    const taken0 = big.stats.damageTaken ?? 1;
    castAt(s, ctx, at);
    run(s, ctx, 0.05);
    for (const u of [boss, big]) {
      expect(u.riftHeld).toBeUndefined();
      expect(u.slowFactor).toBeCloseTo(1 - E.bossSlow, 5);
      expect(u.slowUntil - s.time).toBeGreaterThan(E.bossSec - 0.3);
      expect(u.buffs.some((b) => b.key === BANISH_REND_KEY)).toBe(true);
    }
    expect(big.stats.damageTaken ?? 1).toBeCloseTo(taken0 * (1 + E.bossTaken), 5);
    run(s, ctx, E.bossSec + 0.3);
    expect(big.buffs.some((b) => b.key === BANISH_REND_KEY && b.until > s.time)).toBe(false);
  });

  it('저장했다 불러와도(상태 JSON 그대로) 보내진 적은 제때 돌아온다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const e = foe(s, 'en_infantry', at.x + 50, at.y);
    const uid = e.uid;
    castAt(s, ctx, at);
    run(s, ctx, 2);
    const s2 = JSON.parse(JSON.stringify(s)) as BattleState;
    const e2 = s2.units.find((u) => u.uid === uid)!;
    expect(e2.riftHeld?.banish).toBeTruthy();
    run(s2, ctx, ultOf().duration - 2 + 0.2);
    expect(e2.riftHeld).toBeUndefined();
    expect(e2.hp).toBeCloseTo(e2.stats.maxHp * (1 - ultOf().hpLoss), 0);
  });

  it('전투가 끝나도 문제없다: 보내진 채로 남을 뿐', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    const e = foe(s, 'en_infantry', at.x + 50, at.y);
    castAt(s, ctx, at);
    run(s, ctx, 0.1);
    s.outcome = 'victory';
    for (let i = 0; i < 30 * 8; i++) step(s, ctx);
    expect(e.hp).toBeGreaterThan(0);
  });

  it('자동 궁극기(봇·AI 아군): 보낼 수 있는 적이 가장 많은 곳에 쓴다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    // 한쪽엔 작은 적 9기, 다른 쪽엔 큰 적 2기 + 작은 적 2기
    const many = Array.from({ length: 9 }, (_, i) => foe(s, 'en_infantry', at.x + 600 + (i % 3) * 20, at.y + Math.floor(i / 3) * 20));
    foe(s, 'en_crusher', at.x - 300, at.y); foe(s, 'en_crusher', at.x - 320, at.y + 30);
    foe(s, 'en_infantry', at.x - 300, at.y + 60); foe(s, 'en_infantry', at.x - 330, at.y + 60);
    s.ult!.player!.charge = 1;
    aiUlt(s, ctx, 'player');
    run(s, ctx, 0.05);
    expect(many.every((f) => f.riftHeld?.banish)).toBe(true);
    // 적이 적으면 아낀다
    const { s: t, ctx: tc, at: ta } = setup(ULT_UNLOCK);
    [0, 1, 2].forEach((i) => foe(t, 'en_infantry', ta.x + i * 20, ta.y));
    t.ult!.player!.charge = 1;
    aiUlt(t, tc, 'player');
    expect(t.ult!.player!.charge).toBe(1);
  });

  it('AI 아군 미로의 궁극기: 보내진 적은 AI 아군 출구로 돌아온다', () => {
    const mission = missions.find((x) => x.id === 'relayCapture')!;
    const { state: s, ctx } = createBattle({
      mission, loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana', allyId: 'miro' }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
      commanderLevel: 5, allyLevel: ULT_UNLOCK,
    });
    s.units = [];
    const at = { x: 620, y: 700 };
    spawnUnit(s, 'mr_refractor', 'player', 'allyAI', { ...at }, { type: 'idle' });
    mstate(s, 'allyAI').riftExitMode = true;
    const ex = { x: at.x - 80, y: at.y + 40 };
    expect(useMechanicAt(s, ctx, ex, 'allyAI').ok).toBe(true);
    const foes = Array.from({ length: 10 }, (_, i) => foe(s, 'en_infantry', at.x + 500 + (i % 4) * 20, at.y + Math.floor(i / 4) * 20));
    expect(s.ult?.allyAI).toBeTruthy();
    s.ult!.allyAI!.charge = 1;
    aiUlt(s, ctx, 'allyAI');
    run(s, ctx, 0.05);
    expect(foes.every((f) => f.riftHeld?.banish && f.riftHeld.who === 'allyAI')).toBe(true);
    run(s, ctx, 6.2);
    expect(foes.every((f) => !f.riftHeld && d(f.pos, ex) < 80)).toBe(true);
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
