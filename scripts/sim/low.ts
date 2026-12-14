/**
 * 5.0 낮은 레벨 비교: 연구 없이, 작전 권장 레벨 그대로, 보통 난이도.
 * 영웅형 사령관이 초반(성장 전)에 너무 약하거나 센지 본다. scripts/sim/lowRun.mjs 가 불러 돌린다.
 */
import { missions } from '../../src/data/registry';
import { createBattle } from '../../src/engine/simulation';
import { runBot } from '../../tests/bot';

export const LOW_MISSIONS = ['relayCapture', 'canyonBreach', 'siegeRing', 'crystalFoothold', 'ashDig'];
export const LOW_SEEDS = [1, 2];

export interface LowJob { cmd: string; mission: string; seed: number; level: number }
export interface LowRow extends LowJob { win: 0 | 1; base: number; t: number }

export function runLow(j: LowJob): LowRow {
  const mission = missions.find((m) => m.id === j.mission)!;
  const dep = 'dp_hana';
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: j.cmd, deputyId: dep }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: j.level, difficulty: 'normal', seed: j.seed, research: {},
  });
  s.auto.produceSet = [...s.buildable];
  s.auto.skillSet = s.skills.map((k) => k.skillId);
  s.auto.upgrade = true;
  for (let t = 0; t < 1500 && s.outcome === 'running'; t += 5) runBot(s, ctx, 5, { useUlt: true });
  const b = mission.map.points.find((p) => p.kind === 'playerBase');
  const max = b?.hp ?? 1;
  return { ...j, win: s.outcome === 'victory' ? 1 : 0, base: b ? Math.round(((s.points[b.id]?.hp ?? 0) / max) * 100) / 100 : 0, t: Math.round(s.time) };
}
