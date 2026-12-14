/* 4.75: 고철 넷째 사령관 이그나 · 화상 · 이동 용광로 · 불기둥 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { activeFurnace, mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { castUlt } from '../src/engine/ultimate';
import { applyBurn, burning, BURN_MAX } from '../src/engine/combat';
import { startEffect } from '../src/engine/effects';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanders } from '../src/data/registry';
import { MASTERY_TREES, masteredMechanic } from '../src/data/mastery';
import { kitFor } from '../src/render3d/originKits';
import { ultTuning } from '../src/engine/ultPower';
import { afterEach, beforeEach } from 'vitest';
// 5.2: 이 파일은 궁극기의 고정 피해·동작을 잰다 (큰 체력 표적을 쓰므로 비례 피해는 끈다. 비례 피해는 ultPower.test)
beforeEach(() => { ultTuning.pct = false; });
afterEach(() => { ultTuning.pct = true; });

function setup(level = 10) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'igna', deputyId: undefined, allyId: undefined } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  return { s, ctx, at };
}
type S = Parameters<typeof step>[0];
type C = Parameters<typeof step>[1];
const run = (s: S, ctx: C, sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
const tough = (u: { hp: number; stats: { maxHp: number } }) => { u.hp = u.stats.maxHp = 1e6; };

describe('고철 이그나 (4.75)', () => {
  it('사령관 자료: 고철 기원, 이동 용광로, 병력 넷, 숙련 나무, 고철 외형', () => {
    const c = commanders.find((x) => x.id === 'igna')!;
    expect(c.origin).toBe('고철');
    expect(c.mechanic?.type).toBe('furnace');
    expect(c.units).toHaveLength(4);
    expect(c.ultimate?.name).toBe('불기둥');
    expect(MASTERY_TREES.igna).toBeDefined();
    expect(kitFor('igna')?.id).toBe('scrap');
  });

  it('화상: 맞을 때마다 겹이 쌓이고(최대 5) 겹마다 초당 피해. 3초 동안 안 맞으면 꺼진다', () => {
    const { s, ctx, at } = setup();
    const e = spawnUnit(s, 'en_crusher', 'enemy', 'enemyAI', { ...at }, { type: 'idle' })!;
    e.cooldown = 99;
    applyBurn(s, e, 3);
    expect(burning(s, e)).toBe(3);
    applyBurn(s, e, 4);
    expect(burning(s, e)).toBe(BURN_MAX);
    const h = e.hp;
    run(s, ctx, 1.01);
    expect(h - e.hp).toBeGreaterThan(15);   // 5겹 × 4 = 초당 20
    expect(h - e.hp).toBeLessThan(25);
    run(s, ctx, 2.5);
    expect(burning(s, e)).toBe(0);
    const h2 = e.hp;
    run(s, ctx, 1);
    expect(e.hp).toBe(h2);
  });

  it('불씨 투척병이 맞힌 적은 불붙는다. 5겹으로 쓰러진 적은 터져 곁으로 불이 옮는다', () => {
    const { s, ctx, at } = setup();
    spawnUnit(s, 'ign_tosser', 'player', 'player', { x: at.x - 150, y: at.y }, { type: 'idle' });
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { ...at }, { type: 'idle' })!;
    tough(e); e.cooldown = 99;
    run(s, ctx, 3);
    expect(burning(s, e)).toBeGreaterThan(0);
    // 폭발: 5겹 적이 쓰러지면 곁의 적이 화상을 입고 다친다
    const a = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 400, y: at.y + 300 }, { type: 'idle' })!;
    const b = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 430, y: at.y + 300 }, { type: 'idle' })!;
    tough(b); a.cooldown = b.cooldown = 99;
    applyBurn(s, a, 5);
    a.hp = 1;
    run(s, ctx, 0.6);
    expect(a.hp).toBeLessThanOrEqual(0);
    expect(burning(s, b)).toBeGreaterThanOrEqual(2);
    expect(b.hp).toBeLessThan(1e6);
  });

  it('이동 용광로: 둘레 내 병력은 화상을 더 쌓고 적은 달아오른다. 끝나면 터져 쇳물 웅덩이', () => {
    const { s, ctx, at } = setup();
    const me = spawnUnit(s, 'ign_tosser', 'player', 'player', { ...at }, { type: 'idle' })!;
    const burn0 = me.stats.burn ?? 0;
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 80, y: at.y }, { type: 'idle' })!;
    tough(e); e.cooldown = 99; me.cooldown = 99;
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, 0.6);
    expect(activeFurnace(s)).not.toBeNull();
    expect(me.stats.burn).toBe(burn0 + 1);
    expect(burning(s, e)).toBeGreaterThan(0);
    const m = mechanicOf(s)!;
    if (m.type !== 'furnace') throw new Error('mech');
    const zones = s.effects.length;
    while (activeFurnace(s)) { me.cooldown = 99; e.cooldown = 99; step(s, ctx); }
    run(s, ctx, 0.1);
    expect(me.stats.burn).toBe(burn0);
    const pools = s.effects.filter((x) => x.effect.kind === 'zone' && x.effect.burn).length;
    expect(pools).toBeGreaterThanOrEqual(m.pools);
    expect(s.effects.length).toBeGreaterThan(zones);
    expect(s.mechanic.charge).toBeLessThan(1);
  });

  it('AI 판단: 병력 셋 이상이 맞붙으면 스스로 용광로를 세운다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 3; i++) spawnUnit(s, 'ign_tosser', 'player', 'player', { x: at.x, y: at.y + i * 20 }, { type: 'idle' });
    spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 150, y: at.y }, { type: 'idle' });
    s.mechanic.charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(activeFurnace(s)).not.toBeNull();
  });

  it('기름 웅덩이: 적을 늦추고, 안의 적이 불붙으면 한꺼번에 터진다', () => {
    const { s, ctx, at } = setup();
    const skill = commanders.find((x) => x.id === 'igna')!.skills.find((k) => k.id === 'ign_oil')!;
    const a = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { ...at }, { type: 'idle' })!;
    const b = spawnUnit(s, 'en_crusher', 'enemy', 'enemyAI', { x: at.x + 60, y: at.y }, { type: 'idle' })!;
    a.cooldown = b.cooldown = 99;
    const fx = startEffect(s, skill.effects[0], 'player', at, 0, 1, skill.id);
    run(s, ctx, 1);
    expect(b.slowUntil).toBeGreaterThan(s.time);
    const hb = b.hp;
    expect(hb).toBe(b.stats.maxHp);
    applyBurn(s, a, 1);
    run(s, ctx, 0.2);
    expect(fx.ignited).toBeDefined();
    expect(hb - b.hp).toBeGreaterThan(100);
    expect(burning(s, b)).toBeGreaterThanOrEqual(3);
    run(s, ctx, 0.5);
    expect(s.effects.includes(fx)).toBe(false);
  });

  it('열기 과급: 공격이 빨라지는 대신 체력이 조금씩 닳지만 쓰러지지는 않는다', () => {
    const { s, ctx, at } = setup();
    const skill = commanders.find((x) => x.id === 'igna')!.skills.find((k) => k.id === 'ign_overheat')!;
    const me = spawnUnit(s, 'ign_flamer', 'player', 'player', { ...at }, { type: 'idle' })!;
    const cd0 = me.stats.attackCooldown, hp0 = me.hp;
    startEffect(s, skill.effects[0], 'player', at, 0, 1, skill.id);
    run(s, ctx, 0.2);
    expect(me.stats.attackCooldown).toBeLessThan(cd0 * 0.8);
    run(s, ctx, 3);
    expect(me.hp).toBeLessThan(hp0 - me.stats.maxHp * 0.02);
    me.hp = 2;
    run(s, ctx, 3);
    expect(me.hp).toBeGreaterThanOrEqual(1);
  });

  it('숙련: 용광로가 넓어지고 빨리 차며 세게 터진다', () => {
    const c = commanders.find((x) => x.id === 'igna')!;
    const m = masteredMechanic(c, { troops: 10, command: 10, signature: 10 })!;
    if (m.type !== 'furnace' || c.mechanic?.type !== 'furnace') throw new Error('mech');
    expect(m.radius).toBeGreaterThan(c.mechanic.radius);
    expect(m.recharge).toBeLessThan(c.mechanic.recharge);
    expect(m.burstDamage).toBeGreaterThan(c.mechanic.burstDamage);
  });

  it('불기둥: 선을 따라 걸어가며 닿는 적을 화상 5겹으로 태우고 불바다를 남긴다. 보스는 피해 절반', () => {
    const { s, ctx, at } = setup(20);
    spawnUnit(s, 'ign_tosser', 'player', 'player', { x: at.x - 400, y: at.y }, { type: 'idle' });
    const far = spawnUnit(s, 'en_juggernaut', 'enemy', 'enemyAI', { x: at.x + 400, y: at.y }, { type: 'idle' })!;
    far.cooldown = 99; far.slowFactor = 0; far.slowUntil = 1e9;
    const hf = far.hp + far.shield;
    expect(s.ult?.player).toBeDefined();
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at, 0).ok).toBe(true);
    run(s, ctx, 1);
    expect(burning(s, far)).toBe(0);           // 아직 멀다
    expect(s.effects.some((x) => x.effect.kind === 'zone' && x.effect.burn)).toBe(true);
    run(s, ctx, 6.5);
    expect(burning(s, far)).toBe(BURN_MAX);    // 회오리가 걸어와 닿았다
    expect(hf - far.hp - far.shield).toBeGreaterThan(60);
    run(s, ctx, 1);
    expect((s.ultRuns ?? []).some((r) => r.kind === 'firestorm')).toBe(false);
  });

  it('4.84 불기둥: 둘레 안의 가장 센 적부터 쫓아가고, 쓰러지면 다음 적으로 넘어간다', () => {
    const { s, ctx, at } = setup(20);
    spawnUnit(s, 'ign_tosser', 'player', 'player', { x: at.x - 400, y: at.y }, { type: 'idle' });
    const weak = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x - 250, y: at.y }, { type: 'idle' })!;
    const strong = spawnUnit(s, 'en_juggernaut', 'enemy', 'enemyAI', { x: at.x + 350, y: at.y + 200 }, { type: 'idle' })!;
    for (const u of [weak, strong]) { u.cooldown = 99; u.slowFactor = 0; u.slowUntil = 1e9; }
    expect(strong.stats.maxHp).toBeGreaterThan(weak.stats.maxHp);
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at, Math.PI).ok).toBe(true);   // 방향은 약한 쪽을 골라도
    run(s, ctx, 1.5);
    const r = (s.ultRuns ?? []).find((x) => x.kind === 'firestorm');
    if (!r || r.kind !== 'firestorm') throw new Error('run');
    expect(r.targetUid).toBe(strong.uid);                            // 센 적을 쫓는다
    expect(Math.hypot(r.pos.x - strong.pos.x, r.pos.y - strong.pos.y)).toBeLessThan(Math.hypot(at.x - strong.pos.x, at.y - strong.pos.y) - 100);
    strong.hp = 0;
    run(s, ctx, 1.2);
    expect(r.targetUid).toBe(weak.uid);                              // 쓰러지면 다음 적
  });

  it('안내 문구가 있다', () => {
    const { s } = setup();
    expect(mechanicHint(s)?.title).toContain('용광로');
  });
});
