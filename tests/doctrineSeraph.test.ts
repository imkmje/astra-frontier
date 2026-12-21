/* 세라프 교리 — 교대 비행 · 후방 타격 · 드론 사출. 교리가 없으면 제공권·급유선 그대로 */
import { describe, it, expect } from 'vitest';
import { armyCount, commandProduce, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { LAUNCHERS, LAUNCH_LIFE, RELAY_KEY, REAR_BONUS, relaying, srDoctrine } from '../src/engine/seraphDoc';
import { missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'seraph', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.auto.produceSet = []; s.auto.skillSet = [];
  step(s, ctx);
  s.units = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 700, y: base.pos.y };
  return { s, ctx, at, base: base.pos };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const still = [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }, { stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }];
const foe = (s: BattleState, id: string, x: number, y: number, hp = 50000) => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, ...still]);
  u.hp = u.stats.maxHp; return u;
};

describe('세라프 교리', () => {
  it('교리 없음: 제공권(비행 병력 빨라짐) 그대로, 다쳐도 돌아가지 않고, 말벌 드론을 만들 수 있다', () => {
    const { s, ctx, at } = setup();
    expect(srDoctrine(s)).toBeNull();
    expect(s.buildable).toContain('srp_wasp');
    const w = spawnUnit(s, 'srp_wasp', 'player', 'player', { ...at })!;
    expect(w.stats.moveSpeed).toBeCloseTo(95 * 1.1, 0);
    w.hp = w.stats.maxHp * 0.2;
    run(s, ctx, 1);
    expect(relaying(w)).toBe(false);
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('sr_docAce', 10);
    expect(srDoctrine(s)).toBeNull();
    expect(s.buildable).toContain('srp_wasp');
  });

  it('교대 비행: 크게 다치면 기지로 돌아가 고친 뒤 편대로 되돌아간다. 하늘정원은 빠지지 않는다', () => {
    const { s, ctx, at, base } = setup('sr_docCarrier');
    expect(srDoctrine(s)).toBe('relay');
    const g = spawnUnit(s, 'srp_gunship', 'player', 'player', { ...at })!;
    const mate = spawnUnit(s, 'srp_gunship', 'player', 'player', { x: at.x, y: at.y + 40 })!;
    const c = spawnUnit(s, 'srp_carrier', 'player', 'player', { x: at.x, y: at.y - 60 })!;
    expect(g.stats.moveSpeed).toBeCloseTo(70, 0); // 제공권 없음
    g.hp = g.stats.maxHp * 0.3;
    c.hp = c.stats.maxHp * 0.1;
    run(s, ctx, 0.5);
    expect(relaying(g)).toBe(true);
    expect(relaying(c)).toBe(false);
    expect(g.order.type).toBe('move');
    expect(g.stats.moveSpeed).toBeCloseTo(70 * 1.5, 0);
    // 다른 명령을 받아도 돌아간다
    g.order = { type: 'attackMove', pos: { ...at } };
    run(s, ctx, 0.5);
    expect(g.order.type).toBe('move');
    let t = 0, home = Infinity;
    while (relaying(g) && t < 40) { run(s, ctx, 0.25); t += 0.25; home = Math.min(home, Math.hypot(g.pos.x - base.x, g.pos.y - base.y)); }
    expect(home).toBeLessThan(400);
    expect(g.hp).toBeGreaterThan(g.stats.maxHp * 0.9);
    expect(relaying(g)).toBe(false);
    expect(g.buffs.some((b) => b.key === RELAY_KEY)).toBe(false);
    expect(g.order.type).toBe('attackMove');
    expect(mate.hp).toBeGreaterThan(0);
  });

  it('후방 타격: 앞의 적보다 사거리 긴 적을 먼저 노리고, 그 적에게 더 세게 친다', () => {
    const { s, ctx, at } = setup('sr_docCombined');
    const g = spawnUnit(s, 'srp_gunship', 'player', 'player', { ...at }, { type: 'attackMove', pos: { x: at.x + 600, y: at.y } })!;
    const front = foe(s, 'en_infantry', at.x + 120, at.y);
    const back = foe(s, 'en_artillery', at.x + 320, at.y + 30);
    run(s, ctx, 0.5);
    expect(g.targetUid).toBe(back.uid);
    // 피해: 같은 공격을 앞의 적·뒤의 적에게
    const h0 = back.hp, f0 = front.hp;
    damageUnit(s, ctx, back, 100, g.uid);
    damageUnit(s, ctx, front, 100, g.uid);
    expect((h0 - back.hp) / (f0 - front.hp)).toBeCloseTo(1 + REAR_BONUS, 1);
    // 받는 피해 +10%
    expect(g.stats.damageTaken).toBeCloseTo(1.1, 2);
  });

  it('후방 타격이 없으면 가까운 적부터', () => {
    const { s, ctx, at } = setup();
    const g = spawnUnit(s, 'srp_gunship', 'player', 'player', { ...at }, { type: 'attackMove', pos: { x: at.x + 600, y: at.y } })!;
    const front = foe(s, 'en_infantry', at.x + 120, at.y);
    foe(s, 'en_artillery', at.x + 320, at.y + 30);
    run(s, ctx, 0.5);
    expect(g.targetUid).toBe(front.uid);
  });

  it('드론 사출: 말벌 드론은 만들 수 없고, 하늘정원·강습 건십이 내보낸다 (기체마다 상한)', () => {
    const { s, ctx, at } = setup('sr_docAce');
    expect(s.buildable).not.toContain('srp_wasp');
    s.resources.alloy = 9999;
    expect(commandProduce(s, 'srp_wasp').ok).toBe(false);
    const wasps = () => s.units.filter((u) => u.defId === 'srp_wasp' && u.hp > 0);
    run(s, ctx, 10);
    expect(wasps()).toHaveLength(0); // 내보낼 기체가 없으면 아무것도
    const c = spawnUnit(s, 'srp_carrier', 'player', 'player', { ...at })!;
    const g = spawnUnit(s, 'srp_gunship', 'player', 'player', { x: at.x, y: at.y + 120 })!;
    run(s, ctx, 1.2);
    const first = wasps();
    expect(first).toHaveLength(LAUNCHERS.srp_carrier.n + LAUNCHERS.srp_gunship.n);
    expect(first.filter((w) => w.parentUid === c.uid)).toHaveLength(2);
    for (const w of first) expect(w.expireAt).toBeCloseTo(s.time + LAUNCH_LIFE, 0);
    expect(armyCount(s)).toBe(2); // 사출 드론은 병력 상한에 들지 않는다
    run(s, ctx, 36);
    expect(wasps().filter((w) => w.parentUid === c.uid)).toHaveLength(LAUNCHERS.srp_carrier.max);
    expect(wasps().filter((w) => w.parentUid === g.uid)).toHaveLength(LAUNCHERS.srp_gunship.max);
    run(s, ctx, LAUNCH_LIFE);
    expect(wasps().filter((w) => w.parentUid === c.uid).length).toBeLessThanOrEqual(LAUNCHERS.srp_carrier.max);
    expect(s.srStats?.launched).toBeGreaterThan(LAUNCHERS.srp_carrier.max + LAUNCHERS.srp_gunship.max);
  });
});
