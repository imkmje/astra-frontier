/** 스킬 소리: 규칙이 때리는 순간에 울리는가, 넘치지 않는가, 섞는 규칙이 판을 건드리지 않는가 */
import { describe, expect, it } from 'vitest';
import { ALARM, Alarm } from '../src/arena/alarm';
import { CUE_SOUND, LIFT, SKILL_SOUND, type Def } from '../src/arena/audio';
import { HEROES, HERO_KEYS } from '../src/arena/heroes';
import { bodyOf, cast } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { OWN_HIT, OwnHits } from '../src/arena/soundmix';
import { bend } from '../src/audio/sfx';

interface Note { at: number; dur: number; peak: number; f: number[] }
/** 소리를 실제로 내지 않고 언제 무엇을 얼마나 크게 내는지만 적는다 */
function score(d: Def): Note[] {
  const out: Note[] = [], put = (at: number, dur: number, peak: number, ...f: number[]) => { out.push({ at, dur, peak, f }); };
  const kit = {
    tone: (_: string, a: number, b: number, at: number, dur: number, peak: number) => put(at, dur, peak, a, b),
    hiss: (_: string, a: number, b: number, at: number, dur: number, peak: number) => put(at, dur, peak, a, b),
    arp: (_: string, notes: number[], at: number, step: number, len: number, peak: number) => notes.forEach((n, i) => put(at + i * step, len, peak, n)),
  };
  d.play(kit as never, 10, 1, (_name, at, gain, rate) => put(at, 0.2, gain, rate)); for (const n of out) n.at -= 10; return out;
}
const loudAt = (id: string, t: number) => Math.max(0, ...score(SKILL_SOUND[id]).filter((n) => Math.abs(n.at - t) < 0.04).map((n) => n.peak));

describe('아레나 스킬 소리', () => {
  it('모든 스킬과 알림 소리가 브라우저가 받을 수 있는 값으로만 짜여 있다', () => {
    const all: Array<[string, Def]> = [...HERO_KEYS.flatMap((k) => HEROES[k].skills.map((s): [string, Def] => [s.id, SKILL_SOUND[s.id]])), ...Object.entries(CUE_SOUND)];
    expect(all.length).toBeGreaterThan(290);
    for (const [id, d] of all) { const n = score(d); expect(n.length, id).toBeGreaterThan(0); for (const x of n) { expect(Number.isFinite(x.at) && x.at >= -1e-9 && x.at < 12, `${id} 때 ${x.at}`).toBe(true); expect(x.dur > 0 && x.peak > 0 && x.peak <= 1.2, `${id} 크기 ${x.peak}`).toBe(true); for (const f of x.f) expect(f > 0 && Number.isFinite(f), `${id} 높이 ${f}`).toBe(true); } }
  });

  it('새로 그린 스킬은 그림이 닿는 순간에 가장 크게 울린다', () => {
    const at: Record<string, number> = { toll: 0.55, chains: 0.4, sweep: 0.35, palm: 0.3, lure: 0.45, vinenet: 0.4, spore: 0.44, brood: 0.5, volley: 0.55, web: 0.35 };
    for (const [id, t] of Object.entries(at)) { const n = score(SKILL_SOUND[id]), before = Math.max(...n.filter((x) => x.at < t - 0.05).map((x) => x.peak)); expect(loudAt(id, t), id).toBeGreaterThan(0.35); expect(loudAt(id, t), `${id} 앞소리보다`).toBeGreaterThan(before * 0.99); }
    for (const [id, step] of [['ashfall', 0.137], ['shards', 0.125], ['swarm', 0.09]] as const) for (let i = 0; i < 8; i++) expect(loudAt(id, 0.57 + i * step), `${id} ${i}`).toBeGreaterThan(0.2);
    expect(loudAt('fold', 0.35)).toBeGreaterThan(0.3); expect(loudAt('fold', 1.25)).toBeGreaterThan(0.6);
    for (let i = 0; i < 5; i++) expect(loudAt('genesis', 0.6 + i * 0.607)).toBeGreaterThan(0.25);
  });

  it('크기를 맞추는 배율은 실제 스킬에만 걸리고 지나치지 않다', () => {
    const ids = new Set(HERO_KEYS.flatMap((k) => HEROES[k].skills.map((s) => s.id)));
    for (const [id, v] of Object.entries(LIFT)) { expect(ids.has(id), id).toBe(true); expect(v).toBeGreaterThan(0.5); expect(v).toBeLessThanOrEqual(2.4); }
  });

  it('넘침 막이는 작은 소리를 그대로 두고, 아무리 커도 1 을 넘기지 않는다', () => {
    for (const x of [0, 0.3, -0.5, 0.8]) expect(bend(x)).toBe(x);
    let was = -1; for (let x = -4; x <= 4; x += 0.01) { const y = bend(x); expect(Math.abs(y)).toBeLessThan(1); expect(y).toBeGreaterThanOrEqual(was); was = y; }
  });
});

const field = () => { const a = createArena({ hero: 'ion', seed: 3, map: 'glacia', teams: { player: ['ion', 'morgan', 'marta'], enemy: ['silla', 'charon', 'helia'] } }); a.nextWave = 1e9; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.level = 10; } for (let i = 0; i < 20; i++) stepArena(a); return a; };
const place = () => { const a = field(), me = bodyOf(a, a.heroes[0])!, foe = a.heroes.find((h) => h.def.skills.some((s) => s.id === 'web'))!, u = bodyOf(a, foe)!; u.pos = { x: me.pos.x + 110, y: me.pos.y }; for (const x of [me, u]) { x.stats.maxHp = x.hp = 1e6; x.cooldown = 1e9; } foe.cds.fill(0); return { a, me, foe }; };

describe('소리 섞기', () => {
  it('거미줄이 펴질 때 붙던 폭발음만 빠지고, 판은 그대로다', () => {
    const run = (mix: boolean) => { const { a, me, foe } = place(), i = foe.def.skills.findIndex((s) => s.id === 'web'), o = new OwnHits(); expect(OWN_HIT.has(foe.def.skills[i].icon)).toBe(true); expect(cast(a, foe, i, { ...me.pos })).toBe(true); let booms = 0, low = 1e6;
      for (let n = 0; n < 60; n++) { a.b.sounds = []; stepArena(a); low = Math.min(low, me.hp); const s = mix ? o.take(a.b.effects, a.b.sounds) : a.b.sounds; booms += s.filter((x) => x.kind === 'boomBig').length; } return { booms, hp: low, units: a.b.units.map((u) => [u.uid, u.hp, u.pos.x, u.pos.y]) }; };
    const off = run(false), on = run(true); expect(off.booms).toBe(1); expect(on.booms).toBe(0); expect(on.hp).toBeLessThan(1e6); expect(on.units).toEqual(off.units);
  });
  it('다른 곳에서 난 폭발음은 빼지 않는다', () => {
    const o = new OwnHits(), e = { id: 1, side: 'enemy', sourceSkillId: 'sl_webThrow', pos: { x: 0, y: 0 }, effect: { kind: 'damageArea' } } as never;
    o.take([e], []); expect(o.take([], [{ kind: 'boomBig', pos: { x: 300, y: 0 } }, { kind: 'boomBig', pos: { x: 5, y: 0 } }, { kind: 'boomBig', pos: { x: 6, y: 0 } }]).map((s) => s.pos!.x)).toEqual([300, 6]);
  });
});

describe('귀로 듣는 위험', () => {
  it('적의 광역이 내 발밑에 깔리면 닿기 전에 한 번만 울린다', () => {
    const { a, me, foe } = place(), al = new Alarm(); let rings = 0, first = -1, hit = -1; expect(al.step(a)).toBe(false);
    expect(cast(a, foe, foe.def.skills.findIndex((s) => s.id === 'web'), { ...me.pos })).toBe(true); const t0 = a.b.time;
    for (let n = 0; n < 45; n++) { stepArena(a); if (al.step(a)) { rings++; if (first < 0) first = a.b.time - t0; } if (hit < 0 && me.hp < 1e6) hit = a.b.time - t0; }
    expect(rings).toBe(1); expect(hit).toBeGreaterThan(0); expect(hit - first).toBeGreaterThanOrEqual(ALARM.left);
  });
  it('내 것이나 멀리 있는 것에는 울리지 않는다', () => {
    const { a, me, foe } = place(), al = new Alarm(); cast(a, foe, foe.def.skills.findIndex((s) => s.id === 'web'), { ...bodyOf(a, foe)!.pos }); me.pos = { x: me.pos.x - 250, y: me.pos.y };
    cast(a, a.heroes[0], 0, { ...me.pos }); for (let n = 0; n < 45; n++) { stepArena(a); expect(al.step(a)).toBe(false); }
  });
});
