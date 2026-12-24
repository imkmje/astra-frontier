import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import { MAP, MAP_IDS } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { KEEP_EVERY, Keeper, dropRun, findRun, openRun } from '../src/arena/resume';
import { readArenaLogs } from '../src/arena/record';
import { bodyOf, cast, unitOf, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, pack, toText, unpack } from '../src/arena/snapshot';

const run = (a: ArenaState, steps: number) => { for (let i = 0; i < steps && !a.winner; i++) stepArena(a); };
const make = (seed = 3) => createArena({ hero: 'velo', seed, teams: { player: ['velo', 'lennox', 'halvar'], enemy: ['bran', 'ion', 'canon'] } });

/** 판을 통째로 견주는 글: 곧 사라지는 그림과 소리만 뺀다 */
const all = ({ ctx: _, ...a }: ArenaState): string => JSON.stringify({ ...a, b: { ...a.b, particles: 0, sounds: 0 }, cues: 0, popups: 0, calls: 0 }, (_, x: unknown) => (x instanceof Map ? ['M', ...x] : x instanceof Set ? ['S', ...x] : x === undefined ? '~u' : typeof x === 'number' && (!Number.isFinite(x) || Object.is(x, -0)) ? `~${Object.is(x, -0) ? '-0' : x}` : x));

/** 시험용 저장소. full 이면 큰 것을 적지 못한다 */
function store() {
  const m = new Map<string, string>(), s = { full: false, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (s.full && v.length > 5000) throw new Error('자리 없음'); m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, clear: () => m.clear(), key: () => null, length: 0, m };
  vi.stubGlobal('localStorage', s); return s;
}

describe('판 적기와 되살리기', () => {
  it('JSON 이 잃는 값과 함께 가리키는 것, 서로 도는 것을 그대로 되살린다', () => {
    const one = { x: -0, y: Infinity }, ring: Record<string, unknown> = { one, n: NaN, u: undefined, s: '글"\n' }; ring.me = ring;
    const v = { ring, list: [one, [], null, true, -3], map: new Map<unknown, unknown>([[1, one], ['둘', new Set([1, 2])]]), hero: HEROES.velo }, w = unpack(pack(v)) as typeof v;
    expect(w).toEqual(v); expect(Object.is(w.ring.one && (w.ring.one as typeof one).x, -0)).toBe(true); expect('u' in w.ring).toBe(true);
    expect(w.ring.me).toBe(w.ring); expect(w.map.get(1)).toBe(w.list[0]); expect(w.ring.one).toBe(w.list[0]); expect(w.hero).toBe(HEROES.velo);
    expect(() => pack({ f: () => 1 })).toThrow(); expect(() => pack({ d: new Date() })).toThrow();
  });
  it('영웅 모두, 전장 모두, 규칙 넷: 중간에 되살려 둔 판이 끊지 않은 판과 끝까지 똑같다', () => {
    const met = new Set<string>(); let n = 7; const rnd = () => (n = Math.imul(n, 48271) >>> 1) / 2147483648;
    for (let g = 0; g * 6 < HERO_KEYS.length; g++) {
      const p = Array.from({ length: 6 }, (_, i) => HERO_KEYS[(g * 6 + i) % HERO_KEYS.length]); p.forEach((k) => met.add(k));
      const a = createArena({ hero: p[0], seed: 40 + g, auto: true, map: MAP_IDS[g % 4], rule: RULE_KEYS[(g + (g >> 2) + 2) % 4], level: 'hard', teams: { player: p.slice(0, 3), enemy: p.slice(3) } });
      for (const h of a.heroes) h.level = 9; // 궁극기까지 나오게
      run(a, 900 + Math.floor(rnd() * 1500)); const map = MAP.id, text = toText(a);
      run(a, 900); const want = all(a);
      createArena({ hero: 'velo', seed: 1, map: MAP_IDS[(g + 1) % 4] }); // 다른 전장을 다녀와도
      const b = fromText(text); expect(MAP.id).toBe(map); expect(toText(b)).toBe(text); run(b, 900);
      expect(b.b.units.map((u) => [u.defId, u.pos.x, u.pos.y, u.hp])).toEqual(a.b.units.map((u) => [u.defId, u.pos.x, u.pos.y, u.hp])); expect(b.heroes.map((h) => [h.gold, h.kills])).toEqual(a.heroes.map((h) => [h.gold, h.kills]));
      expect(all(b) === want, p.join()).toBe(true);
    }
    expect(met.size).toBe(HERO_KEYS.length);
  }, 120000);
  it('셀린의 새끼 떼가 떨어지는 도중에 끊어도 새끼가 나온다', () => {
    const a = createArena({ hero: 'selin', seed: 2, teams: { player: ['selin', 'velo', 'halvar'], enemy: ['bran', 'ion', 'canon'] } }), h = a.heroes[0], i = h.def.skills.findIndex((s) => (s.id + s.icon + JSON.stringify(s)).includes('swarmlings')); expect(i).toBeGreaterThanOrEqual(0);
    h.level = 9; run(a, 5); const u = bodyOf(a, h)!; expect(cast(a, h, i, { x: u.pos.x + 150, y: u.pos.y })).toBe(true); expect([...a.fx.values()].some((x) => x.land)).toBe(true);
    const b = fromText(toText(a)); run(b, 60); expect(b.b.units.some((x) => x.defId === 'sel_brood')).toBe(true);
  });
});

describe('하던 판 이어하기', () => {
  let s: ReturnType<typeof store>; beforeEach(() => { s = store(); });
  const drop = (a: ArenaState, w: 'player' | 'enemy') => { a.winner = w; };

  it('몇 초마다 적고, 소개와 상태를 되살리며, 열어도 저장은 남는다', () => {
    const a = make(), k = new Keeper(a); run(a, 60); k.watch(); expect(findRun()).toBe(null);
    run(a, KEEP_EVERY * 30); k.watch(); const r = findRun()!; expect(r.old).toBe(false); expect(r.head).toMatchObject({ hero: 'velo', map: 'horizon', rule: 'std', level: 'normal', score: [0, 0] });
    const o = openRun()!; expect(o.a.b.time).toBe(a.b.time); expect(unitOf(o.a, o.a.heroes[0].uid)?.pos).toEqual(bodyOf(a, a.heroes[0])!.pos); expect(findRun()).not.toBe(null);
  });
  it('승패가 갈리면 저장이 사라지고 전적은 한 번만 남는다. 같은 저장을 되돌려 놓아도 다시 열리지 않는다', () => {
    const a = make(), k = new Keeper(a); run(a, 60); expect(k.save()).toBe(true); const old = s.m.get('astra-arena.run')!;
    drop(a, 'enemy'); k.watch(); k.watch(); expect(k.settle()?.ok).toBe(true); expect(readArenaLogs().length).toBe(1); expect(readArenaLogs()[0].w).toBe(false); expect(findRun()).toBe(null);
    s.m.set('astra-arena.run', old); expect(openRun()).toBe(null); expect(findRun()).toBe(null); expect(k.save()).toBe(false);
  });
  it('같은 판을 두 창에서 이어 하면 나중에 연 창만 저장하고 적는다. 다른 판을 하던 창은 제 전적을 적는다', () => {
    const a = make(), k = new Keeper(a); run(a, 60); k.save();
    const r = openRun()!, k2 = new Keeper(r.a, r.head.id); expect(k.save()).toBe(false); expect(k2.save()).toBe(true);
    drop(a, 'player'); expect(k.settle()).toMatchObject({ ok: false, again: true }); expect(readArenaLogs().length).toBe(0); expect(findRun()).not.toBe(null);
    const c = make(9), k3 = new Keeper(c); run(c, 30); k3.save(); drop(r.a, 'enemy'); expect(k2.settle()?.ok).toBe(true); expect(readArenaLogs().length).toBe(1); expect(findRun()).not.toBe(null);
  });
  it('버리면 사라지고, 게임 판이 바뀌면 이어할 수 없으며, 깨진 저장은 지운다', () => {
    const a = make(), k = new Keeper(a); run(a, 60); k.save(); const t = s.m.get('astra-arena.run')!;
    s.m.set('astra-arena.run', t.replace(/"v":"[^"]*"/, '"v":"0.0.1"')); expect(findRun()?.old).toBe(true); expect(openRun()).toBe(null); expect(findRun()).toBe(null);
    for (const bad of ['', '{', 'null\n[]', t.slice(0, -40), t.replace('"hp"', '"hq"'), t.split('\n')[0]]) { s.m.set('astra-arena.run', bad); expect(findRun(), bad.slice(0, 20)).toBe(null); expect(openRun()).toBe(null); }
    const k2 = new Keeper(a); k2.save(); expect(findRun()).not.toBe(null); k2.drop(); expect(findRun()).toBe(null); expect(k2.save()).toBe(false); dropRun();
  });
  it('자리가 모자라거나 저장을 막은 기기에서도 판은 그대로 간다', () => {
    const a = make(), k = new Keeper(a); run(a, 60); k.save(); s.full = true; run(a, 60); expect(k.save()).toBe(false); expect(findRun()).toBe(null);
    vi.stubGlobal('localStorage', { getItem() { throw new Error('막힘'); }, setItem() { throw new Error('막힘'); }, removeItem() { throw new Error('막힘'); } });
    expect(findRun()).toBe(null); const q = new Keeper(a); expect(q.save()).toBe(false); q.watch();
  });
});
