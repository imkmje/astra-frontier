import { describe, expect, it } from 'vitest';
import { DANGER, dangers } from '../src/arena/danger';
import { drawLevel } from '../src/arena/gradefx';
import type { Letterer } from '../src/arena/lettering';
import { NUDGE, Nudge, type Room } from '../src/arena/nudge';
import { DIGITS, Numbers, pxOf, wordOf } from '../src/arena/numbers';
import { bodyOf, hurt, type Popup } from '../src/arena/rules';
import { deck, type Rect } from '../src/arena/shy';
import { createArena, stepArena } from '../src/arena/sim';

const room: Room = { W: 1180, H: 820, reach: 200 };
const hits = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const box = (x: number, y: number, w = 120, h = 34): Rect => ({ x0: x - w / 2, x1: x + w / 2, y0: y - h, y1: y });
const moved = (r: Rect, dx: number, dy: number): Rect => ({ x0: r.x0 + dx, x1: r.x1 + dx, y0: r.y0 + dy, y1: r.y1 + dy });

describe('난전의 이름표', () => {
  type Row = Array<{ at: Rect; to: Rect; dx: number; dy: number }>;
  /** 여섯이 뒤엉켜 움직이는 동안 그려진 자리를 적는다 */
  const melee = (sec: number, sway: number) => {
    const n = new Nudge<number>(), log: Array<Row> = [];
    for (let f = 0; f < sec * 60; f++) {
      const t = f / 60, laid: Rect[] = [], row: Row = []; n.begin(1 + t);
      for (let i = 0; i < 6; i++) { const r = box(590 + 45 * Math.cos(i) + sway * Math.sin(t * 1.3 + i * 2), 380 + 30 * Math.sin(i * 2) + sway * Math.cos(t * 1.1 + i)), s = n.put(i, r, laid, room); laid.push(moved(r, s.tx, s.ty)); row.push({ at: moved(r, s.dx, s.dy), to: moved(r, s.tx, s.ty), dx: s.dx, dy: s.dy }); }
      n.end(); log.push(row);
    }
    return log;
  };
  it('겹치지 않으면 제자리에 있고, 먼저 놓인 것은 움직이지 않는다', () => {
    const n = new Nudge<string>(); n.begin(1); const a = n.put('a', box(300, 300), [], room); expect([a.dx, a.dy]).toEqual([0, 0]);
    const b = n.put('b', box(600, 300), [box(300, 300)], room); expect([b.dx, b.dy]).toEqual([0, 0]);
  });
  it('한자리에 선 여섯은 하나도 겹치지 않고, 가만히 있으면 이름표도 가만히 있다', () => {
    const log = melee(2, 0); for (const row of log) for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) expect(hits(row[i].at, row[j].at)).toBe(false);
    for (let i = 0; i < 6; i++) { expect(log.at(-1)![i].dx).toBeCloseTo(log[0][i].dx, 3); expect(log.at(-1)![i].dy).toBeCloseTo(log[0][i].dy, 3); }
  });
  it('뒤엉켜 움직여도 고른 자리끼리는 겹치지 않고, 옮겨 가며 스치는 것도 잠깐이며, 한 장면에 훌쩍 뛰지 않는다', () => {
    const log = melee(12, 40); const step: number[] = [], run = new Map<number, number>(); let longest = 0;
    log.forEach((row, f) => row.forEach((p, i) => {
      if (f) { const q = log[f - 1][i]; step.push(Math.hypot(p.at.x0 - q.at.x0, p.at.y0 - q.at.y0)); }
      for (let j = 0; j < i; j++) { expect(hits(p.to, row[j].to)).toBe(false); const k = i * 6 + j, n = hits(p.at, row[j].at) ? (run.get(k) ?? 0) + 1 : 0; run.set(k, n); longest = Math.max(longest, n); }
    }));
    step.sort((p, q) => p - q); // 가장 멀리(reach) 옮겨 갈 때 용수철이 내는 가장 빠른 걸음에 제 몸의 움직임(1 남짓)을 더한 것이 한도다
    expect(step.at(-1)!).toBeLessThan(room.reach * NUDGE.pull / Math.E / 60 + 2); expect(step[Math.floor(step.length * 0.95)]).toBeLessThan(8); expect(longest / 60).toBeLessThan(0.5);
  });
  it('경계에서 떨리는 자리에도 두 쪽을 오가지 않는다', () => {
    const n = new Nudge<string>(), wall = box(600, 400); let flips = 0, was = 0;
    for (let f = 0; f < 240; f++) { n.begin(1 + f / 60); const s = n.put('a', box(600 + (f % 2 ? 1.5 : -1.5), 400), [wall], room), side = Math.sign(s.tx) * 2 + Math.sign(s.ty); if (f && side !== was) flips++; was = side; n.end(); }
    expect(flips).toBe(0);
  });
  it('장면이 느려도 빨라도 같은 때에 거의 같은 곳에 닿고, 넘치지 않는다', () => {
    const go = (fps: number) => { const n = new Nudge<string>(); n.begin(1); n.put('a', box(600, 400), [], room); let s = n.get('a')!, over = false; for (let f = 1; f <= fps / 5; f++) { n.begin(1 + f / fps); s = n.put('a', box(600, 400), [box(600, 400)], room); if (Math.abs(s.dy) > Math.abs(s.ty) + 0.01 || Math.abs(s.dx) > Math.abs(s.tx) + 0.01) over = true; } expect(over).toBe(false); return Math.hypot(s.dx, s.dy); };
    expect(Math.abs(go(30) - go(120))).toBeLessThan(1); expect(go(60)).toBeGreaterThan(NUDGE.leap);
  });
});

describe('피해 숫자', () => {
  const p = (text: string, tone: Popup['tone'], to = 1, skill?: string): Popup => ({ pos: { x: 600, y: 400 }, text, tone, at: 0, big: !!skill, skill, to });
  const maxOf = () => 1000;
  it('짧은 사이 같은 적에게 들어간 잔 피해는 한 숫자로 모인다', () => {
    const n = new Numbers(), l = [p('20', 'deal')]; n.take(l, 1, maxOf); l.push(p('21', 'deal')); n.take(l, 1.2, maxOf); expect(n.list.map(wordOf)).toEqual(['41']);
    n.take([p('9', 'deal', 2)], 1.3, maxOf); expect(n.list).toHaveLength(2); n.take([p('5', 'deal')], 1.3 + DIGITS.join, maxOf); expect(n.list).toHaveLength(3);
  });
  it('내가 받은 피해는 몇 개만 남기고, 큰 것을 먼저 남긴다. 스킬이 안 나간 까닭은 새것 하나만 띄운다', () => {
    const n = new Numbers(), l = Array.from({ length: 9 }, (_, i) => p('5', 'take', 1, `#00000${i}`)); l.unshift(p('300', 'take', 1, '#f00')); n.take(l, 1, maxOf);
    expect(n.list).toHaveLength(DIGITS.takes); expect(n.list.map(wordOf)).toContain('−300');
    n.take([p('공포에 질려 쓸 수 없습니다', 'note', 0)], 1.1, maxOf); n.take([p('얼어붙어 쓸 수 없습니다', 'note', 0)], 1.2, maxOf); expect(n.list.filter((d) => d.tone === 'note').map(wordOf)).toEqual(['얼어붙어 쓸 수 없습니다']);
  });
  it('같은 것을 여러 장면 거듭 건네도 한 번만 센다', () => { const n = new Numbers(), l = [p('20', 'deal')]; for (let i = 0; i < 5; i++) n.take(l, 1 + i / 60, maxOf); expect(n.list.map(wordOf)).toEqual(['20']); });
  it('큰 한 방은 모으지 않고 가장 크게, 받은 피해는 빼기를 붙여 따로 띄운다', () => {
    const n = new Numbers(); n.take([p('30', 'deal', 1, '#f00'), p('200', 'deal', 1, '#f00'), p('30', 'deal', 1, '#f00'), p('30', 'take', 1)], 1, maxOf);
    expect(n.list.map(wordOf)).toEqual(['60', '200', '−30']); expect(pxOf(n.list[1])).toBeGreaterThan(pxOf(n.list[0])); expect(n.list[1].heavy).toBe(true);
  });
  it('모은 피해가 큰 한 방만큼 쌓이면 같은 크기로 커지고, 그 뒤로도 모인다', () => {
    const n = new Numbers(); n.take([p('40', 'deal', 1, '#f00')], 1, maxOf); const small = pxOf(n.list[0]); n.take([p('40', 'deal', 1, '#f00')], 1.1, maxOf); expect(pxOf(n.list[0])).toBeGreaterThan(small); n.take([p('40', 'deal', 1, '#f00')], 1.2, maxOf); expect(n.list.map(wordOf)).toEqual(['120']);
  });
  it('너무 많으면 덜 중요한 것부터 버리고, 때가 지나면 모두 사라진다', () => {
    const n = new Numbers(), l = Array.from({ length: 30 }, (_, i) => p('5', 'deal', i)); l.push(p('300', 'deal', 40, '#f00'), p('마나가 모자랍니다', 'note', 41)); n.take(l, 1, maxOf);
    expect(n.list).toHaveLength(DIGITS.cap); expect(n.list.map(wordOf)).toContain('300'); expect(n.list.map(wordOf)).toContain('마나가 모자랍니다'); n.take([], 1 + DIGITS.live, maxOf); expect(n.list).toHaveLength(0);
  });
  it('실제 피해에 맞은 병력의 번호가 붙는다', () => {
    const a = createArena({ hero: 'velo', seed: 3 }), me = bodyOf(a, a.heroes[0])!, foe = bodyOf(a, a.heroes[3])!; for (let i = 0; i < 30 * 5; i++) stepArena(a);
    a.popups.length = 0; hurt(a, foe, 50, { hero: 0, uid: me.uid }); hurt(a, me, 50, { hero: 3, uid: foe.uid }); const l = a.popups.filter((q) => q.tone === 'deal' || q.tone === 'take'); for (const q of l) expect(q.to).toBe(q.tone === 'deal' ? foe.uid : me.uid); expect(l.length).toBeGreaterThan(0);
  });
});

describe('레벨 글과 장치 글', () => {
  const letters = { width: (t: string) => t.length * 14, put: () => {} } as unknown as Letterer, g = {} as CanvasRenderingContext2D;
  const level = (foot: { x: number; y: number }, blocks: Rect[]) => { const a = createArena({ hero: 'velo', seed: 3 }); a.heroes[0].level = 6; a.heroes[0].levelAt = a.b.time; const n = new Nudge<string>(); n.begin(1); return drawLevel(g, a, () => foot, letters, 1, (r) => n.put('level', r, blocks, { W: 1180, H: 820, reach: 320 }))!; };
  it('비어 있으면 발밑에, 괴수 글이나 단추가 있으면 비켜 놓인다', () => {
    const r = level({ x: 500, y: 300 }, []); expect(r.y0).toBe(306); expect((r.x0 + r.x1) / 2).toBe(500);
    const beast = { x0: 380, x1: 640, y0: 300, y1: 345 }; expect(hits(level({ x: 500, y: 300 }, [beast]), beast)).toBe(false);
    const D = deck(1180, 820); for (const x of [420, 560, 900, 1000]) for (const y of [500, 640, 700]) { const q = level({ x, y }, D); for (const d of D) expect(hits(q, d), `${x},${y}`).toBe(false); }
  });
});

describe('적의 위험한 자리', () => {
  const set = () => { const a = createArena({ hero: 'velo', seed: 3 }), me = bodyOf(a, a.heroes[0])!, e = (side: 'player' | 'enemy', x = 0) => ({ id: 1, kind: 'blizzard', hero: side === 'enemy' ? 3 : 0, side, pos: { x: me.pos.x + 60 + x, y: me.pos.y }, r: 100, at: a.b.time - 1, until: a.b.time + 3 }) as unknown as (typeof a.elems)[number]; for (let i = 0; i < 10; i++) stepArena(a); return { a, me, e }; };
  it('적의 것에만 테를 두르고, 끝나 가면 스러진다', () => {
    const { a, me, e } = set(); a.elems = [e('player'), e('enemy')]; const l = dangers(a, me.pos); expect(l).toHaveLength(1); expect(l[0].k).toBe(1); a.elems[1].until = a.b.time + DANGER.out / 2; expect(dangers(a, me.pos)[0].k).toBeCloseTo(0.5); a.elems[1].until = a.b.time - 1; expect(dangers(a, me.pos)).toHaveLength(0);
  });
  it('눈에 안 보이는 먼 곳의 것은 알려 주지 않는다', () => { const { a, me, e } = set(); a.elems = [e('enemy', 2600)]; expect(dangers(a, me.pos)).toHaveLength(0); });
  it('많으면 가까운 것부터 정해진 수만 두른다', () => { const { a, me, e } = set(); a.elems = Array.from({ length: 14 }, (_, i) => e('enemy', 70 - i * 5)); const l = dangers(a, me.pos); expect(l).toHaveLength(DANGER.cap); });
});

