import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import {
  BOSS_ID, FRONTIER_COLS, FRONTIER_SIGNALS, HOME_ID, afterFrontierBattle, attackable, capturedCount, closeFrontier, colOf,
  frontierBattleMods, frontierBonus, frontierEdges, frontierPool, frontierUnlocked, makeFrontierNodes, neighbors, nodeScale, ownedKinds, setTarget, startFrontier,
} from '../src/data/frontierMap';
import { hasBoss } from '../src/data/abyssClimb';
import { createDefaultSave as mk, sanitizeSave } from '../src/store/saveManager';
const createDefaultSave = () => mk({ commanderIds: ['logan'], mainCommanderId: 'logan', deputyId: 'dp_hana' });

const allClear = (id: string) => (missions.some((m) => m.id === id) ? 1 : 0);
const pool = frontierPool(missions, allClear);

/** 본진에서 거점까지 가장 짧은 전투 수 (너비 우선) */
function shortest(): number {
  const dist = new Map<string, number>([[HOME_ID, 0]]);
  const q = [HOME_ID];
  while (q.length) {
    const a = q.shift()!;
    for (const b of neighbors(a)) if (!dist.has(b)) { dist.set(b, dist.get(a)! + 1); q.push(b); }
  }
  return dist.get(BOSS_ID)!;
}

describe('5.20 개척 지도', () => {
  it('5장 「하늘문」을 깨야 열린다', () => {
    expect(frontierUnlocked(() => 0)).toBe(false);
    expect(frontierUnlocked((id) => (id === 'skyGate' ? 1 : 0))).toBe(true);
  });

  it('지역 18곳, 가장 짧은 길은 전투 9번, 길은 서로 맞물린다', () => {
    const nodes = makeFrontierNodes(pool, 42)!;
    expect(nodes.length).toBe(FRONTIER_COLS * 2 + 1);
    expect(shortest()).toBe(FRONTIER_COLS + 1);
    for (const [a, b] of frontierEdges()) { expect(neighbors(a)).toContain(b); expect(neighbors(b)).toContain(a); }
  });

  it('같은 seed 면 같은 지도, 같은 열 두 지역은 종류가 다르고, 거점은 보스 작전', () => {
    for (const seed of [1, 7, 99, 12345]) {
      const a = makeFrontierNodes(pool, seed)!;
      expect(makeFrontierNodes(pool, seed)).toEqual(a);
      for (let c = 1; c <= FRONTIER_COLS; c++) {
        const col = a.filter((n) => colOf(n.id) === c);
        expect(col.length).toBe(2);
        expect(col[0].kind).not.toBe(col[1].kind);
      }
      const boss = a.find((n) => n.id === BOSS_ID)!;
      expect(boss.kind).toBeUndefined();
      expect(hasBoss(missions.find((m) => m.id === boss.missionId)!)).toBe(true);
      // 여섯 종류가 모두 두 번 이상 나온다
      const count = new Map<string, number>();
      for (const n of a) if (n.kind) count.set(n.kind, (count.get(n.kind) ?? 0) + 1);
      expect(count.size).toBe(6);
      for (const v of count.values()) expect(v).toBeGreaterThanOrEqual(2);
    }
  });

  it('오른쪽 열일수록 뒤쪽 작전이 나온다 (평균 작전 순서가 오른다)', () => {
    const order = (id: string) => missions.find((m) => m.id === id)!.order;
    let left = 0, right = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const n = makeFrontierNodes(pool, seed)!;
      left += n.filter((x) => colOf(x.id) <= 2).reduce((a, x) => a + order(x.missionId), 0);
      right += n.filter((x) => colOf(x.id) >= 7 && x.id !== BOSS_ID).reduce((a, x) => a + order(x.missionId), 0);
    }
    expect(right).toBeGreaterThan(left * 2);
  });

  it('깬 작전이 하나뿐이어도 지도를 만든다, 없으면 만들지 않는다', () => {
    const one = frontierPool(missions, (id) => (id === 'relayCapture' ? 1 : 0));
    expect(makeFrontierNodes(one, 3)!.every((n) => n.missionId === 'relayCapture')).toBe(true);
    expect(startFrontier([], 3, 'normal')).toBeNull();
  });

  it('가진 지역과 이어진 곳만 칠 수 있다', () => {
    const run = startFrontier(pool, 5, 'normal')!;
    expect(run.owned).toEqual([HOME_ID]);
    expect(run.signals).toBe(FRONTIER_SIGNALS);
    expect(attackable(run).sort()).toEqual(['c1a', 'c1b']);
    expect(setTarget(run, 'c3a')).toBe(run);
    const t = setTarget(run, 'c1a');
    expect(t.target).toBe('c1a');
    const won = afterFrontierBattle(t, 'c1a', true);
    expect(won.kind).toBe('continue');
    expect(won.run.target).toBeUndefined();
    expect(attackable(won.run).sort()).toEqual(['c1b', 'c2a']);
  });

  it('지면 신호를 잃고, 다 잃으면 끝난다', () => {
    let run = startFrontier(pool, 5, 'normal')!;
    for (let i = 0; i < FRONTIER_SIGNALS - 1; i++) {
      const st = afterFrontierBattle(run, 'c1a', false);
      expect(st.kind).toBe('continue');
      run = st.run;
    }
    expect(run.signals).toBe(1);
    expect(afterFrontierBattle(run, 'c1a', false).kind).toBe('failed');
  });

  it('거점을 점령하면 정복, 보상은 지역 수 + 정복 보상', () => {
    let run = startFrontier(pool, 9, 'normal')!;
    for (let c = 1; c <= FRONTIER_COLS; c++) run = afterFrontierBattle(run, `c${c}a`, true).run;
    const st = afterFrontierBattle(run, BOSS_ID, true);
    expect(st.kind).toBe('conquered');
    expect(capturedCount(st.run)).toBe(FRONTIER_COLS + 1);
    const save = { ...createDefaultSave(), frontier: st.run };
    const c = closeFrontier(save, st.run, true);
    expect(c.bonus).toBe(frontierBonus(FRONTIER_COLS + 1, true));
    expect(c.save.account.frontierData).toBe(save.account.frontierData + c.bonus);
    expect(c.save.frontier).toBeUndefined();
    expect(c.save.records?.frontierConquests).toBe(1);
    expect(c.save.records?.frontierBest).toBe(FRONTIER_COLS + 1);
  });

  it('점령한 지역 이점이 쌓이고, 적은 열마다 세진다', () => {
    const run = startFrontier(pool, 11, 'normal')!;
    const owned = [HOME_ID, ...run.nodes.filter((n) => n.kind === 'mine' || n.kind === 'watch').map((n) => n.id)];
    const kinds = ownedKinds({ ...run, owned });
    const mods = frontierBattleMods({ nodeId: 'c4a', kinds });
    const alloy = mods.player.filter((m) => m.stat === 'startAlloy').reduce((a, m) => a + m.value, 0);
    expect(alloy).toBe(80 * (kinds.mine ?? 0));
    expect(mods.waveMods?.time).toBeCloseTo(1 + 0.05 * (kinds.watch ?? 0));
    expect(nodeScale('c1a')).toEqual({ hp: 1, dmg: 1 });
    expect(nodeScale('c8b').hp).toBeCloseTo(1.42);
    expect(nodeScale(BOSS_ID).hp).toBeGreaterThan(nodeScale('c8a').hp);
    expect(frontierBattleMods({ nodeId: 'c1a', kinds: {} })).toEqual({ player: [], enemyAI: [], waveMods: undefined });
  });

  it('저장했다 불러와도 그대로, 망가진 모양은 버린다', () => {
    const run = setTarget(startFrontier(pool, 21, 'hard')!, 'c1b');
    const save = { ...createDefaultSave(), frontier: run };
    const back = sanitizeSave(JSON.parse(JSON.stringify(save)));
    expect(back.frontier).toEqual(run);
    expect(sanitizeSave({ ...save, frontier: { ...run, signals: 0 } }).frontier).toBeUndefined();
    expect(sanitizeSave({ ...save, frontier: { nodes: 'x' } }).frontier).toBeUndefined();
  });
});
