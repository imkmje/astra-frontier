/** 진단: AI 아군 생산 흐름 (30초마다 자원·병력·대기 이유) */
import { missions, unitById } from '../../src/data/registry';
import { createBattle } from '../../src/engine/simulation';
import { runBot } from '../../tests/bot';

export function allyDiag(main: string, ally: string, missionId: string, seed = 1) {
  const mission = missions.find((m) => m.id === missionId)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: main, deputyId: 'dp_hana', allyId: ally }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 10, allyLevel: 10, difficulty: 'normal', seed, research: {},
  });
  s.auto.produceSet = [...s.buildable]; s.auto.skillSet = s.skills.map((k) => k.skillId); s.auto.upgrade = true;
  const lines: string[] = [];
  const seen = new Set<number>(); let unitEther = 0; let unitAlloy = 0; let etherIn = s.ally!.ether; let lastE = s.ally!.ether;
  for (let t = 0; t < 900 && s.outcome === 'running'; t += 5) {
    runBot(s, ctx, 5, { useUlt: true });
    const a = s.ally!;
    for (const u of s.units) if (u.controller === 'allyAI' && !seen.has(u.uid)) { seen.add(u.uid); const d = unitById.get(u.defId); if (d && !u.summoned) { unitEther += d.cost.ether; unitAlloy += d.cost.alloy; } }
    etherIn += 2.5;
    if (Math.round(s.time) % 30 < 5) {
      const allyN = s.units.filter((u) => u.controller === 'allyAI' && u.hp > 0).length;
      const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0).length;
      const next = unitById.get(a.buildable[a.produceNext % a.buildable.length]);
      lines.push(`t=${Math.round(s.time)} ally=${allyN} player=${mine} allyAlloy=${Math.round(a.alloy)} allyEther=${Math.round(a.ether)} playerAlloy=${Math.round(s.resources.alloy)} producing=${a.producing?.unitId ?? '-'} next=${next?.id}(${next?.cost.alloy}/${next?.cost.ether})`);
    }
  }
  lines.push(`ETHER income≈${Math.round(etherIn)} units=${unitEther} other(skills/mech)=${Math.round(etherIn - unitEther - s.ally!.ether)} unitsMade=${seen.size} unitAlloy=${unitAlloy}`);
  lines.push(`PLAYER earned ${JSON.stringify((s as any).stats?.earned ?? (s as any).earned)} etherNow=${Math.round(s.resources.ether)}`);
  lines.push(`END ${s.outcome} t=${Math.round(s.time)} produced? buildable=${s.ally!.buildable.join(',')}`);
  return lines.join('\n');
}

/** 한 판 결과만: 승패·시간·아군 생산 수 (AI 아군 밸런스 비교용) */
export function allyRun(main: string, ally: string, missionId: string, seed: number) {
  const mission = missions.find((m) => m.id === missionId)!;
  const level = mission.recommendedLevel;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: main, deputyId: 'dp_hana', allyId: ally }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: level, allyLevel: level, difficulty: 'normal', seed, research: {},
  });
  s.auto.produceSet = [...s.buildable]; s.auto.skillSet = s.skills.map((k) => k.skillId); s.auto.upgrade = true;
  const seen = new Set<number>();
  for (let t = 0; t < 1500 && s.outcome === 'running'; t += 5) {
    runBot(s, ctx, 5, { useUlt: true });
    for (const u of s.units) if (u.controller === 'allyAI') seen.add(u.uid);
  }
  return { main, ally, mission: missionId, seed, outcome: s.outcome, time: Math.round(s.time), allyMade: seen.size };
}
