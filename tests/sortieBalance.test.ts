/**
 * 출격 보급품 등급 밸런스 측정 (봇 대전). 무겁기 때문에 SORTIE_BAL=1 일 때만 돈다.
 * 같은 작전·사령관·난수로 보급품 조합만 바꿔 승률·걸린 시간·기지 내구를 비교한다.
 */
import { describe, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { runBot, startBot } from './bot';

const on = !!process.env.SORTIE_BAL;
const SETS: Record<string, string[]> = {
  없음: [],
  일반셋: ['ss_stim', 'ss_plating', 'ss_medic'],
  고급셋: ['ss_stim@2', 'ss_plating@2', 'ss_medic@2'],
  최상급셋: ['ss_stim@3', 'ss_plating@3', 'ss_medic@3'],
  최상급방어: ['ss_reinforce@3', 'ss_baseBrace@3', 'ss_fuel@3'],
  최상급운영: ['ss_drill@3', 'ss_rapidBuild@3', 'ss_bounty@3'],
};

describe.skipIf(!on)('보급품 등급 봇 대전', () => {
  it('조합별 결과', { timeout: 3_600_000 }, () => {
    const ms = (process.env.SORTIE_MISSIONS ?? 'firstSalvo,orbitalDrop,frostLanding').split(',');
    const cs = commanders.slice(0, Number(process.env.SORTIE_CMDRS ?? 3));
    const sec = Number(process.env.SORTIE_SEC ?? 1200);
    const rows: string[] = [];
    for (const [name, sup] of Object.entries(SETS)) {
      let win = 0, n = 0, t = 0, hp = 0, kills = 0, life = 0;
      for (const m of ms) for (const c of cs) {
        const deputy = commanders.find((x) => x.id !== c.id)!.id;
        const { s, ctx } = startBot({ missionId: m, main: c.id, deputy, level: 10, difficulty: (process.env.SORTIE_DIFF as never) ?? 'normal', seed: 7, supplies: sup });
        runBot(s, ctx, sec, { useUlt: true });
        const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!;
        n++; if (s.outcome === 'victory') { win++; t += s.time; }
        life += s.time;
        hp += (s.points[base.id]?.hp ?? 0) / (base.hp ?? 1);
        kills += s.kills;
      }
      rows.push(`${name}\t승 ${win}/${n}\t평균 승리 시간 ${win ? Math.round(t / win) : '-'}초\t기지 ${Math.round((hp / n) * 100)}%\t처치 ${Math.round(kills / n)}\t평균 전투 길이 ${Math.round(life / n)}초`);
    }
    console.log(rows.join('\n'));
  });
});
