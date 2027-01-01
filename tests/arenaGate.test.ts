import { existsSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BOONS, BOON_IDS, offerOf, type BoonId } from '../src/arena/boons';
import { GATES, GATE_COUNT, LAST_FALLS, RAMP, SIEGE_GROW, waveMul, type GateKind, type GatePlan } from '../src/arena/gate';
import { endGate, quitRun } from '../src/arena/gatekeep';
import { after, bestOf, choose, daySeed, dice, enter, loadRun, matesOf, newRun, planNow, plansOf, readRun, saveRun, startOf, today, type GateRun } from '../src/arena/gates';
import { HEROES, HERO_KEYS, type HeroKey } from '../src/arena/heroes';
import { doneIds, masteryOf, pointsOf } from '../src/arena/mastery';
import { Keeper, KEEP_EVERY, findRun, openRun } from '../src/arena/resume';
import { readArenaLogs } from '../src/arena/record';
import { bodyOf, cast, hurt, strike, towersOf, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';
import { lastDiary } from '../src/arena/diarytext';
import { diaryOf } from '../src/arena/GateRoom';
import { arenaTally, sanitizeArenaLog } from '../src/store/arenaRecords';

const run = (a: ArenaState, sec: number) => { for (let i = 0; i < sec * 30 && !a.winner; i++) stepArena(a); };
const plan = (kind: GateKind, o: Partial<GatePlan> = {}): GatePlan => ({ kind, map: 'horizon', foes: ['bran', 'ion', 'canon'], seed: 5, pick: 1, ...o });
const gate = (kind: GateKind, o: { boons?: BoonId[]; hero?: HeroKey; n?: number; auto?: boolean; pick?: number; map?: GatePlan['map'] } = {}): ArenaState => {
  const hero = o.hero ?? 'velo', p = plan(kind, { ...(o.pick !== undefined ? { pick: o.pick } : {}), ...(o.map ? { map: o.map } : {}) });
  return createArena({ hero, seed: 5, auto: o.auto, teams: { player: [hero, 'halvar', 'seraph'], enemy: p.foes }, gate: { run: 'x', n: o.n ?? 1, tries: 0, plan: p, boons: o.boons ?? [], kit: [] } });
};
/** 손으로 다루는 판: 아무도 스스로 움직이지 않는다 */
const still = (a: ArenaState) => { for (const h of a.heroes) h.ai = false; stepArena(a); return a; };
const down = (a: ArenaState, id: number, by = 0) => hurt(a, bodyOf(a, a.heroes[id])!, 1e6, { hero: by, uid: null });

function store() {
  const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, clear: () => m.clear(), key: () => null, length: 0 };
  vi.stubGlobal('localStorage', s); return s;
}
const field = (r: GateRun) => createArena({ hero: r.hero, seed: startOf(r).plan.seed, level: r.level, teams: { player: [r.hero, ...r.mates], enemy: planNow(r).foes }, gate: startOf(r) });
/** 관문 하나를 열어 그 자리에서 승패를 정한다 */
const settle = (win: boolean): GateRun => { const r = enter(loadRun()!); saveRun(r); const a = field(r); run(a, 1); a.winner = win ? 'player' : 'enemy'; new Keeper(a).settle(); return loadRun()!; };

describe('관문 뽑기', () => {
  it('어느 씨앗이든 다섯이 서로 다른 조건이고, 마지막은 결전이며, 같은 전장이 이어지지 않고 적이 겹치지 않는다', () => {
    const met = new Set<GateKind>();
    for (let s = 0; s < 300; s++) {
      const p = plansOf(s * 7919); p.forEach((x) => met.add(x.kind)); expect(p).toHaveLength(GATE_COUNT); expect(new Set(p.map((x) => x.kind)).size).toBe(GATE_COUNT); expect(p[4].kind).toBe('last');
      for (let i = 1; i < 5; i++) expect(p[i].map).not.toBe(p[i - 1].map);
      expect(new Set(p.flatMap((x) => x.foes)).size).toBe(15); for (const x of p) { expect(new Set(x.foes.map((k) => HEROES[k].cls)).size).toBe(3); expect(x.foes.some((k) => HEROES[k].hp >= 1050) && x.foes.some((k) => !HEROES[k].melee)).toBe(true); }
    }
    expect(met.size).toBe(Object.keys(GATES).length);
  });
  it('관문은 정해 둔 전장에서만 열린다. 전장이 늘어도 저절로 끼어들지 않는다', () => {
    for (let s = 0; s < 300; s++) for (const p of plansOf(s * 31)) expect(GATES[p.kind].maps).toContain(p.map);
    for (const g of Object.values(GATES)) expect(g.maps).toEqual(['horizon', 'sylvan', 'glacia', 'stellar', 'solis']); // 전장을 늘리면 모의전으로 어려움을 견주고 나서 고친다
  });
  it('오늘의 관문은 같은 날이면 같고 다른 날이면 다르다. 동료는 나와 겹치지 않는다', () => {
    const day = today(new Date(2026, 0, 5, 23, 59)); expect(day).toBe('2026-01-05'); expect(plansOf(daySeed(day))).toEqual(plansOf(daySeed('2026-01-05'))); expect(plansOf(daySeed(day))).not.toEqual(plansOf(daySeed('2026-01-06')));
    for (const h of HERO_KEYS) { const m = matesOf(3, h); expect(new Set([h, ...m]).size).toBe(3); expect(matesOf(3, h)).toEqual(m); expect(plansOf(3).some((p) => p.foes.some((k) => m.includes(k)))).toBe(false); }
  });
  it('축복은 모두 있는 아이콘을 쓰고, 어느 영웅이든 네 번 모두 셋씩 받는다. 가진 것과 쓸모없는 것은 나오지 않는다', () => {
    for (const b of BOON_IDS) expect(existsSync(`src/assets/icons/${BOONS[b].icon}.webp`), b).toBe(true);
    const r = dice(1), seen = new Set<BoonId>();
    for (const h of HERO_KEYS) for (let t = 0; t < 12; t++) { const own: BoonId[] = []; for (let n = 1; n < 5; n++) { const left: GateKind[] = n < 3 ? ['siege', 'last'] : ['last'], o = offerOf(h, own, left, r); expect(new Set(o).size, h).toBe(3); for (const b of o) { seen.add(b); expect(own).not.toContain(b); expect(BOONS[b].fit(h, left)).toBe(true); } own.push(o[0]); } }
    expect(seen.size).toBe(BOON_IDS.length);
  });
});

describe('관문의 조건', () => {
  it('시작부터 레벨과 골드가 있고, 뒤 관문일수록 적이 세다', () => {
    const a = gate('hunt'), z = gate('hunt', { n: 4 }); expect(a.heroes.every((h) => h.level === RAMP[0].level)).toBe(true); expect(z.heroes.every((h) => h.level === RAMP[3].level)).toBe(true); expect(a.heroes[0].gold).toBeGreaterThanOrEqual(RAMP[0].purse);
    expect(bodyOf(z, z.heroes[3])!.stats.maxHp).toBeGreaterThan(bodyOf(a, a.heroes[3])!.stats.maxHp);
  });
  it('먼저 쓰러뜨리기: 채우면 이기고, 적이 먼저 채우면 지고, 시간이 다 되어 같으면 진다', () => {
    for (const [by, foe, w] of [[0, 3, 'player'], [3, 0, 'enemy']] as const) { const a = still(gate('hunt')); for (let i = 0; i < GATES.hunt.need; i++) { while (!bodyOf(a, a.heroes[foe])) stepArena(a); a.heroes[foe].spareUntil = 0; down(a, foe, by); } stepArena(a); expect(a.winner).toBe(w); }
    const a = still(gate('hunt')); a.b.time = GATES.hunt.limit; stepArena(a); expect(a.winner).toBe('enemy');
  });
  it('포탑 무너뜨리기: 둘을 무너뜨리면 이기고 시간이 다 되면 진다', () => {
    const a = still(gate('siege')); for (const t of towersOf(a, 'enemy').sort((p, q) => p.pos.x - q.pos.x).slice(0, 2)) { expect(a.winner).toBeNull(); for (let i = 0; i < 90 && t.hp > 0; i++) hurt(a, t, 1e6, { hero: 0, uid: null }); stepArena(a); } expect(a.winner).toBe('player');
    const b = still(gate('siege')); b.b.time = GATES.siege.limit; stepArena(b); expect(b.winner).toBe('enemy');
  });
  it('포탑 무너뜨리기: 시간이 갈수록 우리 병사만 세진다', () => {
    const a = still(gate('siege')), at = (w: number) => { a.wave = w; return [waveMul(a, 'player'), waveMul(a, 'enemy')]; }; const [p, e] = at(SIEGE_GROW.from), [q, f] = at(SIEGE_GROW.from + 5); expect(at(1)[0]).toBe(p); expect(q / p).toBeCloseTo(1 + 5 * SIEGE_GROW.by); expect(f).toBe(e);
  });
  it('거수 사냥: 마지막 한 방을 넣은 편이 센다', () => {
    const a = still(gate('giant')); const kill = (side: number) => { run(a, 60); const g = a.b.units.find((u) => a.info.get(u.uid)?.kind === 'beast' && u.stats.maxHp > 4000)!; expect(g).toBeTruthy(); hurt(a, g, 1e6, { hero: side, uid: null }); stepArena(a); };
    kill(3); expect([a.gate!.us, a.gate!.them]).toEqual([0, 1]); kill(0); expect(a.gate!.us).toBe(1); expect(a.winner).toBeNull(); kill(1); expect(a.winner).toBe('player');
  });
  it('본진 지키기: 우리 병사는 없고 적 병사만 온다. 끝까지 버티면 이기고 본진이 무너지면 진다', () => {
    const a = still(gate('hold')); run(a, 20); const n = (s: string) => a.b.units.filter((u) => u.side === s && ['melee', 'ranged', 'siege'].includes(a.info.get(u.uid)?.kind ?? '')).length; expect(n('player')).toBe(0); expect(n('enemy')).toBeGreaterThan(0); expect(towersOf(a, 'enemy')).toHaveLength(0);
    a.b.time = GATES.hold.limit; stepArena(a); expect(a.winner).toBe('player');
    const b = still(gate('hold')); for (const t of towersOf(b, 'player')) t.hp = 0; stepArena(b); hurt(b, b.cores.player, 1e6, { hero: null, uid: null }); run(b, 1); expect(b.winner).toBe('enemy');
  });
  it('자리 차지하기: 우리만 있으면 차고, 둘 다 있으면 멈춘다', () => {
    const a = still(gate('zone')), at = a.gate!.pos!, put = (i: number, on: boolean) => { const u = bodyOf(a, a.heroes[i])!; u.pos = on ? { x: at.x + (i < 3 ? -40 : 40), y: at.y } : { x: i < 3 ? 300 : 3600, y: u.pos.y }; };
    put(0, true); run(a, 1); const one = a.gate!.us; expect(one).toBeGreaterThan(0.9); expect(a.gate!.held).toBe('player'); put(3, true); run(a, 1); expect(a.gate!.held).toBe('both'); expect(a.gate!.us).toBeLessThan(one + 0.1);
  });
  it('적장 잡기: 적장만 센다', () => {
    const a = still(gate('chief')), c = a.gate!.chief!; expect(c).toBe(4); const max = (i: number) => bodyOf(a, a.heroes[i])!.stats.maxHp / a.heroes[i].edge!.hp; expect(a.heroes[c].edge!.hp).toBeGreaterThan(a.heroes[3].edge!.hp); expect(max(c)).toBeGreaterThan(0);
    down(a, 3); stepArena(a); expect(a.gate!.us).toBe(0); down(a, c); stepArena(a); expect(a.gate!.us).toBe(1);
  });
  it('마지막 결전: 쓰러진 적은 돌아오지 않고, 셋을 쓰러뜨리면 이긴다. 우리가 여섯 번 쓰러지면 진다', () => {
    const a = still(gate('last', { n: 5 })); expect(towersOf(a, 'player')).toHaveLength(0); down(a, 3); run(a, 80); expect(bodyOf(a, a.heroes[3])).toBeFalsy(); down(a, 4); down(a, 5); stepArena(a); expect(a.winner).toBe('player');
    const b = still(gate('last', { n: 5 })); let n = 0; while (!b.winner && n < 20) { for (const i of [0, 1, 2]) if (bodyOf(b, b.heroes[i]) && !b.winner) { b.heroes[i].spareUntil = 0; down(b, i, 3); n++; stepArena(b); } stepArena(b); } expect(b.winner).toBe('enemy'); expect(n).toBe(LAST_FALLS);
  });
  it('컴퓨터가 조건에 맞게 움직인다: 자리에 모이고, 거수에게 가고, 본진 앞을 지킨다', () => {
    const z = gate('zone', { auto: true }); run(z, 40); expect(z.gate!.us + z.gate!.them).toBeGreaterThan(0);
    const g = gate('giant', { auto: true }); let near = 0; for (let i = 0; i < 100 && !g.winner; i++) { run(g, 1); const b = g.b.units.find((u) => g.info.get(u.uid)?.kind === 'beast' && u.stats.maxHp > 4000); if (b && g.heroes.some((h) => { const u = bodyOf(g, h); return h.side === 'player' && u && Math.hypot(u.pos.x - b.pos.x, u.pos.y - b.pos.y) < 500; })) near++; } expect(near).toBeGreaterThan(3);
    const h = gate('hold', { auto: true }); let far = 0, n = 0; for (let i = 0; i < 90; i++) { run(h, 1); for (const x of h.heroes) { const u = x.side === 'player' ? bodyOf(h, x) : null; if (u) { n++; if (u.pos.x > 2000) far++; } } } expect(far / n).toBeLessThan(0.1);
  }, 60000);
  it('마지막 결전: 동료가 하나씩 걸어 들어가지 않는다. 멀리 있는 동료를 기다렸다가 다 모이면 함께 간다', () => {
    for (const map of ['horizon', 'sylvan', 'glacia', 'stellar', 'solis'] as const) {
      const a = gate('last', { n: 5, map, auto: true }), at = (i: number) => bodyOf(a, a.heroes[i])!; for (const h of a.heroes) h.gold = 0; for (const i of [0, 2, 3, 4, 5]) a.heroes[i].ai = false;
      at(1).hp = at(1).stats.maxHp; run(a, 14); expect(at(1).pos.x, map).toBeGreaterThan(900); expect(at(1).pos.x, map).toBeLessThan(1400); // 둘이 아직 본진에 있다
      for (const i of [0, 2]) { at(i).pos = { x: at(1).pos.x - 60, y: at(1).pos.y + (i - 1) * 60 }; } run(a, 6); expect(at(1).pos.x, map).toBeGreaterThan(1450);
    }
  }, 60000);
  it('본진 지키기: 한 번에 몰려오는 병사의 힘은 길이 몇이든 비슷하다', () => {
    const all = (['horizon', 'sylvan', 'glacia', 'stellar', 'solis'] as const).map((map) => { const a = still(gate('hold', { map })); while (!a.wave) stepArena(a); return a.b.units.filter((u) => u.side === 'enemy' && ['melee', 'ranged', 'siege'].includes(a.info.get(u.uid)!.kind)).reduce((n, u) => n + u.stats.maxHp, 0); });
    expect(Math.max(...all) / Math.min(...all)).toBeLessThan(1.35);
  });
});

describe('축복', () => {
  /** 내 앞에 적 하나를 세운다. 둘 다 스스로 움직이지 않는다 */
  const duel = (boons: BoonId[], hero: HeroKey = 'velo') => { const a = still(gate('hunt', { boons, hero })); a.nextWave = 1e9; a.heroes.forEach((h, i) => { const u = bodyOf(a, h)!; u.pos = i === 0 ? { x: 1900, y: a.cores.player.pos.y } : i === 3 ? { x: 1990, y: a.cores.player.pos.y } : { x: i < 3 ? 200 : 3700, y: 200 + i * 60 }; h.wardUntil = 0; h.spareUntil = 0; }); stepArena(a); return { a, me: a.heroes[0], u: bodyOf(a, a.heroes[0])!, foe: bodyOf(a, a.heroes[3])! }; };
  it('한 번 더 일어서기: 관문마다 한 번만 되살아난다', () => {
    const { a, me, u } = duel(['revive']); hurt(a, u, 1e6, { hero: 3, uid: null }); expect(u.hp).toBeGreaterThan(0); expect(me.deaths).toBe(0); me.wardUntil = 0; hurt(a, u, 1e6, { hero: 3, uid: null }); expect(me.deaths).toBe(1);
  });
  it('겹쳐 치기: 스킬 뒤의 평타만 한 번 더 때린다', () => {
    const { a, me, foe } = duel(['twice']); me.cds = [0, 0, 0, 0]; cast(a, me, 0, { ...foe.pos }); expect(a.gate!.b.twice).toBeGreaterThan(a.b.time);
    const twins = (boons: BoonId[], primed: boolean) => { const d = duel(boons); run(d.a, 0.2); d.u.cooldown = 0; d.foe.pos = { x: d.u.pos.x + 60, y: d.u.pos.y }; d.a.swings = []; d.a.gate!.b.twice = primed ? d.a.b.time + 5 : 0; expect(strike(d.a, d.u, d.foe)).toBe(true); expect(d.a.gate!.b.twice).toBe(0); return d.a.swings.length; }; expect(twins(['twice'], true)).toBe(twins(['twice'], false) + 1);
  });
  it('다시 한 곡, 셋째 박자, 사냥의 기억, 승리의 잔', () => {
    const { a, me, u, foe } = duel(['encore', 'hunter', 'feast']); me.level = 10; me.cds = [9, 9, 9, 0]; expect(cast(a, me, 3, { ...foe.pos })).toBe(true); expect(me.cds.slice(0, 3)).toEqual([0, 0, 0]); const cd = me.cds[3]; u.hp = 100; hurt(a, foe, 1e6, { hero: 0, uid: u.uid }); expect(me.cds[3]).toBeCloseTo(cd / 2, 3); expect(u.hp).toBeGreaterThan(100 + u.stats.maxHp * 0.2);
    const b = duel(['third']); b.me.level = 10; b.a.gate!.b.casts = 2; b.me.cds = [0, 0, 0, 0]; cast(b.a, b.me, 0, { ...b.foe.pos }); const c = duel([]); c.me.level = 10; c.me.cds = [0, 0, 0, 0]; cast(c.a, c.me, 0, { ...c.foe.pos }); expect(b.me.cds[0]).toBeLessThan(c.me.cds[0] * 0.4);
  });
  it('양날의 칼과 되받아치기, 숨통 끊기, 고요한 껍질', () => {
    const p = duel([]), e = duel(['edge']); expect(hurt(e.a, e.foe, 100, { hero: 0, uid: e.u.uid, basic: true })).toBeCloseTo(hurt(p.a, p.foe, 100, { hero: 0, uid: p.u.uid, basic: true }) * 1.25, 1);
    const t = duel(['thorns']), hp = t.foe.hp; hurt(t.a, t.u, 200, { hero: 3, uid: t.foe.uid }); expect(t.foe.hp).toBeLessThan(hp);
    const x = duel(['execute']); x.foe.hp = x.foe.stats.maxHp * 0.13; hurt(x.a, x.foe, 1, { hero: 0, uid: x.u.uid, basic: true }); expect(x.foe.hp).toBeLessThanOrEqual(0);
    const s = duel(['shell']); s.u.pos.x = 1500; s.a.info.get(s.u.uid)!.cocoon = undefined; run(s.a, 6); expect(s.a.info.get(s.u.uid)!.cocoon?.hp).toBeGreaterThan(0);
  });
  it('뒤늦은 폭발은 1.2초 뒤 한 번 터지고, 앞장선 병사들은 우리 병사만 세게 한다', () => {
    const { a, u, foe } = duel(['burst']); u.pos.x = 1500; run(a, 1.5); hurt(a, foe, 1, { hero: 0, uid: u.uid }); const hp = foe.hp; run(a, 1); const mid = foe.hp; expect(mid).toBeGreaterThanOrEqual(hp - 1); run(a, 0.5); expect(foe.hp).toBeLessThan(hp - 20); const lo = foe.hp; run(a, 1); expect(foe.hp).toBeGreaterThanOrEqual(lo - 1);
    const n = gate('hunt'), m = gate('hunt', { boons: ['march'] }), hpOf = (q: ArenaState, side: string) => { still(q); run(q, 25); return q.b.units.find((x) => x.side === side && q.info.get(x.uid)?.kind === 'melee')!.stats.maxHp; }; expect(hpOf(m, 'player')).toBeCloseTo(hpOf(n, 'player') * 1.5, 0); expect(hpOf(gate('hunt', { boons: ['march'] }), 'enemy')).toBeCloseTo(hpOf(gate('hunt'), 'enemy'), 5);
  });
});

describe('이어 가기와 저장', () => {
  beforeEach(() => { store(); });
  it('다섯을 깨면 끝나고, 전적에 한 줄로 적힌다. 정규전 승률은 그대로다', () => {
    saveRun(newRun('velo', 'normal', 11, '2026-01-05')); let r = loadRun()!;
    for (let n = 1; n <= 5; n++) { r = settle(true); if (n < 5) { expect(r.stage).toBe('pick'); expect(r.offer).toHaveLength(3); expect(r.kit).toHaveLength(3); r = choose(r, r.offer[0]); saveRun(r); expect(r.n).toBe(n + 1); } }
    expect(r.stage).toBe('clear'); expect(r.logged).toBe(true); const l = readArenaLogs(); expect(l).toHaveLength(1); expect(l[0]).toMatchObject({ r: 'gate', w: true, c: 'velo', q: { n: 5, day: '2026-01-05' } }); expect(l[0].q!.b).toHaveLength(4);
    expect(sanitizeArenaLog(JSON.parse(JSON.stringify(l)))).toEqual(l); expect(arenaTally(l).get('')!.n).toBe(0); expect(masteryOf(l, 'velo').points).toBe(pointsOf(l[0])); expect(doneIds(l).has('gate')).toBe(true); expect(doneIds(l).has('rules')).toBe(false); expect(doneIds(l).has('win1')).toBe(false); expect(bestOf(l)).toMatchObject({ runs: 1, n: 5, heroes: ['velo'] }); expect(bestOf(l, '2026-01-06').runs).toBe(0);
  });
  it('한 번 지면 가진 것을 되돌려 다시 하고, 두 번 지면 거기까지 적는다', () => {
    saveRun(newRun('bran', 'normal', 12)); let r = settle(true); saveRun(choose(r, r.offer[1])); const kit = loadRun()!.kit; r = settle(false); expect(r).toMatchObject({ stage: 'ready', n: 2, falls: 1 }); expect(r.kit).toEqual(kit); expect(startOf(r).plan.seed).not.toBe(planNow(r).seed);
    r = settle(false); expect(r).toMatchObject({ stage: 'over', falls: 2 }); expect(readArenaLogs()).toMatchObject([{ w: false, q: { n: 1 } }]); quitRun(); expect(readArenaLogs()).toHaveLength(1); expect(loadRun()).toBeNull();
  });
  it('진 관문은 무를 수 없다: 옛 저장이나 다른 창의 판으로 결과가 바뀌지 않는다', () => {
    const r = enter(newRun('velo', 'normal', 13)); saveRun(r); const a = field(r), k = new Keeper(a); run(a, KEEP_EVERY + 1); expect(k.save()).toBe(true); const old = localStorage.getItem('astra-arena.run.gate')!, other = openRun('.gate')!.a;
    a.winner = 'enemy'; k.settle(); expect(loadRun()).toMatchObject({ stage: 'ready', falls: 1 }); other.winner = 'player'; expect(endGate(other)).toBe(false); new Keeper(other).settle(); expect(loadRun()).toMatchObject({ stage: 'ready', falls: 1, n: 1 });
    localStorage.setItem('astra-arena.run.gate', old); const back = openRun('.gate')!.a; back.winner = 'player'; expect(endGate(back)).toBe(false); expect(loadRun()!.falls).toBe(1);
  });
  it('관문을 이어 해도 보통 판의 저장과 서로 지우지 않는다', () => {
    const p = createArena({ hero: 'velo', seed: 2 }); run(p, 1); expect(new Keeper(p).save()).toBe(true); const r = enter(newRun('velo', 'normal', 14)); saveRun(r); const a = field(r); run(a, 1); expect(new Keeper(a).save()).toBe(true);
    expect(findRun()!.head.rule).toBe('std'); expect(findRun('.gate')!.head.rule).toBe('gate'); a.winner = 'player'; new Keeper(a).settle(); expect(findRun()).not.toBeNull();
  });
  it('망가진 저장은 버리고, 없어진 축복은 빼고 읽는다', () => {
    const r = newRun('velo', 'normal', 15); expect(readRun(JSON.stringify(r))).toEqual(r); expect(readRun('{')).toBeNull(); expect(readRun(JSON.stringify({ ...r, hero: 'nobody' }))).toBeNull(); expect(readRun(JSON.stringify({ ...r, n: 9 }))).toBeNull(); expect(readRun(JSON.stringify({ ...r, boons: ['twice', 'gone'] }))!.boons).toEqual(['twice']);
    expect(after(enter(r), Object.assign(field(r), { winner: 'enemy' as const })).falls).toBe(1);
  });
  it('어느 관문이든 도중에 되살린 판이 끊지 않은 판과 똑같이 흘러간다', () => {
    const sum = (a: ArenaState) => JSON.stringify([a.gate, a.b.time, a.winner, a.b.units.map((u) => [u.defId, u.pos, u.hp]), a.heroes.map((h) => [h.gold, h.kills, h.cds, h.items])]);
    (Object.keys(GATES) as GateKind[]).forEach((k, i) => { const a = gate(k, { auto: true, n: k === 'last' ? 5 : 2, boons: BOON_IDS.slice(i, i + 5), map: (['horizon', 'sylvan', 'glacia', 'stellar', 'solis'] as const)[i % 5] }); run(a, 50); const b = fromText(toText(a)); run(a, 25); run(b, 25); expect(sum(b), k).toBe(sum(a)); });
  }, 60000);
  it('별다리가 놓인 관문도 도중에 되살려 똑같이 이어진다', () => {
    const sum = (a: ArenaState) => JSON.stringify([a.gate, a.skyway, a.b.time, a.winner, a.b.units.map((u) => [u.defId, u.pos, u.hp]), a.heroes.map((h) => [h.gold, h.kills, h.cds, h.items])]);
    const a = gate('siege', { auto: true, n: 3, map: 'stellar' }); run(a, 30); Object.assign(a.skyway!, { phase: 'awake', side: 'player', k: 2 }); run(a, 3); expect(a.skyway!.phase).toBe('open');
    const text = toText(a); gate('hold', { map: 'glacia' }); const b = fromText(text); run(b, 55); const c = fromText(text); run(c, 55); expect(b.skyway!.phase).toBe('sleep'); expect(sum(c)).toBe(sum(b)); // 다리가 접힌 뒤까지
    const d = gate('siege', { auto: true, n: 3, map: 'stellar' }); run(d, 30); Object.assign(d.skyway!, { phase: 'awake', side: 'player', k: 2 }); run(d, 58); expect(sum(d)).toBe(sum(b)); // 끊지 않은 판
  }, 60000);
  it('전적의 관문 자료가 이상하면 거른다. 옛 전적은 그대로 남는다', () => {
    const l = { at: '2026-01-01T00:00:00.000Z', m: 'arena_horizonRoad', c: 'velo', w: true, t: 600, k: 1, d: 2, s: 3, l: 9 }; expect(sanitizeArenaLog([l])).toEqual([l]); expect(sanitizeArenaLog([{ ...l, r: 'gate', q: { n: 99 } }])).toEqual([]); expect(sanitizeArenaLog([{ ...l, r: 'gate', q: { n: 2, day: '어제' } }])).toEqual([]);
  });
});

describe('관문의 판 기록', () => {
  it('관문마다 판 기록이 남고, 끝난 화면은 이 도전의 것일 때만 내놓는다', () => {
    store(); let r = enter(newRun('velo', 'normal', 21)); saveRun(r); const a = field(r); run(a, 65.6); expect(a.diary!.rows).toHaveLength(1); a.winner = 'enemy'; new Keeper(a).settle(); r = loadRun()!;
    expect(lastDiary()!.text).toContain(`규칙 관문 돌파 1관문 ${GATES[planNow(r).kind].name}`); expect(lastDiary()!.head).toContain('패배'); expect(diaryOf(r)).toBe(lastDiary()!.text);
    const other = createArena({ hero: 'bran', seed: 2 }); run(other, 61); new Keeper(other).drop(); expect(lastDiary()!.head).toContain('끝내지 않음'); expect(diaryOf(r)).toBeNull();
  });
});
