/**
 * 시험·밸런스용 봇: 실제 플레이어처럼 자동 생산·자동 스킬을 모두 켜고,
 * 10초마다 병력을 지금 목표 지점(없으면 기지 앞)으로 공격 이동시킨다.
 * 화면 없이 엔진만 돌린다.
 */
import { missions } from '../src/data/registry';
import { commandMove, createBattle, step } from '../src/engine/simulation';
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
export function runBot(s: BattleState, ctx: BattleCtx, seconds: number): void {
  const steps = Math.round(seconds * 30);
  for (let i = 0; i < steps && s.outcome === 'running'; i++) {
    if (i % 300 === 0) {
      const uids = s.units.filter((u) => u.controller === 'player' && u.hp > 0).map((u) => u.uid);
      commandMove(s, uids, orderTarget(s, ctx), true);
    }
    step(s, ctx);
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
