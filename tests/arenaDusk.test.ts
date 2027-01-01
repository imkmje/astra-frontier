import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { dangers } from '../src/arena/danger';
import { skillNow } from '../src/arena/dread';
import { CHARGE, FADE, GLOW, SUNSET, SWEEP, WRAP, duskWord, newDusk, ripe, setGlow } from '../src/arena/dusk';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { cocoonOf, openSpot } from '../src/arena/links';
import { MAP_H, MAP_IDS } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { ORIGINALS, loadoutKey } from '../src/arena/originals';
import { addUnit, bodyOf, cast, dist, give, hurt, kindOf, stun, stunned, type ArenaState } from '../src/arena/rules';
import { createArena } from './calmArena';
import { stepArena } from '../src/arena/sim';
import { fromText, pack, toText, unpack } from '../src/arena/snapshot';
import { commanders } from '../src/data/roster';

/** 베스페르: 노을과 네 스킬 */
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
const BIG = 9000;
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: HeroKey = 'vesper', foe: HeroKey = 'halvar', full = false) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] } } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const t of a.b.units) t.cooldown = 1e9; const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) give(a, o, 9999, 0); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.cooldown = 1e9; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.cooldown = 1e9; u.facing = u.turretAngle = 0;
  const m = at(1, s.x - 900, s.y); at(2, s.x - 900, s.y + 150); const v = at(3, s.x + 70, s.y), w = at(4, s.x + 900, s.y); at(5, s.x + 900, s.y + 150);
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(a, 0.12); for (const x of [v, w]) x.stats.maxHp = x.hp = BIG; if (full) setGlow(a, h, 100); return { a, h, u, s, v, w, m, foe: a.heroes[3], mate: a.heroes[1] };
};
const mob = (a: ArenaState, x: number, y: number) => { const t = addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x, y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 } as never, { hp: BIG, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; return t; };

describe('베스페르: 노을', () => {
  it('원작 사령관 자료에는 없고, 아레나가 따로 지닌 자료로 판을 연다', () => { expect(commanders.some((c) => (c.id as string) === 'vesper')).toBe(false); expect(ORIGINALS.get('vesper')!.name).toBe('베스페르'); expect(commanders.some((c) => c.id === loadoutKey('vesper'))).toBe(true); });
  it('맞히거나 맞으면 차오르고, 한꺼번에 차지 않으며, 싸움이 멎으면 천천히 진다', () => {
    const { a, h, u, v } = duo(); expect(h.dusk.glow).toBe(0); hurt(a, v, 5, { hero: 0, uid: u.uid }); expect(h.dusk.glow).toBeCloseTo(GLOW.hit); run(a, 1); hurt(a, u, 5, { hero: 3, uid: v.uid }); expect(h.dusk.glow).toBeCloseTo(GLOW.hit + GLOW.hurt);
    const t = mob(a, u.pos.x + 60, u.pos.y + 40); run(a, 1); const g = h.dusk.glow; hurt(a, t, 5, { hero: 0, uid: u.uid }); expect(h.dusk.glow - g).toBeCloseTo(GLOW.tap); run(a, 1); const g2 = h.dusk.glow; for (let i = 0; i < 30; i++) hurt(a, v, 1, { hero: 0, uid: u.uid }); expect(h.dusk.glow - g2).toBeCloseTo(GLOW.gulp);
    const g3 = h.dusk.glow; run(a, GLOW.calm - 0.2); expect(h.dusk.glow).toBeCloseTo(g3); run(a, 2.2); expect(h.dusk.glow).toBeLessThan(g3 - GLOW.fade * 1.5); expect(h.dusk.glow).toBeGreaterThan(0); run(a, 20); expect(h.dusk.glow).toBe(0);
  });
  it('빠르게 차는 것도 끝이 있다: 쉬지 않고 싸워도 가득 차는 데 네 초는 걸린다', () => { const { a, h, u, v } = duo(); let t = 0; while (!ripe(h) && t < 20) { hurt(a, v, 1, { hero: 0, uid: u.uid }); hurt(a, u, 1, { hero: 3, uid: v.uid }); run(a, 0.1); t += 0.1; } expect(t).toBeGreaterThan(4); expect(t).toBeLessThan(7); expect(duskWord(a, u)).toBe('노을 가득'); });
  it('가득 차면 다음 스킬 하나만 거친 모습으로 나가고 노을이 비워진다. 일몰은 노을을 쓰지 않고 채운다', () => {
    for (const i of [0, 1, 2] as const) { const { a, h, v } = duo('vesper', 'halvar', true); cast(a, h, i, v.pos); expect(a.dusks[0].up, String(i)).toBe(true); expect(h.dusk.glow).toBeLessThan(20); run(a, 0.1); h.cds.fill(0); a.dusks = []; h.dusk = newDusk(); cast(a, h, i, v.pos); expect(a.dusks[0]?.up).toBe(false); }
    const { a, h, v } = duo(); cast(a, h, 3, v.pos); expect(ripe(h)).toBe(true); run(a, 0.1); cast(a, h, 1, v.pos); expect(a.dusks.find((p) => p.kind === 'sweep')!.up).toBe(true); expect(ripe(h)).toBe(false);
  });
  it('쓰러지면 노을이 비고 돌진이 멎는다. 다른 영웅은 노을이 없다', () => { const { a, h, u, v } = duo('vesper', 'halvar', true); hurt(a, u, 1e8, { hero: 3, uid: v.uid }); run(a, 0.1); expect(h.dusk.glow).toBe(0); const q = duo('velo'); hurt(q.a, q.v, 10, { hero: 0, uid: q.u.uid }); setGlow(q.a, q.h, 100); expect(q.h.dusk.glow).toBe(0); });
});

describe('베스페르: 스킬', () => {
  it('거울 돌진: 첫 영웅에게 부딪혀 멈추고 밀어낸다. 노을이면 번쩍임이 둘레를 묶는다', () => {
    const { a, h, u, v, s, w } = duo(); v.pos = { x: s.x + 170, y: s.y }; w.pos = { x: s.x + 250, y: s.y + 60 }; cast(a, h, 0, v.pos); run(a, 0.5); expect(v.hp).toBeLessThan(BIG); expect(v.pos.x - s.x).toBeGreaterThan(170 + CHARGE.push * 0.7); expect(u.pos.x).toBeLessThan(v.pos.x); expect(u.pos.x).toBeGreaterThan(s.x + 90); expect(stunned(a, v)).toBe(false); expect(v.slowFactor).toBeCloseTo(1 - CHARGE.slow); expect(w.hp).toBe(BIG);
    const g = duo('vesper', 'halvar', true); expect(skillNow(g.a, g.h, 0).range).toBe(HEROES.vesper.skills[0].range + CHARGE.far); g.v.pos = { x: g.s.x + 170, y: g.s.y }; g.w.pos = { x: g.s.x + 220, y: g.s.y + 60 }; cast(g.a, g.h, 0, g.v.pos); run(g.a, 0.45); expect(stunned(g.a, g.v)).toBe(true); expect(stunned(g.a, g.w)).toBe(true); expect((BIG - g.v.hp) / (BIG - v.hp)).toBeGreaterThan(1 + CHARGE.more - 0.12); expect((BIG - g.v.hp) / (BIG - v.hp)).toBeLessThan(1 + CHARGE.more + 0.15); run(g.a, FADE + 1); expect(g.a.dusks.length).toBe(0);
  });
  it('돌진은 벽에 끼지 않고, 묶이면 그 자리에서 멎는다. 끝나면 다시 걸을 수 있다', () => {
    const { a, h, u, v, s } = duo(); v.pos = { x: s.x + 900, y: s.y }; cast(a, h, 0, { x: s.x + 300, y: s.y }); run(a, 0.15); stun(a, u, 0.4); const x = u.pos.x; run(a, 0.3); expect(Math.abs(u.pos.x - x)).toBeLessThan(12); run(a, 0.4); expect(h.holdUntil).toBeLessThanOrEqual(a.b.time); h.move = { x: 0, y: 1 }; const y = u.pos.y; run(a, 0.4); expect(Math.abs(u.pos.y - y)).toBeGreaterThan(10);
  });
  it('저녁 훑기: 앞의 반원을 베고 맞은 영웅만큼 체력을 되찾는다. 노을이면 뒤까지 베고 물결이 멀리 번진다', () => {
    const { a, h, u, v, w, s } = duo(); w.pos = { x: s.x - 80, y: s.y }; u.hp = u.stats.maxHp * 0.5; const was = u.hp; cast(a, h, 1, v.pos); run(a, SWEEP.late - 0.05); expect(v.hp).toBe(BIG); run(a, 0.12); expect(v.hp).toBeLessThan(BIG); expect(w.hp).toBe(BIG); expect(u.hp - was).toBeGreaterThan(u.stats.maxHp * SWEEP.mend * 0.9); expect(u.hp - was).toBeLessThan(u.stats.maxHp * SWEEP.mend * 1.4);
    const g = duo('vesper', 'halvar', true); g.v.pos.x = g.s.x + 125; g.w.pos = { x: g.s.x - 80, y: g.s.y }; const far = bodyOf(g.a, g.a.heroes[5])!; far.stats.maxHp = far.hp = BIG; far.pos = { x: g.s.x, y: g.s.y + 225 }; cast(g.a, g.h, 1, g.v.pos); run(g.a, SWEEP.late + 0.02); expect(g.w.hp).toBeLessThan(BIG); expect(far.hp).toBe(BIG); const once = g.v.hp; run(g.a, 0.5); expect(far.hp).toBeLessThan(BIG); expect(far.slowFactor).toBeCloseTo(1 - SWEEP.slow); expect(g.v.hp).toBeLessThan(once); const end = g.v.hp; run(g.a, 1); expect(g.v.hp).toBeGreaterThanOrEqual(end);
  });
  it('마지막 빛: 곁의 동료도 함께 두르고, 끝나면 저마다 터지며 남은 빛은 체력이 된다', () => {
    const { a, h, u, v, m, mate, s } = duo('vesper', 'orr'); m.pos = { x: s.x - 120, y: s.y }; u.hp = u.stats.maxHp * 0.5; m.hp = m.stats.maxHp * 0.5; cast(a, h, 2, u.pos); expect(cocoonOf(a, u)!.hp).toBeGreaterThan(100); expect(cocoonOf(a, m)!.hp).toBeCloseTo(cocoonOf(a, u)!.hp); expect(duskWord(a, m)).toBe('마지막 빛'); const hp = u.hp, mp = m.hp, c = cocoonOf(a, u)!.hp;
    hurt(a, u, 60, { hero: 3, uid: v.uid }); expect(u.hp).toBe(hp); expect(cocoonOf(a, u)!.hp).toBeLessThan(c); expect(v.hp).toBe(BIG); run(a, h.def.skills[2].cd < 0 ? 0 : 5.2); expect(cocoonOf(a, u)).toBeNull(); expect(v.hp).toBeLessThan(BIG); expect(m.hp - mp).toBeGreaterThan(c * WRAP.back * 0.8); expect(m.hp - mp).toBeGreaterThan(u.hp - hp); expect(mate.boosts.some((b) => b.id === 'lastlight')).toBe(false);
    const g = duo('vesper', 'halvar', true); g.m.pos = { x: g.s.x - 270, y: g.s.y }; cast(g.a, g.h, 2, g.u.pos); expect(cocoonOf(g.a, g.m)!.hp / c).toBeCloseTo(1 + WRAP.thick, 1); expect(g.mate.boosts.length).toBeGreaterThan(0);
  });
  it('마지막 빛은 다 깨져도 터진다. 다만 돌려받을 빛은 없다', () => { const { a, h, u, v } = duo(); u.hp = u.stats.maxHp * 0.6; cast(a, h, 2, u.pos); run(a, 0.1); hurt(a, u, 700, { hero: 3, uid: v.uid }); const hp = u.hp; run(a, 0.15); expect(cocoonOf(a, u)).toBeNull(); expect(v.hp).toBeLessThan(BIG); expect(u.hp - hp).toBeLessThan(20); });
  it('일몰: 어두워진 뒤 가운데로 끌리되 걸어서 벗어날 수 있고, 지는 순간 가운데가 더 아프다', () => {
    const go = (walk: boolean, x0 = 150) => { const { a, h, v, s } = duo(); const c = { x: s.x + 200, y: s.y }; v.pos = { x: c.x + x0, y: c.y }; cast(a, h, 3, c); run(a, SUNSET.late - 0.05); expect(v.hp).toBe(BIG); expect(dist(v.pos, c)).toBeCloseTo(x0, 0); if (walk) a.heroes[3].move = { x: 1, y: 0 }; let last = 0, prev = v.hp; const to = a.b.time + SUNSET.sec + 0.3; while (a.b.time < to) { stepArena(a); last = Math.max(last, prev - v.hp); prev = v.hp; } return { d: dist(v.pos, c), lost: BIG - v.hp, last, a, v }; };
    const stay = go(false), flee = go(true); expect(stay.d).toBeLessThan(SUNSET.core + 12); expect(flee.d).toBeGreaterThan(240); expect(flee.lost).toBeLessThan(stay.lost * 0.6); expect(stay.last / (stay.lost - stay.last)).toBeCloseTo(1 / (SUNSET.burn * 6), 0);
    run(stay.a, 4); expect(stay.a.dusks.length).toBe(0); expect(kindOf(stay.a, stay.v)).toBe('hero'); const x = stay.v.pos.x; stay.a.heroes[3].move = { x: 1, y: 0 }; run(stay.a, 0.5); expect(stay.v.pos.x).toBeGreaterThan(x + 20);
  });
  it('해의 끌림은 아무도 바위 속에 남기지 않는다: 다섯 전장 곳곳에서 끌려도 제 발로 나온다', () => {
    for (const map of MAP_IDS) { const a = createArena({ hero: 'vesper', seed: 5, map, teams: { player: ['vesper', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] } } as never); run(a, 0.2); a.nextWave = 1e9; for (const o of a.heroes) { o.ai = false; give(a, o, 9999, 0); } const h = a.heroes[0], u = bodyOf(a, h)!, v = bodyOf(a, a.heroes[3])!; u.cooldown = v.cooldown = 1e9; v.stats.maxHp = v.hp = 1e7;
      for (let i = 0; i < 8; i++) { const p = openSpot({ x: 900 + i * 260, y: MAP_H * (0.25 + 0.07 * i) }, u.pos); u.pos = { ...p }; v.pos = openSpot({ x: p.x + 190 * Math.cos(i), y: p.y + 190 * Math.sin(i) }, p); u.hp = u.stats.maxHp = 1e7; h.cds.fill(0); a.heroes[3].move = { x: 0, y: 0 }; cast(a, h, 3, { ...p }); run(a, 3.3); let far = 0; for (let j = 0; j < 8; j++) { const o = { ...v.pos }; a.heroes[3].move = { x: Math.cos(j * Math.PI / 4), y: Math.sin(j * Math.PI / 4) }; run(a, 0.4); far = Math.max(far, dist(o, v.pos)); } expect(far, `${map} ${i}`).toBeGreaterThan(15); a.b.bullets && (a.b.bullets.length = 0); } }
  }, 120000);
});

describe('베스페르: 글과 소리, 컴퓨터', () => {
  it('적의 것은 위험 자리로 뜨고 끝나면 걷힌다', () => { for (const i of [0, 1, 3]) { const e = duo('velo', 'vesper'), z = () => dangers(e.a, e.u.pos).length; e.u.stats.maxHp = e.u.hp = BIG; bodyOf(e.a, e.foe)!.pos = { x: e.s.x + 200, y: e.s.y }; cast(e.a, e.foe, i, e.u.pos); run(e.a, 0.1); expect(z(), String(i)).toBeGreaterThan(0); run(e.a, 5); expect(z()).toBe(0); } });
  it('설명의 숫자는 규칙의 숫자와 같고, 스킬마다 소리가 있다', () => {
    const D = HEROES.vesper, says = (t: string, ...w: Array<string | number>) => w.forEach((x) => expect(t, String(x)).toContain(String(x))), p = (v: number) => `${Math.round(v * 1000) / 10}%`, [q, w, e, r] = D.skills.map((s) => s.desc);
    says(D.blurb, `${GLOW.calm}초`); says(q, p(CHARGE.slow), `${CHARGE.slowFor}초`, p(CHARGE.more), `${CHARGE.stun}초`, `${CHARGE.far} 더`); says(w, p(SWEEP.mend), `${SWEEP.wave}`, p(SWEEP.more), p(SWEEP.slow), `${SWEEP.slowFor}초`); says(e, `${WRAP.sec}초`, `${WRAP.r}`, p(WRAP.back), `${WRAP.wide}`, p(WRAP.thick), p(WRAP.speed), `${WRAP.run}초`, `${WRAP.big}`); says(r, `${SUNSET.late}초`, `${SUNSET.sec}초`, `${SUNSET.heart}`, p(1 - SUNSET.edge), p(SUNSET.slow)); for (const s of D.skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy();
  });
  const teams = { player: ['vesper', 'lennox', 'velo'], enemy: ['vesper', 'orr', 'halvar'] } as never;
  it('같은 씨앗은 같은 판이고, 도중에 저장했다 이어도 똑같이 흐른다. 예전에 적은 판도 읽힌다', () => {
    const play = () => createArena({ hero: 'vesper', seed: 78, auto: true, teams }), sig = (a: ArenaState) => JSON.stringify([a.b.units.map((u) => [u.uid, u.hp, u.pos.x, u.pos.y, a.info.get(u.uid)?.cocoon]), a.dusks, a.heroes.map((h) => [h.dusk, h.cds, h.gold, h.kills])]);
    const a = play(), b = play(); run(a, 200); run(b, 200); expect(sig(b)).toBe(sig(a)); const c = unpack(pack(b)); run(a, 40); run(c, 40); expect(sig(c)).toBe(sig(a));
    const m = duo(); m.v.pos = { x: m.s.x + 150, y: m.s.y }; cast(m.a, m.h, 3, m.v.pos); run(m.a, 1.2); const n = fromText(toText(m.a)); expect(n.dusks).toEqual(m.a.dusks); run(m.a, 2.5); run(n, 2.5); expect(sig(n)).toBe(sig(m.a)); // 해가 지는 한가운데에서 이어도 같다
    const o = createArena({ hero: 'velo', seed: 5, auto: true }); run(o, 20); delete (o as Partial<ArenaState>).dusks; for (const h of o.heroes) delete (h as Partial<typeof h>).dusk; const q = fromText(toText(o)); run(q, 10); expect(q.dusks).toEqual([]); expect(q.heroes.every((h) => h.dusk.glow === 0)).toBe(true);
  }, 120000);
  it('여러 전장과 규칙에서 컴퓨터가 네 스킬을 노을 앞뒤로 모두 쓴다', () => {
    const used = new Map<string, number>(); let hits = 0, casts = 0, suns = 0, caught = 0, shared = 0;
    MAP_IDS.forEach((map, i) => { const a = createArena({ hero: 'vesper', seed: 310 + i, auto: true, map, rule: RULE_KEYS[i % RULE_KEYS.length], teams }), met = new Set<number>(), good = new Set<number>(); while (a.b.time < 540 && !a.winner) { stepArena(a); for (const h of a.heroes) { expect(Number.isFinite(bodyOf(a, h)?.pos.x ?? 0)).toBe(true); expect(h.dusk.glow).toBeLessThanOrEqual(100); }
      for (const p of a.dusks) { const k = `${p.kind}${p.up ? '2' : ''}`; if (!met.has(p.id)) { met.add(p.id); used.set(k, (used.get(k) ?? 0) + 1); if (p.kind === 'charge' || p.kind === 'sweep') casts++; if (p.kind === 'sunset') suns++; if (p.kind === 'wrap' && p.uid !== a.heroes[p.hero].uid) shared++; } if (!good.has(p.id) && (p.kind === 'charge' || p.kind === 'sweep') && p.hitAt > 0) { good.add(p.id); hits++; } if (p.kind === 'sunset' && !good.has(p.id) && p.n > 0 && a.heroes.some((h) => h.side !== p.side && (bodyOf(a, h) ? dist(bodyOf(a, h)!.pos, p.pos) < p.r : false))) { good.add(p.id); caught++; } } } });
    for (const k of ['charge', 'charge2', 'flash2', 'sweep', 'sweep2', 'wrap', 'wrap2', 'burst', 'burst2', 'sunset']) expect([...used.keys()], k).toContain(k); expect(hits / casts).toBeGreaterThan(0.6); expect(caught / suns).toBeGreaterThan(0.7); expect(shared).toBeGreaterThan(5);
  }, 400000);
});
