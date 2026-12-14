/** 진단: 장(chapter)별 적 체력과 궁극기 피해 비교 */
import { commanders, missions, unitById } from '../../src/data/registry';

export function ultScale() {
  const out: string[] = [];
  const byCh = new Map<number, { hp: number[]; boss: number[]; ids: Set<string> }>();
  for (const m of missions) {
    const ch = (m as any).chapter ?? 0;
    const e = byCh.get(ch) ?? { hp: [], boss: [], ids: new Set(), ar: [] as number[] } as any;
    for (const w of m.waves ?? []) for (const g of w.groups) {
      const d = unitById.get(g.unitId); if (!d) continue;
      for (let i = 0; i < g.count; i++) { e.hp.push(d.stats.maxHp + (d.stats.maxShield ?? 0)); (e as any).ar.push(d.stats.armor ?? 0); }
      if ((d as any).boss || d.tags?.includes('boss')) e.boss.push(d.stats.maxHp);
    }
    e.ids.add(m.id + ':' + m.recommendedLevel);
    byCh.set(ch, e);
  }
  for (const [ch, e] of [...byCh].sort((a, b) => a[0] - b[0])) {
    const s = e.hp.sort((a, b) => a - b);
    const avg = s.reduce((a, b) => a + b, 0) / (s.length || 1);
    const ar = (e as any).ar as number[]; const arAvg = ar.reduce((a, b) => a + b, 0) / (ar.length || 1); const hpw = s.reduce((a,b)=>a+b,0);
    out.push(`ch${ch} armorAvg=${arAvg.toFixed(1)} armor>=5:${Math.round(100*ar.filter(x=>x>=5).length/ar.length)}% totalHP=${hpw} n=${s.length} avgHP=${avg.toFixed(0)} median=${s[Math.floor(s.length / 2)]} p90=${s[Math.floor(s.length * 0.9)]} boss=${[...new Set(e.boss)].join('/')} missions=${[...e.ids].join(',')}`);
  }
  for (const c of commanders) {
    const u = c.ultimate; if (!u) continue;
    out.push(`ULT ${c.id} ${u.name} ${JSON.stringify(u.effects).slice(0, 220)} special=${JSON.stringify(u.special ?? null).slice(0, 200)}`);
  }
  return out.join('\n');
}

import { createBattle } from '../../src/engine/simulation';
import { runBot } from '../../tests/bot';
/** 한 판: 승패·시간·궁극기 사용 수 (궁극기 세기 비교용) */
export function ultBattle(cmd: string, missionId: string, seed: number, level: number) {
  const mission = missions.find((m) => m.id === missionId)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: level, difficulty: 'normal', seed, research: {},
  });
  s.auto.produceSet = [...s.buildable]; s.auto.skillSet = s.skills.map((k) => k.skillId); s.auto.upgrade = true;
  for (let t = 0; t < 1500 && s.outcome === 'running'; t += 5) runBot(s, ctx, 5, { useUlt: true });
  return { cmd, mission: missionId, seed, level, outcome: s.outcome, time: Math.round(s.time), uses: s.ult?.player?.uses ?? 0 };
}
