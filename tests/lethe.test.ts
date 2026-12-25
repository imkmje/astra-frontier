/* 5.104: 레테 (잔향 · 꿈지기) — 자장가 · 잠 · 깨기 · 선잠 · 이어진 꿈 · 교리 셋 · 속삭임 · 꿈 찢기 · 단잠 · 요람지기 · 아무도 깨지 않는 밤 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { DEEP_TAKEN, GUARD, LINK, NIGHTMARE, planLullaby, sing, sleepUnit, sleepers, songCharges } from '../src/engine/dreams';
import { castIdle } from '../src/engine/castReady';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, doctrineId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'lethe', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#b8c4ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
// 거의 멈춰 세운다 (이동 속도 0 은 시설로 쳐서 잠들지 않는다)
const still = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -0.98 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'lt_lantern') => still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }]);
  u.hp = u.stats.maxHp;
  return u;
};
const lost = (u: UnitState) => u.stats.maxHp - u.hp;

describe('레테 (5.104)', () => {
  it('데이터: 잔향 기원, 순서 54, 병력 셋, 자장가, 아무도 깨지 않는 밤', () => {
    const c = commanderById.get('lethe')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['레테', '꿈지기', '잔향', 54]);
    expect(c.units.map((u) => u.id)).toEqual(['lt_lantern', 'lt_spinner', 'lt_cradle']);
    expect(c.mechanic?.type).toBe('lullaby');
    expect(c.ultimate?.special?.kind).toBe('longNight');
    expect(c.skills.map((k) => k.id)).toEqual(['lt_whisper', 'lt_tear', 'lt_rest']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(pairOf('lethe', 'tonica')?.kind).toBe('숙적');
  });

  it('자장가: 16초마다 하나. 안에 1초 머문 적이 잠들어 움직이지도 쏘지도 못한다', () => {
    const { s, ctx, at } = setup(), a = mine(s, at.x, at.y);
    expect(sing(s, ctx, at)).toEqual({ ok: false, reason: 'charge' });
    run(s, ctx, 16.2);
    expect(songCharges(s)).toBe(1);
    expect(sing(s, ctx, { x: at.x + 900, y: at.y })).toEqual({ ok: false, reason: 'noTarget' });
    const e = foe(s, at.x + 60, at.y), hp0 = a.hp;
    expect(sing(s, ctx, e.pos)).toEqual({ ok: true });
    run(s, ctx, 0.5);
    expect(e.dream).toBeUndefined();
    run(s, ctx, 0.8);
    expect(e.dream).toBeDefined();
    const p = { ...e.pos }, hp1 = a.hp;
    run(s, ctx, 3);
    expect(Math.hypot(e.pos.x - p.x, e.pos.y - p.y)).toBeLessThan(3);
    expect(a.hp).toBeGreaterThanOrEqual(Math.min(hp0, hp1) - 1);
  });

  it('6초 뒤 저절로 깨고, 깬 뒤 4초 동안은 다시 잠들지 않는다', () => {
    const { s, ctx, at } = setup(), e = still(s, foe(s, at.x, at.y));
    sleepUnit(s, e, 6, 'player');
    run(s, ctx, 5.8); expect(e.dream).toBeDefined();
    run(s, ctx, 0.4); expect(e.dream).toBeUndefined();
    expect(sleepUnit(s, e, 6, 'player')).toBe(false);
    run(s, ctx, GUARD); expect(sleepUnit(s, e, 6, 'player')).toBe(true);
  });

  it('최대 체력의 30%만큼 곧바로 맞으면 깬다', () => {
    const { s, ctx, at } = setup(), e = still(s, foe(s, at.x, at.y, 1000));
    sleepUnit(s, e, 6, 'player');
    damageUnit(s, ctx, e, 200, null, 999); run(s, ctx, 0.1); expect(e.dream).toBeDefined();
    damageUnit(s, ctx, e, 150, null, 999); run(s, ctx, 0.1); expect(e.dream).toBeUndefined();
  });

  it('이어진 꿈: 잠든 적이 맞으면 다른 잠든 적도 35%를 입고, 그 피해로는 깨지 않는다. 깬 적은 멀쩡하다', () => {
    const { s, ctx, at } = setup(), a = still(s, foe(s, at.x, at.y, 5000)), b = still(s, foe(s, at.x + 200, at.y, 300)), c = still(s, foe(s, at.x + 30, at.y));
    sleepUnit(s, a, 6, 'player'); sleepUnit(s, b, 6, 'player');
    damageUnit(s, ctx, a, 400, null, 999);
    expect(lost(b)).toBeCloseTo(400 * LINK, 0);
    expect(lost(a)).toBeCloseTo(400, 0);
    expect(lost(c)).toBe(0);
    run(s, ctx, 0.1);
    expect(b.dream).toBeDefined();
  });

  it('보스는 잠들지 않고 선잠에 든다: 느려지고 메아리는 절반만 받는다. 시설은 아무렇지 않다', () => {
    const { s, ctx, at } = setup(), a = still(s, foe(s, at.x, at.y)), boss = foe(s, at.x + 150, at.y, 20000, 'en_archon');
    sleepUnit(s, a, 6, 'player');
    expect(sleepUnit(s, boss, 6, 'player')).toBe(true);
    expect(boss.dream!.doze).toBe(true);
    expect(boss.slowFactor).toBe(0.5);
    const h = boss.hp + boss.shield; // 문지기는 보호막부터 닳는다
    damageUnit(s, ctx, a, 1000, null, 999);
    expect(h - boss.hp - boss.shield).toBeGreaterThan(0);
    expect(h - boss.hp - boss.shield).toBeLessThanOrEqual(1000 * LINK * 0.5 + 1);
    expect(sleepUnit(s, foe(s, at.x, at.y + 200, 500, 'cd_rootHeart'), 6, 'player')).toBe(false);
  });

  it('깊은 잠: 아무리 맞아도 깨지 않고 25% 더 아프다. 이어지지는 않는다', () => {
    const { s, ctx, at } = setup(15, 'lt_docDeep'), a = still(s, foe(s, at.x, at.y, 5000)), b = still(s, foe(s, at.x + 100, at.y));
    sleepUnit(s, a, 6, 'player'); sleepUnit(s, b, 6, 'player');
    damageUnit(s, ctx, a, 2000, null, 999); run(s, ctx, 0.1);
    expect(lost(a)).toBeCloseTo(2000 * (1 + DEEP_TAKEN), -1);
    expect(a.dream).toBeDefined();
    expect(lost(b)).toBe(0);
  });

  it('옮는 잠: 잠든 적이 쓰러지면 곁의 깬 적 둘이 잠든다', () => {
    const { s, ctx, at } = setup(15, 'lt_docSpread'), a = still(s, foe(s, at.x, at.y, 100));
    const near = [50, 90, 130].map((d) => still(s, foe(s, at.x + d, at.y))), far = still(s, foe(s, at.x + 500, at.y));
    sleepUnit(s, a, 6, 'player');
    damageUnit(s, ctx, a, 500, null, 999);
    expect(near.map((u) => !!u.dream)).toEqual([true, true, false]);
    expect(far.dream).toBeUndefined();
  });

  it('가위눌림: 깨는 순간 최대 체력의 14%를 잃고 달아난다', () => {
    const { s, ctx, at } = setup(15, 'lt_docMare'), a = foe(s, at.x, at.y, 1000);
    mine(s, at.x - 60, at.y);
    sleepUnit(s, a, 1, 'player');
    run(s, ctx, 1.1);
    expect(lost(a)).toBeGreaterThanOrEqual(1000 * NIGHTMARE.hp - 1);
    expect(a.fearUntil ?? 0).toBeGreaterThan(s.time);
  });

  it('속삭임은 다치게 하고 재운다. 꿈 찢기는 잠든 적만, 깨우지 않고 다치게 한다. 잠든 적이 없으면 못 쓴다', () => {
    const { s, ctx, at } = setup(); s.ether = 999;
    const tear = commanderById.get('lethe')!.skills[1];
    expect(castIdle(s, tear)).toContain('잠든 적이 없습니다');
    const a = still(s, foe(s, at.x, at.y, 400)), b = still(s, foe(s, at.x + 400, at.y, 400));
    mine(s, at.x - 100, at.y);
    expect(castSkill(s, ctx, 0, at).ok).toBe(true); run(s, ctx, 0.1);
    expect(lost(a)).toBeGreaterThan(50); expect(a.dream).toBeDefined(); expect(b.dream).toBeUndefined();
    expect(castIdle(s, tear)).toBeNull();
    const h = a.hp;
    expect(castSkill(s, ctx, 1, at).ok).toBe(true); run(s, ctx, 0.1);
    expect(h - a.hp).toBeGreaterThan(120); expect(a.dream).toBeDefined(); expect(lost(b)).toBe(0);
  });

  it('단잠: 잠든 적이 많을수록 더 낫는다', () => {
    const heal = (n: number) => {
      const { s, ctx, at } = setup(); s.ether = 999;
      const u = mine(s, at.x, at.y); u.hp = 50;
      for (let i = 0; i < n; i++) sleepUnit(s, still(s, foe(s, at.x + 400 + i * 20, at.y)), 6, 'player');
      castSkill(s, ctx, 2, at); step(s, ctx);
      return u.hp / u.stats.maxHp;
    };
    expect(heal(4)).toBeGreaterThan(heal(0) + 0.06);
  });

  it('요람지기는 곁의 깬 적을 6초마다 하나씩 재운다', () => {
    const { s, ctx, at } = setup(); mine(s, at.x, at.y, 'lt_cradle');
    const es = [70, 100, 130].map((d) => still(s, foe(s, at.x + d, at.y)));
    run(s, ctx, 0.4);
    expect(es.filter((e) => e.dream).length).toBe(1);
  });

  it('아무도 깨지 않는 밤: 안의 적은 맞아도 깨지 않고, 끝나면 크게 다치며 깬다', () => {
    const { s, ctx, at } = setup(Math.max(10, ULT_UNLOCK));
    const a = still(s, foe(s, at.x, at.y, 20000)), b = still(s, foe(s, at.x + 200, at.y, 20000)), out = still(s, foe(s, at.x + 700, at.y, 20000));
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
    run(s, ctx, 0.5);
    expect([!!a.dream, !!b.dream, !!out.dream]).toEqual([true, true, false]);
    const h = b.hp;
    damageUnit(s, ctx, a, 9000, null, 999); run(s, ctx, 0.1);
    expect(a.dream).toBeDefined(); expect(h - b.hp).toBeGreaterThan(3000);
    run(s, ctx, 7.5); expect(a.dream).toBeDefined();
    const h2 = b.hp;
    run(s, ctx, 1.3); expect(a.dream).toBeUndefined(); expect(h2 - b.hp).toBeGreaterThan(150);
  });

  it('컴퓨터: 맞붙은 깬 적이 모인 자리에 부른다. 안내는 처음 재울 때까지 뜬다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 3; i++) mine(s, at.x, at.y + i * 25);
    run(s, ctx, 16.2);
    expect(planLullaby(s, ctx, 'player')).toBe(false);
    expect(mechanicHint(s)?.key).toBe('song-ready');
    const es = [0, 1, 2, 3, 4, 5].map((i) => still(s, foe(s, at.x + 120 + (i % 3) * 25, at.y + (i % 2) * 25)));
    expect(planLullaby(s, ctx, 'player')).toBe(true);
    run(s, ctx, 1.3);
    expect(sleepers(s).length).toBe(es.length);
    expect(mechanicHint(s)).toBeNull();
  });
});
