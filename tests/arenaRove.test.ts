import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { castBlock, castVoid } from '../src/arena/castwhy';
import { dangers } from '../src/arena/danger';
import { skillNow } from '../src/arena/dread';
import { frozen } from '../src/arena/elements';
import { DARK } from '../src/arena/ground';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { openSpot } from '../src/arena/links';
import { MAP_H, MAP_IDS } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { toDummies } from '../src/arena/practice';
import { AXE, BOUNTY, CHOP, EYE, FACES, FIST, LASSO, MASK, NOON, REVEL, RINGS, SMOKE, TIMBER, TOSS, TREE, TURN, VERVE, WHIRLING, barehand, canRecall, planted, roveWord, verveOf, wanted } from '../src/arena/rove';
import { addUnit, bodyOf, canCast, cast, dist, give, hurt, inReach, kindOf, slow, stun, stunned, strike, type ArenaState, type HeroSt } from '../src/arena/rules';
import { createArena } from './calmArena';
import { stepArena } from '../src/arena/sim';
import { pack, unpack } from '../src/arena/snapshot';

/** 카야·무영·시구르 (1.5.0) */
const NEW = ['kaya', 'muyoung', 'sigur'] as const;
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: HeroKey, foe: HeroKey = 'halvar', extra: Partial<Parameters<typeof createArena>[0]> = {}) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] }, ...extra } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) give(a, o, 9999, 0); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.cooldown = 1e9; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.cooldown = 1e9; u.facing = u.turretAngle = 0;
  const mates = [at(1, s.x - 900, s.y), at(2, s.x - 900, s.y + 150)], v = at(3, s.x + 70, s.y), far = [at(4, s.x + 900, s.y), at(5, s.x + 900, s.y + 150)];
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(a, 0.12); return { a, h, u, s, v, mates, far, foe: a.heroes[3] };
};
const FULL = 90000;
const troop = (a: ArenaState, x: number, y: number, hp = FULL) => { const t = addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x, y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 }, { hp, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; return t; };
const lost = (a: ArenaState, t: { hp: number }, sec: number) => { const l: Array<{ at: number; dmg: number }> = [], t0 = a.b.time; let was = t.hp; while (a.b.time < t0 + sec) { stepArena(a); if (t.hp < was - 0.5) l.push({ at: a.b.time - t0, dmg: was - t.hp }); was = t.hp; } return l; };
const kill = (a: ArenaState, h: HeroSt, t: Parameters<typeof hurt>[1]) => hurt(a, t, 1e7, { hero: h.id, uid: h.uid });

describe('카야', () => {
  it('현상금: 적 한 명에게 수배가 붙고, 카야가 쓰러뜨리거나 도와야 골드를 더 받고 다음으로 옮겨 간다', () => {
    const { a, h, v, u, far } = duo('kaya'), H = a.heroes; expect(H.filter((o) => wanted(a, o)).map((o) => o.id)).toEqual([3]); expect(roveWord(a, v)).toBe('수배'); expect(roveWord(a, u)).toBe('');
    // 남이 혼자 쓰러뜨리면 그대로 남는다
    kill(a, H[1], v); expect(h.rove.want).toBe(3); expect(h.gold).toBeLessThan(10);
    H[1].gold = h.gold = 0; h.rove.want = 4; hurt(a, far[0], 5, { hero: 0, uid: h.uid }); kill(a, H[1], far[0]); const help = h.gold; expect(h.rove.want).toBe(5); expect(help).toBeGreaterThan(BOUNTY.help);
    h.gold = 0; h.rove.want = 5; const w = kill(a, h, far[1]); expect(w).toBeGreaterThan(0); expect(h.rove.want).toBe(3); expect(h.gold).toBeGreaterThan(BOUNTY.kill + 100);
    // 판이 기울지 않을 만큼: 처치 골드의 3분의 1 아래
    expect(BOUNTY.kill / 190).toBeLessThan(1 / 3);
  });
  it('올가미: 0.45초 뒤 안의 적을 가운데로 끌어 0.8초 묶는다', () => {
    const { a, h, v, s } = duo('kaya'); v.pos = { x: s.x + 160, y: s.y }; const c = { x: s.x + 220, y: s.y }; cast(a, h, 0, c); run(a, LASSO.late - 0.06); expect(stunned(a, v)).toBe(false); run(a, 0.12); expect(stunned(a, v)).toBe(true); expect(dist(v.pos, c)).toBeLessThan(45); run(a, LASSO.stun); expect(stunned(a, v)).toBe(false);
  });
  it('연막 구르기: 구르면 바로 쏠 수 있고, 떠난 자리의 연막은 적의 사거리만 30% 줄인다', () => {
    const { a, h, u, v, s, mates } = duo('kaya', 'teres'); u.cooldown = 1; mates[0].pos = { x: s.x - 40, y: s.y }; v.pos = { x: s.x + 40, y: s.y }; const r = v.stats.attackRange, m = mates[0].stats.attackRange; expect(cast(a, h, 1, { x: s.x - 300, y: s.y })).toBe(true); expect(u.cooldown).toBe(0); expect(s.x - u.pos.x).toBeGreaterThan(120);
    run(a, 0.1); expect(v.stats.attackRange).toBeCloseTo(r * (1 - DARK.range), 5); expect(mates[0].stats.attackRange).toBe(m); v.pos = { x: s.x + 300, y: s.y }; run(a, 0.1); expect(v.stats.attackRange).toBe(r); v.pos = { ...s }; run(a, SMOKE.sec); expect(v.stats.attackRange).toBe(r); expect(a.dim).toBe(false);
  });
  it('정조준: 0.7초 겨누고, 병사를 꿰뚫어 처음 맞은 영웅에게서 멎으며, 잃은 체력만큼 더 아프다', () => {
    const shot = (left: number) => { const { a, h, v, s, far, u } = duo('kaya'), t = troop(a, s.x + 120, s.y); v.stats.maxHp = 9000; v.hp = 9000 * left; v.pos = { x: s.x + 300, y: s.y }; far[0].pos = { x: s.x + 420, y: s.y }; const was = v.hp, w = far[0].hp; cast(a, h, 2, v.pos); h.move = { x: 0, y: 1 }; expect(canCast(a, h, 0)).toBe(false); expect(castBlock(a, h, 0)).not.toBe(''); run(a, EYE.aim - 0.06); expect(u.pos.y).toBeCloseTo(s.y, 3); expect(v.hp).toBeGreaterThanOrEqual(was); const now = v.hp; run(a, 0.12); expect(t.hp).toBeLessThan(FULL); expect(far[0].hp).toBe(w); expect(canCast(a, h, 0)).toBe(true); return now - v.hp; };
    expect(shot(0.5) / shot(1)).toBeCloseTo(1 + EYE.lost * 0.5, 1);
  });
  it('정조준으로 영웅을 쓰러뜨리면 바로 다시 쓸 수 있고, 겨누다 묶이면 끊긴다. 적이 겨누면 붉은 선이 보인다', () => {
    const { a, h, v, u, s } = duo('kaya'); v.pos = { x: s.x + 250, y: s.y }; v.hp = 30; cast(a, h, 2, v.pos); run(a, 0.75); expect(v.hp).toBeLessThanOrEqual(0); expect(h.cds[2]).toBe(0);
    cast(a, h, 2, v.pos); run(a, 0.3); stun(a, u, 0.3); run(a, 0.1); expect(h.rove.lock).toBeNull(); expect(a.roves.find((p) => p.kind === 'aim' && !p.n)!.gone).toBeGreaterThan(0);
    const e = duo('velo', 'kaya'); cast(e.a, e.foe, 2, e.u.pos); run(e.a, 0.3); const z = dangers(e.a, e.u.pos); expect(z.length).toBe(1); expect(z[0].to).toBeTruthy();
  });
  it('정오의 여섯 발: 영웅을 먼저 고루 쏘고, 한 명이 다 맞아도 여섯 발의 피해를 다 받지는 않는다', () => {
    const { a, h, v, u, s } = duo('kaya'), t = troop(a, s.x + 60, s.y + 60); v.stats.maxHp = v.hp = 9000; cast(a, h, 3, s); h.move = { x: 1, y: 0 }; const l = lost(a, v, 2.4); expect(l.length).toBe(NOON.n); expect(l[0].at).toBeCloseTo(NOON.late, 1); for (let k = 1; k < 6; k++) expect(l[k].dmg / l[k - 1].dmg).toBeCloseTo(NOON.fade, 1); expect(t.hp).toBe(FULL); expect(l.reduce((n, x) => n + x.dmg, 0) / l[0].dmg).toBeLessThan(3.5);
    expect(u.pos.x).toBeLessThan(s.x + 45); h.move = { x: 0, y: 0 }; const q = duo('kaya'); q.far[0].pos = { x: q.s.x - 100, y: q.s.y }; cast(q.a, q.h, 3, q.s); run(q.a, 2.4); const p = q.a.roves.find((x) => x.kind === 'noon')!; expect([...p.tally.values()]).toEqual([3, 3]);
    const w = duo('kaya'); cast(w.a, w.h, 3, w.s); run(w.a, 1.15); stun(w.a, w.u, 0.5); run(w.a, 1.5); expect(w.a.roves.find((x) => x.kind === 'noon')!.n).toBe(2);
  });
});

describe('무영', () => {
  it('탈은 붉은 탈·검은 탈·흰 탈 차례로 돌고, 바꾸는 순간 새 탈이 한 번 울린다', () => {
    const { a, h, v, u } = duo('muyoung'); v.stats.maxHp = v.hp = 9000; expect(FACES[h.rove.mask]).toBe('붉은 탈'); expect(skillNow(a, h, 0).dmg).toBe(0);
    cast(a, h, 0, u.pos); run(a, TURN.late + 0.05); expect(h.rove.mask).toBe(1); expect(v.hp).toBe(9000); expect(stunned(a, v)).toBe(true); expect(roveWord(a, u)).toBe('검은 탈 · 신명 1');
    u.hp = 500; h.cds[0] = 0; cast(a, h, 0, u.pos); run(a, TURN.late + 0.05); expect(h.rove.mask).toBe(2); expect(u.hp).toBeGreaterThan(500 + u.stats.maxHp * TURN.heal * 0.95);
    h.cds[0] = 0; cast(a, h, 0, u.pos); run(a, TURN.late + 0.05); expect(h.rove.mask).toBe(0); expect(v.hp).toBeLessThan(9000);
  });
  it('쓴 탈의 힘은 240 안의 우리 편에게만 듣고, 바꾸면 곧 다음 것으로 넘어간다', () => {
    const { a, h, s, mates, v } = duo('muyoung'), m = a.heroes[1]; mates[0].pos = { x: s.x - 200, y: s.y }; const base = mates[1].stats.attackDamage; run(a, 0.6); const has = (o: HeroSt, id: string) => o.boosts.find((x) => x.id === id); expect(has(m, 'maskRed')?.atk).toBe(MASK.atk); expect(has(a.heroes[2], 'maskRed')).toBeUndefined(); expect(has(a.heroes[3], 'maskRed')).toBeUndefined(); expect(mates[1].stats.attackDamage).toBe(base);
    cast(a, h, 0, s); run(a, 1.5); expect(has(m, 'maskRed')).toBeUndefined(); expect(has(m, 'maskDark')?.taken).toBe(MASK.taken); h.cds[0] = 0; cast(a, h, 0, s); run(a, 0.3); mates[0].hp = 200; m.lastHurt = a.b.time; const w = v.hp; run(a, 2); expect(mates[0].hp).toBeGreaterThan(200 + mates[0].stats.maxHp * MASK.heal * 1.9); expect(v.hp).toBeGreaterThanOrEqual(w);
  });
  it('신명: 다섯 겹까지 쌓이고 10초 동안 안 바꾸면 식는다', () => {
    const { a, h, u } = duo('muyoung'), sp = u.stats.moveSpeed, cd = u.stats.attackCooldown; for (let k = 0; k < 7; k++) { h.cds[0] = 0; cast(a, h, 0, u.pos); } expect(verveOf(a, h)).toBe(VERVE.max); expect(u.stats.moveSpeed / sp).toBeCloseTo(1 + VERVE.max * VERVE.speed, 3); expect(u.stats.attackCooldown).toBeLessThan(cd); run(a, VERVE.sec + 0.1); expect(verveOf(a, h)).toBe(0); expect(u.stats.moveSpeed).toBeCloseTo(sp, 3);
  });
  it('판 기록: 붉은 탈로 바꾼 피해, 세 탈의 던지기, 놀이판의 피해가 모두 제 스킬에 적힌다', () => {
    const D = (n: number, face: 0 | 1 | 2) => { const { a, h, v, s } = duo('muyoung'); v.stats.maxHp = v.hp = 90000; h.rove.mask = face; const was = a.diary!.dmg.map((x) => x.reduce((p, q) => p + q, 0)); cast(a, h, n, { x: s.x + 60, y: s.y }); run(a, 4); return a.diary!.dmg.map((x, i) => Math.round(x.reduce((p, q) => p + q, 0) - was[i])).slice(1, 5); };
    const only = (l: number[], n: number, some = true) => { expect(l[n] > 0).toBe(some); expect(l.filter((x, i) => i !== n && x)).toEqual([]); };
    only(D(0, 2), 0); only(D(0, 0), 0, false); only(D(0, 1), 0, false); only(D(2, 0), 2); only(D(2, 1), 2); only(D(2, 2), 2, false); only(D(3, 0), 3); only(D(1, 0), 1);
  });
  it('맴돌기: 걸으며 다섯 번 치고 덜 다치며, 그동안 평타는 치지 않는다', () => {
    const { a, h, u, v, foe } = duo('muyoung'); v.stats.maxHp = v.hp = 9000; const raw = hurt(a, u, 50, { hero: foe.id, uid: foe.uid }); u.cooldown = 0; cast(a, h, 1, u.pos); expect(hurt(a, u, 50, { hero: foe.id, uid: foe.uid }) / raw).toBeLessThan(0.85); h.attack = true; const l = lost(a, v, WHIRLING.sec - 0.05); expect(l.length).toBe(5); run(a, 0.3); expect(u.cooldown).toBeGreaterThan(0);
  });
  it('탈 던지기: 쓴 탈에 따라 피해, 어지러움, 회복과 느려짐', () => {
    for (const f of [0, 1, 2] as const) {
      const { a, h, u, v, s } = duo('muyoung'); h.rove.mask = f; v.stats.maxHp = v.hp = 9000; u.hp = 400; h.lastHurt = a.b.time; expect(castVoid(a, h, 2)).toBe(false); cast(a, h, 2, { x: s.x + 50, y: s.y }); run(a, TOSS.late + 0.06);
      expect(stunned(a, v)).toBe(f === 1); expect(v.hp < 9000).toBe(f !== 2); expect(u.hp > 400 + u.stats.maxHp * TOSS.heal * 0.95).toBe(f === 2); if (f === 2) expect(v.slowFactor).toBeCloseTo(1 - TOSS.slow, 5);
    }
  });
  it('탈놀이 한마당: 안의 우리 편은 세 탈의 힘을 함께 받고, 큰 탈이 여섯 번 울린다', () => {
    const { a, h, v, mates, s } = duo('muyoung'); v.stats.maxHp = v.hp = 90000; mates[0].pos = { x: s.x - 100, y: s.y }; cast(a, h, 3, s); run(a, REVEL.late + 0.6); const ids = a.heroes[1].boosts.map((x) => x.id); expect(ids).toContain('maskRed'); expect(ids).toContain('maskDark'); const p = a.roves.find((x) => x.kind === 'revel')!; const l = lost(a, v, REVEL.sec); expect(l.length + 1).toBe(HEROES.muyoung.skills[3].hits); expect(p.n).toBe(REVEL.n);
  });
});

describe('시구르', () => {
  it('도끼: 꽂혀 둘레를 느리게 하고, 다시 쓰면 돌아오며 길 위의 적을 베어 얼린다. 없는 동안은 맨주먹이다', () => {
    const { a, h, u, v, s } = duo('sigur'), t = troop(a, s.x + 150, s.y), off = troop(a, s.x + 150, s.y + 90), atk = u.stats.attackDamage; v.pos = { x: s.x + 240, y: s.y + 100 }; cast(a, h, 0, { x: s.x + 300, y: s.y }); expect(barehand(h)).toBe(true); expect(u.stats.attackDamage / atk).toBeCloseTo(1 - FIST.atk, 3); expect(canRecall(a, h)).toBe(false); expect(t.hp).toBe(FULL);
    run(a, AXE.again + 0.05); expect(canRecall(a, h)).toBe(true); expect(v.slowFactor).toBeCloseTo(1 - AXE.slow, 5); expect(roveWord(a, u)).toContain('맨주먹'); expect(skillNow(a, h, 0).aim).toBe('self'); expect(cast(a, h, 0, u.pos)).toBe(true); expect(canCast(a, h, 0)).toBe(false); run(a, 0.45);
    expect(frozen(a, t)).toBe(true); expect(t.hp).toBeLessThan(FULL); expect(off.hp).toBe(FULL); expect(barehand(h)).toBe(false); expect(h.cds[0]).toBeGreaterThan(5); expect(h.rove.rings).toBe(RINGS.troop); expect(u.stats.attackDamage / atk).toBeCloseTo(1 + RINGS.atk, 3);
  });
  it('부르지 않아도 6초가 지나면 돌아오고, 묶여 있어도 돌아온다', () => { const { a, h, u, s } = duo('sigur'); cast(a, h, 0, { x: s.x + 200, y: s.y + 150 }); run(a, 5.9); expect(planted(a, h)).toBeTruthy(); stun(a, u, 2); run(a, 1); expect(barehand(h)).toBe(false); expect(h.cds[0]).toBeLessThan(5); });
  it('나이테: 영웅은 세 줄, 열 줄까지. 8초 뒤부터 2초마다 한 줄씩 줄고 쓰러지면 사라진다', () => {
    const { a, h, u, v, s, foe } = duo('sigur'); v.stats.maxHp = v.hp = 90000; for (let k = 0; k < 5; k++) { v.pos = { x: s.x + 100, y: s.y }; h.cds[0] = 0; cast(a, h, 0, { x: s.x + 200, y: s.y }); run(a, 0.6); cast(a, h, 0, s); run(a, 0.5); if (!k) expect(h.rove.rings).toBe(RINGS.hero); } expect(h.rove.rings).toBe(RINGS.max); run(a, RINGS.keep - 0.6); expect(h.rove.rings).toBe(RINGS.max); run(a, 0.7); expect(h.rove.rings).toBe(RINGS.max - 1); run(a, 4); expect(h.rove.rings).toBe(RINGS.max - 3);
    h.cds[0] = 0; cast(a, h, 0, { x: s.x + 200, y: s.y }); run(a, 0.5); kill(a, foe, u); expect(h.rove.rings).toBe(0); expect(h.rove.axe).toBeNull(); expect(h.boosts).toEqual([]); run(a, 2.5); expect(a.roves.length).toBe(0);
  });
  it('장작 패기: 얼거나 묶인 적은 40% 더 다치고, 꽂아 둔 도끼에서도 얼음이 솟는다', () => {
    const one = (held: boolean) => { const { a, h, s } = duo('sigur'), t = troop(a, s.x + 80, s.y), back = troop(a, s.x - 60, s.y); if (held) stun(a, t, 1); cast(a, h, 1, t.pos); run(a, CHOP.late + 0.05); expect(back.hp).toBe(FULL); return FULL - t.hp; }; expect(one(true) / one(false)).toBeCloseTo(CHOP.held, 2);
    const { a, h, s } = duo('sigur'), t = troop(a, s.x + 250, s.y + 60); cast(a, h, 0, { x: s.x + 250, y: s.y }); run(a, 0.5); const hp = t.hp; cast(a, h, 1, { x: s.x - 50, y: s.y }); run(a, CHOP.late + 0.05); expect(t.hp).toBeLessThan(hp); expect(frozen(a, t)).toBe(true);
  });
  it('나무 쓰러뜨리기와 천년목: 떨어지기 전에는 비킬 수 있고, 깔리면 얼어붙는다', () => {
    const { a, h, v, s } = duo('sigur'), t = troop(a, s.x + 250, s.y), side = troop(a, s.x + 250, s.y + 70); v.pos = { x: s.x + 200, y: s.y }; v.stats.maxHp = v.hp = 9000; cast(a, h, 2, v.pos); run(a, TIMBER.late - 0.06); expect(v.hp).toBe(9000); run(a, 0.12); expect(frozen(a, v)).toBe(true); expect(t.hp).toBeLessThan(FULL); expect(side.hp).toBe(FULL); run(a, 2); expect(v.slowFactor).toBeCloseTo(1 - TIMBER.slow, 5); run(a, TIMBER.sec); expect(a.b.time > v.slowUntil).toBe(true);
    const q = duo('sigur'); q.v.stats.maxHp = q.v.hp = 9000; q.v.pos = { x: q.s.x + 550, y: q.s.y + 50 }; cast(q.a, q.h, 3, { x: q.s.x + 600, y: q.s.y }); expect(canCast(q.a, q.h, 0)).toBe(false); run(q.a, 0.5); stun(q.a, q.u, 0.2); run(q.a, TREE.late - 0.56); expect(q.v.hp).toBe(9000); run(q.a, 0.12); expect(q.v.hp).toBeLessThan(9000); expect(frozen(q.a, q.v)).toBe(true);
  });
});

describe('함께 지킬 것', () => {
  it('설명의 숫자가 규칙과 같다', () => {
    const has = (t: string, ...w: Array<string | number>) => w.forEach((x) => expect(t).toContain(String(x))), [K, M, G] = NEW.map((k) => HEROES[k]), p = (v: number) => `${Math.round(v * 1000) / 10}%`;
    has(K.blurb, `${BOUNTY.kill}골드`, `${BOUNTY.help}골드`); has(K.skills[0].desc, `${LASSO.late}초`, `${LASSO.stun}초`); has(K.skills[1].desc, `반경 ${SMOKE.r}`, `${SMOKE.sec}초`, p(DARK.range)); has(K.skills[2].desc, `${EYE.aim}초`); has(K.skills[3].desc, `${NOON.late}초`, `${NOON.every}초`, p(NOON.fade)); expect(K.skills[3].hits).toBe(NOON.n);
    has(M.blurb, p(VERVE.aspd), p(VERVE.speed), `${VERVE.sec}초`); has(M.skills[0].desc, `반경 ${MASK.r}`, p(MASK.atk), p(MASK.taken), p(MASK.heal), `${TURN.stun}초`, p(TURN.heal)); has(M.skills[1].desc, `${WHIRLING.sec}초`, p(WHIRLING.speed), p(WHIRLING.taken)); has(M.skills[2].desc, `${TOSS.late}초`, `${TOSS.stun}초`, p(TOSS.heal), `${TOSS.slowFor}초`, p(TOSS.slow)); has(M.skills[3].desc, `${REVEL.sec}초`, `${REVEL.every}초`, `${REVEL.stun}초`, p(REVEL.heal));
    has(G.blurb, p(RINGS.atk), p(RINGS.taken), `${RINGS.keep}초`, `${RINGS.drop}초`); has(G.skills[0].desc, p(AXE.land), `${AXE.sec}초`, `반경 ${AXE.slowR}`, p(AXE.slow), `${AXE.freeze}초`, p(FIST.atk), p(FIST.speed)); has(G.skills[1].desc, p(CHOP.held - 1), `반경 ${CHOP.ice}`, p(CHOP.iceDmg), `${CHOP.freeze}초`); has(G.skills[2].desc, `${TIMBER.late}초`, `${TIMBER.freeze}초`, `${TIMBER.sec}초`, p(TIMBER.slow)); has(G.skills[3].desc, `${TREE.late}초`, `${TREE.freeze}초`);
    for (const k of NEW) for (const s of HEROES[k].skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy();
  });
  it('연습 판에서 자리를 되돌리면 도끼와 겨눔이 남지 않는다', () => { const { a, h, u, s } = duo('sigur', 'halvar', { practice: true } as never); cast(a, h, 0, { x: s.x + 150, y: s.y }); run(a, 0.6); toDummies(a); expect(h.rove.axe).toBeNull(); expect(h.boosts.some((x) => x.id === 'fists')).toBe(false); expect(u.hp).toBeGreaterThan(0); });
  it('평타: 도끼가 없어도 칠 수 있고, 느린 적에게도 닿는다', () => { const { a, h, u, v, s } = duo('sigur'); cast(a, h, 0, { x: s.x + 200, y: s.y }); slow(a, v, 0.3, 1); u.cooldown = 0; expect(inReach(u, v)).toBe(true); expect(strike(a, u, v)).toBe(true); });
  const teams = { player: ['kaya', 'muyoung', 'sigur'], enemy: ['sigur', 'kaya', 'muyoung'] } as never;
  it('같은 씨앗은 같은 판이고, 도중에 저장했다 이어도 똑같이 흐른다', () => {
    const play = () => createArena({ hero: 'kaya', seed: 77, auto: true, teams }), sig = (a: ArenaState) => JSON.stringify([a.b.units.map((u) => [u.uid, u.hp, u.pos.x, u.pos.y]), a.roves.map((p) => [p.kind, p.n, p.pos.x]), a.heroes.map((h) => [h.rove, h.gold, h.kills])]);
    const a = play(), b = play(); run(a, 200); run(b, 200); expect(sig(b)).toBe(sig(a)); const c = unpack(pack(b)); run(a, 40); run(c, 40); expect(sig(c)).toBe(sig(a));
  }, 120000);
  it('네 전장과 여러 규칙에서 컴퓨터가 열두 스킬을 모두 쓰고, 도끼를 되부르고, 세 탈을 돌려 쓴다', () => {
    const used = new Set<string>(); let back = 0; const masks = new Set<number>();
    MAP_IDS.forEach((map, i) => { const a = createArena({ hero: 'kaya', seed: 300 + i, auto: true, map, rule: RULE_KEYS[i % RULE_KEYS.length], teams }); const was = new Map<number, number>(); let early = 0;
      while (a.b.time < 420 && !a.winner) { stepArena(a); for (const h of a.heroes) { const u = bodyOf(a, h); expect(Number.isFinite(u?.pos.x ?? 0)).toBe(true); if (h.def.key === 'muyoung') masks.add(h.rove.mask); const X = h.rove.axe; if (X && was.get(h.id) !== X.id && a.roves.some((p) => p.id === X.id && p.kind === 'back')) { was.set(h.id, X.id); if (a.b.time - X.at < AXE.sec) early++; } } for (const p of a.roves) used.add(p.kind); }
      back += early; });
    for (const k of ['lasso', 'smoke', 'aim', 'noon', 'turn', 'whirl', 'toss', 'revel', 'axe', 'back', 'chop', 'ice', 'timber', 'tree']) expect(used, k).toContain(k); expect(back).toBeGreaterThan(10); expect(masks.size).toBe(3);
  }, 400000);
});
