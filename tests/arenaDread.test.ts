import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BELL, FEAR, FLESH, FRENZY, GRIEF, HALO, LENS, MUTATE, PEAL, RAY, SPORE, SUN, SUNRAY, SWARM, TOLL, VOW, bellOf, cowed, doomed, fear, feared, lensed, mutated, raying, shelled, skillNow, vowed } from '../src/arena/dread';
import { DreadFx, Swarm, ringOf } from '../src/arena/dreadfx';
import { SKILL_SOUND } from '../src/arena/audio';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import { SUN_HOLD } from '../src/arena/hero/helia';
import { HUNDRED } from '../src/arena/hero/oyeon';
import { BURST } from '../src/arena/hero/selin';
import { clearPath, cocoonOf, openSpot } from '../src/arena/links';
import { ARENA_MISSION, MAP_H, MAP_IDS, enterMap } from '../src/arena/map';
import { toDummies } from '../src/arena/practice';
import { addUnit, autoAim, bodyOf, canCast, cast, classOn, give, hurt, kindOf, recall, strike, tend, stun, type ArenaState, type HeroSt } from '../src/arena/rules';
import { fxOf } from '../src/arena/grade';
import { createArena } from './calmArena';
import { stepArena } from '../src/arena/sim';

/** 오연·헬리아·셀린 (0.29.0) */
const NEW = ['oyeon', 'helia', 'selin'] as const;
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 100 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: (typeof NEW)[number], extra: Partial<Parameters<typeof createArena>[0]> = {}) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: ['halvar', 'bran', 'velo'] }, ...extra }); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } give(a, h, 9999, 0); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.stats.attackRange = 1; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.stats.attackRange = 1;
  const mates = [at(1, s.x - 700, s.y), at(2, s.x - 700, s.y + 150)], v = at(3, s.x + 100, s.y); at(4, s.x + 900, s.y); at(5, s.x + 900, s.y + 150);
  const big = (t: typeof v) => { let hp = 9e5; t.stats.maxHp = hp; Object.defineProperty(t, 'hp', { get: () => hp, set: (x: number) => { hp = Math.min(hp, x); }, configurable: true }); }; for (const o of a.heroes) o.rushUntil = 0; run(a, 0.05); return { a, h, u, s, v, mates, foe: a.heroes[3], big };
};
const from = (h: HeroSt) => ({ hero: h.id, uid: h.uid });
const troop = (a: ArenaState, x: number, y: number, side: 'player' | 'enemy' = 'enemy', hp = 3000) => addUnit(a, 'ug_shield', side, side === 'enemy' ? 'enemyAI' : 'allyAI', { x, y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 }, { hp, atk: 0, cd: 9, range: 10, speed: 80, body: 8 });

describe('공포', () => {
  it('질린 영웅은 뜻대로 못 하고 소리에서 달아난다. 풀리면 4초 겁먹는다', () => {
    const { a, h, u, v, foe, s } = duo('oyeon'); foe.move = { x: -1, y: 0 }; const x = v.pos.x; expect(fear(a, v, 1, u.pos)).toBe(true); expect(canCast(a, foe, 0)).toBe(false); expect(strike(a, v, u)).toBe(false); expect(recall(a, foe)).toBe(false); foe.hurtBy.set(0, a.b.time); tend(a, h); expect(classOn(a, h)).toBe(true); /* 공포에도 옥죄기가 남는다 */
    run(a, 0.95); expect(v.pos.x - x).toBeGreaterThan(v.stats.moveSpeed * 0.8); expect(feared(a, v)).toBe(true); run(a, 0.1); expect(feared(a, v)).toBe(false); expect(cowed(a, v)).toBe(true); const far = v.pos.x; run(a, 0.5); expect(v.pos.x).toBeLessThan(far); run(a, FEAR.cow); expect(cowed(a, v)).toBe(false); void s;
  });
  it('내 영웅도 조이스틱과 상관없이 달아나고, 병사도 달아난다', () => {
    const { a, h, u, v, s } = duo('helia'); h.move = { x: 1, y: 0 }; const x = u.pos.x, m = troop(a, s.x - 60, s.y + 60); fear(a, u, 1, v.pos); expect(fear(a, m, 1, v.pos)).toBe(true); const mx = m.pos.x; run(a, 0.9); expect(u.pos.x).toBeLessThan(x - 60); expect(m.pos.x).toBeLessThan(mx - 40);
  });
  it('건물·칠 수 없는 몸에는 듣지 않고, 괴수는 달아나지 않고 느려진다', () => {
    const { a, u, v, s } = duo('oyeon'); expect(fear(a, a.cores.enemy, 1, u.pos)).toBe(false); expect(fear(a, a.b.units.find((q) => kindOf(a, q) === 'tower')!, 1, u.pos)).toBe(false); v.invulnUntil = a.b.time + 1; expect(fear(a, v, 1, u.pos)).toBe(false);
    const w = addUnit(a, 'en_carapace', 'enemy', 'enemyAI', { x: s.x, y: s.y + 80 }, { kind: 'beast', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, camp: 0, rage: null }, { hp: 900, atk: 1, cd: 1, range: 40, speed: 100, body: 18 }); expect(fear(a, w, 1, u.pos)).toBe(false); expect(feared(a, w)).toBe(false); expect(w.slowFactor).toBeCloseTo(1 - FEAR.beast);
  });
  it('느려진 몸은 느리게 달아나고, 묶인 몸은 그대로 있다', () => {
    const { a, u, v } = duo('oyeon'); v.slowFactor = 0.5; v.slowUntil = a.b.time + 9; const x = v.pos.x; fear(a, v, 1, u.pos); run(a, 1); expect(v.pos.x - x).toBeLessThan(v.stats.moveSpeed * 0.65); const y = v.pos.x; stun(a, v, 2); fear(a, v, 1, u.pos); run(a, 0.9); expect(v.pos.x).toBeCloseTo(y, 1);
  });
  it('어느 전장에서도 벽을 뚫지 않고, 벽에 몰려도 갈팡질팡하지 않는다', () => {
    for (const map of MAP_IDS) {
      const { a, u, v } = duo('oyeon', { map }); v.stats.maxHp = 9e5; /* 포탑 곁도 지난다 */ u.pos = { x: 300, y: MAP_H / 2 };
      for (const r of ARENA_MISSION.map.terrain.blockers ?? []) for (const side of [-1, 1]) {
        const c = r.reduce((q, p) => ({ x: q.x + p.x / r.length, y: q.y + p.y / r.length }), { x: 0, y: 0 }); v.pos = openSpot({ x: c.x + 130 * side, y: c.y }, u.pos); v.hp = v.stats.maxHp; a.info.get(v.uid)!.fear = undefined; fear(a, v, 1.4, { x: v.pos.x + 150 * side, y: v.pos.y });
        let turns = 0, was = v.facing, sign = 0; while (feared(a, v)) { stepArena(a); expect(clearPath(v.pos), map).toBe(true); const d = Math.atan2(Math.sin(v.facing - was), Math.cos(v.facing - was)); if (Math.abs(d) > 0.15) { if (sign && Math.sign(d) !== sign) turns++; sign = Math.sign(d); } was = v.facing; } expect(turns, map).toBeLessThan(6);
      }
    }
    enterMap('horizon');
  }, 60000);
});

describe('오연', () => {
  it('종지기의 곡: 질렸거나 겁먹은 적에게 15% 더', () => {
    const { a, h, u, v, foe, big } = duo('oyeon'); big(v); h.def = { ...h.def, cls: 'support' }; const plain = hurt(a, v, 100, from(h)); fear(a, v, 1, u.pos); expect(hurt(a, v, 100, from(h)) / plain).toBeCloseTo(1 + GRIEF, 5); run(a, 1.2); expect(cowed(a, v)).toBe(true); expect(hurt(a, v, 100, from(h)) / plain).toBeCloseTo(1 + GRIEF, 5); void foe;
    expect(hurt(a, v, 100, from(a.heroes[1])) / hurt(a, v, 100, from(a.heroes[1]))).toBeCloseTo(1, 5);
  });
  it('조종은 0.35초 뒤 울려 다치게 하고 1초 놀라게 한다', () => {
    const { a, h, v, big } = duo('oyeon'); big(v); const hp = v.hp; cast(a, h, 0, v.pos); run(a, TOLL.late - 0.05); expect(v.hp).toBe(hp); run(a, 0.1); expect(v.hp).toBeLessThan(hp); expect(feared(a, v)).toBe(true); run(a, TOLL.fear); expect(feared(a, v)).toBe(false);
  });
  it('종은 1초 뒤 울리고, 곁에서 조종을 쓰면 다시 울리되 2초 안에는 다시 놀라게 하지 않는다. 하나뿐이고 10초 남는다', () => {
    const { a, h, u, v, s, big } = duo('oyeon'); big(v); cast(a, h, 1, v.pos); const hp = v.hp; run(a, 0.95); expect(v.hp).toBe(hp); run(a, 0.1); expect(v.hp).toBeLessThan(hp); expect(feared(a, v)).toBe(true); const c = bellOf(a, h)!; expect(c.n).toBe(1);
    const until = a.info.get(v.uid)!.fear!.until; v.pos = { ...c.pos }; h.cds[0] = 0; const h2 = v.hp; cast(a, h, 0, { x: c.pos.x + 80, y: c.pos.y - 60 }); expect(c.n).toBe(2); expect(v.hp).toBeLessThan(h2); expect(a.info.get(v.uid)!.fear!.until).toBe(until);
    run(a, BELL.again); u.pos = { x: c.pos.x - 30, y: c.pos.y }; v.pos = { x: c.pos.x + 60, y: c.pos.y }; h.cds[0] = 0; cast(a, h, 0, { x: c.pos.x - 320, y: c.pos.y }); expect(c.n).toBe(3); expect(feared(a, v)).toBe(true);
    u.pos = { x: s.x - 500, y: s.y }; h.cds[0] = 0; cast(a, h, 0, { x: s.x - 700, y: s.y }); expect(c.n).toBe(3); h.cds[1] = 0; cast(a, h, 1, u.pos); expect(a.bells.length).toBe(1); run(a, BELL.sec + 0.1); expect(a.bells.length).toBe(0);
  });
  it('마지막 배웅: 가장 다친 우리 영웅이 1.8초 쓰러지지 않고, 끝나면 잃은 체력의 15%를 되찾는다', () => {
    const { a, h, u, mates, foe, s } = duo('oyeon'); mates[0].pos = { x: s.x - 100, y: s.y }; mates[0].hp = 200; cast(a, h, 2, u.pos); expect(vowed(a, mates[0])).toBe(true); expect(vowed(a, u)).toBe(false); hurt(a, mates[0], 1e6, from(foe)); expect(mates[0].hp).toBe(1); run(a, VOW.sec + 0.05); expect(vowed(a, mates[0])).toBe(false); expect(mates[0].hp).toBeGreaterThan(mates[0].stats.maxHp * 0.145); expect(mates[0].hp).toBeLessThan(mates[0].stats.maxHp * 0.17);
    hurt(a, mates[0], 1e6, from(foe)); expect(a.heroes[1].uid).toBeNull();
  });
  it('백 번의 종소리: 일곱 번 울리며 따라다니고, 첫 울림에 놀라고, 마지막 울림 2초 뒤까지 15% 더 다친다', () => {
    const { a, h, u, v, big } = duo('oyeon'); big(v); const mate = a.heroes[2], plain = hurt(a, v, 100, from(mate)), t0 = a.b.time; let n = 0, was = v.hp; cast(a, h, 3, u.pos); const times: number[] = [];
    while (a.b.time < t0 + 4) { stepArena(a); if (v.hp < was - 1) { n++; times.push(a.b.time - t0); if (n === 1) expect(feared(a, v)).toBe(true); } was = v.hp; } expect(n).toBe(PEAL.n); HUNDRED.forEach((x, i) => { expect(Math.abs(times[i] - x)).toBeLessThan(0.05); expect(PEAL.first + i * PEAL.every).toBeCloseTo(x, 6); });
    expect(hurt(a, v, 100, from(mate)) / plain).toBeCloseTo(1 + PEAL.doom, 5); const end = t0 + HUNDRED[6] + PEAL.keep; run(a, end - a.b.time - 0.1); expect(doomed(a, v)).toBe(true); run(a, 0.2); expect(doomed(a, v)).toBe(false);
  });
});

describe('헬리아', () => {
  it('광휘: 6초 맞지 않으면 최대 체력 10%의 보호막이 하나 생기고, 깎이면 다시 6초를 기다린다', () => {
    const { a, h, u, foe } = duo('helia'); const c = cocoonOf(a, u)!; expect(c.halo).toBe(true); expect(c.max).toBeCloseTo(u.stats.maxHp * HALO.share, 3); const hp = u.hp; hurt(a, u, 40, from(foe)); expect(u.hp).toBe(hp); const left = cocoonOf(a, u)!.hp; run(a, HALO.sec - 0.2); expect(cocoonOf(a, u)!.hp).toBe(left); run(a, 0.3); expect(cocoonOf(a, u)!.hp).toBeCloseTo(c.max, 3); hurt(a, u, 500, from(foe)); expect(cocoonOf(a, u)).toBeNull(); expect(u.hp).toBeLessThan(hp); run(a, 3); expect(cocoonOf(a, u)).toBeNull(); void h;
  });
  it('태양 플레어: 0.7초 뒤, 한가운데는 1.35배', () => {
    const { a, h, v, big } = duo('helia'); big(v); let hp = v.hp; cast(a, h, 0, v.pos); run(a, SUNRAY.late - 0.05); expect(v.hp).toBe(hp); run(a, 0.1); const mid = hp - v.hp; h.cds[0] = 0; hp = v.hp; cast(a, h, 0, { x: v.pos.x, y: v.pos.y - 70 }); run(a, 0.8); expect(mid / (hp - v.hp)).toBeCloseTo(SUNRAY.mul, 2);
  });
  it('집광 렌즈: 안의 우리 영웅은 공격력 18%, 헬리아가 안에 서면 스킬 사거리 15%', () => {
    const { a, h, u, mates, s } = duo('helia'); mates[0].pos = { x: s.x, y: s.y + 60 }; const atk = [u.stats.attackDamage, mates[0].stats.attackDamage, mates[1].stats.attackDamage]; cast(a, h, 1, u.pos); run(a, 0.3); expect(lensed(a, h)).toBe(true); expect(u.stats.attackDamage / atk[0]).toBeCloseTo(1 + LENS.atk, 5); expect(mates[0].stats.attackDamage / atk[1]).toBeCloseTo(1 + LENS.atk, 5); expect(mates[1].stats.attackDamage).toBeCloseTo(atk[2], 5);
    expect(skillNow(a, h, 0).range).toBe(Math.round(HEROES.helia.skills[0].range * (1 + LENS.range))); cast(a, h, 0, { x: s.x + 600, y: s.y }); expect(a.b.effects.at(-1)!.pos.x - u.pos.x).toBeCloseTo(437, 0); u.pos = { x: s.x - 300, y: s.y }; run(a, 0.4); expect(skillNow(a, h, 0)).toBe(HEROES.helia.skills[0]); expect(u.stats.attackDamage).toBeCloseTo(atk[0], 5); run(a, LENS.sec); expect(a.glades.length).toBe(0);
  });
  it('집광 광선: 1.8초 동안 아홉 번, 못 움직이고, 적을 천천히 따라 돌고, 묶이거나 놀라면 끊긴다', () => {
    const { a, h, u, v, s, big } = duo('helia'); big(v); v.pos = { x: s.x + 300, y: s.y }; let n = 0, was = v.hp; h.ai = false; cast(a, h, 2, v.pos); expect(raying(h)).toBe(true); expect(canCast(a, h, 0)).toBe(false); const x = u.pos.x; const t0 = a.b.time; while (raying(h)) { stepArena(a); if (v.hp < was - 1) n++; was = v.hp; } expect(n).toBe(9); expect(a.b.time - t0).toBeCloseTo(RAY.sec, 1); expect(u.pos.x).toBe(x);
    h.cds[2] = 0; cast(a, h, 2, v.pos); v.pos = { x: s.x, y: s.y + 300 }; const d0 = h.dread.ray!.dir; run(a, 1); expect(Math.abs(h.dread.ray!.dir - d0)).toBeCloseTo(RAY.turn, 1); stun(a, u, 0.2); run(a, 0.05); expect(raying(h)).toBe(false); run(a, 0.3); h.cds[2] = 0; cast(a, h, 2, v.pos); fear(a, u, 0.5, v.pos); expect(raying(h)).toBe(false); run(a, 0.6);
    h.cds[2] = 0; cast(a, h, 2, { x: u.pos.x + 300, y: u.pos.y }); h.move = { x: 0, y: -1 }; const d1 = h.dread.ray!.dir; run(a, 0.5); expect(h.dread.ray!.dir).toBeLessThan(d1 - 0.25);
  });
  it('인공 태양: 여덟 번 태우고 끝에 세 번 몫으로 터진다', () => {
    const { a, h, v, big } = duo('helia'); big(v); cast(a, h, 3, v.pos); const hits: number[] = []; let was = v.hp; for (let k = 0; k < 126; k++) { stepArena(a); if (v.hp < was - 1) hits.push(was - v.hp); was = v.hp; } expect(hits.length).toBe(8); expect(hits[7] / hits[0]).toBeCloseTo(1 + SUN.burst, 1); expect(SUN.sec).toBe(SUN_HOLD); expect(HEROES.helia.skills[3].hits).toBe(SUN.sec / SUN.every);
  });
});

describe('셀린', () => {
  it('재생 조직과 생체량: 병사 1, 영웅 4, 10이 차면 8초 변이', () => {
    const { a, h, u, v, s, foe } = duo('selin'); u.hp = 500; foe.lastHurt = 0; h.lastHurt = a.b.time; run(a, 1); expect(u.hp - 500).toBeCloseTo(u.stats.maxHp * (FLESH.heal + 0.002), 0);
    const atk = u.stats.attackDamage; hurt(a, v, 1e6, from(a.heroes[1])); expect(h.dread.bio).toBe(4); for (let k = 0; k < 5; k++) hurt(a, troop(a, s.x + 60, s.y + 30, 'enemy', 10), 1e4, from(h)); hurt(a, troop(a, s.x + 600, s.y, 'enemy', 10), 1e4, from(h)); expect(h.dread.bio).toBe(9); expect(mutated(a, h)).toBe(false); hurt(a, troop(a, s.x + 60, s.y, 'enemy', 10), 1e4, from(h)); run(a, 0.05); expect(mutated(a, h)).toBe(true); expect(h.dread.bio).toBe(0); expect(u.stats.attackDamage / atk).toBeCloseTo(1 + FLESH.atk, 5); run(a, FLESH.sec + 0.1); expect(mutated(a, h)).toBe(false); expect(u.stats.attackDamage).toBeCloseTo(atk, 5);
  });
  it('포자 구름: 꼬투리가 떨어진 뒤 여덟 번, 25% 느려진다', () => {
    const { a, h, v, big } = duo('selin'); big(v); cast(a, h, 0, v.pos); run(a, SPORE.late); expect(v.hp).toBe(9e5); let n = 0, was = v.hp; while (a.glades.length) { stepArena(a); if (v.hp < was - 1) n++; was = v.hp; if (a.glades.length) expect(v.slowFactor).toBeCloseTo(1 - SPORE.slow); } expect(n).toBe(8); run(a, 0.2); expect(a.b.time).toBeGreaterThan(v.slowUntil);
  });
  it('군체 소집: 솟으며 다치게 하고 셋씩 여섯까지, 보상 없이 8초', () => {
    const { a, h, v, foe } = duo('selin'); const hp = v.hp; cast(a, h, 1, v.pos); run(a, SWARM.late + 0.07); expect(v.hp).toBeLessThan(hp); const bugs = () => a.b.units.filter((q) => q.defId === 'sel_brood'); expect(bugs().length).toBe(3); const xp = foe.xp, gold = foe.gold; hurt(a, bugs()[0], 1e5, from(foe)); expect([foe.xp, foe.gold]).toEqual([xp, gold]); run(a, 0.1); for (let k = 0; k < 3; k++) { h.cds[1] = 0; cast(a, h, 1, v.pos); run(a, 0.45); } expect(bugs().length).toBe(SWARM.max); run(a, SWARM.sec + 0.1); expect(bugs().length).toBe(0);
  });
  it('광란: 공격과 걸음이 빨라지고, 변이 중에만 준 피해의 12%를 되찾는다', () => {
    const { a, h, u, v, big } = duo('selin'); big(v); h.boosts = []; const cd = u.stats.attackCooldown, sp = u.stats.moveSpeed; cast(a, h, 2, u.pos); expect(u.stats.attackCooldown).toBeCloseTo(cd / (1 + FRENZY.aspd), 5); expect(u.stats.moveSpeed / sp).toBeCloseTo(1 + FRENZY.speed, 5); u.hp = 500; hurt(a, v, 200, from(h)); expect(u.hp).toBe(500); h.dread.mutUntil = a.b.time + 5; const d = hurt(a, v, 200, from(h)); expect(u.hp - 500).toBeCloseTo(d * FRENZY.steal, 3);
  });
  it('대변이: 1초 고치로 70% 덜 다치고, 깨어나며 때리고, 12초 동안 커진다', () => {
    const { a, h, u, v, foe, big } = duo('selin'); big(v); const max = u.stats.maxHp, atk = u.stats.attackDamage; u.hp = 800; const plain = hurt(a, u, 100, from(foe)); h.boosts = []; cast(a, h, 3, u.pos); expect(shelled(h)).toBe(true); expect(canCast(a, h, 0)).toBe(false); expect(hurt(a, u, 100, from(foe)) / plain).toBeCloseTo(1 - MUTATE.taken, 2); h.move = { x: 1, y: 0 }; const x = u.pos.x, hp = v.hp; run(a, 0.9); expect(u.pos.x).toBe(x); h.move = { x: 0, y: 0 }; const cur = u.hp; run(a, 0.15); expect(v.hp).toBeLessThan(hp); expect(mutated(a, h)).toBe(true);
    expect(u.stats.maxHp).toBe(Math.round(max * (1 + MUTATE.hp))); expect(u.hp - cur).toBeGreaterThan(max * MUTATE.hp - 5); expect(u.stats.attackDamage / atk).toBeCloseTo(1 + MUTATE.atk, 5); h.dread.bio = FLESH.full; run(a, 6); expect(h.dread.bio).toBe(FLESH.full); u.hp = u.stats.maxHp; run(a, MUTATE.sec * fxOf(h, 3) - 5.9); expect(h.dread.form).toBeNull(); expect(u.stats.maxHp).toBe(max); expect(u.hp).toBeLessThanOrEqual(max); expect(mutated(a, h)).toBe(true); expect(MUTATE.shell).toBe(BURST);
  });
});

describe('세 영웅 함께', () => {
  it('스킬 이름표가 다른 영웅과 겹치지 않고 소리가 있다', () => { for (const k of NEW) for (const s of HEROES[k].skills) { expect(HERO_KEYS.filter((o) => HEROES[o].skills.some((q) => q.id === s.id)), s.id).toEqual([k]); expect(SKILL_SOUND[s.id], s.id).toBeTruthy(); } });
  it('쓰러졌다 다시 나오면 남는 것이 없다', () => {
    for (const me of NEW) { const { a, h, u, foe } = duo(me); fear(a, u, 3, { x: 0, y: 0 }); a.info.get(u.uid)!.fear = undefined; cast(a, h, 3, u.pos); run(a, 1.2); h.dread.bio = 5; fear(a, u, 3, { x: 0, y: 0 }); a.info.get(u.uid)!.cocoon = undefined; hurt(a, u, 1e7, from(foe)); expect(h.uid).toBeNull(); expect(h.dread).toEqual({ peal: null, ray: null, bio: 0, mutUntil: 0, form: null }); h.respawnAt = a.b.time + 0.1; run(a, 0.2); const v = bodyOf(a, h)!; expect(feared(a, v) || cowed(a, v)).toBe(false); }
  });
  it('연습 판: 허수아비도 달아났다가 돌아오며 공포가 씻기고, 모든 스킬이 되풀이해 나간다', () => {
    for (const me of NEW) {
      const a = createArena({ hero: me, seed: 4, practice: true }), h = a.heroes[0]; run(a, 0.5); give(a, h, 9999, 0); a.drill!.free = true; let n = 0;
      for (let k = 0; k < 40; k++) { if (cast(a, h, k % 4, autoAim(a, h, k % 4))) n++; run(a, k % 4 === 2 && me === 'helia' ? 1.9 : 1.05); } expect(n, me).toBeGreaterThan(36); expect(a.bells.length).toBeLessThanOrEqual(1);
      bodyOf(a, h)!.cooldown = 1e9; run(a, 14); const d = bodyOf(a, a.heroes[4])!, p = { ...d.pos }; fear(a, d, 2, { x: p.x - 100, y: p.y }); a.heroes[4].lastHurt = a.b.time; run(a, 1); expect(d.pos.x).toBeGreaterThan(p.x + 40); run(a, 2.2); expect(d.pos.x).toBeCloseTo(p.x, 0); run(a, 5); expect(feared(a, d) || cowed(a, d)).toBe(false); fear(a, bodyOf(a, h)!, 2, p); toDummies(a); expect(feared(a, bodyOf(a, h)!)).toBe(false);
    }
  });
  it('컴퓨터가 세 영웅의 스킬을 모두 쓰고, 모든 전장과 규칙에서 돈다', () => {
    const used = new Set<string>(), want = NEW.flatMap((k) => HEROES[k].skills.map((s) => `${k}:${s.id}`)), maps = MAP_IDS, rules = ['std', 'blitz', 'storm', 'duel'] as const;
    for (let seed = 1; seed <= 8 && (seed <= 4 || want.some((w) => !used.has(w))); seed++) {
      const a = createArena({ hero: 'oyeon', seed, auto: true, map: maps[seed % maps.length], rule: rules[seed % 4], teams: { player: ['oyeon', 'helia', 'selin'], enemy: ['velo', 'halvar', 'ion'] } }), last = new Map<number, number>();
      while (!a.winner && a.b.time < (seed <= 4 ? 420 : 720)) { stepArena(a); for (const h of a.heroes.slice(0, 3)) { const c = bodyOf(a, h)?.cast; if (!c || last.get(h.id) === c.at) continue; last.set(h.id, c.at); const s = h.def.skills.find((q, i) => c.id === (i === 3 ? 'ult' : q.icon)); if (s) used.add(`${h.def.key}:${s.id}`); } }
    }
    enterMap('horizon'); expect(want.filter((w) => !used.has(w))).toEqual([]);
  }, 180000);
});

describe('그림', () => {
  it('종은 소리가 나는 때에 0.18 을 지난다', () => { const c = { at: 0, n: 0, rang: -99 } as never; expect(ringOf(c, 0.3)).toBe(0); expect(ringOf(c, BELL.late)).toBeCloseTo(0.18, 5); expect(ringOf({ at: 0, n: 1, rang: 1 } as never, 1)).toBeCloseTo(0.18, 5); expect(ringOf({ at: 0, n: 1, rang: 1 } as never, 4)).toBe(0); });
  it('새끼 군체충의 몸은 제자리에 그려진다', () => {
    const scene = new THREE.Scene(), w = new Swarm(); w.enter(scene); const u = { uid: 7, defId: 'sel_brood', side: 'player', recoil: 0, targetUid: null, cooldown: 0 } as never; expect(w.hooks.owns!('sel_brood')).toBe(true);
    for (let k = 0; k < 40; k++) { w.hooks.place!(u, { x: 180, y: 1, z: 50, yaw: 0, pitch: 0, roll: 0 }, k / 30, k / 30); w.sweep(k / 30); } scene.updateMatrixWorld(true); let n = 0; const p = new THREE.Vector3();
    scene.traverseVisible((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; m.skeleton.update(); for (let i = 0; i < m.geometry.attributes.position.count; i += 97) { m.localToWorld(m.getVertexPosition(i, p)); n++; expect(p.distanceTo(new THREE.Vector3(180, 1, 50))).toBeLessThan(7); } });
    expect(n).toBeGreaterThan(20); w.sweep(9); w.dispose(); expect(scene.children.length).toBe(0);
  });
  it('스킬을 쓰는 동안 그림이 서고, 끝나면 걷히고, 버리면 아무것도 남지 않는다', () => {
    const world = new THREE.Scene(), fx = new DreadFx({ world, unit: 0.1, heightAt: () => 0, puff: () => {} }), shown = () => { let n = 0; world.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; };
    for (const me of NEW) {
      const { a, h, u, v, big } = duo(me); big(v); for (const n of [0, 1, 2, 3]) { let top = 0; cast(a, h, n, v.pos); for (let k = 0; k < 66; k++) { stepArena(a); fx.update(a, a.b.time); top = Math.max(top, shown()); world.traverse((o) => { for (const c of [...o.position.toArray(), ...o.scale.toArray()]) expect(Number.isFinite(c)).toBe(true); }); } if (!(me === 'selin' && n === 2)) expect(top, `${me} ${n}`).toBeGreaterThan(me === 'helia' ? 1 : 0); }
      run(a, 16); a.info.get(u.uid)!.cocoon = undefined; h.lastHurt = a.b.time; fx.update(a, a.b.time); fx.update(a, a.b.time); expect(shown(), me).toBe(0);
    }
    fx.dispose(); expect(world.children.length).toBe(0);
  });
});
