/** 5.191.1 옮겨 간 자리를 지킨다: 도약·격벽 내리기·귀환 뒤에 떠난 자리로 걸어 돌아가지 않는다 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { heroLeap, heroRecall, heroUnit } from '../src/engine/hero';
import { holdHere } from '../src/engine/holdHere';
import { mstate, useMechanicAt } from '../src/engine/mechanics';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import type { UnitState, Vec2 } from '../src/engine/types';

const far = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
function battle(main: string) {
  const { state: s, ctx } = createBattle({ mission: missions[0], loadout: { mainCommanderId: main, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20 });
  const quiet = () => { s.units = s.units.filter((u) => u.side !== 'enemy'); };
  const run = (sec: number) => { const end = s.time + sec; while (s.time < end) { step(s, ctx); quiet(); } };
  s.auto.produceSet = []; s.auto.skillSet = [];
  run(1); const h = heroUnit(s)!; h.order = { type: 'idle' }; run(1);
  return { s, ctx, h, run };
}

describe('옮겨 간 자리를 지킨다 (5.191.1)', () => {
  it('레녹스: 날아가 내려앉은 자리에 머문다', () => {
    const { s, ctx, h, run } = battle('lennox'); const from = { ...h.pos };
    expect(heroLeap(s, ctx, { x: from.x + 260, y: from.y })).toBe(true); const at = { ...h.pos };
    expect(far(at, from)).toBeGreaterThan(80); run(4); expect(far(h.pos, at)).toBeLessThan(40);
  });
  it('귀환: 기지에서 가까운 곳에서 돌아와도 기지 앞에 머문다', () => {
    const { s, ctx, h, run } = battle('bran'); const b = missions[0].map.points.find((p) => p.kind === 'playerBase')!.pos;
    h.pos = { x: b.x + 420, y: b.y }; h.post = { ...h.pos };
    if (heroRecall(s, ctx) !== 'ok') { h.pos.x += 200; h.post = { ...h.pos }; expect(heroRecall(s, ctx)).toBe('ok'); }
    run(16); expect(far(h.pos, b)).toBeLessThan(200);
  });
  it('오르: 되감은 병력은 되돌아간 자리에 머문다', () => {
    const { state: s, ctx } = createBattle({ mission: missions[0], loadout: { mainCommanderId: 'orr', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20 });
    s.auto.produceSet = []; s.auto.skillSet = [];
    const run = (sec: number) => { const end = s.time + sec; while (s.time < end) { step(s, ctx); s.units = s.units.filter((u) => u.side !== 'enemy'); } };
    const b = missions[0].map.points.find((p) => p.kind === 'playerBase')!.pos, a = { x: b.x + 300, y: b.y };
    const u = spawnUnit(s, 'orr_shard', 'player', 'player', a, { type: 'idle' })!;
    run(8); u.order = { type: 'move', pos: { x: a.x + 180, y: a.y } }; run(4.5); const was = { ...u.pos };
    mstate(s, 'player').charge = 1; expect(useMechanicAt(s, ctx, { x: was.x, y: was.y }).ok).toBe(true); const at = { ...u.pos };
    expect(far(at, was)).toBeGreaterThan(60); u.order = { type: 'idle' }; run(5); expect(far(u.pos, at)).toBeLessThan(40);
  });
  it('이동 명령을 수행하는 중이면 지킬 자리를 만들지 않는다', () => {
    const u = { order: { type: 'move', pos: { x: 9, y: 9 } }, pos: { x: 1, y: 1 }, chaseUid: 3 } as unknown as UnitState;
    holdHere(u); expect(u.post).toBeUndefined(); expect(u.chaseUid).toBe(3);
  });
});
