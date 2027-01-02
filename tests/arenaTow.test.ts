import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { castBlock } from '../src/arena/castwhy';
import { dangers } from '../src/arena/danger';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { clearPath, cocoonOf, openSpot } from '../src/arena/links';
import { MAP_H, MAP_IDS } from '../src/arena/map';
import { ORIGINALS } from '../src/arena/originals';
import { addUnit, autoAim, bodyOf, cast, dist, hurt, kindOf, stun, stunned, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { pickTarget } from '../src/arena/ai';
import { fromText, pack, toText, unpack } from '../src/arena/snapshot';
import { FADE, HAUL, PULL, ROPE, STAKE, SWING, hookMark, ropeOf, ropesOn, stakesOf, towCut, towNo, towWord, wants } from '../src/arena/tow';
import { commanders } from '../src/data/roster';

/** 타래: 견인과 네 스킬 */
const run = (a: ArenaState, sec: number, each?: () => void) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) { each?.(); stepArena(a); } };
const BIG = 9000;
/** 타래 곁 200 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: HeroKey = 'tarae', foe: HeroKey = 'halvar', mateKey: HeroKey = 'orr') => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, mateKey, 'lennox'], enemy: [foe, 'orr', 'velo'] } } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const t of a.b.units) t.cooldown = 1e9; const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) grown(a, o); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.cooldown = 1e9; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.cooldown = 1e9; u.facing = u.turretAngle = 0;
  const m = at(1, s.x - 900, s.y); at(2, s.x - 900, s.y + 150); const v = at(3, s.x + 200, s.y), w = at(4, s.x + 900, s.y); at(5, s.x + 900, s.y + 150);
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(a, 0.12); for (const x of [v, w]) x.stats.maxHp = x.hp = BIG; return { a, h, u, s, v, w, m, foe: a.heroes[3], mate: a.heroes[1] };
};
const mob = (a: ArenaState, x: number, y: number) => { const t = addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x, y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 } as never, { hp: BIG, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; return t; };
/** 적에게 줄을 건 판 */
const hooked = (foe: HeroKey = 'halvar') => { const g = duo('tarae', foe); expect(cast(g.a, g.h, 0, g.v.pos)).toBe(true); run(g.a, 0.45); expect(ropeOf(g.a, g.h)!.uid).toBe(g.v.uid); return g; };
/** 우리 편에게 줄을 건 판 */
const helped = () => { const g = duo(); g.v.pos.x = g.s.x + 700; g.m.pos = { x: g.s.x + 200, y: g.s.y }; expect(cast(g.a, g.h, 0, g.m.pos)).toBe(true); run(g.a, 0.45); expect(ropeOf(g.a, g.h)!.mate).toBe(true); return g; };

describe('타래: 자료', () => {
  it('원작 사령관 자료에는 없고, 아레나가 따로 지닌 자료로 판을 연다. 네 스킬에 소리가 있다', () => {
    expect(commanders.some((c) => (c.id as string) === 'tarae')).toBe(false); expect(ORIGINALS.get('tarae')!.name).toBe('타래'); for (const s of HEROES.tarae.skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy();
  });
  it('설명의 숫자가 규칙과 같다', () => {
    const D = HEROES.tarae, says = (t: string, ...w: Array<string | number>) => w.forEach((x) => expect(t, String(x)).toContain(String(x))), p = (v: number) => `${Math.round(v * 1000) / 10}%`, [q, w, e, r] = D.skills.map((s) => s.desc);
    says(D.blurb, `${ROPE.sec}초`, ROPE.slack, p(ROPE.cut), ROPE.len, PULL.cap, p(ROPE.slow)); says(q, `${ROPE.sec}초`); says(w, `${SWING.late}초`, D.skills[1].size, SWING.push, p(SWING.more));
    says(e, `${STAKE.late}초`, `${STAKE.sec}초`, D.skills[2].size, `${STAKE.slowFor}초`, p(STAKE.slow), STAKE.len, p(ROPE.cut), '네 번'); expect(STAKE.hits).toBe(4); says(r, `${HAUL.late}초`, D.skills[3].size, `${HAUL.sec}초`, `${HAUL.stun}초`, `${HAUL.wrap}초`, p(HAUL.shield));
  });
});

describe('타래: 적에게 건 줄', () => {
  it('갈고리는 피해를 주고 3초짜리 줄을 건다. 타래가 멈춰 있으면 끌리지 않는다', () => {
    const { a, h, v } = hooked(), x = v.pos.x; expect(v.hp).toBeLessThan(BIG); expect(towWord(a, v)).toBe('줄에 걸림'); run(a, 1); expect(Math.abs(v.pos.x - x)).toBeLessThan(2); run(a, 2.2); expect(ropeOf(a, h)).toBeNull(); expect(a.tows.find((p) => p.kind === 'rope')!.end).toBe('done'); run(a, FADE + 0.2); expect(a.tows.length).toBe(0);
  });
  it('타래가 멀어지면 끌려오고, 합쳐 220 까지만 끌린다. 한 걸음에 훌쩍 옮기지 않는다', () => {
    const { a, h, u, v } = hooked(); h.move = { x: -1, y: 0 }; let last = v.pos.x, most = 0; const from = v.pos.x; run(a, 1.3, () => { most = Math.max(most, Math.abs(v.pos.x - last)); last = v.pos.x; }); const first = from - v.pos.x; expect(first).toBeGreaterThan(60); expect(first).toBeLessThanOrEqual(PULL.cap + 1); expect(most).toBeLessThan(8);
    h.cds.fill(0); u.pos = { x: v.pos.x - 220, y: v.pos.y }; run(a, 0.1); h.move = { x: 0, y: 0 }; cast(a, h, 0, v.pos); run(a, 0.45); h.move = { x: -1, y: 0 }; run(a, 2.4); expect(from - v.pos.x).toBeGreaterThan(first); expect(from - v.pos.x).toBeLessThanOrEqual(PULL.cap + 3);
  });
  it('걸린 적은 260 밖으로 걸어 나가지 못하고, 풀리면 나간다', () => { const { a, u, v, foe } = hooked(); foe.move = { x: 1, y: 0 }; run(a, 2); expect(dist(u.pos, v.pos)).toBeLessThan(ROPE.len + 6); run(a, 1.6); expect(dist(u.pos, v.pos)).toBeGreaterThan(ROPE.len + 60); });
  it('적을 끄는 동안 타래는 15% 느려진다', () => { const g = hooked(), p = duo(), go = (q: typeof g) => { q.h.move = { x: 0, y: 1 }; const y = q.u.pos.y; run(q.a, 0.8); return q.u.pos.y - y; }; expect(go(g) / go(p)).toBeCloseTo(1 - ROPE.slow, 1); });
  it('이동 스킬을 쓰면 끊기고, 묶이면 타래가 놓친다', () => {
    const g = hooked('halvar'), i = g.foe.def.skills.findIndex((s) => s.use === 'dash'); const q = i >= 0 ? g : hooked('velo'); const k = q.foe.def.skills.findIndex((s) => s.use === 'dash' || s.id === 'leap'); expect(k).toBeGreaterThanOrEqual(0); q.foe.cds.fill(0); expect(cast(q.a, q.foe, k, { x: q.v.pos.x + 150, y: q.v.pos.y })).toBe(true); run(q.a, 0.1); expect(ropesOn(q.a, q.v.uid).length).toBe(0);
    const r = hooked(); stun(r.a, r.u, 1); run(r.a, 0.1); expect(ropeOf(r.a, r.h)).toBeNull(); expect(r.a.tows.find((p) => p.kind === 'rope')!.end).toBe('cut');
  });
  it('우리 포탑 사거리 안에서는 절반의 힘으로 끈다', () => {
    const pull = (near: boolean) => { const { a, h, u, v } = hooked(), t = a.b.units.find((x) => kindOf(a, x) === 'tower' && x.side === 'player')!; if (near) t.pos = { x: v.pos.x, y: v.pos.y + 160 }; const x = v.pos.x; h.move = { x: -1, y: 0 }; run(a, 1, () => { u.pos.x = Math.min(u.pos.x, v.pos.x - 180); }); return x - v.pos.x; };
    expect(pull(true) / pull(false)).toBeCloseTo(PULL.tower, 1);
  });
  it('바위에 걸려도 바위 속에 들어가거나 건너뛰지 않는다', () => {
    for (const map of MAP_IDS) { const a = createArena({ hero: 'tarae', seed: 4, map, teams: { player: ['tarae', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] } } as never); run(a, 0.2); a.nextWave = 1e9; for (const o of a.heroes) { o.ai = false; grown(a, o); } const h = a.heroes[0], u = bodyOf(a, h)!, v = bodyOf(a, a.heroes[3])!; v.stats.maxHp = v.hp = u.stats.maxHp = u.hp = 1e6;
      for (let n = 0; n < 24; n++) { const s = openSpot({ x: 700 + n * 110, y: 260 + (n * 173) % (MAP_H - 520) }, u.pos); v.pos = { ...s }; u.pos = openSpot({ x: s.x - 230, y: s.y + 60 }, s); h.cds.fill(0); a.tows = []; a.info.get(v.uid)!.towed = undefined; cast(a, h, 0, v.pos); let was = { ...v.pos }; h.move = { x: -1, y: n % 3 - 1 }; run(a, 1.6, () => { if (a.tows.some((p) => p.kind === 'rope')) { expect(dist(was, v.pos), map).toBeLessThan(14); } expect(clearPath(v.pos), map).toBe(true); was = { ...v.pos }; }); } }
  }, 60000);
  it('영웅이 없으면 병사 하나를 앞까지 끌어온다. 병사는 영웅을 가리지 않는다', () => {
    const g = duo(); g.v.pos.x = g.s.x + 800; const t = mob(g.a, g.s.x + 280, g.s.y); cast(g.a, g.h, 0, t.pos); run(g.a, 1.4); expect(dist(t.pos, g.u.pos)).toBeLessThan(60); expect(ropeOf(g.a, g.h)).toBeNull();
    const q = duo(); mob(q.a, q.s.x + 100, q.s.y); cast(q.a, q.h, 0, q.v.pos); run(q.a, 0.5); expect(ropeOf(q.a, q.h)!.uid).toBe(q.v.uid);
  });
});

describe('타래: 우리 편에게 건 줄', () => {
  it('피해 없이 걸리고, 타래가 멀어지면 끌려오며 피해를 12% 덜 입는다. 타래는 느려지지 않는다', () => {
    const { a, h, m, u } = helped(); expect(m.hp).toBe(m.stats.maxHp); expect(towCut(a, m)).toBe(ROPE.cut); const x = m.pos.x, y = u.pos.x; h.move = { x: -1, y: 0 }; run(a, 1.5); expect(x - m.pos.x).toBeGreaterThan(100); expect(y - u.pos.x).toBeGreaterThan(u.stats.moveSpeed * 1.4); expect(towWord(a, m)).toBe('견인');
    const hit = () => { const b = m.hp; hurt(a, m, 200, { hero: 3, uid: 0 }); return b - m.hp; }, less = hit(); a.tows = []; const full = hit(); expect(less / full).toBeGreaterThan(0.85); expect(less / full).toBeLessThan(0.885); // 곁의 수호가 덜어 주는 몫과 더해서 셈한다
  });
  it('사람이 반대로 밀면 곧바로 풀리고, 끌리는 쪽으로 걸으면 이어진다', () => {
    const g = helped(); g.h.move = { x: -1, y: 0 }; g.mate.move = { x: -1, y: 0 }; run(g.a, 0.5); expect(ropeOf(g.a, g.h)).toBeTruthy(); g.mate.move = { x: 1, y: 0 }; run(g.a, 0.2); expect(ropeOf(g.a, g.h)).toBeNull(); expect(g.a.tows.find((p) => p.kind === 'rope')!.end).toBe('no');
  });
  it('컴퓨터 타래는 사람의 체력이 30% 아래이고 방금 맞았을 때만 건다. 궁극기도 같다', () => {
    const { a, h, v, m, mate, s } = duo(); v.pos.x = s.x + 800; m.pos = { x: s.x + 200, y: s.y }; h.ai = true; h.brain.think = 1e9; expect(wants(a, h, mate, m)).toBe(false); expect(hookMark(a, h, m.pos)).toBeNull(); cast(a, h, 3, m.pos); run(a, HAUL.late + 0.2); expect(ropesOn(a, m.uid).length).toBe(0);
    m.hp = m.stats.maxHp * 0.25; expect(wants(a, h, mate, m)).toBe(false); mate.lastHurt = a.b.time; expect(wants(a, h, mate, m)).toBe(true); expect(hookMark(a, h, m.pos)!.who).toBe('mate');
  });
});

describe('타래: 짧게 누르기와 미리 보기', () => {
  it('싸우다 체력이 절반 아래로 떨어진 우리 편을 먼저, 없으면 가장 가까운 적을 고른다', () => {
    const { a, h, v, m, mate, s } = duo(); m.pos = { x: s.x - 200, y: s.y }; expect(dist(autoAim(a, h, 0), v.pos)).toBeLessThan(20); expect(hookMark(a, h, autoAim(a, h, 0))!.u.uid).toBe(v.uid); m.hp = m.stats.maxHp * 0.4; mate.lastHurt = a.b.time; expect(dist(autoAim(a, h, 0), m.pos)).toBeLessThan(5); expect(hookMark(a, h, autoAim(a, h, 0))!.who).toBe('mate');
  });
  it('미리 보기가 가리킨 이에게 정말 걸린다', () => { for (const [x, y] of [[200, 0], [280, 40], [120, -60]]) { const { a, h, v, s } = duo(); v.pos = { x: s.x + x, y: s.y + y }; const q = { x: s.x + x + 10, y: s.y + y - 12 }, m = hookMark(a, h, q)!; expect(m.u.uid).toBe(v.uid); cast(a, h, 0, q); run(a, 0.6); expect(ropeOf(a, h)!.uid).toBe(v.uid); } });
});

describe('타래: 쇠뭉치와 말뚝', () => {
  it('쇠뭉치는 밀쳐 내고, 줄에 걸린 적은 밀리지 않고 30% 더 입는다', () => {
    const hit = (tied: boolean) => { const g = tied ? hooked() : duo(); g.v.pos.x = g.s.x + 80; run(g.a, 0.05); const b = g.v.hp, x = g.v.pos.x; cast(g.a, g.h, 1, g.v.pos); run(g.a, SWING.late + 0.1); return { d: b - g.v.hp, x: g.v.pos.x - x }; }, free = hit(false), held = hit(true); expect(free.x).toBeGreaterThan(SWING.push - 15); expect(Math.abs(held.x)).toBeLessThan(5); expect(held.d / free.d).toBeCloseTo(1 + SWING.more, 1);
  });
  it('말뚝은 줄을 옮겨 매어 손을 비운다. 매인 적은 170 밖으로 못 걸어 나가고, 타래는 다시 줄을 건다', () => {
    const { a, h, v, w, foe, s } = hooked(); run(a, 0.3); cast(a, h, 2, { x: s.x + 150, y: s.y }); run(a, 0.4); const p = stakesOf(a, h)[0]; expect(p).toBeTruthy(); expect(ropeOf(a, h)).toBeNull(); expect(h.cds[0]).toBeLessThanOrEqual(0); expect(ropesOn(a, v.uid)[0].post).toBe(p.id); expect(towWord(a, v)).toBe('말뚝에 매임');
    foe.move = { x: 1, y: 0 }; run(a, 2); expect(dist(p.pos, v.pos)).toBeLessThan(STAKE.len + 6); w.pos = { x: s.x + 60, y: s.y + 200 }; run(a, 0.1); expect(cast(a, h, 0, w.pos)).toBe(true); run(a, 0.5); expect(ropeOf(a, h)!.uid).toBe(w.uid); expect(ropesOn(a, v.uid).length).toBe(1); run(a, STAKE.sec); expect(ropesOn(a, v.uid).length).toBe(0); expect(stakesOf(a, h).length).toBe(0); expect(a.b.units.some((t) => a.info.get(t.uid)?.peg !== undefined && t.hp > 0)).toBe(false);
  });
  it('말뚝은 피해가 얼마든 적 영웅이 네 번 치면 뽑힌다. 병사는 치지 못하고, 사람은 매인 쪽으로 밀며 공격하면 친다', () => {
    const { a, h, v, foe, s } = hooked(); cast(a, h, 2, { x: s.x + 150, y: s.y }); run(a, 0.4); const p = stakesOf(a, h)[0], t = a.b.units.find((x) => x.uid === p.body)!; const far = v.pos.x; v.pos.x = p.pos.x + 60; foe.attack = true; foe.move = { x: -1, y: 0 }; expect(pickTarget(a, foe, v, 0)?.uid).toBe(t.uid); foe.attack = false; foe.move = { x: 0, y: 0 }; v.pos.x = far;
    hurt(a, t, 9999, { hero: null, uid: null }); expect(p.hp).toBe(STAKE.hits); for (let i = 0; i < STAKE.hits; i++) { expect(p.gone).toBe(0); hurt(a, t, 9999, { hero: 3, uid: v.uid }); hurt(a, t, 9999, { hero: 3, uid: v.uid }); run(a, STAKE.beat + 0.05); } expect(p.end).toBe('post'); expect(ropesOn(a, v.uid).length).toBe(0);
  });
  it('말뚝에 맨 우리 편은 말뚝 곁에서만 피해를 덜 입고, 걸음이 막히지 않는다', () => { const { a, h, m, mate, s } = helped(); cast(a, h, 2, { x: s.x + 150, y: s.y }); run(a, 0.4); expect(towCut(a, m)).toBe(ROPE.cut); mate.move = { x: 0, y: 1 }; const y = m.pos.y; run(a, 2.4); expect(m.pos.y - y).toBeGreaterThan(STAKE.len + 20); expect(towCut(a, m)).toBe(0); });
});

describe('타래: 모두 끌어내기', () => {
  it('적은 앞, 우리 편은 등 뒤로 끌고, 끝에 적은 피해와 묶임, 우리 편은 보호막을 얻는다', () => {
    const { a, h, u, v, w, m, s } = duo(); v.pos = { x: s.x + 300, y: s.y - 60 }; w.pos = { x: s.x + 320, y: s.y + 80 }; m.pos = { x: s.x + 260, y: s.y }; run(a, 0.05); cast(a, h, 3, { x: s.x + 300, y: s.y }); run(a, HAUL.late - 0.1); expect(ropesOn(a, v.uid).length).toBe(0); run(a, 0.2); expect([v, w, m].map((x) => ropesOn(a, x.uid).length)).toEqual([1, 1, 1]); expect(towNo(a, h, HEROES.tarae.skills[0])).not.toBe(''); h.cds.fill(0); expect(cast(a, h, 0, v.pos)).toBe(false);
    run(a, HAUL.sec - 0.4); expect(m.pos.x).toBeLessThan(u.pos.x - 30); for (const x of [v, w]) { expect(x.pos.x).toBeGreaterThan(u.pos.x + 30); expect(dist(x.pos, u.pos)).toBeLessThan(240); } const b = v.hp; run(a, 0.4); expect(v.hp).toBeLessThan(b); expect(stunned(a, v)).toBe(true); expect(cocoonOf(a, m)!.hp).toBeGreaterThan(m.stats.maxHp * HAUL.shield * 0.99); expect(cocoonOf(a, v)).toBeNull();
  });
  it('모두 끌어내는 동안에는 줄 걸기와 말뚝 박기가 쓸 수 있는 단추로 보이지 않고, 누르면 까닭을 알린다', () => { const { a, h, v } = duo(); expect([0, 1, 2].map((i) => castBlock(a, h, i))).toEqual(['', '', '']); cast(a, h, 3, v.pos); run(a, 1); expect([0, 1, 2].map((i) => castBlock(a, h, i))).toEqual(['모두 끌어내는 중', '', '모두 끌어내는 중']); run(a, HAUL.late + HAUL.sec); expect(castBlock(a, h, 0)).toBe(''); });
  it('끄는 거리는 앞의 줄과 합쳐 220 을 넘지 않는다', () => { const { a, h, v } = hooked(), x = v.pos.x; h.move = { x: -1, y: 0 }; run(a, 1.6); h.move = { x: 0, y: 0 }; cast(a, h, 3, v.pos); h.move = { x: -1, y: 0 }; run(a, HAUL.late + HAUL.sec + 0.1); expect(x - v.pos.x).toBeLessThanOrEqual(PULL.cap + 3); });
  it('타래를 묶거나 밀쳐 내면 모두 풀리고 피해도 없다', () => { for (const how of ['stun', 'push']) { const { a, h, u, v } = duo(); cast(a, h, 3, v.pos); run(a, 1); expect(ropesOn(a, v.uid).length).toBe(1); const b = v.hp; if (how === 'stun') stun(a, u, 0.5); else u.leapAt = a.b.time; run(a, 0.1); expect(ropesOn(a, v.uid).length, how).toBe(0); run(a, 3); expect(v.hp).toBe(b); } });
});

describe('타래: 저장과 돌아보기, 판 전체', () => {
  it('줄을 쥔 채 저장했다가 이어도 같은 판이 된다', () => {
    const teams = { player: ['tarae', 'lennox', 'velo'], enemy: ['tarae', 'orr', 'halvar'] } as never, a = createArena({ hero: 'tarae', seed: 78, auto: true, teams }), sig = (x: ArenaState) => JSON.stringify([x.b.units.map((u) => [u.uid, u.hp, u.pos.x, u.pos.y]), x.tows, x.heroes.map((h) => [h.tow, h.cds, h.gold, h.kills])]);
    while (a.b.time < 400 && !a.tows.some((p) => p.kind === 'rope' && !p.gone)) stepArena(a); expect(a.tows.length).toBeGreaterThan(0); const b = fromText(toText(a)), c = unpack(pack(a)); for (const x of [a, b, c]) run(x, 12); expect(sig(b)).toBe(sig(a)); expect(sig(c)).toBe(sig(a));
  }, 60000);
  it('적의 갈고리·쇠뭉치·말뚝·궁극기는 위험 자리로 뜬다', () => { for (const i of [0, 1, 2, 3]) { const e = duo('velo', 'tarae'), b = bodyOf(e.a, e.foe)!; e.foe.cds.fill(0); cast(e.a, e.foe, i, e.u.pos); run(e.a, 0.12); expect(dangers(e.a, b.pos).length, String(i)).toBeGreaterThan(0); run(e.a, 5.6); expect(dangers(e.a, b.pos).length, String(i)).toBe(0); } });
  it('컴퓨터 타래가 다섯 전장에서 네 스킬을 두루 쓰고, 걸린 적은 한도를 넘어 끌리지 않는다', () => {
    MAP_IDS.forEach((map, n) => { const a = createArena({ hero: 'tarae', seed: 310 + n, auto: true, map, teams: { player: ['tarae', 'lennox', 'velo'], enemy: ['tarae', 'orr', 'halvar'] } } as never), kinds = new Set<string>(), mate = { n: 0 }; while (a.b.time < 480 && !a.winner) { stepArena(a); for (const p of a.tows) { kinds.add(p.kind); if (p.mate) mate.n++; if (p.kind === 'rope' && !p.mate && !p.troop) expect(p.drag).toBeLessThanOrEqual(PULL.cap + 0.01); } for (const u of a.b.units) if (!Number.isFinite(u.pos.x + u.pos.y)) throw new Error('자리'); } expect([...kinds].sort(), map).toEqual(['haul', 'hook', 'rope', 'stake', 'swing']); });
  }, 120000);
});
