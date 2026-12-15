/** 진단: run.ts 와 같은 조건으로 한 판, 30초마다 병력·적·기지·궁극기·장치 상태 */
import { missions, researchNodes } from '../../src/data/registry';
import { markedEnemyMods, markedWaveMods } from '../../src/data/marked';
import { createBattle } from '../../src/engine/simulation';
import { runBot } from '../../tests/bot';
const RES: Record<string, number> = {}; for (const n of researchNodes) RES[n.id] = n.maxRank;
export function deepDiag(cmd: string, missionId: string, seed: number) {
  const mission = missions.find((m) => m.id === missionId)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 20, difficulty: 'normal', seed, research: RES,
    marked: true, waveMods: markedWaveMods(), extraModifiers: { player: [], enemyAI: markedEnemyMods() },
  });
  s.auto.produceSet = [...s.buildable]; s.auto.skillSet = s.skills.map((k) => k.skillId); s.auto.upgrade = true;
  const b = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const lines: string[] = [];
  for (let t = 0; t < 1200 && s.outcome === 'running'; t += 5) {
    runBot(s, ctx, 5, { useUlt: true });
    if (Math.round(s.time) % 30 < 5 || (s.time > (+(process.env.FINE ?? 9999)))) {
      const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
      const comp: Record<string, number> = {}; for (const u of mine) comp[u.defId] = (comp[u.defId] ?? 0) + 1;
      const hidden = mine.filter((u: any) => u.burrowed || u.tunnelTo).length; const bl = s.units.filter((u: any) => u.side === "enemy" && u.hp > 0 && u.blood && u.blood.until > s.time).length; const ult = JSON.stringify((s as any).ult?.player ?? (s as any).ultimate ?? "");
      const bp = b.pos ?? (b as any); const near = (u: any, r: number) => Math.hypot(u.pos.x - bp.x, u.pos.y - bp.y) < r; const atBase = mine.filter((u) => near(u, 500)).length; const foeBase = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && near(u, 500)).length; const mech = JSON.stringify((s as any).mstate?.player ?? '').slice(0, 120);
      const enemies = s.units.filter((u) => u.side === 'enemy' && u.hp > 0).length;
      lines.push(`t=${Math.round(s.time)} base=${Math.round(s.points[b.id]?.hp ?? 0)} kills=${s.kills} enemy=${enemies} alloy=${Math.round(s.resources.alloy)} ether=${Math.round(s.resources.ether)} hidden=${hidden} myAtBase=${atBase} foeAtBase=${foeBase} blood=${bl} ${JSON.stringify(comp)}`);
    }
  }
  lines.push(`END ${s.outcome} t=${Math.round(s.time)}`);
  return lines.join('\n');
}
