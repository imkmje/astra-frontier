/* 4.74: 서리족 다섯째 사령관 마렌 · 물보라 샘 · 격류 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { activeSpring, mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { castUlt } from '../src/engine/ultimate';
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
    mission, loadout: { mainCommanderId: 'maren', deputyId: undefined, allyId: undefined } as never,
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
const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('서리족 마렌 (4.74)', () => {
  it('사령관 자료: 서리 기원, 물보라 샘, 병력 넷, 숙련 나무, 서리 외형', () => {
    const c = commanders.find((x) => x.id === 'maren')!;
    expect(c.origin).toBe('서리');
    expect(c.mechanic?.type).toBe('tideSpring');
    expect(c.units).toHaveLength(4);
    expect(c.ultimate?.name).toBe('격류');
    expect(MASTERY_TREES.maren).toBeDefined();
    expect(kitFor('maren')?.id).toBe('frost');
  });

  it('물장구 박자: 마렌의 병력은 빠르고 냉기가 붙는다', () => {
    const { s, at } = setup();
    const me = spawnUnit(s, 'mar_diver', 'player', 'player', { ...at }, { type: 'idle' })!;
    expect(me.stats.moveSpeed).toBeGreaterThan(76 * 1.1);
    expect(me.stats.attackCooldown).toBeLessThan(0.55);
    expect(me.stats.chill ?? 0).toBeGreaterThan(0);
  });

  it('물보라 샘: 안의 내 병력은 빨라지고, 적은 느려지며 물보라에 맞아 밀려난다. 끝나면 다시 충전', () => {
    const { s, ctx, at } = setup();
    const me = spawnUnit(s, 'mar_diver', 'player', 'player', { ...at }, { type: 'idle' })!;
    const speed0 = me.stats.moveSpeed;
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 60, y: at.y }, { type: 'idle' })!;
    e.hp = e.stats.maxHp = 1e6;
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, 0.3);
    expect(activeSpring(s)).not.toBeNull();
    expect(me.stats.moveSpeed).toBeGreaterThan(speed0 * 1.2);
    expect(e.slowUntil).toBeGreaterThan(s.time);
    // 첫 물보라(0.6초)까지: 피해 + 바깥으로 밀림
    const p0 = { ...e.pos };
    me.cooldown = 99;
    run(s, ctx, 0.5);
    expect(e.hp).toBeLessThan(1e6);
    expect(d(e.pos, at)).toBeGreaterThan(d(p0, at) + 15);
    const m = mechanicOf(s)!;
    if (m.type !== 'tideSpring') throw new Error('mech');
    run(s, ctx, m.duration);
    expect(activeSpring(s)).toBeNull();
    expect(me.stats.moveSpeed).toBeCloseTo(speed0, 5);
    expect(s.mechanic.charge).toBeLessThan(1);
    run(s, ctx, m.recharge + 1);
    expect(s.mechanic.charge).toBe(1);
  });

  it('AI 판단: 병력 셋 이상이 맞붙으면 스스로 샘을 터뜨린다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 3; i++) spawnUnit(s, 'mar_diver', 'player', 'player', { x: at.x, y: at.y + i * 20 }, { type: 'idle' });
    spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 150, y: at.y }, { type: 'idle' });
    s.mechanic.charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    expect(activeSpring(s)).not.toBeNull();
  });

  it('(4.83) 자동 샘은 내 병력 뒤가 아니라 맞붙은 경계에 놓여, 안에 적도 걸린다', () => {
    const { s, ctx, at } = setup();
    const r = mechanicOf(s)!.type === 'tideSpring' ? (mechanicOf(s) as { radius: number }).radius : 190;
    // 내 병력은 왼쪽 뒤로 길게, 적 무리는 오른쪽 앞 (전선이 at.x+150 쯤)
    for (let i = 0; i < 6; i++) spawnUnit(s, 'mar_diver', 'player', 'player', { x: at.x - 120 + (i % 3) * 60, y: at.y + Math.floor(i / 3) * 40 }, { type: 'idle' });
    const foes = [];
    for (let i = 0; i < 6; i++) foes.push(spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 200 + (i % 3) * 40, y: at.y + Math.floor(i / 3) * 40 }, { type: 'idle' })!);
    s.mechanic.charge = 1;
    expect(planMechanic(s, ctx, 'player')).toBe(true);
    const sp = activeSpring(s)!;
    const caught = foes.filter((e) => d(e.pos, sp) < r).length;
    expect(caught).toBeGreaterThanOrEqual(3);
    expect(sp.x).toBeGreaterThan(at.x); // 내 병력 가운데(at.x 쯤)보다 적 쪽
  });

  it('숙련: 샘이 넓어지고 물보라가 세진다', () => {
    const c = commanders.find((x) => x.id === 'maren')!;
    const m = masteredMechanic(c, { troops: 10, command: 10, signature: 10 })!;
    if (m.type !== 'tideSpring' || c.mechanic?.type !== 'tideSpring') throw new Error('mech');
    expect(m.radius).toBeGreaterThan(c.mechanic.radius);
    expect(m.pulseEvery).toBeLessThan(c.mechanic.pulseEvery);
    expect(m.pulseDamage).toBeGreaterThan(c.mechanic.pulseDamage);
  });

  it('격류: 안의 적을 가운데로 끌어당기며 갈고, 끝에 물기둥으로 튕겨 묶는다. 보스는 끌려가지 않는다', () => {
    const { s, ctx, at } = setup(20);
    spawnUnit(s, 'mar_diver', 'player', 'player', { x: at.x - 400, y: at.y }, { type: 'idle' });
    const a = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 200, y: at.y }, { type: 'idle' })!;
    const boss = spawnUnit(s, 'en_hiveMother', 'enemy', 'enemyAI', { x: at.x - 150, y: at.y }, { type: 'idle' })!;
    const b0 = { ...boss.pos }, bh = boss.hp;
    expect(s.ult?.player).toBeDefined();
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', at).ok).toBe(true);
    const d0 = d(a.pos, at);
    // 체력을 채워 가며 3초: 끌려 들어가고 갈린다
    let lost = 0;
    for (let t = 0; t < 3; t++) { a.hp = a.stats.maxHp; a.cooldown = 99; run(s, ctx, 1); lost += a.stats.maxHp - a.hp; }
    expect(d(a.pos, at)).toBeLessThan(d0 - 60);
    expect(lost).toBeGreaterThan(60);
    expect(d(boss.pos, b0)).toBeLessThan(40);
    expect(boss.hp).toBeLessThan(bh);
    // 끝 직전까지 → 물기둥: 큰 피해, 튕겨 나가 묶인다
    while ((s.ultRuns ?? []).some((r) => r.kind === 'maelstrom' && r.until - s.time > 0.05)) { a.hp = a.stats.maxHp; step(s, ctx); }
    const h = boss.hp;
    const p0 = { ...boss.pos };
    run(s, ctx, 0.2);
    expect((s.ultRuns ?? []).some((r) => r.kind === 'maelstrom')).toBe(false);
    expect(h - boss.hp).toBeGreaterThan(100);     // 보스는 절반 (260 → 130)
    expect(d(boss.pos, p0)).toBeLessThan(5);
    if (a.hp > 0) { expect(a.slowFactor).toBe(0); expect(a.slowUntil).toBeGreaterThan(s.time + 0.3); }
  });

  it('안내 문구가 있다', () => {
    const { s } = setup();
    expect(mechanicHint(s)?.title).toContain('물보라 샘');
  });
});
