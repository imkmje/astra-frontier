/* 그리다 교리 — 눈 둔덕 · 연쇄 눈사태 · 거인 눈덩이 (교리가 없으면 얼음 깨기 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate } from '../src/engine/mechanics';
import { keyedBuff } from '../src/engine/fear';
import { frozen, useAvalanche } from '../src/engine/avalanche';
import { CHAIN_REACH, GIANT_EVERY, MOUND_GUARD, MOUND_REACH, MOUND_SLOW, MOUND_SRC, gdDoctrine } from '../src/engine/gridaDoc';
import { missions, commanderById } from '../src/data/registry';
import { resolveGlobal } from '../src/engine/stats';
import type { BattleState, Snowball } from '../src/engine/types';

function setup(doc?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'grida', doctrineId: doc } as never,
    theme: { player: '#9fd8ff', enemy: '#ff5c5c' }, commanderLevel: level,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const mine = (s: BattleState, x: number, y: number, id = 'gd_infantry') => {
  const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.999 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  return u;
};
const foe = (s: BattleState, x: number, y: number, hp = 5000) => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -0.9 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const roll = (s: BattleState, ctx: Ctx, at: { x: number; y: number }) => {
  mstate(s).snowCharges = 2;
  const r = useAvalanche(s, ctx, { x: at.x + 600, y: at.y }, 'player', { ...at });
  if (!r.ok) throw new Error('roll ' + r.reason);
  return r.balls;
};
const balls = (s: BattleState): Snowball[] => s.snowballs ?? [];
const mounds = (s: BattleState) => s.effects.filter((f) => !f.done && f.sourceSkillId === MOUND_SRC);

describe('그리다 교리', () => {
  it('데이터: id·레벨은 그대로, 셋 다 얼음 깨기 대신', () => {
    const c = commanderById.get('grida')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['gd_docMountain', 'gd_docSling', 'gd_docGiant']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['눈 둔덕 교리', '연쇄 눈사태 교리', '거인 눈덩이 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) expect(d.description.startsWith('얼음 깨기 대신:'), d.id).toBe(true);
  });

  it('교리 없음: 얼음 깨기 그대로, 눈덩이는 1100 구르고 둔덕·갈래가 없으며 풀린 적은 얼어붙는다', () => {
    const { s, ctx, at } = setup();
    expect(gdDoctrine(s)).toBeNull();
    const u = mine(s, at.x - 200, at.y + 300);
    expect(u.stats.shatter).toBeCloseTo(0.08, 5);
    const [b] = roll(s, ctx, at);
    expect(b.reach).toBe(1100);
    const e = foe(s, at.x + 150, at.y);
    run(s, ctx, 1);
    expect(e.snowBall).toBe(b.id);
    b.reach = b.rolled + 1;
    run(s, ctx, 0.2);
    expect(balls(s).length).toBe(0);
    expect(mounds(s).length).toBe(0);
    expect(frozen(s, e)).toBe(true);
  });

  it('레벨이 모자라면 교리는 꺼진다', () => {
    const { s } = setup('gd_docGiant', 10);
    expect(gdDoctrine(s)).toBeNull();
  });

  it('눈 둔덕: 짧게 구르고, 멈춘 자리에 둔덕 — 안의 적은 느려지고 안의 내 병력은 덜 맞는다', () => {
    const { s, ctx, at } = setup('gd_docMountain');
    expect(gdDoctrine(s)).toBe('mound');
    const [b] = roll(s, ctx, at);
    expect(b.reach).toBe(MOUND_REACH);
    run(s, ctx, MOUND_REACH / 220 + 0.5);
    expect(balls(s).length).toBe(0);
    const [md] = mounds(s);
    expect(md).toBeTruthy();
    expect(md.pos.x).toBeCloseTo(at.x + MOUND_REACH, -1);
    // 얼음 깨기는 꺼졌다
    const ally = mine(s, md.pos.x, md.pos.y + 20);
    expect(ally.stats.shatter ?? 0).toBe(0);
    const out = mine(s, md.pos.x, md.pos.y + 600);
    const e = foe(s, md.pos.x + 30, md.pos.y);
    run(s, ctx, 0.5);
    expect(e.slowFactor).toBeCloseTo(1 - MOUND_SLOW, 5);
    expect(ally.stats.damageTaken).toBeCloseTo(1 - MOUND_GUARD, 5);
    expect(out.stats.damageTaken ?? 1).toBeCloseTo(1, 5);
    // 16초 뒤 무너진다
    run(s, ctx, 17);
    expect(mounds(s).length).toBe(0);
  });

  it('연쇄 눈사태: 멈춘 눈덩이가 둘로 갈라지고(갈래는 다시 갈라지지 않는다), 풀린 적은 얼지 않는다', () => {
    const { s, ctx, at } = setup('gd_docSling');
    expect(gdDoctrine(s)).toBe('chain');
    const [b] = roll(s, ctx, at);
    const e = foe(s, at.x + 150, at.y);
    run(s, ctx, 1.5);
    expect(e.snowBall).toBe(b.id);
    b.reach = b.rolled + 1;
    step(s, ctx);
    const kids = balls(s);
    expect(kids.length).toBe(2);
    expect(kids.every((k) => k.child && k.reach === CHAIN_REACH)).toBe(true);
    expect(Math.abs(kids[0].dir - kids[1].dir)).toBeGreaterThan(0.5);
    run(s, ctx, 0.4);
    expect(frozen(s, e) && e.snowBall === undefined).toBe(false); // 풀려나도 얼지 않는다 (갈래에 다시 말렸을 수는 있다)
    run(s, ctx, CHAIN_REACH / 220 + 0.5);
    expect(balls(s).length).toBe(0);
    // 짧게 구른 눈덩이는 갈라지지 않는다
    const [c] = roll(s, ctx, at);
    c.reach = 60;
    run(s, ctx, 0.6);
    expect(balls(s).length).toBe(0);
  });

  it('거인 눈덩이: 설산 거인이 앞의 적 쪽으로 눈덩이를 굴리고, 산악 보병은 굴리지 않으며, 충전이 느리다', () => {
    const { s, ctx, at } = setup('gd_docGiant');
    expect(gdDoctrine(s)).toBe('giant');
    expect(resolveGlobal('mechCharge', 1, s.modifiers.player)).toBeLessThan(1);
    const inf = mine(s, at.x, at.y + 200);
    const g = mine(s, at.x, at.y - 200, 'gd_giant');
    foe(s, at.x + 400, at.y - 200);
    run(s, ctx, GIANT_EVERY * 0.4 + 0.3);
    const bs = balls(s);
    expect(bs.length).toBeGreaterThanOrEqual(1);
    expect(bs.every((b) => b.kind === 'big')).toBe(true);
    expect(Math.abs(bs[0].y - g.pos.y)).toBeLessThan(40);
    expect(inf.snowAt).toBeUndefined(); // 산악 보병은 작은 눈덩이 차례를 세지도 않는다
    // 교리가 없으면 산악 보병이 작은 눈덩이를 굴린다
    const ref = setup();
    const refInf = mine(ref.s, ref.at.x, ref.at.y + 200);
    foe(ref.s, ref.at.x + 200, ref.at.y + 200);
    run(ref.s, ref.ctx, 8);
    expect(refInf.snowAt).toBeGreaterThan(ref.s.time); // 굴리고 다음 차례를 기다린다
  });
});
