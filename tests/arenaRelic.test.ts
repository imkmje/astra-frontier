import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { HEROES } from '../src/arena/heroes';
import { cocoonOf, openSpot } from '../src/arena/links';
import { CAMPS, MAP_H, MAP_IDS } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { toDummies } from '../src/arena/practice';
import { BLIGHT, CALL, CHAIN, COVER_AT, COVER_FIRE, JUNK, MARCHING, NADE, RAISE, REBUILD, SCRAP, SOUL, SPINNING, SPORES, TITAN, WAIL, blightOf, covering, dropScrap, infect, raisedOf, rummage, scrapsOf } from '../src/arena/relic';
import { relicWord } from '../src/arena/relicfx';
import { addUnit, bodyOf, cast, dist, heroArmor, hurt, kindOf, stun, stunned, strike, type ArenaState, type HeroSt } from '../src/arena/rules';
import { fxOf } from '../src/arena/grade';
import { createArena, stepArena } from '../src/arena/sim';

/** 에코·에반·그리트 (0.33.0) */
const NEW = ['echo', 'evan', 'grit'] as const;
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: (typeof NEW)[number], foe = 'halvar', extra: Partial<Parameters<typeof createArena>[0]> = {}) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] } as never, ...extra }); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) grown(a, o); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.stats.attackRange = 1; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.stats.attackRange = 1; u.facing = u.turretAngle = 0;
  const mates = [at(1, s.x - 900, s.y), at(2, s.x - 900, s.y + 150)], v = at(3, s.x + 70, s.y), far = [at(4, s.x + 900, s.y), at(5, s.x + 900, s.y + 150)];
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(a, 0.12); for (const o of a.heroes) o.movedAt = a.b.time; return { a, h, u, s, v, mates, far, foe: a.heroes[3] };
};
const from = (h: HeroSt, basic = false) => ({ hero: h.id, uid: h.uid, basic });
const troop = (a: ArenaState, x: number, y: number, side: 'player' | 'enemy' = 'enemy', hp = 90000) => { const t = addUnit(a, 'ug_shield', side, side === 'enemy' ? 'enemyAI' : 'allyAI', { x, y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0 }, { hp, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; return t; };
/** 체력이 줄어든 때를 모은다 */
const hits = (a: ArenaState, t: { hp: number }, sec: number) => { const l: number[] = [], end = a.b.time + sec; let was = t.hp; while (a.b.time < end) { stepArena(a); if (t.hp < was - 0.5) l.push(a.b.time); was = t.hp; } return l; };
const shoot = (a: ArenaState, u: Parameters<typeof strike>[1], t: Parameters<typeof strike>[2]) => { u.cooldown = 0; u.stats.attackRange = 900; const ok = strike(a, u, t); u.stats.attackRange = 1; return ok; };
const kill = (a: ArenaState, h: HeroSt, t: Parameters<typeof hurt>[1]) => hurt(a, t, 1e7, from(h));

describe('에코', () => {
  it('넋 거두기: 병사 하나, 영웅 셋, 300 안에서만, 열 개까지. 하나마다 스킬 피해 3%', () => {
    const { a, h, s, v, far } = duo('echo'); kill(a, h, troop(a, s.x - 100, s.y, 'enemy', 50)); expect(h.relic.flying.length).toBe(1); expect(h.relic.souls).toBe(0); run(a, SOUL.fly + 0.1); expect(h.relic.souls).toBe(1); expect(relicWord(a, bodyOf(a, h)!)).toBe('넋 1');
    kill(a, h, troop(a, s.x - SOUL.r - 30, s.y, 'enemy', 50)); kill(a, h, troop(a, s.x - 60, s.y, 'player', 50)); run(a, 1.2); expect(h.relic.souls).toBe(1);
    const t = troop(a, s.x + 60, s.y + 60); cast(a, h, 1, t.pos); run(a, 1.2); const one = 90000 - t.hp; h.relic.souls = 10; t.hp = 90000; h.cds[1] = 0; cast(a, h, 1, t.pos); run(a, 1.2); expect((90000 - t.hp) / one).toBeCloseTo(1.3 / 1.03, 2);
    h.relic.souls = 0; v.hp = 1; kill(a, h, v); run(a, SOUL.fly + 0.5); expect(h.relic.souls).toBe(3); h.relic.souls = 9; far[0].pos = { x: s.x + 80, y: s.y }; kill(a, h, far[0]); run(a, 1.6); expect(h.relic.souls).toBe(10);
  });
  it('쓰러지면 넋도 망령도 사라지고, 일으킨 것에서는 넋이 나오지 않는다', () => {
    const { a, h, u, foe } = duo('echo'); h.relic.souls = 5; cast(a, h, 2, u.pos); run(a, RAISE.late + 0.1); expect(raisedOf(a, h).length).toBe(3); kill(a, foe, u); run(a, 0.1); expect(h.relic.souls).toBe(0); expect(raisedOf(a, h).length).toBe(0);
    const o = duo('echo', 'echo'), g = o.a.heroes[3]; cast(o.a, g, 2, o.v.pos); run(o.a, RAISE.late + 0.1); const w = raisedOf(o.a, g); expect(w.length).toBe(1); w[0].pos = { ...o.u.pos }; const gold = o.h.gold; kill(o.a, o.h, w[0]); expect(o.h.relic.flying.length).toBe(0); expect(o.h.gold).toBe(gold);
  });
  it('통곡: 0.5초마다 여덟 번 다치고 40% 느려진다', () => {
    const { a, h, s } = duo('echo'), t = troop(a, s.x + 150, s.y), out = troop(a, s.x + 150, s.y + 190); cast(a, h, 0, t.pos); run(a, WAIL.late - 0.05); expect(t.hp).toBe(90000); const l = hits(a, t, 5); expect(l.length).toBe(8); expect(l[1] - l[0]).toBeCloseTo(WAIL.every, 1); expect(out.hp).toBe(90000);
    h.cds[0] = 0; cast(a, h, 0, t.pos); run(a, 1); expect(t.slowFactor).toBeCloseTo(1 - WAIL.slow, 5); expect(a.b.time < t.slowUntil).toBe(true); run(a, 4.5); expect(a.b.time < t.slowUntil).toBe(false);
  });
  it('넋 부르기: 줄지어 선 적을 모두 뚫고, 한 적은 두 번까지', () => {
    const { a, h, s } = duo('echo'), l = [70, 160, 300].map((x) => troop(a, s.x + x, s.y + 14)), wide = troop(a, s.x + 200, s.y - 90); cast(a, h, 1, { x: s.x + 200, y: s.y }); run(a, CALL.late - 0.05); expect(l[0].hp).toBe(90000); let n = 0, was = l[1].hp; for (let i = 0; i < 40; i++) { stepArena(a); if (l[1].hp < was) n++; was = l[1].hp; }
    expect(n).toBe(2); for (const t of l) expect(t.hp).toBeLessThan(90000); expect(wide.hp).toBe(90000);
  });
  it('망령 일으키기: 넋 셋까지 쓰고 그만큼 일어난다. 없어도 하나. 10초를 싸운다', () => {
    const { a, h, u, s } = duo('echo'); cast(a, h, 2, u.pos); run(a, RAISE.late + 0.1); expect(raisedOf(a, h).length).toBe(1); h.relic.souls = 7; h.cds[2] = 0; cast(a, h, 2, u.pos); run(a, RAISE.late + 0.1); expect(h.relic.souls).toBe(4); expect(raisedOf(a, h).length).toBe(4);
    const t = troop(a, s.x + 60, s.y + 40), hp = t.hp; run(a, 3); expect(t.hp).toBeLessThan(hp); h.cds[2] = 0; cast(a, h, 2, u.pos); run(a, 0.8); expect(raisedOf(a, h).length).toBeLessThanOrEqual(RAISE.max); run(a, RAISE.sec + 0.2); expect(raisedOf(a, h).length).toBe(0);
  });
  it('망자의 행렬: 1초 뒤 떠나 앞으로만 나아가고, 여섯 번까지 다치며 느려진다', () => {
    const { a, h, s } = duo('echo'), t = troop(a, s.x + 200, s.y), side = troop(a, s.x + 200, s.y + 120), back = troop(a, s.x - 230, s.y), end = troop(a, s.x + 640, s.y); cast(a, h, 3, t.pos); run(a, MARCHING.late - 0.05); expect(t.hp).toBe(90000); const l = hits(a, t, 3.5);
    expect(l.length).toBeGreaterThan(2); expect(l.length).toBeLessThanOrEqual(HEROES.echo.skills[3].hits!); expect(side.hp).toBe(90000); expect(back.hp).toBe(90000); expect(end.hp).toBeLessThan(90000); expect(end.slowFactor).toBeCloseTo(1 - MARCHING.slow, 5);
  });
});

describe('에반', () => {
  it('잠식: 평타가 한 겹씩, 열 겹이면 12% 더 다치고, 6초 뒤 사라진다. 건물에는 안 쌓인다', () => {
    const { a, h, u, v, mates } = duo('evan'), base = hurt(a, v, 50, from(a.heroes[1])); void mates; shoot(a, u, v); run(a, 0.6); expect(blightOf(a, v)).toBe(1); expect(relicWord(a, v)).toBe('잠식 1'); infect(a, h, v, 8); expect(hurt(a, v, 50, from(a.heroes[1])) / base).toBeCloseTo(1, 5); infect(a, h, v, 5); expect(blightOf(a, v)).toBe(BLIGHT.max);
    v.hp = v.stats.maxHp; expect(hurt(a, v, 50, from(a.heroes[1])) / base).toBeCloseTo(1 + BLIGHT.taken, 5); run(a, BLIGHT.sec - 0.1); expect(blightOf(a, v)).toBe(BLIGHT.max); run(a, 0.2); expect(blightOf(a, v)).toBe(0);
    const w = a.b.units.find((x) => kindOf(a, x) === 'tower' && x.side === 'enemy')!; infect(a, h, w, 3); expect(blightOf(a, w)).toBe(0);
  });
  it('포자 수류탄: 터질 때 피해와 두 겹, 남은 포자는 1초마다 한 겹씩 네 번과 느려짐', () => {
    const { a, h, s } = duo('evan'), t = troop(a, s.x + 180, s.y); cast(a, h, 0, t.pos); run(a, NADE.late + NADE.fly - 0.05); expect(t.hp).toBe(90000); run(a, 0.1); const hp = t.hp; expect(hp).toBeLessThan(90000); expect(blightOf(a, t)).toBe(2); expect(t.slowFactor).toBeCloseTo(1 - NADE.slow, 5);
    run(a, NADE.sec + 0.1); expect(blightOf(a, t)).toBe(6); expect(t.hp).toBe(hp); run(a, 1.5); expect(blightOf(a, t)).toBe(6); expect(a.b.time < t.slowUntil).toBe(false);
  });
  it('엄호 사격: 1.2초에 여섯 발, 한 발에 적 하나, 영웅 먼저. 걸을 수 있다', () => {
    const { a, h, u, s, v } = duo('evan'), t = troop(a, s.x + 50, s.y), back = troop(a, s.x + 90, s.y + 120); v.pos = { x: s.x + 110, y: s.y }; v.stats.maxHp = v.hp = 90000; cast(a, h, 1, v.pos); h.move = { x: -1, y: 0 }; run(a, 0.1); expect(covering(a, h)).toBe(true); run(a, COVER_FIRE.sec);
    expect(blightOf(a, v)).toBe(COVER_AT.length); expect(blightOf(a, t)).toBe(0); expect(back.hp).toBe(90000); expect(s.x - u.pos.x).toBeGreaterThan(60); expect(covering(a, h)).toBe(false);
  });
  it('결정화 연쇄: 겹마다 피해, 절반이 곁으로 번진다. 쌓인 것이 없으면 안 다친다', () => {
    const { a, h, s } = duo('evan'), t = troop(a, s.x + 100, s.y), w = troop(a, s.x + 180, s.y), o = troop(a, s.x + 350, s.y - 120), far = troop(a, s.x + 480, s.y); infect(a, h, t, 3); infect(a, h, far, 5); cast(a, h, 2, s); run(a, CHAIN.late + 0.05); const three = 90000 - t.hp;
    expect(three).toBeGreaterThan(0); expect(w.hp).toBe(90000); expect(o.hp).toBe(90000); expect(far.hp).toBe(90000); expect(blightOf(a, t)).toBe(0); expect(blightOf(a, w)).toBe(2); expect(blightOf(a, o)).toBe(0); expect(blightOf(a, far)).toBe(5);
    t.hp = 90000; infect(a, h, t, 6); a.info.get(w.uid)!.blight = undefined; h.cds[2] = 0; cast(a, h, 2, s); run(a, CHAIN.late + 0.05); expect((90000 - t.hp) / three).toBeCloseTo(2, 1);
  });
  it('결정화 연쇄로 터지던 적이 다른 적까지 쓰러뜨려도 (잠든 적끼리 피해를 나눠 입을 때) 판이 멈추지 않는다', () => {
    const { a, h, s } = duo('evan', 'halvar', { teams: { player: ['evan', 'lethe', 'velo'], enemy: ['halvar', 'orr', 'velo'] } as never }), t = troop(a, s.x + 100, s.y), w = troop(a, s.x + 180, s.y); infect(a, h, t, 9); infect(a, h, w, 9);
    for (const e of [t, w]) { e.slowFactor = 0; e.slowUntil = a.b.time + 3; a.info.get(e.uid)!.sleep = { from: a.b.time, until: a.b.time + 3, by: 1, took: 0 }; } w.hp = 1; cast(a, h, 2, s); run(a, CHAIN.late + 0.2); expect(w.hp).toBeLessThanOrEqual(0); expect(t.hp).toBeLessThan(90000);
  });
  it('포자 폭풍의 기억: 6초 동안 따라다니며 열두 번, 폭풍 안에서 쓰러지면 겹이 모두 옮겨 간다', () => {
    const { a, h, u, s } = duo('evan'), t = troop(a, s.x + 100, s.y), x = troop(a, s.x + 100, s.y + 60, 'enemy', 90000), n = troop(a, s.x + 100, s.y + 170); cast(a, h, 3, s); run(a, SPORES.late - 0.05); expect(t.hp).toBe(90000); const l = hits(a, t, 6.6); expect(l.length).toBe(12); expect(blightOf(a, t)).toBe(BLIGHT.max);
    h.cds[3] = 0; for (const e of [t, n]) a.info.get(e.uid)!.blight = undefined; a.info.get(x.uid)!.blight = undefined; infect(a, h, x, 7); u.pos.x -= 60; cast(a, h, 3, s); run(a, SPORES.late + 0.02); a.info.get(t.uid)!.blight = undefined; kill(a, h, x); expect(blightOf(a, t)).toBeGreaterThanOrEqual(7); expect(blightOf(a, n)).toBeGreaterThanOrEqual(7); expect(a.relics.some((p) => p.kind === 'hop')).toBe(true);
    run(a, 7); const q = troop(a, s.x + 60, s.y), r = troop(a, s.x + 90, s.y); infect(a, h, q, 5); kill(a, h, q); expect(blightOf(a, r)).toBe(0);
  });
});

describe('그리트', () => {
  it('고철 줍기: 병사와 건물, 제 갑옷에서 떨어지고 주우면 체력 1.5%와 방어력 3, 다섯 겹까지 8초', () => {
    const { a, h, u, s, foe } = duo('grit'); u.stats.maxHp = 2000; u.hp = 600; const armor = heroArmor(h), t = troop(a, s.x + 70, s.y + 60, 'enemy', 50); kill(a, a.heroes[1], t); expect(scrapsOf(a, h).length).toBe(1); kill(a, a.heroes[1], troop(a, s.x + SCRAP.troop + 60, s.y, 'enemy', 50)); expect(scrapsOf(a, h).length).toBe(1);
    const c = scrapsOf(a, h)[0]; run(a, SCRAP.land + 0.05); u.pos = { ...c.pos }; const hp = u.hp, max = u.stats.maxHp; stepArena(a); expect(h.relic.plates).toBe(1); expect(u.hp).toBeGreaterThanOrEqual(hp + max * SCRAP.heal * 0.9); expect(heroArmor(h)).toBeCloseTo(armor + SCRAP.armor, 5); expect(relicWord(a, u)).toBe('고철 1');
    for (let i = 0; i < 7; i++) dropScrap(a, h, u.pos, u.pos); run(a, SCRAP.land + 0.1); expect(h.relic.plates).toBe(SCRAP.max); run(a, SCRAP.sec + 0.1); expect(h.relic.plates).toBe(0); expect(heroArmor(h)).toBeCloseTo(armor, 5);
    u.hp = u.stats.maxHp; for (let i = 0; i < 10; i++) hurt(a, u, 20, from(foe)); expect(scrapsOf(a, h).length).toBe(1);
  });
  it('컴퓨터: 적 영웅과 맞붙은 동안에는 주먹이 닿지 않게 되는 고철을 주우러 가지 않는다', () => {
    const { a, h, u, s, v } = duo('grit'); u.hp = u.stats.maxHp * 0.5; dropScrap(a, h, { x: s.x - 140, y: s.y }, s); run(a, SCRAP.land + 0.05); const go = () => { h.move = { x: 0, y: 0 }; rummage(a, h, u); return h.move.x; };
    expect(go()).toBeLessThan(-0.9); h.attack = true; h.focus = v.uid; expect(go()).toBe(0); a.scraps = []; dropScrap(a, h, { x: s.x + 20, y: s.y + 55 }, s); a.scraps[0].at = -9; h.move = { x: 0, y: 0 }; rummage(a, h, u); expect(h.move.y).toBeGreaterThan(0.5);
  });
  it('땅의 고철은 열두 개까지, 14초 뒤 사라지고, 무너진 건물은 셋을 남긴다', () => {
    const { a, h, u, s } = duo('grit'); for (let i = 0; i < 20; i++) dropScrap(a, h, { x: s.x + 200, y: s.y }, s); run(a, 0.05); expect(scrapsOf(a, h).filter((c) => a.b.time < c.until).length).toBe(SCRAP.lay); run(a, SCRAP.keep + 1); expect(a.scraps.length).toBe(0);
    const w = a.b.units.find((x) => kindOf(a, x) === 'tower' && x.side === 'enemy')!; u.pos = openSpot({ x: w.pos.x - 200, y: w.pos.y }, w.pos); for (const x of a.b.units) if (kindOf(a, x) === 'tower' && x.side === 'enemy' && scrapsOf(a, h).length === 0) { u.pos = { x: x.pos.x - 200, y: x.pos.y }; let n = 0; while (x.hp > 0 && n++ < 50) hurt(a, x, 1e7, from(h)); } expect(scrapsOf(a, h).length).toBe(SCRAP.pile);
  });
  it('고철 포격: 다섯 번 떨어지고 자리마다 고철이 남는다', () => {
    const { a, h, s } = duo('grit'), t = troop(a, s.x + 220, s.y), out = troop(a, s.x + 220, s.y + 200); cast(a, h, 0, t.pos); run(a, JUNK.late + JUNK.fly - 0.05); expect(t.hp).toBe(90000); run(a, JUNK.every * 4 + 0.15); expect(t.hp).toBeLessThan(90000); expect(out.hp).toBe(90000); expect(scrapsOf(a, h).length).toBe(5);
  });
  it('고철 폭풍: 두 번 치고, 첫 바퀴에 맞은 적은 둘째 바퀴까지 곁으로 끌려오며 느려진다', () => {
    const { a, h, s } = duo('grit'), t = troop(a, s.x + 160, s.y), out = troop(a, s.x + 160, s.y + 160), x = t.pos.x, y = out.pos.y; cast(a, h, 1, s); const l = hits(a, t, SPINNING.at[0] + 0.1); expect(l.length).toBe(1);
    const mid = x - t.pos.x; expect(mid).toBeGreaterThan(3); expect(mid).toBeLessThan(SPINNING.pull * 0.6); // 한꺼번에 튀지 않고 스르르 끌려온다
    l.push(...hits(a, t, 0.9)); expect(l.length).toBe(2); expect(l[1] - l[0]).toBeCloseTo(SPINNING.at[1] - SPINNING.at[0], 1); expect(Math.abs(x - t.pos.x - SPINNING.pull)).toBeLessThan(6); expect(t.slowFactor).toBeCloseTo(1 - SPINNING.slow, 5); expect(out.hp).toBe(90000); expect(out.pos.y).toBe(y);
    expect(HEROES.grit.skills[1].desc).toContain(`${SPINNING.pull}만큼`); expect(HEROES.grit.skills[1].desc).toContain(`${SPINNING.slowFor}초 동안 ${Math.round(SPINNING.slow * 100)}%`);
  });
  it('고철 폭풍: 곁의 적은 몸에 겹치지 않고, 괴수와 건물은 끌려오지 않으며, 쓰러지면 멎는다', () => {
    const { a, h, u, s, v, foe } = duo('grit'), w = a.b.units.find((x) => kindOf(a, x) === 'tower' && x.side === 'enemy')!, big = troop(a, s.x - 120, s.y); a.info.get(big.uid)!.kind = 'beast'; stun(a, big, 5); v.pos = { x: s.x + 80, y: s.y }; w.pos = { x: s.x, y: s.y - 150 }; const b0 = { ...big.pos }, w0 = { ...w.pos };
    cast(a, h, 1, s); run(a, 1.1); expect(dist(v.pos, u.pos)).toBeGreaterThan(SPINNING.rest - 8); expect(dist(v.pos, u.pos)).toBeLessThan(SPINNING.rest + 12); expect(big.hp).toBeLessThan(90000); expect(dist(big.pos, b0)).toBeLessThan(3); expect(dist(w.pos, w0)).toBeLessThan(1);
    const o = duo('grit'), t = troop(o.a, o.s.x + 160, o.s.y); cast(o.a, o.h, 1, o.s); run(o.a, SPINNING.at[0] + 0.05); kill(o.a, o.foe, o.u); const x = t.pos.x, hp = t.hp; run(o.a, 0.8); expect(Math.abs(t.pos.x - x)).toBeLessThan(3); expect(t.hp).toBe(hp); void foe;
  });
  it('컴퓨터: 고철 폭풍은 끌려올 거리의 적에게 쓰고, 달아날 때 떨어져 있는 적을 불러들이지 않는다', () => {
    const go = (gap: number, hp: number) => { const { a, h, u, s, v, mates } = duo('grit'); void mates; h.cds = [99, 0, 99, 99]; v.pos = { x: s.x + gap, y: s.y }; v.stats.maxHp = v.hp = 9000; u.stats.maxHp = 9000; u.hp = 9000 * hp; h.ai = true; let used = false; for (let i = 0; i < 30 && !used; i++) { v.pos = { x: u.pos.x + gap, y: u.pos.y }; stepArena(a); used = h.cds[1] > 1; } return used; };
    expect(go(130, 1)).toBe(true); expect(go(130, 0.08)).toBe(false);
  });
  it('재조립: 고철을 모두 끌어모아 하나마다 15% 두꺼운 보호막, 끝나거나 깨지면 터진다', () => {
    const { a, h, u, s, v, foe } = duo('grit'), t = troop(a, s.x + 100, s.y + 20); v.pos.x = s.x + 900; for (let i = 0; i < 4; i++) dropScrap(a, h, { x: s.x + 200, y: s.y + i * 5 }, s); dropScrap(a, h, { x: s.x + 330, y: s.y }, s); cast(a, h, 2, s); run(a, REBUILD.late + 0.05); const c = cocoonOf(a, u)!; expect(h.relic.plates).toBe(4);
    const more = c.max; expect(t.hp).toBe(90000); run(a, REBUILD.sec); expect(cocoonOf(a, u)).toBeFalsy(); expect(t.hp).toBeLessThan(90000); const hp = t.hp; run(a, 0.5); expect(t.hp).toBe(hp); a.scraps = []; h.cds[2] = 0; cast(a, h, 2, s); run(a, REBUILD.late + 0.05); expect(more / cocoonOf(a, u)!.max).toBeCloseTo(1 + 4 * REBUILD.each, 5);
    u.stats.maxHp = u.hp = 90000; hurt(a, u, 3000, from(foe)); run(a, 0.1); expect(cocoonOf(a, u)).toBeFalsy(); expect(t.hp).toBeLessThan(hp);
  });
  it('고철 거인: 일어서며 피해와 1초 기절, 12초 동안 둘레까지 내리찍는다', () => {
    const { a, h, s, v } = duo('grit'); v.stats.maxHp = v.hp = 90000; v.pos = { x: s.x + 180, y: s.y }; const t = troop(a, s.x + 220, s.y + 30); cast(a, h, 3, v.pos); run(a, TITAN.late + TITAN.rise - 0.1); expect(v.hp).toBe(90000); expect(raisedOf(a, h).length).toBe(1); run(a, 0.2); expect(v.hp).toBeLessThan(90000); expect(stunned(a, v)).toBe(true); run(a, TITAN.stun * fxOf(h, 3)); expect(stunned(a, v)).toBe(false);
    const l = hits(a, t, 6); expect(l.length).toBeGreaterThan(2); expect(l[1] - l[0]).toBeGreaterThan(TITAN.cd - 0.2); h.cds[3] = 0; cast(a, h, 3, s); run(a, 2); expect(raisedOf(a, h).length).toBe(1); run(a, TITAN.sec + 0.2); expect(raisedOf(a, h).length).toBe(0);
  });
  it('쓰러지면 고철과 거인이 사라지고, 거인을 부숴도 골드가 없다', () => {
    const { a, h, u, s, foe, v } = duo('grit'); cast(a, h, 3, s); dropScrap(a, h, { x: s.x + 200, y: s.y }, s); run(a, 2); const g = raisedOf(a, h)[0], gold = foe.gold; kill(a, foe, g); expect(foe.gold).toBe(gold); h.cds[3] = 0; cast(a, h, 3, s); run(a, 2); void v; kill(a, foe, u); run(a, 0.1); expect(raisedOf(a, h).length).toBe(0); expect(scrapsOf(a, h).filter((c) => a.b.time < c.until).length).toBe(0);
  });
});

describe('공통', () => {
  it('새 스킬마다 소리가 있다', () => { for (const k of NEW) for (const s of HEROES[k].skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy(); });
  it('연습 판을 되돌리면 모두 사라진다', () => {
    const { a, h, v, s } = duo('evan', 'halvar', { practice: true } as never); infect(a, h, v, 6); cast(a, h, 3, s); run(a, 1); toDummies(a); run(a, 0.1); expect(a.heroes.every((o) => { const x = bodyOf(a, o); return !x || blightOf(a, x) === 0; })).toBe(true); expect(a.relics.every((p) => p.gone || a.b.time >= p.until)).toBe(true);
  });
  it('세 전장과 모든 규칙에서 컴퓨터끼리 스킬 넷을 모두 쓴다', () => {
    const used = new Set<string>(), M = [...MAP_IDS], jobs = [...M.map((m) => [m, 'std'] as const), ...RULE_KEYS.filter((r) => r !== 'std').map((r) => ['horizon', r] as const)]; expect(CAMPS.length).toBeGreaterThan(0);
    jobs.forEach(([map, rule], i) => { const a = createArena({ hero: 'echo', seed: 40 + i, auto: true, map, rule, teams: { player: ['echo', 'grit', 'evan'], enemy: ['evan', 'echo', 'grit'] } as never }); const cd = a.heroes.map((h) => [...h.cds]); while (!a.winner && a.b.time < 330) { stepArena(a); for (const h of a.heroes) { h.cds.forEach((c, k) => { if (c > cd[h.id][k] + 0.5) used.add(h.def.skills[k].id); cd[h.id][k] = c; }); expect(h.relic.souls).toBeLessThanOrEqual(SOUL.max); } } expect(a.b.units.every((u) => Number.isFinite(u.pos.x) && Number.isFinite(u.hp))).toBe(true); expect(dist(a.b.units[0].pos, a.b.units[0].pos)).toBe(0); });
    for (const k of NEW) for (const s of HEROES[k].skills) expect(used.has(s.id), s.id).toBe(true);
  }, 240000);
});
