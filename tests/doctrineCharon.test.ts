/* 카론 교리 — 망령 무리 · 넋 쏟기 · 꺼지지 않는 넋. 교리가 없으면 망자의 무게와 넋 거두기·영혼 수확 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { damageUnit } from '../src/engine/combat';
import { useMechanicAt } from '../src/engine/mechanics';
import { applySouls, heroState, heroUnit } from '../src/engine/hero';
import { HOST_LIFE, HOST_MAX, POUR_DAMAGE, UNDYING_CD, UNDYING_HEAL, chaDoctrine, hostWraiths } from '../src/engine/charonDoc';
import { missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

type Ctx = Parameters<typeof step>[1];
function setup(doctrineId?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'charon', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.auto.produceSet = []; s.auto.skillSet = [];
  step(s, ctx);
  const hero = heroUnit(s)!;
  s.units = s.units.filter((u) => u === hero);
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  hero.pos = { ...at };
  return { s, ctx, at, hero };
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
const foe = (s: BattleState, x: number, y: number, hp = 50000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp; return u;
};
/** 카론 곁에서 내 묶인 망자 하나가 쓰러진다 (잔향 파동) */
const loseThrall = (s: BattleState, ctx: Ctx, x: number, y: number) => {
  const t = spawnUnit(s, 'cha_thrall', 'player', 'player', { x, y }, { type: 'idle' })!;
  damageUnit(s, ctx, t, 99999, null, 99);
};

describe('카론 교리', () => {
  it('교리 없음: 잔향 파동마다 넋을 거두어 커지고, 쓰러지면 절반만 잃는다', () => {
    const { s, ctx, at, hero } = setup();
    expect(chaDoctrine(s)).toBeNull();
    const r0 = hero.radius, hp0 = hero.stats.maxHp;
    for (let i = 0; i < 4; i++) loseThrall(s, ctx, at.x + 60, at.y);
    expect(heroState(s)!.souls).toBe(4);
    expect(hero.radius).toBeGreaterThan(r0);
    expect(hero.stats.maxHp).toBeGreaterThan(hp0);
    expect(hostWraiths(s, 'player').length).toBe(0);
    damageUnit(s, ctx, hero, 1e6, null, 99);
    expect(hero.hp).toBeLessThanOrEqual(0);
    run(s, ctx, 0.1);
    expect(heroState(s)!.souls).toBe(2);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    const { s } = setup('cha_docToll', 12);
    expect(chaDoctrine(s)).toBeNull();
  });

  it('망령 무리: 커지지 않고, 파동 자리에서 망령이 일어나 잠시 싸운다 (한 번에 6기까지)', () => {
    const { s, ctx, at, hero } = setup('cha_docHost');
    expect(chaDoctrine(s)).toBe('host');
    const r0 = hero.radius, hp0 = hero.stats.maxHp;
    loseThrall(s, ctx, at.x + 60, at.y);
    expect(heroState(s)!.souls ?? 0).toBe(0);
    expect(hero.radius).toBe(r0);
    expect(hero.stats.maxHp).toBe(hp0);
    const w = hostWraiths(s, 'player');
    expect(w.length).toBe(1);
    expect(w[0].echo).toBe(true);
    for (let i = 0; i < 10; i++) loseThrall(s, ctx, at.x + 60, at.y + 10);
    expect(hostWraiths(s, 'player').length).toBe(HOST_MAX);
    // 망령이 쓰러져도 파동이 없으니 망령을 더 부르지 않는다
    const n = s.units.length;
    damageUnit(s, ctx, hostWraiths(s, 'player')[0], 99999, null, 99);
    expect(hostWraiths(s, 'player').length).toBe(HOST_MAX - 1);
    expect(s.units.filter((u) => u.hp > 0).length).toBeLessThan(n);
    run(s, ctx, HOST_LIFE + 0.5);
    expect(hostWraiths(s, 'player').length).toBe(0);
  });

  it('넋 쏟기: 병력을 바치지 않고 넋을 모두 쏟아 둘레의 적을 친다. 넋이 모자라면 쓰지 못한다', () => {
    const { s, ctx, at, hero } = setup('cha_docBone');
    expect(chaDoctrine(s)).toBe('pour');
    const ally = spawnUnit(s, 'cha_thrall', 'player', 'player', { x: at.x + 200, y: at.y }, { type: 'idle' })!;
    ally.hp = 10;
    const e1 = foe(s, at.x + 220, at.y + 20), e2 = foe(s, at.x + 240, at.y - 20);
    s.mechanic.charge = 1;
    heroState(s)!.souls = 2; applySouls(s, 'player', hero, 2);
    expect(useMechanicAt(s, ctx, { x: at.x + 220, y: at.y }).ok).toBe(false);
    heroState(s)!.souls = 10; applySouls(s, 'player', hero, 10);
    const big = hero.radius;
    expect(useMechanicAt(s, ctx, { x: at.x + 220, y: at.y }).ok).toBe(true);
    expect(ally.hp).toBeGreaterThan(0); // 바치지 않는다
    expect(heroState(s)!.souls).toBe(0);
    expect(hero.radius).toBeLessThan(big);
    const dealt = (e1.stats.maxHp - e1.hp) + (e2.stats.maxHp - e2.hp);
    expect(dealt).toBeCloseTo(POUR_DAMAGE * 10, -1);
  });

  it('꺼지지 않는 넋: 넋이 다섯 이상이면 쓰러지지 않고 넋을 태워 일어서며, 정말 쓰러지면 넋을 모두 잃는다', () => {
    const { s, ctx, at, hero } = setup('cha_docToll');
    expect(chaDoctrine(s)).toBe('undying');
    const e = foe(s, at.x + 100, at.y);
    heroState(s)!.souls = 10; applySouls(s, 'player', hero, 10);
    damageUnit(s, ctx, hero, 1e6, e.uid, 99);
    expect(hero.hp).toBeGreaterThan(0);
    expect(hero.hp).toBeCloseTo(hero.stats.maxHp * UNDYING_HEAL * 10, 0);
    expect(heroState(s)!.souls).toBe(0);
    expect(e.hp).toBeLessThan(e.stats.maxHp);
    // 바로 다시는 못 버틴다 (넋도 없고, 재사용 대기)
    run(s, ctx, 1);
    heroState(s)!.souls = 8; applySouls(s, 'player', hero, 8);
    damageUnit(s, ctx, hero, 1e6, e.uid, 99);
    expect(hero.hp).toBeLessThanOrEqual(0);
    run(s, ctx, 0.1);
    expect(heroState(s)!.souls).toBe(0); // 절반이 아니라 모두
    expect(UNDYING_CD).toBeGreaterThan(1);
  });
});
