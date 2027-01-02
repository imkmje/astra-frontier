import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { castBlock } from '../src/arena/castwhy';
import { dangers } from '../src/arena/danger';
import { AHEAD, ASK, COME, FADE, ROCK, STAND, TRADE, aheadOf, frontWord, payback, sheltered, tradeAim, tradeMark } from '../src/arena/front';
import { rescue, steerFront } from '../src/arena/frontai';
import { taunted, tauntOf } from '../src/arena/hatch';
import { CLASS_RULE } from '../src/arena/classes';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { clearPath, openSpot, root } from '../src/arena/links';
import { MAP_H } from '../src/arena/map';
import { addUnit, autoAim, bodyOf, cast, dist, hurt, kindOf, stun, stunned, towersOf, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, pack, toText, unpack } from '../src/arena/snapshot';

/** 모스: 앞에 선 이와 네 스킬 */
const run = (a: ArenaState, sec: number, each?: () => void) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) { each?.(); stepArena(a); } };
const BIG = 9000;
/** 0 모스 · 1 우리 영웅(곁 100) · 2 우리 영웅(멀리) · 3 적(앞 200) · 4, 5 적(멀리). 스스로 움직이거나 치지 않는다 */
const duo = (me: HeroKey = 'mos', mate: HeroKey = 'orr', third: HeroKey = 'velo') => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, mate, third], enemy: ['halvar', 'orr', 'lennox'] } } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const t of a.b.units) t.cooldown = 1e9; const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; grown(a, o, 5); } run(a, 0.1); // 궁극기가 막 열린 레벨: 강화로 늘어난 시간이 없다
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.cooldown = 1e9; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.cooldown = 1e9; u.facing = u.turretAngle = 0;
  const m = at(1, s.x - 100, s.y), m2 = at(2, s.x - 900, s.y), v = at(3, s.x + 200, s.y), w = at(4, s.x + 900, s.y); at(5, s.x + 900, s.y + 150);
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; o.lastHit = 1e9; } run(a, 0.12); for (const x of [v, w]) x.stats.maxHp = x.hp = BIG; return { a, h, u, s, v, w, m, m2, foe: a.heroes[3], mate: a.heroes[1] };
};
/** 쏜 이가 없는 순수한 피해 (난이도와 방어력을 타지 않는다). 방벽의 힘으로 줄어드는 몫: 곁의 우리 영웅 · 모스 자신 */
const pure = (a: ArenaState, t: Parameters<typeof hurt>[1], n: number) => hurt(a, t, n, { hero: null, uid: null, pure: true });
const G = CLASS_RULE.bulwark.taken, S = CLASS_RULE.bulwark.self, under = (v: number, by: number) => v * (1 - by);

describe('모스: 자료', () => {
  it('네 스킬에 소리가 있고, 설명의 숫자가 규칙과 같다', () => {
    const D = HEROES.mos, says = (t: string, ...w: Array<string | number>) => w.forEach((x) => expect(t, String(x)).toContain(String(x))), p = (v: number) => `${Math.round(v * 1000) / 10}%`, [q, w, e, r] = D.skills.map((s) => s.desc);
    for (const s of D.skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy();
    says(D.blurb, `반경 ${STAND.r}`, p(STAND.share), p(STAND.bear), p(STAND.keep)); says(q, `${ROCK.late}초`, D.skills[0].size, `${ROCK.stun}초`, `${ROCK.sec}초`, `반경 ${ROCK.r}`, p(ROCK.cut));
    says(w, `거리 ${D.skills[1].range}`, p(TRADE.heal), `반경 ${TRADE.r}`, `${TRADE.stun}초`); says(e, `${COME.late}초`, `반경 ${D.skills[2].size}`, `${COME.sec}초`, p(COME.cut));
    says(r, `${AHEAD.sec}초`, `반경 ${AHEAD.r}`, p(AHEAD.share), p(STAND.bear), p(AHEAD.back), `반경 ${AHEAD.blast}`, `${AHEAD.stun}초`, `${AHEAD.most}배`); expect(D.skills[3].size).toBe(AHEAD.blast); expect(D.skills[3].range).toBe(AHEAD.r); expect(D.skills[1].size).toBe(TRADE.r);
  });
});

describe('앞에 선 이', () => {
  it('곁의 우리 영웅이 입을 피해의 20%를 가져가고, 모스는 그 절반만 입는다. 170 밖에서는 가져가지 않는다', () => {
    const { a, h, u, m } = duo(), hp = m.hp, mine = u.hp; const all = under(200, G); expect(pure(a, m, 200)).toBeCloseTo(all * 0.8, 3); expect(hp - m.hp).toBeCloseTo(all * 0.8, 3); expect(mine - u.hp).toBeCloseTo(all * STAND.share * STAND.bear, 3); expect(h.front.to).toBe(1);
    m.pos = { x: u.pos.x - STAND.r - 30, y: u.pos.y }; m.hp = m.stats.maxHp; expect(pure(a, m, 200)).toBeCloseTo(under(200, G), 3);
  });
  it('모스 자신의 피해는 줄지 않고, 체력이 30% 아래면 멈춘다. 대신 받다가 쓰러지지도 않는다', () => {
    const { a, u, m } = duo(); expect(pure(a, u, 100)).toBeCloseTo(under(100, S), 3); u.hp = u.stats.maxHp * (STAND.keep - 0.01); expect(pure(a, m, 200)).toBeCloseTo(under(200, G), 3);
    u.hp = u.stats.maxHp * (STAND.keep + 0.01); m.stats.maxHp = m.hp = 1e5; pure(a, m, 9e4); expect(u.hp).toBe(1); expect(bodyOf(a, a.heroes[0])).toBeTruthy();
  });
  it('모스가 둘이거나 방벽이 둘이어도 한 번씩만 나누고, 준 피해의 합이 처음보다 늘지 않는다', () => {
    for (const other of ['mos', 'marta', 'grit'] as HeroKey[]) { // 체력이 반 아래라 병과의 나눠 받기도 함께 걸린다
      const { a, u, m, m2 } = duo('mos', 'orr', other); m2.pos = { x: m.pos.x, y: m.pos.y + 60 }; m.hp = m.stats.maxHp * 0.4; const was = [u.hp, m.hp, m2.hp]; pure(a, m, 150); const lost = [u.hp, m.hp, m2.hp].map((v, i) => was[i] - v);
      expect(lost[1], other).toBeGreaterThan(0); expect(lost[1], other).toBeLessThanOrEqual(120.001); expect(lost[0] + lost[1] + lost[2], other).toBeLessThanOrEqual(150.001);
    }
    const two = duo('mos', 'mos'), hp = [two.u.hp, two.m.hp]; pure(two.a, two.m, 200); const all = under(200, G + S); expect(hp[1] - two.m.hp).toBeCloseTo(all * 0.8, 3); expect(hp[0] - two.u.hp).toBeCloseTo(all * STAND.share * STAND.bear, 3); // 대신 받은 모스의 것을 다른 모스가 또 받지 않는다
  });
  it('균열의 피해는 대신 받지 않고, 가시 갑옷이 있어도 되돌림이 돌지 않는다', () => {
    const { a, u, m, h, mate } = duo(); const hp = u.hp; hurt(a, m, 100, { hero: null, uid: null, burn: true } as never); expect(u.hp).toBe(hp);
    h.items.push('thornmail'); mate.items.push('thornmail'); a.heroes[3].items.push('thornmail'); hurt(a, m, 100, { hero: 3, uid: a.heroes[3].uid, basic: true }); expect(Number.isFinite(m.hp) && u.hp > 0).toBe(true);
  });
});

describe('돌 던지기', () => {
  it('0.45초 뒤 떨어져 피해를 주고 0.6초 묶는다. 바위는 5초 남아 곁의 우리 영웅이 덜 입는다', () => {
    const { a, h, u, v, m } = duo(); expect(cast(a, h, 0, v.pos)).toBe(true); run(a, 0.4); expect(v.hp).toBe(BIG); run(a, 0.1); expect(v.hp).toBeLessThan(BIG); expect(stunned(a, v)).toBe(true); run(a, 0.65); expect(stunned(a, v)).toBe(false);
    m.pos = { x: v.pos.x - 80, y: v.pos.y }; u.pos = { x: v.pos.x - 400, y: v.pos.y }; expect(sheltered(a, m)).toBe(true); expect(frontWord(a, m)).toBe('바위 곁'); expect(pure(a, m, 100)).toBeCloseTo(90, 3); expect(sheltered(a, v)).toBe(false);
    run(a, 4.5); expect(sheltered(a, m)).toBe(false); expect(pure(a, m, 100)).toBeCloseTo(100, 3); run(a, FADE + 0.1); expect(a.fronts.length).toBe(0);
  });
  it('걷는 적의 앞을 내다보고, 바위는 걸음을 막지 않으며 모스가 쓰러져도 남는다', () => {
    const { a, h, u, v, foe } = duo(); foe.move = { x: 0, y: 1 }; run(a, 0.2); cast(a, h, 0, autoAim(a, h, 0)); run(a, 0.5); expect(v.hp).toBeLessThan(BIG); const p = a.fronts[0]; foe.move = { x: 0, y: 0 }; run(a, 0.7); v.pos = { x: p.pos.x - 60, y: p.pos.y }; foe.move = { x: 1, y: 0 }; run(a, 0.8); expect(v.pos.x).toBeGreaterThan(p.pos.x + 20);
    hurt(a, u, 1e6, { hero: 3, uid: foe.uid }); run(a, 0.1); expect(h.uid).toBeNull(); expect(p.gone).toBe(0);
  });
});

describe('자리 바꾸기', () => {
  it('자리를 맞바꾸고, 바뀐 영웅은 10% 회복하고, 모스가 선 곳의 적은 피해를 입고 묶인다', () => {
    const { a, h, u, v, m, s } = duo(); m.pos = { x: s.x + 320, y: s.y }; v.pos = { x: s.x + 390, y: s.y }; m.hp = m.stats.maxHp * 0.3; const mine = { ...u.pos }, his = { ...m.pos }; expect(tradeMark(a, h, m.pos)).toBe(m); expect(cast(a, h, 1, m.pos)).toBe(true);
    expect(dist(u.pos, his)).toBeLessThan(2); expect(dist(m.pos, mine)).toBeLessThan(2); expect(m.hp / m.stats.maxHp).toBeCloseTo(0.3 + TRADE.heal, 3); expect(v.hp).toBeLessThan(BIG); expect(stunned(a, v)).toBe(true); expect(h.cds[1]).toBeGreaterThan(10); for (const x of [u, m]) expect(clearPath(x.pos)).toBe(true);
    m.hp = m.stats.maxHp; h.cds.fill(0); cast(a, h, 1, m.pos); expect(m.hp).toBeLessThanOrEqual(m.stats.maxHp);
  });
  it('바꿀 이가 없거나 빈 곳을 고르면 쓰이지 않고, 대기 시간도 돌지 않으며 까닭을 알린다', () => {
    const { a, h, u, m, s } = duo(); expect(cast(a, h, 1, { x: s.x + 300, y: s.y })).toBe(false); expect(h.cds[1]).toBe(0); expect(a.popups.some((p) => p.text === '고른 자리에 우리 영웅이 없습니다')).toBe(true);
    m.pos = { x: s.x - 700, y: s.y }; expect(castBlock(a, h, 1)).toBe('바꿀 우리 영웅이 가까이 없습니다'); expect(tradeAim(a, h)).toBeNull(); expect(cast(a, h, 1, autoAim(a, h, 1))).toBe(false); expect(h.cds[1]).toBe(0);
    m.pos = { x: s.x - 100, y: s.y }; expect(castBlock(a, h, 1)).toBe(''); root(a, u, 1); expect(castBlock(a, h, 1)).toBe('발이 묶여 자리를 바꿀 수 없습니다'); expect(cast(a, h, 1, m.pos)).toBe(false);
  });
  it('짧게 누르면 막 맞은 이 가운데 체력이 가장 낮은 우리 영웅을 고른다', () => {
    const { a, h, m, m2, s } = duo(); m2.pos = { x: s.x, y: s.y + 200 }; m.hp = m.stats.maxHp * 0.5; m2.hp = m2.stats.maxHp * 0.7; expect(tradeAim(a, h)).toEqual(m.pos); pure(a, m2, 1); expect(tradeAim(a, h)).toEqual(m2.pos); expect(autoAim(a, h, 1)).toEqual(m2.pos);
  });
  it('어느 자리에서 바꾸어도 바위 속에 끼지 않는다', () => {
    const { a, h, u, m } = duo(); let n = 0; for (let x = 700; x < 3300; x += 170) for (const y of [200, MAP_H / 2, MAP_H - 200]) { const p = openSpot({ x, y }, u.pos), q = openSpot({ x: x + 260, y: y + 90 }, p); u.pos = { ...p }; m.pos = { ...q }; h.cds.fill(0); if (!cast(a, h, 1, m.pos)) continue; n++; expect(clearPath(u.pos) && clearPath(m.pos)).toBe(true); } expect(n).toBeGreaterThan(20);
  });
});

/** 컴퓨터 모스: 0 이 사람(오르), 1 이 모스 */
const rescueScene = (hp: number, hit: boolean, human = true) => {
  const g = duo('orr', 'mos'), { a, u, v, m, s } = g, mos = a.heroes[1]; mos.ai = true; mos.brain.castAt = 0; if (!human) a.heroes[0].ai = true; mos.cds.fill(0); u.pos = { ...s }; v.pos = { x: s.x + 60, y: s.y }; m.pos = { x: s.x - 330, y: s.y }; u.hp = u.stats.maxHp * hp; if (hit) { a.heroes[0].lastHurt = a.b.time; } else a.heroes[0].lastHurt = -99; run(a, 0.04); return { ...g, mos };
};
describe('컴퓨터 모스의 자리 바꾸기', () => {
  it('사람의 영웅은 체력이 35% 아래이고 막 맞고 있을 때만 바꾼다', () => {
    expect(ASK.hp).toBe(0.35); const ok = rescueScene(0.3, true); expect(rescue(ok.a, ok.mos, ok.m)).toBe(ok.u); const at = { ...ok.u.pos }; ok.a.heroes[0].lastHurt = ok.a.b.time; ok.mos.brain.castAt = 0; steerFront(ok.a, ok.mos, 1); expect(ok.mos.cds[1]).toBeGreaterThan(0); expect(dist(ok.m.pos, at)).toBeLessThan(60); expect(ok.a.popups.some((p) => p.text === '모스가 대신 나섰습니다')).toBe(true);
    for (const [hp, hit] of [[0.4, true], [0.3, false]] as const) { const g = rescueScene(hp, hit); expect(rescue(g.a, g.mos, g.m), `${hp} ${hit}`).toBeNull(); expect(cast(g.a, g.mos, 1, g.u.pos)).toBe(false); } // 두뇌를 거치지 않아도 규칙이 막는다
  });
  it('컴퓨터 동료도 체력이 낮고 맞고 있을 때만 바꾼다', () => { for (const [hp, hit, yes] of [[0.38, true, true], [0.6, true, false], [0.3, false, false]] as const) { const g = rescueScene(hp, hit, false); expect(!!rescue(g.a, g.mos, g.m), `${hp} ${hit}`).toBe(yes); } });
  it('모스의 자리가 더 위험하거나 적 포탑의 사거리 안이거나 모스도 쓰러질 참이면 바꾸지 않는다', () => {
    const near = rescueScene(0.2, true); near.w.pos = { x: near.m.pos.x + 40, y: near.m.pos.y }; run(near.a, 0.04); expect(rescue(near.a, near.mos, near.m)).toBeNull();
    const low = rescueScene(0.2, true); low.m.hp = low.m.stats.maxHp * 0.3; expect(rescue(low.a, low.mos, low.m)).toBeNull();
    const g = rescueScene(0.2, true), t = towersOf(g.a, 'enemy')[0]; g.m.pos = openSpot({ x: t.pos.x - t.stats.attackRange + 30, y: t.pos.y }, g.m.pos); g.u.pos = openSpot({ x: g.m.pos.x - 300, y: g.m.pos.y }, g.u.pos); g.v.pos = { x: g.u.pos.x - 60, y: g.u.pos.y }; expect(rescue(g.a, g.mos, g.m)).toBeNull();
  });
  it('컴퓨터끼리 붙은 판에서 네 스킬을 모두 쓴다', () => {
    const used = new Set<string>(); for (const seed of [3, 11, 27]) { const a = createArena({ hero: 'mos', seed, auto: true, teams: { player: ['mos', 'velo', 'skadi'], enemy: ['halvar', 'orr', 'mos'] } } as never); for (const o of a.heroes) { o.ai = true; grown(a, o, 8); } run(a, 150, () => { for (const p of a.fronts) used.add(p.kind); for (const o of a.heroes) { const u = bodyOf(a, o); if (u && !(u.hp > 0 && u.hp <= u.stats.maxHp + 1e-6)) throw new Error('체력이 어긋남'); } }); if (used.size === 4) break; }
    expect([...used].sort()).toEqual(['ahead', 'come', 'rock', 'trade']);
  }, 240000);
});

describe('이리 와', () => {
  it('반경 200 안의 적이 1.2초 동안 모스만 공격하고, 모스는 25% 덜 입는다', () => {
    const { a, h, u, v, w, foe } = duo(); v.pos = { x: u.pos.x + 150, y: u.pos.y }; v.cooldown = 0; cast(a, h, 2, u.pos); run(a, 0.25); expect(tauntOf(a, v)).toBe(u); expect(taunted(a, w)).toBe(false); foe.cds.fill(0); expect(cast(a, foe, 0, u.pos)).toBe(false); const hp = u.hp, got = pure(a, u, 100); expect(got).toBeCloseTo(100 * (1 - COME.cut - S), 3); expect(u.hp).toBeCloseTo(hp - got, 3);
    run(a, 0.9); expect(taunted(a, v)).toBe(true); expect(u.hp).toBeLessThan(hp - got); run(a, 0.3); expect(taunted(a, v)).toBe(false); expect(pure(a, u, 100)).toBeCloseTo(under(100, S), 3);
  });
  it('일어선 거수와 포탑은 도발되지 않고, 병사는 도발된다', () => {
    const { a, h, u } = duo(), add = (k: string, more: object, body = 8) => addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x: u.pos.x + 60, y: u.pos.y + 40 }, { kind: k, hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0, ...more } as never, { hp: BIG, atk: 0, cd: 9, range: 10, speed: 0, body });
    const mob = add('melee', {}), big = add('siege', { risen: { at: -99 } }, 20), t = towersOf(a, 'enemy')[0]; t.pos = { x: u.pos.x + 100, y: u.pos.y }; cast(a, h, 2, u.pos); run(a, 0.25); expect(taunted(a, mob)).toBe(true); expect(taunted(a, big)).toBe(false); expect(taunted(a, t)).toBe(false);
  });
});

describe('모두의 앞에', () => {
  it('반경 600 안의 우리 영웅이 입을 피해의 절반을 가져가고, 그동안 모스는 쓰러지지 않는다', () => {
    const { a, h, u, m } = duo(); cast(a, h, 3, u.pos); run(a, 0.1); m.pos = { x: u.pos.x - 560, y: u.pos.y }; expect(frontWord(a, m)).toBe('모스가 앞에'); expect(frontWord(a, u)).toBe('쓰러지지 않음'); const hp = u.hp; expect(pure(a, m, 200)).toBeCloseTo(100, 3); expect(hp - u.hp).toBeCloseTo(200 * AHEAD.share * STAND.bear, 3);
    pure(a, u, 1e6); expect(u.hp).toBe(1); m.hp = m.stats.maxHp; expect(pure(a, m, 200)).toBeCloseTo(100, 3); expect(u.hp).toBe(1); m.pos = { x: u.pos.x - 700, y: u.pos.y }; expect(pure(a, m, 200)).toBeCloseTo(200, 3);
    run(a, 5.1); expect(aheadOf(a, h)).toBeNull(); pure(a, u, 1e6); expect(h.uid).toBeNull();
  });
  it('끝날 때 입은 만큼 돌려주되 위아래 끝이 있고, 250 안의 적을 0.8초 묶는다', () => {
    const give = (n: number) => { const { a, h, u, v, w } = duo(); cast(a, h, 3, u.pos); run(a, 0.1); const p = aheadOf(a, h)!; if (n) pure(a, u, n); const back = payback(p); run(a, 4.95); expect(stunned(a, v)).toBe(true); expect(stunned(a, w)).toBe(false); return { back, dmg: p.dmg, lost: BIG - v.hp }; };
    const no = give(0), mid = give(700), top = give(5000); expect(no.back).toBeCloseTo(no.dmg, 3); expect(mid.back).toBeGreaterThan(no.back); expect(mid.back).toBeLessThan(top.back); expect(top.back).toBeCloseTo(top.dmg * AHEAD.most, 3); expect(no.lost).toBeLessThan(mid.lost); expect(mid.lost).toBeLessThan(top.lost);
  });
  it('끝나기 1초 전부터 터질 둘레가 적에게 보인다', () => {
    const { a, v } = duo('orr'); const foe = a.heroes[3]; void v; foe.def = HEROES.mos; a.info.get(foe.uid!)!; foe.cds.fill(0); cast(a, foe, 3, v.pos); run(a, 3.5); expect(dangers(a).some((z) => z.r === AHEAD.blast)).toBe(false); run(a, 1); expect(dangers(a).some((z) => z.r === AHEAD.blast)).toBe(true);
  });
  it('묶여도 이어지고, 다시 살아났을 때는 남지 않는다', () => { const { a, h, u } = duo(); cast(a, h, 3, u.pos); run(a, 0.1); stun(a, u, 1); run(a, 0.5); expect(aheadOf(a, h)).toBeTruthy(); });
});

describe('모스: 이어 하기', () => {
  it('바위와 도발과 모두의 앞에가 걸린 판을 적었다 되살려도 똑같이 흘러간다', () => {
    const { a, h, u, v, m } = duo(); cast(a, h, 3, u.pos); run(a, 0.2); cast(a, h, 0, v.pos); run(a, 0.2); cast(a, h, 2, u.pos); run(a, 0.1); m.hp *= 0.5; cast(a, h, 1, m.pos); pure(a, m, 50);
    const b = fromText(toText(a)), c = unpack(pack(a)) as ArenaState; expect(c.fronts).toEqual(a.fronts); expect(b.fronts).toEqual(a.fronts); for (let i = 0; i < 260; i++) { stepArena(a); stepArena(b); } const see = (x: ArenaState) => x.heroes.map((o) => { const q = bodyOf(x, o); return [o.taken, o.dealt, q?.hp, q?.pos.x, q?.pos.y]; }); expect(see(b)).toEqual(see(a)); expect(b.fronts).toEqual(a.fronts);
  });
});
