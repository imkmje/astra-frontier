/* 5.102: 라엘 (천인 · 별지기) — 별 띄우기 · 별자리 세기 · 안과 밖 · 지는 별 · 교리 셋 · 별똥별 · 별빛 내리기 · 별자리 옮기기 · 천구의 · 북극성 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { mstate } from '../src/engine/mechanics';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { keyedBuff } from '../src/engine/fear';
import { BASE_SIDE, K_MAX, K_MIN, STAR_KEY, insideRing, maxStars, moveStars, ringOf, starAt, starCharges, starMech, starPower, starShower, starSpot, starsOf, useStar } from '../src/engine/stars';
import { castIdle } from '../src/engine/castReady';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import type { BattleState, UnitState, Vec2 } from '../src/engine/types';

function setup(level = 10, doctrineId?: string, main = 'rael') {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: main, deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#c9d4ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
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
const mine = (s: BattleState, x: number, y: number, id = 'rl_acolyte') => still(s, spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!);
const foe = (s: BattleState, x: number, y: number, hp = 5000, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: hp - u.stats.maxHp }, { stat: 'moveSpeed', op: 'mul', value: -1 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp;
  return u;
};
const tri = (c: Vec2, side: number): Vec2[] => [0, 1, 2].map((i) => { const t = (i / 3) * Math.PI * 2 - Math.PI / 2, r = side / Math.sqrt(3); return { x: c.x + Math.cos(t) * r, y: c.y + Math.sin(t) * r }; });
/** 별을 곧바로 띄운다 (충전 무시) */
const hang = (s: BattleState, ...ps: Vec2[]) => { mstate(s).stars = ps.map((p) => ({ ...p, born: s.time, until: s.time + 45 })); };
const blessed = (u: UnitState) => u.buffs.find((b) => b.key === STAR_KEY);

describe('라엘 (5.102)', () => {
  it('데이터: 천인 기원, 순서 52, 병력 셋, 별자리 잇기, 북극성', () => {
    const c = commanderById.get('rael')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['라엘', '별지기', '천인', 52]);
    expect(c.units.map((u) => u.id)).toEqual(['rl_acolyte', 'rl_lantern', 'rl_orrery']);
    expect(c.mechanic?.type).toBe('stars');
    expect(c.ultimate?.special?.kind).toBe('poleStar');
    expect(c.skills.map((k) => k.id)).toEqual(['rl_fall', 'rl_shower', 'rl_move']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    expect(pairOf('rael', 'cecilia')?.kind).toBe('전우');
  });

  it('별은 9초마다 하나씩 셋까지 모이고, 내 병력 곁에만 띄울 수 있다', () => {
    const { s, ctx, at } = setup();
    mine(s, at.x, at.y);
    expect(useStar(s, ctx, at)).toEqual({ ok: false, reason: 'charge' });
    run(s, ctx, 9.2);
    expect(starCharges(s)).toBe(1);
    expect(useStar(s, ctx, { x: at.x + 900, y: at.y })).toEqual({ ok: false, reason: 'noTarget' });
    run(s, ctx, 24);
    expect(starCharges(s)).toBe(3);
    for (const p of tri(at, 300)) expect(useStar(s, ctx, p).ok).toBe(true);
    expect([starsOf(s).length, starCharges(s), mstate(s).starLinks]).toEqual([3, 0, 1]);
  });

  it('작은 별자리는 세고 큰 별자리는 약하다 (0.6~1.6배)', () => {
    const { s, at } = setup();
    const k = (side: number) => starPower(s, 'player', tri(at, side));
    expect(k(BASE_SIDE)).toBeCloseTo(1);
    expect(k(BASE_SIDE * 0.8)).toBeCloseTo(1.25);
    expect(k(60)).toBe(K_MAX);
    expect(k(2000)).toBe(K_MIN);
    expect(starPower(s, 'player', tri(at, 300).slice(0, 2))).toBe(0);
  });

  it('안쪽 판정: 선 바깥 40까지 안, 별 넷도 선이 엇갈리지 않는다', () => {
    const at = { x: 500, y: 500 }, r = ringOf(tri(at, 300));
    expect(insideRing(at, r)).toBe(true);
    expect(insideRing({ x: 500, y: 500 + 87 + 35 }, r)).toBe(true);
    expect(insideRing({ x: 500, y: 500 + 87 + 60 }, r)).toBe(false);
    const sq = ringOf([{ x: 0, y: 0 }, { x: 200, y: 200 }, { x: 200, y: 0 }, { x: 0, y: 200 }]);
    expect(insideRing({ x: 100, y: 10 }, sq, 0) && insideRing({ x: 10, y: 100 }, sq, 0) && insideRing({ x: 190, y: 100 }, sq, 0)).toBe(true);
  });

  it('안의 아군만 세지고, 안의 적만 타며 느려진다', () => {
    const { s, ctx, at } = setup();
    const a = mine(s, at.x, at.y), far = mine(s, at.x - 380, at.y);
    const e = foe(s, at.x + 30, at.y), out = foe(s, at.x + 420, at.y);
    hang(s, ...tri(at, BASE_SIDE));
    const h = e.hp, ho = out.hp;
    run(s, ctx, 2);
    expect(blessed(a)?.modifiers.map((m) => m.value)[0]).toBeCloseTo(0.16);
    expect(blessed(far)).toBeUndefined();
    expect(h - e.hp).toBeGreaterThan(20); expect(h - e.hp).toBeLessThan(28);
    expect(e.slowFactor).toBeCloseTo(0.85);
    expect(out.hp).toBe(ho);
    mstate(s).stars = [];
    run(s, ctx, 1.6);
    expect(blessed(a)).toBeUndefined();
  });

  it('패시브 지는 별: 밀려나거나 시간이 다한 별이 떨어져 피해를 준다. 교리를 고르면 떨어지지 않는다', () => {
    for (const doc of [undefined, 'rl_docRain']) {
      const { s, ctx, at } = setup(20, doc);
      mine(s, at.x, at.y);
      const p = { x: at.x + 250, y: at.y }, e = foe(s, p.x, p.y);
      hang(s, p, { x: at.x - 200, y: at.y }, { x: at.x - 200, y: at.y + 30 });
      mstate(s).starCharges = 1;
      const h = e.hp;
      expect(useStar(s, ctx, { x: at.x - 200, y: at.y - 40 }).ok).toBe(true);
      expect(starsOf(s).length).toBe(3);
      if (doc) expect(e.hp).toBe(h); else expect(h - e.hp).toBeGreaterThan(60);
    }
    const { s, ctx, at } = setup();
    const e = foe(s, at.x, at.y), h = e.hp;
    hang(s, at); starsOf(s)[0].until = s.time + 0.1;
    run(s, ctx, 0.3);
    expect(starsOf(s).length).toBe(0);
    expect(e.hp).toBeLessThan(h - 60);
  });

  it('넷째 별 교리: 넷까지 뜨고 넓이를 60%로 셈한다', () => {
    const { s, ctx, at } = setup(20, 'rl_docFour');
    mine(s, at.x, at.y);
    expect(maxStars(s, starMech(s, 'player')!, 'player')).toBe(4);
    const sq = [[-160, -160], [160, -160], [160, 160], [-160, 160]].map(([x, y]) => ({ x: at.x + x, y: at.y + y }));
    for (const p of sq) { mstate(s).starCharges = 1; useStar(s, ctx, p); }
    expect(starsOf(s).length).toBe(4);
    const plain = setup();
    expect(starPower(s, 'player')).toBeCloseTo(starPower(plain.s, 'player', sq) / Math.sqrt(0.6), 2);
  });

  it('유성우 교리: 아군 강화 대신 안의 가장 튼튼한 적에게 유성이 떨어진다', () => {
    const { s, ctx, at } = setup(20, 'rl_docRain');
    const a = mine(s, at.x, at.y), big = foe(s, at.x + 60, at.y, 9000), weak = foe(s, at.x - 120, at.y + 60, 4000);
    hang(s, ...tri(at, BASE_SIDE));
    const hb = big.hp, hw = weak.hp;
    run(s, ctx, 5);
    expect(blessed(a)).toBeUndefined();
    // 큰 적은 유성만큼 더 다친다 (둘 다 별빛과 천인의 후광에 타므로 차이만 본다)
    expect((hb - big.hp) - (hw - weak.hp)).toBeGreaterThan(60);
    const f = s.starFx!.filter((x) => x.kind === 'meteor');
    expect(f.length).toBeGreaterThan(1); expect(f.every((x) => Math.hypot(x.x - big.pos.x, x.y - big.pos.y) < 5)).toBe(true);
  });

  it('따라오는 별 교리: 모양을 지킨 채 부대를 쫓고 효과가 20% 약하다', () => {
    const { s, ctx, at } = setup(20, 'rl_docFollow');
    mine(s, at.x + 300, at.y);
    const t = tri(at, BASE_SIDE); hang(s, ...t);
    expect(starPower(s, 'player')).toBeCloseTo(0.8);
    run(s, ctx, 2);
    const st = starsOf(s);
    expect(st[0].x - t[0].x).toBeGreaterThan(100); expect(st[0].x - t[0].x).toBeLessThan(130);
    expect(st[1].x - st[0].x).toBeCloseTo(t[1].x - t[0].x, 3);
  });

  it('별똥별: 0.8초 뒤 떨어지고, 별자리 안이면 50% 더 아프다', () => {
    const hit = (inside: boolean) => {
      const { s, ctx, at } = setup();
      mine(s, at.x - 40, at.y);
      const e = foe(s, at.x + 200, at.y);
      if (inside) hang(s, ...tri({ x: at.x + 200, y: at.y }, BASE_SIDE));
      s.resources.ether = 500;
      expect(castSkill(s, ctx, 0, { x: at.x + 200, y: at.y }).ok).toBe(true);
      const h = e.hp; run(s, ctx, 0.5); const mid = h - e.hp;
      expect(mid).toBeLessThan(12);
      run(s, ctx, 0.6); return h - e.hp;
    };
    const plain = hit(false), star = hit(true);
    expect(plain).toBeGreaterThan(120);
    expect(star / plain).toBeGreaterThan(1.4);
  });

  it('별빛 내리기: 별자리 안의 아군만 회복, 별이 없으면 까닭을 알린다', () => {
    const { s, at } = setup();
    const a = mine(s, at.x, at.y), far = mine(s, at.x - 390, at.y), e = foe(s, at.x + 20, at.y);
    a.hp = far.hp = 50;
    const sk = commanderById.get('rael')!.skills;
    expect(castIdle(s, sk[1])).toBeTruthy(); expect(castIdle(s, sk[2])).toBeTruthy();
    hang(s, ...tri(at, BASE_SIDE));
    expect(castIdle(s, sk[1])).toBeNull();
    starShower(s, 'player', { kind: 'starShower', radius: 140, heal: 0.14, slow: 0.4, duration: 3 });
    expect(a.hp).toBeCloseTo(50 + a.stats.maxHp * 0.14); expect(far.hp).toBe(50);
    expect(e.slowFactor).toBeCloseTo(0.6);
  });

  it('별자리 옮기기: 모양 그대로 옮기고 수명이 는다', () => {
    const { s, at } = setup();
    const t = tri(at, 300); hang(s, ...t); const u0 = starsOf(s)[0].until;
    moveStars(s, 'player', { x: at.x + 500, y: at.y + 50 }, 12);
    const st = starsOf(s);
    expect(st[0].x - t[0].x).toBeCloseTo(500); expect(st[1].y - t[1].y).toBeCloseTo(50);
    expect(st[0].until - u0).toBeCloseTo(12);
  });

  it('천구의는 별자리 안에서 공격 속도가 30% 오른다', () => {
    const { s, ctx, at } = setup();
    const o = mine(s, at.x, at.y, 'rl_orrery');
    run(s, ctx, 0.5); const cd = o.stats.attackCooldown;
    hang(s, ...tri(at, BASE_SIDE));
    run(s, ctx, 1);
    expect(cd / o.stats.attackCooldown).toBeCloseTo(1.3, 1);
  });

  it('북극성: 지도 어디나 별자리 안이 되고 별이 떨어진다', () => {
    const { s, ctx, at } = setup(20);
    const a = mine(s, at.x, at.y), e = foe(s, at.x + 700, at.y, 20000);
    s.ult!.player!.charge = 1;
    expect(ULT_UNLOCK).toBeLessThanOrEqual(20);
    expect(starAt(s, 'player', e.pos)).toBe(0);
    expect(castUlt(s, ctx, 'player', at)).toBeTruthy();
    const h = e.hp; run(s, ctx, 5);
    expect(starAt(s, 'player', e.pos)).toBe(1);
    expect(blessed(a)).toBeTruthy();
    expect(h - e.hp).toBeGreaterThan(400);
    run(s, ctx, 11);
    expect(starAt(s, 'player', e.pos)).toBe(0);
    run(s, ctx, 1); expect(blessed(a)).toBeUndefined();
  });

  it('컴퓨터는 싸움을 감싸는 자리에 별을 띄우고, 감싸고 나면 아낀다. 안내 글도 있다', () => {
    const { s, ctx, at } = setup();
    for (let i = 0; i < 4; i++) mine(s, at.x, at.y - 60 + i * 40);
    expect(starSpot(s, ctx, 'player')).toBeNull();
    for (let i = 0; i < 4; i++) foe(s, at.x + 150, at.y - 60 + i * 40);
    for (let i = 0; i < 3; i++) { mstate(s).starCharges = 1; const p = starSpot(s, ctx, 'player')!; expect(p).toBeTruthy(); expect(useStar(s, ctx, p).ok).toBe(true); }
    expect(starAt(s, 'player', { x: at.x + 60, y: at.y })).toBeGreaterThan(0.7);
    mstate(s).starCharges = 1; expect(starSpot(s, ctx, 'player')).toBeNull();
    expect(mechanicHint(s)).toBeNull(); // 한 번 이었으면 그만 알린다
    const f = setup(); mine(f.s, f.at.x, f.at.y);
    expect(mechanicHint(f.s)?.key).toBe('star-charge');
    mstate(f.s).starCharges = 1; useStar(f.s, f.ctx, f.at); mstate(f.s).starCharges = 1;
    expect(mechanicHint(f.s)).toMatchObject({ key: 'star-ready', now: true });
  });
});
