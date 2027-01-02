import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import { CUE_SOUND, SKILL_SOUND } from '../src/arena/audio';
import { CALL, FADE, LOG, ROD, SKY, SURGE, boltMul, boltWord, rodsOf, type Bolt } from '../src/arena/bolt';
import { boltAim, boltSweep, dodgeBolt, rodside, steerBolt } from '../src/arena/boltai';
import { castBlock, castVoid } from '../src/arena/castwhy';
import { dangers } from '../src/arena/danger';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { openSpot } from '../src/arena/links';
import { MAP_H } from '../src/arena/map';
import { addUnit, autoAim, bodyOf, canCast, cast, dist, hurt, kindOf, stunned, towersOf, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';

/** 이르마: 벼락 기록과 네 스킬 */
const run = (a: ArenaState, sec: number, each?: () => void) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) { each?.(); stepArena(a); } };
const BIG = 9000, D = HEROES.irma;
/** 0 이르마 · 3 적(앞 200) · 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (foes: [HeroKey, HeroKey, HeroKey] = ['halvar', 'orr', 'lennox'], me: HeroKey = 'irma') => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'orr', 'velo'], enemy: foes } } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const t of a.b.units) t.cooldown = 1e9; const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; grown(a, o, 5); } run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.cooldown = 1e9; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.cooldown = 1e9; u.facing = u.turretAngle = 0;
  const m = at(1, s.x - 700, s.y); at(2, s.x - 900, s.y); const v = at(3, s.x + 200, s.y), w = at(4, s.x + 900, s.y), x = at(5, s.x + 900, s.y + 150);
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; o.lastHit = 1e9; } run(a, 0.12); for (const q of [v, w, x]) q.stats.maxHp = q.hp = BIG; h.cds.fill(0); return { a, h, u, s, v, w, x, m, foe: a.heroes[3] };
};
/** 평타 한 대를 쏘아 맞힌다 */
const shoot = (a: ArenaState, t: { uid: number }, hold = 1e9) => { const h = a.heroes[0], u = bodyOf(a, h)!; u.cooldown = 0; h.attack = true; h.focus = t.uid; const n = a.b.projectiles.length; run(a, 0.05); for (let i = 0; i < 30 && a.b.projectiles.length <= n; i++) stepArena(a); h.attack = false; u.cooldown = hold; run(a, 0.5); };
const man = (a: ArenaState, x: number, y: number, hp = BIG) => addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x, y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0 }, { hp, atk: 0, cd: 9, range: 0, speed: 0, body: 12 });
const plant = (a: ArenaState, x: number, y: number, n = 0): Bolt => { a.heroes[0].cds[0] = 0; expect(cast(a, a.heroes[0], 0, { x, y })).toBe(true); const p = rodsOf(a, a.heroes[0]).at(-1)!; p.n = n; return p; };

describe('이르마: 자료', () => {
  it('네 스킬에 소리가 있고, 설명의 숫자가 규칙과 같다', () => {
    const says = (t: string, ...w: Array<string | number>) => w.forEach((x) => expect(t, String(x)).toContain(String(x))), p = (v: number) => `${Math.round(v * 1000) / 10}%`, [q, w, e, r] = D.skills.map((s) => s.desc);
    for (const s of D.skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy(); for (const c of ['rodfill', 'boltmark', 'boltland', 'boltsky'] as const) expect(CUE_SOUND[c]).toBeTruthy();
    says(D.blurb, `${LOG.sec}초`, p(LOG.more)); says(q, `${ROD.sec}초`, `반경 ${ROD.r}`, '여섯', `${ROD.late}초`, `반경 ${ROD.blast}`, `${ROD.stun}초`); expect([ROD.full, ROD.most, D.skills[0].size]).toEqual([6, 2, ROD.r]);
    says(w, `${CALL.late}초`, `반경 ${D.skills[1].size}`, `${CALL.stun}초`, `반경 ${ROD.r}`); expect(ROD.feed).toBe(2); says(e, `${SURGE.late}초`, `반경 ${SURGE.r}`, `${SURGE.stun}초`, p(SURGE.each), p(SURGE.twice)); expect(D.skills[2].size).toBe(SURGE.r);
    says(r, `반경 ${SKY.r}`, `${SKY.gap}초`, `${SKY.n}개`, `${SKY.late}초`, `반경 ${SKY.blast}`, `${SKY.stun}초`, `${SKY.hold}초`, '네 번'); expect([SKY.most, D.skills[3].hits, D.skills[3].size]).toEqual([4, 4, SKY.r]);
    expect(D.range).toBeGreaterThanOrEqual(290); expect(D.range).toBeLessThanOrEqual(320); expect(D.skills.some((s) => s.use === 'dash')).toBe(false);
  });
});

describe('피뢰침', () => {
  it('둘까지 서고 더 세우면 오래된 것이 걷힌다. 20초 뒤에 걷히고 길을 막지 않는다', () => {
    const { a, h, u, s } = duo(); const one = plant(a, s.x + 100, s.y), two = plant(a, s.x + 100, s.y + 120); expect(rodsOf(a, h)).toEqual([one, two]); const three = plant(a, s.x + 200, s.y + 120); expect(rodsOf(a, h)).toEqual([two, three]);
    const units = a.b.units.length; h.move = { x: 1, y: 0 }; const x = u.pos.x; run(a, 1.5); expect(u.pos.x - x).toBeGreaterThan(130); h.move = { x: 0, y: 0 }; expect(a.b.units.length).toBe(units); run(a, ROD.sec); expect(rodsOf(a, h)).toEqual([]); run(a, FADE + 0.1); expect(a.bolts).toEqual([]);
  });
  it('반경 안의 적을 평타로 치면 번개가 하나씩 모이고, 밖이면 모이지 않는다', () => {
    const { a, v, s } = duo(); const p = plant(a, s.x + 200, s.y + 100); shoot(a, v); expect(p.n).toBe(1); shoot(a, v); expect(p.n).toBe(2); v.pos = { x: s.x + 50, y: s.y - 260 }; shoot(a, v); expect(p.n).toBe(2);
    const { a: b, v: t, s: c } = duo(), near = plant(b, c.x + 150, c.y + 60), also = plant(b, c.x + 200, c.y - 80); shoot(b, t); expect([near.n, also.n]).toEqual([1, 1]);
  });
  it('여섯이 차면 영웅부터 골라 0.5초 뒤 벼락이 떨어져 묶고, 0부터 다시 모은다', () => {
    const { a, v, s } = duo(); const men = [0, 1, 2].map((i) => man(a, s.x + 240 + i * 14, s.y + 200)); const p = plant(a, s.x + 200, s.y + 100, 5); run(a, 0.3); shoot(a, v); const hp = v.hp; expect(p.n).toBe(0); const b = a.bolts.find((q) => q.kind === 'strike')!; expect(dist(b.pos, v.pos)).toBeLessThan(2);
    run(a, ROD.late); expect(hp - v.hp).toBeGreaterThan(40); expect(stunned(a, v)).toBe(true); expect(men.every((m) => m.hp === BIG)).toBe(true);
  });
  it('영웅이 없으면 병사가 몰린 곳에 떨어지고, 고를 적이 없으면 기다린다. 포탑은 고르지 않는다', () => {
    const { a, v, s, u } = duo(); v.pos = { x: s.x + 900, y: s.y }; const p = plant(a, s.x + 200, s.y, 6); run(a, 1.5); expect(p.n).toBe(6); const lone = man(a, s.x + 60, s.y + 60), men = [0, 1, 2].map((i) => man(a, s.x + 240 + i * 14, s.y + 100)); run(a, 0.7); expect(p.n).toBe(0); expect(men.every((m) => m.hp < BIG)).toBe(true); expect(lone.hp).toBe(BIG);
    const t = towersOf(a, 'enemy')[0]; a.b.units = a.b.units.filter((x) => kindOf(a, x) !== 'melee'); u.pos = { x: t.pos.x - 250, y: t.pos.y }; run(a, 0.1); const q = plant(a, t.pos.x - 120, t.pos.y, 6); run(a, 1.5); expect(q.n).toBe(6);
  });
  it('묶이는 시간과 피해는 세운 때의 단계를 따르고, 이르마가 쓰러져도 남은 피뢰침은 벼락을 부른다', () => {
    const { a, u, v, s, m } = duo(); const p = plant(a, s.x + 200, s.y, 0); run(a, 0.3); hurt(a, u, 1e6, { hero: 3, uid: v.uid }); m.pos = { x: s.x, y: s.y }; run(a, 0.1); expect(bodyOf(a, a.heroes[0])).toBeNull(); const hp = v.hp; p.n = 6; run(a, 0.8); expect(v.hp).toBeLessThan(hp); expect(p.gone).toBe(0);
  });
});

describe('벼락 기록', () => {
  it('벼락에 맞은 적은 6초 동안 이르마에게만 피해를 12% 더 입는다', () => {
    const { a, h, v, s } = duo(); cast(a, h, 1, { ...v.pos }); const hit = (by: number) => { const was = v.hp; hurt(a, v, 100, { hero: by, uid: a.heroes[by].uid }); const d = was - v.hp; v.hp = BIG; return d; }; const mine = hit(0), mate = hit(1); run(a, CALL.late + 0.1);
    expect(boltMul(a, h, a.info.get(v.uid))).toBeCloseTo(1 + LOG.more); expect(hit(0) / mine).toBeCloseTo(1 + LOG.more, 2); expect(hit(1) / mate).toBeCloseTo(1, 2); expect(boltWord(a, v)).toBe('벼락 기록'); void s;
    run(a, LOG.sec); expect(boltMul(a, h, a.info.get(v.uid))).toBe(1); expect(boltWord(a, v)).toBe('');
  });
  it('네 벼락이 모두 기록을 남긴다', () => {
    for (const i of [0, 1, 2, 3]) { const { a, h, v, s } = duo(); if (i === 0) plant(a, s.x + 200, s.y, 6); else { if (i === 2) { plant(a, s.x + 200, s.y); } cast(a, h, i, { ...v.pos }); } run(a, 1.5); expect(a.info.get(v.uid)!.logged, String(i)).toBeTruthy(); }
  });
});

describe('벼락 예고', () => {
  it('1초 뒤에 떨어져 0.9초 묶고 곁의 피뢰침에 번개 둘을 준다. 그 안에 벗어나면 맞지 않는다', () => {
    const { a, h, v, s } = duo(), p = plant(a, s.x + 200, s.y + 120); cast(a, h, 1, { ...v.pos }); run(a, CALL.late - 0.1); expect(v.hp).toBe(BIG); run(a, 0.15); expect(v.hp).toBeLessThan(BIG); expect(stunned(a, v)).toBe(true); expect(p.n).toBe(2); run(a, CALL.stun - 0.15); expect(stunned(a, v)).toBe(true); run(a, 0.2); expect(stunned(a, v)).toBe(false);
    const z = duo(); cast(z.a, z.h, 1, { ...z.v.pos }); z.foe.move = { x: 0, y: 1 }; run(z.a, 1.2); expect(z.v.hp).toBe(BIG);
  });
  it('짧게 누르면 걷는 적의 앞을 내다본다', () => { const { a, h, v, foe } = duo(); foe.move = { x: 0, y: 1 }; run(a, 0.5); const p = autoAim(a, h, 1); expect(p.y - v.pos.y).toBeGreaterThan(60); cast(a, h, 1, p); run(a, 1.1); expect(v.hp).toBeLessThan(BIG); });
});

describe('방전', () => {
  it('피뢰침이 없으면 쓰이지 않고 까닭을 알리며 대기 시간도 돌지 않는다', () => {
    const { a, h, u, s, v } = duo(); expect(canCast(a, h, 2)).toBe(false); expect(castBlock(a, h, 2)).toContain('피뢰침이 없습니다'); expect(cast(a, h, 2, u.pos)).toBe(false); expect(h.cds[2]).toBe(0);
    plant(a, s.x + 200, s.y); expect(canCast(a, h, 2)).toBe(true); expect(castBlock(a, h, 2)).toBe(''); expect(castVoid(a, h, 2)).toBe(false); v.pos = { x: s.x + 900, y: s.y }; expect(castVoid(a, h, 2)).toBe(true); expect(castVoid(a, h, 0)).toBe(false);
  });
  it('모인 번개만큼 세지고, 쓰면 0이 되며 피뢰침은 남는다', () => {
    const fire = (n: number) => { const { a, h, v, s, u } = duo(), p = plant(a, s.x + 200, s.y + 60, n); expect(cast(a, h, 2, u.pos)).toBe(true); expect(p.n).toBe(0); run(a, 0.3); expect(stunned(a, v)).toBe(true); expect(rodsOf(a, h)).toEqual([p]); return BIG - v.hp; };
    expect(fire(5) / fire(0)).toBeCloseTo(1 + SURGE.each * 5, 1);
  });
  it('두 피뢰침에 겹쳐 맞으면 두 번째는 절반이고, 센 쪽을 먼저 맞는다', () => {
    const fire = (two: boolean) => { const { a, h, v, s, u } = duo(); if (two) plant(a, s.x + 250, s.y - 60, 0); plant(a, s.x + 200, s.y + 60, 4); cast(a, h, 2, u.pos); run(a, 0.3); return BIG - v.hp; }, one = fire(false), base = one / (1 + SURGE.each * 4); expect(fire(true)).toBeCloseTo(one + base * SURGE.twice * (1 + LOG.more), -1);
  });
});

describe('하늘이 고른 자리', () => {
  it('체력이 많은 영웅부터 골라 번갈아 떨어지고, 한 영웅은 넷까지, 묶임은 모두 1초까지다', () => {
    const { a, h, u, v, w, x, s } = duo(); w.pos = { x: s.x + 300, y: s.y + 200 }; x.pos = { x: s.x + 300, y: s.y - 200 }; w.hp = 8000; x.hp = 7000; expect(cast(a, h, 3, u.pos)).toBe(true); const order: number[] = [], seen = new Set<number>(), held = new Map<number, number>();
    run(a, 5, () => { for (const p of a.bolts) if (p.kind === 'strike' && !seen.has(p.id)) { seen.add(p.id); order.push([v, w, x].findIndex((t) => dist(t.pos, p.pos) < 2)); } for (const t of [v, w, x]) if (stunned(a, t)) held.set(t.uid, (held.get(t.uid) ?? 0) + 1 / 30); });
    expect(order.length).toBe(SKY.n); expect(order.slice(0, 2)).toEqual([0, 1]); for (const i of [0, 1, 2]) expect(order.filter((n) => n === i).length).toBeLessThanOrEqual(SKY.most); expect(order.slice(0, 8).every((n, i) => !i || n !== order[i - 1])).toBe(true); for (const s of held.values()) expect(s).toBeLessThanOrEqual(SKY.hold + 0.25);
  });
  it('영웅이 하나면 넷까지만 맞고 나머지는 병사에게 떨어진다. 병사도 없으면 떨어지지 않는다', () => {
    const go = (men: number) => { const { a, h, u, v, s } = duo(), l = Array.from({ length: men }, (_, i) => man(a, s.x + 100 + i * 60, s.y + 220)); cast(a, h, 3, u.pos); let n = 0; const ids = new Set<number>(); run(a, 5, () => { for (const p of a.bolts) if (p.kind === 'strike' && !ids.has(p.id)) { ids.add(p.id); if (dist(p.pos, v.pos) < 2) n++; } }); return { n, all: ids.size, l }; };
    const one = go(3); expect(one.n).toBe(SKY.most); expect(one.all).toBe(SKY.n); expect(one.l.every((m) => m.hp < BIG)).toBe(true); const none = go(0); expect([none.n, none.all]).toEqual([SKY.most, SKY.most]);
  });
  it('표시가 뜬 뒤 걸으면 일부는 피하고, 포탑에는 떨어지지 않고, 쓰러지면 멈춘다', () => {
    const { a, h, u, foe, v, s } = duo(); v.pos = { x: s.x - 180, y: s.y + 20 }; foe.move = { x: 1, y: 0 }; cast(a, h, 3, u.pos); run(a, 5); const got = (BIG - v.hp); const still = duo(); cast(still.a, still.h, 3, still.u.pos); run(still.a, 5); expect(got).toBeLessThan((BIG - still.v.hp) * 0.8);
    const z = duo(), t = towersOf(z.a, 'enemy')[0]; z.u.pos = { x: t.pos.x - 300, y: t.pos.y }; z.v.pos = { x: t.pos.x - 30, y: t.pos.y }; const hp = t.hp; cast(z.a, z.h, 3, z.u.pos); run(z.a, 5); expect(t.hp).toBe(hp); expect(z.v.hp).toBeLessThan(BIG);
    const y = duo(); cast(y.a, y.h, 3, y.u.pos); run(y.a, 1); hurt(y.a, y.u, 1e6, { hero: 3, uid: y.v.uid }); run(y.a, 0.6); const was = y.v.hp; run(y.a, 3); expect(y.v.hp).toBeGreaterThanOrEqual(was);
  });
  it('피뢰침 곁에 떨어진 벼락은 번개 둘을 준다', () => { const { a, h, u, s } = duo(), p = plant(a, s.x + 200, s.y); cast(a, h, 3, u.pos); run(a, SKY.dark + SKY.late + 0.1); expect(p.n).toBe(2); });
});

describe('컴퓨터와 저장', () => {
  it('적의 벼락은 위험 자리로 뜨고, 컴퓨터는 비켜 간다', () => {
    const { a, v } = duo(['irma', 'orr', 'lennox'], 'velo'), f = a.heroes[3], u = bodyOf(a, a.heroes[0])!; f.cds.fill(0); cast(a, f, 1, { x: u.pos.x + 20, y: u.pos.y }); run(a, 0.3); expect(dangers(a, u.pos).some((z) => dist(z.pos, u.pos) < 25 && z.r === D.skills[1].size)).toBe(true); void v;
    const p = a.bolts.find((q) => q.kind === 'strike')!, g = dodgeBolt(a, a.heroes[0], u, p)!; expect(Math.cos(g)).toBeLessThan(-0.9); expect(dodgeBolt(a, a.heroes[0], { ...u, pos: { x: u.pos.x - 300, y: u.pos.y } }, p)).toBeNull();
  });
  it('싸움이 붙기 전에 길목에 피뢰침을 세우고, 선 자리에는 겹쳐 세우지 않는다', () => { const { a, h, v, s } = duo(); v.pos = { x: s.x + 420, y: s.y }; run(a, 0.1); steerBolt(a, h); const l = rodsOf(a, h); expect(l.length).toBe(1); expect(l[0].pos.x).toBeGreaterThan(s.x + 200); expect(rodside(a, h, v.pos)).toBe(true); h.cds[0] = 0; h.brain.castAt = 0; steerBolt(a, h); expect(rodsOf(a, h)).toEqual(l); });
  it('파고드는 적에게는 벼락 예고를 내 앞에 쓰고, 방전은 모였거나 쫓길 때만 쓴다', () => {
    const { a, h, u, v, foe, s } = duo(); v.pos = { x: s.x + 150, y: s.y }; const near = [{ h: foe, u: v, d: 150 }], see = (fleeing = false) => ({ t: near[0], near, hit: near, fleeing, thin: 1, tower: false, lead: (t: typeof v) => ({ ...t.pos }) }); const q = boltAim(a, h, u, D.skills[1], see())!; expect(q.x).toBeLessThan(v.pos.x - 30); expect(q.x).toBeGreaterThan(s.x);
    v.pos = { x: s.x + 250, y: s.y }; near[0].d = 250; const p = plant(a, s.x + 200, s.y, 1); expect(boltAim(a, h, u, D.skills[2], see())).toBeNull(); expect(boltAim(a, h, u, D.skills[2], see(true))).not.toBeNull(); p.n = 4; expect(boltAim(a, h, u, D.skills[2], see())).not.toBeNull();
    a.bolts = []; for (let i = 0; i < 4; i++) man(a, s.x + 200 + i * 20, s.y); run(a, 0.1); expect(boltSweep(a, h, u, D.skills[0])).not.toBeNull();
  });
  it('컴퓨터끼리 한 판: 스킬 넷을 모두 쓴다', () => {
    const a = createArena({ hero: 'irma', seed: 5, auto: true, map: 'glacia', teams: { player: ['irma', 'velo', 'lennox'], enemy: ['halvar', 'irma', 'orr'] } } as never), used = new Set<string>(); let logs = 0;
    for (let n = 0; n < 30 * 480 && !a.winner; n++) { stepArena(a); for (const p of a.bolts) used.add(p.kind === 'strike' ? p.from! : p.kind); for (const h of a.heroes) { const i = a.info.get(h.uid ?? -1); if (i?.logged?.at === a.b.time) logs++; expect(Number.isFinite(bodyOf(a, h)?.hp ?? 0)).toBe(true); } }
    expect([...used].sort()).toEqual(['call', 'rod', 'sky', 'surge']); expect(logs).toBeGreaterThan(10);
  }, 120000);
  it('적어 두었다 되살려도 똑같이 흐른다', () => {
    const play = (cut: boolean) => { const o = duo(); let a = o.a; plant(a, o.s.x + 200, o.s.y, 5); cast(a, o.h, 3, o.u.pos); cast(a, o.h, 1, { ...o.v.pos }); run(a, 0.9); if (cut) a = fromText(toText(a)); a.heroes[0].cds[2] = 0; cast(a, a.heroes[0], 2, { x: 0, y: 0 }); run(a, 4); return JSON.stringify([a.b.units.map((u) => [u.uid, u.hp, u.pos]), a.bolts, [...a.info].map(([k, i]) => [k, i.logged])]); }; expect(play(true)).toBe(play(false));
  });
});
