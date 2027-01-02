import { beforeEach, describe, expect, it, vi } from 'vitest';
import { studyAll } from '../src/arena/annal';
import { REST, earned } from '../src/arena/diary';
import { DIARY_MAX, damageOf, diaryText, freshSeen, keepDiary, lastDiary, noteFps, noteFrame } from '../src/arena/diarytext';
import { HEROES, HERO_KEYS, type HeroKey } from '../src/arena/heroes';
import { MAP_IDS, MAP_W } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { Keeper } from '../src/arena/resume';
import { bodyOf, cast, stun, unitOf, type ArenaState } from '../src/arena/rules';
import { gain } from '../src/arena/hunt';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';
import { ARENA_VERSION } from '../src/arena/version';

const step = (a: ArenaState) => { stepArena(a); a.cues.length = 0; };
const run = (a: ArenaState, sec: number) => { const end = a.b.time + sec; while (a.b.time < end && !a.winner) step(a); };
const make = (hero: HeroKey, seed: number, more: Partial<Parameters<typeof createArena>[0]> = {}) => createArena({ hero, seed, auto: true, ...more });
/** 규칙이 쓰는 것만 견준다 (표와 기록은 뺀다) */
const world = (a: ArenaState): string => JSON.stringify([a.b.time, a.winner, a.b.units.map((u) => [u.uid, u.defId, u.pos.x, u.pos.y, u.hp]), a.heroes.map((h) => [h.gold, h.xp, h.level, h.kills, h.deaths, h.assists, h.cs, h.dealt, h.taken, h.items, h.cds])]);
const sum = (l: number[]) => l.reduce((n, x) => n + x, 0);

/** 합이 맞는지 */
function check(a: ArenaState): void {
  const D = a.diary!, h = a.heroes[0], near = (x: number, y: number) => expect(Math.abs(x - y)).toBeLessThan(0.01 + Math.abs(y) * 1e-9);
  near(sum(D.dmg.map((l) => l[0])), h.dealt); near(sum(D.dmg.map(sum)), damageOf(D));
  near(earned(D) + D.back - D.spent, h.gold);
  expect(D.falls.length).toBe(h.deaths); expect(sum(D.uses.slice(1, 5))).toBe(D.tags); expect(D.rest + D.down).toBeLessThanOrEqual(a.b.time + 0.1);
  for (let s = 1; s < REST; s++) { expect(D.hits[s]).toBeLessThanOrEqual(D.uses[s]); expect(D.onHero[s]).toBeLessThanOrEqual(D.hits[s]); }
}

describe('판 기록', () => {
  it('영웅에게 준 피해의 출처별 합이 총 피해와 같고, 번 골드와 쓴 골드가 가진 골드와 맞는다', () => {
    HERO_KEYS.forEach((k, n) => {
      const a = make(k, 60 + n, { rule: RULE_KEYS[n % RULE_KEYS.length], map: MAP_IDS[n % MAP_IDS.length] }); a.heroes[0].level = 9;
      run(a, 62); for (let i = 0; i < 9 && !sum(a.diary!.dmg.map((l) => l[1])); i++) run(a, 10); // 첫 싸움이 늦는 판은 조금 더 본다
      check(a); expect(damageOf(a.diary!), k).toBeGreaterThan(0); expect(sum(a.diary!.dmg.map((l) => l[1])), k).toBeGreaterThan(0);
      expect(a.diary!.rows.length, k).toBeGreaterThanOrEqual(1); expect(a.diary!.rows[0].length).toBe(20);
    });
  }, 600000);

  it('이어하기로 되살려도 기록이 이어지고, 기록을 꺼도 같은 판이 나온다', () => {
    for (const [i, k] of (['volkova', 'velo', 'selin', 'lennox'] as HeroKey[]).entries()) {
      const a = make(k, 5 + i), off = make(k, 5 + i); a.heroes[0].level = off.heroes[0].level = 9; delete off.diary;
      createArena({ hero: k, seed: 5 + i, auto: true }); // 같은 전장으로 되돌린다
      run(a, 95); const b = fromText(toText(a)); run(a, 70); run(b, 70); while (off.b.time < a.b.time - 1e-6) step(off);
      expect(b.diary, k).toEqual(a.diary); expect(diaryText(b)).toBe(diaryText(a)); expect(world(off) === world(a), k).toBe(true); expect(off.diary).toBeUndefined(); check(b);
    }
  }, 600000);

  it('스킬로 준 피해는 그 스킬에 적힌다 (늦게 터지거나 남아서 때리는 것도)', () => {
    const lost: string[] = [], unused: string[] = [];
    for (const k of HERO_KEYS) for (let i = 0; i < 4; i++) {
      const a = createArena({ hero: k, seed: 11, teams: { player: [k, 'velo', 'lennox'], enemy: ['bran', 'ion', 'canon'] } }), h = a.heroes[0], D = a.diary!; h.level = 9; run(a, 1);
      const u = bodyOf(a, h)!, foe = a.heroes.find((o) => o.side === 'enemy')!, t = unitOf(a, foe.uid)!;
      for (const o of a.heroes) if (o !== h && o !== foe) { const x = bodyOf(a, o); if (x) { x.pos.x = o.side === 'player' ? 200 : MAP_W - 100; } }
      u.pos.x = MAP_W / 2; t.pos.x = u.pos.x + 80; t.pos.y = u.pos.y; h.cds.fill(0); h.muster.medals = 1; h.fate.hand = ['blade', 'bomb']; if (k === 'calix') studyAll(a, h, true); /* 빛기둥은 익힌 적에게만 떨어진다 */ if (k === 'doha') gain(a, h, 'spring'); /* 창대 짚고 넘기는 용수철 창대가 있어야 다치게 한다 */ if (k === 'muyoung' && i === 0) h.rove.mask = 2; /* 훈장 수여는 훈장이 있어야 쓴다 */ /* 탈 바꾸기는 붉은 탈이 될 때만 다치게 한다 (첫 차례인 검은 탈은 묶기만 한다) */ if (k === 'mos' && i === 1) { bodyOf(a, a.heroes[1])!.pos = { x: t.pos.x + 20, y: t.pos.y }; } /* 자리 바꾸기는 그 자리에 우리 영웅이 있어야 쓴다 */ if (k === 'dor' && i === 3) t.pos.x = u.pos.x + 660; /* 성문은 밀기만 하다가 다 걸은 자리에서 닫히며 피해를 준다 */ if (k === 'irma' && i === 2) { cast(a, h, 0, { ...t.pos }); h.cds.fill(0); a.bolts[0].until = a.b.time + 1; } /* 방전은 세워 둔 피뢰침이 있어야 쓴다. 평타가 번개를 모아 부르는 벼락은 피뢰침의 몫이라, 방전이 터진 뒤 곧 거둔다 */ const spot = { ...t.pos }; if (k === 'rael' && i === 2) { cast(a, h, 0, { x: u.pos.x - 200, y: u.pos.y }); for (let n = 0; n < 15; n++) { stun(a, t, 1); step(a); } t.pos = { ...spot }; } /* 옮길 별이 있어야 쓴다 */
      if (!cast(a, h, i, { ...t.pos })) { unused.push(k + i); continue; }
      for (let n = 0; n < 270; n++) { if (k === 'velken' && i === 0 && n === 60) expect(cast(a, h, i, { ...spot })).toBe(true); /* 화구는 다시 눌러 터뜨려야 다치게 한다 */ t.pos.x = spot.x; t.pos.y = spot.y; stun(a, t, 1); t.hp = t.stats.maxHp; u.hp = u.stats.maxHp; step(a); }
      expect(D.uses[i + 1], k).toBe(k === 'velken' && i === 0 ? 2 : 1); const other = D.dmg.map(sum).filter((_, s) => s > 0 && s !== i + 1 && s !== REST);
      if (sum(other) > 0) lost.push(`${k} ${HEROES[k].skills[i].name} 다른 출처 ${other}`);
      if (HEROES[k].skills[i].dmg > 0 && !sum(D.dmg[i + 1])) lost.push(`${k} ${HEROES[k].skills[i].name} 안 적힘 ${D.dmg.map(sum)}`);
    }
    expect(lost).toEqual([]); expect(unused).toEqual(['aurea2']); // 정산은 쌓인 무게가 있어야 쓴다
  }, 600000);
});

describe('판 기록 글', () => {
  let m: Map<string, string>;
  beforeEach(() => { m = new Map(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }); });

  it('끝까지 간 판이 3천 자 안에 들고, 필요한 것이 들어 있다', () => {
    const a = make('volkova', 21); run(a, 3600); expect(a.winner).toBeTruthy(); check(a);
    const t = diaryText(a); expect(t.length).toBeLessThanOrEqual(DIARY_MAX); expect(t.startsWith(`포르타 아스트라: 아레나 ${ARENA_VERSION}`)).toBe(true);
    for (const w of ['[준 피해]', '[골드]', '[흐름]', '[아이템]', '[쓰러짐]', '화질', ...a.heroes.map((h) => h.def.name), ...a.heroes[0].def.skills.map((s) => s.name)]) expect(t).toContain(w);
    expect(t).not.toMatch(/undefined|NaN|null|\[object/);
  }, 600000);

  it('아주 길고 많이 쓰러진 판도 한도를 넘지 않고 끝까지 적힌다', () => {
    const a = make('volkova', 22); run(a, 120); const D = a.diary!, r = D.rows[1];
    for (let i = 3; i < 90; i++) D.rows.push([i * 60, ...r.slice(1)]);
    for (let i = 0; i < 60; i++) { D.falls.push({ t: i * 80, lv: 9, by: 3, hurt: Array.from({ length: 9 }, () => ({ who: 4, what: '아주 긴 이름의 스킬', dmg: 1234 })) }); D.bag.push({ t: i * 70, id: D.bag[0]?.id ?? 'x', sold: i % 2 > 0 }); }
    a.b.time = 5400; const t = diaryText(a); expect(t.length).toBeLessThanOrEqual(DIARY_MAX); expect(t).toContain('[쓰러짐] '); expect(t.length).toBeGreaterThan(1200);
  });

  it('이름, 계정, 토큰, 저장 자료가 들어가지 않는다', () => {
    const bad = ['비밀토큰', '홍길동', 'someone@example', 'ghp_']; m.set('astra-frontier.save', JSON.stringify({ name: bad[1], mail: bad[2] })); m.set('astra-frontier.sync', `${bad[0]} ${bad[3]}abc`);
    const a = make('velo', 23); run(a, 90); keepDiary(a); const t = diaryText(a) + lastDiary()!.text + lastDiary()!.head;
    for (const w of bad) expect(t).not.toContain(w); expect(t).not.toMatch(/@|https?:|[A-Za-z0-9_-]{24,}/);
  });

  it('빠르기 줄: 평균과 가장 느린 1분, 끝날 때의 선명도, 셈에 든 시간, 절약 단계를 적는다', () => {
    const a = make('velo', 24); freshSeen(); const line = () => diaryText(a).split('\n').find((l) => l.includes('화질'))!; expect(line()).not.toMatch(/초당|선명도|절약/);
    for (let i = 0; i < 600; i++) noteFps(i < 300 ? 60 : 20, i * 0.4); for (let i = 0; i < 30; i++) noteFps(5, 260); noteFps(0, 300); noteFps(NaN, 300); // 잠깐 스친 분은 느린 1분으로 치지 않는다
    noteFrame(10, 1, 0); noteFrame(20, 0.8, 2); noteFrame(NaN, 9, 9); noteFrame(30, 0.6, 1);
    expect(line()).toContain('초당 장면 평균 38 (가장 느린 1분 20), 끝날 때 선명도 0.60배, 장면마다 셈 20.0ms, 절약 1단계 (가장 높을 때 2)'); freshSeen();
  });
  it('중간에 나간 판과 다시 시작한 판도 마지막 판으로 남고, 잠깐 켠 판은 앞의 것을 지우지 않는다', () => {
    const a = make('velo', 24); new Keeper(a).watch(); run(a, 70); const k = new Keeper(a); k.drop(); const l = lastDiary()!;
    expect(l.head).toContain('끝내지 않음'); expect(l.text).toBe(diaryText(a));
    const b = make('bran', 25); run(b, 5); new Keeper(b).drop(); expect(lastDiary()).toEqual(l);
    m.set('astra-arena.diary', '{"head":3}'); expect(lastDiary()).toBe(null); m.set('astra-arena.diary', '{'); expect(lastDiary()).toBe(null);
  });
});
