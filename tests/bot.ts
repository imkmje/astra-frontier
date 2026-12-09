/**
 * 시험·밸런스용 봇: 실제 플레이어처럼 자동 생산·자동 스킬을 모두 켜고,
 * 10초마다 병력을 지금 목표 지점(없으면 기지 앞)으로 공격 이동시킨다.
 * 3.0.2: 사령관 고유 장치도 쓴다 (생체량 변이·거대 주포·강하 신호기·공성 모드). BotRun.noMechanic 으로 끌 수 있다.
 * 화면 없이 엔진만 돌린다.
 */
import { missions } from '../src/data/registry';
import { commandMove, createBattle, step } from '../src/engine/simulation';
import { mechanicOf, mechanicTargetValid, mutableIn, toggleSiege, useMechanicAt, wrecksIn, echoSources } from '../src/engine/mechanics';
import { unitById } from '../src/data/registry';
import type { BattleState, Difficulty } from '../src/engine/types';
import type { BattleCtx } from '../src/engine/combat';

export interface BotRun {
  missionId: string;
  main: string;
  deputy: string;
  level?: number;
  difficulty?: Difficulty;
  seed?: number;
  research?: Record<string, number>;
  unlockAll?: boolean;
  /** 고유 장치를 쓰지 않는다 (예전 봇과 비교용) */
  noMechanic?: boolean;
}

export function startBot(r: BotRun): { s: BattleState; ctx: BattleCtx } {
  const mission = missions.find((m) => m.id === r.missionId);
  if (!mission) throw new Error(`미션 없음: ${r.missionId}`);
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: r.main, deputyId: r.deputy }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: r.level ?? 1, difficulty: r.difficulty ?? 'normal', seed: r.seed, research: r.research, unlockAll: r.unlockAll,
  });
  s.auto.produceSet = [...s.buildable];
  s.auto.skillSet = s.skills.map((k) => k.skillId);
  return { s, ctx };
}

function orderTarget(s: BattleState, ctx: BattleCtx) {
  const obj = ctx.mission.objectives[s.objectiveIndex];
  const id = obj && 'pointId' in obj ? obj.pointId : null;
  const p = id ? ctx.mission.map.points.find((x) => x.id === id) : null;
  if (p) return p.pos;
  const base = ctx.mission.map.points.find((x) => x.kind === 'playerBase');
  return base ? { x: base.pos.x + 160, y: base.pos.y } : { x: 0, y: 0 };
}

/** seconds 동안 진행. 10초마다 목표로 공격 이동 */
export function runBot(s: BattleState, ctx: BattleCtx, seconds: number, opts: { noMechanic?: boolean } = {}): void {
  const steps = Math.round(seconds * 30);
  for (let i = 0; i < steps && s.outcome === 'running'; i++) {
    if (i % 300 === 0) {
      // 공성 전개 중이고 적이 가까우면 그대로 둔다 (이동 명령은 전개를 풀어 버린다)
      const uids = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && !(u.siegeState !== 'mobile' && enemyNear(s, u, 340))).map((u) => u.uid);
      commandMove(s, uids, orderTarget(s, ctx), true);
    }
    if (!opts.noMechanic && i % 30 === 15) useMechanic(s, ctx);
    step(s, ctx);
  }
}

const enemyNear = (s: BattleState, u: { pos: { x: number; y: number } }, r: number) =>
  s.units.some((e) => e.side === 'enemy' && e.hp > 0 && (e.pos.x - u.pos.x) ** 2 + (e.pos.y - u.pos.y) ** 2 < r * r);

/** 1초마다: 사람이 할 법한 단순한 방식으로 고유 장치를 쓴다 */
function useMechanic(s: BattleState, ctx: BattleCtx): void {
  const m = mechanicOf(s);
  if (!m) return;
  const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
  if (m.type === 'biomass') {
    if (s.mechanic.charge < 1) return;
    // 변이 안 된 생체 병력이 가장 많이 모인 곳
    let best = null as { x: number; y: number } | null, n = 0;
    for (const u of mine) { const k = mutableIn(s, u.pos, m.radius).length; if (k > n) { n = k; best = u.pos; } }
    if (best && n >= 3) useMechanicAt(s, ctx, best);
  } else if (m.type === 'titanCannon') {
    if (s.mechanic.charge < 1) return;
    // 적이 가장 많이 뭉친 곳
    const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0);
    let best = null as { x: number; y: number } | null, n = 0;
    for (const e of foes) {
      if (!mechanicTargetValid(s, ctx, e.pos)) continue;
      const k = foes.filter((f) => (f.pos.x - e.pos.x) ** 2 + (f.pos.y - e.pos.y) ** 2 < m.radius * m.radius).length;
      if (k > n) { n = k; best = e.pos; }
    }
    if (best) useMechanicAt(s, ctx, best);
  } else if (m.type === 'dropBeacon') {
    // 병력 무리 가운데에 신호기 (5초마다 옮김)
    if (Math.round(s.time) % 5 !== 0 || !mine.length) return;
    const c = { x: mine.reduce((a, u) => a + u.pos.x, 0) / mine.length, y: mine.reduce((a, u) => a + u.pos.y, 0) / mine.length };
    if (mechanicTargetValid(s, ctx, c)) useMechanicAt(s, ctx, c);
  } else if (m.type === 'phaseGate') {
    // 충전되면 병력 무리 가운데로 전선 관문을 옮긴다 (기지 쪽 지원군이 곧장 건너온다)
    if (s.mechanic.charge < 1 || !mine.length) return;
    const c = { x: mine.reduce((a, u) => a + u.pos.x, 0) / mine.length, y: mine.reduce((a, u) => a + u.pos.y, 0) / mine.length };
    if (mechanicTargetValid(s, ctx, c)) useMechanicAt(s, ctx, c);
  } else if (m.type === 'echoClone') {
    // 적과 붙어 싸우는 내 병력이 가장 많이 모인 곳 (3기 이상)
    if (s.mechanic.charge < 1) return;
    let best = null as { x: number; y: number } | null, n = 0;
    for (const u of mine) {
      if (!enemyNear(s, u, 260)) continue;
      const k = echoSources(s, u.pos, m.radius).length;
      if (k > n) { n = k; best = u.pos; }
    }
    if (best && n >= 3) useMechanicAt(s, ctx, best);
  } else if (m.type === 'solarLens') {
    // 충전되면 병력 무리 가운데로 렌즈를 옮긴다
    if (s.mechanic.charge < 1 || !mine.length) return;
    const c = { x: mine.reduce((a, u) => a + u.pos.x, 0) / mine.length, y: mine.reduce((a, u) => a + u.pos.y, 0) / mine.length };
    if (mechanicTargetValid(s, ctx, c)) useMechanicAt(s, ctx, c);
  } else if (m.type === 'reassemble') {
    // 잔해가 가장 많이 모인 곳 (3기 이상)
    if (s.mechanic.charge < 1) return;
    let best = null as { x: number; y: number } | null, n = 0;
    for (const w of s.mechanic.wrecks ?? []) { const k = wrecksIn(s, w.pos, m.radius).length; if (k > n) { n = k; best = w.pos; } }
    if (best && n >= 3) useMechanicAt(s, ctx, best);
  } else if (m.type === 'siegeMode') {
    // 적이 사거리 근처에 오면 전개
    const ready = mine.filter((u) => u.siegeState === 'mobile' && unitById.get(u.defId)?.siege && enemyNear(s, u, u.stats.attackRange + 60));
    if (ready.length) toggleSiege(s, ready.map((u) => u.uid));
  }
}

/** 상태가 망가지지 않았는지: 숫자가 NaN/무한이 아닌지 */
export function findBroken(s: BattleState): string | null {
  const bad = (n: number) => !Number.isFinite(n);
  if (bad(s.resources.alloy) || bad(s.resources.ether)) return `자원 ${JSON.stringify(s.resources)}`;
  for (const u of s.units) {
    if (bad(u.pos.x) || bad(u.pos.y) || bad(u.hp)) return `유닛 ${u.defId} pos=${u.pos.x},${u.pos.y} hp=${u.hp}`;
  }
  return null;
}

/** 비교용 요약 */
export const digest = (s: BattleState) => JSON.stringify({
  t: s.time.toFixed(3), o: s.outcome, k: s.kills, a: s.resources.alloy.toFixed(3), e: s.resources.ether.toFixed(3),
  n: s.units.length, r: s.rngState, hp: s.units.reduce((a, u) => a + u.hp, 0).toFixed(3),
});
