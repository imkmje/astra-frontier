import { beforeEach, describe, expect, it } from 'vitest';
import { COACH, GangWatch, homeWise } from '../src/arena/coach';
import { MAP_W, laneY } from '../src/arena/map';
import { advise } from '../src/arena/mystate';
import { bodyOf, look, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

let a: ArenaState; const put = (i: number, x: number) => { const u = bodyOf(a, a.heroes[i])!; u.pos = { x, y: laneY(0, x) }; return u; };
beforeEach(() => { a = createArena({ hero: 'grit', seed: 3, teams: { player: ['grit', 'orr', 'igna'], enemy: ['teres', 'vespa', 'morgan'] } } as never) as ArenaState; stepArena(a); for (let i = 1; i < 6; i++) put(i, i < 3 ? 300 : MAP_W - 300); a.b.time = 100; a.heroes[0].lastHurt = 0; });
describe('귀환 권하기', () => {
  it('다치고 둘레가 조용할 때만 권한다', () => {
    const h = a.heroes[0], u = put(0, 1700); h.gold = 0; look(a); expect(homeWise(a, h)).toBe(false);
    u.hp = u.stats.maxHp * 0.3; expect(homeWise(a, h)).toBe(true); h.lastHurt = a.b.time - 1; expect(homeWise(a, h)).toBe(false); h.lastHurt = 0;
    put(3, 1700 + 300); look(a); expect(homeWise(a, h)).toBe(false); put(3, MAP_W - 300); look(a); h.recallAt = a.b.time + 5; expect(homeWise(a, h)).toBe(false);
  });
  it('살 것이 모였으면 덜 다쳤어도 권한다', () => { const h = a.heroes[0], u = put(0, 1700); look(a); u.hp = u.stats.maxHp * 0.45; h.gold = 0; expect(homeWise(a, h)).toBe(false); h.gold = 5000; expect(homeWise(a, h)).toBe(true); });
});
describe('몰릴 때 알리기', () => {
  const said = () => a.feed.filter((p) => p.text.includes('물러나세요')).length;
  it('우리 편보다 많은 적이 다가온 순간에 한 번만 알리고, 떨어졌다 다시 몰리면 또 알린다', () => {
    const w = new GangWatch(); put(0, 1700); put(3, 2000); look(a); w.step(a); expect(said()).toBe(0); // 하나면 조용하다
    put(4, 2010); look(a); w.step(a); expect(said()).toBe(1); a.feed.length = 0;
    for (let i = 0; i < 20; i++) { a.b.time += 1; w.step(a); } expect(said()).toBe(0);
    a.b.time += COACH.lull; w.step(a); expect(said()).toBe(1);
  });
  const walk = (i: number, vx: number) => { bodyOf(a, a.heroes[i])!.vel = { x: vx, y: 0 }; };
  /** 둘레에 선 적의 걸음은 그대로 두고 시간만 흘려 가며 본다 */
  const watch = (w: GangWatch, sec: number) => { for (let k = 0; k < sec * 10; k++) { a.b.time += 0.1; w.step(a); } };
  it('멀리 서 있거나 다른 데로 가는 적은 둘이 보여도 알리지 않는다', () => {
    const w = new GangWatch(); put(0, 1700); put(3, 2250); put(4, 2300); look(a); walk(3, 0); walk(4, 0); watch(w, 30); expect(said()).toBe(0);
    walk(3, 120); walk(4, 120); watch(w, 5); expect(said()).toBe(0); walk(3, -120); walk(4, 0); watch(w, 5); expect(said()).toBe(0); // 하나만 다가온다
  });
  it('떨어져 있어도 둘이 나에게 걸어오면 닿기 전에 알린다', () => { const w = new GangWatch(); put(0, 1700); put(3, 2250); put(4, 2300); look(a); walk(3, -120); walk(4, -120); watch(w, 1.5); expect(said()).toBe(1); });
  it('안개 너머에서 다가오는 적은 알려 주지 않는다', () => {
    const w = new GangWatch(); put(0, 1700); put(3, 2000); put(4, 2050); walk(3, -120); walk(4, -120); a.vis.player.clear(); watch(w, 3); expect(said()).toBe(0);
    a.vis.player.add(a.heroes[3].uid!); watch(w, 3); expect(said()).toBe(0); // 하나만 보이면 하나만 안다
  });
  it('내 영웅 위가 아니라 위쪽 알림 줄에 적고, 판의 번호를 쓰지 않는다', () => {
    const w = new GangWatch(), id = a.b.nextId, n = a.popups.length; a.feed.push({ at: a.b.time, text: '다른 알림', side: null, key: 7 }); put(0, 1700); put(3, 2000); put(4, 2010); look(a); w.step(a);
    expect(said()).toBe(1); expect(a.popups.length).toBe(n); expect(a.b.nextId).toBe(id); advise(a, '다른 조언'); expect(new Set(a.feed.map((f) => f.key)).size).toBe(a.feed.length);
    for (let i = 0; i < 9; i++) advise(a, `조언 ${i}`); expect(a.feed.length).toBe(6);
  });
  it('쓰러지면 물러나라는 알림만 거두고 다른 알림은 둔다', () => {
    const w = new GangWatch(); put(0, 1700); put(3, 2000); put(4, 2010); look(a); w.step(a); advise(a, '다른 조언'); expect(said()).toBe(1);
    a.heroes[0].uid = null; w.step(a); expect(said()).toBe(0); expect(a.feed.some((f) => f.text === '다른 조언')).toBe(true);
  });
  it('곁에 우리 편이 있어 수가 맞으면 알리지 않는다', () => { const w = new GangWatch(); put(0, 1700); put(1, 1600); put(3, 2000); put(4, 2010); look(a); w.step(a); expect(said()).toBe(0); });
});
