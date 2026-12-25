/* 5.103: 벨켄 (심층 · 화구지기) — 화구 트기 · 압력 · 터뜨리기 · 용암 · 이어진 땅속 · 교리 셋 · 압력 돋우기 · 더운 김 · 현무암 거수 · 깨어난 산 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate } from '../src/engine/mechanics';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { isDazed } from '../src/engine/rift';
import { DEEP, LINK, MIN_P, burstDamage, burstRadius, maxVents, planVents, useVent, ventCharges, ventMech, ventReady, ventValid, ventsOf } from '../src/engine/vents';
import { castIdle } from '../src/engine/castReady';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState, Vec2 } from '../src/engine/types';

function setup(level = 10, doctrineId?: string, main = 'velken') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#ff8a3c', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const still = (s: BattleState, u: UnitState) => { keyedBuff(s, u, 'pin', 1e6, [{ stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const mine = (s: BattleState, x: number, y: number, id = 'vn_warden') => still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
/** 화구를 곧바로 튼다 (압력 p) */
const dig = (s: BattleState, p: number, ...ps: Vec2[]) => { mstate(s).vents = ps.map((q) => ({ ...q, born: s.time, p })); };

describe('벨켄 (5.103)', () => {
  it('데이터: 심층 기원, 순서 53, 병력 셋, 화구 트기, 깨어난 산', () => {
    const c = commanderById.get('velken')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['벨켄', '화구지기', '심층', 53]);
    expect(c.units.map((u) => u.id)).toEqual(['vn_warden', 'vn_harpooner', 'vn_colossus']);
    expect(c.mechanic?.type).toBe('vents');
    expect(c.ultimate?.special?.kind).toBe('wokenPeak');
    expect(c.skills.map((k) => k.id)).toEqual(['vn_bombs', 'vn_stoke', 'vn_steam']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(pairOf('velken', 'fornax')?.kind).toBe('숙적');
  });

  it('화구는 14초마다 하나씩 틀 수 있고, 내 병력 곁에만 트인다. 압력은 16초에 가득 찬다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    expect(useVent(s, ctx, at)).toEqual({ ok: false, reason: 'charge' });
    run(s, ctx, 14.2);
    expect(ventCharges(s)).toBe(1);
    expect(useVent(s, ctx, { x: at.x + 900, y: at.y })).toEqual({ ok: false, reason: 'noTarget' });
    expect(useVent(s, ctx, at)).toEqual({ ok: true, burst: false });
    expect(ventsOf(s)[0].p).toBe(0);
    run(s, ctx, 8);
    expect(ventsOf(s)[0].p).toBeCloseTo(0.5, 1);
    run(s, ctx, 9);
    expect(ventsOf(s)[0].p).toBe(1);
  });

  it('덜 찬 화구는 눌러도 안 터지고, 4분의 1이 넘으면 터진다. 오래 참을수록 아프고 넓다', () => {
    const { s, ctx, at } = setup(), m = ventMech(s, 'player')!;
    mine(s, at.x - 100, at.y);
    dig(s, 0.1, at);
    expect(ventValid(s, ctx, at)).toBe(false);
    expect(useVent(s, ctx, at)).toEqual({ ok: false, reason: 'charge' });
    dig(s, MIN_P, at);
    expect(ventReady(s)).toBe(true);
    const lost = (p: number) => { const e = foe(s, at.x + 30, at.y); dig(s, p, at); const b = e.hp; expect(useVent(s, ctx, { x: at.x + 20, y: at.y })).toEqual({ ok: true, burst: true }); const d = b - e.hp; s.units = s.units.filter((u) => u !== e); return d; };
    const half = lost(0.5), full = lost(1);
    expect(full).toBeGreaterThan(half * 2.2);
    expect(burstRadius(s, m, 'player', 1)).toBeGreaterThan(burstRadius(s, m, 'player', 0.5));
    expect(ventsOf(s)[0].p).toBe(0); // 닫히지 않고 처음부터 다시 찬다
  });

  it('가득 찬 화구는 적을 어지럽히고 용암을 남긴다. 보스는 어지러워하지 않는다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x - 200, at.y);
    const e = foe(s, at.x, at.y, 9000);
    dig(s, 1, at);
    useVent(s, ctx, at);
    expect(isDazed(s, e)).toBe(true);
    const hp = e.hp;
    run(s, ctx, 1);
    expect(hp - e.hp).toBeGreaterThan(15);
    run(s, ctx, 4);
    expect(mstate(s).lavaPools).toHaveLength(0);
  });

  it('이어진 땅속: 하나가 터지면 다른 화구의 압력이 오른다', () => {
    const { s, ctx, at } = setup();
    dig(s, 0.5, at, { x: at.x + 300, y: at.y });
    useVent(s, ctx, at);
    expect(ventsOf(s)[1].p).toBeCloseTo(0.5 + LINK, 5);
  });

  it('넷째 화구를 트면 가장 오래된 화구가 닫힌다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    dig(s, 0.1, { x: at.x - 200, y: at.y }, { x: at.x, y: at.y + 200 }, { x: at.x, y: at.y - 200 });
    mstate(s).ventCharges = 1;
    expect(useVent(s, ctx, { x: at.x + 200, y: at.y }).ok).toBe(true);
    expect(ventsOf(s)).toHaveLength(3);
    expect(ventsOf(s).some((v) => v.x === at.x - 200)).toBe(false);
  });

  it('줄화산 교리: 40% 넘게 찬 화구가 따라 터지고, 덜 찬 화구는 남는다', () => {
    const { s, ctx, at } = setup(10, 'vn_docChain');
    dig(s, 0.6, at, { x: at.x + 300, y: at.y }, { x: at.x + 600, y: at.y });
    ventsOf(s)[2].p = 0.2;
    useVent(s, ctx, at);
    run(s, ctx, 0.8);
    expect(ventsOf(s)[1].p).toBeLessThan(0.1);
    expect(ventsOf(s)[2].p).toBeGreaterThan(0.2);
  });

  it('새는 틈 교리: 반쯤 찬 화구는 곁에 적이 있을 때만 저절로 터진다', () => {
    const { s, ctx, at } = setup(10, 'vn_docLeak');
    dig(s, 0.6, at);
    run(s, ctx, 0.2);
    expect(ventsOf(s)[0].p).toBeGreaterThan(0.6);
    const e = foe(s, at.x, at.y), hp = e.hp;
    run(s, ctx, 0.1);
    expect(e.hp).toBeLessThan(hp);
    expect(ventsOf(s)[0].p).toBeLessThan(0.1);
  });

  it('깊은 화구 교리: 하나만 틀 수 있고 압력이 두 배까지 찬다', () => {
    const { s, ctx, at } = setup(15, 'vn_docDeep'), m = ventMech(s, 'player')!;
    expect(maxVents(s, m, 'player')).toBe(1);
    dig(s, 1.9, at);
    run(s, ctx, 3);
    expect(ventsOf(s)[0].p).toBe(DEEP.max);
    expect(burstDamage(s, m, 'player', 2) / burstDamage(s, m, 'player', 1)).toBeCloseTo(2 ** 1.3, 3);
  });

  it('압력 돋우기 · 더운 김: 튼 화구가 없으면 쓸 수 없고, 있으면 압력과 체력이 오른다', () => {
    const { s, ctx, at } = setup(), c = commanderById.get('velken')!;
    s.resources.ether = 500;
    const [, stoke, steam] = c.skills;
    expect(castIdle(s, stoke)).toBeTruthy();
    expect(castIdle(s, steam)).toBeTruthy();
    dig(s, 0.2, at);
    expect(castIdle(s, stoke)).toBeNull();
    const u = mine(s, at.x + 60, at.y); u.hp = u.stats.maxHp * 0.5;
    expect(castSkill(s, ctx, 1, at).ok).toBe(true);
    run(s, ctx, 0.1);
    expect(ventsOf(s)[0].p).toBeGreaterThan(0.59);
    expect(castSkill(s, ctx, 2, at).ok).toBe(true);
    run(s, ctx, 0.1);
    expect(u.hp).toBeGreaterThan(u.stats.maxHp * 0.62);
  });

  it('현무암 거수는 화구 곁에서 더 빨리 친다', () => {
    const { s, ctx, at } = setup();
    const near = mine(s, at.x + 100, at.y, 'vn_colossus'), far = mine(s, at.x - 500, at.y, 'vn_colossus');
    dig(s, 0.1, at);
    run(s, ctx, 1);
    expect(near.buffs.some((b) => b.key === 'vnWarm')).toBe(true);
    expect(far.buffs.some((b) => b.key === 'vnWarm')).toBe(false);
  });

  it('깨어난 산: 누른 곳 둘레의 적이 12초 동안 용암덩이를 맞고, 튼 화구도 모두 터진다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK);
    mine(s, at.x - 300, at.y);
    const far = foe(s, at.x + 330, at.y, 20000), out = foe(s, at.x + 900, at.y, 20000);
    const mid = foe(s, at.x + 10, at.y, 20000);
    dig(s, 0.1, { x: at.x, y: at.y + 200 });
    s.ult!.player!.charge = 1;
    expect(castUlt(s, ctx, 'player', { ...at }).ok).toBe(true);
    const outHp = out.hp;
    still(s, far); still(s, out);
    run(s, ctx, 1);
    expect(Math.hypot(mid.pos.x - at.x, mid.pos.y - at.y)).toBeGreaterThan(80);
    run(s, ctx, 5);
    expect(20000 - far.hp).toBeGreaterThan(300);
    expect(out.hp).toBe(outHp);
    expect(ventsOf(s)[0].last).toBeDefined();
    run(s, ctx, 8);
    expect(s.ultRuns?.some((r) => r.kind === 'wokenPeak') ?? false).toBe(false);
  });

  it('컴퓨터: 적이 몰려오면 화구를 트고, 가득 찬 화구에 적이 둘 걸리면 터뜨린다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 4; i++) mine(s, at.x, at.y + i * 30);
    for (let i = 0; i < 4; i++) foe(s, at.x + 240, at.y + i * 30);
    mstate(s).ventCharges = 1;
    expect(planVents(s, ctx, 'player')).toBe(true);
    expect(ventsOf(s)).toHaveLength(1);
    dig(s, 1, { x: at.x + 240, y: at.y + 40 });
    expect(planVents(s, ctx, 'player')).toBe(true);
    expect(ventsOf(s)[0].p).toBe(0);
  });

  it('안내: 화구를 한 번 터뜨릴 때까지 알려 준다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    expect(mechanicHint(s)?.key).toBe('vent-charge');
    mstate(s).ventCharges = 1;
    expect(mechanicHint(s)?.key).toBe('vent-ready');
    useVent(s, ctx, at);
    ventsOf(s)[0].p = 0.9;
    expect(mechanicHint(s)?.key).toBe('vent-ripe');
    useVent(s, ctx, at);
    expect(mechanicHint(s)).toBeNull();
  });
});
