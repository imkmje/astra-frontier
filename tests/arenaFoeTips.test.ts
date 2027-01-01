import { PAIR } from '../src/arena/hatch';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { LINE, RING } from '../src/arena/bound';
import { GLOW } from '../src/arena/dusk';
import { MUTATE } from '../src/arena/dread';
import { CHILL, LASTSCALE } from '../src/arena/elements';
import { FOE_TIPS } from '../src/arena/foetips';
import { NEST } from '../src/arena/hatch';
import { HEROES, HERO_KEYS, type HeroKey } from '../src/arena/heroes';
import { AIR, openSpot } from '../src/arena/links';
import { MAP_H } from '../src/arena/map';
import { lastBlow, lastFoe } from '../src/arena/mystate';
import { ECHO } from '../src/arena/orbit';
import { EVADE } from '../src/arena/outpost';
import { passiveOf } from '../src/arena/passive';
import { BLIGHT } from '../src/arena/relic';
import { PROOF, bodyOf, cast, give, hurt, kindOf, stun } from '../src/arena/rules';
import { createArena } from './calmArena';
import { stepArena } from '../src/arena/sim';
import { STEPS } from '../src/arena/trek';

/** 「상대할 때」 글 (1.14). 새 영웅을 넣고 글을 빠뜨리면 첫 시험이 이름을 알려 준다 */
const text = (k: HeroKey) => `${FOE_TIPS[k].watch} ${FOE_TIPS[k].counter}`;
const lines = (s: string) => s.split(/(?<=\.)\s+/);

/** 내 영웅(k)이 스킬 i 를 바로 앞 적에게 쓴다. then 은 쓰고 나서 at 초 뒤에 할 일. 그 뒤로 적이 입은 피해를 돌려준다 */
function scene(k: HeroKey, i: number, at: number, then?: 'stun' | 'die', gap = 70) {
  const a = createArena({ hero: k, seed: 9, map: 'glacia', teams: { player: [k, 'velo', 'lennox'], enemy: ['halvar', 'orr', 'bran'] } });
  const run = (sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to) stepArena(a); };
  run(0.2); a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; give(a, o, 9999, 0); } run(0.1);
  const h = a.heroes[0], u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos), v = bodyOf(a, a.heroes[3])!;
  for (const [n, o] of a.heroes.entries()) { const w = bodyOf(a, o)!; w.stats.attackRange = 1; w.pos = n === 0 ? { ...s } : n === 3 ? { x: s.x + gap, y: s.y } : { x: s.x + (n < 3 ? -900 : 900), y: s.y + n * 40 }; }
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(0.12); h.cds.fill(0);
  let hp = 9e5, lost = 0; v.stats.maxHp = hp; Object.defineProperty(v, 'hp', { get: () => hp, set: (x: number) => { if (x < hp && x > 5e5) lost += hp - x; }, configurable: true }); // 맞은 만큼만 센다 (저절로 낫는 것과 레벨이 올라 최대 체력을 다시 잡는 것은 빼고)
  expect(cast(a, h, i, { x: v.pos.x, y: v.pos.y }), `${k} ${i}`).toBe(true);
  run(at); if (then === 'stun') stun(a, u, 1.2); if (then === 'die') hurt(a, u, u.hp * 3, { hero: 3, uid: v.uid, basic: false });
  const was = lost; run(8); return lost - was;
}

describe('아레나: 상대할 때', () => {
  it('모든 영웅에게 글이 있고, 없는 영웅의 글은 없다', () => {
    expect(HERO_KEYS.filter((k) => !FOE_TIPS[k]?.watch || !FOE_TIPS[k]?.counter)).toEqual([]);
    expect(Object.keys(FOE_TIPS).filter((k) => !(k in HEROES))).toEqual([]);
  });
  it('조심할 것은 한 문장, 대처는 한두 문장이고 말투가 같다', () => {
    for (const k of HERO_KEYS) {
      const { watch, counter } = FOE_TIPS[k];
      expect(lines(watch).length, k).toBe(1); expect(lines(counter).length, k).toBeLessThanOrEqual(2);
      for (const l of [...lines(watch), ...lines(counter)]) expect(l, k).toMatch(/(니다|세요)\.$/);
      expect(watch.length, k).toBeLessThanOrEqual(56); expect(counter.length, k).toBeLessThanOrEqual(110);
    }
    expect(new Set(HERO_KEYS.map((k) => FOE_TIPS[k].watch)).size).toBe(HERO_KEYS.length);
  });
  it('낫표 안의 이름은 그 영웅이 실제로 가진 스킬이나 패시브 이름이다', () => {
    for (const k of HERO_KEYS) { const own = [passiveOf(HEROES[k]).name, ...HEROES[k].skills.map((s) => s.name)]; for (const [, n] of text(k).matchAll(/「(.+?)」/g)) expect(own, k).toContain(n); }
  });
  it('글에 적은 숫자는 모두 규칙의 값이다', () => {
    const h = createArena({ hero: 'cecilia', seed: 9 }), me = h.heroes[0]; while (h.b.time < 0.2) stepArena(h); give(h, me, 9999, 0); me.cds.fill(0); const t0 = h.b.time; cast(h, me, 2, { x: 0, y: 0 });
    const polish = me.boosts.find((b) => b.id === 'polish')!.until - t0, back = Number(/지난 (\d+)초/.exec(HEROES.orr.skills[2].desc)![1]);
    const want: Partial<Record<HeroKey, string[]>> = {
      cecilia: [`${Math.round(polish)}초`], arae: [`${LINE.stay}초`], vesper: [`${GLOW.calm}초`], canon: [`${PROOF.share * 100}%`, `${PROOF.keep}초`], orr: [`${back}초`], seraph: [`${AIR.sec}초`], selin: [`${MUTATE.sec}초`], aurea: [`${LASTSCALE.sec}초`],
      borea: [`${CHILL.keep}초`], veil: [`${EVADE}초`], arche: [`${NEST.every}초`], evan: [`${BLIGHT.sec}초`], rien: [`${ECHO.sec}초`], viator: [`${STEPS.keep}초`],
    };
    for (const k of HERO_KEYS) expect(text(k).match(/\d+(\.\d+)?(초|%|)/g) ?? [], k).toEqual(want[k] ?? []);
    expect([PROOF.full, CHILL.max]).toEqual([4, 5]); // 「네 장」 「다섯 겹」
  });
  it('「묶으면 끊긴다」고 적은 스킬은 끊기고, 끊기지 않는다고 적은 스킬은 끝까지 나간다', () => {
    for (const [k, i, at, gap] of [['teres', 3, 0.3, 200], ['helia', 2, 0.3, 200], ['igna', 0, 0.2, 90], ['maren', 0, 0.35, 120], ['maren', 1, 0.16, 120], ['magna', 2, 0.3, 160], ['kaya', 2, 0.3, 200], ['kaya', 3, 0.3, 200]] as Array<[HeroKey, number, number, number]>) {
      const full = scene(k, i, at, undefined, gap), cut = scene(k, i, at, 'stun', gap); expect(full, `${k} ${i}`).toBeGreaterThan(0); expect(cut, `${k} ${i}`).toBeLessThan(full * 0.6);
    }
    for (const [k, i] of [['sigur', 3], ['zarkan', 3]] as Array<[HeroKey, number]>) expect(scene(k, i, 0.3, 'stun', 90), k).toBeGreaterThan(scene(k, i, 0.3, undefined, 90) * 0.8);
  }, 120000);
  it('「쓰러뜨리면 사라진다」고 적은 것은 쓴 영웅이 쓰러지면 멎고, 로코의 기관차는 그대로 달린다', () => {
    for (const [k, i, at] of [['tonica', 3, 0.5], ['fornax', 3, 1], ['silla', 1, 0.6], ['oyeon', 3, 0.6], ['aurea', 3, 1], ['morgan', 1, 1.5], ['arche', 1, 1.5], ['arche', 3, 2], ['echo', 2, 1.5], ['echo', 3, 1.2], ['aster', 3, 1.9], ['velken', 3, 1]] as Array<[HeroKey, number, number]>) {
      const full = scene(k, i, at), cut = scene(k, i, at, 'die'); expect(full, `${k} ${i}`).toBeGreaterThan(0); expect(cut, `${k} ${i}`).toBeLessThanOrEqual(Math.max(1, full * 0.35));
    }
    expect(scene('loco', 3, 0.2, 'die', 300)).toBeGreaterThan(0);
  }, 120000);
  it('쓰러진 자리의 글은 「누구의 무엇에 쓰러졌나」에 적힌 그 적 영웅의 것이다', () => {
    const a = createArena({ hero: 'velo', seed: 9, teams: { player: ['velo', 'canon', 'cecilia'], enemy: ['ion', 'charon', 'bran'] } }); while (a.b.time < 0.2) stepArena(a);
    const h = a.heroes[0], u = bodyOf(a, h)!; expect(lastFoe(a, h)).toBeNull();
    hurt(a, u, 5, { hero: 4, uid: a.heroes[4].uid, basic: false, art: 2 } as never); expect(lastFoe(a, h)).toBe(a.heroes[4]); expect(lastBlow(a, h)).toContain('카론');
    hurt(a, u, 5, { hero: null, uid: null, basic: true } as never); if (h.woes[h.woes.length - 1].who === null) expect(lastFoe(a, h)).toBeNull();
  });
  it('위키와 게임 화면이 같은 글을 쓴다', () => { expect(readFileSync('scripts/wiki/arena.ts', 'utf8')).toContain("from '../../src/arena/foetips'"); });
});

it('볼코바의 드론이 주는 몫은 설명과 같다', () => { expect(HEROES.volkova.blurb).toContain(`평타의 ${Math.round(PAIR.dmg * 100)}%`); });

it('아레의 결투장 기둥은 글대로 세 번 치면 깨진다', () => { expect(RING.hits).toBe(3); expect(FOE_TIPS.arae.counter).toContain('세 번'); });
