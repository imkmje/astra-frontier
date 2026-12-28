/** 4.77 자르칸 (맨주먹의 투사): 투지 · 어퍼컷 · 권풍 · 잡아 던지기 · 대맥동 */
import { describe, expect, it } from 'vitest';
import { commanderById, missions, unitById } from '../src/data/registry';
import { refreshUnitStats } from '../src/engine/stats';
import { brawlOf, furyModifiers, setFury, useGrab } from '../src/engine/brawl';
import { heroState, heroUnit } from '../src/engine/hero';
import { mechanicOf, mstate, useMechanicAt } from '../src/engine/mechanics';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import type { BattleState, UnitState } from '../src/engine/types';
import { ultTuning } from '../src/engine/ultPower';
import { afterEach, beforeEach } from 'vitest';
// 5.2: 이 파일은 궁극기의 고정 피해·동작을 잰다 (큰 체력 표적을 쓰므로 비례 피해는 끈다. 비례 피해는 ultPower.test)
beforeEach(() => { ultTuning.pct = false; });
afterEach(() => { ultTuning.pct = true; });

function battle(level = ULT_UNLOCK) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: 'zarkan', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: level,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  // 영웅만 남긴다 (수련생이 같이 때리면 셈이 흐려진다)
  const h = heroUnit(s)!;
  s.units = s.units.filter((u) => u.side !== 'player' || u === h);
  // 기지에서 떨어진 빈터에서 시험한다 (지도 가운데는 기지 자리라, 5.188부터 담 밖으로 밀려난다)
  h.pos = { x: ctx.mission.map.width / 2 + 270, y: ctx.mission.map.height / 2 };
  // 거점 방어포가 과녁을 쏘지 않게 멈춘다 (주먹 피해만 재려고)
  for (const p of ctx.mission.map.points) if (p.turret && s.points[p.id]) s.points[p.id].cooldown = 1e9;
  return { s, ctx, h };
}
type Ctx = ReturnType<typeof battle>['ctx'];
/** 움직이지도 때리지도 않는 과녁 */
const dummy = (s: BattleState, x: number, y: number, id = 'en_infantry', hp = 1e6, still = true): UnitState => {
  const e = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y })!;
  // 능력치는 매 틱 다시 계산되므로 버프로 고정한다 (움직이지 않고, 때리지 않고, 장갑 0, 체력 hp)
  const base = unitById.get(id)!.stats;
  e.buffs.push({ key: 'testDummy', until: 1e9, modifiers: [
    { stat: 'maxHp', op: 'add', value: hp - base.maxHp }, { stat: 'armor', op: 'add', value: -base.armor },
    { stat: 'attackDamage', op: 'mul', value: -1 }, ...(still ? [{ stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }] : []),
  ] });
  refreshUnitStats(e, unitById.get(id)!, s.modifiers.enemyAI, s.time);
  e.hp = e.stats.maxHp;
  return e;
};
/** 영웅 주먹 n 번: 주먹마다 그 틱의 피해와 어퍼컷(연속기 수가 0 으로 돌아감) 여부 */
function swings(s: BattleState, ctx: Ctx, e: UnitState, n: number) {
  const out: Array<{ dmg: number; upper: boolean; stun: boolean }> = [];
  for (let i = 0; i < 4000 && out.length < n; i++) {
    const hp = e.hp, c0 = mstate(s, 'player').combo ?? 0;
    step(s, ctx);
    const c1 = mstate(s, 'player').combo ?? 0;
    if (c1 !== c0) {
      out.push({ dmg: hp - e.hp, upper: c1 === 0, stun: e.slowUntil > s.time });
    }
  }
  return out;
}
const run = (s: BattleState, ctx: Ctx, sec: number) => { const end = s.time + sec; while (s.time < end) step(s, ctx); };
const brawl = (s: BattleState) => { const m = mechanicOf(s)!; if (m.type !== 'brawl') throw new Error('mech'); return m; };
const setRank = (s: BattleState, rank: number) => { heroState(s)!.rank = rank; };

describe('자르칸 (4.77)', () => {
  it('공생 기원 영웅형: 맨주먹 근접, 궁극기는 영웅이 살아 있어야 쓴다', () => {
    const c = commanderById.get('zarkan')!;
    expect(c.origin).toBe('공생');
    expect(c.hero?.unit.id).toBe('zrk_hero');
    expect(c.hero!.unit.stats).toMatchObject({ maxHp: 1920, armor: 4, attackDamage: 31, attackCooldown: 0.6 }) // 5.19 1800·30 → 1710·28 → 5.115 1920·31;
    expect(c.hero!.unit.stats.attackRange).toBeLessThanOrEqual(50);
    expect(c.ultimate?.atHero).toBe(true);
    expect(c.units.every((u) => u.tags.includes('bio'))).toBe(true);
    expect(c.startingSquad).toEqual([{ unitId: 'zrk_novice', count: 3 }]);
  });

  it('투지: 주먹이 닿을 때마다 +1, 4초 동안 못 때리면 줄어든다. 10마다 공격 속도 +4%', () => {
    const { s, ctx, h } = battle();
    const m = brawl(s);
    const e = dummy(s, h.pos.x + 30, h.pos.y);
    run(s, ctx, 4);
    const f = brawlOf(s).fury;
    expect(f).toBeGreaterThanOrEqual(5);
    expect(f).toBeLessThanOrEqual(m.furyMax);
    // 과녁을 치우면 4초 뒤부터 줄어든다
    e.hp = 0; s.units = s.units.filter((u) => u !== e);
    run(s, ctx, 0.3);
    const f0 = brawlOf(s).fury;
    run(s, ctx, m.decayAfter - 1.5);
    expect(brawlOf(s).fury).toBe(f0);
    run(s, ctx, 3);
    expect(brawlOf(s).fury).toBeLessThan(f0);
    // 공격 속도 버프: 투지 30 = 3단계 = 대기 × 1/1.12
    const mods = furyModifiers(m, 30);
    expect(1 + mods[0].value).toBeCloseTo(1 / 1.12, 5);
    const base = h.stats.attackCooldown;
    setFury(s, 'player', 30);
    expect(h.stats.attackCooldown).toBeLessThan(base);
    setFury(s, 'player', 0);
    expect(h.stats.attackCooldown).toBeCloseTo(base, 5);
  });

  it('어퍼컷: 처음엔 4번째, 2단계부터는 3번째 주먹마다 (피해 2.5배 + 기절)', () => {
    const { s, ctx, h } = battle();
    const e = dummy(s, h.pos.x + 30, h.pos.y);
    const a = swings(s, ctx, e, 8);
    expect(a.map((w) => w.upper)).toEqual([false, false, false, true, false, false, false, true]);
    // 어퍼컷은 보통 주먹의 2배를 넘게 아프고, 맞은 적은 떠올랐다가 기절한다
    const normal = Math.min(...a.map((w) => w.dmg));
    for (const w of a.filter((x) => x.upper)) { expect(w.dmg).toBeGreaterThan(normal * 2); expect(w.stun).toBe(true); }
    // 2단계(랭크 3)
    const t2 = battle();
    setRank(t2.s, 3);
    const e2 = dummy(t2.s, t2.h.pos.x + 30, t2.h.pos.y);
    expect(swings(t2.s, t2.ctx, e2, 6).map((w) => w.upper)).toEqual([false, false, true, false, false, true]);
    expect(brawlOf(t2.s).every).toBe(brawl(t2.s).comboFast);
  });

  it('권풍(3단계): 주먹이 맞은 적 뒤의 적까지 친다', () => {
    const { s, ctx, h } = battle();
    setRank(s, 5);
    const front = dummy(s, h.pos.x + 30, h.pos.y);
    const behind = dummy(s, h.pos.x + 30 + 70, h.pos.y);
    run(s, ctx, 3);
    expect(front.hp).toBeLessThan(front.stats.maxHp);
    expect(behind.hp).toBeLessThan(behind.stats.maxHp);
    // 2단계에서는 뒤까지 닿지 않는다
    const t = battle();
    setRank(t.s, 3);
    dummy(t.s, t.h.pos.x + 30, t.h.pos.y);
    const b2 = dummy(t.s, t.h.pos.x + 30 + 70, t.h.pos.y);
    run(t.s, t.ctx, 3);
    expect(b2.hp).toBe(b2.stats.maxHp);
  });

  it('잡아 던지기: 곁의 가장 큰 적을 적이 몰린 쪽으로 던지고, 떨어진 곳 둘레를 기절시킨다', () => {
    const { s, ctx, h } = battle();
    const m = brawl(s);
    const small = dummy(s, h.pos.x + 40, h.pos.y + 20, 'en_infantry', 100, false);
    const big = dummy(s, h.pos.x + 40, h.pos.y - 20, 'en_infantry', 900, false);
    // 왼쪽 위 적 무리 (던질 쪽)
    const dir = { x: -Math.SQRT1_2, y: -Math.SQRT1_2 };
    const crowd = [0, 1, 2].map((i) => dummy(s, h.pos.x + dir.x * m.throwDist + i * 12, h.pos.y + dir.y * m.throwDist, 'en_infantry', 5000));
    // 무리가 지도 밖으로 나가지 않는 자리인지
    for (const c of crowd) expect(c.pos.x).toBeGreaterThan(0);
    const r = useGrab(s);
    expect(r.ok && r.uid).toBe(big.uid);
    expect(r.ok && r.slam).toBe(false);
    run(s, ctx, 0.7);
    // 무리 쪽으로 날아갔다
    expect(Math.hypot(big.pos.x - crowd[1].pos.x, big.pos.y - crowd[1].pos.y)).toBeLessThan(m.throwRadius);
    expect(big.leapFrom).toBeDefined();
    expect(crowd.every((c) => c.hp < c.stats.maxHp)).toBe(true);
    expect(crowd.every((c) => c.slowUntil > s.time)).toBe(true);
    expect(small.leapAt).toBeUndefined();
    // 대기 25초
    expect(useGrab(s)).toEqual({ ok: false, reason: 'charge' });
    expect(brawlOf(s).wait).toBeGreaterThan(m.cooldown - 2);
  });

  it('잡아 던지기: 보스는 던지지 못하고 그 자리에서 메친다. 조준한 쪽으로도 던질 수 있다', () => {
    const { s, ctx, h } = battle();
    const m = brawl(s);
    const boss = dummy(s, h.pos.x + 50, h.pos.y, 'en_juggernaut', 4200);
    const pool = () => boss.hp + (boss.shield ?? 0);
    const full = pool();
    const at = { ...boss.pos };
    const from = () => Math.hypot(boss.pos.x - at.x, boss.pos.y - at.y);
    const r = useGrab(s);
    expect(r.ok && r.slam).toBe(true);
    run(s, ctx, 0.2);
    expect(from()).toBeLessThan(15);
    // 보호막·체력을 합쳐 메치기 피해만큼 줄었다 (보스는 보호막이 먼저 맞는다)
    expect(full - pool()).toBeGreaterThan(m.slamDamage * 0.9);
    // 조준: useMechanicAt 으로 누른 쪽
    const t = battle();
    const foe = dummy(t.s, t.h.pos.x + 30, t.h.pos.y, 'en_infantry', 500, false);
    const aim = { x: t.h.pos.x, y: t.h.pos.y + 300 };
    expect(useMechanicAt(t.s, t.ctx, aim).ok).toBe(true);
    run(t.s, t.ctx, 0.7);
    expect(foe.pos.y - t.h.pos.y).toBeGreaterThan(m.throwDist * 0.6);
  });

  it('대맥동: 가장 센 적을 노려 1.2초 모은 뒤 일격. 투지 1마다 +2%, 쓰면 투지 0, 둘레는 가장자리로 갈수록 약하다', () => {
    const shot = (fury: number) => {
      const { s, ctx, h } = battle();
      const c = commanderById.get('zarkan')!;
      const sp = c.ultimate!.special!;
      if (sp.kind !== 'heartbeat') throw new Error('sp');
      // 보스가 없으면 체력이 가장 큰 적을 노린다
      const target = dummy(s, h.pos.x + 60, h.pos.y, 'en_infantry', 2e6);
      const near = dummy(s, h.pos.x + 60 + 40, h.pos.y, 'en_infantry', 1e6, false);
      const edge = dummy(s, h.pos.x + 60 + sp.radius - 10, h.pos.y, 'en_infantry', 1e6);
      setFury(s, 'player', fury);
      s.ult!.player!.charge = 1;
      expect(castUlt(s, ctx, 'player', h.pos).ok).toBe(true);
      expect(brawlOf(s).fury).toBe(0);
      // 모으는 동안: 받는 피해가 줄고 아직 맞지 않았다
      run(s, ctx, sp.charge - 0.2);
      expect(target.stats.maxHp - target.hp).toBeLessThan(200);
      expect(h.stats.damageTaken ?? 1).toBeLessThan(1);
      run(s, ctx, 0.5);
      return { dmg: target.stats.maxHp - target.hp, near: near.stats.maxHp - near.hp, edge: edge.stats.maxHp - edge.hp, sp, pushed: near.leapAt !== undefined && near.leapAt > s.time - 0.6 };
    };
    const a = shot(0), b = shot(50);
    expect(a.dmg).toBeGreaterThan(a.sp.damage * 0.9);
    expect(b.dmg / a.dmg).toBeCloseTo(2, 1);
    expect(a.near).toBeGreaterThan(a.edge);
    expect(a.edge).toBeGreaterThan(a.sp.splash * 0.4);
    expect(a.pushed).toBe(true);
  });

  it('5.7.0 대맥동: 일격으로 깎은 체력의 30%를 자르칸이 되찾는다', () => {
    const { s, ctx, h } = battle();
    const sp = commanderById.get('zarkan')!.ultimate!.special!;
    if (sp.kind !== 'heartbeat') throw new Error('sp');
    const target = dummy(s, h.pos.x + 60, h.pos.y, 'en_infantry', 2e6);
    h.hp = 100;
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', h.pos).ok).toBe(true);
    run(s, ctx, sp.charge - 0.1);
    const before = h.hp;
    run(s, ctx, 0.4);
    const dmg = target.stats.maxHp - target.hp;
    expect(dmg).toBeGreaterThan(sp.damage * 0.9);
    expect(h.hp - before).toBeGreaterThan(dmg * 0.3 * 0.95);
    expect(h.hp - before).toBeLessThan(dmg * 0.3 * 1.2 + 50);
  });

  it('대맥동: 보스에게는 70%만 들어간다', () => {
    const { s, ctx, h } = battle();
    const c = commanderById.get('zarkan')!;
    const sp = c.ultimate!.special!;
    if (sp.kind !== 'heartbeat') throw new Error('sp');
    const boss = dummy(s, h.pos.x + 80, h.pos.y, 'en_juggernaut', 1e6);
    // 체력이 더 큰 일반 적이 곁에 있어도 보스를 먼저 노린다
    dummy(s, h.pos.x + 70, h.pos.y + 30, 'en_infantry', 1e7);
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', h.pos).ok).toBe(true);
    run(s, ctx, sp.charge + 0.3);
    const dealt = boss.stats.maxHp - boss.hp + (boss.stats.maxShield - boss.shield);
    // 보스 장갑 등을 감안해 넉넉히: 3000 × 0.7 = 2100 근처, 3000 보다는 확실히 작다
    expect(dealt).toBeGreaterThan(sp.damage * sp.bossMul * 0.9);
    expect(dealt).toBeLessThan(sp.damage * 0.8);
  });

  it('장풍: 앞쪽 충격파가 닿은 적을 밀어낸다 (빔 push)', () => {
    const { s, ctx, h } = battle();
    s.resources.ether = 9999;
    const i = s.skills.findIndex((sl) => sl.skillId === 'zrk_palm');
    expect(i).toBeGreaterThanOrEqual(0);
    s.skills[i].cooldownLeft = 0;
    const e = dummy(s, h.pos.x + 120, h.pos.y, 'en_infantry', 5000, false);
    const x0 = e.pos.x;
    expect(castSkill(s, ctx, i, { x: h.pos.x + 200, y: h.pos.y }, 0).ok).toBe(true);
    run(s, ctx, 0.6);
    expect(e.hp).toBeLessThan(e.stats.maxHp);
    expect(e.leapAt).toBeDefined();
    expect(e.pos.x - x0).toBeGreaterThan(40);
  });

  it('갑각 씨름꾼은 도발하고, 무쇠턱은 들이받아 밀어낸다', () => {
    const c = commanderById.get('zarkan')!;
    expect(c.units.find((u) => u.id === 'zrk_wrestler')!.projectile.taunt).toBeGreaterThan(0);
    expect(c.units.find((u) => u.id === 'zrk_ironjaw')!.projectile.knock).toBeGreaterThan(0);
    expect(c.units.find((u) => u.id === 'zrk_ironjaw')!.maxActive).toBe(1);
    const { s, ctx, h } = battle();
    const w = spawnUnit(s, 'zrk_wrestler', 'player', 'player', { x: h.pos.x, y: h.pos.y + 200 })!;
    const e = dummy(s, w.pos.x + 30, w.pos.y, 'en_infantry', 1e5);
    run(s, ctx, 2);
    expect(e.tauntUid).toBe(w.uid);
    // 무쇠턱: 들이받힌 적이 뒤로 밀린다
    const t = battle();
    const j = spawnUnit(t.s, 'zrk_ironjaw', 'player', 'player', { x: t.h.pos.x, y: t.h.pos.y - 200 })!;
    const f = dummy(t.s, j.pos.x + 40, j.pos.y, 'en_infantry', 1e5, false);
    let pushed = false;
    for (let k = 0; k < 200 && !pushed; k++) { step(t.s, t.ctx); pushed = f.leapAt !== undefined; }
    expect(pushed).toBe(true);
  });
});
