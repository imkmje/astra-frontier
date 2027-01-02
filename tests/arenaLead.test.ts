import { describe, expect, it } from 'vitest';
import { createArena, stepArena } from '../src/arena/sim';
import { skillNow } from '../src/arena/dread';
import { HEROES } from '../src/arena/heroes';
import { FLIES, MOST, SAME, leadOf } from '../src/arena/lead';
import { addUnit, autoAim, bodyOf, cast, kindOf } from '../src/arena/rules';
import type { Vec2 } from '../src/engine/types';

/** 자동 조준이 스킬마다 닿는 때를 알고, 걸어가는 적을 맞히나 */
const HOME: Vec2 = { x: 2000, y: 500 }, BIG = 1e6;
const WHERE = Object.keys(HEROES).flatMap((me) => HEROES[me as keyof typeof HEROES].skills.map((s, i) => ({ me, i, id: s.id }))).filter((s) => s.id in SAME || s.id in FLIES);
function face(me: string, i: number, k: number, walk: number, crowd = false) {
  const mates = ['velo', 'lennox', 'ion'].filter((x) => x !== me).slice(0, 2), foes = ['halvar', 'bran', 'skadi'].map((x) => (x === me ? 'teres' : x));
  const a = createArena({ hero: me, seed: 7, teams: { player: [me, ...mates], enemy: foes } } as never), h = a.heroes[0]; for (let n = 0; n < 5; n++) stepArena(a);
  for (const x of a.heroes) { x.ai = false; x.move = { x: 0, y: 0 }; x.attack = false; } h.level = 12; h.cds = [0, 0, 0, 0];
  a.b.units = a.b.units.filter((x) => ['hero', 'tower', 'core'].includes(kindOf(a, x))); const u = bodyOf(a, h)!, o = a.heroes[3], v = bodyOf(a, o)!, s = skillNow(a, h, i);
  for (const x of a.heroes.slice(1)) if (x.id !== 3) bodyOf(a, x)!.pos = { x: x.side === 'player' ? 200 : 3800, y: 500 };
  u.pos = { ...HOME }; const put = () => { v.pos = { x: HOME.x + Math.max(40, s.range * k), y: HOME.y }; }; put(); v.stats.maxHp = v.hp = BIG; o.move = { x: 0, y: walk };
  if (walk) { for (let n = 0; n < 12; n++) stepArena(a); u.pos = { ...HOME }; put(); } // 제 빠르기로 걷고 있는 가운데
  // 곁에 적 병사 셋: 다 담으려다 영웅을 끝으로 밀어내지 않나 본다
  if (crowd) for (const [x, y] of [[60, 55], [75, 80], [50, 95]]) { addUnit(a, 'cha_wraith', 'enemy', 'enemyAI', { x: v.pos.x + x, y: v.pos.y - Math.sign(walk) * y }, { kind: 'melee', hero: null, armor: 0, xp: 0, gold: 0, splash: 0 }, { hp: BIG, atk: 0, cd: 9, range: 0, speed: 0, body: 10 }); }
  a.vis.player = new Set(a.b.units.map((x) => x.uid)); return { a, h, v };
}
/** 처음 다칠 때까지. 안 다치면 null */
function lands(me: string, i: number, k: number, walk: number, at?: (v: Vec2) => Vec2, crowd = false): number | null {
  const { a, h, v } = face(me, i, k, walk, crowd), t = a.b.time, hp = v.hp; expect(cast(a, h, i, at ? at(v.pos) : autoAim(a, h, i)), me).toBe(true);
  for (let n = 0; n < 60; n++) { if (n) { for (const x of a.heroes) { const b = bodyOf(a, x); if (b) b.cooldown = 9; } stepArena(a); } if (hp - v.hp > 1) return a.b.time - t; } return null;
}

describe('짧게 누른 스킬이 내다보는 시간', () => {
  it('적어 둔 시간이 지금 규칙과 맞다', () => {
    for (const { me, i, id } of WHERE) { if (id === 'liftup' || id === 'haulall' || id === 'gatewalk') continue; // 들어 올리는 때, 줄이 나가는 때, 성문이 닿는 때를 적었다 (피해는 떨어질 때, 다 끌었을 때, 문이 닫힐 때)
      for (const k of [0.4, 0.9]) { const t = lands(me, i, k, 0, (p) => ({ ...p })); expect(t, `${me} ${id}`).not.toBeNull(); expect(Math.abs(Math.min(MOST, t!) - leadOf(id, k)), `${me} ${id} ${k}`).toBeLessThan(0.09); } }
  }, 120000);
  // 모두 0.25초로 보던 때는 넷에 하나꼴로 빗나갔다. 남은 것은 아주 멀리 가는 궁극기 몇이다
  it.each([['혼자', false, 0.03], ['곁에 병사 셋이 있을 때', true, 0.06]] as const)('옆으로 걸어가는 적 영웅을 거의 맞힌다: %s', (_, crowd, most) => {
    const miss: string[] = []; let n = 0; for (const { me, i, id } of WHERE) for (const k of [0.5, 0.8]) for (const w of [1, -1]) { if (id === 'liftup' || id === 'haulall' || id === 'gatewalk') continue; n++; if (lands(me, i, k, w, undefined, crowd) === null) miss.push(`${me} ${id} ${k} ${w}`); }
    expect(miss.length / n, miss.join(', ')).toBeLessThan(most);
  }, 180000);
});
