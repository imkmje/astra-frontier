import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GATES, LAST_FALLS, type GateKind, type GatePlan } from '../src/arena/gate';
import { Finale } from '../src/arena/Finale';
import { GateLogs } from '../src/arena/GateRoom';
import { enter, loadRun, newRun, planNow, readRun, saveRun, startOf, type GateRun } from '../src/arena/gates';
import { giantWord, whyOf, whyText } from '../src/arena/gatewhy';
import { GfxSetting } from '../src/arena/GfxSetting';
import { Keeper } from '../src/arena/resume';
import { bodyOf, hurt, towersOf, type ArenaState } from '../src/arena/rules';
import { ScoreBoard } from '../src/arena/ScoreBoard';
import { signal } from '../src/arena/signals';
import { createArena, stepArena } from '../src/arena/sim';
import { saveGfx } from '../src/store/gfx';
import type { ArenaLog } from '../src/engine/types';

const run = (a: ArenaState, sec: number) => { for (let i = 0; i < sec * 30 && !a.winner; i++) stepArena(a); };
const gate = (kind: GateKind, n = 1): ArenaState => {
  const plan: GatePlan = { kind, map: 'horizon', foes: ['bran', 'ion', 'canon'], seed: 5, pick: 1 };
  const a = createArena({ hero: 'velo', seed: 5, teams: { player: ['velo', 'halvar', 'seraph'], enemy: plan.foes }, gate: { run: 'x', n, tries: 0, plan, boons: [], kit: [] } });
  for (const h of a.heroes) h.ai = false; stepArena(a); return a;
};
const down = (a: ArenaState, id: number, by: number) => { a.heroes[id].spareUntil = 0; hurt(a, bodyOf(a, a.heroes[id])!, 1e6, { hero: by, uid: null }); };
const store = () => {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, clear: () => m.clear(), key: () => null, length: 0 });
};
beforeEach(store);

describe('관문에서 진 까닭', () => {
  it('시간이 다 됨, 본진이 무너짐, 적이 먼저 채움을 가려낸다', () => {
    const a = gate('siege'); expect(whyOf(a)).toBeNull(); a.b.time = GATES.siege.limit; stepArena(a); expect(whyOf(a)).toBe('time');
    const b = gate('hold'); for (const t of towersOf(b, 'player')) t.hp = 0; stepArena(b); hurt(b, b.cores.player, 1e6, { hero: null, uid: null }); run(b, 1); expect(whyOf(b)).toBe('core');
    const c = gate('hunt'); for (let i = 0; i < GATES.hunt.need; i++) { while (!bodyOf(c, c.heroes[0])) stepArena(c); down(c, 0, 3); } stepArena(c); expect(whyOf(c)).toBe('them');
    const d = gate('last', 5); let n = 0; while (!d.winner && n < 20) { for (const i of [0, 1, 2]) if (bodyOf(d, d.heroes[i]) && !d.winner) { down(d, i, 3); n++; stepArena(d); } stepArena(d); } expect(whyOf(d)).toBe('them');
  });
  it('이긴 판과 관문이 아닌 판에는 까닭이 없다', () => {
    const a = gate('hold'); a.b.time = GATES.hold.limit; stepArena(a); expect(a.winner).toBe('player'); expect(whyOf(a)).toBeNull();
    const b = createArena({ hero: 'velo', seed: 1 }); b.winner = 'enemy'; expect(whyOf(b)).toBeNull();
  });
  it('일어날 수 있는 모든 까닭에 글이 있고, 얼마나 모자랐는지 숫자가 들어간다', () => {
    const kinds = Object.keys(GATES) as GateKind[];
    for (const k of kinds) { expect(whyText(k, 'core', 0, 0)).not.toBe(''); expect(whyText(k, 'quit', 0, 0)).not.toBe(''); expect(whyText(k, undefined, 1, 1)).toBe(''); }
    for (const k of ['hunt', 'giant', 'zone', 'last'] as const) expect(whyText(k, 'them', 2, 9), k).toContain('2');
    for (const k of kinds.filter((x) => x !== 'hold')) expect(whyText(k, 'time', 1, 0), k).toMatch(/^시간이 다 되었습니다\. .*1/);
    expect(whyText('last', 'them', 1, LAST_FALLS)).toContain(`${LAST_FALLS}번`);
  });
  it('까닭이 도전에 적혀 다시 열어도 남고, 포기는 포기로 적힌다. 까닭 없는 옛 저장도 읽는다', () => {
    saveRun(newRun('velo', 'normal', 5)); const r = enter(loadRun()!); saveRun(r);
    const a = createArena({ hero: r.hero, seed: startOf(r).plan.seed, level: r.level, teams: { player: [r.hero, ...r.mates], enemy: planNow(r).foes }, gate: startOf(r) }); run(a, 1); a.b.time = a.gate!.limit; a.winner = 'enemy'; new Keeper(a).settle();
    const back = loadRun()!; expect(back.log[0].why).toBe('time');
    const old = JSON.parse(JSON.stringify(back)) as GateRun; delete old.log[0].why; expect(readRun(JSON.stringify(old))?.log).toHaveLength(1);
    const c = gate('hunt'); c.winner = 'enemy'; expect(whyOf(c)).toBe('quit');
  });
});

describe('관문의 화면 글', () => {
  it('거수 사냥: 언제 나오는지, 나와 있는지 알려 준다', () => {
    const a = gate('giant'); expect(giantWord(a)).toMatch(/^대턱 거수가 \d+초 뒤에 나옵니다$/); run(a, 60); expect(giantWord(a)).toBe('대턱 거수가 나와 있습니다');
    const g = a.b.units.find((u) => a.info.get(u.uid)?.kind === 'beast' && u.stats.maxHp > 4000)!; hurt(a, g, 1e6, { hero: 3, uid: null }); expect(giantWord(a)).toMatch(/초 뒤에 나옵니다$/);
    const said = a.feed.find((f) => f.text.includes('대턱 거수를 쓰러뜨렸습니다'))!.text; expect(said).toContain('적이 대턱 거수를'); expect(said).not.toContain('우리 편');
  });
  it('거수가 없는 관문에서는 거수 신호에 없다고 답한다', () => {
    const say = (k: GateKind) => { const a = gate(k); a.heroes[1].ai = a.heroes[2].ai = true; signal(a, 'giant'); return a.feed.map((f) => f.text).join(); };
    expect(say('last')).toContain('이 관문에는 대턱 거수가 나오지 않습니다'); expect(say('giant')).toContain('거수가 아직 나오지 않았습니다');
  });
  it('마지막 결전의 점수판은 쓰러진 적을 「돌아오지 않음」으로 적는다', () => {
    const a = gate('last', 5); down(a, 3, 0); stepArena(a); const html = renderToStaticMarkup(createElement(ScoreBoard, { a, onClose: () => {} })); expect(html).toContain('돌아오지 않음'); expect(html).not.toContain('Infinity');
    const b = gate('hunt'); down(b, 3, 0); expect(renderToStaticMarkup(createElement(ScoreBoard, { a: b, onClose: () => {} }))).toMatch(/\d+초 뒤 나옴/);
  });
  it('지난 도전은 50번씩 보인다', () => {
    const logs: ArenaLog[] = Array.from({ length: 120 }, (_, i) => ({ at: new Date(1.7e12 - i * 1e7).toISOString(), m: 'arena_horizonRoad', c: 'velo', w: false, t: 300, k: 1, d: 1, s: 1, l: 6, g: 'normal', r: 'gate', q: { n: 1 } }));
    const html = renderToStaticMarkup(createElement(GateLogs, { logs })); expect(html.match(/<tr>/g)).toHaveLength(51); expect(html).toContain('70번 남음');
  });
});

describe('마무리 글과 화질', () => {
  it('결투를 처치로 끝내면 본진이 아니라 처치 수를 말한다', () => {
    const say = (p: { win: boolean; goal?: number }) => renderToStaticMarkup(createElement(Finale, p));
    expect(say({ win: true, goal: 15 })).toContain('우리 편이 먼저 15번 쓰러뜨렸습니다'); expect(say({ win: false, goal: 15 })).toContain('적이 먼저 15번'); expect(say({ win: false })).toContain('무너졌습니다');
  });
  it('화질은 본편과 같은 자리의 값을 보인다', () => {
    const on = () => renderToStaticMarkup(createElement(GfxSetting)).match(/aria-checked="true"[^>]*>([^<]+)/)?.[1];
    expect(on()).toBe('보통'); saveGfx('saver'); expect(on()).toBe('절전'); saveGfx('high'); expect(on()).toBe('높음');
  });
});
