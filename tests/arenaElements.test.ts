import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SKILL_SOUND } from '../src/arena/audio';
import { BELLOWS, BLIZZARD, BURN, CHILL, ICEAGE, ICEFALL, LASTSCALE, LEVELER, OIL, PAN, RIME, SETTLE, SHIFT, SMELTER, STORM, bared, breathing, burnBy, burnOf, chillBy, chillOf, freeze, frozen, fullOf, heavier, newElem, pansOf, rimed , type Elem } from '../src/arena/elements';
import { ElementsFx, beamShare, elementsWord } from '../src/arena/elementsfx';
import { SCALE_HOLD } from '../src/arena/hero/aurea';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import { cocoonOf, openSpot } from '../src/arena/links';
import { CAMPS, MAP_H, MAP_IDS, enterMap } from '../src/arena/map';
import { toDummies } from '../src/arena/practice';
import { addUnit, autoAim, bodyOf, canCast, cast, classOn, give, heroAtk, hurt, kindOf, preyOf, strike, tend, troopCut, type ArenaState, type HeroSt } from '../src/arena/rules';
import { dmgOf, ease, fxOf } from '../src/arena/grade';
import { createArena } from './calmArena';
import { stepArena } from '../src/arena/sim';

/** 아우레아·보레아·이그나 (0.30.0) */
const NEW = ['aurea', 'borea', 'igna'] as const;
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: (typeof NEW)[number], extra: Partial<Parameters<typeof createArena>[0]> = {}) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] }, ...extra }); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) give(a, o, 9999, 0); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.stats.attackRange = 1; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.stats.attackRange = 1;
  const mates = [at(1, s.x - 900, s.y), at(2, s.x - 900, s.y + 150)], v = at(3, s.x + 70, s.y), far = [at(4, s.x + 900, s.y), at(5, s.x + 900, s.y + 150)];
  const big = (t: typeof v) => { let hp = 9e5; t.stats.maxHp = hp; Object.defineProperty(t, 'hp', { get: () => hp, set: (x: number) => { if (x > 5e5) hp = Math.min(hp, x); }, configurable: true }); }; // 저절로 차지 않는 큰 몸
  for (const o of a.heroes) o.rushUntil = 0; run(a, 0.12); return { a, h, u, s, v, mates, far, foe: a.heroes[3], big };
};
const from = (h: HeroSt) => ({ hero: h.id, uid: h.uid });
const troop = (a: ArenaState, x: number, y: number, side: 'player' | 'enemy' = 'enemy', hp = 3000) => addUnit(a, 'ug_shield', side, side === 'enemy' ? 'enemyAI' : 'allyAI', { x, y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 }, { hp, atk: 0, cd: 9, range: 10, speed: 80, body: 8 });
const hits = (a: ArenaState, t: { hp: number }, sec: number) => { const l: number[] = [], end = a.b.time + sec; let was = t.hp; while (a.b.time < end) { stepArena(a); if (t.hp < was - 0.5) l.push(was - t.hp); was = t.hp; } return l; };

describe('냉기', () => {
  it('한 겹마다 6% 느려지고 3초 뒤 함께 사라진다', () => {
    const { a, h, v } = duo('borea'); for (let n = 1; n <= 4; n++) { chillBy(a, v, 1); run(a, 0.15); expect(chillOf(a, v)).toBe(n); expect(v.slowFactor).toBeCloseTo(1 - CHILL.slow * n, 5); } a.heroes[3].hurtBy.set(0, a.b.time); tend(a, h); expect(classOn(a, h)).toBe(true); /* 냉기에도 옥죄기가 남는다 */ run(a, CHILL.keep - 0.3); expect(chillOf(a, v)).toBe(4); run(a, 0.3); expect(chillOf(a, v)).toBe(0); expect(a.b.time).toBeGreaterThanOrEqual(v.slowUntil);
  });
  it('다섯 겹이면 0.8초 얼고, 녹은 뒤 4초 동안은 냉기로 다시 얼지 않는다', () => {
    const { a, v, foe } = duo('borea'); chillBy(a, v, 5); expect(frozen(a, v)).toBe(true); expect(chillOf(a, v)).toBe(0); expect(canCast(a, foe, 0)).toBe(false); expect(elementsWord(a, v)).toBe('얼어붙음'); foe.move = { x: 1, y: 0 }; const x = v.pos.x; run(a, CHILL.freeze - 0.1); expect(v.pos.x).toBeCloseTo(x, 1); run(a, 0.2); expect(frozen(a, v)).toBe(false);
    for (let k = 0; k < 7; k++) { chillBy(a, v, 1); run(a, 0.5); expect(frozen(a, v)).toBe(false); } expect(chillOf(a, v)).toBe(CHILL.max - 1); run(a, 0.6); chillBy(a, v, 1); expect(frozen(a, v)).toBe(true);
  });
  it('건물과 설치물은 얼지 않고, 대턱 거수는 느려지기만 한다', () => {
    const { a, s } = duo('borea'), t = a.b.units.find((q) => kindOf(a, q) === 'tower' && q.side === 'enemy')!; chillBy(a, t, 9); expect(freeze(a, t, 1)).toBe(false); expect(chillOf(a, t)).toBe(0); expect(freeze(a, a.cores.enemy, 1)).toBe(false);
    const beast = (camp: number) => addUnit(a, 'en_carapace', 'enemy', 'enemyAI', { x: s.x, y: s.y + 90 }, { kind: 'beast', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, camp, rage: null }, { hp: 900, atk: 1, cd: 1, range: 40, speed: 100, body: 18 });
    const g = beast(CAMPS.findIndex((c) => c.kind === 'giant')); expect(freeze(a, g, 1)).toBe(false); expect(g.slowFactor).toBeCloseTo(1 - CHILL.giant); expect(freeze(a, beast(CAMPS.findIndex((c) => c.kind !== 'giant')), 1)).toBe(true);
    const m = troop(a, s.x + 60, s.y + 60); expect(freeze(a, m, 0.5)).toBe(true);
  });
  it('보레아의 평타는 냉기를 한 겹 쌓는다', () => { const { a, u, v } = duo('borea'); u.stats.attackRange = 185; u.cooldown = 0; expect(strike(a, u, v)).toBe(true); u.stats.attackRange = 1; run(a, 0.5); expect(chillOf(a, v)).toBe(1); });
});

describe('보레아', () => {
  it('빙창 낙하: 0.5초 뒤 떨어져 40% 느리게 하고 냉기 두 겹', () => {
    const { a, h, v } = duo('borea'), hp = v.hp; cast(a, h, 0, v.pos); run(a, ICEFALL.late - 0.05); expect(v.hp).toBe(hp); run(a, 0.1); expect(v.hp).toBeLessThan(hp); expect(v.slowFactor).toBeCloseTo(1 - ICEFALL.slow); expect(chillOf(a, v)).toBe(2); run(a, 1.35); expect(v.slowFactor).toBeCloseTo(1 - ICEFALL.slow); run(a, 0.3); expect(v.slowFactor).toBeCloseTo(1 - CHILL.slow * 2);
  });
  it('눈보라와 빙하기: 열 번 다치고 느려지다가, 끝까지 있으면 얼어붙는다', () => {
    for (const [n, Z] of [[1, BLIZZARD], [3, ICEAGE]] as const) {
      const { a, h, v, big } = duo('borea'); big(v); const m = troop(a, v.pos.x, v.pos.y + 30, 'enemy', 9e5); cast(a, h, n, v.pos); run(a, Z.late + 0.1); expect(v.slowFactor).toBeCloseTo(1 - Z.slow); const l = hits(a, v, Z.sec - 0.05); expect(l.length).toBe(HEROES.borea.skills[n].hits); expect(frozen(a, v)).toBe(true); expect(frozen(a, m)).toBe(true); run(a, Z.freeze * fxOf(h, n) - 0.12); expect(frozen(a, v)).toBe(true); run(a, 0.2); expect(frozen(a, v)).toBe(false);
      run(a, 1); expect(a.elems.length).toBe(0);
    }
    const { a, h, v, big } = duo('borea'); big(v); cast(a, h, 1, v.pos); run(a, 3); v.pos = { x: v.pos.x + 400, y: v.pos.y }; run(a, 2.6); expect(frozen(a, v)).toBe(false);
  });
  it('서리 갑주: 둘레 우리 영웅이 18% 덜 다치고, 가까이에서 친 적에게 냉기가 쌓인다', () => {
    const { a, h, u, v, mates, s, foe } = duo('borea'); mates[0].pos = { x: s.x - 60, y: s.y }; const plain = hurt(a, mates[0], 50, from(foe)), away = hurt(a, mates[1], 50, from(foe)); cast(a, h, 2, u.pos); expect(rimed(a, u) && rimed(a, mates[0])).toBe(true); expect(rimed(a, mates[1])).toBe(false);
    expect(hurt(a, mates[0], 50, from(foe)) / plain).toBeCloseTo(1 - RIME.taken, 5); expect(hurt(a, mates[1], 50, from(foe)) / away).toBeCloseTo(1, 5); v.stats.attackRange = 80; strike(a, v, u); v.stats.attackRange = 1; run(a, 0.3); v.stats.attackRange = 80; hurt(a, u, 10, { ...from(foe), basic: true }); expect(chillOf(a, v)).toBeGreaterThanOrEqual(1);
    const n = chillOf(a, v); v.stats.attackRange = 200; hurt(a, u, 10, { ...from(foe), basic: true }); hurt(a, u, 10, from(foe)); expect(chillOf(a, v)).toBe(n); run(a, RIME.sec); expect(rimed(a, u)).toBe(false);
  });
});

describe('화상과 이그나', () => {
  it('겹마다 공격력의 몫만큼 3초 동안 타고, 새로 쌓이면 시간이 다시 잡힌다', () => {
    const { a, h, v, big } = duo('igna'); big(v); h.boosts = []; a.info.get(v.uid)!.armor = 0; burnBy(a, h, v, 2); const hp = v.hp, l = hits(a, v, BURN.keep + 0.3); expect(l.length).toBe(BURN.keep / BURN.every); expect(hp - v.hp).toBeCloseTo(heroAtk(h) * BURN.atk * 2 * BURN.keep, 0); expect(burnOf(a, v)).toBe(0); expect(h.boosts.some((x) => x.id === 'vanguard')).toBe(false);
    burnBy(a, h, v, 1); run(a, 2.5); burnBy(a, h, v, 1); run(a, 2.5); expect(burnOf(a, v)).toBe(2); burnBy(a, h, v, 9); expect(burnOf(a, v)).toBe(BURN.max);
    const t = a.b.units.find((q) => kindOf(a, q) === 'tower' && q.side === 'enemy')!; burnBy(a, h, t, 3); burnBy(a, h, a.cores.enemy, 3); expect(burnOf(a, t) + burnOf(a, a.cores.enemy)).toBe(0);
  });
  it('평타가 한 겹을 쌓고, 다섯 겹인 적을 치면 터져 둘레까지 다친다', () => {
    const { a, h, u, v, s } = duo('igna'), by = troop(a, s.x + 140, s.y, 'enemy', 9000), out = troop(a, s.x + 260, s.y, 'enemy', 9000), stay = (by.stats.moveSpeed = out.stats.moveSpeed = 0), hit = () => { u.cooldown = 0; u.stats.attackRange = 82; strike(a, u, v); run(a, 0.22); u.stats.attackRange = 1; }; void stay; hit(); expect(burnOf(a, v)).toBe(1); expect(by.hp).toBe(9000);
    burnBy(a, h, v, 4); const hp = by.hp; hit(); expect(burnOf(a, v)).toBe(0); expect(hp - by.hp).toBeCloseTo(heroAtk(h) * BURN.burst.atk * troopCut(a.info.get(by.uid)!, false), 0); expect(out.hp).toBe(9000);
  });
  it('불길 뿜기: 1초에 다섯 번, 화상 세 겹. 뿜는 동안 걷고, 뒤의 적은 맞지 않는다', () => {
    const { a, h, u, v, s, big } = duo('igna'); big(v); const back = troop(a, s.x - 60, s.y, 'enemy', 9e5); cast(a, h, 0, v.pos); expect(breathing(h)).toBe(true); h.move = { x: 0.3, y: 0 }; const x = u.pos.x; let best = 0, was = v.hp, n = 0; for (let k = 0; k < 33; k++) { stepArena(a); if (v.hp < was - 0.5) n++; was = v.hp; best = Math.max(best, burnOf(a, v)); } expect(n).toBeGreaterThanOrEqual(BELLOWS.n); expect(best).toBe(BELLOWS.burn); expect(u.pos.x).toBeGreaterThan(x + 10); expect(back.hp).toBe(9e5); expect(breathing(h)).toBe(false);
    h.cds[0] = 0; cast(a, h, 0, v.pos); freeze(a, u, 1); run(a, 0.05); expect(breathing(h)).toBe(false);
  });
  it('기름 웅덩이: 35% 느리게 하고, 불붙은 적이 있으면 한 번 타올라 모두를 태우고 사라진다', () => {
    const { a, h, v, big } = duo('igna'); big(v); const m = troop(a, v.pos.x + 40, v.pos.y, 'enemy', 9e5); m.stats.moveSpeed = 0; cast(a, h, 1, v.pos); run(a, OIL.late + 0.1); expect(v.slowFactor).toBeCloseTo(1 - OIL.slow); expect(v.hp).toBe(9e5); run(a, 1); burnBy(a, h, v, 1); run(a, 0.05); expect(burnOf(a, v)).toBe(1 + OIL.burn); expect(burnOf(a, m)).toBe(OIL.burn); expect(m.hp).toBeLessThan(9e5); run(a, OIL.flare + 0.1); expect(a.elems.length).toBe(0);
    run(a, 4); h.cds[1] = 0; expect(burnOf(a, v) + burnOf(a, m)).toBe(0); expect(cast(a, h, 1, v.pos)).toBe(true); run(a, OIL.late + 0.2); expect(a.elems.map((e) => [e.kind, e.lit])).toEqual([['oil', 0]]); run(a, OIL.sec - 0.3); expect(a.elems.length).toBe(1); run(a, 0.2); expect(a.elems.length).toBe(0);
  });
  it('이동 용광로: 하나뿐이고, 우리 공격력 15%, 1초마다 화상 한 겹, 끝에 터진다', () => {
    const { a, h, u, v, s, mates, big } = duo('igna'); big(v); mates[0].pos = { x: s.x + 20, y: s.y + 60 }; const atk = [mates[0].stats.attackDamage, mates[1].stats.attackDamage]; cast(a, h, 2, { x: s.x + 60, y: s.y }); run(a, SMELTER.late + 0.1); expect(mates[0].stats.attackDamage / atk[0]).toBeCloseTo(1 + SMELTER.atk, 5); expect(mates[1].stats.attackDamage).toBe(atk[1]); expect(burnOf(a, v)).toBe(0); run(a, 1); expect(burnOf(a, v)).toBe(1); run(a, 1); expect(burnOf(a, v)).toBe(2);
    h.cds[2] = 0; cast(a, h, 2, { x: s.x + 60, y: s.y }); expect(a.elems.filter((e) => e.kind === 'smelter').length).toBe(1); run(a, SMELTER.late + SMELTER.sec - 0.1); const m = troop(a, s.x + 60, s.y - 60, 'enemy', 9e5); run(a, 0.2); expect(m.hp).toBeLessThan(9e5); run(a, 1.2); expect(a.elems.length).toBe(0); run(a, 0.4); expect(mates[0].stats.attackDamage).toBeCloseTo(atk[0], 5); void u;
  });
  it('불기둥: 1.31초 뒤 솟아 걷는 영웅보다 느리게 쫓고, 지나간 자리에 불길이 3초 남는다', () => {
    const { a, h, v, foe, big, s } = duo('igna'); big(v); cast(a, h, 3, v.pos); run(a, STORM.late - 0.05); expect(v.hp).toBe(9e5); const l = hits(a, v, 1.1); expect(l.length).toBeGreaterThanOrEqual(4); expect(burnOf(a, v)).toBeGreaterThanOrEqual(2); const e = a.elems.find((q) => q.kind === 'storm')!; v.pos = { x: s.x + 170, y: s.y }; foe.move = { x: 1, y: 0 }; const gap = v.pos.x - e.pos.x; run(a, 2); expect(v.pos.x - e.pos.x).toBeGreaterThan(gap); expect(e.pos.x).toBeGreaterThan(s.x + 100);
    for (const k of HERO_KEYS) expect(STORM.speed, k).toBeLessThan(HEROES[k].speed); const trail = a.elems.filter((q) => q.kind === 'trail'); expect(trail.length).toBeGreaterThan(3); run(a, STORM.sec); expect(a.elems.some((q) => q.kind === 'storm')).toBe(false); run(a, STORM.keep); expect(a.elems.length).toBe(0); expect(HEROES.igna.skills[3].hits).toBe(STORM.sec / STORM.every);
  });
  it('남은 불길은 밟은 적에게 1초마다 화상을 한 겹 쌓는다', () => {
    const { a, h, v, far, big, s } = duo('igna'); big(v); far[0].pos = { x: s.x + 700, y: s.y }; v.pos = { x: s.x + 100, y: s.y }; cast(a, h, 3, v.pos); run(a, STORM.late + 0.1); v.pos = { x: s.x + 600, y: s.y }; run(a, 3); const m = troop(a, a.elems.filter((e) => e.kind === 'trail').at(-1)!.pos.x, s.y); for (const e of a.elems) if (e.kind === 'storm') e.until = a.b.time; run(a, 0.1); expect(burnOf(a, m)).toBe(1); run(a, 1); expect(burnOf(a, m)).toBe(2);
  });
});

describe('아우레아', () => {
  it('천칭: 곁의 우리 영웅이 받은 피해는 왼쪽, 준 피해는 오른쪽. 병사는 조금, 건물과 먼 이는 안 쌓인다', () => {
    const { a, h, u, v, mates, foe, s, big } = duo('aurea'); big(v); const F = fullOf(h); expect(F).toBe(PAN.full + PAN.up * 9); const d = hurt(a, u, 60, from(foe)); expect(h.elem.panL).toBeCloseTo(d / F, 5); hurt(a, mates[0], 60, from(foe)); expect(h.elem.panL).toBeCloseTo(d / F, 5); mates[0].pos = { x: s.x - 200, y: s.y }; const d2 = hurt(a, mates[0], 60, from(foe)); expect(h.elem.panL).toBeCloseTo((d + d2) / F, 5);
    const e = hurt(a, v, 100, from(a.heroes[1])); expect(h.elem.panR).toBeCloseTo(e / F, 5); const g = hurt(a, troop(a, s.x + 60, s.y + 50), 100, from(h)); expect(h.elem.panR).toBeCloseTo((e + g * PAN.small) / F, 5); const was = h.elem.panR; hurt(a, a.b.units.find((q) => kindOf(a, q) === 'tower' && q.side === 'enemy')!, 100, from(h)); expect(h.elem.panR).toBe(was); hurt(a, v, 1e5, from(h)); expect(h.elem.panR).toBe(1);
  });
  it('공평한 판: 0.45초 뒤 보호막을 걷고 다치게 하며, 4초 동안 12% 더 다친다', () => {
    const { a, h, v, foe, big } = duo('aurea'); big(v); const plain = hurt(a, v, 100, from(a.heroes[1])); a.info.get(v.uid)!.cocoon = { hp: 5000, max: 5000, at: a.b.time, until: a.b.time + 9, halo: true }; foe.wardUntil = a.b.time + 9; const hp = v.hp; cast(a, h, 0, v.pos); run(a, LEVELER.late - 0.05); expect(cocoonOf(a, v)).toBeTruthy(); run(a, 0.1); expect(cocoonOf(a, v)).toBeNull(); expect(foe.wardUntil).toBeLessThanOrEqual(a.b.time); expect(v.hp).toBeLessThan(hp); expect(bared(a, v)).toBe(true); expect(hurt(a, v, 100, from(a.heroes[1])) / plain).toBeCloseTo(1 + LEVELER.taken, 5); run(a, LEVELER.sec); expect(bared(a, v)).toBe(false);
  });
  it('무게 옮기기: 비율을 맞추고 7%를 더하며, 누구도 25% 아래로 내리지 않고 접시를 맞바꾼다', () => {
    const { a, h, u, mates, s } = duo('aurea'); mates[0].pos = { x: s.x - 80, y: s.y }; u.hp = u.stats.maxHp * 0.9; mates[0].hp = mates[0].stats.maxHp * 0.3; mates[1].hp = 100; h.elem.panL = 0.8; h.elem.panR = 0.1; const far = mates[1].hp; cast(a, h, 1, u.pos); run(a, SHIFT.late + 0.03); expect(u.hp / u.stats.maxHp).toBeCloseTo(0.67, 1); expect(mates[0].hp / mates[0].stats.maxHp).toBeCloseTo(0.67, 1); expect(mates[1].hp).toBeLessThan(far + 60); expect(h.elem.panR).toBeCloseTo(0.8); expect(h.elem.panL).toBeCloseTo(0.1);
    mates[1].pos = { x: s.x - 80, y: s.y + 60 }; u.hp = u.stats.maxHp * 0.3; for (const m of mates) m.hp = m.stats.maxHp * 0.02; h.cds[1] = 0; cast(a, h, 1, u.pos); run(a, SHIFT.late + 0.03); expect(u.hp / u.stats.maxHp).toBeGreaterThanOrEqual(SHIFT.floor + SHIFT.heal - 0.001); hurt(a, mates[0], 1e6, from(a.heroes[3])); h.cds[1] = 0; cast(a, h, 1, u.pos); run(a, 0.6); expect(a.heroes[1].uid).toBeNull();
  });
  it('정산: 왼쪽이 무거우면 보호막을 나누고, 오른쪽이 무거우면 체력이 가장 많은 적 영웅을 친다', () => {
    const { a, h, u, v, mates, far, s, big } = duo('aurea'); mates[0].pos = { x: s.x - 80, y: s.y }; h.elem.panL = 0.5; h.elem.panR = 0.2; cast(a, h, 2, u.pos); expect(cocoonOf(a, u)).toBeNull(); expect(pansOf(a, h).panL).toBe(0.5); run(a, SETTLE.late + 0.03); const want = (SETTLE.flat + SETTLE.up * 9) * ease(h) + 0.5 * fullOf(h) * SETTLE.share / 2; for (const x of [u, mates[0]]) expect(cocoonOf(a, x)!.hp).toBeCloseTo(want, 3); expect(h.elem.panL).toBe(0); expect(h.elem.panR).toBe(0.2); expect(pansOf(a, h)).toEqual({ panL: 0, panR: 0.2 }); hurt(a, u, 50, from(a.heroes[3])); expect(cocoonOf(a, u)!.hp).toBeLessThan(want); run(a, SETTLE.sec); expect(cocoonOf(a, u)).toBeNull();
    big(v); far[0].pos = { x: s.x + 100, y: s.y + 60 }; const weak = far[0].hp; h.elem.panL = 0; h.elem.panR = 0.1; h.cds[2] = 0; let hp = v.hp; cast(a, h, 2, u.pos); run(a, SETTLE.late + 0.03); const small = hp - v.hp; expect(small).toBeGreaterThan(0); expect(far[0].hp).toBeGreaterThanOrEqual(weak); h.elem.panL = 0; h.elem.panR = 1; h.cds[2] = 0; hp = v.hp; cast(a, h, 2, u.pos); run(a, SETTLE.late + 0.03); expect(hp - v.hp).toBeGreaterThan(small * 1.5); expect(h.elem.panR).toBe(0);
  });
  it('정산: 빛을 맞을 적이 없으면 왼쪽을 비우고, 쏟을 것이 없으면 쓰이지 않고 까닭을 알린다', () => {
    const { a, h, u, v, s } = duo('aurea'); v.pos = { x: s.x + 900, y: s.y }; run(a, 0.2); h.elem = newElem(); a.popups = []; expect(heavier(a, h, u, 320)).toBeNull(); expect(cast(a, h, 2, u.pos)).toBe(false); expect(h.cds[2]).toBeLessThanOrEqual(0); expect(a.popups.length).toBe(1); h.elem.panR = 0.9; expect(cast(a, h, 2, u.pos)).toBe(false); expect(h.elem.panR).toBe(0.9); h.elem.panL = 0.4; expect(cast(a, h, 2, u.pos)).toBe(true); run(a, 0.5); expect(cocoonOf(a, u)).toBeTruthy(); expect(h.elem.panR).toBeGreaterThan(0.85);
  });
  it('최후의 저울: 4초 동안 받은 피해를 담았다가 1.2배로 나눠 돌려준다. 병사는 바탕만, 상한이 있다', () => {
    const { a, h, u, v, foe, s, big } = duo('aurea'); big(v); const m = troop(a, s.x + 60, s.y + 60, 'enemy', 9e5); expect(LASTSCALE.sec).toBe(SCALE_HOLD); cast(a, h, 3, u.pos); h.move = { x: 0, y: 1 }; const y = u.pos.y; run(a, 0.5); expect(u.pos.y).toBeGreaterThan(y + 20); h.move = { x: 0, y: 0 }; const hp = u.hp, got = hurt(a, u, 200, from(foe)); expect(u.hp).toBeCloseTo(hp - got, 3); run(a, 3.4); expect(v.hp).toBe(9e5); run(a, 0.2); const base = (9e5 - m.hp) / troopCut(a.info.get(m.uid)!, false); expect(base).toBeGreaterThan(0); const thin = () => hurt(a, v, 100, from(a.heroes[1])) / 100, back = 9e5 - v.hp; expect(back / thin()).toBeCloseTo(base + got * LASTSCALE.back, 0);
    const v0 = v.hp; h.cds[3] = 0; cast(a, h, 3, u.pos); h.elem.scale!.sum = 1e6; run(a, 4.05); const took = v0 - v.hp; expect(took / thin()).toBeCloseTo(base + (LASTSCALE.cap + LASTSCALE.up * 9) * dmgOf(h, 3), 0); h.cds[3] = 0; cast(a, h, 3, u.pos); run(a, 1); hurt(a, u, 1e7, from(foe)); const v1 = v.hp; run(a, 4); expect(v.hp).toBe(v1);
  });
});

describe('최후의 저울의 빛기둥', () => {
  it('홀로 서면 온 밝기이고, 셋이 붙으면 나눠 가져 합이 하나 반을 넘지 않는다. 멀리 떨어지면 다시 온 밝기다', () => {
    const at = (gap: number) => [0, 1, 2].map((i) => ({ kind: 'light', at: 1, r: 60, pos: { x: i * gap, y: 0 } })) as unknown as Elem[], sum = (l: Elem[]) => l.reduce((n, e) => n + beamShare(l, e), 0);
    const one = at(0).slice(0, 1); expect(beamShare(one, one[0])).toBe(1); expect(sum(at(0))).toBeCloseTo(1); expect(sum(at(40))).toBeLessThan(1.5); const far = at(300); for (const e of far) expect(beamShare(far, e)).toBe(1);
  });
});

describe('세 영웅 함께', () => {
  it('스킬 이름표가 다른 영웅과 겹치지 않고 소리가 있다', () => { for (const k of NEW) for (const s of HEROES[k].skills) { expect(HERO_KEYS.filter((o) => HEROES[o].skills.some((q) => q.id === s.id)), s.id).toEqual([k]); expect(SKILL_SOUND[s.id], s.id).toBeTruthy(); } });
  it('설명에 적은 숫자가 규칙과 같다', () => {
    const [A, B, C] = NEW.map((k) => HEROES[k]), has = (t: string, ...l: Array<string | number>) => { for (const x of l) expect(t).toContain(String(x)); }, pc = (v: number) => `${Math.round(v * 100)}%`;
    has(A.blurb, PAN.r, pc(PAN.small)); has(A.skills[0].desc, `${LEVELER.sec}초`, pc(LEVELER.taken)); has(A.skills[1].desc, pc(SHIFT.heal), pc(SHIFT.floor)); has(A.skills[2].desc, `${SETTLE.sec}초`, pc(SETTLE.share), pc(SETTLE.light)); has(A.skills[3].desc, `${LASTSCALE.sec}초`, `${LASTSCALE.back}배`, LASTSCALE.cap, LASTSCALE.cap + LASTSCALE.up * 9);
    has(B.blurb, pc(CHILL.slow), `${CHILL.freeze}초`, `${CHILL.keep}초`); has(B.skills[0].desc, `${ICEFALL.late}초`, pc(ICEFALL.slow), `${ICEFALL.sec}초`); has(B.skills[1].desc, `${BLIZZARD.sec}초`, pc(BLIZZARD.slow), `${BLIZZARD.freeze}초`); has(B.skills[2].desc, `${RIME.sec}초`, pc(RIME.taken)); has(B.skills[3].desc, `${ICEAGE.sec}초`, `${ICEAGE.freeze}초`);
    has(C.blurb, `${BURN.keep}초`, BURN.burst.r, pc(BURN.burst.atk)); has(C.skills[1].desc, `${OIL.sec}초`, pc(OIL.slow)); has(C.skills[2].desc, `${SMELTER.sec}초`, pc(SMELTER.atk)); has(C.skills[3].desc, `${STORM.sec}초`, `${STORM.burn}초`, `${STORM.keep}초`);
  });
  it('쓰러졌다 다시 나오면 남는 것이 없다', () => {
    for (const me of NEW) { const { a, h, u, foe } = duo(me); burnBy(a, h, u, 3); chillBy(a, u, 2); h.elem.panL = 0.7; cast(a, h, me === 'igna' ? 0 : 3, u.pos); run(a, 0.3); hurt(a, u, 1e7, from(foe)); expect(h.uid).toBeNull(); expect(h.elem).toEqual(newElem()); h.respawnAt = a.b.time + 0.1; run(a, 0.2); const v = bodyOf(a, h)!; expect(burnOf(a, v) + chillOf(a, v)).toBe(0); expect(frozen(a, v) || bared(a, v)).toBe(false); }
  });
  it('연습 판: 모든 스킬이 되풀이해 나가고, 허수아비의 냉기와 화상이 씻긴다', () => {
    for (const me of NEW) {
      const a = createArena({ hero: me, seed: 4, practice: true }), h = a.heroes[0]; run(a, 0.5); give(a, h, 9999, 0); a.drill!.free = true; let n = 0;
      for (let k = 0; k < 40; k++) { if (cast(a, h, k % 4, autoAim(a, h, k % 4))) n++; run(a, 1.05); } expect(n, me).toBeGreaterThan(28); expect(a.elems.filter((e) => e.kind === 'smelter').length).toBeLessThanOrEqual(1);
      run(a, 18); const d = bodyOf(a, a.heroes[4])!; chillBy(a, d, 3); freeze(a, d, 9); a.heroes[4].lastHurt = a.b.time; run(a, 3.2); expect(d.hp).toBe(d.stats.maxHp); run(a, 5); expect(frozen(a, d)).toBe(false); const u = bodyOf(a, h)!; chillBy(a, u, 2); toDummies(a); expect(chillOf(a, u)).toBe(0);
    }
  });
  it('컴퓨터가 세 영웅의 스킬을 모두 쓰고, 모든 전장과 규칙에서 돈다', () => {
    const used = new Set<string>(), want = NEW.flatMap((k) => HEROES[k].skills.map((s) => `${k}:${s.id}`)), rules = ['std', 'blitz', 'storm', 'duel'] as const;
    for (let seed = 1; seed <= 8 && (seed <= 4 || want.some((w) => !used.has(w))); seed++) {
      const a = createArena({ hero: 'aurea', seed, auto: true, map: MAP_IDS[seed % MAP_IDS.length], rule: rules[seed % 4], teams: { player: ['aurea', 'borea', 'igna'], enemy: ['velo', 'halvar', 'ion'] } }), last = new Map<number, number>();
      while (!a.winner && a.b.time < (seed <= 4 ? 420 : 720)) { stepArena(a); for (const h of a.heroes.slice(0, 3)) { const c = bodyOf(a, h)?.cast; if (!c || last.get(h.id) === c.at) continue; last.set(h.id, c.at); const s = h.def.skills.find((q, i) => c.id === (i === 3 ? 'ult' : q.icon)); if (s) used.add(`${h.def.key}:${s.id}`); } }
      for (const t of [...preyOf(a, 'player')]) expect(Number.isFinite(t.hp)).toBe(true);
    }
    enterMap('horizon'); expect(want.filter((w) => !used.has(w))).toEqual([]);
  }, 180000);
});

describe('그림', () => {
  it('스킬을 쓰는 동안 그림이 서고, 끝나면 걷히고, 버리면 아무것도 남지 않는다', () => {
    const world = new THREE.Scene(), fx = new ElementsFx({ world, unit: 0.1, heightAt: () => 0, puff: () => {} }), shown = () => { let n = 0; world.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; };
    for (const me of NEW) {
      const { a, h, u, v, big } = duo(me); big(v); fx.update(a, a.b.time);
      for (const n of [0, 1, 2, 3]) { let top = 0; if (me === 'aurea') h.elem.panL = 0.9; cast(a, h, n, v.pos); for (let k = 0; k < 170; k++) { stepArena(a); fx.update(a, a.b.time); top = Math.max(top, shown()); world.traverse((o) => { for (const c of [...o.position.toArray(), ...o.scale.toArray()]) expect(Number.isFinite(c)).toBe(true); }); } expect(top, `${me} ${n}`).toBeGreaterThan(1); }
      run(a, 16); void u; fx.update(a, a.b.time); fx.update(a, a.b.time); expect(shown(), me).toBe(0);
    }
    fx.dispose(); expect(world.children.length).toBe(0);
  }, 60000);
});
