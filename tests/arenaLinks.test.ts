import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { AIR, CARRIER, CLIMB, COCOON, COLLAPSE, DEN, DIG, DRONE, KNOT, MOUTH, STRAFE, THREAD, WEB, WORM, airReady, airborne, cocoonOf, mouthsOf, openSpot, rooted, syncing, threadsOf, tunnelAim, wayHome, wovenOf } from '../src/arena/links';
import { LinksFx, Worms, gapeOf, surge } from '../src/arena/linksfx';
import { ARENA_MISSION, MAP_H, MAP_IDS, MAP_W, enterMap } from '../src/arena/map';
import { addUnit, autoAim, bodyOf, canCast, cast, give, guarded, hurt, inSky, kindOf, strike, stunned, type ArenaState, type HeroSt, duelMul } from '../src/arena/rules';
import { flat, fxOf } from '../src/arena/grade';
import { createArena, stepArena } from '../src/arena/sim';
import { blockedAt, navOf } from '../src/engine/nav';
import * as THREE from 'three';

/** 실라·세라프·오드라 (0.28.0) */
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅(1500,900), 곁의 우리 편 둘은 멀리, 적 하나는 100 앞, 나머지 적은 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: 'silla' | 'seraph' | 'odra', extra: Partial<Parameters<typeof createArena>[0]> = {}) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: ['halvar', 'bran', 'velo'] }, ...extra }); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9;
  a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } grown(a, h); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.stats.attackRange = 1; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s };
  const mates = [at(1, s.x - 700, s.y), at(2, s.x - 700, s.y + 150)], v = at(3, s.x + 100, s.y); at(4, s.x + 900, s.y); at(5, s.x + 900, s.y + 150);
  for (const o of a.heroes) bodyOf(a, o)!.cooldown = 999; run(a, 0.15); // 가만히 서 있어도 알아서 치지 않게
  return { a, h, u, foe: a.heroes[3], v, mates, s };
};
const from = (h: HeroSt) => ({ hero: h.id, uid: h.uid });

describe('실라', () => {
  it('곁의 우리 영웅과 실로 이어지고, 한 가닥마다 둘 다 5%씩 덜 다친다', () => {
    const { a, h, u, foe, mates, s } = duo('silla'); expect(threadsOf(a, h).length).toBe(0); expect(wovenOf(a, h, u)).toBe(0);
    mates[0].pos = { x: s.x - THREAD.r + 20, y: s.y }; expect(threadsOf(a, h).length).toBe(1); expect(wovenOf(a, h, u)).toBeCloseTo(0.05); expect(wovenOf(a, a.heroes[1], mates[0])).toBeCloseTo(0.05); expect(wovenOf(a, a.heroes[2], mates[1])).toBe(0);
    mates[1].pos = { x: s.x, y: s.y - 100 }; expect(wovenOf(a, h, u)).toBeCloseTo(0.1); expect(wovenOf(a, a.heroes[1], mates[0])).toBeCloseTo(0.05);
    const on = hurt(a, mates[0], 100, from(foe)); mates[0].pos.x -= 200; const off = hurt(a, mates[0], 100, from(foe)); expect(on / off).toBeCloseTo(0.95, 2);
  });
  it('거미줄에 묶인 적은 걷거나 뛰어들지 못하지만 때릴 수 있고, 1.2초 뒤 풀린다', () => {
    const { a, h, u, foe, v } = duo('silla'); give(a, foe, 9999, 0); foe.cds = [0, 0, 0, 0]; const hp = v.hp; cast(a, h, 0, v.pos); run(a, WEB.late + 0.1);
    expect(v.hp).toBeLessThan(hp); expect(rooted(a, v)).toBe(true); expect(stunned(a, v)).toBe(false); expect(a.webs.length).toBe(1);
    const x = v.pos.x; foe.move = { x: 1, y: 0 }; run(a, 0.5); expect(Math.abs(v.pos.x - x)).toBeLessThan(2);
    const dash = foe.def.skills.findIndex((q) => q.use === 'dash'); expect(canCast(a, foe, dash)).toBe(false); expect(canCast(a, foe, foe.def.skills.findIndex((q) => q.use !== 'dash'))).toBe(true);
    v.stats.attackRange = 300; v.cooldown = 0; expect(strike(a, v, u)).toBe(true); run(a, 1); expect(v.pos.x).toBeGreaterThan(x + 10); expect(canCast(a, foe, dash)).toBe(true); expect(a.webs.length).toBe(0);
  });
  it('번개 그물은 실에 걸친 적과 매듭 곁의 적을 0.5초마다 열 번 때리고, 실은 실라를 따라 움직인다', () => {
    const { a, h, u, v, s } = duo('silla'); v.stats.maxHp = v.hp = 9000; let hits = 0, was = 9000; const D = HEROES.silla.skills[1].dmg * 1.9;
    v.pos = { x: s.x + 60, y: s.y }; cast(a, h, 1, u.pos); for (let k = 0; k < 180; k++) { stepArena(a); if (v.hp < was - D * 0.3) hits++; was = v.hp; } expect(hits).toBe(10); expect(h.wire).toBeNull();
    // 매듭에서 멀어지면 그 사이의 적이 걸리고, 너무 멀면 끊긴다
    h.cds[1] = 0; cast(a, h, 1, u.pos); u.pos = { x: s.x + 300, y: s.y }; v.pos = { x: s.x + 150, y: s.y + 10 }; let hp = v.hp; run(a, 0.6); expect(v.hp).toBeLessThan(hp);
    v.pos = { x: s.x + 150, y: s.y + 60 }; hp = v.hp; run(a, 0.6); expect(v.hp).toBeGreaterThanOrEqual(hp);
    v.pos = { x: s.x + 150, y: s.y }; u.pos = { x: s.x + KNOT.reach + 40, y: s.y }; hp = v.hp; run(a, 0.6); expect(v.hp).toBeGreaterThanOrEqual(hp);
  });
  it('고치는 가장 다친 우리 영웅과 자신을 감싸 피해를 먼저 받고, 3초 뒤 사라진다', () => {
    const { a, h, u, foe, mates, s } = duo('silla'); mates[0].pos = { x: s.x - 200, y: s.y }; mates[1].pos = { x: s.x - 200, y: s.y + 100 }; mates[1].hp *= 0.3; cast(a, h, 2, u.pos);
    const c = cocoonOf(a, mates[1])!; expect(c.max).toBeCloseTo(flat(h, COCOON.flat + COCOON.up * h.level)); expect(cocoonOf(a, u)).not.toBeNull(); expect(cocoonOf(a, mates[0])).toBeNull();
    const hp = mates[1].hp; expect(hurt(a, mates[1], 60, from(foe))).toBe(0); expect(mates[1].hp).toBe(hp); expect(c.hp).toBeLessThan(c.max);
    hurt(a, mates[1], 800, from(foe)); expect(cocoonOf(a, mates[1])).toBeNull(); expect(mates[1].hp).toBeLessThan(hp); expect(cocoonOf(a, u)).not.toBeNull(); run(a, COCOON.sec + 0.05); expect(cocoonOf(a, u)).toBeNull();
  });
  it('전 군체 동기화: 거리와 상관없이 셋이 이어지고 20% 덜 다치며, 겹친 실도 한 번만 때린다. 쓰러지면 끊긴다', () => {
    const { a, h, u, v, mates, s } = duo('silla'); mates[0].pos = { x: s.x - 600, y: s.y }; mates[1].pos = { x: s.x - 600, y: s.y + 6 }; v.stats.maxHp = v.hp = 9000; v.pos = { x: s.x - 300, y: s.y };
    cast(a, h, 3, u.pos); expect(syncing(a, h)).toBe(true); expect(threadsOf(a, h).length).toBe(3); for (const [n, m] of [u, ...mates].entries()) expect(wovenOf(a, a.heroes[n], m)).toBeCloseTo(KNOT.taken);
    run(a, 0.45); const hp = v.hp, armor = a.info.get(v.uid)!.armor; run(a, 0.1); const once = HEROES.silla.skills[3].dmg * 1.9 * duelMul(h) * 100 / (100 + armor); expect(hp - v.hp).toBeLessThan(once * 1.1); expect(hp - v.hp).toBeGreaterThan(once * 0.6);
    run(a, KNOT.sync); expect(syncing(a, h)).toBe(false); expect(h.wire).toBeNull(); h.cds[3] = 0; cast(a, h, 3, u.pos); a.info.get(u.uid)!.cocoon = undefined; hurt(a, u, 1e6, from(a.heroes[3])); expect(h.wire).toBeNull(); expect(wovenOf(a, a.heroes[1], mates[0])).toBe(0);
  });
});

describe('세라프', () => {
  it('제공권: 4초 동안 맞지 않으면 빨라지고 다음 평타가 40% 세다', () => {
    const { a, h, u, foe, v } = duo('seraph'); v.stats.maxHp = v.hp = 9000; expect(airReady(a, h)).toBe(true); h.boosts = []; const hit = () => { u.cooldown = 0; a.b.projectiles = []; expect(strike(a, u, v)).toBe(true); return a.b.projectiles[0].damage; };
    const big = hit(), plain = hit(); expect(big / plain).toBeCloseTo(1 + AIR.hit, 5);
    const walk = () => { const y = u.pos.x; h.move = { x: -1, y: 0 }; run(a, 1); h.move = { x: 0, y: 0 }; return y - u.pos.x; }; run(a, 1.2); h.rushUntil = 0; h.boosts = []; const fast = walk();
    hurt(a, u, 10, from(foe)); expect(airborne(a, h)).toBe(false); h.boosts = []; const slow = walk(); expect(fast / slow).toBeCloseTo(1 + AIR.speed, 1); run(a, AIR.sec); expect(airReady(a, h)).toBe(true);
  });
  it('기총 소사는 조금 뒤 줄을 따라 지나가며 한 번씩 때린다', () => {
    const { a, h, u, v, s } = duo('seraph'); v.stats.maxHp = v.hp = 9000; const far = bodyOf(a, a.heroes[4])!, off = bodyOf(a, a.heroes[5])!; far.stats.maxHp = far.hp = 9000; far.pos = { x: s.x + 440, y: s.y }; off.pos = { x: s.x + 200, y: s.y + 90 }; const o = off.hp;
    cast(a, h, 0, v.pos); run(a, STRAFE.late - 0.05); expect(v.hp).toBe(9000); run(a, 0.2); expect(v.hp).toBeLessThan(9000); expect(far.hp).toBe(9000); const one = v.hp; run(a, 0.5); expect(far.hp).toBeLessThan(9000); expect(v.hp).toBeCloseTo(one, -2); expect(off.hp).toBeGreaterThanOrEqual(o - 0.1); run(a, 0.6); expect(a.flights.length).toBe(0); expect(u.hp).toBeGreaterThan(0);
  });
  it('드론은 6초 동안 열두 발을 쏘고 적 영웅을 먼저 노린다', () => {
    const { a, h, v, s } = duo('seraph'); v.stats.maxHp = v.hp = 9000; const m = addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x: s.x + 40, y: s.y + 30 }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0 }, { hp: 3000, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); run(a, 0.15);
    cast(a, h, 1, s); let n = 0, was = v.hp; for (let k = 0; k < 195; k++) { stepArena(a); if (v.hp < was - 5) n++; was = v.hp; } expect(n).toBe(DRONE.sec / DRONE.every); expect(h.drones).toBeNull(); expect(m.hp).toBe(3000); expect(v.hp).toBeLessThan(9000 - 120);
    h.cds[1] = 0; v.pos = { x: s.x + 600, y: s.y }; cast(a, h, 1, s); run(a, 1.1); expect(m.hp).toBeLessThan(3000);
  });
  it('급상승은 떠 있는 동안 맞지 않고, 내리며 때리고, 공격이 빨라진다. 바위 위에는 내리지 않는다', () => {
    const { a, h, u, foe, v } = duo('seraph'), cd = u.stats.attackCooldown; const hp = v.hp; cast(a, h, 2, v.pos); expect(inSky(a, u)).toBe(true); expect(hurt(a, u, 100, from(foe))).toBe(0); run(a, CLIMB.air + 0.05);
    expect(inSky(a, u)).toBe(false); expect(v.hp).toBeLessThan(hp); expect(u.stats.attackCooldown).toBeCloseTo(cd / (1 + CLIMB.aspd), 3); run(a, CLIMB.sec); expect(u.stats.attackCooldown).toBeCloseTo(cd, 5);
  });
  it('하늘정원은 앞으로 나아가며 일곱 번 폭격하고, 한자리의 적은 두세 번만 맞는다', () => {
    const { a, h, v, s } = duo('seraph'), far = bodyOf(a, a.heroes[4])!; for (const [e, x] of [[v, 200], [far, 640]] as const) { e.stats.maxHp = e.hp = 90000; e.pos = { x: s.x + x, y: s.y + 20 }; }
    const hits = [0, 0], was = [v.hp, far.hp], first = [0, 0]; const t0 = a.b.time; cast(a, h, 3, v.pos); let n = 0; const f = a.flights[0]; hurt(a, bodyOf(a, h)!, 1e6, from(a.heroes[5]));
    while (a.flights.length) { stepArena(a); n = f.n; [v, far].forEach((e, i) => { if (e.hp < was[i] - 40) { hits[i]++; first[i] ||= a.b.time - t0; } was[i] = e.hp; }); }
    expect(n).toBe(CARRIER.n); for (const k of hits) { expect(k).toBeGreaterThanOrEqual(2); expect(k).toBeLessThanOrEqual(3); } expect(first[1]).toBeGreaterThan(first[0] + 1);
  });
});

describe('오드라', () => {
  it('지하 갱도는 땅속에서 맞지 않고, 솟으며 때리고, 굴 입구를 셋까지 남긴다', () => {
    const { a, h, u, foe, v, s } = duo('odra'), hp = v.hp; expect(cast(a, h, 1, v.pos)).toBe(true); expect(guarded(a, u)).toBe(true); expect(hurt(a, u, 100, from(foe))).toBe(0); run(a, DIG.near + 0.1); expect(inSky(a, u)).toBe(false); expect(v.hp).toBeLessThan(hp); expect(mouthsOf(a, h).length).toBe(1);
    v.pos = { x: s.x + 900, y: s.y }; const first = a.mouths[0].id; for (const y of [150, 300, 450]) { u.pos = openSpot({ x: s.x - y, y: s.y }, s); h.cds[1] = 0; cast(a, h, 1, { x: u.pos.x - 230, y: u.pos.y }); run(a, DIG.far + 0.1); }
    expect(mouthsOf(a, h).length).toBeLessThanOrEqual(MOUTH.max); a.mouths = []; for (let k = 0; k < 4; k++) { h.cds[1] = 0; u.pos = openSpot({ x: s.x - 900 + k * 500, y: s.y }, s); cast(a, h, 1, { x: u.pos.x + 100, y: u.pos.y }); run(a, DIG.near + 0.1); } expect(mouthsOf(a, h).length).toBe(MOUTH.max); expect(a.mouths.some((m) => m.id === first)).toBe(false);
  });
  it('입구 곁에서 다른 입구 쪽을 끝까지 겨누거나 짧게 누르면 아무리 멀어도 건너간다. 입구는 늘지 않는다', () => {
    const { a, h, u, v, s } = duo('odra'); v.pos = { x: s.x + 1500, y: s.y }; const dig = (x: number) => { u.pos = openSpot({ x, y: s.y }, s); h.cds[1] = 0; cast(a, h, 1, { ...u.pos }); run(a, DIG.near + 0.1); };
    dig(s.x - 900); const home = { ...u.pos }; dig(s.x); const here = { ...u.pos }; expect(mouthsOf(a, h).length).toBe(2);
    h.cds[1] = 0; cast(a, h, 1, { x: u.pos.x - 260, y: u.pos.y }); run(a, DIG.near + 0.1); expect(inSky(a, u)).toBe(true); run(a, DIG.far - DIG.near); expect(u.pos.x).toBeCloseTo(home.x, -1); expect(mouthsOf(a, h).length).toBe(2);
    h.move = { x: 0, y: 0 }; u.facing = Math.atan2(here.y - u.pos.y, here.x - u.pos.x); expect(tunnelAim(a, h, u, 260)).toEqual(a.mouths.find((m) => Math.abs(m.pos.x - here.x) < 5)!.pos); h.cds[1] = 0; cast(a, h, 1, autoAim(a, h, 1)); run(a, DIG.far + 0.1); expect(u.pos.x).toBeCloseTo(here.x, -1); expect(wayHome(a, h, u)).not.toBeNull();
    // 가까이 겨누면 그 자리로만
    h.cds[1] = 0; cast(a, h, 1, { x: u.pos.x - 120, y: u.pos.y }); run(a, DIG.near + 0.1); expect(Math.abs(u.pos.x - here.x)).toBeLessThan(160);
  });
  it('입구 곁에서 아물고, 적 영웅이 1.5초 밟으면 닫힌다. 오드라가 지키면 닫히지 않는다', () => {
    const { a, h, u, v, s } = duo('odra'); v.pos = { x: s.x + 900, y: s.y }; u.hp = 300; cast(a, h, 1, { ...u.pos }); run(a, DIG.near + 0.1); const m = a.mouths[0], hp = u.hp; run(a, 2); const near = u.hp - hp; u.pos = { x: s.x - DEN.r - 80, y: s.y }; const h2 = u.hp; run(a, 2); expect(near - (u.hp - h2)).toBeCloseTo(u.stats.maxHp * DEN.heal * 2, -1);
    u.pos = { x: m.pos.x + 60, y: m.pos.y }; v.pos = { ...m.pos }; run(a, 2); expect(a.mouths.length).toBe(1); u.pos = { x: m.pos.x - 500, y: m.pos.y }; v.pos = { ...m.pos }; run(a, 1); expect(a.mouths.length).toBe(1); run(a, 0.7); expect(a.mouths.length).toBe(0);
  });
  it('굴벌레는 입구마다 둘, 여섯까지. 9초 뒤 사라지고 보상이 없다', () => {
    const { a, h, u, foe, v, s } = duo('odra'); v.pos = { x: s.x + 900, y: s.y }; const worms = () => a.b.units.filter((q) => q.defId === 'odr_worm'); cast(a, h, 2, u.pos); expect(worms().length).toBe(2); const xp = foe.xp, gold = foe.gold, w = worms()[0]; hurt(a, w, 1e5, from(foe)); expect(foe.xp).toBe(xp); expect(foe.gold).toBe(gold);
    run(a, WORM.sec + 0.1); expect(worms().length).toBe(0); a.mouths = []; for (let k = 0; k < 3; k++) { h.cds[1] = 0; u.pos = openSpot({ x: s.x - 600 + k * 300, y: s.y }, s); cast(a, h, 1, { ...u.pos }); run(a, DIG.near + 0.1); }
    h.cds[2] = 0; cast(a, h, 2, u.pos); expect(worms().length).toBe(6); h.cds[2] = 0; cast(a, h, 2, u.pos); expect(worms().length).toBe(WORM.max);
  });
  it('지반 붕락: 땅이 꺼져 어지럽고 오드라가 한가운데로 솟으며, 큰 입구는 12초 남고 셋에 치지 않는다', () => {
    const { a, h, u, v, s } = duo('odra'), hp = v.hp; v.pos = { x: s.x + 350, y: s.y }; cast(a, h, 3, v.pos); run(a, DIG.fall - 0.1); expect(v.hp).toBeGreaterThanOrEqual(hp); expect(inSky(a, u)).toBe(true); run(a, 0.2); expect(v.hp).toBeLessThan(hp - 100); expect(stunned(a, v)).toBe(true); expect(Math.abs(u.pos.x - v.pos.x)).toBeLessThan(40);
    const big = a.mouths[0]; expect(big.big).toBe(true); run(a, COLLAPSE.daze * fxOf(h, 3)); expect(stunned(a, v)).toBe(false); for (let k = 0; k < 3; k++) { h.cds[1] = 0; u.pos = openSpot({ x: s.x - 600 + k * 300, y: s.y }, s); cast(a, h, 1, { ...u.pos }); run(a, DIG.near + 0.1); } expect(a.mouths.length).toBe(4); run(a, MOUTH.big); expect(a.mouths.length).toBe(3);
  });
});

describe('세 영웅 함께', () => {
  it('어느 전장에서도 바위 속에 내리거나 솟지 않는다', () => {
    for (const map of MAP_IDS) for (const me of ['seraph', 'odra'] as const) {
      const { a, h, u } = duo(me, { map }), nav = navOf(ARENA_MISSION)!, rocks = ARENA_MISSION.map.terrain.blockers ?? [], slot = me === 'seraph' ? 2 : 1; expect(rocks.length).toBeGreaterThan(0);
      for (const r of rocks) for (const far of [40, 160]) {
        const c = r.reduce((s, p) => ({ x: s.x + p.x / r.length, y: s.y + p.y / r.length }), { x: 0, y: 0 }); u.pos = openSpot({ x: c.x, y: c.y + far }, { x: 600, y: MAP_H / 2 }); h.cds[slot] = 0; expect(cast(a, h, slot, c)).toBe(true); run(a, 1.3);
        expect(blockedAt(nav, u.pos), `${map} ${me}`).toBe(false); expect(u.pos.x > 30 && u.pos.x < MAP_W - 30 && u.pos.y > 30 && u.pos.y < MAP_H - 30).toBe(true); u.hp = u.stats.maxHp;
      }
    }
    enterMap('horizon');
  }, 60000);
  it('쓰러졌다 다시 나오면 몸에 딸린 것이 남지 않는다', () => {
    for (const me of ['silla', 'seraph', 'odra'] as const) {
      const { a, h, u, foe } = duo(me); for (const n of [0, 1, 2]) { cast(a, h, n, { x: u.pos.x + 80, y: u.pos.y }); run(a, 1.3); } a.info.get(u.uid)!.rootUntil = a.b.time + 9; h.lastHurt = a.b.time; a.info.get(u.uid)!.cocoon = undefined; hurt(a, u, 1e6, from(foe)); expect(h.uid).toBeNull();
      expect([h.wire, h.drones, h.trip]).toEqual([null, null, null]); h.respawnAt = a.b.time + 0.1; run(a, 0.3); const v = bodyOf(a, h)!; expect(rooted(a, v)).toBe(false); expect(cocoonOf(a, v)).toBeNull(); expect(canCast(a, h, 3) || h.cds[3] > 0).toBe(true);
    }
  });
  it('연습 판에서 모든 스킬이 되풀이해 나가고 오류가 없다', () => {
    for (const me of ['silla', 'seraph', 'odra'] as const) {
      const a = createArena({ hero: me, seed: 4, practice: true }), h = a.heroes[0]; run(a, 0.5); grown(a, h); a.drill!.free = true; let n = 0;
      for (let k = 0; k < 40; k++) { const u = bodyOf(a, h)!, i = k % 4; if (cast(a, h, i, autoAim(a, h, i))) n++; run(a, 0.7); if (k === 20 && !inSky(a, u)) u.pos = { x: 900, y: 500 }; }
      expect(n, me).toBeGreaterThan(24); expect(a.mouths.filter((m) => !m.big).length).toBeLessThanOrEqual(MOUTH.max);
    }
  });
  it('컴퓨터가 세 영웅의 스킬을 모두 쓴다', () => {
    const used = new Set<string>(); const want = (['silla', 'seraph', 'odra'] as const).flatMap((k) => HEROES[k].skills.map((s) => `${k}:${s.id}`));
    for (let seed = 1; seed <= 6 && want.some((w) => !used.has(w)); seed++) {
      const a = createArena({ hero: 'silla', seed, auto: true, teams: { player: ['silla', 'seraph', 'odra'], enemy: ['velo', 'halvar', 'ion'] } }); const last = new Map<number, number>();
      while (!a.winner && a.b.time < 720) { stepArena(a); for (const h of a.heroes.slice(0, 3)) { const u = bodyOf(a, h), c = u?.cast; if (!c || last.get(h.id) === c.at) continue; last.set(h.id, c.at); const s = h.def.skills.find((q, i) => c.id === (i === 3 ? 'ult' : q.icon)); if (s) used.add(`${h.def.key}:${s.id}`); } }
    }
    expect(want.filter((w) => !used.has(w))).toEqual([]);
  }, 120000);
});

describe('그림', () => {
  it('번개는 친 뒤 옅어지고, 굴 입구는 밟히면 좁아진다', () => {
    expect(surge(1, 1)).toBe(1); expect(surge(2, 1)).toBeCloseTo(0.35); const m = { id: 1, hero: 0, side: 'player' as const, pos: { x: 0, y: 0 }, r: 30, at: 0, until: 60, big: false, trod: 0 }; expect(gapeOf(m, 10)).toBe(1); expect(gapeOf({ ...m, trod: 1 }, 10)).toBeLessThan(0.8); expect(gapeOf(m, 0)).toBe(0); expect(gapeOf(m, 60)).toBe(0);
  });
  it('굴벌레의 몸은 제자리에 그려진다 (원점에서 멀어져도 뼈와 살이 떨어지지 않는다)', () => {
    const scene = new THREE.Scene(), w = new Worms(); w.enter(scene); const u = { uid: 7, defId: 'odr_worm', side: 'player', recoil: 0, targetUid: null, cooldown: 0 } as never;
    for (let k = 0; k < 40; k++) { w.hooks.place!(u, { x: 180, y: 1, z: 50, yaw: 0, pitch: 0, roll: 0 }, k / 30, k / 30); w.sweep(k / 30); } scene.updateMatrixWorld(true); let n = 0; const p = new THREE.Vector3();
    scene.traverseVisible((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; m.skeleton.update(); for (let i = 0; i < m.geometry.attributes.position.count; i += 97) { m.localToWorld(m.getVertexPosition(i, p)); n++; expect(p.distanceTo(new THREE.Vector3(180, 1, 50))).toBeLessThan(9); } });
    expect(n).toBeGreaterThan(50); w.sweep(9); w.dispose(); expect(scene.children.length).toBe(0);
  });
  it('스킬을 쓰는 동안 그림이 서고, 끝나면 걷히고, 버리면 아무것도 남지 않는다', () => {
    const world = new THREE.Scene(), fx = new LinksFx({ world, unit: 0.1, heightAt: () => 0, puff: () => {} });
    for (const me of ['silla', 'seraph', 'odra'] as const) {
      const { a, h, v, mates, s } = duo(me); mates[0].pos = { x: s.x - 150, y: s.y }; let top = 0;
      const shown = () => { let n = 0; world.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; };
      for (const n of [0, 1, 2, 3]) { cast(a, h, n, v.pos); for (let k = 0; k < 24; k++) { stepArena(a); fx.update(a, a.b.time); top = Math.max(top, shown()); world.traverse((o) => { for (const c of [...o.position.toArray(), ...o.scale.toArray()]) expect(Number.isFinite(c)).toBe(true); }); } }
      expect(top, me).toBeGreaterThan(3); a.mouths = []; mates[0].pos.x -= 900; run(a, 13); a.mouths = []; fx.update(a, a.b.time); fx.update(a, a.b.time + 1); expect(shown(), me).toBe(0);
    }
    fx.dispose(); expect(world.children.length).toBe(0);
  });
});
