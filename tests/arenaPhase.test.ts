import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { CORE_POS } from '../src/arena/map';
import { BEYOND, FOLD, LAYER, MARCH, REFUGE, SIEGE, SLIP, TRAP, away, marching, sieged } from '../src/arena/phase';
import { marksOf, trapShown } from '../src/arena/phasefx';
import { addUnit, bodyOf, canCast, cast, guarded, heroArmor, heroAtk, hurt, kindOf, strike, stunned, type ArenaState } from '../src/arena/rules';
import { fxOf } from '../src/arena/grade';
import { createArena, stepArena } from '../src/arena/sim';

/** 야누·아이언클레드·미로 (0.26.0) */
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec; while (a.b.time < to && !a.winner) stepArena(a); };
const duo = (me: 'janu' | 'ironclad' | 'miro') => {
  const a = createArena({ hero: me, seed: 9, teams: { player: [me, 'velo', 'lennox'], enemy: ['halvar', 'bran', 'velo'] } }); run(a, 0.2);
  for (const h of a.heroes) { h.ai = false; h.move = { x: 0, y: 0 }; h.attack = false; } a.nextWave = 1e9;
  a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core', 'beast'].includes(kindOf(a, u)));
  const h = a.heroes[0]; grown(a, h); run(a, 0.1);
  const u = bodyOf(a, h)!; u.pos = { x: 1500, y: 900 }; h.past = [];
  const foes = a.heroes.slice(3), v = bodyOf(a, foes[0])!; v.pos = { x: 1600, y: 900 }; for (const [n, e] of foes.slice(1).entries()) bodyOf(a, e)!.pos = { x: 2400, y: 700 + n * 200 }; bodyOf(a, a.heroes[1])!.pos = { x: 1200, y: 600 }; bodyOf(a, a.heroes[2])!.pos = { x: 1200, y: 1200 };
  for (const e of a.heroes) if (e !== h) { e.cds = [99, 99, 99, 99]; bodyOf(a, e)!.cooldown = 99; } u.cooldown = 99; run(a, 0.2); u.cooldown = 0;
  return { a, h, u, foe: foes[0], v };
};
const from = (h: { id: number; uid: number | null }) => ({ hero: h.id, uid: h.uid });

describe('야누', () => {
  it('층을 바꾸면 사거리와 공격력·방어력이 바뀌고, 잃은 체력의 10%를 되찾으며, 둘레를 때린다', () => {
    const { a, h, u, v } = duo('janu'); expect(u.stats.attackRange).toBe(HEROES.janu.range);
    const atk = heroAtk(h), arm = heroArmor(h); u.hp = u.stats.maxHp / 2; v.pos = { x: u.pos.x + 60, y: u.pos.y }; const hp = v.hp;
    expect(cast(a, h, 1, u.pos)).toBe(true); expect(h.shade).toBe(true); expect(u.stats.attackRange).toBe(LAYER.range);
    expect(u.stats.attackDamage).toBeLessThan(atk); expect(a.info.get(u.uid)!.armor).toBe(arm - LAYER.armor); expect(u.hp / u.stats.maxHp).toBeCloseTo(0.55, 2); expect(v.hp).toBeLessThan(hp);
    h.cds[1] = 0; cast(a, h, 1, u.pos); expect(u.stats.attackRange).toBe(HEROES.janu.range); expect(u.stats.attackDamage).toBeCloseTo(atk, 5);
  });
  it('빛의 층은 휘두르고 그늘의 층은 쏜다', () => {
    const { a, h, u, v } = duo('janu'); v.pos = { x: u.pos.x + 80, y: u.pos.y }; expect(strike(a, u, v)).toBe(true); expect(a.swings.length).toBe(1); expect(a.b.projectiles.length).toBe(0);
    run(a, 0.5); cast(a, h, 1, u.pos); u.cooldown = 0; v.pos = { x: u.pos.x + 200, y: u.pos.y }; a.b.projectiles = []; expect(strike(a, u, v)).toBe(true); expect(a.b.projectiles.length).toBe(1); expect(a.swings.length).toBe(0);
  });
  it('피신하면 맞지도 때리지도 않지만 걸을 수 있고, 체력이 찬다', () => {
    const { a, h, u, foe, v } = duo('janu'); u.hp = u.stats.maxHp * 0.4; expect(cast(a, h, 2, u.pos)).toBe(true); expect(away(a, u)).toBe(true); expect(guarded(a, u)).toBe(true);
    expect(hurt(a, u, 500, from(foe))).toBe(0); v.pos = { x: u.pos.x + 60, y: u.pos.y }; expect(strike(a, u, v)).toBe(false); expect(canCast(a, h, 0)).toBe(false);
    const x = u.pos.x; h.move = { x: -1, y: 0 }; run(a, REFUGE.sec + 0.05); expect(u.pos.x).toBeLessThan(x - 80); expect(u.hp / u.stats.maxHp).toBeCloseTo(0.4 + REFUGE.heal, 1); expect(away(a, u)).toBe(false); expect(hurt(a, u, 50, from(foe))).toBeGreaterThan(0);
  });
  it('두 세계의 행군: 두 층의 이로움을 모두 얻고 평타가 한 번 더 때리며, 8초 뒤 끝난다', () => {
    const { a, h, u, v } = duo('janu'), atk = heroAtk(h); cast(a, h, 3, u.pos); expect(marching(a, h)).toBe(true); expect(u.stats.attackRange).toBe(LAYER.range); expect(u.stats.attackDamage).toBeGreaterThan(atk);
    u.cooldown = 0; v.pos = { x: u.pos.x + 90, y: u.pos.y }; expect(strike(a, u, v)).toBe(true); expect(a.swings.filter((s) => s.twin).length).toBe(1); const hp = v.hp; run(a, 0.6); expect(v.hp).toBeLessThan(hp - u.stats.attackDamage * 0.6);
    run(a, MARCH.sec * fxOf(h, 3)); expect(marching(a, h)).toBe(false); expect(u.stats.attackRange).toBe(HEROES.janu.range); expect(u.stats.attackDamage).toBeCloseTo(atk, 5);
  });
});

describe('아이언클레드', () => {
  it('공성 모드: 걷지 못하는 대신 멀리 세게 쏘고, 다시 누르거나 10초가 지나면 풀린다', () => {
    const { a, h, u } = duo('ironclad'), atk = heroAtk(h), r = HEROES.ironclad.range; cast(a, h, 1, u.pos); expect(sieged(a, h)).toBe(true);
    expect(u.stats.attackRange).toBeCloseTo(r * (1 + SIEGE.range)); expect(u.stats.attackDamage).toBeGreaterThan(atk * 1.1);
    const x = u.pos.x; h.move = { x: -1, y: 0 }; run(a, 1); expect(u.pos.x).toBeCloseTo(x, 0); run(a, 1.1); expect(cast(a, h, 1, u.pos)).toBe(true); expect(sieged(a, h)).toBe(false); expect(u.stats.attackRange).toBe(r); run(a, 0.5); expect(u.pos.x).toBeLessThan(x - 20);
    h.move = { x: 0, y: 0 }; h.cds[1] = 0; cast(a, h, 1, u.pos); run(a, SIEGE.sec + 0.1); expect(h.siegeUntil).toBe(0); expect(u.stats.attackDamage).toBeCloseTo(atk, 5);
  });
  it('공성 교리로 건물을 20% 더 아프게 때리고, 수리 장은 공성 모드를 풀지 않고 우리 편을 고친다', () => {
    const { a, h, u } = duo('ironclad'), t = a.b.units.find((q) => q.side === 'enemy' && kindOf(a, q) === 'tower' && !guarded(a, q))!;
    const hp = t.hp; hurt(a, t, 100, { ...from(h), basic: true }); const mine = hp - t.hp; h.def = { ...h.def, key: 'lennox' } as never; const h2 = t.hp; hurt(a, t, 100, { ...from(h), basic: true }); expect(mine / (h2 - t.hp)).toBeCloseTo(1 + SIEGE.doctrine, 2); h.def = HEROES.ironclad;
    cast(a, h, 1, u.pos); const m = bodyOf(a, a.heroes[1])!; m.pos = { x: u.pos.x - 60, y: u.pos.y }; m.hp = 200; cast(a, h, 2, u.pos); expect(m.hp).toBeGreaterThan(300); expect(sieged(a, h)).toBe(true);
  });
});

describe('미로', () => {
  it('덫은 셋까지. 밟은 적 영웅은 미로의 본진 쪽으로 굴러 나와 어지럽고, 병사는 밟아도 그대로다', () => {
    const { a, h, u, v } = duo('miro'); for (let k = 0; k < 5; k++) { h.cds[0] = 0; cast(a, h, 0, { x: u.pos.x + 40 + k * 10, y: u.pos.y - 200 }); run(a, 0.05); } expect(a.traps.length).toBe(TRAP.max);
    a.traps = []; h.cds[0] = 0; const at = { x: u.pos.x + 250, y: u.pos.y }; cast(a, h, 0, at); run(a, TRAP.arm + 0.1);
    const m = addUnit(a, 'ug_shield', 'enemy', 'enemyAI', at, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0 }, { hp: 300, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); run(a, 0.1); expect(a.traps.length).toBe(1); m.hp = 0;
    v.pos = { ...at }; const d = Math.hypot(at.x - CORE_POS.player.x, at.y - CORE_POS.player.y); run(a, 0.1);
    expect(a.traps.length).toBe(0); expect(d - Math.hypot(v.pos.x - CORE_POS.player.x, v.pos.y - CORE_POS.player.y)).toBeGreaterThan(TRAP.throw - 40); expect(stunned(a, v)).toBe(true);
  });
  it('되돌리기는 적 영웅을 2.5초 전 자리로 보낸다', () => {
    const { a, h, u, foe, v } = duo('miro'); v.pos = { x: u.pos.x + 500, y: u.pos.y }; foe.past = []; run(a, 2.6); v.pos = { x: u.pos.x + 150, y: u.pos.y }; cast(a, h, 1, v.pos); run(a, 0.5); expect(v.pos.x).toBeGreaterThan(u.pos.x + 400); expect(stunned(a, v)).toBe(true);
  });
  it('접힌 길은 3초 안에 다시 누르면 떠난 자리로 돌아오고, 안 누르면 제 쿨이 돈다', () => {
    const { a, h, u } = duo('miro'), at = { ...u.pos }; cast(a, h, 2, { x: at.x - 200, y: at.y }); expect(u.pos.x).toBeLessThan(at.x - 150); expect(canCast(a, h, 2)).toBe(false); run(a, FOLD.wait + 0.1); expect(cast(a, h, 2, u.pos)).toBe(true); expect(u.pos.x).toBeCloseTo(at.x, 0); expect(h.cds[2]).toBeGreaterThan(10);
    h.cds[2] = 0; cast(a, h, 2, { x: at.x - 200, y: at.y }); run(a, FOLD.sec + 0.1); expect(h.fold).toBe(null); expect(h.cds[2]).toBeGreaterThan(10);
  });
  it('접힌 저편: 갔다 오는 동안 아무도 못 건드리고, 돌아온 영웅은 크게 다친다', () => {
    const { a, h, foe, v } = duo('miro'); foe.items = []; v.hp = v.stats.maxHp; cast(a, h, 3, v.pos); run(a, BEYOND.late + 0.1); expect(away(a, v)).toBe(true); expect(hurt(a, v, 500, from(h))).toBe(0); const hp = v.hp; run(a, BEYOND.sec - 0.3); expect(v.hp).toBe(hp);
    run(a, 0.35); expect(away(a, v)).toBe(false); expect(hp - v.hp).toBeGreaterThan(v.stats.maxHp * BEYOND.share); expect(stunned(a, v)).toBe(true); const t = a.b.units.find((q) => kindOf(a, q) === 'tower')!; expect(a.info.get(t.uid)!.awayUntil).toBe(undefined);
  });
  it('틈새 걸음은 8초마다 적 영웅의 피해 한 번을 흘린다', () => {
    const { a, h, u, foe } = duo('miro'); h.slipAt = 0; expect(hurt(a, u, 100, from(foe))).toBe(0); expect(hurt(a, u, 100, from(foe))).toBeGreaterThan(0); run(a, SLIP + 0.1); expect(hurt(a, u, 100, from(foe))).toBe(0);
  });
});

it('땅의 표시: 우리 덫은 늘, 적 덫은 곁에서만 희미하게 보이고, 돌아올 자리·공성 사거리·저편의 문이 때맞춰 나타났다 사라진다', () => {
  const { a, h, u } = duo('miro'), keys = () => marksOf(a, 1).map((m) => m.key[0]).join('');
  cast(a, h, 0, { x: u.pos.x + 200, y: u.pos.y }); run(a, 1); expect(keys()).toContain('t');
  const t = a.traps[0]; t.side = 'enemy'; t.pos = { x: u.pos.x + 400, y: u.pos.y }; expect(trapShown(a, t)).toBe(0); expect(keys()).not.toContain('t'); t.pos = { x: u.pos.x + 60, y: u.pos.y }; expect(trapShown(a, t)).toBeGreaterThan(0.2); expect(trapShown(a, t)).toBeLessThan(0.6); a.traps = [];
  cast(a, h, 2, { x: u.pos.x - 150, y: u.pos.y }); expect(keys()).toContain('f'); run(a, FOLD.sec + 0.1); expect(keys()).not.toContain('f');
  const z = duo('ironclad'); cast(z.a, z.h, 1, z.u.pos); expect(marksOf(z.a, 1).find((m) => m.key[0] === 'r')!.r).toBeCloseTo(z.u.stats.attackRange); expect(marksOf(z.a, 1).every((m) => [m.r, m.glow, m.rim, m.fold, m.ring, m.box].every(Number.isFinite))).toBe(true);
  const y = duo('miro'); cast(y.a, y.h, 3, y.v.pos); run(y.a, BEYOND.late + 0.1); expect(marksOf(y.a, 1).some((m) => m.key === `b${y.v.uid}`)).toBe(true); run(y.a, BEYOND.sec); expect(marksOf(y.a, 1).some((m) => m.key[0] === 'b')).toBe(false);
});

it('컴퓨터도 세 영웅의 스킬을 모두 쓰고, 공성 모드에 갇혀 있지 않는다', () => {
  const used = new Set<string>(); let siege = 0, n = 0;
  for (const seed of [4, 5]) {
    const a = createArena({ hero: 'janu', seed, auto: true, teams: { player: ['janu', 'ironclad', 'miro'], enemy: ['miro', 'janu', 'ironclad'] } });
    while (a.b.time < 560 && !a.winner) { stepArena(a); for (const h of a.heroes) { const u = bodyOf(a, h); if (u?.cast && a.b.time - u.cast.at < 0.05) for (const [i, s] of h.def.skills.entries()) if (u.cast.id === (i === 3 ? 'ult' : s.icon)) used.add(s.id); if (h.def.key === 'ironclad' && u) { n++; if (sieged(a, h)) siege++; } } a.cues.length = 0; }
  }
  for (const k of ['janu', 'ironclad', 'miro'] as const) for (const s of HEROES[k].skills) expect(used.has(s.id), s.name).toBe(true);
  expect(siege / n).toBeGreaterThan(0.01); expect(siege / n).toBeLessThan(0.5);
}, 120000);
