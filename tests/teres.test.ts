/** 5.14 테레스 (심층 · 눈먼 작살잡이): 꿰뚫는 집중 · 울림 말뚝 · 작살 꿰기 · 천 길 아래의 화살 */
import { describe, expect, it } from 'vitest';
import { commanderById, commanders, missions } from '../src/data/registry';
import { damageUnit, focusMul } from '../src/engine/combat';
import { burrowUnit } from '../src/engine/deep';
import { keyedBuff } from '../src/engine/fear';
import { startEffect } from '../src/engine/effects';
import { heroState, heroUnit, respawnSecOf } from '../src/engine/hero';
import { mechanicOf, mstate, useMechanicAt } from '../src/engine/mechanics';
import { planMechanic } from '../src/engine/mechanicAI';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { isStaked, liveStakes } from '../src/engine/stake';
import { ULT_UNLOCK, aiUlt, canUlt, castUlt } from '../src/engine/ultimate';
import { ultTuning } from '../src/engine/ultPower';
import type { BattleState, UnitState } from '../src/engine/types';

function battle(level = ULT_UNLOCK) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'teres', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy' && u.defId === 'tr_hero');
  s.auto.produceSet = []; s.auto.skillSet = [];
  const h = heroUnit(s)!; h.pos = { x: 1400, y: 700 }; // 기지 담에서 떨어진 빈터 (5.188부터 담 안에는 서지 못한다)
  return { s, ctx, h };
}
/** 움직이지도 때리지도 않는 적 (mobile 이면 걷기만 한다). 버프로 걸어 스탯을 다시 계산해도 남는다 */
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry', mobile = false) => {
  const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, e, 'still', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }, ...(mobile ? [] : [{ stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }])]);
  return e;
};
const tough = (s: BattleState, u: UnitState, hp = 20000) => { keyedBuff(s, u, 'tough', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }]); u.hp = u.stats.maxHp; return u; };
/** 테레스가 평타를 쏘지 않게 (궁극기·스킬 피해만 재려고) */
const quiet = (s: BattleState, h: UnitState) => keyedBuff(s, h, 'quiet', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]);
const run = (s: BattleState, ctx: ReturnType<typeof battle>['ctx'], sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
const skill = (id: string) => commanderById.get('teres')!.skills.find((k) => k.id === id)!;

describe('테레스 (5.14)', () => {
  it('데이터: 심층 영웅형, 후열, 수치, 병력 셋, 궁극기는 선 저격', () => {
    const c = commanderById.get('teres')!;
    expect(c.origin).toBe('심층');
    expect(c.order).toBe(35);
    expect(commanders.filter((x) => x.order === 35)).toHaveLength(1);
    const u = c.hero!.unit;
    expect(u.id).toBe('tr_hero');
    expect(u.role).toBe('back');
    expect(u.stats).toMatchObject({ maxHp: 1860, attackDamage: 96, attackCooldown: 1.6, attackRange: 260, stakeReach: 80 });
    expect(u.projectile.focusRamp).toEqual({ step: 0.1, max: 0.5 });
    expect(c.hero!.respawnSec).toBe(40);
    expect(c.hero!.rankKills).toEqual([5, 11, 20, 33, 50]);
    expect(c.units.map((x) => x.id)).toEqual(['tr_slinger', 'tr_shield', 'tr_beast']);
    expect(c.mechanic?.type).toBe('echoStake');
    expect(c.ultimate?.special?.kind).toBe('abyssShot');
  });

  it('꿰뚫는 집중: 같은 적을 잇달아 맞히면 +10%씩 최대 +50%, 대상을 바꾸면 처음부터', () => {
    const { s, h } = battle();
    const pj = commanderById.get('teres')!.hero!.unit.projectile;
    const a = foe(s, h.pos.x + 200, h.pos.y), b = foe(s, h.pos.x + 200, h.pos.y + 60);
    const seq = [0, 1, 2, 3, 4, 5, 6].map(() => focusMul(h, a, pj));
    expect(seq.map((x) => +x.toFixed(2))).toEqual([1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.5]);
    expect(focusMul(h, b, pj)).toBe(1);
    expect(focusMul(h, b, pj)).toBeCloseTo(1.1, 5);
    expect(focusMul(h, a, pj)).toBe(1);
  });

  it('울림 말뚝: 둘레의 적은 받는 피해 +20%, 테레스는 말뚝 곁 적에게 80 더 닿는다', () => {
    const { s, ctx, h } = battle();
    quiet(s, h);
    const m = mechanicOf(s)!;
    if (m.type !== 'echoStake') throw new Error('mech');
    const at = { x: h.pos.x + 120, y: h.pos.y };
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    expect(liveStakes(s)).toHaveLength(1);
    const stake = liveStakes(s)[0];
    // 말뚝 곁의 적 하나, 멀리 떨어진 적 하나
    const near = tough(s, foe(s, stake.pos.x + 60, stake.pos.y));
    const far = tough(s, foe(s, stake.pos.x + 900, stake.pos.y + 300));
    step(s, ctx);
    expect(isStaked(s, near)).toBe(true);
    expect(isStaked(s, far)).toBe(false);
    const n0 = near.hp, f0 = far.hp;
    damageUnit(s, ctx, near, 100, null); damageUnit(s, ctx, far, 100, null);
    expect((n0 - near.hp) / (f0 - far.hp)).toBeCloseTo(1.2, 2);
    // 사거리: 테레스가 기본 사거리 밖(+40)이지만 말뚝 덕(+80) 안인 적을 노린다
    const before = s.units.filter((u) => u.side === 'enemy').map((u) => u.uid);
    for (const u of s.units) if (u.side === 'enemy' && before.includes(u.uid)) u.hp = 0;
    step(s, ctx);
    h.pos = { x: stake.pos.x - 200, y: stake.pos.y };
    h.order = { type: 'idle' } as never;
    const t = tough(s, foe(s, h.pos.x + h.stats.attackRange + h.radius + 40, h.pos.y));
    expect(Math.hypot(t.pos.x - stake.pos.x, t.pos.y - stake.pos.y)).toBeLessThan(m.radius);
    h.buffs = h.buffs.filter((b) => b.key !== 'quiet'); keyedBuff(s, h, 'loud', 1, []);
    // 처음 맞힌 순간의 거리가 기본 사거리보다 멀다 (다가가지 않고 쏜다)
    let hitAt = -1;
    for (let i = 0; i < 120 && hitAt < 0; i++) { step(s, ctx); if (t.hp < t.stats.maxHp) hitAt = Math.hypot(h.pos.x - t.pos.x, h.pos.y - t.pos.y); }
    expect(hitAt).toBeGreaterThan(h.stats.attackRange + t.radius + h.radius + 10);
  });

  it('울림 말뚝: 최대 3개, 넘치면 가장 오래된 것이 무너진다', () => {
    const { s, ctx, h } = battle();
    const first: number[] = [];
    for (let i = 0; i < 4; i++) {
      s.mechanic.charge = 1;
      expect(useMechanicAt(s, ctx, { x: h.pos.x + 60 + i * 50, y: h.pos.y + 40 }).ok).toBe(true);
      first.push(liveStakes(s).at(-1)!.uid);
      step(s, ctx);
    }
    const live = liveStakes(s).map((u) => u.uid);
    expect(live).toHaveLength(3);
    expect(live).not.toContain(first[0]);
  });

  it('말뚝 곁에서는 숨지 못한다: 잠복이 풀리고, 땅속에 잠긴 보스가 솟는다', () => {
    const { s, ctx, h } = battle();
    s.mechanic.charge = 1;
    const at = { x: h.pos.x + 150, y: h.pos.y };
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    const stake = liveStakes(s)[0];
    const hid = tough(s, foe(s, stake.pos.x + 50, stake.pos.y));
    burrowUnit(s, hid);
    expect(hid.burrowed).toBe(true);
    const boss = tough(s, foe(s, stake.pos.x - 40, stake.pos.y + 60, 'en_hiveMother'), 50000);
    boss.submergedUntil = s.time + 20;
    step(s, ctx);
    expect(hid.burrowed).toBe(false);
    expect(boss.submergedUntil).toBeLessThanOrEqual(s.time);
    // 말뚝이 없는 곳의 잠복은 그대로
    const away = tough(s, foe(s, stake.pos.x + 800, stake.pos.y + 300));
    burrowUnit(s, away);
    step(s, ctx);
    expect(away.burrowed).toBe(true);
  });

  it('작살 꿰기: 첫 적을 끌어와 묶는다. 보스는 끌려오지 않는다', () => {
    const { s, ctx, h } = battle();
    quiet(s, h);
    const hp = skill('tr_harpoon');
    const e = tough(s, foe(s, h.pos.x + 350, h.pos.y, 'en_infantry', true));
    const behind = tough(s, foe(s, h.pos.x + 400, h.pos.y));
    startEffect(s, hp.effects[0], 'player', h.pos, 0, 1, hp.id, h.uid);
    run(s, ctx, 0.05);
    expect(e.hp).toBeLessThan(e.stats.maxHp);
    expect(behind.hp).toBe(behind.stats.maxHp);
    expect(Math.hypot(e.pos.x - h.pos.x, e.pos.y - h.pos.y)).toBeLessThan(120);
    expect(e.slowUntil).toBeGreaterThan(s.time);
    const boss = tough(s, foe(s, h.pos.x, h.pos.y + 350, 'en_hiveMother'), 50000);
    const bp = { ...boss.pos };
    startEffect(s, hp.effects[0], 'player', h.pos, Math.PI / 2, 1, hp.id, h.uid);
    run(s, ctx, 0.05);
    expect(boss.hp).toBeLessThan(boss.stats.maxHp);
    expect(Math.hypot(boss.pos.x - bp.x, boss.pos.y - bp.y)).toBeLessThan(5);
  });

  it('땅울림 경보: 둘레의 적을 드러내고 느리게 한다', () => {
    const { s, ctx, h } = battle();
    const tr = skill('tr_tremor');
    const e = tough(s, foe(s, h.pos.x + 300, h.pos.y, 'en_infantry', true));
    burrowUnit(s, e);
    startEffect(s, tr.effects[0], 'player', e.pos, 0, 1, tr.id);
    run(s, ctx, 0.3);
    expect(e.burrowed).toBe(false);
    expect(e.slowUntil).toBeGreaterThan(s.time);
    expect(e.slowFactor).toBeCloseTo(0.65, 2);
  });

  it('천 길 아래의 화살: 3초 겨눈 뒤 선 위의 모든 적에게 1200 (보스 60%)', () => {
    const { s, ctx, h } = battle();
    quiet(s, h);
    s.ult!.player!.charge = 1;
    const a = tough(s, foe(s, h.pos.x + 300, h.pos.y));
    const b = tough(s, foe(s, h.pos.x + 700, h.pos.y + 10));
    const off = tough(s, foe(s, h.pos.x + 500, h.pos.y + 300));
    const boss = tough(s, foe(s, h.pos.x + 1000, h.pos.y, 'en_hiveMother'), 50000);
    for (const u of [a, b, off, boss]) keyedBuff(s, u, 'bare', 1e6, [{ stat: 'armor', op: 'mul', value: -1 }]);
    ultTuning.pct = false; // 최대 체력 비례 피해는 빼고 고정 피해만 잰다
    expect(castUlt(s, ctx, 'player', { x: h.pos.x + 200, y: h.pos.y }, 0).ok).toBe(true);
    run(s, ctx, 2.5);
    expect(a.hp).toBe(a.stats.maxHp); // 아직 겨누는 중
    run(s, ctx, 1);
    const dmgA = a.stats.maxHp - a.hp, dmgB = b.stats.maxHp - b.hp, dmgBoss = boss.stats.maxHp - boss.hp;
    expect(dmgA).toBeGreaterThanOrEqual(1200 * 0.95);
    expect(dmgB).toBeGreaterThanOrEqual(1200 * 0.95);
    expect(off.hp).toBe(off.stats.maxHp);
    ultTuning.pct = true;
    expect(dmgBoss / dmgA).toBeCloseTo(0.6, 1);
  });

  it('천 길 아래의 화살: 겨누는 사이 테레스가 쓰러지면 쏘지 못한다', () => {
    const { s, ctx, h } = battle();
    quiet(s, h);
    s.ult!.player!.charge = 1;
    const a = tough(s, foe(s, h.pos.x + 300, h.pos.y));
    expect(castUlt(s, ctx, 'player', { x: h.pos.x + 200, y: h.pos.y }, 0).ok).toBe(true);
    run(s, ctx, 1);
    h.hp = 0;
    run(s, ctx, 3);
    expect(a.hp).toBe(a.stats.maxHp);
    h.hp = 0;
    expect(canUlt(s, 'player').ok).toBe(false);
  });

  it('AI 궁극기: 적이 줄지어 있으면 그 쪽으로 쏜다', () => {
    const { s, ctx, h } = battle();
    s.ult!.player!.charge = 1;
    for (let i = 0; i < 10; i++) foe(s, h.pos.x + 250 + i * 60, h.pos.y + (i % 2) * 15);
    aiUlt(s, ctx, 'player');
    expect(s.ult!.player!.charge).toBe(0);
    expect(s.ultRuns?.some((r) => r.kind === 'abyssShot')).toBe(true);
  });

  it('AI 아군 테레스: 싸우는 곳 앞에 말뚝을 박는다', () => {
    const mission = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
    const { state: s, ctx } = createBattle({
      mission, loadout: { mainCommanderId: 'ironclad', deputyId: 'dp_hana', allyId: 'teres' }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
      commanderLevel: 5, allyLevel: 5,
    });
    s.units = [];
    expect(mechanicOf(s, 'allyAI')?.type).toBe('echoStake');
    const at = { x: 620, y: 700 };
    for (let i = 0; i < 4; i++) spawnUnit(s, 'tr_slinger', 'player', 'allyAI', { x: at.x, y: at.y + i * 20 }, { type: 'idle' });
    for (let i = 0; i < 4; i++) tough(s, spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 200, y: at.y + i * 20 }, { type: 'idle' })!);
    mstate(s, 'allyAI').charge = 1;
    expect(planMechanic(s, ctx, 'allyAI')).toBe(true);
    const [k] = liveStakes(s, 'allyAI');
    expect(k).toBeTruthy();
    expect(liveStakes(s, 'player')).toHaveLength(0);
    // 이미 덮인 곳에는 또 박지 않는다
    mstate(s, 'allyAI').charge = 1;
    expect(planMechanic(s, ctx, 'allyAI')).toBe(false);
  });

  it('쓰러져도 패배가 아니고, 정해진 시간 뒤 기지에서 다시 나온다', () => {
    const { s, ctx, h } = battle(10);
    h.hp = 0;
    step(s, ctx);
    expect(s.outcome).toBe('running');
    expect(heroUnit(s)).toBeUndefined();
    const st = heroState(s)!;
    const def = commanderById.get('teres')!.hero!;
    expect(st.respawnAt! - s.time).toBeCloseTo(respawnSecOf(def, 10) - 0.05, 0);
    while (s.time < st.respawnAt! + 0.2) step(s, ctx);
    expect(heroUnit(s)).toBeTruthy();
  });
});
