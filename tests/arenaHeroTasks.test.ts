import { describe, expect, it } from 'vitest';
import type { ArenaLog } from '../src/engine/types';
import { CLASS_KEYS } from '../src/arena/classes';
import { HEROES, HERO_KEYS, type HeroKey } from '../src/arena/heroes';
import { TASKS, TASK_GOAL as G, gainOf, masteryOf, taskCount, taskRows, tasksDone, tasksOf } from '../src/arena/mastery';
import { logOf } from '../src/arena/record';
import { createArena } from '../src/arena/sim';
import { mergeArenaLogs, sanitizeArenaLog } from '../src/store/arenaRecords';

const log = (n: number, o: Partial<ArenaLog> = {}): ArenaLog => ({ at: new Date(1.8e12 + n * 1000).toISOString(), m: 'arena_horizonRoad', c: 'velo', w: true, t: 600, k: 3, d: 4, s: 4, l: 9, ...o });
const of = (cls: string): HeroKey => HERO_KEYS.find((k) => HEROES[k].cls === cls)!;
const ids = (logs: ArenaLog[], hero: string): string[] => taskRows(logs, hero).filter((r) => r.ok).map((r) => r.task.id);
/** 그 병과의 과제 둘을 한 판에 이루는 줄 */
const BEST: Record<string, Partial<ArenaLog>> = {
  vanguard: { x: ['first'], n: [0, G.lead, 0] }, marksman: { n: [G.troops, G.fire, 0] }, controller: { k: 0, s: Math.max(G.aid, G.part) }, hunter: { k: G.kills, x: ['double'] },
  bulwark: { d: G.wallFalls, n: [0, 0, G.soak] }, support: { s: G.care, d: G.safeFalls },
};

describe('영웅 과제', () => {
  it('영웅마다 넷이고, 병과가 같으면 같은 과제를 받는다', () => {
    for (const k of HERO_KEYS) { const t = tasksOf(k); expect(t).toHaveLength(TASKS); expect(new Set(t.map((c) => c.id)).size).toBe(TASKS); expect(new Set(t.map((c) => c.name)).size).toBe(TASKS); expect(t.map((c) => c.id)).toEqual(tasksOf(of(HEROES[k].cls)).map((c) => c.id)); }
    expect(new Set(CLASS_KEYS.map((c) => tasksOf(of(c)).slice(2).map((t) => t.id).join())).size).toBe(CLASS_KEYS.length);
    expect(tasksOf('nobody')).toEqual([]); expect(taskRows([], 'nobody')).toEqual([]);
  });
  it('한 판도 없으면 이룬 것이 없고, 세 번 이기면 첫 과제를 이룬다', () => {
    expect(tasksDone([], 'velo')).toBe(0);
    expect(ids([log(1), log(2)], 'velo')).not.toContain('win3'); expect(taskRows([log(1), log(2)], 'velo')[0]).toMatchObject({ have: 2, ok: false });
    expect(ids([log(1), log(2), log(3, { w: false }), log(4)], 'velo')).toContain('win3');
  });
  it('「조금 어려움」과 「어려움」에서 이긴 판만 둘째 과제로 친다', () => {
    expect(ids([log(1), log(2, { g: 'easy' }), log(3, { g: 'hard', w: false })], 'velo')).not.toContain('tough');
    expect(ids([log(1, { g: 'firm' })], 'velo')).toContain('tough'); expect(ids([log(1, { g: 'hard' })], 'velo')).toContain('tough');
  });
  it('병과 과제는 그 병과가 하는 일로 이룬다', () => {
    for (const c of CLASS_KEYS) { const hero = of(c), [a, b] = tasksOf(hero).slice(2).map((t) => t.id); expect(ids([log(1, { c: hero })], hero)).toEqual([]); const got = ids([log(1, { c: hero, ...BEST[c] })], hero); expect(got).toContain(a); expect(got).toContain(b); }
  });
  it('목표에 하나 모자라면 이루지 못하고, 한 만큼은 목표를 넘겨 적지 않는다', () => {
    const m = of('marksman'), near = taskRows([log(1, { c: m, n: [G.troops - 1, G.fire - 1, 0] })], m);
    expect(near.filter((r) => r.ok)).toEqual([]); expect(near[2].have).toBe(G.fire - 1); expect(taskCount(near[2])).toBe(`${(G.fire - 1).toLocaleString('ko-KR')} / ${G.fire.toLocaleString('ko-KR')}`);
    expect(taskRows([log(1, { c: m, n: [999, 9e6, 0] })], m)[2].have).toBe(G.fire);
    const b = of('bulwark'); expect(ids([log(1, { c: b, d: G.wallFalls + 1, n: [0, 0, G.wall] })], b)).not.toContain('wall'); expect(ids([log(1, { c: b, d: G.wallFalls, n: [0, 0, G.wall] })], b)).toContain('wall');
    const s = of('support'); expect(ids([log(1, { c: s, d: G.safeFalls, w: false })], s)).not.toContain('safe');
    const k = of('controller'); expect(ids([log(1, { c: k, k: G.part, s: 0, w: false })], k)).not.toContain('part'); expect(ids([log(1, { c: k, k: G.part, s: 0 })], k)).toContain('part');
  });
  it('수치 칸이 없는 옛 판은 0 으로 보고, 나머지 과제는 그대로 센다', () => {
    const m = of('marksman'), old = [1, 2, 3].map((i) => log(i, { c: m, g: 'hard', k: 30, s: 30 }));
    expect(old[0].n).toBeUndefined(); expect(ids(old, m)).toEqual(['win3', 'tough']); expect(taskRows(old, m).slice(2).map((r) => r.have)).toEqual([0, 0]);
    expect(ids([...old, log(4, { c: m, n: [G.troops] })], m)).toEqual(['win3', 'tough', 'troops']); // 칸이 짧아도 된다
  });
  it('다른 영웅의 판, 특별 규칙 판, 관문은 세지 않는다', () => {
    const a = of('hunter'), b = HERO_KEYS.find((k) => HEROES[k].cls === 'hunter' && k !== a)!, won = [1, 2, 3].map((i) => log(i, { c: a, g: 'hard', ...BEST.hunter }));
    expect(tasksDone(won, a)).toBe(TASKS); expect(tasksDone(won, b)).toBe(0); expect(tasksDone(won, 'velo')).toBe(0);
    expect(tasksDone(won.map((l) => ({ ...l, r: 'blitz' })), a)).toBe(0); expect(tasksDone(won.map((l) => ({ ...l, r: 'gate', q: { n: 5 } })), a)).toBe(0);
  });
  it('넷을 모두 이루면 숙련도에 별이 붙는다. 다른 영웅에는 붙지 않는다', () => {
    const a = of('hunter'), won = [1, 2, 3].map((i) => log(i, { c: a, g: 'hard', ...BEST.hunter }));
    expect(masteryOf(won, a).crown).toBe(true); expect(masteryOf(won.slice(1), a).crown).toBeUndefined(); expect(masteryOf([...won, log(9)], 'velo').crown).toBeUndefined(); expect(masteryOf([], a).crown).toBeUndefined();
  });
  it('판이 끝나면 그 판으로 새로 이룬 과제만 알려 준다', () => {
    const a = of('hunter'), two = [1, 2].map((i) => log(i, { c: a }));
    expect(gainOf(two, log(3, { c: a })).tasks.map((t) => t.id)).toEqual(['win3']); expect(gainOf([log(3, { c: a }), ...two], log(4, { c: a })).tasks).toEqual([]);
    const g = gainOf(two, log(3, { c: a, g: 'firm', ...BEST.hunter })); expect(g.tasks).toHaveLength(TASKS); expect(g.from.crown).toBeUndefined(); expect(g.to.crown).toBe(true);
    expect(gainOf(two, log(3, { c: a, w: false, k: G.kills })).tasks.map((t) => t.id)).toEqual(['kills']); expect(gainOf(two, log(3, { c: a, r: 'blitz', k: G.kills })).tasks).toEqual([]);
    expect(gainOf(two, log(3, { c: 'velo' })).tasks).toEqual([]); // 다른 영웅으로 한 판은 앞의 영웅 과제를 건드리지 않는다
  });
  it('판 끝의 수치가 전적에 적히고, 저장과 합치기를 지나도 남는다', () => {
    const a = createArena({ hero: 'lennox', seed: 5 }), h = a.heroes[0]; h.cs = 41; h.dealt = 12345.6; h.taken = 6789.2; a.winner = 'player';
    const l = logOf(a, new Date(1.8e12)); expect(l.n).toEqual([41, 12346, 6789]);
    const back = sanitizeArenaLog(JSON.parse(JSON.stringify([l]))); expect(back[0].n).toEqual([41, 12346, 6789]); expect(mergeArenaLogs(back, [log(1)]).find((x) => x.c === 'lennox')?.n).toEqual([41, 12346, 6789]);
  });
  it('수치 칸이 깨졌으면 그 칸만 버리고 판은 남긴다. 칸이 없는 옛 판도 그대로 남는다', () => {
    const bad: unknown[] = ['12', [1, -2, 3], [1, 'x'], [1, Infinity], Array(9).fill(1), { 0: 1 }, null];
    const out = sanitizeArenaLog([log(0), ...bad.map((n, i) => ({ ...log(i + 1), n }))]); expect(out).toHaveLength(bad.length + 1); for (const l of out) expect(l.n).toBeUndefined();
    expect(sanitizeArenaLog([{ ...log(1), n: [] }, { ...log(2), n: [3, 0.5] }]).map((l) => l.n)).toEqual([[3, 0.5], []]);
  });
});
