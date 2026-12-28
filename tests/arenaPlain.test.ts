/** 처음 하는 사람이 읽는 글: 조사, 우리 포탑의 위험, 거수 알림, 낱말 풀이의 차례 */
import { describe, expect, it } from 'vitest';
import { ALARM, createArena, stepArena } from '../src/arena/sim';
import { BEASTS, bodyOf, hurt, kindOf, type ArenaState } from '../src/arena/rules';
import { CAMPS } from '../src/arena/map';
import { sortWords } from '../src/arena/wordorder';

const run = (a: ArenaState, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) stepArena(a); };
const quiet = (seed: number): ArenaState => { const a = createArena({ hero: 'velo', seed }); a.nextWave = 1e9; for (const h of a.heroes) h.ai = false; run(a, 1); return a; };
const text = (a: ArenaState) => a.feed.map((f) => f.text).join('|');

describe('판의 큰일을 알리는 글', () => {
  it('괴수를 잡았다는 글의 조사가 맞는다', () => {
    for (const kind of ['shell', 'acid', 'giant'] as const) {
      const a = quiet(3), n = CAMPS.findIndex((c) => c.kind === kind), u = bodyOf(a, a.heroes[0])!; a.camps[n].at = a.b.time + 0.05; run(a, kind === 'giant' ? 8 : 0.5); a.feed = [];
      for (const t of a.b.units.filter((x) => a.info.get(x.uid)?.camp === n)) hurt(a, t, 1e6, { hero: 0, uid: u.uid });
      const name = BEASTS[kind].name; expect(text(a), kind).toContain(`${name}${kind === 'giant' ? '를' : '을'} `);
    }
  });
  it('멀리 있는 우리 포탑이 절반 아래로 내려가면 한 번만 크게 알린다. 곁에 있거나 적 포탑이면 말하지 않는다', () => {
    const a = quiet(4), me = bodyOf(a, a.heroes[0])!, T = (s: string) => a.b.units.filter((u) => u.side === s && kindOf(a, u) === 'tower'), t = T('player')[0], hit = (u: typeof t) => { u.hp = u.stats.maxHp * 0.4; u.hurtAt = a.b.time; stepArena(a); }, said = () => a.feed.filter((f) => f.text.includes('위험합니다'));
    hit(T('enemy')[0]); expect(said()).toHaveLength(0);
    me.pos = { x: t.pos.x + 100, y: t.pos.y }; hit(t); expect(said()).toHaveLength(0);
    me.pos = { x: t.pos.x + ALARM.far + 300, y: t.pos.y }; hit(t); expect(said()).toHaveLength(1); expect(said()[0]).toMatchObject({ side: 'enemy', big: true }); expect(said()[0].text).toMatch(/^우리 .*포탑이 위험합니다$/);
    hit(t); expect(said()).toHaveLength(1);
  });
  it('거수가 나오기 전과 나왔을 때 무엇이 나오고 왜 잡는지 크게 알린다', () => {
    const a = quiet(5), n = CAMPS.findIndex((c) => c.kind === 'giant'); a.camps[n].at = a.b.time + 6.5; run(a, 1); expect(a.feed.find((f) => f.big)!.text).toContain('곧 대턱 거수가 나옵니다');
    run(a, 6); expect(a.feed.some((f) => f.big && f.text === '대턱 거수가 나왔습니다. 잡으면 우리 편 모두 강해집니다')).toBe(true);
  });
});
it('이름이 두 마디인 영웅의 낱말도 그 영웅이 없는 판에서는 뒤로 간다', () => {
  const w: Array<[string, string]> = [['넘은 자', '아레가 그은 선을 넘은 적입니다.'], ['느려짐', '걷는 속도가 줄었습니다.']];
  expect(sortWords(w, ['메이든 아레', '벨로'], ['벨로']).map((x) => x[0])).toEqual(['느려짐', '넘은 자']);
  expect(sortWords(w, ['메이든 아레', '벨로'], ['메이든 아레']).map((x) => x[0])).toEqual(['넘은 자', '느려짐']);
});
