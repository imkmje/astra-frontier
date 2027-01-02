/** 일어서는 거수: 12분 뒤에 쓰러뜨린 대턱 거수는 쓰러뜨린 편으로 일어나 적 포탑으로 간다 (risen.ts) */
import { beforeEach, describe, expect, it } from 'vitest';
import { createArena } from './calmArena';
import { stepArena } from '../src/arena/sim';
import { CAMPS, laneY, type MapId } from '../src/arena/map';
import { BEASTS, CATCH, bodyOf, catchUp, give, guarded, heroHp, hurt, kindOf, look, respawnSec, stun, topLevel, xpNeed, type ArenaState } from '../src/arena/rules';
import { GATE_LEVEL, LATE, MAX_LEVEL, upsOf } from '../src/arena/heroes';
import { RISE, isRisen, willRise } from '../src/arena/risen';
import { push } from '../src/arena/moves';
import { hostsAt } from '../src/arena/brood';
import { newRun, planNow, startOf } from '../src/arena/gates';
import { fromText, toText } from '../src/arena/snapshot';
import type { Side, UnitState } from '../src/engine/types';

const run = (a: ArenaState, sec: number): void => { for (let n = 0; n < sec * 30 && !a.winner; n++) stepArena(a); };
const giantOf = (a: ArenaState): UnitState => a.b.units.find((u) => { const i = a.info.get(u.uid); return u.hp > 0 && i?.kind === 'beast' && CAMPS[i.camp ?? 0].kind === 'giant'; })!;
const risenOf = (a: ArenaState): UnitState | undefined => a.b.units.find((u) => u.hp > 0 && isRisen(a.info.get(u.uid)));
/** 영웅이 모두 가만히 있고 병사도 나오지 않는 판에서, at 초에 거수가 나와 side 편에게 쓰러진다 */
function slay(at: number, side: Side, map: MapId = 'horizon'): ArenaState {
  const a = createArena({ hero: 'velo', seed: 9, map, teams: { player: ['velo', 'bran', 'echo'], enemy: ['ion', 'orr', 'teres'] } } as never);
  a.heroes.forEach((h) => { h.ai = false; }); a.nextWave = 1e9; a.b.time = at; a.camps.forEach((c, n) => { c.at = CAMPS[n].kind === 'giant' ? at : 1e9; });
  run(a, 4); const g = giantOf(a); look(a); hurt(a, g, 1e6, { hero: side === 'player' ? 0 : 3, uid: null, pure: true } as never); expect(g.hp).toBe(0); return a;
}
beforeEach(() => { /* 전장은 createArena 가 깐다 */ });

describe('일어서는 거수', () => {
  it('12분이 되기 전에는 일어서지 않고, 지난 뒤에는 쓰러뜨린 편으로 일어선다', () => {
    const early = slay(300, 'player'); run(early, 6); expect(risenOf(early)).toBeUndefined(); expect(early.heroes[0].buffs.giant).toBeGreaterThan(early.b.time);
    for (const side of ['player', 'enemy'] as const) {
      const a = slay(RISE.from, side); expect(risenOf(a)).toBeUndefined(); run(a, RISE.wait + 0.2); const u = risenOf(a)!; expect(u.side).toBe(side); expect(kindOf(a, u)).toBe('siege'); expect(guarded(a, u)).toBe(true);
      const p = { ...u.pos }; run(a, 1); expect(u.pos).toEqual(p); run(a, RISE.sec); expect(guarded(a, u)).toBe(false); expect(a.heroes.find((h) => h.side === side)!.buffs.giant).toBeGreaterThan(a.b.time); // 공격력이 오르는 힘도 그대로 얻는다
      expect(a.feed.some((f) => f.text.includes('일어섰습니다')) || a.calls.some((c) => c.text.includes('일어섰습니다'))).toBe(true);
    }
  });
  it('어느 전장에서든 길로 내려와 적 포탑을 친다', () => {
    for (const map of ['horizon', 'sylvan', 'glacia', 'stellar', 'solis'] as const) for (const side of ['player', 'enemy'] as const) {
      const a = slay(RISE.from, side, map); run(a, 4); const u = risenOf(a)!, road = a.info.get(u.uid)!.road!; a.heroes.forEach((h) => { const v = bodyOf(a, h)!; v.stats.attackDamage = 0; });
      const foe = a.b.units.filter((t) => kindOf(a, t) === 'tower' && t.side !== side), full = foe.reduce((n, t) => n + t.hp, 0); let on = false;
      for (let s = 0; s < 60 && u.hp > 0; s++) { u.hp = u.stats.maxHp; run(a, 1); on ||= Math.abs(laneY(road, u.pos.x) - u.pos.y) < 60; }
      expect(on, `${map} ${side}`).toBe(true); expect(foe.reduce((n, t) => n + Math.max(0, t.hp), 0), `${map} ${side}`).toBeLessThan(full);
    }
  }, 60000);
  it('밀리지 않고, 짧게 묶이고, 빼앗기지 않는다. 쓰러뜨리면 상대 편이 골드를 얻고 다시 일어서지는 않는다', () => {
    const a = slay(RISE.from, 'enemy'); run(a, 4); const u = risenOf(a)!, p = { ...u.pos }; push(a, u, { x: p.x - 10, y: p.y }, 90); expect(u.pos).toEqual(p); expect(hostsAt(a, 'player', u.pos, 300)).toEqual([]);
    stun(a, u, 1); expect(u.slowUntil - a.b.time).toBeCloseTo(RISE.stun, 5);
    const h = a.heroes[0], v = bodyOf(a, h)!, was = h.gold; v.pos = { x: p.x + 80, y: p.y }; hurt(a, u, 1e6, { hero: 0, uid: v.uid, pure: true } as never); expect(h.gold - was).toBeGreaterThanOrEqual(RISE.gold); run(a, 5); expect(risenOf(a)).toBeUndefined();
  });
  it('관문과 연습 판에서는 일어서지 않고, 레벨도 관문은 10에서 멈춘다', () => {
    const d = createArena({ hero: 'velo', seed: 2, practice: true } as never); expect(willRise(d, 2000)).toBe(false); expect(topLevel(d)).toBe(MAX_LEVEL);
    const r = newRun('bran', 'normal', 12), g = createArena({ hero: r.hero, seed: 5, gate: startOf(r), teams: { player: [r.hero, ...r.mates], enemy: planNow(r).foes } } as never); expect(willRise(g, 2000)).toBe(false); expect(topLevel(g)).toBe(GATE_LEVEL);
  });
  it('누워 있는 사이에 적어 두었다 되살려도 똑같이 일어선다', () => {
    const a = slay(RISE.from, 'player'); run(a, 1); const b = fromText(toText(a)); run(a, 8); run(b, 8); const u = risenOf(a)!, v = risenOf(b)!; expect([v.pos, v.hp, v.side]).toEqual([u.pos, u.hp, u.side]); expect(u.stats.maxHp).toBeGreaterThan(BEASTS.giant.hp);
  });
});

describe('긴 판의 레벨', () => {
  it('10레벨까지는 레벨마다 똑같이 세지고, 그 뒤로는 절반씩 세진다', () => {
    for (let l = 1; l <= 10; l++) expect(upsOf(l)).toBe(l - 1); expect(upsOf(11)).toBe(9 + LATE); expect(upsOf(15)).toBe(9 + 5 * LATE);
    const a = createArena({ hero: 'velo', seed: 1 } as never), h = a.heroes[0], d = h.def; h.level = 15; expect(heroHp(h)).toBe(Math.round(d.hp + d.hpUp * upsOf(15)));
  });
  it('앞선 영웅보다 두 레벨 넘게 뒤지면 경험치를 더 얻는다. 한 레벨 차이와 관문에는 없다', () => {
    const a = createArena({ hero: 'velo', seed: 1 } as never), [h, o] = a.heroes; expect(catchUp(a, h)).toBe(1); o.level = 2; expect(catchUp(a, h)).toBe(1); o.level = 4; expect(catchUp(a, h)).toBeCloseTo(1 + 2 * CATCH.per); expect(catchUp(a, o)).toBe(1);
    give(a, h, 100, 0); expect(h.xp).toBeCloseTo(100 * (1 + 2 * CATCH.per)); o.level = 15; expect(catchUp(a, h)).toBe(1 + CATCH.most);
    const r = newRun('bran', 'normal', 12), g = createArena({ hero: r.hero, seed: 5, gate: startOf(r), teams: { player: [r.hero, ...r.mates], enemy: planNow(r).foes } } as never); g.heroes[0].level = 1; g.heroes[3].level = 9; expect(catchUp(g, g.heroes[0])).toBe(1);
  });
  it('10레벨까지는 예전과 같은 경험치가 들고, 그 뒤로는 더 든다. 되살아나는 시간은 크게 늘지 않는다', () => {
    for (let l = 1; l < 10; l++) expect(xpNeed(l)).toBe(80 + 44 * l); for (let l = 10; l < MAX_LEVEL; l++) expect(xpNeed(l)).toBeGreaterThan(xpNeed(l - 1) + 44);
    expect(respawnSec(10, 900)).toBe(28); expect(respawnSec(15, 900)).toBeLessThanOrEqual(31);
    const a = createArena({ hero: 'velo', seed: 1 } as never), h = a.heroes[0]; give(a, h, 1e6, 0); expect(h.level).toBe(MAX_LEVEL);
  });
});
