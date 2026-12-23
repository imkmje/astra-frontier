/** 외전 「포르타 아스트라: 아레나」 규칙 시험 */
import { CUE_SOUND, SKILL_SOUND } from '../src/arena/audio';
import { BLASTS, FIN, Finale, RINGS, paceOf, ringOf, shakeOf, shardAt } from '../src/arena/finale';
import { CUT, CUT_LAG, UltCuts, pullOf, slowOf } from '../src/arena/ultcut';
import { UFX, UltFx, auraOf, bitsOf, burstOf, holdOf, quakeOf, stopOf } from '../src/arena/ultfx';
import { describe, expect, it } from 'vitest';
import { CLASSES, CLASS_KEYS, CLASS_RULE } from '../src/arena/classes';
import { HEROES, HERO_KEYS, MAX_LEVEL, UNLOCK, type HeroKey } from '../src/arena/heroes';
import { BUILD, ITEMS, itemById, nextBuy, priceOf } from '../src/arena/items';
import { ARENA_CHANGELOG } from '../src/arena/version';
import { ARENA_MISSION, BUSHES, CAMPS, CORE_POS, MAP_W, POSTS, TOWER_POS, baseStage } from '../src/arena/map';
import { autoAim, bodyOf, deathReport, buy, cast, classOn, give, guarded, hurt, look, recall, RECALL, seen, sell, slow, stun, accuse, forgeOf, tend, inSky, BEASTS, kindOf, towersOf, unitOf, xpNeed, type ArenaState, flood } from '../src/arena/rules';
import { KITS, gaitOf, pickDeath, pickMotion, poseList } from '../src/arena/motions';
import { createArena, stepArena, towersLeft } from '../src/arena/sim';
import { unitById } from '../src/data/registry';
import { pickTarget } from '../src/arena/ai';
import { sightAt, sightOf } from '../src/arena/fog';
import { DRILL_AT, DUMMY_AT, drillRate, flip, levelUp, richer } from '../src/arena/practice';
import { walkOf } from '../src/arena/pc';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { HOMES, HOME_SEC } from '../src/arena/hero/home';
import { readRig } from '../src/arena/hero/rig';

const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec; while (a.b.time < to && !a.winner) stepArena(a); };
/** 판단하지 않는 허수아비로 */
const idle = (a: ArenaState) => { for (const h of a.heroes) { h.ai = false; h.move = { x: 0, y: 0 }; h.attack = false; } a.nextWave = 1e9; };
const dist2 = (p: { x: number; y: number }, q: { x: number; y: number }) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const from = (hero: number, uid: number | null) => ({ hero, uid });
/** 나와 적 셋을 가운데에 가까이 세운 판 */
const duo = (me: HeroKey, mates: HeroKey[] = ['velo', 'lennox']) => { const a = createArena({ hero: me, seed: 9, teams: { player: [me, ...mates], enemy: ['halvar', 'bran', 'velo'] } }); run(a, 0.2); idle(a); a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)!)); a.heroes.forEach((h, i) => { give(a, h, 1e4, 0); const u = bodyOf(a, h)!; u.pos = { x: MAP_W / 2 + (i < 3 ? -60 * i : 110 + 50 * (i - 3)), y: 500 + (i % 3) * 30 }; }); const u = bodyOf(a, a.heroes[0])!; return { a, h: a.heroes[0], u, foes: a.heroes.slice(3).map((h) => bodyOf(a, h)!), mate: bodyOf(a, a.heroes[1])! }; };

describe('아레나', () => {
  it('맞은 티: 스킬만 따로 표시하고, 이어진 피해는 뜸을 두며, 레벨과 처치를 크게 알린다', () => {
    const { a, h, u, foes: [p, q] } = duo('teres'), i = a.info.get(p.uid)!; p.hp = p.stats.maxHp; a.cues = [];
    hurt(a, p, 40, { ...from(0, u.uid), basic: true }); expect(i.struck).toBeUndefined(); expect(a.popups.at(-1)!.skill).toBeUndefined();
    hurt(a, p, 40, from(0, u.uid)); expect(i.struck!.color).toBe(h.def.color); expect(a.popups.at(-1)!.skill).toBe(h.def.color); expect(a.cues.filter((c) => c.id === 'artHit').length).toBe(1);
    const at = i.struck!.at; run(a, 0.05); hurt(a, p, 40, from(0, u.uid)); expect(i.struck!.at).toBe(at);
    hurt(a, p, 99999, from(0, u.uid)); hurt(a, q, 99999, from(0, u.uid)); expect(a.calls.map((c) => c.text)).toEqual(['첫 처치', '2연속 처치']); run(a, 3); expect(a.calls.length).toBe(0);
  });
  it('쓰러진 까닭: 지난 10초 동안 받은 피해를 때린 이별로 많은 순서로 모은다', () => {
    const { a, h, u, foes: [p, q] } = duo('teres'), E = (w: typeof p) => a.info.get(w.uid)!.hero!; u.hp = u.stats.maxHp;
    hurt(a, u, 50, from(E(p), p.uid)); run(a, 11); hurt(a, u, 60, { ...from(E(p), p.uid), basic: true }); hurt(a, u, 99, from(E(q), q.uid)); hurt(a, u, 99999, from(E(q), q.uid));
    const r = deathReport(h); expect(r.map((x) => x.who)).toEqual([E(q), E(p)]); expect(r[0].dmg).toBeGreaterThan(r[1].dmg); expect(r[1].parts).toMatch(/^공격 \d+$/);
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
    u.pos = { ...CORE_POS.player, x: CORE_POS.player.x + 100 }; expect(buy(a, h, saw)).toBe(true);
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
    expect(Math.abs(me.pos.x - CORE_POS.player.x)).toBeLessThan(200);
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
      h.level = 10; me.pos = { x: 1250, y: 500 }; foe.pos = { x: 1310, y: 500 }; me.stats.maxHp = me.hp = 9000; foe.stats.maxHp = foe.hp = 9000; look(a);
      expect(cast(a, h, n, foe.pos), `${k} ${s.id}`).toBe(true); expect(cast(a, h, n, foe.pos)).toBe(false);
      run(a, 6);
      if (s.dmg) expect(foe.hp, `${k} ${s.id}`).toBeLessThan(8995);
      run(a, 5);
      expect(a.runs.length).toBe(0); expect(a.b.ultRuns?.length ?? 0).toBe(0); expect(inSky(a, me)).toBe(false); expect(h.boosts.length).toBe(0);
    }
  });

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
    const a = createArena({ hero: 'ion', seed: 5, practice: true }), h = a.heroes[0], foes = a.heroes.slice(3), d = a.drill!; run(a, 3);
    const u = bodyOf(a, h)!, p = bodyOf(a, foes[0])!; expect(dist2(p.pos, DUMMY_AT[0])).toBeLessThan(400); expect(a.wave).toBe(0); expect(u.hp).toBe(u.stats.maxHp); expect(foes.every((f) => f.dealt === 0)).toBe(true);
    levelUp(a, 'max'); expect(h.level).toBe(MAX_LEVEL); richer(a); expect(h.gold).toBeGreaterThan(5900); expect(buy(a, h, ITEMS[0])).toBe(true);
    hurt(a, p, 300, from(0, u.uid)); run(a, 0.1); expect(drillRate(d).sum).toBeGreaterThan(50); run(a, 4); expect(p.hp).toBe(p.stats.maxHp);
    hurt(a, p, 1e6, from(0, u.uid)); run(a, 2.5); expect(bodyOf(a, foes[0])).toBeTruthy(); expect(dist2(bodyOf(a, foes[0])!.pos, DUMMY_AT[0])).toBeLessThan(400);
    hurt(a, bodyOf(a, h)!, 1e6, from(3, null)); expect(bodyOf(a, h)!.hp).toBeGreaterThan(0); flip(a, 'tough'); hurt(a, bodyOf(a, h)!, 1e6, from(3, null)); run(a, 2.5); expect(dist2(bodyOf(a, h)!.pos, DRILL_AT)).toBeLessThan(3000);
    flip(a, 'free'); cast(a, h, 0, DUMMY_AT[0]); run(a, 0.4); expect(h.cds[0]).toBe(0);
    flip(a, 'waves'); run(a, 2); expect(a.wave).toBe(1); flip(a, 'fight'); run(a, 6); expect(foes.some((f) => f.dealt > 0)).toBe(true); flip(a, 'fight'); expect(foes.every((f) => !f.ai)).toBe(true);
    flip(a, 'mates'); run(a, 4); flip(a, 'mates'); expect(dist2(bodyOf(a, a.heroes[1])!.pos, CORE_POS.player)).toBeLessThan(200 ** 2);
    a.b.time = 1260; run(a, 3); expect(towersLeft(a, 'player')).toBe(3); // 균열이 넘치지 않는다
    hurt(a, a.cores.enemy, 1e7, { ...from(0, u.uid), burn: true }); expect(a.winner).toBeNull(); expect(createArena({ hero: 'ion', seed: 5 }).drill).toBeUndefined();
  }, 20000);

  it('스킬마다 제 소리가 있고, 규칙이 알맞은 때에 소리를 적는다', () => {
    for (const k of HERO_KEYS) for (const s of HEROES[k].skills) expect(SKILL_SOUND[s.id], `${k} ${s.id}`).toBeTruthy();
    const a = createArena({ hero: 'velo', seed: 40, teams: { player: ['velo', 'lennox', 'charon'], enemy: ['velo', 'lennox', 'charon'] } }); idle(a);
    const h = a.heroes[0], ids = () => { const c = a.cues.map((x) => x.id); a.cues = []; return c; };
    a.cues = []; h.level = 10; cast(a, h, 1, bodyOf(a, h)!.pos); expect(ids()).toContain('s:spin');
    hurt(a, bodyOf(a, a.heroes[3])!, 1e6, from(0, null)); expect(ids()).toContain('first');
    hurt(a, bodyOf(a, h)!, 1e6, from(4, null)); expect(ids()).toContain('myDeath');
    a.cues = []; while (h.uid === null) stepArena(a); expect(ids()).toContain('respawn');
  });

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
  }, 60000);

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

  it('균열 범람: 20분부터 맨 앞 건물이 타들어 가고, 건물을 더 남긴 쪽이 24분 안에 이긴다', () => {
    const a = createArena({ hero: 'velo', seed: 5, auto: true }), T = (s: 'player' | 'enemy') => a.b.units.filter((u) => u.side === s && u.hp > 0 && a.info.get(u.uid)?.kind === 'tower').sort((x, y) => a.info.get(x.uid)!.tier! - a.info.get(y.uid)!.tier!);
    const lost = T('enemy')[0]; lost.hp = 0; a.b.time = 1199; const burn = (s: number) => { for (let i = 0; i < s * 30 && !a.winner; i++) { a.b.time += 1 / 30; flood(a); } };
    const p0 = T('player')[0].hp; burn(0.9); expect(T('player')[0].hp).toBe(p0); burn(3); expect(T('player')[0].hp).toBeLessThan(p0); burn(230); expect(a.winner).toBe('player'); expect(a.b.time).toBeLessThan(1440);
  });

  it('본진은 포탑보다 멀리 닿는 불덩이로 다가온 영웅과 곁의 적까지 때리고, 이어 맞을수록 아프다', () => {
    const a = createArena({ hero: 'velo', seed: 3 }); idle(a);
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
    const v = near('velo', 'halvar'); expect(classOn(v.a, v.h)).toBe(false); const sp = v.u.stats.moveSpeed; hit(v); expect(classOn(v.a, v.h)).toBe(true); expect(v.u.stats.moveSpeed).toBeGreaterThan(sp); v.a.b.time += 3.1; tend(v.a, v.h); expect(classOn(v.a, v.h)).toBe(false); expect(v.u.stats.moveSpeed).toBeCloseTo(sp);
    const g = near('ion', 'bran', ['velo', 'lennox']); const b = g.a.heroes[4], bu = bodyOf(g.a, b)!; const far = hurt(g.a, bu, 50, { hero: 0, uid: g.u.uid }); bu.pos = { ...g.t.pos }; expect(hurt(g.a, bu, 50, { hero: 0, uid: g.u.uid }) / far).toBeCloseTo(1 - CLASS_RULE.bulwark.taken);
    const n = near('ion', 'velo'); const full = hit(n); n.t.hp = n.t.stats.maxHp * 0.3; expect(hit(n) / full).toBeCloseTo(1 + CLASS_RULE.hunter.dmg);
    const m = near('lennox', 'ion'); const calm = hit(m, true); hurt(m.a, m.u, 10, { hero: m.e.id, uid: m.t.uid }); expect(calm / hit(m, true)).toBeCloseTo(1 + CLASS_RULE.marksman.dmg);
    const c = near('charon', 'velo'); const free = hit(c); stun(c.a, c.t, 1); expect(hit(c) / free).toBeCloseTo(1 + CLASS_RULE.controller.dmg);
    const s = near('exmachina', 'velo'); const mate = bodyOf(s.a, s.a.heroes[1])!; mate.pos = { ...s.u.pos }; mate.hp = 100; for (let i = 0; i < 30; i++) tend(s.a, s.h); expect(mate.hp - 100).toBeCloseTo(mate.stats.maxHp * CLASS_RULE.support.heal, 1);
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
    const a = createArena({ hero: 'velo', seed: 5 }), world = new THREE.Scene(); let puffs = 0;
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
