/**
 * 4.81 자동 대전 한 판. scripts/sim/matrix.mjs 가 vite 로 불러 여러 프로세스에서 나눠 돌린다.
 * 실제 플레이어에 가깝게: 20레벨, 연구 전부, 전투 업그레이드 자동, 표적 지휘관 모드(차이가 잘 드러난다).
 */
import { commanders, deputyOptions, missions, researchNodes } from '../../src/data/registry';
import { markedEnemyMods, markedWaveMods } from '../../src/data/marked';
import { createBattle } from '../../src/engine/simulation';
import { runBot } from '../../tests/bot';

export interface SimJob { kind: 'dep' | 'fac'; cmd: string; dep: string; mission: string; seed: number; faction?: string }
export interface SimRow extends SimJob { win: 0 | 1; base: number; t: number; maxTier?: number }

const RES: Record<string, number> = {};
// 비교용: SIM_NO_COMMAND=1 이면 지휘 궤도 연구를 끄고, SIM_CMD_ON=id,id 면 그 연구만 켠다
const CMD_ON = process.env.SIM_CMD_ON?.split(',');
for (const n of researchNodes) RES[n.id] = n.branch === 'command' && (process.env.SIM_NO_COMMAND || (CMD_ON && !CMD_ON.includes(n.id))) ? 0 : n.maxRank;

/** 부관 비교에 쓰는 작전 (표적 모드) */
export const DEP_MISSIONS = ['frostLanding', 'cradleWake'];
/** 적 세력별 대표 작전 */
export const FACTION_MISSIONS: Record<string, string> = {
  hostiles: 'siegeRing', hive: 'crystalFoothold', sentinel: 'ashDig', hunger: 'frostLanding', cradle: 'cradleWake', agwi: 'sealConduit',
};
export const FACTION_SEEDS = 3;
export const DEP_SEEDS = 2;
/** 세력 비교 때 붙이는 부관 (어느 쪽에도 치우치지 않은 전속 부관) */
export const NEUTRAL_DEPUTY = 'dp_hana';

export function allJobs(): SimJob[] {
  const jobs: SimJob[] = [];
  for (const c of commanders) {
    for (const d of deputyOptions) {
      if (d.id === c.id) continue;
      for (const m of DEP_MISSIONS) for (let seed = 1; seed <= DEP_SEEDS; seed++) jobs.push({ kind: 'dep', cmd: c.id, dep: d.id, mission: m, seed });
    }
    for (const [f, m] of Object.entries(FACTION_MISSIONS)) for (let seed = 1; seed <= FACTION_SEEDS; seed++) jobs.push({ kind: 'fac', cmd: c.id, dep: NEUTRAL_DEPUTY, mission: m, seed, faction: f });
  }
  return jobs;
}

export function runJob(j: SimJob): SimRow {
  const mission = missions.find((m) => m.id === j.mission)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: j.cmd, deputyId: j.dep }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 20, difficulty: 'normal', seed: j.seed, research: RES,
    marked: true, waveMods: markedWaveMods(), extraModifiers: { player: [], enemyAI: markedEnemyMods() },
  });
  s.auto.produceSet = [...s.buildable];
  s.auto.skillSet = s.skills.map((k) => k.skillId);
  s.auto.upgrade = true;
  for (let t = 0; t < 1200 && s.outcome === 'running'; t += 5) runBot(s, ctx, 5, { useUlt: !process.env.NOULT, noMechanic: !!process.env.NOMECH });
  const b = mission.map.points.find((p) => p.kind === 'playerBase');
  const max = b?.hp ?? 1;
  return { ...j, win: s.outcome === 'victory' ? 1 : 0, base: b ? Math.round(((s.points[b.id]?.hp ?? 0) / max) * 100) / 100 : 0, t: Math.round(s.time), ...(s.mechanic.forgeMaxTier ? { maxTier: s.mechanic.forgeMaxTier } : {}) };
}
