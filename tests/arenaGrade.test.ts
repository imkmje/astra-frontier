import { craters } from '../src/arena/vigil';
import { describe, expect, it, vi } from 'vitest';
import { kitOf } from '../src/arena/gate';
import { startOf, newRun, loadRun, saveRun, planNow } from '../src/arena/gates';
import { LEVEL_UP, POINTS_AT, POINTS_TEXT, TOP, ULT_AT, ULT_UP, UP, WAS, autoOrder, autoUpgrade, canUpgrade, cdAt, dmgAt, dmgOf, fxAt, levelAt, pointsLeft, pointsOf, rankOf, regrade, stepsOf, upgrade, validPicks } from '../src/arena/grade';
import { GROWS, growRows } from '../src/arena/gradeinfo';
import { levelNote } from '../src/arena/gradefx';
import { GATE_LEVEL, HEROES, HERO_KEYS, MAX_LEVEL, UNLOCK, type HeroKey } from '../src/arena/heroes';
import { openSpot } from '../src/arena/links';
import { MAP_H } from '../src/arena/map';
import { RULES, RULE_KEYS } from '../src/arena/modes';
import { diaryText, DIARY_MAX } from '../src/arena/diarytext';
import { levelUp } from '../src/arena/practice';
import { bodyOf, cast, cdOf, give, kindOf, xpNeed, type ArenaState, type HeroSt } from '../src/arena/rules';
import { gain } from '../src/arena/hunt';
import { infect } from '../src/arena/relic';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';
import { skillNow } from '../src/arena/dread';

const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
const raise = (a: ArenaState, h: HeroSt, to: number) => { while (h.level < to) give(a, h, xpNeed(h.level) - h.xp, 0); };
const make = (hero: HeroKey, extra: Partial<Parameters<typeof createArena>[0]> = {}) => createArena({ hero, seed: 9, map: 'glacia', teams: { player: [hero, 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] }, ...extra } as never);
/** 서 있기만 하는 판. 고른 스킬을 끝까지 강화하거나(max) 그대로 둔다 */
function still(hero: HeroKey, level: number, picks: number[]) {
  const a = make(hero); run(a, 0.1); a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const o of a.heroes) { o.ai = false; o.me = true; o.attack = false; o.move = { x: 0, y: 0 }; } // 아무도 저절로 강화하지 않게
  const h = a.heroes[0]; raise(a, h, level); h.picks = [...picks]; const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos);
  a.heroes.forEach((o, n) => { const v = bodyOf(a, o)!; v.stats.attackRange = 1; v.cooldown = 999; v.pos = n === 0 ? { ...s } : n < 3 ? { x: s.x - 60, y: s.y + (n - 1.5) * 90 } : { x: s.x + 70, y: s.y + (n - 4) * 60 }; });
  return { a, h, u, s };
}

describe('점수와 단계', () => {
  it('점수는 레벨 4, 6, 7과 9부터 14까지 하나씩 생긴다. 모두 아홉이라 끝 레벨에는 세 스킬을 다 올릴 수 있다', () => {
    expect(Array.from({ length: MAX_LEVEL }, (_, i) => pointsOf(i + 1))).toEqual([0, 0, 0, 1, 1, 2, 3, 3, 4, 5, 6, 7, 8, 9, 9]); expect(POINTS_AT.length).toBe(3 * (TOP - 1)); expect(POINTS_TEXT).toBe('4, 6, 7과 9부터 14까지'); expect(POINTS_AT).toEqual([4, 6, 7, 9, 10, 11, 12, 13, 14]);
    const a = make('velo'), h = a.heroes[0]; expect([0, 1, 2, 3].map((i) => rankOf(h, i))).toEqual([1, 0, 0, 0]); expect(canUpgrade(h, 0)).toBe(false); expect(upgrade(a, h, 0)).toBe(false);
    raise(a, h, 4); expect(pointsLeft(h)).toBe(1); expect(upgrade(a, h, 3)).toBe(false); expect(upgrade(a, h, 1)).toBe(true); expect(rankOf(h, 1)).toBe(2); expect(pointsLeft(h)).toBe(0); expect(upgrade(a, h, 1)).toBe(false);
  });
  it('보통 스킬은 4단계가 끝이고, 궁극기는 레벨 8과 15에 저절로 한 단계씩 오른다', () => {
    const a = make('velo'), h = a.heroes[0]; raise(a, h, 7); expect(rankOf(h, 3)).toBe(1); for (let k = 0; k < 3; k++) expect(upgrade(a, h, 0)).toBe(true);
    raise(a, h, 10); expect(rankOf(h, 0)).toBe(TOP); expect(canUpgrade(h, 0)).toBe(false); expect(rankOf(h, 3)).toBe(2); expect(upgrade(a, h, 1) && upgrade(a, h, 2)).toBe(true); expect(pointsLeft(h)).toBe(0); expect([0, 1, 2].some((i) => canUpgrade(h, i))).toBe(false);
    raise(a, h, 14); expect(rankOf(h, 3)).toBe(2); raise(a, h, 15); expect(rankOf(h, 3)).toBe(3); for (const i of [1, 1, 2, 2]) expect(upgrade(a, h, i)).toBe(true); expect([0, 1, 2].map((i) => rankOf(h, i))).toEqual([TOP, TOP, TOP]); expect(pointsLeft(h)).toBe(0);
    give(a, h, 99999, 0); expect([h.level, h.xp]).toEqual([15, 0]);
    a.winner = 'player'; h.picks = []; expect(upgrade(a, h, 0)).toBe(false);
  });
  it('피해와 대기는 1단계 값에서 셈하고, 다섯 점을 다 쓴 10레벨의 평균 피해가 예전과 같다', () => {
    expect(dmgAt(0, 3)).toBeCloseTo(1 + 3 * UP.dmg); expect(fxAt(0, 2)).toBeCloseTo(1 + 2 * UP.fx); expect(cdAt(0, 3)).toBeCloseTo(1 - 3 * UP.cd); expect([dmgAt(3, 1), cdAt(3, 1), fxAt(3, 1)]).toEqual([1 + ULT_UP.dmg, 1 - ULT_UP.cd, 1 + ULT_UP.fx]); expect([dmgAt(3, 2), cdAt(3, 2), fxAt(3, 2)]).toEqual([1 + 2 * ULT_UP.dmg, 1 - 2 * ULT_UP.cd, 1 + 2 * ULT_UP.fx]); expect(dmgAt(3, 3)).toBe(dmgAt(3, 2));
    const old = 1 + WAS * 9, now = levelAt(10); expect(now * (3 + 5 * UP.dmg) / 3 / old).toBeCloseTo(1, 1); expect(now * dmgAt(3, 1) / old).toBeCloseTo(1, 1); expect(LEVEL_UP).toBeLessThan(WAS);
    const { a, h, s } = still('lennox', 10, [0, 0, 0]); for (const i of [0, 1, 2, 3]) expect(cdOf(a, h, i) / HEROES.lennox.skills[i].cd).toBeCloseTo(cdAt(i, stepsOf(h, i)), 5);
    cast(a, h, 0, s); expect(h.cds[0]).toBeCloseTo(9 * 0.79, 5);
  });
  it('레벨이 오르면 무엇이 열렸는지, 강화할 수 있는지 알린다', () => {
    const a = make('velo'), h = a.heroes[0], S = HEROES.velo.skills, note = (l: number) => { raise(a, h, l); return levelNote(h); };
    expect(note(2)).toBe(`새 스킬 「${S[1].name}」`); expect(note(4)).toBe('스킬을 강화할 수 있음'); upgrade(a, h, 0); expect(note(5)).toBe(`궁극기 「${S[3].name}」`); expect(note(7)).toBe('스킬을 2번 강화할 수 있음'); upgrade(a, h, 0); upgrade(a, h, 0); expect(note(8)).toBe(`궁극기 「${S[3].name}」 2단계`); h.auto = true; raise(a, h, 9); autoUpgrade(a, h); expect(levelNote(h)).toMatch(/2단계$/);
  });
});

describe('영웅 모두 무언가 는다', () => {
  it('어느 스킬이든 피해가 있거나 느는 값이 적혀 있고, 강화하면 줄마다 값이 달라진다', () => {
    const ids = new Set<string>();
    for (const k of HERO_KEYS) {
      const a = make(k), h = a.heroes[0]; raise(a, h, 7); expect(rankOf(h, 3)).toBe(1);
      HEROES[k].skills.forEach((s, i) => { ids.add(s.id); expect(s.dmg > 0 || (GROWS[s.id]?.length ?? 0) > 0, `${k} ${s.id}`).toBe(true); const rows = growRows(a, h, i, skillNow(a, h, i)); expect(rows.length, s.id).toBeGreaterThan(1); for (const r of rows) { expect(r.next, `${s.id} ${r.label}`).not.toBeNull(); expect(r.next, `${s.id} ${r.label}`).not.toBe(r.now); expect(r.now).not.toMatch(/NaN|undefined/); } });
    }
    expect(Object.keys(GROWS).filter((id) => !ids.has(id))).toEqual([]); // 없는 스킬을 적어 두지 않았다
  });
  /** 스킬 하나를 쓴 뒤 0.1초마다 판을 재어 적은 것 */
  const trace = (k: HeroKey, i: number, level: number, picks: number[]): string => {
    const { a, h, s } = still(k, level, picks); a.heroes.forEach((o, n) => { const v = bodyOf(a, o)!; if (n >= 3) { v.stats.maxHp = v.hp = 90000; } else v.hp = v.stats.maxHp * 0.4; }); h.elem.panL = 0.5; h.relic.souls = 3; h.muster.medals = 1; h.fate.hand = ['blade', 'boots', 'heart', 'bomb']; if (k === 'doha') gain(a, h, 'spring'); if (k === 'evan') for (const o of a.heroes.slice(3)) infect(a, h, bodyOf(a, o)!, 5);
    if (k === 'rael' && i) { for (const [x, y] of [[20, -80], [150, 0], [20, 90]]) { h.cds[0] = 0; cast(a, h, 0, { x: s.x + x, y: s.y + y }); } run(a, 0.5); }
    if (k === 'odra' || k === 'ruen') { cast(a, h, k === 'ruen' ? 0 : 1, { x: s.x + 30, y: s.y }); run(a, 1.5); }
    if (k === 'irma' && i === 2) { cast(a, h, 0, { x: s.x + 40, y: s.y }); a.bolts[0].n = 3; run(a, 0.1); } /* 방전은 세워 둔 피뢰침이 있어야 쓴다 */
    if (k === 'mos' && i === 1) bodyOf(a, a.heroes[1])!.pos = { x: s.x + 90, y: s.y }; /* 자리 바꾸기는 그 자리에 우리 영웅이 있어야 쓴다 */
    h.cds = [0, 0, 0, 0]; const s0 = a.b.time; expect(cast(a, h, i, { x: s.x + 70, y: s.y }), `${k} ${i}`).toBe(true); const out: string[] = []; if (k === 'irma' && i === 0) a.bolts.at(-1)!.n = 6; /* 번개가 다 모인 피뢰침: 평타를 치지 않는 판이라 미리 채운다 */
    while (a.b.time < s0 + 13) { run(a, 0.1); if (k === 'velken' && i === 0 && a.b.time > s0 + 3 && craters(a, h).length === 1 && !a.vigils.some((p) => p.kind === 'blow')) cast(a, h, i, { x: s.x + 70, y: s.y }); /* 화구는 다시 눌러 터뜨린다 */
      out.push(a.heroes.map((o) => { const v = bodyOf(a, o); return v ? [Math.round(v.hp), v.slowFactor < 1 && a.b.time < v.slowUntil ? Math.round(v.slowFactor * 100) : 1, Math.round(v.stats.moveSpeed), Math.round(v.stats.attackDamage), Math.round(v.stats.attackRange), Math.round(v.stats.attackCooldown * 100), o.boosts.length, Math.round(a.info.get(v.uid)!.cocoon?.max ?? 0)].join() : 'x'; }).join(' ') + `|${a.b.units.filter((v) => !['hero', 'tower', 'core'].includes(kindOf(a, v))).map((v) => v.stats.maxHp).join()}|${a.fields.length} ${a.posts.length} ${a.hatch.length} ${a.glades.length} ${a.tides.length} ${a.orbits.length} ${a.elems.length} ${a.annals.filter((p) => !p.gone).length} ${h.siegeUntil > a.b.time} ${!!h.post.gate} ${h.hideUntil > a.b.time}`); }
    return out.join('\n');
  };
  it('보통 스킬 150개: 끝까지 강화해 쓰면 전장에서 일어나는 일이 실제로 달라진다', () => {
    const same: string[] = []; for (const k of HERO_KEYS) for (let i = 0; i < 3; i++) if (trace(k, i, 10, []) === trace(k, i, 10, [i, i, i])) same.push(`${k} ${HEROES[k].skills[i].id}`); expect(same).toEqual([]);
  }, 400000);
});

describe('늦게 때리는 것은 깐 때의 단계를 따른다', () => {
  it('덫과 지뢰, 자동 포탑, 드론: 깐 뒤에 강화해도 이미 깐 것은 그대로다', () => {
    const lay = (k: HeroKey, i: number, at: 'none' | 'before' | 'after', far: number, sec: number) => { const { a, h, s } = still(k, 10, at === 'before' ? [i, i, i] : []), v = bodyOf(a, a.heroes[3])!; for (const o of a.heroes.slice(4)) bodyOf(a, o)!.pos = { x: s.x + 900, y: s.y }; v.stats.maxHp = v.hp = 90000; v.pos = { x: s.x + 600, y: s.y }; h.cds = [0, 0, 0, 0]; cast(a, h, i, { x: s.x + far, y: s.y }); run(a, 1.3); if (at === 'after') h.picks = [i, i, i]; const was = h.dealt; v.pos = { x: s.x + far, y: s.y }; run(a, sec); return h.dealt - was; };
    for (const [k, i, far, sec] of [['miro', 0, 100, 0.5], ['morgan', 1, 60, 3], ['seraph', 1, 60, 3], ['echo', 0, 150, 2], ['ursha', 0, 150, 2], ['arche', 0, 150, 1]] as Array<[HeroKey, number, number, number]>) {
      const a = lay(k, i, 'none', far, sec), b = lay(k, i, 'before', far, sec), c = lay(k, i, 'after', far, sec); expect(a, k).toBeGreaterThan(5); expect(b / a, k).toBeGreaterThan(1.35); expect(b / a, k).toBeLessThan(1.55); expect(c / a, k).toBeCloseTo(1, 1);
    }
  });
  it('강화한 스킬만 세지고 다른 스킬과 패시브는 그대로다', () => {
    const { h } = still('velo', 10, [2, 2]); expect([0, 1, 2].map((i) => dmgOf(h, i))).toEqual([1, 1, 1 + 2 * UP.dmg]);
  });
});

describe('컴퓨터와 여러 판', () => {
  it('지원과 방벽은 보호와 제어를 먼저, 나머지는 피해가 큰 스킬을 먼저 고른다', () => {
    for (const k of HERO_KEYS) { const h = make(k).heroes[0], o = autoOrder(h), S = h.def.skills, d = (i: number) => S[i].dmg * (S[i].hits ?? 1), care = (i: number) => ['aid', 'buff', 'hold'].includes(S[i].use ?? ''); expect([...o].sort()).toEqual([0, 1, 2]);
      if ((h.def.cls === 'support' || h.def.cls === 'bulwark') && [0, 1, 2].some(care)) expect(care(o[0]), k).toBe(true); else expect(d(o[0]), k).toBe(Math.max(d(0), d(1), d(2))); }
  });
  it('컴퓨터는 점수를 남기지 않고, 사람은 「알아서」로 둘 때만 저절로 쓴다', () => {
    const a = createArena({ hero: 'velo', seed: 4, auto: true }); for (let n = 0; n < 30 * 260 && !a.winner; n++) { stepArena(a); if (n % 30 === 0) for (const h of a.heroes) { expect(h.picks.length, h.def.key).toBeLessThanOrEqual(pointsOf(h.level)); } } stepArena(a);
    expect(Math.max(...a.heroes.map((h) => h.level))).toBeGreaterThanOrEqual(4); if (!a.winner) for (const h of a.heroes) expect(pointsLeft(h), h.def.key).toBe(0);
    const b = make('velo'); for (const h of b.heroes) raise(b, h, 6); stepArena(b); expect(b.heroes.map(pointsLeft)).toEqual([2, 0, 0, 0, 0, 0]); b.heroes[0].auto = true; stepArena(b); expect(pointsLeft(b.heroes[0])).toBe(0);
  }, 60000);
  it('특별 규칙 판에서도 점수와 대기가 맞는다', () => {
    for (const rule of RULE_KEYS) { if (rule === 'gate') continue; const a = make('velo', { rule } as never), h = a.heroes[0]; raise(a, h, 4); upgrade(a, h, 0); expect(cdOf(a, h, 0), rule).toBeCloseTo(HEROES.velo.skills[0].cd * (1 - UP.cd) * RULES[rule].cd, 5); }
  });
  it('관문: 시작 레벨만큼 점수를 가지고 나오고, 고른 차례를 다음 관문으로 가져간다', () => {
    const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) });
    const r = newRun('bran', 'normal', 12), open = (x: typeof r) => createArena({ hero: x.hero, seed: 5, gate: startOf(x), teams: { player: [x.hero, ...x.mates], enemy: planNow(x).foes } } as never);
    const last = { ...r, n: 5 }, a = open(last), h = a.heroes[0]; expect(pointsLeft(h)).toBe(pointsOf(h.level)); expect(h.level).toBeGreaterThanOrEqual(UNLOCK[3]); stepArena(a); for (const o of a.heroes.slice(1)) expect(pointsLeft(o)).toBe(0);
    while (pointsLeft(h)) upgrade(a, h, [2, 1, 0].find((i) => canUpgrade(h, i))!); const kit = kitOf(a); expect(kit[0].ups).toEqual(h.picks); saveRun({ ...last, kit: [{ ...kit[0], ups: [...h.picks, 7, 'x'] as never }, ...kit.slice(1)] }); const back = loadRun()!; expect(back.kit[0].ups).toEqual(h.picks);
    expect(open(back).heroes[0].picks).toEqual(h.picks.slice(0, pointsOf(h.level))); const early = open({ ...back, n: 1 }).heroes[0]; expect(early.picks.length).toBeLessThanOrEqual(pointsOf(early.level)); const old = open({ ...back, kit: back.kit.map(({ ups: _, ...k }) => k) }).heroes[0]; expect(old.picks).toEqual([]); vi.unstubAllGlobals();
    expect(validPicks([0, 0, 0, 0, 3, -1, 1, 2, 2])).toEqual([0, 0, 0, 1, 2, 2]); give(a, h, 99999, 0); expect(h.level).toBe(GATE_LEVEL); expect(pointsOf(h.level)).toBe(5); // 관문은 10레벨에서 멈춘다
  });
  it('연습 판: 레벨을 올리면 점수가 생기고 다시 고를 수 있다', () => {
    const a = make('velo', { practice: true } as never), h = a.heroes[0]; levelUp(a, 'max'); expect(h.level).toBe(MAX_LEVEL); expect(pointsLeft(h)).toBe(9); upgrade(a, h, 0); upgrade(a, h, 2); expect(rankOf(h, 2)).toBe(2); regrade(a, h); expect(pointsLeft(h)).toBe(9); expect(rankOf(h, 2)).toBe(1);
    const b = make('velo'); raise(b, b.heroes[0], 4); upgrade(b, b.heroes[0], 0); regrade(b, b.heroes[0]); expect(rankOf(b.heroes[0], 0)).toBe(2);
  });
  it('이어하기와 결정론: 같은 씨앗은 같은 판이고, 강화한 채 적어 두었다 되살려도 똑같이 흐른다. 기록에 단계가 남는다', () => {
    const play = (cut: boolean) => { let a = createArena({ hero: 'morgan', seed: 11, auto: true }); a.heroes[0].me = true; run(a, 100); a.heroes.forEach((h) => raise(a, h, 7)); run(a, 5); if (cut) a = fromText(toText(a)); run(a, 40); return a; };
    const sum = (a: ArenaState) => JSON.stringify([a.b.time, a.b.units.map((u) => [u.uid, u.hp, u.pos]), a.heroes.map((h) => [h.level, h.xp, h.gold, h.picks, h.cds, h.dealt])]), a = play(false), b = play(true); expect(a.heroes.every((h) => h.picks.length === pointsOf(h.level))).toBe(true); expect(sum(b)).toBe(sum(a)); expect(sum(play(false))).toBe(sum(a));
    const t = diaryText(a); expect(t).toContain(`스킬 단계 ${HEROES.morgan.skills[0].name} ${rankOf(a.heroes[0], 0)}`); expect(t).toContain('강화한 차례'); expect(t.length).toBeLessThanOrEqual(DIARY_MAX); expect(ULT_AT).toEqual([8, 15]);
  }, 60000);
});
