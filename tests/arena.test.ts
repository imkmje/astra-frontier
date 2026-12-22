/** 외전 「포르타 아스트라: 아레나」 규칙 시험 */
import { describe, expect, it } from 'vitest';
import { HEROES, HERO_KEYS, MAX_LEVEL, UNLOCK } from '../src/arena/heroes';
import { TOWER_POS, baseStage } from '../src/arena/map';
import { bodyOf, buy, buyCost, cast, give, guarded, hurt, kindOf, towersOf, unitOf, xpNeed, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena, towersLeft } from '../src/arena/sim';
import { unitById } from '../src/data/registry';
import { existsSync } from 'node:fs';

const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec; while (a.b.time < to && !a.winner) stepArena(a); };
/** 판단하지 않는 허수아비로 */
const idle = (a: ArenaState) => { for (const h of a.heroes) { h.ai = false; h.move = { x: 0, y: 0 }; h.attack = false; } a.nextWave = 1e9; };
const from = (hero: number, uid: number | null) => ({ hero, uid });

describe('아레나', () => {
  it('3대3으로 시작하고, 원작 시작 병력은 섞이지 않는다', () => {
    const a = createArena({ hero: 'lennox', seed: 1 });
    expect(a.heroes.map((h) => h.side)).toEqual(['player', 'player', 'player', 'enemy', 'enemy', 'enemy']);
    expect(a.heroes[0].def.key).toBe('lennox');
    expect(a.b.units.every((u) => ['hero', 'tower'].includes(kindOf(a, u)))).toBe(true);
    expect([towersLeft(a, 'player'), towersLeft(a, 'enemy')]).toEqual([2, 2]);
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
    const [outer, inner] = towersOf(a, 'enemy').sort((p, q) => p.pos.x - q.pos.x);
    expect(hurt(a, inner, 500, from(0, null))).toBe(0);
    expect(hurt(a, a.cores.enemy, 500, from(0, null))).toBe(0);
    outer.hp = 1; expect(hurt(a, outer, 500, from(0, null))).toBeGreaterThan(0);
    stepArena(a);
    expect(guarded(a, inner)).toBe(false); expect(guarded(a, a.cores.enemy)).toBe(true);
    inner.hp = 1; hurt(a, inner, 500, from(0, null)); stepArena(a);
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

  it('골드로 강화하고, 모자라면 살 수 없다', () => {
    const a = createArena({ hero: 'velo', seed: 5 }); idle(a);
    const h = a.heroes[0]; h.gold = buyCost(0) - 1; expect(buy(a, h, 'atk')).toBe(false);
    h.gold = buyCost(0); const atk = bodyOf(a, h)!.stats.attackDamage; expect(buy(a, h, 'atk')).toBe(true);
    expect(h.gold).toBe(0); expect(bodyOf(a, h)!.stats.attackDamage).toBeGreaterThan(atk);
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
});
