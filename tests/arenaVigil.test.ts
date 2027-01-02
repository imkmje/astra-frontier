import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { dangers } from '../src/arena/danger';
import { skillNow } from '../src/arena/dread';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { openSpot } from '../src/arena/links';
import { MAP_H, MAP_IDS } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { toDummies } from '../src/arena/practice';
import { addUnit, bodyOf, cast, dist, hurt, kindOf, slow, stun, stunned, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { pack, unpack } from '../src/arena/snapshot';
import { BOMBS, DREAM, LINKED, MOUNT, NIGHT, REST, SLEEP, SONG, STOKE, VENT, WHISPER, asleep, blowR, canBlow, craters, drowsy, rested, vigilWord, wakeUp } from '../src/arena/vigil';

/** 벨켄·레테 */
const NEW = ['velken', 'lethe'] as const;
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: HeroKey, foe: HeroKey = 'halvar', extra: Partial<Parameters<typeof createArena>[0]> = {}) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] }, ...extra } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const t of a.b.units) t.cooldown = 1e9; const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) grown(a, o); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.cooldown = 1e9; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.cooldown = 1e9; u.facing = u.turretAngle = 0;
  const mates = [at(1, s.x - 900, s.y), at(2, s.x - 900, s.y + 150)], v = at(3, s.x + 70, s.y), far = [at(4, s.x + 900, s.y), at(5, s.x + 900, s.y + 150)];
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(a, 0.12); return { a, h, u, s, v, mates, far, foe: a.heroes[3] };
};
const FULL = 90000;
const troop = (a: ArenaState, x: number, y: number, kind: 'melee' | 'beast' = 'melee') => { const t = addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x, y }, { kind, hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0, ...(kind === 'beast' ? { camp: 0, rage: null } : {}) } as never, { hp: FULL, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; if (kind === 'beast') { t.slowFactor = 0; t.slowUntil = 1e9; } return t; };
/** 그동안 한 번에 가장 크게 잃은 체력 (저절로 낫는 몫이 섞이지 않게 틱마다 잰다) */
const dealt = (a: ArenaState, t: { hp: number }, sec: number, also?: { hp: number }) => { const to = a.b.time + sec - 1e-6; let top = 0, side = 0; while (a.b.time < to) { const was = t.hp, w2 = also?.hp ?? 0; stepArena(a); top = Math.max(top, was - t.hp); side = Math.max(side, w2 - (also?.hp ?? 0)); } return also ? [top, side] as never as number : top; };

describe('벨켄', () => {
  it('화구: 5초에 걸쳐 압력이 차고, 25%를 넘어야 다시 눌러 터뜨리며, 14초 뒤 그냥 꺼진다', () => {
    const { a, h, v, s } = duo('velken'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 250, y: s.y }; expect(cast(a, h, 0, v.pos)).toBe(true); const p = craters(a, h)[0]; expect(p.r).toBe(HEROES.velken.skills[0].size); expect(h.cds[0]).toBeGreaterThan(5);
    run(a, VENT.fill * VENT.ripe - 0.1); expect(canBlow(a, h)).toBe(false); expect(cast(a, h, 0, v.pos)).toBe(false); run(a, 0.2); expect(canBlow(a, h)).toBe(true); expect(h.cds[0]).toBeLessThanOrEqual(VENT.again); expect(skillNow(a, h, 0).range).toBe(VENT.far); expect(p.press).toBeCloseTo(VENT.ripe, 1); expect(vigilWord(a, bodyOf(a, h)!)).toMatch(/^화구 2\d%$/);
    run(a, VENT.fill * (1 - VENT.ripe)); expect(p.press).toBe(1); expect(v.hp).toBe(FULL); run(a, VENT.keep - VENT.fill); expect(craters(a, h).length).toBe(0); expect(v.hp).toBe(FULL); expect(canBlow(a, h)).toBe(false);
  });
  it('터뜨리기: 압력만큼 세고 넓으며, 가득 찼을 때만 0.9초 묶는다', () => {
    const once = (wait: number, off = 0) => { const { a, h, v, s } = duo('velken'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 250, y: s.y }; cast(a, h, 0, v.pos); run(a, wait); const k = craters(a, h)[0].press; slow(a, v, 0.1, 9); v.pos = { x: s.x + 250 + off, y: s.y }; expect(cast(a, h, 0, { x: s.x + 250, y: s.y })).toBe(true); const e = a.vigils.find((p) => p.kind === 'blow')!; run(a, VENT.late - 0.06); expect(v.hp).toBe(FULL); const d = dealt(a, v, 0.14), hold = stunned(a, v); run(a, VENT.stun); expect(stunned(a, v)).toBe(false); return { d, k, hold, r: e.r }; };
    const lo = once(2), hi = once(VENT.fill + 0.1); expect(lo.hold).toBe(false); expect(hi.hold).toBe(true); expect(lo.d / hi.d).toBeCloseTo(VENT.low + (1 - VENT.low) * lo.k, 2); expect(lo.r).toBeCloseTo(140 * (VENT.small + (1 - VENT.small) * lo.k), 1); expect(hi.r).toBe(140);
    expect(once(2, 145).d).toBeLessThan(1); expect(once(VENT.fill + 0.1, 145).d).toBeGreaterThan(20); // 압력이 낮으면 가장자리까지 닿지 않는다
  });
  it('단추 하나로 열고 터뜨린다: 터뜨릴 것이 있어도 새 화구의 대기는 따로 흐르고, 셋까지 열리며, 넷째를 열면 가장 오래된 것이 꺼진다', () => {
    const { a, h, s, v } = duo('velken'); v.pos = { x: s.x + 900, y: s.y - 300 }; const at = [{ x: s.x + 300, y: s.y }, { x: s.x, y: s.y + 300 }, { x: s.x - 300, y: s.y }, { x: s.x, y: s.y - 300 }]; cast(a, h, 0, at[0]); const cd = h.cds[0]; run(a, 2); expect(h.vigil.wait).toBeCloseTo(cd - 2, 0);
    // 대기가 남아 있으면 빈 땅을 눌러도 새로 열리지 않고 열린 것이 터진다
    const n = craters(a, h).length; expect(n).toBe(1); run(a, h.vigil.wait! + 0.05); cast(a, h, 0, at[1]); expect(craters(a, h).length).toBe(2); expect(h.vigil.wait).toBeGreaterThan(5);
    h.vigil.wait = 0; h.cds[0] = 0; cast(a, h, 0, at[2]); expect(craters(a, h).length).toBe(3); const first = craters(a, h)[0]; h.vigil.wait = 0; h.cds[0] = 0; cast(a, h, 0, at[3]); expect(craters(a, h).length).toBe(VENT.max); expect(first.gone).toBeGreaterThan(0);
    const B = duo('velken'); cast(B.a, B.h, 0, { x: B.s.x + 200, y: B.s.y }); run(B.a, 2.5); expect(cast(B.a, B.h, 0, { x: B.s.x - 200, y: B.s.y })).toBe(true); expect(craters(B.a, B.h).length).toBe(0); expect(B.a.vigils.some((p) => p.kind === 'blow')).toBe(true); run(B.a, 0.1); expect(B.h.cds[0]).toBeGreaterThan(3); // 다 터뜨리면 남은 대기가 돌아온다
  });
  it('이어진 땅속: 하나가 터지면 다른 화구의 압력이 25% 오르고, 압력 돋우기는 모두 35% 올린다', () => {
    const { a, h, s, v } = duo('velken'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 120, y: s.y }; cast(a, h, 0, { x: s.x + 300, y: s.y }); run(a, 2.4); h.vigil.wait = 0; h.cds[0] = 0; cast(a, h, 0, { x: s.x - 300, y: s.y }); const [x, y] = craters(a, h); run(a, 0.4); cast(a, h, 0, x.pos); const p0 = y.press; run(a, VENT.late + 0.06); expect(y.press - p0).toBeCloseTo(LINKED + (VENT.late + 0.06) / VENT.fill, 1);
    const p1 = y.press; cast(a, h, 2, s); run(a, STOKE.late - 0.06); expect(v.hp).toBe(FULL); run(a, 0.12); expect(v.hp).toBeLessThan(FULL); expect(v.slowFactor).toBeCloseTo(1 - STOKE.slow, 5); expect(y.press - p1).toBeCloseTo(STOKE.more + (STOKE.late + 0.06) / VENT.fill, 1);
  });
  it('화산탄: 0.5초 뒤부터 0.15초마다 여섯이 떨어지고, 한가운데에 그대로 서 있으면 모두 맞고 벗어나면 덜 맞는다', () => {
    const { a, h, s, v } = duo('velken'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 250, y: s.y }; cast(a, h, 1, v.pos); const e = a.vigils.find((p) => p.kind === 'bombs')!; expect(e.falls.length).toBe(BOMBS.n); expect(HEROES.velken.skills[1].hits).toBe(BOMBS.n); for (const f of e.falls) expect(dist(f, e.pos) + f.r).toBeLessThanOrEqual(e.r + 1e-6);
    run(a, BOMBS.late - 0.06); expect(v.hp).toBe(FULL); const count = () => { let n = 0, was = v.hp; for (let i = 0; i < 40; i++) { stepArena(a); if (v.hp < was - 0.5) n++; was = v.hp; } return n; }; expect(count()).toBe(BOMBS.n); expect(e.falls.every((f) => f.hit)).toBe(true);
    v.hp = FULL; h.cds[1] = 0; cast(a, h, 1, v.pos); v.pos = { x: s.x + 250, y: s.y + 100 }; expect(count()).toBeLessThanOrEqual(3);
  });
  it('깨어난 산: 0.7초 뒤 솟아 가운데를 4배로 치고 모든 화구를 채우며, 용암 덩이 열두 개는 0.7초 앞서 보인다', () => {
    const { a, h, s, v, far } = duo('velken'); for (const t of [v, far[0]]) t.stats.maxHp = t.hp = FULL; const c = { x: s.x + 300, y: s.y }; v.pos = { ...c }; cast(a, h, 0, { x: s.x, y: s.y + 200 }); run(a, 0.3); cast(a, h, 3, c); expect(HEROES.velken.skills[3].hits).toBe(MOUNT.n);
    run(a, MOUNT.late - 0.06); expect(v.hp).toBe(FULL); expect(craters(a, h)[0].press).toBeLessThan(0.3); const big = dealt(a, v, 0.12); expect(craters(a, h)[0].press).toBe(1); const m = a.vigils.find((p) => p.kind === 'mount')!; expect(m.falls.length).toBe(1); expect(m.falls[0].at - m.at).toBeCloseTo(MOUNT.fly, 5); expect(dist(m.falls[0], v.pos)).toBeLessThan(1);
    const one = dealt(a, v, MOUNT.fly + 0.1); expect(big / one).toBeGreaterThan(MOUNT.burst * 0.95); expect(big / one).toBeLessThan(MOUNT.burst * 1.1); expect(dangers(a, { x: 0, y: 0 }).length).toBe(0); run(a, MOUNT.every * MOUNT.n); expect(m.falls.length).toBe(MOUNT.n); expect(m.falls.every((f) => f.hit)).toBe(true); expect(far[0].hp).toBe(FULL);
  });
  it('적의 화구는 압력이 찰수록 넓은 붉은 테로 뜨고, 벨켄이 쓰러지면 꺼진다', () => {
    const e = duo('velo', 'velken'), z = () => dangers(e.a, e.u.pos); cast(e.a, e.foe, 0, e.u.pos); run(e.a, 1); expect(z().length).toBe(0); run(e.a, 2); const r1 = z()[0].r; expect(z().length).toBe(1); run(e.a, 2.5); expect(z()[0].r).toBeGreaterThan(r1);
    const b = bodyOf(e.a, e.foe)!; hurt(e.a, b, 1e7, { hero: 0, uid: e.u.uid }); run(e.a, 0.1); expect(craters(e.a, e.foe).length).toBe(0); expect(z().length).toBe(0); expect(e.foe.vigil.wait).toBeNull();
  });
});

describe('레테', () => {
  it('자장가: 1초를 머물면 1.6초 잠들고, 깬 뒤 5초는 다시 잠들지 않으며, 괴수는 잠들지 않는다', () => {
    const { a, h, s, v } = duo('lethe'); v.stats.maxHp = v.hp = FULL; const c = { x: s.x + 250, y: s.y }; v.pos = { ...c }; const t = troop(a, c.x + 40, c.y), bst = troop(a, c.x, c.y + 50, 'beast'); expect(HEROES.lethe.skills[0].hits).toBe(Math.round(SONG.sec / SONG.every));
    cast(a, h, 0, c); run(a, SONG.lull - 0.1); expect(asleep(a, v)).toBe(false); expect(drowsy(a, v)).toBeGreaterThan(0.8); expect(v.slowFactor).toBeCloseTo(1 - SONG.slow, 5); expect(vigilWord(a, v)).toMatch(/^졸음 \d+%$/); run(a, 0.2); expect(asleep(a, v)).toBe(true); expect(asleep(a, t)).toBe(true); expect(asleep(a, bst)).toBe(false); expect(stunned(a, v)).toBe(true); expect(vigilWord(a, v)).toBe('잠듦');
    const hp = v.hp; run(a, SLEEP.sec - 0.25); expect(asleep(a, v)).toBe(true); expect(v.hp).toBeGreaterThanOrEqual(hp); run(a, 0.3); expect(asleep(a, v)).toBe(false); expect(stunned(a, v)).toBe(false); expect(rested(a, v)).toBe(true); expect(vigilWord(a, v)).toBe('잠 깸');
    h.cds[0] = 0; cast(a, h, 0, c); run(a, SLEEP.rest - 0.5); expect(asleep(a, v)).toBe(false); expect(bst.hp).toBeLessThan(FULL); run(a, 0.6); h.cds[0] = 0; cast(a, h, 0, c); run(a, SONG.lull + 0.15); expect(asleep(a, v)).toBe(true);
  });
  it('자장가를 빨리 벗어나면 잠들지 않고 졸음이 1초에 40%씩 가신다', () => {
    const { a, h, s, v } = duo('lethe'); v.pos = { x: s.x + 250, y: s.y }; cast(a, h, 0, v.pos); run(a, 0.7); v.pos = { x: s.x + 600, y: s.y }; const d = drowsy(a, v); expect(d).toBeGreaterThan(0.5); run(a, 1.25); expect(d - drowsy(a, v)).toBeCloseTo(SLEEP.fade, 1); run(a, 1.5); expect(drowsy(a, v)).toBe(0);
  });
  it('잠은 최대 체력의 12%만큼 맞으면 깨고, 더 길게 묶어 둔 것은 풀지 않는다', () => {
    const go = (extra: boolean) => { const { a, h, s, v, mates } = duo('lethe'); v.stats.maxHp = v.hp = 5000; v.stats.armor = 0; v.pos = { x: s.x + 250, y: s.y }; cast(a, h, 0, v.pos); run(a, SONG.lull + 0.1); expect(asleep(a, v)).toBe(true); if (extra) stun(a, v, 3); const from = { hero: 1, uid: mates[0].uid, pure: true };
      hurt(a, v, 5000 * SLEEP.wake * 0.5, from); expect(asleep(a, v)).toBe(true); hurt(a, v, 5000 * SLEEP.wake * 0.7, from); expect(asleep(a, v)).toBe(false); expect(rested(a, v)).toBe(true); run(a, 0.06); return stunned(a, v); };
    expect(go(false)).toBe(false); expect(go(true)).toBe(true);
  });
  it('이어진 꿈: 함께 잠든 가까운 적 둘까지 피해의 25%를 나눠 입고, 그 피해로는 깨지 않는다', () => {
    const { a, h, s, v, mates } = duo('lethe'); v.stats.maxHp = v.hp = FULL; const c = { x: s.x + 250, y: s.y }; v.pos = { ...c }; const l = [40, 70, 100].map((x) => troop(a, c.x + x, c.y)), bst = troop(a, c.x, c.y + 40, 'beast'); cast(a, h, 0, c); run(a, SONG.lull + 0.1); for (const t of [v, ...l]) expect(asleep(a, t)).toBe(true);
    const was = [v, ...l, bst].map((t) => t.hp); hurt(a, v, 800, { hero: 1, uid: mates[0].uid }); const d = [v, ...l, bst].map((t, i) => was[i] - t.hp); expect(d[0]).toBeGreaterThan(100); expect(d[1] / d[0]).toBeCloseTo(DREAM.share, 2); expect(d[2] / d[0]).toBeCloseTo(DREAM.share, 2); expect(d[3]).toBe(0); expect(d[4]).toBe(0); expect(DREAM.n).toBe(2);
    l[0].stats.maxHp = 100; hurt(a, v, 800, { hero: 1, uid: mates[0].uid }); expect(asleep(a, l[0])).toBe(true); // 나눠 입은 피해로는 깨지 않는다
  });
  it('속삭임: 0.4초 뒤 피해와 느려짐을 주고 졸음 60%를 쌓아, 자장가와 이으면 재운다', () => {
    const { a, h, s, v } = duo('lethe'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 250, y: s.y }; cast(a, h, 1, v.pos); run(a, WHISPER.late - 0.06); expect(v.hp).toBe(FULL); run(a, 0.1); expect(v.hp).toBeLessThan(FULL); expect(v.slowFactor).toBeCloseTo(1 - WHISPER.slow, 5); expect(drowsy(a, v)).toBeCloseTo(WHISPER.more, 1); expect(asleep(a, v)).toBe(false);
    cast(a, h, 0, v.pos); run(a, SONG.lull * (1 - WHISPER.more) + 0.1); expect(asleep(a, v)).toBe(true);
  });
  it('단잠: 우리 영웅이 최대 체력의 12%를, 가까이 잠든 적 하나마다 2%를 더 되찾는다', () => {
    const go = (n: number) => { const { a, h, s, v, mates } = duo('lethe'); v.pos = { x: s.x + 900, y: s.y + 300 }; const c = { x: s.x + 250, y: s.y }; for (let i = 0; i < n; i++) troop(a, c.x + 30 * (i % 3), c.y + 30 * Math.floor(i / 3)); if (n) { cast(a, h, 0, c); run(a, SONG.lull + 0.1); } mates[0].pos = { x: s.x - 80, y: s.y }; mates[0].hp = 100; const w = mates[0].hp; cast(a, h, 2, s); return (mates[0].hp - w) / mates[0].stats.maxHp; };
    const o = go(0); expect(go(3) / o).toBeCloseTo((REST.heal + REST.more * 3) / REST.heal, 2); expect(go(7) / o).toBeCloseTo((REST.heal + REST.more * REST.max) / REST.heal, 2);
  });
  it('밤: 0.5초만 머물러도 잠들고 맞아도 깨지 않으며, 1초마다 다치고 마지막에 2.5배로 다친다. 밤 안에서도 한 번 깨면 다시 잠들지 않는다', () => {
    const { a, h, s, v, mates } = duo('lethe'); v.stats.maxHp = v.hp = 20000; v.stats.armor = 0; const c = { x: s.x + 300, y: s.y }; v.pos = { ...c }; const o = troop(a, c.x + 60, c.y); expect(HEROES.lethe.skills[3].hits).toBe(NIGHT.sec / NIGHT.every); cast(a, h, 3, c); run(a, NIGHT.late - 0.06); expect(drowsy(a, v)).toBe(0); const t0 = a.b.time + 0.06; run(a, NIGHT.lull + 0.12); expect(asleep(a, v)).toBe(true);
    const w = [v.hp, o.hp]; hurt(a, v, 20000 * SLEEP.wake * 2, { hero: 1, uid: mates[0].uid, pure: true }); expect(asleep(a, v)).toBe(true); expect((w[1] - o.hp) / (w[0] - v.hp)).toBeCloseTo(DREAM.night, 2);
    const l: number[] = [], at: number[] = []; let was = o.hp, slept = 0; while (a.b.time < t0 + NIGHT.sec + 0.3) { stepArena(a); if (asleep(a, v)) slept = a.b.time; if (o.hp < was - 0.5 && !(asleep(a, o) && asleep(a, v) && at.length > 9)) { l.push(was - o.hp); at.push(a.b.time - t0); } was = o.hp; }
    expect(l.length).toBe(4); expect(at[3]).toBeCloseTo(NIGHT.sec, 1); expect(l[3] / l[2]).toBeCloseTo(NIGHT.dawn, 1); expect(slept - t0).toBeLessThan(NIGHT.lull + SLEEP.sec + 0.2);
  });
  it('레테가 쓰러지면 밤이 걷히고 재운 적이 깨며, 연습 판에서 자리를 되돌려도 남지 않는다', () => {
    const { a, h, u, s, v, foe } = duo('lethe'); v.pos = { x: s.x + 250, y: s.y }; cast(a, h, 0, v.pos); run(a, SONG.lull + 0.1); expect(asleep(a, v)).toBe(true); hurt(a, u, 1e7, { hero: foe.id, uid: foe.uid }); run(a, 0.1); expect(asleep(a, v)).toBe(false); expect(stunned(a, v)).toBe(false); expect(a.vigils.every((p) => p.gone)).toBe(true);
    const P = duo('lethe', 'halvar', { practice: true } as never); P.v.pos = { x: P.s.x + 250, y: P.s.y }; cast(P.a, P.h, 0, P.v.pos); run(P.a, SONG.lull + 0.1); expect(asleep(P.a, P.v)).toBe(true); toDummies(P.a); expect(asleep(P.a, P.v)).toBe(false); expect(P.a.vigils.every((p) => p.gone)).toBe(true); wakeUp(P.a, P.v); expect(rested(P.a, P.v)).toBe(false);
  });
});

describe('벨켄·레테: 글과 소리, 컴퓨터', () => {
  it('설명의 숫자는 규칙의 숫자와 같고, 스킬마다 소리가 있다', () => {
    const has = (t: string, ...w: Array<string | number>) => w.forEach((x) => expect(t, String(x)).toContain(String(x))), [V, L] = NEW.map((k) => HEROES[k]), p = (v: number) => `${Math.round(v * 1000) / 10}%`;
    has(V.blurb, p(LINKED)); has(V.skills[0].desc, `${VENT.fill}초에 걸쳐`, '셋까지', p(VENT.ripe), `${VENT.late}초`, p(VENT.low), p(VENT.small), `${VENT.stun}초`, `${VENT.keep}초`); expect(VENT.max).toBe(3);
    has(V.skills[1].desc, `${BOMBS.late}초`, `${BOMBS.every}초`, '여섯', `반경 ${BOMBS.r}`); has(V.skills[2].desc, `${STOKE.late}초`, `${STOKE.slowFor}초`, p(STOKE.slow), p(STOKE.more)); has(V.skills[3].desc, `${MOUNT.late}초`, `반경 ${MOUNT.r}`, `${MOUNT.burst}배`, `${MOUNT.every}초`, '열두 번', `${MOUNT.fly}초`, `반경 ${MOUNT.lump}`);
    has(L.blurb, `${DREAM.r} 안`, '둘까지', p(DREAM.share)); has(L.skills[0].desc, `${SONG.sec}초`, p(SONG.slow), `${SONG.every}초`, `${SONG.lull}초를 머물면`, `${SLEEP.sec}초`, p(SLEEP.wake), `${SLEEP.rest}초`); has(L.skills[1].desc, `${WHISPER.late}초`, `${WHISPER.slowFor}초`, p(WHISPER.slow), p(WHISPER.more));
    has(L.skills[2].desc, p(REST.heal), `${REST.r} 안`, `${p(REST.more)}씩`, '다섯'); expect(REST.max).toBe(5); has(L.skills[3].desc, `${NIGHT.late}초`, `${NIGHT.sec}초`, `${NIGHT.lull}초만`, p(DREAM.night), `${NIGHT.every}초마다`, `${NIGHT.dawn}배`);
    for (const k of NEW) for (const s of HEROES[k].skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy(); expect(blowR({ r: 100, press: 1 } as never)).toBe(100);
  });
  const teams = { player: ['velken', 'lethe', 'velo'], enemy: ['lethe', 'velken', 'halvar'] } as never;
  it('같은 씨앗은 같은 판이고, 도중에 저장했다 이어도 똑같이 흐른다', () => {
    const play = () => createArena({ hero: 'velken', seed: 77, auto: true, teams }), sig = (a: ArenaState) => JSON.stringify([a.b.units.map((u) => { const i = a.info.get(u.uid); return [u.uid, u.hp, u.pos.x, u.pos.y, i?.drowse, i?.sleep, i?.restUntil]; }), a.vigils, a.heroes.map((h) => [h.vigil, h.cds, h.gold, h.kills])]);
    const a = play(), b = play(); run(a, 200); run(b, 200); expect(sig(b)).toBe(sig(a)); const c = unpack(pack(b)); run(a, 40); run(c, 40); expect(sig(c)).toBe(sig(a));
  }, 120000);
  it('네 전장과 여러 규칙에서 컴퓨터가 여덟 스킬을 모두 쓰고, 화구를 채워 터뜨리고, 영웅을 재운다', () => {
    const used = new Set<string>(), seen = new Set<number>(); let vents = 0, blows = 0, press = 0, naps = 0, wide = 0;
    MAP_IDS.forEach((map, i) => { const a = createArena({ hero: 'velken', seed: 300 + i, auto: true, map, rule: RULE_KEYS[i % RULE_KEYS.length], teams }), was = new Map<number, boolean>();
      while (a.b.time < 420 && !a.winner) { stepArena(a); wide = Math.max(wide, ...a.heroes.map((h) => craters(a, h).length)); for (const h of a.heroes) { const u = bodyOf(a, h); expect(Number.isFinite(u?.pos.x ?? 0)).toBe(true); const z = !!u && asleep(a, u); if (z && !was.get(h.id)) naps++; was.set(h.id, z); }
        for (const p of a.vigils) { used.add(p.kind); if (seen.has(p.id)) continue; seen.add(p.id); if (p.kind === 'vent') vents++; if (p.kind === 'blow') { blows++; press += p.press; } } } });
    for (const k of ['vent', 'blow', 'bombs', 'stoke', 'mount', 'song', 'hush', 'rest', 'night']) expect(used, k).toContain(k); expect(wide).toBeLessThanOrEqual(VENT.max); expect(blows / vents).toBeGreaterThan(0.4); expect(press / blows).toBeGreaterThan(0.45); expect(naps).toBeGreaterThan(8);
    console.log(JSON.stringify({ vents, blows, press: press / blows, naps, wide }));
  }, 400000);
});
