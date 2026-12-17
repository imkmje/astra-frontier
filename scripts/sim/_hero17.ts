/**
 * 영웅형 사령관 비교: 1~16장 표본 작전 17개 × 시드 3 = 51판.
 * 조건: 작전 권장 레벨, 보통 난이도, 연구 없음, 부관 하나(dp_hana). scripts/sim/_hero17.mjs 가 불러 돌린다.
 * 표본 = 장마다 마지막 작전 16개 + 1장 첫 작전.
 */
import { missions } from '../../src/data/registry';
import { CHAPTER_END } from '../../src/data/lore/commanderLines';
import { createBattle } from '../../src/engine/simulation';
import { runBot } from '../../tests/bot';

export const HERO17_MISSIONS = ['relayCapture', ...Object.keys(CHAPTER_END)];
export const HERO17_SEEDS = [1, 2, 3];

export interface HeroJob { cmd: string; mission: string; seed: number; tag?: string; research?: Record<string, number>; deputy?: string }

export function runHero17(j: HeroJob) {
  const mission = missions.find((m) => m.id === j.mission)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: j.cmd, deputyId: j.deputy ?? 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: mission.recommendedLevel, difficulty: 'normal', seed: j.seed, research: j.research ?? {},
  });
  s.auto.produceSet = [...s.buildable];
  s.auto.skillSet = s.skills.map((k) => k.skillId);
  s.auto.upgrade = true;
  for (let t = 0; t < 1800 && s.outcome === 'running'; t += 5) runBot(s, ctx, 5, { useUlt: true });
  const b = mission.map.points.find((p) => p.kind === 'playerBase');
  const max = b?.hp ?? 1;
  const { research: _r, ...jj } = j;
  return { ...jj, research: j.research ? 1 : 0, win: s.outcome === 'victory' ? 1 : 0, base: b ? Math.round(((s.points[b.id]?.hp ?? 0) / max) * 100) / 100 : 0, t: Math.round(s.time) };
}
