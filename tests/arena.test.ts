/** 외전 「포르타 아스트라: 아레나」 규칙 시험 */
import { CUE_SOUND, SKILL_SOUND } from '../src/arena/audio';
import { BLASTS, FIN, Finale, RINGS, paceOf, ringOf, shakeOf, shardAt } from '../src/arena/finale';
import { CUT, CUT_LAG, UltCuts, pullOf, slowOf } from '../src/arena/ultcut';
import { inView, GFX, GroundFx, fadeOf, grainsOf, layOf, swirlAt, tiesOf } from '../src/arena/groundfx';
import { UFX, UltFx, auraOf, bitsOf, burstOf, holdOf, quakeOf, stopOf } from '../src/arena/ultfx';
import { describe, expect, it } from 'vitest';
import { CLASSES, CLASS_KEYS, CLASS_RULE } from '../src/arena/classes';
import { doing, enter } from '../src/arena/diary';
import { chasePace, snareOn } from '../src/arena/trait';
import { cocoonOf } from '../src/arena/links';
import { HEROES, HERO_KEYS, MAX_LEVEL, OWN, UNLOCK, type HeroKey } from '../src/arena/heroes';
import { BUILD, ITEMS, itemById, nextBuy, planFor, priceOf } from '../src/arena/items';
import { CORE, Guide, STEPS } from '../src/arena/guide';
import { ARENA_CHANGELOG } from '../src/arena/version';
import { ARENA_MISSION, BUSHES, CAMPS, HAVEN_POS, MAPS, MAP_H, MAP_IDS, MAP_W, type MapId, POSTS, TOWER_POS, baseStage, laneY, towerName } from '../src/arena/map';
import { addUnit, stunned, strike, autoAim, bodyOf, deathReport, buy, cast, classOn, give, guarded, heal, hurt, look, recall, RECALL, seen, sell, slow, stun, accuse, forgeOf, tend, inSky, BEASTS, kindOf, towersOf, unitOf, xpNeed, type ArenaState, flood, floodAt } from '../src/arena/rules';
import { KITS, gaitOf, pickDeath, pickMotion, poseList } from '../src/arena/motions';
import { fxOf, upgrade } from '../src/arena/grade';
import type { RuleKey } from '../src/arena/modes';
import { createArena, stepArena, towersLeft } from '../src/arena/sim';
import { DARK, FIELD_MAX, GARDEN, RAIL, SEASON, addField, plantsOf, railMul } from '../src/arena/ground';
import type { UnitState } from '../src/engine/types';
import { blockedAt, navOf } from '../src/engine/nav';
import { BROOD, CLOUD, CLOUD_MAX, HUSK, addCloud, huskHp, husksOf, lureFor, venomOf } from '../src/arena/brood';
import { unitById } from '../src/data/registry';
import { pickTarget } from '../src/arena/ai';
import { sightAt, sightOf } from '../src/arena/fog';
import { DRILL_AT, DUMMY_AT, drillRate, flip, levelUp, richer } from '../src/arena/practice';
import { walkOf } from '../src/arena/pc';
import { SIGNAL_CD, orderFor, signal } from '../src/arena/signals';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { HOMES, HOME_SEC } from '../src/arena/hero/home';
import { readRig } from '../src/arena/hero/rig';
import { BLIGHT, blightOf, infect } from '../src/arena/relic';
import { fear, feared } from '../src/arena/dread';

const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec; while (a.b.time < to && !a.winner) stepArena(a); };
/** 판단하지 않는 허수아비로 */
const idle = (a: ArenaState) => { for (const h of a.heroes) { h.ai = false; h.move = { x: 0, y: 0 }; h.attack = false; } a.nextWave = 1e9; };
const dist2 = (p: { x: number; y: number }, q: { x: number; y: number }) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const from = (hero: number, uid: number | null) => ({ hero, uid });
/** 나와 적 셋을 가운데에 가까이 세운 판 */
const duo = (me: HeroKey, mates: HeroKey[] = ['velo', 'lennox']) => { const a = createArena({ hero: me, seed: 9, teams: { player: [me, ...mates], enemy: ['halvar', 'bran', 'velo'] } }); for (const q of a.heroes) q.lastHit = 1e9; run(a, 0.2); idle(a); a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)!)); a.heroes.forEach((h, i) => { give(a, h, 1e4, 0); const u = bodyOf(a, h)!; u.pos = { x: MAP_W / 2 + (i < 3 ? -60 * i : 110 + 50 * (i - 3)), y: 500 + (i % 3) * 30 }; }); const u = bodyOf(a, a.heroes[0])!; return { a, h: a.heroes[0], u, foes: a.heroes.slice(3).map((h) => bodyOf(a, h)!), mate: bodyOf(a, a.heroes[1])! }; };

describe('아레나', () => {
  it('맞은 티: 스킬만 따로 표시하고, 이어진 피해는 뜸을 두며, 레벨과 처치를 크게 알린다', () => {
    const { a, h, u, foes: [p, q] } = duo('teres'), i = a.info.get(p.uid)!; p.hp = p.stats.maxHp; a.cues = [];
    hurt(a, p, 40, { ...from(0, u.uid), basic: true }); expect(i.struck).toBeUndefined(); expect(a.popups.at(-1)!.skill).toBeUndefined();
    hurt(a, p, 40, from(0, u.uid)); expect(i.struck!.color).toBe(h.def.color); expect(a.popups.at(-1)!.skill).toBe(h.def.color); expect(a.cues.filter((c) => c.id === 'artHit').length).toBe(1);
    const at = i.struck!.at; run(a, 0.05); hurt(a, p, 40, from(0, u.uid)); expect(i.struck!.at).toBe(at);
    hurt(a, p, 99999, from(0, u.uid)); hurt(a, q, 99999, from(0, u.uid)); expect(a.calls.map((c) => c.text)).toEqual(['첫 처치', '2연속 처치']); run(a, 3); expect(a.calls.length).toBe(0);
  });
  it('쓰러진 까닭: 지난 10초 동안 받은 피해를 때린 이별로 많은 순서로 모은다', () => {
    const { a, h, u, foes: [p, q] } = duo('teres'), E = (w: typeof p) => a.info.get(w.uid)!.hero!; u.hp = u.stats.maxHp; for (const w of [p, q]) w.pos = { x: u.pos.x + 1200, y: u.pos.y };
    hurt(a, u, 50, from(E(p), p.uid)); run(a, 11); hurt(a, u, 60, { ...from(E(p), p.uid), basic: true }); hurt(a, u, 99, from(E(q), q.uid)); hurt(a, u, 99999, from(E(q), q.uid));
    const r = deathReport(h); expect(r.map((x) => x.who)).toEqual([E(q), E(p)]); expect(r[0].dmg).toBeGreaterThan(r[1].dmg); expect(r[1].parts).toMatch(/^공격 \d+$/); h.woes = [{ at: 0, dmg: 100.4, who: 3, what: '공격' }, { at: 0, dmg: 50.4, who: 3, what: '스킬' }, { at: 0, dmg: 20.4, who: 3, what: '균열' }]; const one = deathReport(h)[0]; expect(one.dmg).toBe(one.parts.match(/\d+/g)!.reduce((n, x) => n + Number(x), 0));
  });
  it('안개: 어둡게 그린 땅과 실제로 보이는 적이 서로 맞는다', () => {
    const { a, u, foes: [p] } = duo('teres'); u.pos = { x: 1500, y: 620 };
    for (let d = 100; d < 1100; d += 50) {
      p.pos = { x: u.pos.x + d, y: 620 }; look(a); const v = sightAt(sightOf(a, 'player'), p.pos), see = seen(a, 'player', p);
      if (v >= 0.75) expect(see, `${d}`).toBe(true); if (v <= 0.05) expect(see, `${d}`).toBe(false);
    }
    p.pos = { x: 3600, y: 500 }; const g = sightOf(a, 'player'); expect(sightAt(g, p.pos)).toBe(0); expect(sightAt(g, u.pos)).toBe(1);
    // 아무도 없는 풀숲 속은 조금 어둡고, 들어가면 밝아진다
    const b = BUSHES[0]; u.pos = { x: b.x + b.rx + 150, y: b.y }; expect(sightAt(sightOf(a, 'player'), b)).toBeLessThan(0.75); u.pos = { x: b.x, y: b.y }; expect(sightAt(sightOf(a, 'player'), b)).toBe(1);
  });
  it('글쇠 걷기: 비스듬히도 빠르기가 같고, 마주 보는 글쇠는 서로 지운다', () => {
    const d = walkOf(['ArrowUp', 'ArrowRight']); expect(Math.hypot(d.x, d.y)).toBeCloseTo(1); expect(d.x).toBeGreaterThan(0); expect(d.y).toBeLessThan(0);
    expect(walkOf(['ArrowLeft', 'ArrowRight'])).toEqual({ x: 0, y: 0 }); expect(walkOf(['ArrowRight', 'KeyW'])).toEqual({ x: 1, y: 0 });
  });
  it('사람이 고른 적은 더 가까운 적이 있어도 그 적만 친다. 공격하지 않을 때는 따르지 않는다', () => {
    const { a, h, u, foes: [p, q] } = duo('teres');
    p.pos = { x: u.pos.x + 60, y: u.pos.y }; q.pos = { x: u.pos.x + 170, y: u.pos.y }; p.hp = p.stats.maxHp * 0.3; run(a, 0.1);
    h.attack = true; h.focus = null; expect(pickTarget(a, h, u, 0)?.uid).toBe(p.uid);
    h.focus = q.uid; expect(pickTarget(a, h, u, 0)?.uid).toBe(q.uid);
    h.attack = false; expect(pickTarget(a, h, u, 0)?.uid).toBe(p.uid);
  });
  it('사람의 자동 공격은 곧 쓰러질 영웅을 먼저 치고, 때리던 영웅에서 옮겨 간다', () => {
    const { a, h, u, foes: [p, q] } = duo('teres');
    p.pos = { x: u.pos.x + 60, y: u.pos.y }; q.pos = { x: u.pos.x + 90, y: u.pos.y + 20 }; run(a, 0.1); h.attack = true; h.focus = null;
    u.targetUid = p.uid; p.hp = p.stats.maxHp; q.hp = q.stats.maxHp * 0.25; expect(pickTarget(a, h, u, 0)?.uid).toBe(q.uid);
    u.targetUid = q.uid; p.hp = p.stats.maxHp * 0.1; expect(pickTarget(a, h, u, 0)?.uid).toBe(p.uid);
  });
  it('가만히 서 있기만 하면 잠자는 괴수를 치지 않고, 단추를 누르면 친다', () => {
    const { a, h, u, foes } = duo('teres'); foes.forEach((f) => { f.pos = { x: 3000, y: 900 }; }); a.b.time = 200; run(a, 0.2);
    const w = a.b.units.find((x) => kindOf(a, x) === 'beast' && x.pos.x < 1900)!; expect(w).toBeTruthy();
    for (const v of a.b.units) if (v.side === 'enemy' && kindOf(a, v) !== 'beast') v.pos = { x: 3300, y: 500 };
    u.pos = { x: w.pos.x, y: w.pos.y + 40 }; look(a); h.focus = null;
    h.attack = false; expect(pickTarget(a, h, u, 0)).toBeNull(); h.attack = true; expect(kindOf(a, pickTarget(a, h, u, 0)!)).toBe('beast');
  });
  it('3대3으로 시작하고, 원작 시작 병력은 섞이지 않는다', () => {
    const a = createArena({ hero: 'lennox', seed: 1 });
    expect(a.heroes.map((h) => h.side)).toEqual(['player', 'player', 'player', 'enemy', 'enemy', 'enemy']);
    expect(a.heroes[0].def.key).toBe('lennox');
    expect(a.b.units.every((u) => ['hero', 'tower'].includes(kindOf(a, u)))).toBe(true);
    expect([towersLeft(a, 'player'), towersLeft(a, 'enemy')]).toEqual([3, 3]);
  });

  it('영웅 몸과 스킬 그림이 원작에 있다', () => {
    for (const k of HERO_KEYS) {
      expect(unitById.has(HEROES[k].unitId)).toBe(true);
      expect(existsSync(`public/portraits/${k}.webp`)).toBe(true);
      for (const s of HEROES[k].skills) expect(existsSync(`src/assets/icons/${s.icon}.webp`), s.icon).toBe(true);
    }
  });

  it('바깥 포탑이 남아 있으면 안쪽 포탑과 핵은 다치지 않는다', () => {
    const a = createArena({ hero: 'velo', seed: 2 }); idle(a);
    const [outer, inner, gate] = towersOf(a, 'enemy').sort((p, q) => p.pos.x - q.pos.x);
    expect(hurt(a, inner, 500, from(0, null))).toBe(0);
    expect(hurt(a, a.cores.enemy, 500, from(0, null))).toBe(0);
    outer.hp = 1; expect(hurt(a, outer, 500, from(0, null))).toBeGreaterThan(0);
    stepArena(a);
    expect(guarded(a, inner)).toBe(false); expect(guarded(a, a.cores.enemy)).toBe(true);
    inner.hp = 1; hurt(a, inner, 500, from(0, null)); stepArena(a); expect(guarded(a, a.cores.enemy)).toBe(true);
    gate.hp = 1; hurt(a, gate, 500, from(0, null)); stepArena(a);
    a.cores.enemy.hp = 1; hurt(a, a.cores.enemy, 500, from(0, null));
    expect(a.winner).toBe('player'); expect(a.b.outcome).toBe('victory');
  });

  it('본진은 체력이 줄 때마다 한 단계씩 무너지고 그때마다 한 번만 알린다', () => {
    const a = createArena({ hero: 'velo', seed: 8 }); idle(a);
    for (const t of towersOf(a, 'enemy')) t.hp = 0;
    stepArena(a);
    const c = a.cores.enemy, max = c.stats.maxHp, seen: string[] = [], stages = new Set<number>();
    let last = -1;
    while (c.hp > 0) {
      hurt(a, c, 120, from(0, null)); stages.add(baseStage(c.hp, max));
      for (const f of a.feed) if (f.key > last && /(외벽|탑|핵)이 /.test(f.text)) { seen.push(f.text); last = f.key; }
    }
    expect([...stages]).toEqual([0, 1, 2, 3, 4]);
    expect(seen).toEqual(['나이트폴 외벽이 무너졌습니다', '나이트폴 탑이 꺾였습니다', '나이트폴 핵이 드러났습니다']);
  });

  it('포탑도 단계를 거쳐 무너지되, 알림은 완전히 무너질 때만 뜬다', () => {
    const a = createArena({ hero: 'velo', seed: 9 }); idle(a);
    const t = towersOf(a, 'enemy').find((u) => a.info.get(u.uid)?.tier === 0)!, seen = new Set<number>(), before = a.feed.length;
    while (t.hp > 0) { hurt(a, t, 90, from(0, null)); seen.add(baseStage(t.hp, t.stats.maxHp)); if (t.hp > 0) expect(a.feed.length).toBe(before); }
    expect([...seen]).toEqual([0, 1, 2, 3, 4]);
    expect(a.feed[a.feed.length - 1].text).toBe('적 바깥 포탑이 무너졌습니다');
  });

  it('쓰러진 영웅은 기다렸다가 기지에서 다시 나오고, 쓰러뜨린 쪽은 골드와 경험치를 얻는다', () => {
    const a = createArena({ hero: 'velo', seed: 3 }); idle(a);
    const foe = a.heroes[3], gold = a.heroes[0].gold;
    hurt(a, bodyOf(a, foe)!, 99999, from(0, a.heroes[0].uid));
    expect([a.heroes[0].kills, foe.deaths, foe.uid]).toEqual([1, 1, null]);
    expect(a.heroes[0].gold).toBeGreaterThan(gold + 150);
    run(a, foe.respawnFor + 0.2);
    expect(bodyOf(a, foe)!.hp).toBe(bodyOf(a, foe)!.stats.maxHp);
  });

  it('레벨이 오르면 스킬이 열리고 체력이 늘며, 최고 레벨에서 멈춘다', () => {
    const a = createArena({ hero: 'charon', seed: 4 }); idle(a);
    const h = a.heroes[0], hp = bodyOf(a, h)!.stats.maxHp;
    expect(cast(a, h, 3, { x: 0, y: 0 })).toBe(false);
    give(a, h, xpNeed(1), 0); expect(h.level).toBe(2);
    expect(bodyOf(a, h)!.stats.maxHp).toBeGreaterThan(hp);
    give(a, h, 99999, 0); expect(h.level).toBe(MAX_LEVEL); expect(h.level).toBeGreaterThanOrEqual(UNLOCK[3]);
    expect(cast(a, h, 3, { x: 0, y: 0 })).toBe(true);
    expect(a.b.units.filter((u) => kindOf(a, u) === 'wraith').length).toBeGreaterThanOrEqual(4);
    run(a, 11); expect(a.b.units.some((u) => kindOf(a, u) === 'wraith')).toBe(false);
  });

  it('아이템은 본진이나 쓰러져 있을 때만 사고, 가진 재료만큼 싸진다', () => {
    const a = createArena({ hero: 'velo', seed: 5 }); idle(a);
    const h = a.heroes[0], u = bodyOf(a, h)!, edge = itemById.get('edge')!, saw = itemById.get('bloodsaw')!;
    h.gold = edge.cost - 1; expect(buy(a, h, edge)).toBe(false);
    h.gold = edge.cost; const atk = u.stats.attackDamage; expect(buy(a, h, edge)).toBe(true);
    expect(h.gold).toBe(0); expect(u.stats.attackDamage).toBeCloseTo(atk + 12);
    expect(priceOf(h.items, saw)).toEqual({ cost: saw.cost - edge.cost, uses: ['edge'] });
    h.gold = 5000; u.pos = { x: 1200, y: 500 }; expect(buy(a, h, saw)).toBe(false);
    u.pos = { ...HAVEN_POS.player, x: HAVEN_POS.player.x + 100 }; expect(buy(a, h, saw)).toBe(true);
    expect(h.items).toEqual(['bloodsaw']); expect(buy(a, h, saw)).toBe(false);
    const max = u.stats.maxHp; expect(sell(a, h, 0)).toBe(true); expect(u.stats.maxHp).toBe(max - 180); expect(h.items).toEqual([]);
    u.pos = { x: 1200, y: 500 }; hurt(a, u, 99999, from(3, null)); expect(buy(a, h, edge)).toBe(true);
  });

  it('추천대로 사면 여섯 칸이 완성품으로 차고, 그림이 모두 있다', () => {
    for (const i of ITEMS) { expect(existsSync(`src/assets/icons/${i.icon}.webp`), i.icon).toBe(true); for (const f of i.from ?? []) expect(itemById.has(f)).toBe(true); }
    for (const k of HERO_KEYS) {
      const a = createArena({ hero: k, seed: 5 }); idle(a); const h = a.heroes[0];
      for (let n = 0; n < 60; n++) { h.gold += 400; const it = nextBuy(k, h.items, h.gold); if (!it) break; buy(a, h, it); }
      expect([...h.items].sort()).toEqual([...BUILD[k]].sort());
    }
  });

  it('풀숲에 든 적은 곁에 가거나 같은 풀숲에 들거나 공격해야 보인다', () => {
    const a = createArena({ hero: 'velo', seed: 21 }); idle(a);
    const me = bodyOf(a, a.heroes[0])!, foe = bodyOf(a, a.heroes[3])!, b = BUSHES.find((x) => x.x === MAP_W / 2 && x.y > 500)!;
    foe.pos = { x: b.x, y: b.y }; me.pos = { x: b.x - 250, y: b.y - 60 }; look(a);
    expect(seen(a, 'player', foe)).toBe(false); expect(seen(a, 'enemy', me)).toBe(true);
    me.pos = { x: b.x - 100, y: b.y }; look(a); expect(seen(a, 'player', foe)).toBe(true); // 같은 풀숲
    me.pos = { x: b.x - 250, y: b.y - 60 }; a.info.get(foe.uid)!.shownUntil = a.b.time + 1; look(a); expect(seen(a, 'player', foe)).toBe(true);
    foe.pos = { x: MAP_W - 400, y: 500 }; look(a); expect(seen(a, 'player', foe)).toBe(false); // 너무 멀다
    expect(seen(a, 'player', a.cores.enemy)).toBe(true);
  });

  it('괴수는 때가 되면 나오고, 잡으면 보상과 힘을 주고, 병사·포탑은 건드리지 않는다', () => {
    const a = createArena({ hero: 'velo', seed: 22 }); idle(a);
    run(a, BEASTS.shell.first + 0.5);
    const beasts = a.b.units.filter((u) => kindOf(a, u) === 'beast');
    expect(beasts.length).toBe(6); expect(a.b.units.filter((u) => u.side === 'enemy' && kindOf(a, u) === 'hero').length).toBe(3);
    const h = a.heroes[0], me = bodyOf(a, h)!, shell = beasts.find((u) => a.info.get(u.uid)!.camp === 0)!;
    me.pos = { x: shell.pos.x - 60, y: shell.pos.y }; const armor = a.info.get(me.uid)!.armor, gold = h.gold;
    hurt(a, shell, 10, from(0, me.uid)); run(a, 2); expect(me.hp).toBeLessThan(me.stats.maxHp); // 반격한다
    hurt(a, shell, 99999, from(0, me.uid)); stepArena(a);
    expect(h.gold).toBeGreaterThan(gold + 80); expect(a.info.get(me.uid)!.armor).toBeGreaterThanOrEqual(armor + 22);
    me.pos = { x: 1350, y: 500 }; // 가만있으면 닿는 괴수를 또 치므로 비켜 선다
    run(a, BEASTS.shell.lasts + 1); expect(h.buffs.shell).toBe(0);
    run(a, BEASTS.shell.again); expect(a.camps[0].left).toBe(1);
  });

  it('귀환은 가만히 있어야 되고, 맞거나 걸으면 끊긴다', () => {
    const a = createArena({ hero: 'velo', seed: 23 }); idle(a);
    const h = a.heroes[0], me = bodyOf(a, h)!; me.pos = { x: 1100, y: 420 };
    expect(recall(a, h)).toBe(true); run(a, 1); h.move = { x: 1, y: 0 }; stepArena(a); expect(h.recallAt).toBe(0);
    h.move = { x: 0, y: 0 }; recall(a, h); run(a, 1); hurt(a, me, 5, from(3, null)); expect(h.recallAt).toBe(0); expect(recall(a, h)).toBe(false);
    run(a, 1.2); expect(recall(a, h)).toBe(true); run(a, RECALL + 0.2);
    expect(Math.abs(me.pos.y - HAVEN_POS.player.y)).toBeLessThan(200);
  });

  it('풀숲과 괴수 자리는 양쪽이 거울처럼 같다', () => {
    const W = ARENA_MISSION.map.width, has = (l: Array<{ x: number; y: number }>, p: { x: number; y: number }) => l.some((q) => q.x === W - p.x && q.y === p.y);
    expect(BUSHES.every((b) => has(BUSHES, b))).toBe(true); expect(CAMPS.every((c) => has(CAMPS.map((x) => x.pos), c.pos))).toBe(true);
  });

  it('모든 영웅: 스킬 넷이 다 나가고, 앞의 적 영웅에게 피해가 들어가고, 뒤에 남는 것이 없다', () => {
    for (const k of HERO_KEYS) for (let n = 0; n < 4; n++) {
      const a = createArena({ hero: k, seed: 31, teams: { player: [k, 'velo', 'charon'], enemy: ['velo', 'lennox', 'charon'] } }); idle(a);
      const h = a.heroes[0], me = bodyOf(a, h)!, foe = bodyOf(a, a.heroes[3])!, s = h.def.skills[n];
      expect(existsSync(`src/assets/icons/${s.icon}.webp`), s.icon).toBe(true);
      h.level = 10; h.muster.medals = 1; h.fate.hand = ['blade', 'bomb']; me.pos = { x: 1250, y: 500 }; foe.pos = { x: 1310, y: 500 }; me.stats.maxHp = me.hp = 9000; foe.stats.maxHp = foe.hp = 9000; look(a); if (s.id === 'starshift') { cast(a, h, 0, foe.pos); run(a, 0.5); } // 옮길 별이 있어야 쓴다
      expect(cast(a, h, n, foe.pos), `${k} ${s.id}`).toBe(true); expect(cast(a, h, n, foe.pos)).toBe(false);
      run(a, 6);
      if (s.dmg) expect(foe.hp, `${k} ${s.id}`).toBeLessThan(8995);
      run(a, s.id === 'mutate' ? 10 : s.id === 'awardmedal' || s.id === 'attention' ? 9 : 5); // 2단계 대변이는 고치까지 15.4초, 하겐이 단 계급은 끝까지 강화하면 14.4초 이어진다
      expect(a.runs.length).toBe(0); expect(a.b.ultRuns?.length ?? 0).toBe(0); expect(inSky(a, me)).toBe(false);
      // 무영이 쓴 탈의 힘은 살아 있는 동안 늘 켜져 있다 (0.8초짜리를 0.5초마다 다시 건다). 스킬이 남긴 것이 아니므로 뺀다
      // 비아토르의 걸음도 패시브다: 걸어서 쌓이고 서 있으면 하나씩 사라진다
      expect(h.boosts.filter((x) => (k !== 'muyoung' || x.id !== 'maskRed' && x.id !== 'maskDark') && (k !== 'viator' || x.id !== 'steps'))).toEqual([]);
    }
  }, 180000);

  it('유성락은 떠 있는 동안 맞지 않고 내려앉아 얼린다. 천 길 아래의 화살은 묶이면 끊긴다', () => {
    const a = createArena({ hero: 'halvar', seed: 32, teams: { player: ['halvar', 'velo', 'charon'], enemy: ['teres', 'lennox', 'charon'] } }); idle(a);
    const h = a.heroes[0], me = bodyOf(a, h)!, foe = bodyOf(a, a.heroes[3])!; h.level = a.heroes[3].level = 10;
    me.pos = { x: 1100, y: 500 }; foe.pos = { x: 1400, y: 500 }; me.stats.maxHp = me.hp = foe.stats.maxHp = foe.hp = 9000;
    cast(a, h, 3, foe.pos); run(a, 0.5); expect(hurt(a, me, 100, from(3, null))).toBe(0);
    cast(a, a.heroes[3], 3, me.pos); expect(a.runs.length).toBe(2);
    run(a, 1.25); expect(me.pos.x).toBeGreaterThan(1380); expect(foe.hp).toBeLessThan(9000); expect(me.hp).toBe(me.stats.maxHp); // 화살은 이미 떠난 자리를 지난다
    a.heroes[3].cds[3] = 0; run(a, 2); me.pos = { x: foe.pos.x - 420, y: 500 }; a.b.projectiles = []; const hp = me.hp; cast(a, a.heroes[3], 3, me.pos); run(a, 0.3); stun(a, foe, 0.5); run(a, 0.1); expect(a.runs.length).toBe(0); run(a, 1.5); expect(me.hp).toBeGreaterThanOrEqual(hp);
  });

  it('잡아 던지기는 등 뒤로 메치고, 장풍은 밀고, 성역은 고치고, 폭주는 끝나면 몸집이 돌아온다', () => {
    const at = (k: 'zarkan' | 'exmachina' | 'bran') => {
      const a = createArena({ hero: k, seed: 33, teams: { player: [k, 'velo', 'charon'], enemy: ['velo', 'lennox', 'charon'] } }); idle(a);
      const h = a.heroes[0], me = bodyOf(a, h)!, foe = bodyOf(a, a.heroes[3])!; h.level = 10;
      me.pos = { x: 1100, y: 500 }; foe.pos = { x: 1300, y: 500 }; me.stats.maxHp = foe.stats.maxHp = 9000; me.hp = foe.hp = 5000; look(a);
      return { a, h, me, foe };
    };
    const z = at('zarkan'); cast(z.a, z.h, 1, z.foe.pos); expect(z.foe.pos.x).toBeLessThan(z.me.pos.x);
    const w = at('zarkan'); cast(w.a, w.h, 0, w.foe.pos); run(w.a, 0.5); expect(w.foe.pos.x).toBeGreaterThan(1340);
    const e = at('exmachina'); e.me.hp = 500; cast(e.a, e.h, 1, e.me.pos); expect(e.me.hp).toBeGreaterThan(650); expect(e.h.boosts[0].taken).toBe(0.2);
    const g = at('bran'), r = g.me.radius; cast(g.a, g.h, 3, g.me.pos); expect(g.me.radius).toBeGreaterThan(r); run(g.a, 7.5); expect(g.me.radius).toBe(r);
  });

  it('무작위 편성에는 앞줄과 먼 거리 영웅이 하나씩은 들고, 한 편에 같은 영웅이 없다', () => {
    for (let seed = 1; seed <= 40; seed++) for (const side of ['player', 'enemy'] as const) {
      const t = createArena({ hero: 'ion', seed }).heroes.filter((h) => h.side === side).map((h) => h.def);
      expect(new Set(t).size).toBe(3); expect(t.some((d) => d.hp >= 1050)).toBe(true); expect(t.some((d) => !d.melee)).toBe(true);
    }
  });

  it('범위 스킬은 짧게 누르면 적이 가장 많이 맞는 자리를 노리고, 닿지 않으면 적 쪽을 본다', () => {
    const a = createArena({ hero: 'charon', seed: 41, teams: { player: ['charon', 'velo', 'lennox'], enemy: ['velo', 'lennox', 'halvar'] } }); idle(a);
    const h = a.heroes[0], u = bodyOf(a, h)!, [p, q, r] = [3, 4, 5].map((i) => bodyOf(a, a.heroes[i])!); h.level = 10;
    a.b.units = [u, p, q, r]; u.pos = { x: 1300, y: 500 }; u.facing = Math.PI;
    p.pos = { x: 1300, y: 220 }; q.pos = { x: 1500, y: 500 }; r.pos = { x: 1600, y: 560 };
    for (const e of [p, q, r]) e.vel = { x: 0, y: 0 };
    a.vis.player = new Set([p, q, r].map((e) => e.uid));
    const at = autoAim(a, h, 0), R = h.def.skills[0].size;
    for (const e of [q, r]) expect(Math.hypot(e.pos.x - at.x, e.pos.y - at.y)).toBeLessThanOrEqual(R);
    p.pos = q.pos = r.pos = { x: 1800, y: 500 };
    expect(autoAim(a, h, 0).x).toBeGreaterThan(u.pos.x); // 등지고 있어도 적 쪽으로
  });

  it('자동 조준은 병사가 아무리 많아도 닿는 영웅을 먼저 노린다', () => {
    const a = createArena({ hero: 'charon', seed: 41, teams: { player: ['charon', 'velo', 'lennox'], enemy: ['velo', 'lennox', 'halvar'] } }); idle(a);
    const h = a.heroes[0], u = bodyOf(a, h)!, p = bodyOf(a, a.heroes[3])!; h.level = 10; u.pos = { x: 1300, y: 500 }; p.pos = { x: 1300, y: 250 }; p.vel = { x: 0, y: 0 };
    while (!a.b.units.some((e) => e.side === 'enemy' && !a.heroes.some((q) => q.uid === e.uid))) stepArena(a);
    u.pos = { x: 1300, y: 500 }; p.pos = { x: 1300, y: 250 }; p.vel = { x: 0, y: 0 };
    const m = a.b.units.find((e) => e.side === 'enemy' && !a.heroes.some((q) => q.uid === e.uid))!, crowd = Array.from({ length: 14 }, (_, i) => ({ ...m, uid: 90000 + i, pos: { x: 1500 + (i % 4) * 8, y: 500 + i * 3 }, vel: { x: 0, y: 0 } }));
    a.b.units = [u, p, ...crowd]; a.vis.player = new Set([p, ...crowd].map((e) => e.uid));
    const R = h.def.skills[0].size, at = autoAim(a, h, 0); expect(Math.hypot(p.pos.x - at.x, p.pos.y - at.y)).toBeLessThanOrEqual(R);
    p.pos = { x: 1300, y: 500 - h.def.skills[0].range - R * 3 }; const b = autoAim(a, h, 0); expect(b.x).toBeGreaterThan(1450); // 영웅이 닿지 않으면 병사 무리
  });

  it('영웅마다 제 귀환 모션이 있고, 5초가 되면 몸이 자리를 떠나 있다', () => {
    const clips = (() => { const b = readFileSync('public/assets3d/arena/rig.bin'); return readRig(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer).clips; })(); expect(clips.size).toBeGreaterThan(10);
    const ids = HERO_KEYS.map((k) => HEROES[k].unitId); expect(Object.keys(HOMES).sort()).toEqual([...new Set(ids)].sort()); expect(HOME_SEC).toBe(RECALL);
    for (const id of ids) {
      const H = HOMES[id]; for (const [, c] of H.act.keys) expect(clips.has(c), `${id} ${c}`).toBe(true); expect(H.act.keys[0][0]).toBe(0);
      const e = H.body(HOME_SEC - 0.02); expect(Math.abs(e.up ?? 0) > 1 || (e.melt ?? 0) >= 1 || (e.size ?? 1) < 0.1, id).toBe(true);
      const s = H.body(0); expect(Math.abs(s.up ?? 0) + Math.abs(s.fwd ?? 0) + (s.melt ?? 0), id).toBeLessThan(0.05);
      const g = new THREE.Group(), step = H.build(g); for (let t = 0; t < HOME_SEC + 0.9; t += 1 / 30) { for (const v of Object.values(H.body(Math.min(t, HOME_SEC)))) expect(Number.isFinite(v), id).toBe(true); step(t, { hit: () => false, tick: () => false, puff: () => {} } as never); }
      g.traverse((o) => { expect([...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite), id).toBe(true); if (o instanceof THREE.Mesh) for (const k of ['position', 'color']) { const A = (o.geometry as THREE.BufferGeometry).attributes[k]; if (A) expect(Array.from(A.array).every(Number.isFinite), `${id} ${k}`).toBe(true); } });
    }
  });

  it('연습 판: 허수아비는 가만히 서서 맞고 되살아나며, 도구가 제대로 듣고, 끝나지 않는다', () => {
    const a = createArena({ hero: 'ion', seed: 5, practice: true, teams: { player: ['ion', 'velo', 'lennox'], enemy: ['halvar', 'bran', 'teres'] } }), h = a.heroes[0], foes = a.heroes.slice(3), d = a.drill!; run(a, 3);
    const u = bodyOf(a, h)!, p = bodyOf(a, foes[0])!; expect(dist2(p.pos, DUMMY_AT[0])).toBeLessThan(400); expect(a.wave).toBe(0); expect(u.hp).toBe(u.stats.maxHp); expect(foes.every((f) => f.dealt === 0)).toBe(true);
    levelUp(a, 'max'); expect(h.level).toBe(MAX_LEVEL); richer(a); expect(h.gold).toBeGreaterThan(5900); expect(buy(a, h, ITEMS[0])).toBe(true);
    hurt(a, p, 300, from(0, u.uid)); run(a, 0.1); expect(drillRate(d).sum).toBeGreaterThan(50); run(a, 4); expect(p.hp).toBe(p.stats.maxHp);
    hurt(a, p, 1e6, from(0, u.uid)); run(a, 2.5); expect(bodyOf(a, foes[0])).toBeTruthy(); expect(dist2(bodyOf(a, foes[0])!.pos, DUMMY_AT[0])).toBeLessThan(400);
    hurt(a, bodyOf(a, h)!, 1e6, from(3, null)); expect(bodyOf(a, h)!.hp).toBeGreaterThan(0); flip(a, 'tough'); hurt(a, bodyOf(a, h)!, 1e6, from(3, null)); run(a, 2.5); expect(dist2(bodyOf(a, h)!.pos, DRILL_AT)).toBeLessThan(3000);
    flip(a, 'free'); cast(a, h, 0, DUMMY_AT[0]); run(a, 0.4); expect(h.cds[0]).toBe(0);
    flip(a, 'waves'); run(a, 2); expect(a.wave).toBe(1); flip(a, 'fight'); run(a, 6); expect(foes.some((f) => f.dealt > 0)).toBe(true); flip(a, 'fight'); expect(foes.every((f) => !f.ai)).toBe(true);
    flip(a, 'mates'); run(a, 4); flip(a, 'mates'); expect(dist2(bodyOf(a, a.heroes[1])!.pos, HAVEN_POS.player)).toBeLessThan(200 ** 2);
    a.b.time = 1260; run(a, 3); expect(towersLeft(a, 'player')).toBe(3); // 균열이 넘치지 않는다
    hurt(a, a.cores.enemy, 1e7, { ...from(0, u.uid), burn: true }); expect(a.winner).toBeNull(); expect(createArena({ hero: 'ion', seed: 5 }).drill).toBeUndefined();
  }, 180000);
  it('연습 판: 맞지 않은 허수아비에게 피해 없이 건 상태는 제 시간만큼 남고, 맞은 뒤 쉬면 한 번 씻긴다', () => {
    const a = createArena({ hero: 'evan', seed: 5, practice: true }), h = a.heroes[0]; run(a, 3.5);
    const v = bodyOf(a, a.heroes[4])!, home = { ...v.pos }; infect(a, h, v, 3); run(a, 1); expect(blightOf(a, v)).toBe(3); run(a, BLIGHT.sec); expect(blightOf(a, v)).toBe(0);
    infect(a, h, v, 3); hurt(a, v, 40, from(0, h.uid)); run(a, 3.3); expect(v.hp).toBe(v.stats.maxHp); expect(blightOf(a, v)).toBeGreaterThan(0); run(a, 1.5); expect(blightOf(a, v)).toBeGreaterThan(0); infect(a, h, v, 3); run(a, 3.5); expect(blightOf(a, v)).toBe(0); // 체력은 3초 뒤에 차고, 걸린 것은 8초 뒤에 씻긴다
    infect(a, h, v, 2); run(a, 0.5); expect(blightOf(a, v)).toBe(2); // 씻긴 뒤에 새로 걸린 것은 남는다
    fear(a, v, 1.5, { x: home.x - 100, y: home.y }); run(a, 1); expect(feared(a, v)).toBe(true); expect(v.pos.x).toBeGreaterThan(home.x + 30); run(a, 1.2); expect(dist2(v.pos, home)).toBeLessThan(100); // 달아났다가 공포가 끝나면 제자리로
  }, 180000);

  it('스킬마다 제 소리가 있고, 규칙이 알맞은 때에 소리를 적는다', () => {
    for (const k of HERO_KEYS) for (const s of HEROES[k].skills) expect(SKILL_SOUND[s.id], `${k} ${s.id}`).toBeTruthy();
    const a = createArena({ hero: 'velo', seed: 40, teams: { player: ['velo', 'lennox', 'charon'], enemy: ['velo', 'lennox', 'charon'] } }); idle(a);
    const h = a.heroes[0], ids = () => { const c = a.cues.map((x) => x.id); a.cues = []; return c; };
    a.cues = []; h.level = 10; cast(a, h, 1, bodyOf(a, h)!.pos); expect(ids()).toContain('s:spin');
    hurt(a, bodyOf(a, a.heroes[3])!, 1e6, from(0, null)); expect(ids()).toContain('first');
    hurt(a, bodyOf(a, h)!, 1e6, from(4, null)); expect(ids()).toContain('myDeath');
    a.cues = []; while (h.uid === null) stepArena(a); expect(ids()).toContain('respawn');
  }, 180000);

  it('아레나 판 번호는 새것이 앞이고 거꾸로 가지 않는다', () => {
    const n = ARENA_CHANGELOG.map((v) => v.version.split('.').map(Number)).map(([x, y, z]) => x * 1e6 + y * 1e3 + z);
    expect(n).toEqual([...n].sort((x, y) => y - x)); expect(new Set(n).size).toBe(n.length);
  });

  it('포탑은 우리 영웅을 때린 적 영웅을 먼저 노리고, 하늘에 뜬 레녹스는 다치지 않는다', () => {
    const a = createArena({ hero: 'lennox', seed: 6 }); idle(a);
    const me = bodyOf(a, a.heroes[0])!, bait = bodyOf(a, a.heroes[1])!, foe = bodyOf(a, a.heroes[3])!, t = TOWER_POS.enemy[0];
    bait.pos = { x: t.x - 120, y: t.y }; me.pos = { x: t.x - 200, y: t.y + 40 }; foe.pos = { x: t.x + 60, y: t.y - 60 };
    run(a, 0.2);
    const tower = towersOf(a, 'enemy').find((u) => u.pos.x === t.x)!;
    expect(tower.targetUid).toBe(bait.uid);
    hurt(a, foe, 10, from(0, me.uid)); tower.targetUid = null; stepArena(a);
    expect(tower.targetUid).toBe(me.uid);
    give(a, a.heroes[0], 99999, 0); expect(cast(a, a.heroes[0], 3, me.pos)).toBe(true);
    expect(hurt(a, me, 100, from(3, foe.uid))).toBe(0);
    expect(unitOf(a, me.uid)).toBe(me);
  });

  it('넋 사슬에 묶이면 1.2초 동안 움직이지 못한다', () => {
    const a = createArena({ hero: 'charon', seed: 7 }); idle(a);
    const h = a.heroes[0], me = bodyOf(a, h)!, foe = a.heroes[3], fu = bodyOf(a, foe)!;
    give(a, h, 2000, 0); me.pos = { x: 1200, y: 500 }; fu.pos = { x: 1400, y: 500 };
    expect(cast(a, h, 1, fu.pos)).toBe(true); run(a, 0.5);
    foe.move = { x: 1, y: 0 }; const x = fu.pos.x; run(a, 0.6); expect(fu.pos.x).toBe(x);
    run(a, 1.2); expect(fu.pos.x).toBeGreaterThan(x);
  });

  it.each([11, 12, 13])('컴퓨터끼리 붙어도 25분 안에 승부가 난다 (씨앗 %i)', (seed) => {
    const a = createArena({ hero: HERO_KEYS[seed % 3], seed, auto: true });
    run(a, 1500);
    expect(a.winner).not.toBeNull();
    expect(a.heroes.every((h) => Number.isFinite(h.gold) && h.level >= 3)).toBe(true);
    expect(a.b.units.every((u) => Number.isFinite(u.pos.x) && Number.isFinite(u.hp))).toBe(true);
  }, 180000);

  it('지휘형 사령관 다섯: 추격 표시, 되돌림, 북돋움과 고침, 끌어모으기, 강하가 뜻대로 된다', () => {
    const s = duo('skadi'); expect(cast(s.a, s.h, 3, s.u.pos)).toBe(true); for (const f of s.foes) { expect(s.a.info.get(f.uid)!.shownUntil).toBeGreaterThan(s.a.b.time + 6); expect(f.slowFactor).toBeLessThan(1); }
    const c = duo('cecilia'); cast(c.a, c.h, 2, c.u.pos); const hp = c.foes[0].hp, took = hurt(c.a, c.u, 200, from(3, c.foes[0].uid)); expect(hp - c.foes[0].hp).toBeGreaterThan(0); expect(hp - c.foes[0].hp).toBeLessThan(took * 0.36);
    const t = duo('tonica'); const sp = t.mate.stats.moveSpeed; cast(t.a, t.h, 1, t.u.pos); expect(t.mate.stats.moveSpeed).toBeGreaterThan(sp * 1.1); t.mate.hp = 300; cast(t.a, t.h, 3, t.u.pos); run(t.a, 5.5); expect(t.mate.hp).toBeGreaterThan(300 + t.mate.stats.maxHp * 0.12); expect(t.a.b.ultRuns?.length ?? 0).toBe(0);
    const w = duo('ursha'), mid = { x: MAP_W / 2 + 160, y: 530 }; const far = Math.max(...w.foes.map((f) => Math.hypot(f.pos.x - mid.x, f.pos.y - mid.y))); cast(w.a, w.h, 1, mid); run(w.a, 0.8); for (const f of w.foes) expect(Math.hypot(f.pos.x - mid.x, f.pos.y - mid.y)).toBeLessThan(Math.max(50, far)); expect(w.a.props.length).toBe(5); run(w.a, 2); expect(w.a.props.length).toBe(0);
    const v = duo('valkyrie07'), to = { x: v.u.pos.x + 200, y: 520 }; cast(v.a, v.h, 2, to); run(v.a, 0.5); expect(hurt(v.a, v.u, 100, from(3, v.foes[0].uid))).toBe(0); run(v.a, 0.9); expect(Math.abs(v.u.pos.x - to.x)).toBeLessThan(60); expect(v.foes.some((f) => f.hp < f.stats.maxHp)).toBe(true);
  });

  it('포르낙스: 적을 잡아 벼리면 커지고, 여섯 단계에서 멈추며, 쓰러지면 한 단계 식는다', () => {
    const { a, h, u, foes } = duo('fornax'), hp = u.stats.maxHp, atk = u.stats.attackDamage;
    foes[0].hp = 1; hurt(a, foes[0], 50, from(0, u.uid)); expect(h.forge).toBe(1);
    foes[1].hp = 1; hurt(a, foes[1], 50, from(0, u.uid)); expect(h.forge).toBe(2); expect(h.shards).toBe(0); expect(u.stats.maxHp).toBeGreaterThan(hp); expect(u.stats.attackDamage).toBeGreaterThan(atk);
    h.shards = 1000; foes[2].hp = 1; hurt(a, foes[2], 50, from(0, u.uid)); expect(h.forge).toBe(6); expect(h.shards).toBe(0);
    cast(a, h, 3, u.pos); expect(forgeOf(h)).toBe(8); run(a, 6.2); expect(forgeOf(h)).toBe(6);
    hurt(a, u, 99999, from(3, null)); expect(h.forge).toBe(5);
  });

  it('그리다: 눈덩이는 멀리 구를수록 아프고, 급속 동결이 터뜨리며, 느려진 적은 더 아프다', () => {
    const roll = (x: number) => { const { a, h, u, foes } = duo('grida'), f = foes[0]; f.pos = { x: u.pos.x + x, y: u.pos.y }; for (const o of foes.slice(1)) o.pos.y = 900; const hp = f.hp; cast(a, h, 0, f.pos); run(a, 2); expect(a.b.snowballs?.length ?? 0).toBe(0); return hp - f.hp; };
    expect(roll(400)).toBeGreaterThan(roll(200) * 1.1);
    const { a, h, u, foes } = duo('grida'), far = foes[2]; far.pos = { x: u.pos.x + 260, y: u.pos.y }; for (const o of foes.slice(0, 2)) o.pos.y = 900;
    cast(a, h, 0, far.pos); run(a, 0.45); const hp = far.hp; cast(a, h, 2, u.pos); expect(far.hp).toBeLessThan(hp); run(a, 0.1); expect(a.b.snowballs?.length ?? 0).toBe(0);
    const f = foes[0]; f.slowUntil = 0; const x = hurt(a, f, 100, from(0, u.uid)); slow(a, f, 0.3, 2); expect(hurt(a, f, 100, from(0, u.uid)) / x).toBeCloseTo(1.08, 1);
  });

  it('크쉬르: 땅속에 숨으면 떨어진 적은 못 보고, 맞거나 때리면 들킨다. 첫 평타가 더 아프다', () => {
    const { a, h, u, foes } = duo('kshir'); for (const f of foes) f.pos = { x: u.pos.x + 360, y: 500 + 20 * foes.indexOf(f) };
    look(a); expect(seen(a, 'enemy', u)).toBe(true);
    cast(a, h, 1, u.pos); run(a, 0.3); expect(seen(a, 'enemy', u)).toBe(false); expect(seen(a, 'player', u)).toBe(true); expect(a.props.some((p) => p.uid === u.uid)).toBe(true);
    foes[0].pos = { x: u.pos.x + 85, y: u.pos.y }; run(a, 0.12); expect(seen(a, 'enemy', u)).toBe(true);
    for (const f of foes) f.pos.x = u.pos.x + 360; run(a, 1.4); expect(seen(a, 'enemy', u)).toBe(false);
    hurt(a, u, 10, from(3, foes[0].uid)); run(a, 0.2); expect(seen(a, 'enemy', u)).toBe(true);
    const f = foes[0]; f.pos = { x: u.pos.x + 50, y: u.pos.y }; const hp = f.hp; h.attack = true; run(a, 0.5); h.attack = false; expect(f.hp).toBeLessThan(hp); expect(h.hideUntil).toBe(0);
  });

  it('카논: 증거 네 장이면 판결이 내려지고, 카논이 먼저 쓰러지면 없던 일이 된다', () => {
    const one = (die: boolean) => { const { a, h, u, foes } = duo('canon'), f = foes[0]; for (const o of foes.slice(1)) o.pos.y = 900; accuse(a, h, f, 3); expect(a.b.verdicts?.length ?? 0).toBe(0); accuse(a, h, f, 1); expect(a.b.verdicts!.length).toBe(1); const hp = f.hp; if (die) hurt(a, u, 99999, from(3, null)); run(a, 2.7); expect(a.b.verdicts!.length).toBe(0); expect(a.info.get(f.uid)!.proof).toBeUndefined(); return (hp - f.hp) / f.stats.maxHp; };
    expect(one(false)).toBeGreaterThan(0.08); expect(one(true)).toBeLessThanOrEqual(0);
  });

  it('오르: 되감기는 잃은 체력만 되돌리고, 멈춘 적은 피해가 쌓였다가 풀릴 때 터진다', () => {
    const { a, h, u, mate } = duo('orr'); run(a, 1); mate.hp = u.hp = 500; run(a, 0.1); const low = mate.hp;
    cast(a, h, 2, u.pos); expect(mate.hp - low).toBeGreaterThan(200); expect(mate.hp - low).toBeLessThan(mate.stats.maxHp * 0.36);
    run(a, 5); const full = mate.hp; h.cds = h.cds.map(() => 0); cast(a, h, 2, u.pos); expect(mate.hp - full).toBeLessThan(1);
    const z = duo('orr'), f = z.foes[0]; cast(z.a, z.h, 3, f.pos); const hp = f.hp; expect(f.stasisUntil).toBeGreaterThan(z.a.b.time + 1); expect(hurt(z.a, f, 200, from(1, z.mate.uid))).toBe(0); expect(f.hp).toBe(hp);
    run(z.a, 1.6); expect(hp - f.hp).toBeGreaterThan(150); expect(z.a.info.get(f.uid)!.still).toBeUndefined();
  });

  it('로코: 석탄은 떨어진 자리를 불태우고, 선로 위의 우리 편은 빨라지며 곁의 영웅이 낫는다', () => {
    const { a, h, u, foes: [f], mate } = duo('loco'), hp = f.hp;
    cast(a, h, 0, f.pos); run(a, 0.3); expect(f.hp).toBe(hp); run(a, 0.3); const hit = hp - f.hp; expect(hit).toBeGreaterThan(30); run(a, 2); expect(hp - f.hp).toBeGreaterThan(hit + 15);
    // 선로: 8초 동안 남고, 위에 선 우리 편만 25% 빠르다. 다시 깔면 옛 선로는 걷힌다
    const z = duo('loco'), far = z.foes[0]; for (const e of z.foes) e.pos = { x: z.u.pos.x + 900, y: 900 };
    const walk = (who: UnitState, hero: number, sec: number) => { const x0 = who.pos.x; z.a.heroes[hero].move = { x: -1, y: 0 }; run(z.a, sec); z.a.heroes[hero].move = { x: 0, y: 0 }; return x0 - who.pos.x; };
    z.mate.pos = { x: z.u.pos.x - 20, y: z.u.pos.y }; const plain = walk(z.mate, 1, 1); z.mate.pos = { x: z.u.pos.x - 20, y: z.u.pos.y };
    cast(z.a, z.h, 1, { x: z.u.pos.x - 400, y: z.u.pos.y }); expect(z.a.fields.length).toBe(1); expect(z.a.b.rails!.player!.until).toBeCloseTo(z.a.b.time + RAIL.sec, 1);
    const fast = walk(z.mate, 1, 1); expect(fast / plain).toBeGreaterThan(1.2); expect(fast / plain).toBeLessThan(1.3);
    far.pos = { x: z.u.pos.x - 200, y: z.u.pos.y }; expect(railMul(z.a, far)).toBe(1); expect(railMul(z.a, z.mate)).toBe(1.25);
    // 증기 정비: 선로 곁의 우리 영웅은 낫고, 멀리 있으면 낫지 않는다
    far.pos = { x: z.u.pos.x + 900, y: 900 }; z.mate.hp = z.u.hp = 300; const away = bodyOf(z.a, z.a.heroes[2])!; away.pos = { x: z.u.pos.x, y: z.u.pos.y + 420 }; away.hp = 300; run(z.a, 2);
    expect(z.mate.hp - 300).toBeGreaterThan(z.mate.stats.maxHp * 0.015); expect(z.u.hp).toBeGreaterThan(300); expect(away.hp - 300).toBeLessThan(z.mate.hp - 300);
    z.h.cds = [0, 0, 0, 0]; cast(z.a, z.h, 1, { x: z.u.pos.x, y: z.u.pos.y - 400 }); run(z.a, 0.1); expect(z.a.fields.length).toBe(1); run(z.a, RAIL.sec + 0.2); expect(z.a.fields.length).toBe(0); expect(z.a.b.rails).toBeUndefined();
  });
  it('로코: 기적 소리는 밀어내며 느리게 하고, 폭주 기관차는 들이받아 튕긴 뒤 끝에서 터진다', () => {
    const { a, h, u, foes: [f] } = duo('loco'), d0 = Math.sqrt(dist2(f.pos, u.pos)), hp = f.hp;
    cast(a, h, 2, u.pos); run(a, 0.4); expect(hp - f.hp).toBeGreaterThan(20); expect(Math.sqrt(dist2(f.pos, u.pos))).toBeGreaterThan(d0 + 60); expect(f.slowUntil).toBeGreaterThan(a.b.time); expect(f.slowFactor).toBeCloseTo(0.65, 2); expect(stunned(a, f)).toBe(false);
    // 기관차: 길 위의 적은 한 번씩만 맞고 옆으로 밀리며, 끝에 선 적은 폭발에 맞는다. 로코는 제자리에 있다
    const z = duo('loco'), [p, q, r] = z.foes, at = { ...z.u.pos }; p.pos = { x: at.x + 250, y: at.y + 10 }; q.pos = { x: at.x + 800, y: at.y }; r.pos = { x: at.x + 300, y: at.y + 400 };
    const php = p.hp, qhp = q.hp, rhp = r.hp; cast(z.a, z.h, 3, { x: at.x + 500, y: at.y }); const train = z.a.b.units.find((v) => kindOf(z.a, v) === 'decor')!; expect(train.defId).toBe('lc_runaway');
    run(z.a, 0.9); const ram = php - p.hp; expect(ram).toBeGreaterThan(60); expect(Math.abs(p.pos.y - at.y)).toBeGreaterThan(60); expect(q.hp).toBe(qhp); expect(train.pos.x).toBeGreaterThan(at.x + 300);
    run(z.a, 1.2); expect(Math.abs(php - p.hp - ram)).toBeLessThan(20); expect(qhp - q.hp).toBeGreaterThan(ram * 1.3); expect(r.hp).toBe(rhp); expect(z.u.pos.x).toBeCloseTo(at.x, 0); expect(z.a.runs.length).toBe(0); expect(z.a.b.units.some((v) => kindOf(z.a, v) === 'decor' && v.hp > 0)).toBe(false);
    // 내 선로 위에서 보내면 더 세게 받고 더 멀리 간다
    const w = duo('loco'), g = w.foes[0]; g.pos = { x: w.u.pos.x + 250, y: w.u.pos.y }; w.foes[1].pos = w.foes[2].pos = { x: w.u.pos.x, y: 1200 }; const ghp = g.hp;
    cast(w.a, w.h, 1, { x: w.u.pos.x + 400, y: w.u.pos.y }); cast(w.a, w.h, 3, { x: w.u.pos.x + 500, y: w.u.pos.y }); const run0 = w.a.runs[0] as { to: { x: number } }; expect(run0.to.x - w.u.pos.x).toBeGreaterThan(1000);
    run(w.a, 0.9); expect((ghp - g.hp) / ram).toBeGreaterThan(1.2); expect((ghp - g.hp) / ram).toBeLessThan(1.3);
  });
  it('녹스: 흑점 폭발과 빛살 낙하는 뜸을 두고 맞고, 어둠 속의 적은 사거리가 줄며 평타를 더 아프게 맞는다', () => {
    const { a, h, u, foes: [f, g] } = duo('nox'); f.pos = { x: u.pos.x + 300, y: u.pos.y }; const hp = f.hp;
    cast(a, h, 0, f.pos); run(a, 0.4); expect(f.hp).toBe(hp); run(a, 0.4); expect(hp - f.hp).toBeGreaterThan(60);
    const hp2 = f.hp; cast(a, h, 2, f.pos); run(a, 2.2); expect(hp2 - f.hp).toBeGreaterThan(40); 
    // 일식: 안에 든 적만 사거리가 30% 줄고, 걷히면 돌아온다
    const z = duo('nox'), [p, q] = z.foes, r0 = q.stats.attackRange, pr = p.stats.attackRange; q.pos = { x: z.u.pos.x + 150, y: z.u.pos.y }; p.pos = { x: z.u.pos.x + 150, y: z.u.pos.y + 600 };
    const shot = (t: UnitState) => { z.u.cooldown = 0; expect(strike(z.a, z.u, t)).toBe(true); return z.a.b.projectiles.at(-1)!.damage; };
    run(z.a, 0.1); const lit = shot(q);
    cast(z.a, z.h, 1, q.pos); run(z.a, 0.1); expect(q.stats.attackRange).toBeCloseTo(r0 * 0.7, 5); expect(p.stats.attackRange).toBe(pr); expect(z.u.stats.attackRange).toBe(210); expect(z.a.info.get(q.uid)!.dim).toBe(true);
    // 그늘 사냥: 어둠 속의 적에게 평타가 12% 더 아프다
    const dark = shot(q); expect(lit).toBeGreaterThan(20); expect(dark / lit).toBeCloseTo(1.12, 5);
    q.pos = { x: z.u.pos.x + 150, y: z.u.pos.y + 600 }; run(z.a, 0.1); expect(q.stats.attackRange).toBe(r0); q.pos = { x: z.u.pos.x + 150, y: z.u.pos.y }; run(z.a, 0.1); expect(q.stats.attackRange).toBeCloseTo(r0 * 0.7, 5);
    run(z.a, DARK.sec); expect(z.a.fields.length).toBe(0); expect(q.stats.attackRange).toBe(r0); expect(z.a.dim).toBe(false); expect(g.hp).toBeGreaterThan(0);
  });
  it('녹스: 어둠 속의 우리 영웅은 바짝 다가온 적에게만 보이고, 개기 일식의 어둠은 녹스를 따라다닌다', () => {
    const { a, h, u, foes, mate } = duo('nox'); const third = bodyOf(a, a.heroes[2])!;
    for (const [i, f] of foes.entries()) f.pos = { x: u.pos.x + 330, y: u.pos.y + i * 30 }; mate.pos = { x: u.pos.x - 30, y: u.pos.y + 40 }; third.pos = { x: u.pos.x - 270, y: u.pos.y };
    run(a, 0.2); expect(seen(a, 'enemy', u)).toBe(true);
    cast(a, h, 1, { x: u.pos.x - 60, y: u.pos.y }); a.info.get(u.uid)!.shownUntil = 0; run(a, 0.2); expect(seen(a, 'enemy', u)).toBe(false); expect(seen(a, 'enemy', mate)).toBe(false); expect(seen(a, 'enemy', third)).toBe(true); expect(seen(a, 'player', u)).toBe(true);
    foes[0].pos = { x: u.pos.x + 90, y: u.pos.y }; run(a, 0.2); expect(seen(a, 'enemy', u)).toBe(true);
    // 어둠 속에서도 스킬을 쓰면 잠깐 드러난다
    foes[0].pos = { x: u.pos.x + 330, y: u.pos.y }; run(a, 1.8); expect(seen(a, 'enemy', u)).toBe(false); cast(a, h, 0, foes[0].pos); run(a, 0.1); expect(seen(a, 'enemy', u)).toBe(true);
    // 개기 일식: 8초 동안 녹스를 따라 움직인다
    const z = duo('nox'); cast(z.a, z.h, 3, z.u.pos); const f = z.a.fields[0]; expect(f.r).toBe(460); expect(f.until - z.a.b.time).toBeCloseTo(DARK.ult * fxOf(z.h, 3), 1); expect(z.a.info.get(z.foes[0].uid)!.dim ?? (run(z.a, 0.1), z.a.info.get(z.foes[0].uid)!.dim)).toBe(true);
    z.h.move = { x: -1, y: 0 }; run(z.a, 2); expect(dist2(z.a.fields[0].pos, z.u.pos)).toBeLessThan(25); expect(z.a.fields[0].pos.x).toBeLessThan(f.pos.x + 1); z.h.move = { x: 0, y: 0 }; run(z.a, DARK.ult * fxOf(z.h, 3) - 1.8); expect(z.a.fields.length).toBe(0);
  });
  it('루엔: 씨앗은 싹·덤불·나무로 자라며 제 몫을 하고, 셋까지만 서며, 적이 부술 수 있다', () => {
    const { a, h, u, foes: [f], mate } = duo('ruen'), bed = { x: u.pos.x - 40, y: u.pos.y + 60 }; for (const e of a.heroes.slice(3)) bodyOf(a, e)!.pos = { x: u.pos.x + 900, y: 900 };
    cast(a, h, 0, bed); const pl = plantsOf(a, h)[0], i = a.info.get(pl.uid)!; expect(pl.defId).toBe('ru_sprout'); expect(kindOf(a, pl)).toBe('plant'); expect(pl.stats.moveSpeed).toBe(0);
    // 싹: 둘레의 우리 영웅을 고친다
    mate.pos = { x: bed.x - 50, y: bed.y }; mate.hp = 300; run(a, 2); expect(mate.hp - 300).toBeGreaterThan(mate.stats.maxHp * 0.02);
    // 덤불: 둘레의 적을 찌르고 느리게 한다. 밀리지도 묶이지도 않는다
    run(a, GARDEN.stay[0] - 2 + 0.1); expect(pl.defId).toBe('ru_bush'); expect(i.plant!.stage).toBe(1); f.pos = { x: bed.x + 80, y: bed.y }; const hp = f.hp; run(a, 1.2); expect(hp - f.hp).toBeGreaterThan(10); expect(f.slowFactor).toBeCloseTo(0.7, 2); expect(f.slowUntil).toBeGreaterThan(a.b.time);
    const at = { ...pl.pos }; stun(a, pl, 2); slow(a, pl, 0.5, 2); expect(stunned(a, pl)).toBe(false); expect(dist2(pl.pos, at)).toBe(0);
    // 나무: 열매를 던진다 (잠깐 뒤 떨어진다). 10초 뒤 시든다
    f.pos = { x: bed.x + 240, y: bed.y }; run(a, GARDEN.stay[1] - 1.1); expect(pl.defId).toBe('ru_tree'); const hp2 = f.hp; run(a, 3); expect(hp2 - f.hp).toBeGreaterThan(30); run(a, GARDEN.stay[2]); expect(pl.hp).toBe(0); expect(plantsOf(a, h).length).toBe(0);
    // 셋까지: 넷째를 심으면 맨 먼저 심은 것이 시든다
    const first = (h.cds = [0, 0, 0, 0], cast(a, h, 0, bed), plantsOf(a, h)[0]); for (let k = 1; k <= 3; k++) { h.cds = [0, 0, 0, 0]; cast(a, h, 0, { x: bed.x + k * 40, y: bed.y + 40 }); } expect(plantsOf(a, h).length).toBe(GARDEN.max); expect(first.hp).toBe(0);
    // 적이 부술 수 있고, 부숴도 경험치·골드를 주지 않는다
    const e = a.heroes[3], weed = plantsOf(a, h)[0], xp = e.xp, gold = e.gold, kills = e.kills; expect(hurt(a, weed, 99999, from(3, e.uid))).toBeGreaterThan(0); expect(weed.hp).toBe(0); expect(e.xp).toBe(xp); expect(e.gold).toBe(gold); expect(e.kills).toBe(kills);
    run(a, 0.2); expect(a.b.units.includes(weed)).toBe(false);
  });
  it('루엔: 덩굴 그물은 묶고, 거름은 고치며 식물을 키우고, 한철은 모두 나무로 만들고 꽃가루 폭풍을 부른다. 서 있으면 덜 아프다', () => {
    const { a, h, u, foes: [f], mate } = duo('ruen'); f.pos = { x: u.pos.x + 300, y: u.pos.y }; const hp = f.hp;
    cast(a, h, 1, f.pos); run(a, 0.3); expect(f.hp).toBe(hp); run(a, 0.2); expect(hp - f.hp).toBeGreaterThan(20); expect(stunned(a, f)).toBe(true); run(a, 1.1); expect(stunned(a, f)).toBe(false);
    // 거름: 자리 안의 우리 영웅을 고치고 내 식물을 한 단계 키운다. 나무는 더 오래 산다
    for (const e of a.heroes.slice(3)) bodyOf(a, e)!.pos = { x: u.pos.x + 900, y: 900 };
    const bed = { x: u.pos.x - 60, y: u.pos.y + 40 }; cast(a, h, 0, bed); const pl = plantsOf(a, h)[0], pi = a.info.get(pl.uid)!.plant!; mate.pos = { x: bed.x - 40, y: bed.y }; mate.hp = 300;
    cast(a, h, 2, bed); expect(mate.hp - 300).toBeGreaterThanOrEqual(GARDEN.mend); expect(pi.stage).toBe(1); expect(pl.defId).toBe('ru_bush'); expect(autoAim(a, h, 2)).toBeTruthy();
    h.cds = [0, 0, 0, 0]; cast(a, h, 2, bed); expect(pi.stage).toBe(2); const end = pi.next; h.cds = [0, 0, 0, 0]; cast(a, h, 2, bed); expect(pi.next - end).toBeCloseTo(GARDEN.more, 5);
    // 한철: 싹도 곧바로 나무가 되고, 폭풍 안의 적은 느려지며 피해를 10% 더 받고, 우리 영웅은 낫는다
    const z = duo('ruen'), [p, q] = z.foes; q.pos = { x: z.u.pos.x, y: z.u.pos.y + 700 }; z.foes[2].pos = { x: z.u.pos.x, y: z.u.pos.y + 740 };
    cast(z.a, z.h, 0, { x: z.u.pos.x - 80, y: z.u.pos.y }); expect(plantsOf(z.a, z.h)[0].defId).toBe('ru_sprout'); cast(z.a, z.h, 3, z.u.pos); expect(plantsOf(z.a, z.h)[0].defId).toBe('ru_tree'); expect(z.a.fields[0].kind).toBe('pollen');
    z.u.hp = 300; run(z.a, 0.2); expect(p.slowFactor).toBeCloseTo(0.75, 2); expect(p.slowUntil).toBeGreaterThan(z.a.b.time); expect(q.slowUntil).toBeLessThan(z.a.b.time);
    const pa = z.a.info.get(p.uid)!.armor, qa = z.a.info.get(q.uid)!.armor; z.a.info.get(p.uid)!.armor = z.a.info.get(q.uid)!.armor = 0; p.shield = q.shield = 0;
    const inside = hurt(z.a, p, 100, from(1, z.mate.uid)), outside = hurt(z.a, q, 100, from(1, z.mate.uid)); const own = (u: typeof p) => z.a.heroes[z.a.info.get(u.uid)!.hero!].def.cls === 'bulwark' ? 1 - CLASS_RULE.bulwark.self : 1; expect((inside / own(p)) / (outside / own(q))).toBeCloseTo(1.1, 2); z.a.info.get(p.uid)!.armor = pa; z.a.info.get(q.uid)!.armor = qa;
    run(z.a, 2); expect(z.u.hp - 300).toBeGreaterThan(z.u.stats.maxHp * 0.015); run(z.a, SEASON.sec); expect(z.a.fields.length).toBe(0);
    // 서두르지 않는 걸음: 1.5초 넘게 서 있으면 8% 덜 받고, 걸으면 사라진다
    const w = duo('ruen'); for (const e of w.foes) e.pos = { x: w.u.pos.x + 900, y: 900 }; w.h.move = { x: -1, y: 0 }; run(w.a, 0.3); w.h.move = { x: 0, y: 0 }; w.u.shield = 0;
    const moving = hurt(w.a, w.u, 100, from(3, w.foes[0].uid)); run(w.a, 1); expect(hurt(w.a, w.u, 100, from(3, w.foes[0].uid))).toBeCloseTo(moving, 5); run(w.a, 0.7); expect(hurt(w.a, w.u, 100, from(3, w.foes[0].uid)) / moving).toBeCloseTo(0.92, 2);
  });
  it('땅에 남는 자리와 식물은 수가 묶여 있고, 컴퓨터도 새 스킬을 쓴다', () => {
    const { a, h } = duo('nox'); for (let k = 0; k < 30; k++) addField(a, { kind: 'dark', hero: h.id, side: 'player', pos: { x: 500 + k * 10, y: 500 }, r: 50, until: a.b.time + 99 }); expect(a.fields.length).toBe(FIELD_MAX);
    // 컴퓨터끼리 붙인 판: 세 영웅이 스킬을 모두 쓰고, 판이 멈추지 않으며, 자리와 식물이 쌓이지 않는다
    const z = createArena({ hero: 'loco', seed: 3, auto: true, teams: { player: ['loco', 'nox', 'ruen'], enemy: ['ruen', 'loco', 'nox'] } }), used = new Set<string>(); let top = 0, plants = 0;
    for (const o of z.heroes) give(z, o, 6000, 0);
    while (z.b.time < 240 && !z.winner) { stepArena(z); for (const c of z.cues) if (c.id.startsWith('s:')) used.add(c.id.slice(2)); z.cues = []; top = Math.max(top, z.fields.length); plants = Math.max(plants, z.b.units.filter((v) => v.hp > 0 && kindOf(z, v) === 'plant').length); }
    for (const k of ['loco', 'nox', 'ruen'] as const) for (const s of HEROES[k].skills) expect(used.has(s.id), s.name).toBe(true);
    expect(top).toBeLessThanOrEqual(FIELD_MAX); expect(plants).toBeGreaterThan(0); expect(plants).toBeLessThanOrEqual(GARDEN.max * 2);
    for (const v of z.b.units) { expect(Number.isFinite(v.pos.x + v.pos.y + v.hp)).toBe(true); expect(v.stats.attackRange).toBeGreaterThanOrEqual(0); }
  }, 180000);

  it('베스파: 포자는 터진 뒤 구름으로 남고, 포식 광란은 곁의 우리 영웅에게도 흡혈과 공격 속도를 준다. 유충 피해는 흡혈에 치지 않는다', () => {
    const { a, h, u, foes: [f], mate } = duo('vespa'); f.pos = { x: u.pos.x + 300, y: u.pos.y }; const hp = f.hp;
    cast(a, h, 0, f.pos); run(a, 0.3); expect(f.hp).toBe(hp); expect(a.clouds.length).toBe(0); run(a, 0.3); const hit = hp - f.hp; expect(hit).toBeGreaterThan(20); expect(a.clouds[0].kind).toBe('spore');
    run(a, 2); expect(hp - f.hp).toBeGreaterThan(hit + 20); expect(f.slowUntil).toBeLessThan(a.b.time); run(a, CLOUD.sec); expect(a.clouds.length).toBe(0);
    // 포식 광란: 닿는 우리 영웅만 받고, 5초 뒤 사라진다
    const z = duo('vespa'), far = bodyOf(z.a, z.a.heroes[2])!; far.pos = { x: z.u.pos.x - 700, y: z.u.pos.y }; const cd0 = z.mate.stats.attackCooldown;
    cast(z.a, z.h, 1, z.u.pos); expect(z.a.heroes[1].boosts.find((x) => x.id === 'feast')!.steal).toBe(BROOD.steal); expect(z.h.boosts.some((x) => x.id === 'feast')).toBe(true); expect(z.a.heroes[2].boosts.some((x) => x.id === 'feast')).toBe(false);
    expect(z.mate.stats.attackCooldown).toBeLessThan(cd0); run(z.a, BROOD.feast + 0.2); expect(z.a.heroes[1].boosts.some((x) => x.id === 'feast')).toBe(false); expect(z.mate.stats.attackCooldown).toBeCloseTo(cd0, 5);
    // 기생 흡수: 준 피해의 12%를 되찾는다. 유충이 준 피해는 치지 않는다
    const w = duo('vespa'), g = w.foes[0]; for (const e of w.foes) e.pos = { x: w.u.pos.x + 400, y: w.u.pos.y }; w.u.hp = 300; w.a.info.get(g.uid)!.armor = 0; g.shield = 0;
    const d = hurt(w.a, g, 100, from(0, w.u.uid)); expect(w.u.hp - 300).toBeCloseTo(d * 0.12, 3);
    cast(w.a, w.h, 2, g.pos); run(w.a, 0.4); expect(w.a.b.units.filter((v) => kindOf(w.a, v) === 'larva').length).toBe(0); run(w.a, 0.2);
    const brood = w.a.b.units.filter((v) => kindOf(w.a, v) === 'larva'); expect(brood.length).toBe(BROOD.n); expect(brood[0].side).toBe('player');
    w.u.hp = 300; const dealt = w.h.dealt; hurt(w.a, g, 100, from(0, brood[0].uid)); expect(w.h.dealt).toBeGreaterThan(dealt); expect(w.u.hp).toBeLessThan(300.5);
    const before = w.h.dealt; run(w.a, 3); expect(w.h.dealt).toBeGreaterThan(before + 20); run(w.a, BROOD.sec - 3); expect(w.a.b.units.some((v) => kindOf(w.a, v) === 'larva')).toBe(false);
  });
  it('베스파: 군락 점령은 단단한 병사 셋을 12초 동안 빼앗고, 골드와 경험치는 빼앗을 때 한 번만 준다. 적 영웅은 다치고 묶인다', () => {
    const { a, h, u, foes: [f, g] } = duo('vespa'), at = { x: u.pos.x + 300, y: u.pos.y }; f.pos = { x: at.x + 60, y: at.y }; g.pos = { x: at.x, y: at.y + 700 }; a.heroes[1].level; 
    const mk = (kind: 'melee' | 'siege', hp: number, k: number) => addUnit(a, kind === 'siege' ? 'ug_lancer' : 'ug_shield', 'enemy', 'enemyAI', { x: at.x - 40 + k * 25, y: at.y + 40 - k * 20 }, { kind, hero: null, armor: 0, xp: 30, gold: 20, splash: 0 }, { hp, atk: 20, cd: 1, range: 40, speed: 100, body: 10 });
    const troops = [mk('melee', 300, 0), mk('melee', 300, 1), mk('siege', 800, 2), mk('melee', 900, 3)], beast = a.b.units.find((v) => kindOf(a, v) === 'beast'); run(a, 0.1);
    const gold = h.gold, xp = h.xp + h.level * 1e6, cs = h.cs, fhp = f.hp, ghp = g.hp;
    cast(a, h, 3, at); run(a, BROOD.at - 0.2); expect(troops.every((t) => t.side === 'enemy')).toBe(true); run(a, 0.3);
    const mine = troops.filter((t) => t.side === 'player'); expect(mine.length).toBe(BROOD.take); expect(troops[0].side === 'enemy' || troops[1].side === 'enemy').toBe(true); expect(troops[2].side).toBe('player'); expect(troops[3].side).toBe('player');
    expect(h.gold - gold).toBeGreaterThanOrEqual(60); expect(h.xp + h.level * 1e6).toBeGreaterThanOrEqual(xp); expect(h.cs - cs).toBe(3); expect(fhp - f.hp).toBeGreaterThan(100); expect(stunned(a, f)).toBe(true); expect(g.hp).toBeGreaterThanOrEqual(ghp - 1); expect(beast === undefined || beast.side !== 'player').toBe(true);
    for (const t of mine) { expect(a.info.get(t.uid)!.thrall!.until).toBeCloseTo(a.b.time + BROOD.takeSec * fxOf(h, 3), 0); expect(seen(a, 'player', t)).toBe(true); expect(t.targetUid === null || unitOf(a, t.targetUid)?.side !== 'player').toBe(true); }
    // 빼앗긴 병사를 옛 주인이 쓰러뜨려도 얻는 것이 없다
    const e = a.heroes[3], eg = e.gold, ex = e.xp, ec = e.cs; hurt(a, mine[0], 99999, from(3, f.uid)); expect(mine[0].hp).toBe(0); expect(e.gold).toBe(eg); expect(e.xp).toBe(ex); expect(e.cs).toBe(ec);
    // 우리 편으로 싸우고, 시간이 다하면 사라진다
    run(a, 1.5); expect(stunned(a, f)).toBe(false); const left = mine.slice(1); expect(left.every((t) => t.hp > 0 && t.side === 'player')).toBe(true); const g2 = h.gold; run(a, BROOD.takeSec * fxOf(h, 3)); expect(left.every((t) => t.hp <= 0)).toBe(true); expect(a.thralls).toBe(0); expect(h.gold - g2).toBeLessThan(40);
  });
  it('케흐트: 허물 벽은 셋이 서서 병사를 끌고, 깨지면 독 가루를 뿜으며, 여섯까지만 선다. 포탑과 영웅은 속지 않는다', () => {
    const { a, h, u, foes: [f] } = duo('kecht'); for (const e of a.heroes.slice(3)) bodyOf(a, e)!.pos = { x: u.pos.x + 900, y: 900 };
    const at = { x: u.pos.x + 200, y: u.pos.y }; cast(a, h, 0, at); run(a, 0.3); expect(husksOf(a, h).length).toBe(0); run(a, 0.2); const mine = husksOf(a, h); expect(mine.length).toBe(3); expect(kindOf(a, mine[0])).toBe('husk'); expect(mine[0].stats.maxHp).toBe(Math.round(huskHp(h)));
    // 길을 막지 않고, 밀리거나 묶이지 않는다
    const p0 = { ...mine[1].pos }; stun(a, mine[1], 2); expect(stunned(a, mine[1])).toBe(false); u.pos = { ...mine[1].pos }; run(a, 0.2); expect(dist2(mine[1].pos, p0)).toBe(0); expect(dist2(u.pos, p0)).toBeLessThan(4); u.pos = { x: at.x - 200, y: at.y };
    // 병사는 곁의 허물부터 친다. 영웅(컴퓨터)과 포탑은 고르지 않는다
    const foe = addUnit(a, 'ug_shield', 'enemy', 'enemyAI', { x: at.x + 90, y: at.y }, { kind: 'melee', hero: null, armor: 0, xp: 30, gold: 20, splash: 0 }, { hp: 400, atk: 30, cd: 0.6, range: 40, speed: 100, body: 10 });
    u.pos = { x: at.x + 60, y: at.y + 50 }; run(a, 1.2); expect(kindOf(a, unitOf(a, foe.targetUid)!)).toBe('husk'); expect(mine.some((k) => k.hp < k.stats.maxHp)).toBe(true); expect(lureFor(a, foe)).toBeTruthy();
    a.heroes[3].ai = true; f.pos = { x: at.x + 60, y: at.y - 20 }; u.pos = { x: at.x - 600, y: at.y }; look(a); expect(pickTarget(a, a.heroes[3], f, 300) === null || kindOf(a, pickTarget(a, a.heroes[3], f, 300)!) !== 'husk').toBe(true); a.heroes[3].ai = false; f.pos = { x: u.pos.x + 900, y: 900 };
    // 깨지면 독 가루: 4초 동안 남고, 부순 쪽은 골드·경험치를 얻지 못한다
    const e = a.heroes[3], eg = e.gold, ex = e.xp; hurt(a, mine[0], 99999, from(3, null)); expect(a.clouds.filter((c) => c.kind === 'venom').length).toBe(1); expect(e.gold).toBe(eg); expect(e.xp).toBe(ex); expect(a.info.get(mine[0].uid)!.husk!.end).toBe('smash');
    const fh = foe.hp; foe.pos = { ...mine[0].pos }; run(a, 1.2); expect(foe.hp).toBeLessThan(fh);
    // 시간이 다하면 독 없이 바스러진다
    const n = a.clouds.length; run(a, HUSK.wall); expect(husksOf(a, h).length).toBe(0); expect(a.clouds.filter((c) => a.b.time < c.until).length).toBeLessThanOrEqual(n); expect(a.info.get(mine[2].uid)!.husk!.end).toBe('fade');
    // 여섯까지: 일곱째부터는 가장 먼저 세운 것이 바스러진다
    for (let k = 0; k < 3; k++) { h.cds = [0, 0, 0, 0]; cast(a, h, 0, { x: at.x - 300 + k * 30, y: at.y + 200 }); run(a, 0.5); } expect(husksOf(a, h).length).toBe(HUSK.max); expect(a.clouds.filter((c) => c.kind === 'venom' && a.b.time < c.until).length).toBe(0);
  });
  it('케흐트: 탈피는 허물을 남기고 빨라지며 다쳤을 때만 낫고, 독 껍질은 허물을 모두 터뜨리되 독은 한 겹만 든다. 새 살로 스스로 낫는다', () => {
    const { a, h, u, foes: [f], mate } = duo('kecht'); for (const e of a.heroes.slice(3)) bodyOf(a, e)!.pos = { x: u.pos.x + 900, y: 900 };
    // 새 살: 초마다 0.4%
    run(a, 7); u.hp = 500; mate.hp = 500; run(a, 2); expect((u.hp - 500) / u.stats.maxHp - (mate.hp - 500) / mate.stats.maxHp).toBeCloseTo(HUSK.regen * 2, 3);
    // 탈피: 체력이 절반 위면 낫지 않고, 아래면 18% 낫는다
    u.hp = u.stats.maxHp * 0.9; const sp = u.stats.moveSpeed; cast(a, h, 1, u.pos); expect(u.hp).toBeLessThan(u.stats.maxHp * 0.91); expect(u.stats.moveSpeed).toBeCloseTo(sp * 1.25, 1); const k = husksOf(a, h)[0]; expect(k.stats.maxHp).toBe(Math.round(u.stats.maxHp * HUSK.shedHp)); expect(dist2(k.pos, u.pos)).toBe(0);
    h.cds = [0, 0, 0, 0]; u.hp = u.stats.maxHp * 0.3; cast(a, h, 1, u.pos); expect(u.hp / u.stats.maxHp).toBeCloseTo(0.48, 2); run(a, HUSK.haste + 0.2); expect(u.stats.moveSpeed).toBeCloseTo(sp, 1);
    // 독 껍질: 겹친 허물 둘이 터져도 독은 한 겹
    f.pos = { x: u.pos.x + 30, y: u.pos.y }; a.info.get(f.uid)!.armor = 0; f.shield = 0; expect(husksOf(a, h).length).toBe(2); cast(a, h, 2, u.pos); run(a, 0.35); expect(husksOf(a, h).length).toBe(0); expect(a.clouds.filter((c) => c.kind === 'venom').length).toBe(2);
    const one = hurt(a, f, venomOf(h), from(0, u.uid)); f.hp = f.stats.maxHp; const hp = f.hp; run(a, 0.5); const took = hp - f.hp; expect(one).toBeGreaterThan(5); expect(took).toBeGreaterThan(one * 0.8); expect(took).toBeLessThan(one * 1.3);
    // 허물이 없으면 제자리에서 터진다
    run(a, CLOUD.sec + 1); expect(a.clouds.length).toBe(0); h.cds = [0, 0, 0, 0]; cast(a, h, 2, u.pos); run(a, 0.35); expect(a.clouds.length).toBe(1); expect(dist2(a.clouds[0].pos, u.pos)).toBeLessThan(4);
  });
  it('케흐트: 대탈피는 곁의 우리 영웅을 고치고 허물 다섯을 상한 밖으로 세우며 독 가루를 2배로 만든다. 괴수는 허물에 한 번만 속는다', () => {
    const { a, h, u, foes: [f], mate } = duo('kecht'); for (const e of a.heroes.slice(3)) bodyOf(a, e)!.pos = { x: u.pos.x + 900, y: 900 };
    const far = bodyOf(a, a.heroes[2])!; far.pos = { x: u.pos.x - 700, y: u.pos.y }; 
    for (let k = 0; k < 2; k++) { h.cds = [0, 0, 0, 0]; cast(a, h, 0, { x: u.pos.x - 200, y: u.pos.y + 150 + k * 40 }); run(a, 0.5); } expect(husksOf(a, h).length).toBe(6);
    far.hp = 300; mate.hp = 300; u.hp = 300; cast(a, h, 3, { x: u.pos.x + 100, y: u.pos.y }); run(a, 0.7); expect(mate.hp).toBeLessThan(330); run(a, 0.2);
    expect(mate.hp - 300).toBeGreaterThan(mate.stats.maxHp * 0.17); expect(u.hp - 300).toBeGreaterThan(u.stats.maxHp * 0.17); expect(far.hp).toBeLessThan(340); expect(a.heroes[1].boosts.some((x) => x.id === 'shed')).toBe(true);
    expect(husksOf(a, h).length).toBe(6 + HUSK.ult); expect(h.moltUntil).toBeCloseTo(a.b.time + HUSK.moltSec * fxOf(h, 3), 0);
    // 2배 독
    f.pos = { x: u.pos.x + 30, y: u.pos.y }; a.info.get(f.uid)!.armor = 0; f.shield = 0; h.cds = [0, 0, 0, 0]; cast(a, h, 2, u.pos); run(a, 0.35); const one = hurt(a, f, venomOf(h), from(0, u.uid)); f.hp = f.stats.maxHp; const hp = f.hp; run(a, 0.5); expect((hp - f.hp) / one).toBeGreaterThan(1.7); expect((hp - f.hp) / one).toBeLessThan(2.3);
    run(a, HUSK.moltSec + 1); expect(a.clouds.length).toBe(0); expect(husksOf(a, h).length).toBe(0);
    // 괴수: 싸우는 중에 곁에 선 허물을 한 번만 친다
    const z = duo('kecht'), beast = z.a.b.units.find((v) => kindOf(z.a, v) === 'beast');
    if (beast) { const bi = z.a.info.get(beast.uid)!; z.u.pos = { x: beast.pos.x + 80, y: beast.pos.y }; z.u.hp = z.u.stats.maxHp; hurt(z.a, beast, 10, from(0, z.u.uid)); cast(z.a, z.h, 1, z.u.pos); const k1 = husksOf(z.a, z.h)[0]; run(z.a, 0.6); expect(bi.rage).toBe(k1.uid); expect(bi.fooled).toBe(true);
      k1.hp = 0; run(z.a, 0.5); z.h.cds = [0, 0, 0, 0]; z.u.hp = z.u.stats.maxHp; cast(z.a, z.h, 1, z.u.pos); run(z.a, 0.6); expect(bi.rage === null || kindOf(z.a, unitOf(z.a, bi.rage)!) !== 'husk').toBe(true); }
  });
  it('구름과 허물은 수가 묶여 있고, 컴퓨터도 베스파·케흐트의 스킬을 모두 쓴다', () => {
    const { a, h } = duo('kecht'); for (let k = 0; k < 40; k++) addCloud(a, { kind: 'venom', hero: h.id, side: 'player', pos: { x: 500 + k * 10, y: 500 }, r: 50, dmg: 1 }); expect(a.clouds.length).toBe(CLOUD_MAX);
    const z = createArena({ hero: 'vespa', seed: 4, auto: true, teams: { player: ['vespa', 'kecht', 'velo'], enemy: ['kecht', 'vespa', 'halvar'] } }), used = new Set<string>(); let top = 0, husks = 0, took = 0;
    for (const o of z.heroes) give(z, o, 6000, 0);
    while (z.b.time < 300 && !z.winner) { stepArena(z); for (const c of z.cues) if (c.id.startsWith('s:')) used.add(c.id.slice(2)); z.cues = []; top = Math.max(top, z.clouds.length); husks = Math.max(husks, z.b.units.filter((v) => v.hp > 0 && kindOf(z, v) === 'husk').length); took = Math.max(took, z.thralls); }
    for (const k of ['vespa', 'kecht'] as const) for (const s of HEROES[k].skills) expect(used.has(s.id), s.name).toBe(true);
    expect(top).toBeLessThanOrEqual(CLOUD_MAX); expect(husks).toBeGreaterThan(0); expect(husks).toBeLessThanOrEqual((HUSK.max + HUSK.ult) * 2); expect(took).toBeLessThanOrEqual(BROOD.take * 2);
    for (const v of z.b.units) expect(Number.isFinite(v.pos.x + v.pos.y + v.hp)).toBe(true);
  }, 180000);

  it('균열 범람: 외길 전장에서는 16분에 넘쳐, 포탑이 하나도 무너지지 않았어도 20분 안에 끝난다', () => {
    const make = (map: MapId, rule: RuleKey = 'std') => createArena({ hero: 'velo', seed: 5, auto: true, map, rule });
    for (const map of MAP_IDS) expect(floodAt(make(map)), map).toBe(MAPS[map].roads.length > 1 ? 1200 : 960);
    expect(floodAt(make('horizon', 'blitz'))).toBe(480); // 규칙이 더 이르면 규칙대로
    const gate = make('horizon'); gate.gate = {} as ArenaState['gate']; expect(floodAt(gate)).toBe(1200); // 관문은 그대로
    for (const map of ['horizon', 'solis'] as const) {
      const a = make(map); a.b.time = 890; const burn = (s: number) => { for (let i = 0; i < s * 30 && !a.winner; i++) { a.b.time += 1 / 30; flood(a); } };
      burn(12); expect(a.feed.some((f) => f.text.includes('1분 뒤 균열이')), map).toBe(true); expect(towersOf(a, 'player').every((t) => t.hp === t.stats.maxHp)).toBe(true);
      burn(60); expect(towersOf(a, 'player').some((t) => t.hp < t.stats.maxHp), map).toBe(true); burn(240); expect(a.winner, map).not.toBeNull(); expect(a.b.time, map).toBeLessThan(1200);
    }
  });
  it('균열 범람: 길이 여럿이면 20분부터 맨 앞 건물이 타들어 가고, 건물을 더 남긴 쪽이 이긴다', () => {
    const a = createArena({ hero: 'velo', seed: 5, auto: true, map: 'sylvan' }), T = (s: 'player' | 'enemy') => a.b.units.filter((u) => u.side === s && u.hp > 0 && a.info.get(u.uid)?.kind === 'tower').sort((x, y) => a.info.get(x.uid)!.tier! - a.info.get(y.uid)!.tier!);
    const lost = T('enemy')[0]; lost.hp = 0; a.b.time = 1199; const burn = (s: number) => { for (let i = 0; i < s * 30 && !a.winner; i++) { a.b.time += 1 / 30; flood(a); } };
    const p0 = T('player')[0].hp; burn(0.9); expect(T('player')[0].hp).toBe(p0); burn(3); expect(T('player')[0].hp).toBeLessThan(p0); burn(270); expect(a.winner).toBe('player'); expect(a.b.time).toBeLessThan(1500); // 남은 건물 다섯이 50초씩
  });

  it('본진은 포탑보다 멀리 닿는 불덩이로 다가온 영웅과 곁의 적까지 때리고, 이어 맞을수록 아프다', () => {
    const a = createArena({ hero: 'velo', seed: 3, teams: { player: ['velo', 'lennox', 'charon'], enemy: ['velo', 'lennox', 'charon'] } }); idle(a);
    for (const u of a.b.units) if (kindOf(a, u) === 'tower') u.hp = 0;
    const me = bodyOf(a, a.heroes[0])!, pal = bodyOf(a, a.heroes[1])!, c = a.cores.enemy;
    const hold = () => { me.pos = { x: c.pos.x - 390, y: c.pos.y }; pal.pos = { x: c.pos.x - 420, y: c.pos.y + 45 }; };
    for (const u of [me, pal]) u.stats.maxHp = u.hp = 90000;
    const hits: number[] = []; let was = me.hp;
    for (let i = 0; i < 240; i++) { hold(); stepArena(a); if (was - me.hp > 40) hits.push(was - me.hp); was = me.hp; }
    expect(hits.length).toBeGreaterThan(4);
    expect(hits[3]).toBeGreaterThan(hits[0] * 1.3);
    expect(pal.hp).toBeLessThan(pal.stats.maxHp);
  });

  it('스킬 동작: 모든 자세가 이어지고, 끝나면 놓아 주며, 쓰러지는 자세가 있다', () => {
    for (const k of HERO_KEYS) {
      const id = HEROES[k].unitId, n = poseList(id).length;
      if (HEROES[k].born) continue; // 새로 태어난 몸은 옛 모형이 없고 hero/ 의 동작만 쓴다 (arenaModels 시험)
      if (['kaya', 'muyoung', 'sigur'].includes(k)) { expect(KITS[id], id).toBeUndefined(); continue; } // 원작에 제 몸이 있지만 아레나에서는 hero/ 의 동작만 쓴다
      expect(KITS[id], id).toBeDefined();
      for (const [c, clip] of Object.entries(KITS[id].clips)) {
        const end = clip.keys[clip.keys.length - 1][0], u = { defId: id, cast: { id: c, at: 0 }, vel: { x: 0, y: 0 } } as never as Parameters<typeof pickMotion>[0];
        let last: Map<number, number> | null = null;
        for (let t = 0; t < end; t += 0.005) {
          const q = pickMotion(u, t)!; expect(q, `${id} ${c} ${t}`).not.toBeNull();
          for (const f of [q.a, q.b]) expect(f === -1 || (f >= 400 && f < 400 + n)).toBe(true);
          const w = new Map<number, number>(); w.set(q.a, 1 - q.f); w.set(q.b, (w.get(q.b) ?? 0) + q.f);
          // 한 순간에 자세가 튀지 않는다
          if (last) for (const f of new Set([...w.keys(), ...last.keys()])) expect(Math.abs((w.get(f) ?? 0) - (last.get(f) ?? 0))).toBeLessThan(0.35);
          last = w;
        }
        expect(pickMotion(u, end + 0.01)).toBeNull();
        // 스킬 그림 이름과 짝이 맞아야 실제로 나온다
        expect(c === 'ult' || HEROES[k].skills.some((s) => s.icon === c), `${id} ${c}`).toBe(true);
      }
      expect(pickDeath(id, 0.5)).not.toBeNull();
    }
  });

  it('본진 포탑은 셋 가운데 마지막 차례이고 가장 튼튼하다. 본진을 나서면 잠시 빨리 달리다가 맞으면 멈춘다', () => {
    const a = createArena({ hero: 'velo', seed: 31 }); idle(a);
    const ts = towersOf(a, 'enemy').sort((x, y) => a.info.get(x.uid)!.tier! - a.info.get(y.uid)!.tier!);
    expect(ts.map((t) => guarded(a, t))).toEqual([false, true, true]);
    ts[0].hp = 0; expect([guarded(a, ts[1]), guarded(a, ts[2]), guarded(a, a.cores.enemy)]).toEqual([false, true, true]);
    ts[1].hp = 0; ts[2].hp = 0; expect(guarded(a, a.cores.enemy)).toBe(false);
    expect(ts[2].stats.maxHp).toBeGreaterThan(ts[1].stats.maxHp);
    const h = a.heroes[0], me = bodyOf(a, h)!; run(a, 0.2); expect(h.rushUntil).toBeGreaterThan(a.b.time);
    me.pos = { x: 900, y: 420 }; h.move = { x: 1, y: 0 }; run(a, 0.5); const fast = me.vel.x;
    hurt(a, me, 10, from(3, a.heroes[3].uid)); run(a, 0.2); expect(fast / me.vel.x).toBeCloseTo(1.4, 1);
  });

  it('등불 기둥은 비켜 간다', () => {
    const a = createArena({ hero: 'velo', seed: 32 }); idle(a);
    const me = bodyOf(a, a.heroes[0])!, p = POSTS[0]; me.pos = { x: p.x - 40, y: p.y }; a.heroes[0].move = { x: 1, y: 0 };
    let near = 99; for (let i = 0; i < 45; i++) { stepArena(a); near = Math.min(near, Math.hypot(me.pos.x - p.x, me.pos.y - p.y)); }
    expect(near).toBeGreaterThan(8); expect(me.pos.x).toBeGreaterThan(p.x);
  });

  it('무게감: 출발하면 앞으로 쏠리고, 서면 뒤로 버티고, 맞으면 휘청였다가 제자리로 돌아온다', () => {
    const a = createArena({ hero: 'velo', seed: 33 }); const u = structuredClone(bodyOf(a, a.heroes[0])!); u.uid = 987654;
    const top = u.stats.moveSpeed; let t = 1; const go = (v: number, sec: number) => { const out: number[] = []; for (let i = 0; i < sec * 60; i++) { t += 1 / 60; u.pos.x += v / 60; out.push(gaitOf(u, t, 0, top).pitch); } return out; };
    go(0, 0.3); expect(Math.max(...go(top, 0.4))).toBeGreaterThan(0.07); go(top, 1.5);
    expect(Math.min(...go(0, 0.5))).toBeLessThan(-0.04); expect(Math.abs(go(0, 2).at(-1)!)).toBeLessThan(0.01);
    u.hp -= u.stats.maxHp * 0.1; expect(Math.min(...go(0, 0.4))).toBeLessThan(-0.05); expect(Math.abs(go(0, 2).at(-1)!)).toBeLessThan(0.01);
  });
  it('병과의 힘: 여섯 가지가 제때 켜지고 꺼진다', () => {
    const near = (me: HeroKey, foe: HeroKey, mates: HeroKey[] = ['velo', 'velo']) => { const a = createArena({ hero: me, seed: 3, auto: true, teams: { player: [me, ...mates], enemy: [foe, 'lennox', 'lennox'] } }), h = a.heroes[0], e = a.heroes[3], u = bodyOf(a, h)!, t = bodyOf(a, e)!; for (const q of a.heroes) bodyOf(a, q)!.pos = { x: q.side === 'player' ? 300 : 3300, y: 200 }; u.pos = { x: 1800, y: 500 }; t.pos = { x: 1850, y: 500 }; return { a, h, e, u, t }; };
    const hit = (s: ReturnType<typeof near>, basic = false) => { s.t.hp = Math.max(s.t.hp, 1); return hurt(s.a, s.t, 50, { hero: s.h.id, uid: s.u.uid, basic }); };
    const v = near('velo', 'halvar'); expect(classOn(v.a, v.h)).toBe(true); const sp = v.u.stats.moveSpeed; hit(v); expect(cocoonOf(v.a, v.u)?.hp).toBeCloseTo(v.u.stats.maxHp * CLASS_RULE.vanguard.shield); expect(v.u.stats.moveSpeed).toBeGreaterThan(sp); v.a.b.time += 4.1; v.h.lastHit = v.a.b.time; tend(v.a, v.h); expect(classOn(v.a, v.h)).toBe(false); expect(v.u.stats.moveSpeed).toBeCloseTo(sp); v.h.lastHit = v.a.b.time; hit(v); expect(cocoonOf(v.a, v.u)).toBe(null); v.a.b.time += 5.1; hit(v); expect(cocoonOf(v.a, v.u)).not.toBe(null); // 선봉
    const g = near('ion', 'bran', ['velo', 'lennox']); const b = g.a.heroes[4], bu = bodyOf(g.a, b)!; g.e.def = { ...g.e.def, cls: 'bulwark' }; const far = hurt(g.a, bu, 50, { hero: 0, uid: g.u.uid }); bu.pos = { ...g.t.pos }; const close = hurt(g.a, bu, 50, { hero: 0, uid: g.u.uid }); expect(close / far).toBeCloseTo(1 - CLASS_RULE.bulwark.taken); // 방벽
    bu.hp = bu.stats.maxHp * 0.4; const was = g.t.hp; expect(hurt(g.a, bu, 50, { hero: 0, uid: g.u.uid }) / close).toBeCloseTo(1 - CLASS_RULE.bulwark.bear); expect(was - g.t.hp).toBeCloseTo(close * CLASS_RULE.bulwark.bear); g.t.hp = g.t.stats.maxHp * 0.2; expect(hurt(g.a, bu, 50, { hero: 0, uid: g.u.uid })).toBeCloseTo(close); // 제 체력이 적으면 대신 받지 않는다
    const n = near('ion', 'velo'); look(n.a); n.h.move = { x: 1, y: 0 }; expect(chasePace(n.a, n.h, n.u)).toBe(1); n.t.hp = n.t.stats.maxHp * 0.3; expect(chasePace(n.a, n.h, n.u)).toBeCloseTo(1 + CLASS_RULE.hunter.speed); n.h.move = { x: -1, y: 0 }; expect(chasePace(n.a, n.h, n.u)).toBe(1); n.h.cds = [8, 0, 6, 50]; n.t.hp = 1; hit(n); const left = 1 - CLASS_RULE.hunter.refund; expect(n.h.cds[0]).toBeCloseTo(8 * left); expect(n.h.cds[2]).toBeCloseTo(6 * left); expect(n.h.cds[3]).toBe(50); // 추격
    const m = near('lennox', 'ion'); const calm = hit(m, true); for (let i = 0; i < 3; i++) expect(hit(m, true)).toBeCloseTo(calm); expect(classOn(m.a, m.h)).toBe(true); expect(hit(m, true) / calm).toBeCloseTo(1 + CLASS_RULE.marksman.basic); expect(m.h.trait.pips).toBe(0); // 사격: 평타 넷 다음
    for (let i = 0; i < 4; i++) { m.a.b.time += 0.6; hit(m); } expect(m.h.trait.pips).toBe(4); m.a.b.time += 0.6; m.t.hp = m.t.stats.maxHp; expect(hit(m) / calm).toBeCloseTo(1 + CLASS_RULE.marksman.art); m.a.b.time += 0.1; expect(m.h.trait.pips).toBe(0);
    const c = near('charon', 'velo'), snare = () => snareOn(c.a, c.a.info.get(c.t.uid)); hit(c); tend(c.a, c.h); expect(snare()).toBe(null); stun(c.a, c.t, 1); hit(c); tend(c.a, c.h); expect(snare()?.hero).toBe(0); hit(c); expect(snare()).not.toBe(null); const hp = c.t.hp, own = hit(c, true); expect(snare()).toBe(null); expect(hp - c.t.hp).toBeGreaterThan(own + 20); stun(c.a, c.t, 1); hit(c); tend(c.a, c.h); expect(snare()).toBe(null); // 제압: 터진 뒤 한동안은 다시 남지 않는다
    const s = near('exmachina', 'velo'); const mate = bodyOf(s.a, s.a.heroes[1])!; mate.pos = { ...s.u.pos }; mate.hp = 100; for (let i = 0; i < 30; i++) tend(s.a, s.h); expect(mate.hp - 100).toBeCloseTo(mate.stats.maxHp * CLASS_RULE.support.heal, 1);
    enter(1); doing(0, () => heal(s.a, mate, 10)); enter(); const w = s.a.heroes[1].boosts.find((x) => x.id === 'care'); expect(w?.speed).toBe(CLASS_RULE.support.speed); // 지원: 스킬로 도운 우리 영웅만 빨라진다
  });
  it('병과: 모든 영웅에게 있고, 무작위 편은 되도록 병과가 겹치지 않는다', () => {
    for (const k of HERO_KEYS) expect(CLASSES[HEROES[k].cls], k).toBeTruthy(); for (const c of CLASS_KEYS) expect(HERO_KEYS.some((k) => HEROES[k].cls === c), c).toBe(true);
    for (let i = 0; i < 30; i++) { const a = createArena({ hero: HERO_KEYS[i % HERO_KEYS.length], seed: i }); for (const s of ['player', 'enemy']) expect(new Set(a.heroes.filter((h) => h.side === s).map((h) => h.def.cls)).size).toBe(3); }
  });
  it('궁극기 컷신: 궁극기를 쓰면 사건이 남고, 안 보이는 적의 것은 걸러지며, 쌓이지 않는다', () => {
    const { a, h, u, foes } = duo('zarkan'), cuts = new UltCuts(), ult = (i: number) => { const x = a.heroes[i]; x.cds[3] = 0; return cast(a, x, 3, i < 3 ? foes[0].pos : u.pos); };
    look(a); expect(cuts.take(a, 0, true)).toBe(false); expect(cuts.pace(0)).toBe(1);
    // 내 궁극기: 큰 컷신이 뜨고 화면이 느려진다
    expect(ult(0)).toBe(true); expect(a.calls.filter((c) => c.kind === 'ult').map((c) => c.text)).toEqual([h.def.skills[3].name]);
    expect(cuts.take(a, 10, true)).toBe(true); expect(cuts.mine).toMatchObject({ hero: 0, kind: 'mine', text: h.def.skills[3].name, at: 10 }); expect(cuts.slowAt).toBe(10);
    expect(cuts.pace(10.3)).toBeCloseTo(CUT.slow); expect(cuts.pace(10 + CUT.mine)).toBe(1); expect(cuts.take(a, 10.1, true)).toBe(false); // 같은 사건을 두 번 띄우지 않는다
    // 간격 안에 또 쓰면 큰 컷신도 느린 화면도 다시 시작하지 않고 작은 띠로 지나간다
    run(a, 0.2); expect(ult(0)).toBe(true); cuts.take(a, 11.5, true); expect(cuts.mine).toBe(null); expect(cuts.slowAt).toBe(10); expect(cuts.side.map((c) => [c.kind, c.row])).toEqual([['us', 0]]);
    // 우리 편과 눈에 보이는 적은 작은 띠, 안개 속의 적은 알리지 않는다
    look(a); expect(seen(a, 'player', foes[0])).toBe(true); expect(ult(1)).toBe(true); expect(ult(3)).toBe(true); cuts.take(a, 11.6, true);
    expect(cuts.side.map((c) => [c.kind, c.row, c.hero])).toEqual([['us', 0, 0], ['us', 1, 1], ['them', 0, 3]]);
    foes[1].pos = { x: u.pos.x + 900, y: 180 }; look(a); expect(seen(a, 'player', foes[1])).toBe(false); expect(ult(4)).toBe(true); expect(a.calls.some((c) => c.hero === 4)).toBe(false);
    cuts.take(a, 11.7, true); expect(cuts.side.some((c) => c.hero === 4)).toBe(false); expect(a.feed.some((f) => f.text.includes(a.heroes[4].def.skills[3].name))).toBe(true);
    // 아무리 연달아 써도 줄은 편마다 둘, 판에 남는 알림은 넷까지고 시간이 지나면 비워진다
    for (let n = 0; n < 12; n++) { ult(n % 3); ult(3); cuts.take(a, 11.8 + n * 0.01, true); expect(cuts.side.length).toBeLessThanOrEqual(4); expect(new Set(cuts.side.map((c) => c.kind + c.row)).size).toBe(cuts.side.length); }
    for (let n = 0; n < 12; n++) ult(n % 3); expect(a.calls.length).toBeLessThanOrEqual(4);
    expect(cuts.take(a, 11.9 + CUT.side + 0.01, true)).toBe(true); expect(cuts.side.every((c) => c.at > 11.9)).toBe(true); run(a, 3); expect(a.calls.filter((c) => c.kind === 'ult').length).toBe(0); cuts.take(a, 20, true); expect(cuts.side.length).toBe(0); expect(cuts.mine).toBe(null);
    // 꺼 두면 띠도 느린 화면도 없고, 판이 끝난 뒤에도 내지 않는다
    ult(0); expect(cuts.take(a, 30, false)).toBe(false); expect(cuts.mine).toBe(null); expect(cuts.pace(30.2)).toBe(1);
    run(a, 0.1); ult(0); cuts.take(a, 40, true); expect(cuts.mine?.at).toBe(40); a.winner = 'player'; expect(cuts.take(a, 40.1, true)).toBe(true); expect(cuts.mine).toBe(null); ult(1); cuts.take(a, 40.2, true); expect(cuts.side.length).toBe(0);
    // 빠르기·당김·소리
    for (let t = -0.5; t < 3; t += 0.013) { expect(slowOf(t)).toBeGreaterThanOrEqual(CUT.slow - 1e-9); expect(slowOf(t)).toBeLessThanOrEqual(1); expect(pullOf(t)).toBeGreaterThanOrEqual(0); expect(pullOf(t)).toBeLessThanOrEqual(1); }
    expect(slowOf(-1)).toBe(1); expect(pullOf(0)).toBe(0); expect(pullOf(5)).toBe(0); expect(CUT_LAG).toBeGreaterThan(0.3); expect(CUT_LAG).toBeLessThan(CUT.mine);
    for (const k of ['cutIn', 'cutMate', 'cutFoe'] as const) expect(CUE_SOUND[k]).toBeTruthy();
  });
  it('끝나는 연출: 판을 망가뜨리지 않고 숫자가 깨지지 않는다', () => {
    expect(paceOf(-1)).toBe(1); expect(paceOf(0)).toBe(0); expect(paceOf(FIN.stop + 0.01)).toBeGreaterThan(0); expect(paceOf(9)).toBeCloseTo(0.5); expect(shakeOf(-1)).toBe(0); expect(CUE_SOUND.coreFall).toBeTruthy();
    for (let t = -0.5; t < 12; t += 0.037) {
      expect(paceOf(t)).toBeGreaterThanOrEqual(0); expect(paceOf(t)).toBeLessThanOrEqual(1); expect(shakeOf(t)).toBeGreaterThanOrEqual(0); expect(shakeOf(t)).toBeLessThanOrEqual(0.75);
      for (const at of RINGS) { const q = ringOf(t - at); expect(Number.isFinite(q.r) && Number.isFinite(q.a) && q.r >= 0 && q.r <= 1 && q.a >= 0 && q.a <= 1, `고리 ${t}`).toBe(true); }
      for (let i = 0; i < 40; i++) { const p = shardAt(i, t); expect(Number.isFinite(p.x + p.y + p.z) && p.y >= 0, `파편 ${i} ${t}`).toBe(true); }
    }
    expect(BLASTS[0].at).toBe(0); expect(Math.max(...BLASTS.map((b) => b.at))).toBeLessThan(FIN.result);
    // 그림을 세웠다 치워도 무대에 남지 않고, 판의 상태는 그대로다
    for (const [win, lite] of [[true, false], [false, true]] as const) {
      const a = createArena({ hero: 'velo', seed: 3 }), world = new THREE.Scene(); let puffs = 0; const before = JSON.stringify([a.b.time, a.winner, a.cores.enemy.hp, a.b.units.length]);
      const f = new Finale({ world, unit: 0.1, heightAt: () => 0, puff: (_k, x, y, z, k) => { puffs++; expect(Number.isFinite(x + y + z + k)).toBe(true); } }, win, a.cores[win ? 'enemy' : 'player'].pos, lite, () => a.heroes.filter((h) => h.side === 'player').map((h) => bodyOf(a, h)!.pos));
      for (let t = 0; t < 8; t += 1 / 30) f.update(t, 1 / 30);
      world.updateMatrixWorld(true); world.traverse((o) => { expect(o.matrixWorld.elements.every(Number.isFinite), o.type).toBe(true); const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) expect(m.opacity >= 0 && m.opacity <= 1).toBe(true); });
      expect(puffs).toBeGreaterThan(20); expect(world.children.length).toBe(2); f.dispose(); expect(world.children.length).toBe(0);
      expect(JSON.stringify([a.b.time, a.winner, a.cores.enemy.hp, a.b.units.length])).toBe(before);
    }
  });
  it('본진은 한동안 맞지 않으면 조금씩 고쳐지고, 맞는 동안에는 고쳐지지 않는다', async () => {
    const S = await import('../src/arena/sim'); const a = S.createArena({ hero: 'velo', seed: 3 });
    const c = a.cores.player; c.hp = c.stats.maxHp - 1000; c.hurtAt = a.b.time;
    const go = (t: number) => { const end = a.b.time + t; while (a.b.time < end) S.stepArena(a); };
    go(S.CORE_MEND.wait - 1);
    expect(c.hp).toBe(c.stats.maxHp - 1000);
    go(11);
    expect(c.hp).toBeGreaterThan(c.stats.maxHp - 1000 + c.stats.maxHp * S.CORE_MEND.rate * 8);
    expect(c.hp).toBeLessThanOrEqual(c.stats.maxHp);
  });
  it('궁극기 발동 연출: 셈이 NaN 을 내지 않고 상한을 지키며, 보이는 궁극기에만 붙고 끝나면 남지 않는다', () => {
    const ok = (v: number, top = 1) => Number.isFinite(v) && v >= 0 && v <= top;
    for (const t of [NaN, -1, 0, 0.01, 0.05, 0.07, 0.1, 0.3, 0.7, 1.1, 1.15, 2, 9, 1e9, Infinity]) {
      const b = burstOf(t);
      for (const v of [b.dark, b.glow, b.sigil.r, b.sigil.a, b.wave.r, b.wave.a, b.wave2.r, b.wave2.a, b.beam.h, b.beam.w, b.beam.a, b.rim, b.warn]) expect(ok(v), `터짐 ${t}`).toBe(true);
      expect(ok(stopOf(t))).toBe(true); expect(ok(quakeOf(t, true), 0.32)).toBe(true); expect(ok(quakeOf(t, false, NaN), 0.15)).toBe(true); expect(ok(quakeOf(t, false, -50), 0.15)).toBe(true);
      for (const h of [NaN, -1, 0, 3, UFX.hold]) expect(ok(auraOf(t, h)), `기운 ${t} ${h}`).toBe(true);
    }
    expect(stopOf(0.01)).toBe(0); expect(stopOf(UFX.ease)).toBe(1); expect(stopOf(-1)).toBe(1); expect(UFX.stop).toBeGreaterThanOrEqual(0.05); expect(UFX.stop).toBeLessThanOrEqual(0.08);
    expect(quakeOf(0, true)).toBeGreaterThan(quakeOf(0, false, 0)); expect(quakeOf(0, false, 200)).toBeGreaterThan(quakeOf(0, false, 1200)); expect(quakeOf(0, false, 5000)).toBe(0);
    expect(burstOf(0.1).dark).toBeGreaterThan(0.9); expect(burstOf(1.05).dark).toBe(0); expect(auraOf(2, 8)).toBe(1); expect(auraOf(2, 0)).toBe(0); expect(auraOf(9, 8)).toBe(0);
    expect(bitsOf(true).spark).toBeLessThan(bitsOf(false).spark); expect(bitsOf(true).mote).toBeLessThan(bitsOf(false).mote);
    // 지속 시간은 설명의 "N초 동안"에서 읽는다
    expect(holdOf(HEROES.velo.skills[3].desc)).toBe(8); expect(holdOf(HEROES.lennox.skills[3].desc)).toBe(5); expect(holdOf('고른 자리에 내리꽂힙니다. 1초 동안 얼고')).toBe(0); expect(holdOf('99초 동안')).toBe(UFX.hold); expect(holdOf('')).toBe(0);
    for (const k of HERO_KEYS) expect(ok(holdOf(HEROES[k].skills[3].desc), UFX.hold), k).toBe(true);
    // 전장에 올리기: 내 것·우리 편·보이는 적에게 붙고, 안 보이는 적에게는 붙지 않는다
    const a = createArena({ hero: 'velo', seed: 5, teams: { player: ['velo', 'helia', 'selin'], enemy: ['nox', 'ruen', 'kshir'] } } as never), world = new THREE.Scene(); let puffs = 0;
    while (a.b.time < 6) stepArena(a);
    for (const h of a.heroes) { h.ai = false; h.move = { x: 0, y: 0 }; h.attack = false; give(a, h, 1e4, 0); h.cds = [0, 0, 0, 0]; }
    a.heroes.forEach((h, i) => { const u = bodyOf(a, h)!; u.pos = { x: 1500 + (i < 3 ? 0 : 200), y: 420 + (i % 3) * 90 }; });
    const far = bodyOf(a, a.heroes[5])!; far.pos = { x: 3300, y: 500 }; look(a);
    const f = new UltFx({ world, unit: 0.1, heightAt: () => 0, puff: (_k, x, y, z, k) => { puffs++; expect(Number.isFinite(x + y + z + k)).toBe(true); } }, false);
    expect(f.take(a, 1 / 60, false, false)).toBe(false); expect(f.count).toBe(0); expect(f.pace()).toBe(1);
    const before = JSON.stringify([a.b.time, a.b.units.length, a.heroes.map((h) => h.cds)]);
    expect(cast(a, a.heroes[0], 3, bodyOf(a, a.heroes[3])!.pos)).toBe(true);
    expect(f.take(a, 1 / 60, false, false)).toBe(true); expect(f.note?.text).toBe(HEROES.velo.skills[3].name); expect(f.count).toBe(1); expect(f.pace()).toBe(0); expect(puffs).toBeGreaterThan(8);
    f.draw(a); expect(f.quake).toBeGreaterThan(0.2); expect(f.quake).toBeLessThanOrEqual(0.4);
    expect(f.take(a, 1 / 60, false, false)).toBe(false); expect(f.count).toBe(1); // 같은 시전을 두 번 세지 않는다
    for (const i of [1, 3]) expect(cast(a, a.heroes[i], 3, bodyOf(a, a.heroes[0])!.pos), `시전 ${i}`).toBe(true);
    expect(seen(a, 'player', far)).toBe(false); expect(cast(a, a.heroes[5], 3, { x: 3400, y: 500 })).toBe(true);
    f.take(a, 1 / 60, false, false); f.draw(a); expect(f.count).toBe(3);
    // 큰 컷신이 떴으면 멈칫을 빼고, 컷신을 켰으면 화면 글자를 뺀다
    for (let i = 0; i < 40; i++) stepArena(a);
    const g = new UltFx({ world, unit: 0.1, heightAt: () => 0, puff: () => {} }, true); a.heroes[0].cds[3] = 0; g.take(a, 1 / 60, true, true); expect(g.count).toBe(0); // 처음 본 묵은 시전은 넘긴다
    expect(cast(a, a.heroes[0], 3, bodyOf(a, a.heroes[3])!.pos)).toBe(true); expect(g.take(a, 1 / 60, true, true)).toBe(false); expect(g.note).toBeNull(); expect(g.pace()).toBe(1); expect(g.count).toBe(1);
    // 여럿이 연달아 써도 상한을 넘지 않고, 시간이 지나면 모두 꺼진다
    for (let n = 0; n < 700; n++) {
      if (n < 60 && n % 5 === 0) { const h = a.heroes[(n / 5) % 5]; h.cds[3] = 0; cast(a, h, 3, { x: 1600, y: 500 }); }
      stepArena(a); if (f.take(a, 1 / 60, false, false) && !f.note) expect(n).toBeGreaterThan(40); f.draw(a);
      expect(f.count).toBeLessThanOrEqual(UFX.cap); expect(Number.isFinite(f.quake) && f.quake >= 0 && f.quake <= 0.4).toBe(true);
      world.traverse((o) => { expect(Number.isFinite(o.scale.x * o.scale.y * o.scale.z + o.position.x + o.position.y + o.position.z), o.type).toBe(true); const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (m && 'opacity' in m) expect(m.opacity >= 0 && m.opacity <= 1).toBe(true); });
    }
    expect(f.count).toBe(0); expect(f.note).toBeNull(); expect(f.quake).toBe(0); expect(before.length).toBeGreaterThan(0);
    expect(world.children.length).toBe(2); f.dispose(); g.dispose(); expect(world.children.length).toBe(0);
  });
  it('적의 자리는 우리 시야가 닿을 때만 보인다 (안개 속 위치를 알려 주지 않는다)', () => {
    const a = createArena({ hero: 'nox', seed: 5 }), f = { id: 1, kind: 'dark' as const, hero: 3, side: 'enemy' as const, pos: { x: MAP_W - 100, y: 500 }, r: 190, at: 0, until: 9 };
    expect(inView(a, f)).toBe(false); expect(inView(a, { ...f, side: 'player' })).toBe(true);
    expect(inView(a, { ...f, pos: { ...a.cores.player.pos } })).toBe(true);
    expect(inView(a, { ...f, kind: 'rail', to: { ...a.cores.player.pos } })).toBe(true); // 선로는 끝자락만 걸려도 보인다
  });
  it('영웅마다 고유한 힘에 이름과 설명이 있고, 새로 생긴 힘이 제대로 듣는다', () => {
    const names = HERO_KEYS.map((k) => HEROES[k].blurb.match(/「(.+?)」:\s*(.+)$/)?.[1] ?? k);
    expect(names.filter((n) => n in HEROES)).toEqual([]); expect(new Set(names).size).toBe(names.length);
    // 레녹스: 스킬 뒤 첫 평타만 세다
    let d = duo('lennox'); const hit = (x: typeof d, far = 100) => { const t = x.foes[0]; t.pos = { x: x.u.pos.x + far, y: x.u.pos.y }; x.u.cooldown = 0; x.u.targetUid = t.uid; look(x.a); x.a.b.projectiles = []; strike(x.a, x.u, t); return x.a.b.projectiles[0]?.damage ?? 0; };
    const plain = hit(d); cast(d.a, d.h, 0, d.foes[0].pos); expect(hit(d) / plain).toBeCloseTo(1 + OWN.spare.dmg, 5); expect(hit(d)).toBeCloseTo(plain, 5);
    // 발키리: 멀리 쏠수록
    d = duo('valkyrie07'); expect(hit(d, 200) / hit(d, 80)).toBeCloseTo(1 + OWN.manual.dmg, 5);
    // 오르: 스킬을 쓰면 다른 스킬만 줄어든다
    d = duo('orr'); d.h.cds = [0, 5, 0.2, 9]; cast(d.a, d.h, 0, d.foes[0].pos); expect(d.h.cds[1]).toBeCloseTo(5 - OWN.spareTime, 5); expect(d.h.cds[2]).toBe(0); expect(d.h.cds[0]).toBeGreaterThan(5);
    // 엑스 마키나: 곁의 우리 영웅만큼 덜 맞는다
    d = duo('exmachina'); const took = () => { d.u.hp = d.u.stats.maxHp; return hurt(d.a, d.u, 100, { hero: 3, uid: null }); };
    d.mate.pos = { x: 100, y: 100 }; bodyOf(d.a, d.a.heroes[2])!.pos = { x: 100, y: 100 }; const alone = took(); d.mate.pos = { x: d.u.pos.x + 50, y: d.u.pos.y }; expect(took() / alone).toBeCloseTo(1 - OWN.walk.taken, 5);
    // 세실리아: 늘 조금 되돌린다
    d = duo('cecilia'); const foe = d.foes[1], was = foe.hp; hurt(d.a, d.u, 300, { hero: 4, uid: foe.uid, basic: true }); expect(foe.hp).toBeLessThan(was); expect(was - foe.hp).toBeLessThan(300 * 0.1);
  });
  it('첫판 안내: 쓰러졌을 때의 안내는 다시 나오면 곧바로 거둔다', () => {
    const a = createArena({ hero: 'velo', seed: 4 }), h = a.heroes[0], g = new Guide(), uid = h.uid; for (const s of STEPS) if (s.id !== 'dead') { g.now = s; g.skip(); }
    h.uid = null; g.tick(a); expect(g.now?.id).toBe('dead'); a.b.time += 1; g.tick(a); expect(g.now?.id).toBe('dead');
    h.uid = uid; a.b.time += 0.1; g.tick(a); expect(g.now).toBe(null); expect(g.did('dead')).toBe(true);
  });
  it('쓰러져 있는 동안에는 걸으라고 하지 않는다', () => {
    const a = createArena({ hero: 'velo', seed: 4 }), h = a.heroes[0], g = new Guide(), uid = h.uid; h.gold = 0; g.tick(a); expect(g.now?.id).toBe('walk');
    h.uid = null; a.b.time += 4; g.tick(a); expect(g.now?.id).toBe('dead'); h.uid = uid; g.tick(a); expect(g.now?.id).toBe('walk');
  });
  it('첫판 안내: 할 일을 하나씩 보여 주고, 해내면 넘어가고, 이미 해 본 것은 건너뛴다', () => {
    const a = createArena({ hero: 'velo', seed: 4 }), h = a.heroes[0], g = new Guide(); a.heroes.forEach((q) => { q.ai = false; }); h.gold = 400; run(a, 0.2);
    const go = (sec = 0.1) => { run(a, sec); g.tick(a); }, u = () => bodyOf(a, h)!;
    go(); expect(g.now?.id).toBe('buy'); // 가진 골드로 살 것이 있다
    g.skip(); go(); expect(g.now?.id).toBe('walk');
    for (let k = 0; k < 8; k++) { u().pos.x += 70; go(); } expect(g.cheer?.id).toBe('walk');
    go(1.6); expect(g.did('walk')).toBe(true);
    h.cs = 1; h.cds[0] = 3; go(); expect(g.did('fight') && g.did('skill')).toBe(true); // 안내보다 먼저 해 본 것
    for (let k = 0; k < 4 && g.now?.id !== 'level'; k++) go(1.6); expect(g.now?.id).toBe('level');
    give(a, h, 9999, 0); go(); go(1.6); h.cds[3] = 50; go(); expect(g.did('level')).toBe(true);
    // 귀환해야 끝난다. 걸어서 본진에 들어간 것은 치지 않는다
    expect(g.over).toBe(false); u().pos = { x: 900, y: 500 }; go(); h.recallAt = a.b.time + 9; g.tick(a); u().pos = { x: 300, y: 500 }; g.tick(a); expect(g.recalled).toBe(true); g.tick(a); for (let k = 0; k < 14 && g.now?.id !== 'grade'; k++) go(1.6); expect(g.now?.id).toBe('grade'); upgrade(a, h, 0); go(); expect(g.did('grade')).toBe(true); // 강화할 수 있으면 한 번 해 보게 한다
    for (let k = 0; k < 14 && !g.over; k++) go(1.6); expect(g.over).toBe(true);
    for (const s of STEPS) for (const pc of [true, false]) expect(s.text(pc).length).toBeGreaterThan(20);
    expect(CORE.every((k) => STEPS.some((s) => s.id === k))).toBe(true);
  });
  it('컷신에 가로 초상을 쓰는 영웅은 그림 파일이 실제로 있다', () => {
    const keys = [...readFileSync('src/arena/UltCut.tsx', 'utf8').match(/WIDE = new Set\(\[(.*?)\]\)/)![1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
    expect(keys.length).toBeGreaterThan(10);
    for (const k of keys) { expect(HEROES[k as HeroKey], k).toBeTruthy(); expect(existsSync(`public/portraits/wide/${k}.webp`), k).toBe(true); }
  });
  it('땅에 남는 자리의 입체 그림: 숫자가 깨지지 않고 상한을 지키며, 걷히면 남지 않는다', () => {
    const ok = (v: number, top = 1) => Number.isFinite(v) && v >= 0 && v <= top;
    for (const t of [NaN, -5, 0, 0.1, 0.4, 3, 1e9, Infinity]) {
      expect(ok(fadeOf(t, 0, 8))).toBe(true); expect(ok(fadeOf(1, t, 8))).toBe(true); expect(ok(fadeOf(1, 0, t))).toBe(true);
      for (const n of [NaN, 0, 1, 30]) for (const i of [0, 1, 29]) expect(ok(layOf(i, n, t))).toBe(true);
      expect(Number.isInteger(tiesOf(t, false)) && tiesOf(t, false) >= 2 && tiesOf(t, false) <= GFX.ties).toBe(true);
      for (const i of [0, 7, 99, 600]) { const q = swirlAt(i, t); expect(Number.isFinite(q.x + q.y + q.z + q.a) && Math.hypot(q.x, q.z) <= 1 && q.y >= 0 && q.y <= 1 && q.a >= 0 && q.a <= 1, `알갱이 ${i} ${t}`).toBe(true); }
    }
    expect(fadeOf(1, 0, 8)).toBe(1); expect(fadeOf(0, 0, 8)).toBe(0); expect(fadeOf(8, 0, 8)).toBe(0); expect(layOf(0, 20, 0.2)).toBe(1); expect(layOf(19, 20, 0.2)).toBe(0); expect(layOf(19, 20, 1)).toBe(1);
    expect(tiesOf(52, true)).toBeLessThan(tiesOf(52, false)); expect(grainsOf(true).grain).toBeLessThan(grainsOf(false).grain); expect(grainsOf(true).stars).toBeLessThan(grainsOf(false).stars);
    for (const lite of [false, true]) {
      const a = createArena({ hero: 'velo', seed: 9 }), world = new THREE.Scene(); while (a.b.time < 3) stepArena(a);
      const f = new GroundFx({ world, unit: 0.1, heightAt: (x, z) => Math.sin(x * 0.3) + Math.cos(z * 0.2), puff: () => {} }, lite), me = bodyOf(a, a.heroes[0])!, foe = bodyOf(a, a.heroes[3])!;
      f.draw(a, 0); expect(f.count).toBe(0);
      const before = JSON.stringify([a.b.time, a.b.units.length]);
      addField(a, { kind: 'rail', hero: 0, side: 'player', pos: me.pos, to: { x: me.pos.x + 520, y: me.pos.y + 40 }, r: 55, until: a.b.time + 8 });
      addField(a, { kind: 'dark', hero: 0, side: 'player', pos: { x: me.pos.x + 200, y: me.pos.y }, r: 190, until: a.b.time + 6 });
      addField(a, { kind: 'dark', hero: 3, side: 'enemy', pos: foe.pos, r: 460, until: a.b.time + 8, follow: foe.uid });
      addField(a, { kind: 'pollen', hero: 1, side: 'player', pos: me.pos, r: 300, until: a.b.time + 8, follow: me.uid });
      addField(a, { kind: 'rail', hero: 4, side: 'enemy', pos: foe.pos, to: { ...foe.pos }, r: 55, until: a.b.time + 8 }); // 길이 0 인 선로도 깨지지 않는다
      const fields = [...a.fields];
      const check = (): void => world.traverse((o) => {
        expect(Number.isFinite(o.scale.x * o.scale.y * o.scale.z + o.position.x + o.position.y + o.position.z), o.type).toBe(true);
        const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && 'opacity' in m) expect(m.opacity >= 0 && m.opacity <= 1).toBe(true);
        const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (g?.attributes?.position) for (const v of g.attributes.position.array as ArrayLike<number>) if (!Number.isFinite(v)) throw new Error('자리가 깨짐 ' + o.type);
        const im = o as THREE.InstancedMesh; if (im.isInstancedMesh) for (let i = 0; i < im.count * 16; i++) if (!Number.isFinite(im.instanceMatrix.array[i])) throw new Error('조각이 깨짐');
      });
      for (let n = 0; n < 60; n++) { a.b.time += 1 / 20; me.pos.x += 2; f.draw(a, n / 20); expect(f.count).toBe(5); if (n % 7 === 0) check(); }
      expect(JSON.stringify(a.fields)).toBe(JSON.stringify(fields)); // 규칙의 자리는 건드리지 않는다
      // 상한: 자리가 넘쳐도 그리는 수는 넘지 않는다
      for (let i = 0; i < 20; i++) a.fields.push({ id: 9000 + i, kind: 'dark', hero: 0, side: 'player', pos: { x: 1000 + i * 30, y: 500 }, r: 100, at: a.b.time, until: a.b.time + 5 });
      f.draw(a, 3.1); expect(f.count).toBe(GFX.cap); check();
      // 걷히면 곧 스러지고, 치우면 아무것도 남지 않는다
      a.fields = []; f.draw(a, 3.2); f.draw(a, 3.4); f.draw(a, 3.6); expect(f.count).toBe(0);
      world.traverse((o) => { if (o.parent && o.parent.parent === world) expect(o.visible).toBe(false); });
      expect(world.children.length).toBe(1); f.dispose(); expect(world.children.length).toBe(0); expect(before.length).toBeGreaterThan(0);
    }
  });
});

describe('실반 크로스 (길 둘)', () => {
  const start = (extra = {}) => createArena({ hero: 'velo', seed: 21, auto: true, map: 'sylvan', ...extra });
  it('좌우가 거울 같고, 건물·괴수·풀숲이 바위에 파묻히지 않는다', () => {
    const m = MAPS.sylvan, X = (x: number) => MAP_W - x, has = (l: Array<{ x: number; y: number }>, p: { x: number; y: number }) => l.some((q) => Math.abs(q.x - X(p.x)) < 0.01 && Math.abs(q.y - p.y) < 0.01);
    expect(m.towers.player.every((t) => has(m.towers.enemy, t))).toBe(true);
    for (const l of [m.bushes, m.posts, m.camps.map((c) => c.pos)]) expect(l.every((p) => has(l, p))).toBe(true);
    start(); const nav = navOf(ARENA_MISSION)!;
    for (const p of [...m.towers.player, ...m.posts, ...m.bushes, ...m.camps.map((c) => c.pos)]) expect(blockedAt(nav, p), JSON.stringify(p)).toBe(false);
    for (const r of [0, 1]) for (let x = 250; x < MAP_W - 250; x += 50) expect(blockedAt(nav, { x, y: laneY(r, x) })).toBe(false);
  });
  it('길마다 포탑이 순서대로 지켜지고, 한 길이 뚫리면 본진 포탑이 열린다', () => {
    const a = start(), t = (tier: number, road?: number) => a.b.units.find((u) => { const i = a.info.get(u.uid)!; return u.side === 'enemy' && i.kind === 'tower' && i.tier === tier && i.road === road; })!;
    expect([guarded(a, t(0, 0)), guarded(a, t(1, 0)), guarded(a, t(0, 1)), guarded(a, t(1, 1)), guarded(a, t(2))]).toEqual([false, true, false, true, true]);
    t(0, 0).hp = 0; expect([guarded(a, t(1, 0)), guarded(a, t(1, 1)), guarded(a, t(2))]).toEqual([false, true, true]);
    t(1, 0).hp = 0; expect([guarded(a, t(2)), guarded(a, a.cores.enemy)]).toEqual([false, true]);
    t(2).hp = 0; expect(towersLeft(a, 'enemy')).toBe(2); expect(guarded(a, a.cores.enemy)).toBe(false); // 다른 길에 포탑이 남아 있어도 본진이 열린다
  });
  it('병사가 두 길로 나뉘어 제 길을 따라 걷는다', () => {
    const a = start(); for (const h of a.heroes) h.ai = false; run(a, 32);
    for (const r of [0, 1]) for (const side of ['player', 'enemy'] as const) {
      const us = a.b.units.filter((u) => u.side === side && a.info.get(u.uid)!.kind === 'melee' && a.info.get(u.uid)!.road === r);
      expect(us.length).toBeGreaterThanOrEqual(2); for (const u of us) expect(Math.abs(u.pos.y - laneY(r, u.pos.x))).toBeLessThan(110);
    }
  });
  it('우리 편 컴퓨터는 서로 다른 길을 맡고, 판이 바뀌면 전장도 바뀐다', () => {
    const a = start(); run(a, 40); expect(new Set(a.heroes.filter((h) => h.side === 'enemy').map((h) => h.brain.road)).size).toBe(2);
    expect(MAP_H).toBe(1650); expect(towerName(0, 1)).toBe('아랫길 바깥 포탑');
    createArena({ hero: 'velo', seed: 1, map: 'sylvan', practice: true }); expect(MAP_H).toBe(1000); expect(ARENA_MISSION.name).toBe('호라이즌 로드'); expect(towerName(0, 0)).toBe('바깥 포탑');
  });
});

describe('우리 편 신호', () => {
  const start = (extra = {}) => { const a = createArena({ hero: 'velo', seed: 33, teams: { player: ['velo', 'lennox', 'bran'], enemy: ['halvar', 'ion', 'canon'] }, ...extra }); a.nextWave = 1e9; for (const h of a.heroes) if (h.side === 'enemy') h.ai = false; run(a, 1); return a; };
  const put = (a: ArenaState, i: number, x: number, y: number) => { const u = bodyOf(a, a.heroes[i])!; u.pos.x = x; u.pos.y = y; return u; };
  it('여기로: 고른 자리로 가서 지키고, 자리를 안 고르면 보내지 않는다', () => {
    const a = start(); put(a, 0, 500, 500); put(a, 1, 700, 500); put(a, 2, 700, 420); expect(signal(a, 'here')).toBe(false); expect(a.order ?? null).toBeNull();
    expect(signal(a, 'here', { x: 1400, y: 500 })).toBe(true); run(a, 9); const far = (i: number) => Math.hypot(bodyOf(a, a.heroes[i])!.pos.x - 1400, bodyOf(a, a.heroes[i])!.pos.y - 500);
    for (const i of [1, 2]) expect(far(i)).toBeLessThan(170); run(a, 5); for (const i of [1, 2]) expect(far(i)).toBeLessThan(260);
  });
  it('여기로: 고른 자리에 괴수가 있으면 가서 친다', () => {
    const a = start(), c = CAMPS.findIndex((q) => q.kind !== 'giant'), at = CAMPS[c].pos; a.camps[c].at = 0; run(a, 0.5); expect(a.camps[c].left).toBeGreaterThan(0);
    for (const i of [1, 2]) { a.heroes[i].level = 6; put(a, i, at.x - 350, at.y); } const pack = () => a.b.units.filter((u) => a.info.get(u.uid)?.kind === 'beast' && Math.hypot(u.pos.x - at.x, u.pos.y - at.y) < 400).reduce((n, u) => n + u.hp, 0), was = pack();
    expect(was).toBeGreaterThan(0); expect(signal(a, 'here', at)).toBe(true); run(a, 9); expect(pack()).toBeLessThan(was * 0.7);
  });
  it('여기로: 쓰러져 있어도 보낼 수 있고, 전장 밖을 찍으면 안쪽으로 당긴다', () => {
    const a = start(); a.heroes[0].uid = null; a.heroes[0].respawnAt = a.b.time + 30; expect(signal(a, 'gather')).toBe(false); expect(signal(a, 'here', { x: -500, y: 9e9 })).toBe(true); expect(a.order!.pos.x).toBeGreaterThan(0); expect(a.order!.pos.y).toBeLessThan(1001);
  });
  it('모이자: 멀리 있던 동료가 내 곁으로 온다', () => {
    const a = start(); put(a, 0, 1700, 500); put(a, 1, 700, 500); put(a, 2, 700, 420); expect(signal(a, 'gather')).toBe(true); run(a, 7);
    const me = bodyOf(a, a.heroes[0])!; for (const i of [1, 2]) expect(Math.hypot(bodyOf(a, a.heroes[i])!.pos.x - me.pos.x, bodyOf(a, a.heroes[i])!.pos.y - me.pos.y)).toBeLessThan(330);
  });
  it('물러나자: 앞에 나가 있던 동료가 우리 포탑 쪽으로 빠진다', () => {
    const a = start(); put(a, 1, 2000, 500); const foe = put(a, 3, 2150, 500); foe.pos.x = 2150; signal(a, 'back'); run(a, 4); expect(bodyOf(a, a.heroes[1])!.pos.x).toBeLessThan(1750);
  });
  it('밀자: 두 길 전장에서 내가 있는 길로 온다', () => {
    const a = start({ map: 'sylvan' }); put(a, 0, 1500, laneY(1, 1500)); signal(a, 'push'); run(a, 1); expect([a.heroes[1].brain.road, a.heroes[2].brain.road]).toEqual([1, 1]);
  });
  it('쉴 새 없이 보내지 못하고, 다친 동료는 빠지고, 거수가 없으면 알려 준다', () => {
    const a = start(); const low = bodyOf(a, a.heroes[1])!; low.hp = low.stats.maxHp * 0.2;
    expect(signal(a, 'push')).toBe(true); expect(a.order!.who).toEqual([2]); expect(signal(a, 'gather')).toBe(false);
    run(a, SIGNAL_CD + 0.1); expect(signal(a, 'giant')).toBe(false); expect(a.feed.some((f) => f.text.includes('아직'))).toBe(true);
    const c = CAMPS.findIndex((q) => q.kind === 'giant'); a.camps[c].at = 0; run(a, SIGNAL_CD + 0.1); low.hp = low.stats.maxHp; expect(signal(a, 'giant')).toBe(true); expect(a.heroes[2].brain.hunt).toBe(c); expect(orderFor(a, a.heroes[2])?.kind).toBe('giant');
  });
});

describe('아이템 2차', () => {
  const duel = (mine: string[], theirs: string[] = []) => { const a = createArena({ hero: 'velo', seed: 41, teams: { player: ['velo', 'lennox', 'bran'], enemy: ['halvar', 'ion', 'canon'] } }); idle(a); for (const [k, ids] of [[0, mine], [3, theirs]] as const) { a.heroes[k].gold = 99999; for (const id of ids) buy(a, a.heroes[k], itemById.get(id)!); } const u = bodyOf(a, a.heroes[0])!, t = bodyOf(a, a.heroes[3])!; u.pos = { x: 1900, y: 500 }; t.pos = { x: 1960, y: 500 }; return { a, u, t, me: a.heroes[0], foe: a.heroes[3] }; };
  it('핏빛 맹세에 맞으면 덜 회복한다', () => {
    const { a, t } = duel(['redoath']); t.hp = 200; heal(a, t, 100); expect(t.hp).toBeCloseTo(300); hurt(a, t, 1, { hero: 0, uid: null, basic: true }); const h = t.hp; heal(a, t, 100); expect(t.hp - h).toBeCloseTo(60);
  });
  it('에테르 장막은 스킬 피해만 줄이고, 돌격 군장은 덜 느려지게 한다', () => {
    const p = duel([], []), q = duel([], ['etherveil', 'marchgear']); q.a.info.get(q.t.uid)!.armor = p.a.info.get(p.t.uid)!.armor;
    const art = { hero: 0, uid: null }, hit = { ...art, basic: true }; expect(hurt(q.a, q.t, 100, art)).toBeCloseTo(hurt(p.a, p.t, 100, art) * 0.85, 1); expect(hurt(q.a, q.t, 100, hit)).toBeCloseTo(hurt(p.a, p.t, 100, hit), 1);
    slow(q.a, q.t, 0.5, 2); expect(q.t.slowFactor).toBeCloseTo(0.7);
  });
  it('서리 핵은 스킬에 맞은 적을 늦추고, 방전 축전기는 스킬 뒤 평타를 키운다', () => {
    const { a, t, u, me } = duel(['frostcore', 'capacitor']); hurt(a, t, 10, { hero: 0, uid: null }); expect(t.slowFactor).toBeCloseTo(0.8);
    me.cds = [0, 0, 0, 0]; expect(cast(a, me, 0, t.pos)).toBe(true); expect(me.sparkUntil).toBeGreaterThan(a.b.time); run(a, 0.8); u.cooldown = 0; u.pos = { x: t.pos.x - 60, y: 500 }; expect(strike(a, u, t)).toBe(true); expect(me.sparkUntil).toBe(0);
  });
  it('생명 수정과 지휘 휘장은 곁의 우리 편에게만 듣고 겹치지 않는다', () => {
    const { a, u } = duel(['lifecross', 'insignia']); const pal = bodyOf(a, a.heroes[1])!, far = bodyOf(a, a.heroes[2])!; pal.pos = { x: u.pos.x - 80, y: 500 }; far.pos = { x: 400, y: 500 };
    a.heroes[1].gold = 9999; buy(a, a.heroes[1], itemById.get('insignia')!); const before = pal.stats.attackDamage; tend(a, a.heroes[0]); tend(a, a.heroes[1]);
    expect(a.heroes[1].boosts.filter((x) => x.id === 'insignia')).toHaveLength(1); expect(pal.stats.attackDamage).toBeCloseTo(before * 1.06, 1); expect(a.heroes[2].boosts.some((x) => x.id === 'insignia')).toBe(false);
  });
  it('상대를 보고 추천을 바꾸고, 새 완성품은 누군가의 추천에 들어 있다', () => {
    const foe = (key: HeroKey) => ({ key, lifesteal: HEROES[key].lifesteal, cls: HEROES[key].cls });
    expect(planFor('teres', [foe('velo'), foe('halvar'), foe('zarkan')]).list[3]).toBe('redoath'); expect(planFor('bran', [foe('canon'), foe('lennox'), foe('orr')]).list).toContain('etherveil'); expect(planFor('teres', [foe('bran'), foe('grida'), foe('loco')]).why).toBeNull();
    for (const k of HERO_KEYS) for (const f of [['velo', 'halvar', 'zarkan'], ['canon', 'lennox', 'orr']] as HeroKey[][]) { const l = planFor(k, f.map(foe)).list; expect(new Set(l).size, k).toBe(6); }
    const used = new Set(Object.values(BUILD).flat()); for (const i of ITEMS) if (i.from) expect(used.has(i.id), i.name).toBe(true);
  });
});
