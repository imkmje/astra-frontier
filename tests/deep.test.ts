/* 5.5: 심층족 · 잠복 · 오드라 지하 갱도 · 크쉬르 매복 · 우르샤 심연 촉수 · 궁극기 셋 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { damageUnit } from '../src/engine/combat';
import { ambushStrike, liveMouths, tunnelPos } from '../src/engine/deep';
import { missions, commanders } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

function setup(id: string, level = 10) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: id, deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const foes = (s: BattleState) => s.units.filter((u) => u.side === 'enemy' && u.hp > 0);

describe('심층족 (5.5)', () => {
  it('세 사령관이 심층 기원이고 병력이 넷씩, 모두 생체', () => {
    for (const id of ['odra', 'kshir', 'ursha']) {
      const c = commanders.find((x) => x.id === id)!;
      expect(c.origin).toBe('심층');
      expect(c.units).toHaveLength(4);
      for (const d of c.units) expect(d.tags).toContain('bio');
    }
    expect(mechanicOf(setup('odra').s)?.type).toBe('burrowNet');
    expect(mechanicOf(setup('kshir').s)?.type).toBe('ambushMark');
    expect(mechanicOf(setup('ursha').s)?.type).toBe('tentacle');
  });

  it('잠복: 2초 넘게 멈춘 심층 병력은 땅에 숨고(가려짐), 첫 공격이 세지고 다시 드러난다', () => {
    const { s, ctx, at } = setup('kshir');
    const u = spawnUnit(s, 'ksh_jaw', 'player', 'player', { ...at }, { type: 'idle' })!;
    expect(u.stats.burrow ?? 0).toBeGreaterThan(0);
    run(s, ctx, 3);
    expect(u.burrowed).toBe(true);
    expect((u.veiledUntil ?? 0)).toBeGreaterThan(s.time);
    // 적이 다가오면 친다: 잠복 첫 공격 후 드러남
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 40, y: at.y }, { type: 'idle' })!;
    e.stats.maxHp = e.hp = 5000;
    run(s, ctx, 2);
    expect(e.hp).toBeLessThan(5000);
    expect(u.burrowed).toBeFalsy();
  });

  it('잠복 첫 공격 배율: 숨어 있을 때만 1 + 잠복 값, 쏘고 나면 1.2초 동안 다시 못 숨는다', () => {
    const { s, ctx, at } = setup('kshir');
    const u = spawnUnit(s, 'ksh_jaw', 'player', 'player', { ...at }, { type: 'idle' })!;
    expect(ambushStrike(s, u)).toBeNull();
    run(s, ctx, 3);
    expect(u.burrowed).toBe(true);
    const r = ambushStrike(s, u)!;
    expect(r.mul).toBeCloseTo(1 + (u.stats.burrow ?? 0), 5);
    expect(r.mul).toBeGreaterThan(1.2);
    expect(u.burrowed).toBeFalsy();
    run(s, ctx, 1);
    expect(u.burrowed).toBeFalsy();
  });

  it('지하 갱도: 입구를 파고(최대 수 넘으면 오래된 것이 무너짐), 먼 입구 사이를 땅속으로 옮겨 간다', () => {
    const { s, ctx, at } = setup('odra');
    const m = mechanicOf(s)!;
    if (m.type !== 'burrowNet') throw new Error('mech');
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(liveMouths(s)).toHaveLength(1);
    const far = { x: at.x, y: at.y + 500 };
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, { x: at.x, y: at.y + 250 }).ok).toBe(true);
    // 두 입구 거리를 늘려 시험: 둘째 입구를 멀리 옮긴다
    const mouths = liveMouths(s);
    mouths[1].pos = { ...far };
    const w = spawnUnit(s, 'odr_worm', 'player', 'player', { x: at.x + 20, y: at.y }, { type: 'move', pos: { x: far.x + 20, y: far.y } } as never)!;
    const walk = w.stats.moveSpeed;
    run(s, ctx, m.travel + 1);
    const d = Math.hypot(w.pos.x - far.x, w.pos.y - far.y);
    // 걸어서는 (travel+1)초에 walk*(travel+1) 밖에 못 간다: 땅속으로 갔으면 먼 입구 가까이에 있다
    expect(500 - walk * (m.travel + 1)).toBeGreaterThan(150);
    expect(d).toBeLessThan(150);
    for (let i = 0; i < m.maxMouths + 1; i++) { s.mechanic.charge = 1; useMechanicAt(s, ctx, { x: at.x + 60 * i, y: at.y - 200 }); }
    expect(liveMouths(s).length).toBeLessThanOrEqual(m.maxMouths);
  });

  it('(5.12) 지하 갱도: 새 병력은 입구로 나오지만, 진지 둘레에 적이 있으면 진지 앞으로 나와 둥지를 지킨다', () => {
    const { s, ctx, at } = setup('odra');
    const far = { x: at.x + 700, y: at.y };
    spawnUnit(s, 'odr_digger', 'player', 'player', { x: far.x + 60, y: far.y }, { type: 'idle' });
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, far).ok).toBe(true);
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!.pos;
    const made = () => s.units.filter((u) => u.defId === 'odr_worm' && u.controller === 'player');
    s.productionQueue.push({ unitId: 'odr_worm', timeLeft: 0.01 });
    run(s, ctx, 0.2);
    expect(made()).toHaveLength(1);
    expect(Math.hypot(made()[0].pos.x - far.x, made()[0].pos.y - far.y)).toBeLessThan(120); // 입구로
    const foe = spawnUnit(s, 'cd_worm', 'enemy', 'enemyAI', { x: base.x + 300, y: base.y }, { type: 'idle' })!;
    foe.cooldown = 1e9;
    s.productionQueue.push({ unitId: 'odr_worm', timeLeft: 0.01 });
    run(s, ctx, 0.2);
    expect(made()).toHaveLength(2);
    const home = made()[1];
    expect(Math.hypot(home.pos.x - base.x, home.pos.y - base.y)).toBeLessThan(250); // 진지 앞으로
  });

  it('매복 표식: 구역 안 내 병력이 바로 숨고, 처음 치는 적을 기절시킨다', () => {
    const { s, ctx, at } = setup('kshir');
    const m = mechanicOf(s)!;
    if (m.type !== 'ambushMark') throw new Error('mech');
    const us = [0, 1, 2].map((i) => spawnUnit(s, 'ksh_jaw', 'player', 'player', { x: at.x + i * 20, y: at.y }, { type: 'idle' })!);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(us.every((u) => u.burrowed && u.ambush)).toBe(true);
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 50, y: at.y }, { type: 'idle' })!;
    e.stats.maxHp = e.hp = 5000;
    for (let i = 0; i < 60 && e.hp === 5000; i++) step(s, ctx);
    expect(e.hp).toBeLessThan(5000);
    expect(e.slowFactor).toBe(0);
    expect(e.slowUntil).toBeGreaterThan(s.time + 0.5);
  });

  it('심연 촉수: 가장 큰 적 곁에 촉수를 솟게 하고 그 적을 묶는다', () => {
    const { s, ctx, at } = setup('ursha');
    spawnUnit(s, 'urs_tendril', 'player', 'player', { ...at }, { type: 'idle' });
    const p = { x: at.x + 150, y: at.y };
    const small = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', p, { type: 'idle' })!;
    const big = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: p.x + 30, y: p.y }, { type: 'idle' })!;
    big.stats.maxHp = big.hp = 3000; small.stats.maxHp = small.hp = 200;
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, p).ok).toBe(true);
    expect(s.units.some((u) => u.defId === 'urs_tentacle' && u.hp > 0)).toBe(true);
    expect(big.slowFactor).toBe(0);
    expect(big.slowUntil).toBeGreaterThan(s.time + 1);
  });

  it('AI 규칙도 세 장치를 쓴다', () => {
    for (const [id, unit] of [['odra', 'odr_worm'], ['kshir', 'ksh_jaw'], ['ursha', 'urs_tendril']] as const) {
      const { s, ctx, at } = setup(id);
      for (let i = 0; i < 5; i++) spawnUnit(s, unit, 'player', 'player', { x: at.x + (i % 3) * 20, y: at.y + Math.floor(i / 3) * 20 }, { type: 'idle' });
      const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + (id === 'kshir' ? 400 : 150), y: at.y }, { type: 'idle' })!;
      e.stats.maxHp = e.hp = 3000;
      s.mechanic.charge = 1;
      expect(planMechanic(s, ctx, 'player'), id).toBe(true);
    }
  });

  it('궁극기: 지반 붕락은 오래 가는 큰 입구, 혈흔 추적은 표식 사냥, 심연의 손아귀는 촉수 여럿', () => {
    {
      const { s, ctx, at } = setup('odra', ULT_UNLOCK);
      const w = spawnUnit(s, 'odr_worm', 'player', 'player', { x: at.x - 900, y: at.y }, { type: 'idle' })!;
      s.ult!.player!.charge = 1;
      const goal = { x: at.x + 200, y: at.y };
      expect(castUlt(s, ctx, 'player', goal).ok).toBe(true);
      run(s, ctx, 0.1);
      expect(liveMouths(s).length).toBeGreaterThanOrEqual(1);
      // 5.6 땅속 이동: 들어간 자리·시각을 적어 두고, 흙더미는 들어간 자리에서 나올 자리로 옮겨 간다. 먼 병력은 늦게 닿는다
      const tt = w.tunnelTo!;
      expect(tt.fx).toBeCloseTo(at.x - 900, 0);
      expect(tt.at - s.time).toBeGreaterThan(1);
      const p0 = tunnelPos(w, tt.t0!)!, p1 = tunnelPos(w, (tt.t0! + tt.at) / 2)!, p2 = tunnelPos(w, tt.at)!;
      expect(p0.x).toBeCloseTo(tt.fx!, 0);
      expect(p1.x).toBeGreaterThan(p0.x);
      expect(p2.x).toBeCloseTo(tt.x, 0);
      run(s, ctx, 3);
      expect(w.tunnelTo).toBeUndefined();
      expect(w.emergedAt).toBeGreaterThan(0);
      expect(Math.hypot(w.pos.x - goal.x, w.pos.y - goal.y)).toBeLessThan(300);
      run(s, ctx, 4); // 나온 뒤 옛 자리로 걸어 돌아가지 않는다
      expect(Math.hypot(w.pos.x - goal.x, w.pos.y - goal.y)).toBeLessThan(300);
    }
    {
      // 5.6 혈흔 추적: 표식 붙은 적은 느려지고, 크쉬르 병력은 더 세게 치며, 잡으면 곧바로 다시 숨는다
      const { s, ctx, at } = setup('kshir', ULT_UNLOCK);
      const p = { x: at.x + 300, y: at.y };
      const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', p, { type: 'idle' })!;
      const far = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: p.x + 900, y: p.y }, { type: 'idle' })!;
      s.ult!.player!.charge = 1;
      expect(castUlt(s, ctx, 'player', p).ok).toBe(true);
      run(s, ctx, 0.2);
      expect(e.blood && e.blood.until > s.time).toBe(true);
      expect(far.blood).toBeUndefined();
      expect(s.time < e.slowUntil && e.slowFactor <= 0.71).toBe(true);
      // 피해: 크쉬르 병력이 표식 붙은 적을 치면 1.6배
      const hunter = spawnUnit(s, 'ksh_jaw', 'player', 'player', { x: p.x - 400, y: p.y }, { type: 'idle' })!;
      e.stats.maxHp = e.hp = 10000; far.stats.maxHp = far.hp = 10000;
      e.stats.armor = 0; far.stats.armor = 0;
      damageUnit(s, ctx, e, 100, hunter.uid);
      damageUnit(s, ctx, far, 100, hunter.uid);
      expect(10000 - e.hp).toBeCloseTo((10000 - far.hp) * 1.6, 0);
      // 잡으면: 그 자리에서 곧바로 땅속으로
      e.hp = 1;
      damageUnit(s, ctx, e, 50, hunter.uid);
      expect(e.hp).toBeLessThanOrEqual(0);
      expect(hunter.burrowed).toBe(true);
      // 표식은 15초 뒤 풀린다
      run(s, ctx, 16);
      expect(far.blood).toBeUndefined();
    }
    {
      const { s, ctx, at } = setup('ursha', ULT_UNLOCK);
      spawnUnit(s, 'urs_tendril', 'player', 'player', { ...at }, { type: 'idle' });
      const p = { x: at.x + 250, y: at.y };
      for (let i = 0; i < 4; i++) { const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: p.x + i * 30, y: p.y }, { type: 'idle' })!; e.stats.maxHp = e.hp = 3000; }
      s.ult!.player!.charge = 1;
      expect(castUlt(s, ctx, 'player', p).ok).toBe(true);
      run(s, ctx, 0.5);
      expect(s.units.filter((u) => u.defId === 'urs_tentacle' && u.hp > 0).length).toBeGreaterThanOrEqual(3);
      expect(foes(s).every((e) => e.hp > 0)).toBe(true);
    }
  });
});
