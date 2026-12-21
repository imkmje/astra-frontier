/* 테레스 교리 — 말뚝 울타리 · 사냥감 몰이 · 짐승 굴. 교리가 없으면 굴 사냥법과 평범한 말뚝 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { focusMul } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { isStaked, liveStakes } from '../src/engine/stake';
import { DEN_RESPAWN, FENCE_GUARD, FENCE_MAX, FENCE_SLOW, PREY_TAKEN, trDoctrine } from '../src/engine/teresDoc';
import { commanderById, missions } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'teres', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#8fe0cf', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  step(s, ctx);
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const still = (s: BattleState, u: UnitState, hp?: number) => {
  keyedBuff(s, u, 'still', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }, ...(hp ? [{ stat: 'maxHp' as const, op: 'add' as const, value: hp - u.stats.maxHp }] : [])]);
  u.hp = u.stats.maxHp;
  return u;
};
const foe = (s: BattleState, x: number, y: number, hp = 5000, walk = false) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'attackDamage', op: 'mul', value: -1 }, ...(walk ? [] : [{ stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }])]);
  u.hp = u.stats.maxHp;
  return u;
};
const mine = (s: BattleState, id: string, x: number, y: number) => spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
const stake = (s: BattleState, ctx: Ctx, p: { x: number; y: number }) => { mstate(s).charge = 1; return useMechanicAt(s, ctx, p).ok; };

describe('테레스 교리', () => {
  it('교리 없음: 굴 사냥법(병력 사거리 +8%), 말뚝 둘레 적은 더 아프게 맞고, 말뚝은 3개까지', () => {
    const { s, ctx, at } = setup();
    expect(trDoctrine(s)).toBeNull();
    const sl = mine(s, 'tr_slinger', at.x - 100, at.y);
    const base = commanderById.get('teres')!.units.find((u) => u.id === 'tr_slinger')!.stats.attackRange;
    expect(sl.stats.attackRange).toBeGreaterThan(base * 1.07);
    still(s, sl);
    const e = foe(s, at.x + 40, at.y);
    expect(stake(s, ctx, at)).toBe(true);
    run(s, ctx, 0.2);
    expect(isStaked(s, e)).toBe(true);
    expect(e.stakeVuln).toBeCloseTo(0.2);
    for (let i = 1; i <= 3; i++) { expect(stake(s, ctx, { x: at.x, y: at.y + i * 60 })).toBe(true); }
    expect(liveStakes(s).length).toBe(3);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    expect(trDoctrine(setup('tr_docPack', 14).s)).toBeNull();
    expect(trDoctrine(setup('tr_docPack', 15).s)).toBe('den');
  });

  it('말뚝 울타리: 말뚝 4개, 적은 더 아프게 맞지 않고 느려지며, 내 병력은 받는 피해가 준다', () => {
    const { s, ctx, at } = setup('tr_docBurrow');
    expect(trDoctrine(s)).toBe('fence');
    const sl = still(s, mine(s, 'tr_slinger', at.x - 30, at.y));
    const plain = mine(setup().s, 'tr_slinger', 0, 0);
    expect(plain.stats.attackRange / sl.stats.attackRange).toBeCloseTo(1.08, 3);
    const e = foe(s, at.x + 300, at.y, 5000, true);
    e.order = { type: 'move', pos: { x: at.x - 400, y: at.y } };
    const taken0 = sl.stats.damageTaken ?? 1;
    expect(stake(s, ctx, at)).toBe(true);
    run(s, ctx, 0.5);
    expect(sl.stats.damageTaken ?? 1).toBeCloseTo(taken0 * (1 - FENCE_GUARD), 3);
    // 걸어 들어온 적은 느려진다
    let slowed = false;
    for (let i = 0; i < 300 && !slowed; i++) { step(s, ctx); if (s.time < e.slowUntil && Math.abs(e.slowFactor - (1 - FENCE_SLOW)) < 1e-6) slowed = true; }
    expect(slowed).toBe(true);
    expect(e.stakeVuln ?? 0).toBe(0);
    for (let i = 1; i <= 4; i++) stake(s, ctx, { x: at.x - 60, y: at.y + i * 50 });
    expect(liveStakes(s).length).toBe(FENCE_MAX);
  });

  it('사냥감 몰이: 두 번 맞힌 적이 사냥감이 되어 병력이 몰려가고, 쓰러지면 집중이 이어진다', () => {
    const { s, ctx, at } = setup('tr_docSilence');
    expect(trDoctrine(s)).toBe('prey');
    const h = mine(s, 'tr_hero', at.x - 200, at.y);
    keyedBuff(s, h, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }]);
    const prey = foe(s, at.x + 40, at.y, 30000);
    const sl = mine(s, 'tr_slinger', at.x + 40, at.y + 260);
    keyedBuff(s, sl, 'still', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]);
    const decoy = foe(s, at.x + 40, at.y + 330, 9000); // 병력 바로 곁의 다른 적
    run(s, ctx, 0.5);
    h.targetUid = prey.uid;
    let ok = false;
    for (let i = 0; i < 30 * 6 && !ok; i++) { step(s, ctx); ok = mstate(s).trPrey === prey.uid; }
    expect(ok).toBe(true);
    run(s, ctx, 0.5);
    expect(sl.targetUid).toBe(prey.uid);
    expect(decoy.hp).toBe(decoy.stats.maxHp);
    expect(prey.stats.damageTaken ?? 1).toBeCloseTo(1 + PREY_TAKEN, 3);
    // 쓰러지면 집중을 넘긴다
    h.focusHits = 4;
    prey.hp = 0;
    step(s, ctx);
    expect(h.trCarry).toBe(4);
    const pj = commanderById.get('teres')!.hero!.unit.projectile;
    expect(focusMul(h, decoy, pj)).toBeCloseTo(1.4, 5);
    expect(focusMul(h, decoy, pj)).toBeCloseTo(1.5, 5);
  });

  it('사냥감 몰이가 아니면 쓰러진 적의 집중은 넘어가지 않는다', () => {
    const { s, ctx, at } = setup();
    const h = still(s, mine(s, 'tr_hero', at.x - 200, at.y));
    const a = foe(s, at.x, at.y, 3000);
    h.focusUid = a.uid; h.focusHits = 4; a.hp = 0;
    step(s, ctx);
    expect(h.trCarry).toBeUndefined();
  });

  it('짐승 굴: 말뚝마다 사냥짐승이 나와 곁을 지키고, 쓰러지면 다시, 말뚝이 무너지면 함께 돌아간다', () => {
    const { s, ctx, at } = setup('tr_docPack');
    still(s, mine(s, 'tr_slinger', at.x - 60, at.y));
    const e = foe(s, at.x + 40, at.y);
    expect(stake(s, ctx, at)).toBe(true);
    run(s, ctx, 0.3);
    expect(e.stakeVuln ?? 0).toBe(0);
    const beasts = () => s.units.filter((u) => u.hp > 0 && u.defId === 'tr_beast' && u.trDen !== undefined);
    expect(beasts().length).toBe(1);
    const b = beasts()[0];
    // 다른 명령을 받아도 말뚝 곁으로
    b.order = { type: 'move', pos: { x: at.x - 900, y: at.y } };
    run(s, ctx, 3);
    expect(Math.hypot(b.pos.x - at.x, b.pos.y - at.y)).toBeLessThan(260);
    b.hp = 0;
    run(s, ctx, DEN_RESPAWN - 2);
    expect(beasts().length).toBe(0);
    run(s, ctx, 3);
    expect(beasts().length).toBe(1);
    // 말뚝이 무너지면 짐승도 돌아간다
    liveStakes(s)[0].hp = 0;
    run(s, ctx, 0.5);
    expect(beasts().length).toBe(0);
  });
});
