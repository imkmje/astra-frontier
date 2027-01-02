import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { dangers } from '../src/arena/danger';
import { skillNow } from '../src/arena/dread';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { HOOK, HUNT, HUNTER, SPOIL, THRUST, TROPHIES, TROPHY, VAULT, bindOf, cracked, gain, has, huntWord, nextMade, trail, tryOn, type Trophy } from '../src/arena/hunt';
import { openSpot } from '../src/arena/links';
import { CAMPS, MAPS, MAP_H, MAP_IDS } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { ORIGINALS, loadoutKey, originalOf } from '../src/arena/originals';
import { toDummies } from '../src/arena/practice';
import { addUnit, bodyOf, cast, dist, hurt, inSky, kindOf, stun, stunned, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, pack, toText, unpack } from '../src/arena/snapshot';
import { commanders } from '../src/data/roster';

/** 도하: 아레나 오리지널 1호 */
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: HeroKey = 'doha', foe: HeroKey = 'halvar', got: readonly Trophy[] = []) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] } } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const t of a.b.units) t.cooldown = 1e9; const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) grown(a, o); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.cooldown = 1e9; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.cooldown = 1e9; u.facing = u.turretAngle = 0;
  at(1, s.x - 900, s.y); at(2, s.x - 900, s.y + 150); const v = at(3, s.x + 70, s.y); at(4, s.x + 900, s.y); at(5, s.x + 900, s.y + 150);
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } for (const k of got) gain(a, h, k); run(a, 0.12); v.stats.maxHp = v.hp = BIG; return { a, h, u, s, v, foe: a.heroes[3] };
};
const BIG = 9000;
const mob = (a: ArenaState, x: number, y: number, kind: 'melee' | 'beast' | 'siege', camp = 0) => { const t = addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x, y }, { kind, hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0, ...(kind === 'beast' ? { camp, rage: null } : {}) } as never, { hp: BIG, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; t.slowFactor = 0; t.slowUntil = 1e9; return t; };
const campOf = (k: string) => CAMPS.findIndex((c) => c.kind === k);

describe('도하: 전리품', () => {
  it('원작 사령관 자료에는 없고, 아레나가 따로 지닌 자료로 판을 연다', () => {
    expect(commanders.some((c) => (c.id as string) === 'doha')).toBe(false); expect(loadoutKey('velo')).toBe('velo');
    const main = new Set(commanders.flatMap((c) => [c.id as string, ...c.units.map((u) => u.id), ...c.skills.map((s) => s.id)])); expect(ORIGINALS.size).toBeGreaterThan(0);
    for (const [k, o] of ORIGINALS) { const h = HEROES[k as HeroKey]; expect(h, k).toBeTruthy(); expect([o.id, o.name, o.themeColor], k).toEqual([k, h.name, h.color]); expect(h.born, k).toBeTruthy(); expect(main.has(loadoutKey(k)), k).toBe(true); expect(o.story.bio.length, k).toBeGreaterThan(40); for (const id of [k, h.unitId, ...h.skills.map((s) => s.id)]) expect(main.has(id), id).toBe(false); } expect(originalOf('velo')).toBeUndefined(); expect(originalOf('doha')!.story.bio).not.toContain('제7');
  });
  it('괴수를 거들면 막타가 아니어도 얻고, 거든 지 오래되면 얻지 못한다. 쓰러져도 잃지 않는다', () => {
    for (const k of ['shell', 'acid', 'giant'] as const) { const { a, h, u } = duo(), n = campOf(k), t = mob(a, u.pos.x + 60, u.pos.y, 'beast', n); a.camps[n].left = 1; hurt(a, t, 10, { hero: 0, uid: u.uid }); hurt(a, t, 1e7, { hero: 1, uid: bodyOf(a, a.heroes[1])!.uid }); expect(has(h, k), k).toBe(true); expect(h.hunt.got.length).toBe(1); hurt(a, u, 1e7, { hero: 3, uid: null } as never); expect(has(h, k)).toBe(true); }
    const { a, h, u } = duo(), n = campOf('shell'), t = mob(a, u.pos.x + 60, u.pos.y, 'beast', n); a.camps[n].left = 1; hurt(a, t, 10, { hero: 0, uid: u.uid }); run(a, SPOIL.sec + 0.5); hurt(a, t, 1e7, { hero: 1, uid: null } as never); expect(has(h, 'shell')).toBe(false);
  });
  it('쇳조각: 적 영웅 하나, 공성 병사 하나. 넷이면 용수철 창대부터 만들고, 넷을 다 모으면 더 쌓이지 않는다', () => {
    const { a, h, u, v } = duo(); hurt(a, v, 1e8, { hero: 0, uid: u.uid }); expect(h.hunt.bits).toBe(SPOIL.hero); expect(huntWord(a, u)).toBe('');
    for (let i = 0; i < 3; i++) { const t = mob(a, u.pos.x + 200, u.pos.y, 'siege'); hurt(a, t, 1e8, { hero: 1, uid: null } as never); } expect(has(h, 'spring')).toBe(true); expect(h.hunt.bits).toBe(0); expect(nextMade(h)).toBe('shell'); expect(huntWord(a, u)).toBe('전리품 1');
    for (let i = 0; i < 40; i++) { const t = mob(a, u.pos.x + 200, u.pos.y, 'siege'); hurt(a, t, 1e8, { hero: 1, uid: null } as never); } expect(h.hunt.got.map((t) => t.kind).sort()).toEqual([...TROPHIES].sort()); expect(h.hunt.bits).toBe(0); expect(nextMade(h)).toBeNull(); expect(trail(a, h)).toEqual([]); expect(gain(a, h, 'shell')).toBe(false); expect(h.hunt.got.length).toBe(4);
  });
  it('다른 영웅은 전리품을 얻지 않는다. 다섯 전장에 세 갈래 괴수가 모두 있다', () => {
    const { a, h } = duo('velo'); expect(gain(a, h, 'shell')).toBe(false); expect(h.hunt.got).toEqual([]); for (const id of MAP_IDS) { const kinds = new Set((MAPS as unknown as Record<string, { camps: Array<{ kind: string }> }>)[id].camps.map((c) => c.kind)); for (const k of ['shell', 'acid', 'giant']) expect(kinds.has(k), `${id} ${k}`).toBe(true); }
  });
});

describe('도하: 스킬', () => {
  const hit = (got: Trophy[], x: number, sec: number) => { const { a, h, v, u } = duo('doha', 'halvar', got); v.pos = { x: u.pos.x + x, y: u.pos.y }; cast(a, h, 0, v.pos); run(a, sec); return { lost: BIG - v.hp, a, v }; };
  it('창 찌르기: 창끝이 더 아프고, 껍질 창날이면 한 번 더 긁고 갑옷에 금을 낸다', () => {
    expect(hit([], 100, 0.1).lost).toBe(0); const near = hit([], 80, 0.4).lost, tip = hit([], 200, 0.4).lost; expect(tip / near).toBeCloseTo(1 + THRUST.more, 1); expect(hit([], 260, 1).lost).toBe(0);
    const up = hit(['shell'], 80, 0.4); expect(cracked(up.a, up.a.info.get(up.v.uid)!)).toBeCloseTo(1 - THRUST.armor); expect(huntWord(up.a, up.v)).toBe('금 간 갑옷'); expect(up.lost).toBeCloseTo(near, -1); expect(hit(['shell'], 80, 1).lost / near).toBeGreaterThan(1.3);
  });
  it('갈고리 걸기: 적에게도 빈 땅에도 걸려 몸을 끌어가고, 산 묻은 갈고리면 산이 고인다', () => {
    const { a, h, u, v, s } = duo(); v.pos = { x: s.x + 250, y: s.y }; cast(a, h, 1, v.pos); run(a, 0.8); expect(dist(u.pos, v.pos)).toBeLessThan(60); expect(v.hp).toBeLessThan(BIG); expect(v.slowFactor).toBeCloseTo(1 - HOOK.slow); expect(a.hunts.some((p) => p.kind === 'acid')).toBe(false);
    const g = duo(); g.v.pos = { x: g.s.x + 900, y: g.s.y }; cast(g.a, g.h, 1, { x: g.s.x + 160, y: g.s.y }); run(g.a, 0.8); expect(g.u.pos.x - g.s.x).toBeGreaterThan(120); expect(g.v.hp).toBe(BIG);
    const q = duo('doha', 'halvar', ['acid']); q.v.pos = { x: q.s.x + 200, y: q.s.y }; cast(q.a, q.h, 1, q.v.pos); run(q.a, 0.7); const w = q.v.hp; run(q.a, HOOK.every * 3); expect(q.v.hp).toBeLessThan(w); expect(q.a.hunts.some((p) => p.kind === 'acid')).toBe(true); run(q.a, 6); expect(q.a.hunts.length).toBe(0);
  });
  it('갈고리로 끌려가다 묶이면 멈춘다', () => { const { a, h, u, s, v } = duo(); v.pos = { x: s.x + 900, y: s.y }; cast(a, h, 1, { x: s.x + 320, y: s.y }); run(a, 0.4); stun(a, u, 1); const at = u.pos.x; run(a, 0.5); expect(Math.abs(u.pos.x - at)).toBeLessThan(12); });
  it('창대 짚고 넘기: 뛰는 동안 맞지 않고 다음 평타가 세다. 용수철 창대면 더 멀리 넘고 내려선 자리가 아프다', () => {
    const { a, h, u, v, s } = duo(); v.pos = { x: s.x + 160, y: s.y }; cast(a, h, 2, { x: s.x + 90, y: s.y }); run(a, 0.1); expect(inSky(a, u)).toBe(true); run(a, 0.4); expect(inSky(a, u)).toBe(false); expect(v.hp).toBe(BIG); expect(h.hunt.poised).toBeGreaterThan(a.b.time);
    const swing = (jump: boolean) => { const q = duo(); q.h.critAcc = 0; if (jump) q.h.hunt.poised = 1e9; q.h.attack = true; q.u.cooldown = 0; run(q.a, 0.7); return BIG - q.v.hp; }; expect(swing(true) / swing(false)).toBeCloseTo(1 + VAULT.more, 1);
    const g = duo('doha', 'halvar', ['spring']); expect(skillNow(g.a, g.h, 2).range).toBe(HEROES.doha.skills[2].range + VAULT.far); g.v.pos = { x: g.s.x + 150, y: g.s.y }; cast(g.a, g.h, 2, { x: g.s.x + 100, y: g.s.y }); run(g.a, 0.5); expect(g.v.hp).toBeLessThan(BIG);
  });
  it('거수 사냥: 줄로 서로 끌리다 끝에 내리찍는다. 거수의 턱이면 더 넓게 물고 묶는다. 빗나가면 대기가 절반', () => {
    const go = (got: Trophy[], off = 0) => { const { a, h, u, v, s } = duo('doha', 'halvar', got), w = bodyOf(a, a.heroes[4])!; w.stats.maxHp = w.hp = BIG; v.pos = { x: s.x + 260, y: s.y }; cast(a, h, 3, v.pos); run(a, 0.7); expect(bindOf(a, h)?.uid).toBe(v.uid); const first = BIG - v.hp; run(a, 0.9); expect(dist(u.pos, v.pos)).toBeLessThan(150); run(a, 0.12); let e0 = v.hp, best = 0; if (off) w.pos = { x: v.pos.x + off, y: v.pos.y }; let held = false; const to = a.b.time + 2; while (a.b.time < to) { if (off && !stunned(a, w)) w.pos = { x: v.pos.x + off, y: v.pos.y }; stepArena(a); held ||= stunned(a, v); best = Math.max(best, e0 - v.hp); e0 = v.hp; } return { first, last: best, side: BIG - w.hp, held }; };
    const base = go([], 145), jaw = go(['giant'], 145); expect(base.last / base.first).toBeCloseTo(HUNT.mul, 0); expect(base.held).toBe(false); expect(base.side).toBe(0); expect(jaw.held).toBe(true); expect(jaw.side).toBeGreaterThan(0); expect(jaw.last / base.last).toBeCloseTo(1 + HUNT.bite, 1);
    const { a, h, v, s } = duo(); v.pos = { x: s.x, y: s.y - 700 }; cast(a, h, 3, { x: s.x + 300, y: s.y }); const cd = h.cds[3]; run(a, 0.8); expect(h.cds[3]).toBeLessThan(cd * 0.55); expect(bindOf(a, h)).toBeNull();
  });
  it('괴수에게는 더 아프고, 괴수에게도 거수 사냥이 걸린다', () => {
    const { a, h, u, v, s } = duo(); v.pos = { x: s.x + 900, y: s.y }; const t = mob(a, s.x + 80, s.y, 'beast', campOf('giant')), blow = (n: number) => { const w = t.hp; hurt(a, t, 100, { hero: n, uid: bodyOf(a, a.heroes[n])!.uid }); return w - t.hp; }; expect(blow(0) / blow(1)).toBeCloseTo(1 + HUNTER.more, 1); h.cds.fill(0); cast(a, h, 3, t.pos); run(a, 0.6); expect(bindOf(a, h)?.uid).toBe(t.uid); expect(u.hp).toBeGreaterThan(0);
  });
  it('쓰러지면 줄이 끊기고, 연습 판에서 전리품을 달고 뗄 수 있다', () => {
    const { a, h, u, v } = duo(); cast(a, h, 3, v.pos); run(a, 0.6); expect(bindOf(a, h)).toBeTruthy(); hurt(a, u, 1e8, { hero: 3, uid: v.uid }); run(a, 0.1); expect(bindOf(a, h)).toBeNull();
    const o = createArena({ hero: 'doha', seed: 3, practice: true } as never), q = o.heroes[0]; for (const k of TROPHIES) tryOn(o, q, k); expect(q.hunt.got.length).toBe(4); tryOn(o, q, 'acid'); expect(has(q, 'acid')).toBe(false); toDummies(o); expect(q.hunt.got.length).toBe(3);
  });
});

describe('도하: 글과 소리, 컴퓨터', () => {
  it('적의 것은 위험 자리로 뜨고, 쓴 이가 쓰러지면 걷힌다', () => {
    const e = duo('velo', 'doha', []), z = () => dangers(e.a, e.u.pos).length; cast(e.a, e.foe, 0, e.u.pos); run(e.a, 0.07); expect(z()).toBeGreaterThan(0); run(e.a, 1); e.u.stats.maxHp = e.u.hp = BIG; cast(e.a, e.foe, 3, e.u.pos); run(e.a, 1); expect(z()).toBeGreaterThan(0); hurt(e.a, bodyOf(e.a, e.foe)!, 1e8, { hero: 0, uid: e.u.uid }); run(e.a, 0.1); expect(z()).toBe(0);
  });
  it('설명의 숫자는 규칙의 숫자와 같고, 스킬마다 소리가 있다', () => {
    const D = HEROES.doha, says = (t: string, ...w: Array<string | number>) => w.forEach((x) => expect(t, String(x)).toContain(String(x))), p = (v: number) => `${Math.round(v * 1000) / 10}%`, [q, w, e, r] = D.skills.map((s) => s.desc);
    says(D.blurb, p(HUNTER.more)); expect([SPOIL.need, SPOIL.hero, SPOIL.siege]).toEqual([4, 1, 1]); says(q, `끝 ${THRUST.tip}`, p(THRUST.more), `${Math.round((THRUST.again - THRUST.late) * 100) / 100}초`, p(THRUST.second), `${THRUST.sec}초`, p(THRUST.armor)); says(w, `${HOOK.slowFor}초`, p(HOOK.slow), `${HOOK.stay}초`, `${HOOK.every}초마다`, p(HOOK.burn), p(HOOK.melt));
    says(e, `${VAULT.air}초`, `${VAULT.sec}초`, p(VAULT.more), `${VAULT.far} 더`, `반경 ${VAULT.r}`, `${VAULT.slowFor}초`, p(VAULT.slow)); says(r, `${HUNT.bind}초`, p(HUNT.slow), `반경 ${HUNT.r}`, `${HUNT.mul}배`, p(HUNT.beast), `반경 ${HUNT.jaw}`, p(HUNT.bite), `${HUNT.stun}초`); expect(HUNT.back).toBe(0.5); for (const k of TROPHIES) says(D.skills[TROPHY[k].slot].desc, TROPHY[k].name); for (const s of D.skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy();
  });
  const teams = { player: ['doha', 'lennox', 'velo'], enemy: ['doha', 'orr', 'halvar'] } as never;
  it('같은 씨앗은 같은 판이고, 도중에 저장했다 이어도 똑같이 흐른다. 예전에 적은 판도 읽힌다', () => {
    const play = () => createArena({ hero: 'doha', seed: 78, auto: true, teams }), sig = (a: ArenaState) => JSON.stringify([a.b.units.map((u) => [u.uid, u.hp, u.pos.x, u.pos.y, a.info.get(u.uid)?.crackUntil]), a.hunts, a.heroes.map((h) => [h.hunt, h.cds, h.gold, h.kills])]);
    const a = play(), b = play(); run(a, 200); run(b, 200); expect(sig(b)).toBe(sig(a)); const c = unpack(pack(b)); run(a, 40); run(c, 40); expect(sig(c)).toBe(sig(a));
    const o = createArena({ hero: 'velo', seed: 5, auto: true }); run(o, 20); delete (o as Partial<ArenaState>).hunts; for (const h of o.heroes) delete (h as Partial<typeof h>).hunt; const q = fromText(toText(o)); run(q, 10); expect(q.hunts).toEqual([]); expect(q.heroes.every((h) => h.hunt.got.length === 0)).toBe(true);
  }, 120000);
  it('여러 전장과 규칙에서 컴퓨터가 네 스킬을 모두 쓰고, 괴수를 찾아가 전리품을 모은다', () => {
    const used = new Set<string>(), got = new Map<string, number>(); let hunters = 0, stuck = 0, spears = 0;
    MAP_IDS.forEach((map, i) => { const a = createArena({ hero: 'doha', seed: 310 + i, auto: true, map, rule: RULE_KEYS[i % RULE_KEYS.length], teams }), met = new Set<number>(), hits = new Set<number>(); while (a.b.time < 540 && !a.winner) { stepArena(a); for (const h of a.heroes) { expect(Number.isFinite(bodyOf(a, h)?.pos.x ?? 0)).toBe(true); expect(h.hunt.got.length).toBeLessThanOrEqual(4); } for (const p of a.hunts) { used.add(p.kind); if (p.kind === 'spear') { if (!met.has(p.id)) { met.add(p.id); spears++; } if (p.met && !hits.has(p.id)) { hits.add(p.id); stuck++; } } } } for (const h of a.heroes) if (h.def.key === 'doha') { hunters++; for (const t of h.hunt.got) got.set(t.kind, (got.get(t.kind) ?? 0) + 1); } });
    for (const k of ['thrust', 'hook', 'acid', 'vault', 'spear', 'drop', 'gain']) expect(used, k).toContain(k); const sum = [...got.values()].reduce((x, y) => x + y, 0); console.log(JSON.stringify({ hunters, got: Object.fromEntries(got), spears, stuck })); expect(sum / hunters).toBeGreaterThan(1.2); expect(got.size).toBeGreaterThanOrEqual(3); expect(stuck / spears).toBeGreaterThan(0.4);
  }, 400000);
});
