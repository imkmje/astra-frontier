import { describe, expect, it, vi } from 'vitest';
import * as tape from '../src/arena/tape';
import { DEED, TIP, TREND, advise, gist, goldNote, packReview, spell, tell, unpackReview, type Beat, type Deed, type Review } from '../src/arena/review';
import { logOf } from '../src/arena/record';
import type { ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { ARENA_REVIEWS, ARENA_REVIEW_MAX, mergeArenaLogs, sanitizeArenaLog } from '../src/store/arenaRecords';
import type { RuleKey } from '../src/arena/modes';
import type { MapId } from '../src/arena/map';
import { josa } from '../src/engine/josa';
import type { ArenaLog } from '../src/engine/types';

/** 판 돌아보기 */
const make = (seed: number, rule: RuleKey = 'std', map: MapId = 'horizon') => createArena({ hero: 'velo', seed, auto: true, rule, map });
const play = (a: ArenaState, to = 1500) => { while (!a.winner && a.b.time < to) { stepArena(a); a.cues.length = 0; } return a; };
const fell = (a: ArenaState, side: 'player' | 'enemy') => { a.cores[side].hp = 0; a.winner = side === 'player' ? 'enemy' : 'player'; stepArena(a); };
const HZ = 'arena_horizonRoad';
const base: Review = { heroes: ['velo', 'lennox', 'ion', 'grida', 'nox', 'kecht'], t: 600, win: true, line: [0, 100, -200], marks: [], beats: [], tips: [], trend: { k: TREND.even, at: 0, gold: 0 }, towers: [0, 0], giants: [0, 0] };
const deed = (k: number, s: 0 | 1, more: Partial<Deed> = {}): Deed => ({ k, s, n: 1, x: k === DEED.kill ? 1 : 0, y: 0, z: 0, loose: 0, ...more });
const beat = (lead: 0 | 1, deeds: Deed[], more: Partial<Beat> = {}): Beat => ({ t: 432, to: 440, gold: 0, was: 0, lead, deeds, ...more });
const say = (lead: 0 | 1, ...d: Deed[]) => tell(beat(lead, d), base, HZ);

describe('판의 기록', () => {
  it('기록이 있든 없든 판은 똑같이 흘러간다', () => {
    const look = (a: ArenaState) => JSON.stringify([a.winner, a.b.time, a.b.nextId, a.heroes.map((h) => [h.kills, h.deaths, h.gold, h.xp, h.items, h.dealt, h.cds]), a.b.units.map((u) => [u.uid, u.hp, u.pos])]);
    const a = play(make(11), 200), spy = vi.spyOn(tape, 'tapeStep').mockImplementation(() => {});
    const b = play(make(11), 200); spy.mockRestore();
    expect(a.tape!.line.length).toBeGreaterThan(50); expect(b.tape).toBe(undefined); expect(look(a)).toBe(look(b));
  }, 60000);
  it('기록은 순수한 데이터라 옮겨 적어도 그대로이고, 도중에 옮겨 적은 판도 끝까지 같은 돌아보기가 나온다', () => {
    const a = play(make(4, 'blitz'), 100), b = play(make(4, 'blitz'), 100); b.tape = JSON.parse(JSON.stringify(b.tape));
    expect(b.tape).toEqual(a.tape); play(a); play(b); expect(a.tape!.out).toBeTruthy(); expect(b.tape!.out).toEqual(a.tape!.out);
  }, 120000);
  it('처치·포탑 수가 판의 실제 수와 맞고, 줄여 적었다 풀어도 같으며 한도 안에 든다', () => {
    for (const [seed, rule, map] of [[8, 'blitz', 'glacia'], [9, 'duel', 'sylvan']] as const) {
      const a = play(make(seed, rule, map)), T = a.tape!, r = T.out!;
      expect(T.acts.filter((x) => x.k === DEED.kill)).toHaveLength(a.heroes.reduce((n, h) => n + h.deaths, 0));
      a.heroes.forEach((h, i) => expect(T.acts.filter((x) => x.k === DEED.kill && x.by === i), h.def.key).toHaveLength(h.kills));
      expect(r.beats.length).toBeGreaterThanOrEqual(1); expect(r.beats.length).toBeLessThanOrEqual(4); expect(r.win).toBe(a.winner === 'player');
      const text = packReview(r); expect(text.length).toBeLessThan(ARENA_REVIEW_MAX); expect(unpackReview(text)).toEqual(r); expect(logOf(a).v).toBe(text);
    }
  }, 240000);
  it('시작하자마자 본진이 무너진 판, 아직 끝나지 않은 판, 연습 판에서도 깨지지 않는다', () => {
    for (const side of ['player', 'enemy'] as const) {
      const a = make(3); stepArena(a); fell(a, side); const r = a.tape!.out!; expect(a.winner).toBeTruthy(); expect(r.beats).toHaveLength(1); expect(r.tips).toEqual([]);
      expect(tell(r.beats[0], r, HZ)).toBe(side === 'enemy' ? '우리 편이 나이트폴을 무너뜨렸습니다.' : '적이 데이브레이크를 무너뜨렸습니다.'); expect(gist(r)).not.toMatch(/NaN|undefined/); expect(unpackReview(packReview(r))).toEqual(r);
    }
    const c = make(3); stepArena(c); c.winner = 'player'; expect(logOf(c).v).toBe(undefined);
    const d = createArena({ hero: 'velo', seed: 1, practice: true }); stepArena(d); expect(d.tape).toBe(undefined);
    const e = play(make(5), 60); delete e.tape; stepArena(e); fell(e, 'enemy'); expect(e.tape!.out).toBe(null); expect(logOf(e).v).toBe(undefined); // 도중부터 적은 판
  }, 60000);
});

describe('문장', () => {
  it('와/과', () => { expect(josa('포탑', '와/과')).toBe('포탑과'); expect(josa('거수', '와/과')).toBe('거수와'); });
  it('조사가 받침에 맞고, 여럿은 세는 말로 적는다', () => {
    expect(say(0, deed(DEED.giant, 0), deed(DEED.tower, 0, { x: 1, y: 1 }))).toBe('우리 편이 대턱 거수를 잡고 적 안쪽 포탑을 무너뜨렸습니다.');
    expect(say(0, deed(DEED.kill, 0, { y: 3 }))).toBe('우리 편이 적 그리다를 쓰러뜨렸습니다.'); expect(say(0, deed(DEED.kill, 0, { y: 5 }))).toBe('우리 편이 적 케흐트를 쓰러뜨렸습니다.');
    expect(say(1, deed(DEED.kill, 1, { y: 2 }))).toBe('적이 우리 편 이온을 쓰러뜨렸습니다.'); expect(say(1, deed(DEED.kill, 1, { y: 0 }))).toBe('적이 내 영웅 벨로를 쓰러뜨렸습니다.');
    expect(say(0, deed(DEED.kill, 0, { n: 3, x: 3, z: 1 }))).toBe('우리 편이 적 영웅 셋을 모두 쓰러뜨렸습니다. 그 가운데 하나는 내 영웅이 쓰러뜨렸습니다.');
    expect(say(0, deed(DEED.kill, 0, { n: 4, x: 3, z: 2 }))).toBe('우리 편이 적 영웅을 네 번 쓰러뜨렸습니다. 그 가운데 두 번은 내 영웅이 쓰러뜨렸습니다.');
    expect(say(0, deed(DEED.kill, 0, { n: 3, x: 3, z: 1 }), deed(DEED.giant, 0))).toBe('우리 편이 적 영웅 셋을 모두 쓰러뜨리고 대턱 거수를 잡았습니다. 쓰러진 적 영웅 가운데 하나는 내 영웅이 쓰러뜨렸습니다.');
    expect(say(0, deed(DEED.kill, 0, { n: 2, x: 2, z: 2 }))).toBe('내 영웅이 적 영웅 둘을 쓰러뜨렸습니다.');
    expect(tell(beat(1, [deed(DEED.tower, 1, { x: 0, y: 2 })]), base, 'arena_sylvanCross')).toContain('바깥 포탑을');
  });
  it('마지막 순간은 이긴 편의 일로 끝맺는다', () => {
    expect(say(0, deed(DEED.kill, 1, { y: 1 }), deed(DEED.tower, 0, { x: 2 }), deed(DEED.core, 0))).toBe('적은 우리 편 레녹스를 쓰러뜨렸지만, 우리 편이 적 본진 포탑에 이어 나이트폴까지 무너뜨렸습니다.');
    expect(say(1, deed(DEED.tower, 1, { x: 2 }), deed(DEED.kill, 1, { n: 2, x: 2 }), deed(DEED.core, 1))).toBe('적이 아군 본진 포탑을 무너뜨리고, 우리 영웅 둘을 쓰러뜨린 뒤 데이브레이크를 무너뜨렸습니다.');
    expect(say(0, deed(DEED.kill, 0, { y: 4 }), deed(DEED.goal, 0, { n: 15 }))).toBe('우리 편이 적 녹스를 쓰러뜨리고 처치 15번을 먼저 채웠습니다.');
  });
  it('누가 했는지 모르는 일은 누가 했다고 적지 않는다', () => {
    expect(say(0, deed(DEED.tower, 0, { x: 2, loose: 1 }), deed(DEED.core, 0, { loose: 1 }))).toBe('균열이 넘치는 동안 적 본진 포탑과 나이트폴이 잇달아 무너졌습니다.');
    expect(say(0, deed(DEED.kill, 0, { y: 4, loose: 1 }))).toBe('적 녹스가 쓰러졌습니다.');
  });
  it('골드가 뒤집힌 때를 말하고, 조금 움직였으면 말하지 않는다', () => {
    expect(goldNote(beat(0, [], { was: -400, gold: 900 }))).toBe('골드 차이가 900만큼 우리 쪽으로 움직였습니다. 이때 우리 편이 골드에서 앞서기 시작했습니다.');
    expect(goldNote(beat(0, [], { was: 400, gold: 900 }))).not.toContain('앞서기'); expect(goldNote(beat(0, [], { gold: 60 }))).toBe('');
    expect(spell(60)).toBe('1분'); expect(spell(432)).toBe('7분 12초'); expect(spell(0)).toBe('0초');
    expect(gist({ ...base, win: false, trend: { k: TREND.behind, at: 0, gold: 420 }, towers: [2, 2], giants: [2, 1] })).toBe('판이 끝날 때 골드는 우리 편이 420 앞서 있었지만, 승리는 적에게 돌아갔습니다. 포탑은 양쪽이 둘씩 무너뜨렸습니다. 대턱 거수는 우리 편이 두 번, 적이 한 번 잡았습니다.');
  });
  it('도움말의 조사와 수', () => {
    expect(advise({ k: TIP.gold, n: 2143, of: 310, i: 0 }, base).text).toContain('골드 2,140이 남아 있었습니다. 마지막으로 아이템을 산 지 5분 10초가 지난');
    expect(advise({ k: TIP.gold, n: 2143, of: 300, i: 0 }, base).text).toContain('5분이 지난');
    expect(advise({ k: TIP.tower, n: 3, of: 5, i: 0 }, base).text).toContain('쓰러진 다섯 번 가운데 세 번은');
  });
});

describe('내 영웅에게 하는 말', () => {
  const calm = () => { const a = make(2); stepArena(a); a.b.time = 400; Object.assign(a.heroes[0], { gold: 100, deaths: 3 }); Object.assign(a.tape!, { falls: [{ tower: false, alone: false }, { tower: false, alone: false }, { tower: true, alone: true }], could: [30, 20, 20, 5], casts: [20, 9, 8, 2], boughtAt: 300 }); return a; };
  const kinds = (a: ArenaState) => tape.tipsOf(a, a.tape!).map((t) => t.k);
  it('근거가 없으면 아무 말도 하지 않는다', () => { expect(kinds(calm())).toEqual([]); });
  it('근거가 있을 때만 그 말을 한다', () => {
    const a = calm(); a.tape!.falls[0].tower = true; expect(kinds(a)).toEqual([TIP.tower]);
    const b = calm(); b.tape!.falls[0].alone = true; expect(kinds(b)).toEqual([TIP.alone]);
    const c = calm(); c.heroes[0].gold = 2000; expect(kinds(c)).toEqual([]); c.tape!.boughtAt = 100; expect(kinds(c)).toEqual([TIP.gold]);
    const d = calm(); d.tape!.casts[1] = 1; expect(tape.tipsOf(d, d.tape!)).toEqual([{ k: TIP.skill, n: 1, of: 20, i: 1 }]);
    const e = calm(); e.heroes[0].kills = 5; e.heroes[1].kills = 4; e.heroes[0].assists = 3; expect(tape.tipsOf(e, e.tape!)).toEqual([{ k: TIP.team, n: 8, of: 9, i: 0 }]);
    const f = calm(); f.tape!.falls = []; expect(kinds(f)).toEqual([TIP.alive]);
    const g = calm(); g.diary!.lost = 40; g.heroes[0].cs = 30; expect(kinds(g)).toEqual([]); g.heroes[0].cs = 20; expect(tape.tipsOf(g, g.tape!)).toEqual([{ k: TIP.last, n: 40, of: 60, i: 0 }]); expect(unpackReview(packReview({ ...base, tips: tape.tipsOf(g, g.tape!) }))!.tips[0].k).toBe(TIP.last); expect(advise(tape.tipsOf(g, g.tape!)[0], base).text).toContain('60명 가운데 40명');
  });
});

describe('전적에 남기기', () => {
  const v = packReview(base), log = (n: number, more: Partial<ArenaLog> = {}): ArenaLog => ({ at: new Date(1.8e12 + n * 1000).toISOString(), m: HZ, c: 'velo', w: true, t: 600, k: 3, d: 2, s: 4, l: 9, ...more });
  it('최근 판에만 남고, 깨진 돌아보기는 그것만 버린다', () => {
    const all = mergeArenaLogs(Array.from({ length: 50 }, (_, i) => log(i, { v }))); expect(all).toHaveLength(50); expect(all.filter((l) => l.v)).toHaveLength(ARENA_REVIEWS); expect(all[0].v).toBe(v); expect('v' in all[49]).toBe(false);
    const mix = mergeArenaLogs(Array.from({ length: 60 }, (_, i) => log(i, i % 2 ? { v } : { r: 'gate' }))); expect(mix.filter((l) => l.v)).toHaveLength(ARENA_REVIEWS); // 돌아보기가 없는 관문 줄은 세지 않는다
    expect(sanitizeArenaLog([log(1, { v: 5 as unknown as string }), log(2, { v: 'x'.repeat(5000) }), log(3)])).toEqual([log(3), log(2), log(1)]);
  });
  it('한 기기에만 돌아보기가 있으면 어느 쪽에서 합쳐도 남는다', () => { const a = [log(1, { v })], b = [log(1)]; expect(mergeArenaLogs(a, b)).toEqual(a); expect(mergeArenaLogs(b, a)).toEqual(a); });
  it('읽을 수 없는 글은 null 이다', () => { for (const x of [undefined, '', 'x', '|[]', 'velo|[1]', v.replace('velo', 'nobody'), v.replace('[1,600', '[2,600'), v.slice(0, -3), v.replace('[0,10,-20]', '["a"]')]) expect(unpackReview(x), String(x)).toBe(null); expect(unpackReview(v)).toEqual(base); });
  it('거울탑이 든 판도 전적에서 다시 열린다', () => { const r: Review = { ...base, marks: [{ t: 60, k: DEED.mirror, s: 0 }] }; expect(unpackReview(packReview(r))).toEqual(r); });
});

describe('별다리', () => {
  it('놓은 때와 편이 기록에 남고, 한 번에 하나씩만 센다', () => {
    const a = make(5, 'std', 'stellar'); play(a, 2); expect(a.tape!.laid).toEqual([0, 0]); a.skyway!.laid[1]++; play(a, 6); a.skyway!.laid[0]++; play(a, 10);
    expect(a.tape!.acts.filter((x) => x.k === DEED.bridge).map((x) => x.s)).toEqual([1, 0]); fell(a, 'enemy'); const out = a.tape!.out!; expect(out.marks.filter((m) => m.k === DEED.bridge).map((m) => m.s)).toEqual([1, 0]); expect(unpackReview(packReview(out))).toEqual(out);
    const h = play(make(5), 2); expect(h.tape!.laid).toBeUndefined();
  });
  it('예전 판에서 이어 온 기록은 그때까지 놓인 다리를 다시 세지 않는다', () => {
    const a = make(5, 'std', 'stellar'); play(a, 2); delete a.tape!.laid; a.skyway!.laid[0] = 2; play(a, 6); expect(a.tape!.laid).toEqual([2, 0]); expect(a.tape!.acts.filter((x) => x.k === DEED.bridge)).toHaveLength(0);
  });
  it('글로 읽힌다', () => { expect(say(0, deed(DEED.bridge, 0))).toContain('별다리를 놓'); expect(say(1, deed(DEED.bridge, 1, { n: 2 }))).toContain('별다리를 두 번 놓'); });
});
