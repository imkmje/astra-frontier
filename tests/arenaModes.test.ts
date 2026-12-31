import { describe, expect, it } from 'vitest';
import { MAPS, MAP_W, enterMap, laneY, roadOf, towerName } from '../src/arena/map';
import { CHALLENGES, pointsOf } from '../src/arena/mastery';
import { FIRST_DEEDS } from '../src/arena/Honors';
import { RULES, RULE_KEYS, type RuleKey } from '../src/arena/modes';
import { logOf } from '../src/arena/record';
import { respawnSec, bodyOf, cast, cdOf, give, guarded, heroOf, hurt, killsOf, kindOf, siegeTime, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { sanitizeArenaLog } from '../src/store/arenaRecords';
import { existsSync } from 'node:fs';
import { BIOMES } from '../src/render3d/biomes';
import type { ArenaLog } from '../src/engine/types';
import { blockedAt, navOf } from '../src/engine/nav';

const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec; while (a.b.time < to && !a.winner) stepArena(a); };
const make = (rule?: RuleKey) => createArena({ hero: 'velo', seed: 3, rule, teams: { player: ['velo', 'lennox', 'halvar'], enemy: ['bran', 'ion', 'canon'] } });

describe('특별 규칙 판', () => {
  it('정규전은 예전 그대로이고, 연습 판은 늘 정규전이다', () => {
    const a = make(), h = a.heroes[0]; expect(a.rule).toBe('std'); expect(h.level).toBe(1); expect(cdOf(a, h, 0)).toBe(h.def.skills[0].cd);
    expect(createArena({ hero: 'velo', seed: 1, rule: 'storm', practice: true }).rule).toBe('std');
  });
  it('시작 레벨과 골드, 골드·경험치 배율, 대기 시간, 다시 나오는 시간, 건물 피해가 규칙대로 바뀐다', () => {
    for (const r of RULE_KEYS) { const a = make(r), R = RULES[r], h = a.heroes[0]; expect(a.heroes.every((x) => x.level === R.level), r).toBe(true); expect(h.gold - make().heroes[0].gold).toBe(R.purse); const g = h.gold; give(a, h, 0, 100); expect(h.gold - g).toBeCloseTo(100 * R.gold); expect(cdOf(a, h, 0)).toBeCloseTo(h.def.skills[0].cd * R.cd); expect(cdOf(a, h, 3)).toBeCloseTo(h.def.skills[3].cd * R.ult); }
    const s = make('storm'); run(s, 0.2); cast(s, s.heroes[0], 0, { x: 900, y: 500 }); expect(s.heroes[0].cds[0]).toBeCloseTo(s.heroes[0].def.skills[0].cd / 2, 1);
    const loss = (r: RuleKey) => { const a = make(r); run(a, 0.2); const t = a.b.units.find((u) => u.side === 'enemy' && kindOf(a, u) === 'tower' && !guarded(a, u))!, hp = t.hp; hurt(a, t, 50, { hero: 0, uid: null, basic: true }); return (hp - t.hp) / siegeTime(a.b.time); };
    expect(loss('blitz') / loss('std')).toBeCloseTo(RULES.blitz.raze, 3); expect(loss('duel') / loss('std')).toBeCloseTo(RULES.duel.raze, 3);
  });
  it('결투: 열다섯을 먼저 채운 편이 이기고, 진 편의 본진이 무너진다', () => {
    const a = make('duel'); run(a, 0.2); for (const h of a.heroes) h.ai = false; a.heroes[1].kills = 13;
    const kill = () => { const f = a.heroes.find((h) => h.side === 'enemy' && h.uid !== null)!, u = bodyOf(a, f)!; hurt(a, u, 1e6, { hero: 0, uid: null, pure: true }); return f; };
    const f = kill(); expect(f.uid).toBe(null); expect(f.respawnFor).toBeCloseTo(respawnSec(3, a.b.time) * RULES.duel.back, 2); expect(a.winner).toBe(null); kill(); expect(killsOf(a, 'player')).toBe(15); expect(a.winner).toBe('player'); expect(a.cores.enemy.hp).toBe(0); expect(a.b.outcome).toBe('victory');
    const b = make(); run(b, 0.2); b.heroes[1].kills = 40; hurt(b, bodyOf(b, b.heroes[3])!, 1e6, { hero: 0, uid: null, pure: true }); expect(b.winner).toBe(null); expect(heroOf(b, bodyOf(b, b.heroes[0])!)).toBe(b.heroes[0]);
  });
  it('전적에 규칙이 남고, 숙련 점수는 7할이며, 과제는 정규전만 센다', () => {
    const a = make('blitz'); a.winner = 'player'; const l = logOf(a); expect(l.r).toBe('blitz'); expect(logOf(make()).r).toBe(undefined); expect(sanitizeArenaLog([l])[0].r).toBe('blitz'); expect(sanitizeArenaLog([{ ...l, r: 5 }])).toEqual([]);
    const base: ArenaLog = { ...l, r: undefined, w: true, k: 12 }; expect(pointsOf({ ...base, r: 'duel' })).toBe(Math.round(pointsOf(base) * 0.7));
    for (const id of ['step5', 'step10']) expect(CHALLENGES.find((c) => c.id === id)!.have([]), '한 판도 안 했으면 0').toBe(0);
    for (const id of FIRST_DEEDS) expect(CHALLENGES.some((c) => c.id === id), id).toBe(true);
    const C = (id: string) => CHALLENGES.find((c) => c.id === id)!; expect(C('kill10').have([{ ...base, r: 'storm' }])).toBe(0); expect(C('kill10').have([base])).toBe(12); expect(C('rules').have(['blitz', 'storm', 'duel', 'duel'].map((r, i) => ({ ...base, r, at: String(i) })))).toBe(3); expect(C('step5').have([{ ...base, r: 'storm' }])).toBeGreaterThan(0);
  });
  it('규칙마다 컴퓨터끼리 끝까지 둔다', () => {
    for (const rule of ['blitz', 'duel'] as const) { const a = createArena({ hero: 'velo', seed: 8, rule, auto: true }); while (!a.winner && a.b.time < 1500) { stepArena(a); a.cues.length = 0; } expect(a.winner, rule).not.toBe(null); if (rule === 'blitz') expect(a.b.time).toBeLessThan(800); }
  }, 120000);
});

describe('글라시아 델타', () => {
  it('길 셋이 좌우로 같고, 포탑·괴수·풀숲이 바위에 막히지 않는다', () => {
    const m = MAPS.glacia; enterMap('glacia'); expect(m.roads.length).toBe(3); expect(towerName(0, 1)).toBe('가운뎃길 바깥 포탑'); expect([m.towers.player.length, m.towers.enemy.length]).toEqual([7, 7]);
    for (const t of m.towers.player) expect(m.towers.enemy.some((e) => Math.abs(e.x - (MAP_W - t.x)) < 1 && Math.abs(e.y - t.y) < 1 && e.tier === t.tier && e.road === t.road)).toBe(true);
    const a = createArena({ hero: 'velo', seed: 1, map: 'glacia' }), nav = navOf(a.ctx.mission); for (const p of [...m.camps.map((c) => c.pos), ...m.bushes, ...m.towers.player]) expect(blockedAt(nav, p.x, p.y), JSON.stringify(p)).toBeFalsy();
    for (let r = 0; r < 3; r++) for (let x = 400; x < MAP_W - 400; x += 40) { expect(blockedAt(nav, x, laneY(r, x)), `${r} ${x}`).toBeFalsy(); } expect(roadOf({ x: 1950, y: 1000 })).toBe(1); expect(roadOf({ x: 1950, y: 1600 })).toBe(2);
  });
  it('병사는 세 길로 나뉘어 가고, 영웅은 길을 하나씩 맡으며, 한 길만 뚫려도 본진 포탑이 열린다', () => {
    const a = createArena({ hero: 'velo', seed: 2, map: 'glacia', auto: true }); run(a, 45); const troops = a.b.units.filter((u) => u.side === 'player' && a.info.get(u.uid)?.road !== undefined && kindOf(a, u) !== 'tower'); expect(new Set(troops.map((u) => a.info.get(u.uid)!.road)).size).toBe(3);
    expect(new Set(a.heroes.slice(0, 3).map((h) => h.brain.road)).size).toBeGreaterThan(1);
    const T = a.b.units.filter((u) => u.side === 'enemy' && kindOf(a, u) === 'tower'), last = T.find((u) => a.info.get(u.uid)!.tier === 2)!; expect(guarded(a, last)).toBe(true); for (const u of T) if (a.info.get(u.uid)!.road === 1) u.hp = 0; a.b.units = a.b.units.filter((u) => u.hp > 0); expect(guarded(a, last)).toBe(false);
  });
  it('전장마다 땅이 다르고, 땅 사진 파일이 모두 있다 (바닥과 바위는 요철 사진도)', () => {
    const own = Object.values(MAPS).map((m) => m.mission.map.terrain.biome!); expect(new Set(own).size).toBe(own.length); expect(new Set(own.map((b) => BIOMES[b].tex![0])).size).toBe(own.length);
    for (const b of own) BIOMES[b].tex!.forEach((t, i) => { for (const k of i < 2 ? ['diff', 'nor'] : ['diff']) expect(existsSync(`public/assets3d/tex/${t}_${k}.jpg`), `${b} ${t}_${k}`).toBe(true); });
  });
});
