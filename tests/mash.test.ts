/* 5.111: 아무렇게나 두드리기 — 사령관마다 아무 때나 아무 곳에 장치·스킬·궁극기를 쓰며, 깨지는 상태가 생기는지 본다 */
import { describe, it, expect } from 'vitest';
import { castSkill, commandProduce, createBattle, step } from '../src/engine/simulation';
import { useMechanicAt } from '../src/engine/mechanics';
import { castUlt } from '../src/engine/ultimate';
import { commanders, missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

/** 정해진 씨앗의 난수 (시험이 늘 같게) */
const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** 상태 어디든 숫자가 아닌 숫자(NaN)가 있으면 그 자리를 알려 준다 */
export function findNaN(root: unknown): string | null {
  const seen = new Set<unknown>();
  const go = (v: unknown, path: string): string | null => {
    if (typeof v === 'number') return Number.isNaN(v) ? path : null;
    if (!v || typeof v !== 'object' || seen.has(v)) return null;
    seen.add(v);
    if (v instanceof Map) { for (const [k, x] of v) { const r = go(x, `${path}<${String(k)}>`); if (r) return r; } return null; }
    for (const [k, x] of Object.entries(v)) { const r = go(x, `${path}.${k}`); if (r) return r; }
    return null;
  };
  return go(root, 's');
}
/** 배열이 끝없이 불어나는 자리 */
function longArrays(s: BattleState): string[] {
  return Object.entries(s).filter(([, v]) => Array.isArray(v) && v.length > 1500).map(([k, v]) => `${k}:${(v as unknown[]).length}`);
}

const N = Number(process.env.MASH ?? 0), FROM = Number(process.env.MASH_FROM ?? 0);
export function mash(id: string, seed: number, doctrineId: string | undefined, seconds: number, missionId?: string): string[] {
  const r = rng(seed), list = missions.filter((m) => m.map && m.id !== 'tutorial'), m = missions.find((x) => x.id === missionId) ?? list[Math.floor(r() * list.length)];
  const other = commanders.filter((c) => c.id !== id), dep = other[Math.floor(r() * other.length)].id, ally = other[Math.floor(r() * other.length)].id;
  const { state: s, ctx } = createBattle({ mission: m, loadout: { mainCommanderId: id, deputyId: dep, allyId: ally, doctrineId } as never, theme: { player: '#8fb4ff', enemy: '#ff5c5c' }, commanderLevel: 20, allyLevel: 20 });
  let spent = 0, worst = 0; const away = new Map<number, number>(), aloft = new Map<number, number>(), bad: string[] = [], where = `${id}/${doctrineId ?? '-'}/${m.id}/${dep}/${ally}/${seed}`;
  const spot = () => {
    const k = r(), us = s.units;
    if (k < 0.7 && us.length) { const u = us[Math.floor(r() * us.length)]; return { x: u.pos.x + (r() - 0.5) * 120, y: u.pos.y + (r() - 0.5) * 120 }; }
    return { x: r() * m.map.width, y: r() * m.map.height };
  };
  for (let i = 0; i < seconds * 30 && !bad.length; i++) {
    try {
      if (i % 5 === 0) {
        for (const k of Object.keys(s.resources) as Array<keyof typeof s.resources>) s.resources[k] = Math.max(s.resources[k], 2000);
        const what = r();
        if (what < 0.3) useMechanicAt(s, ctx, spot());
        else if (what < 0.65) { const k = Math.floor(r() * s.skills.length); if (r() < 0.5 && s.skills[k]) s.skills[k].cooldownLeft = 0; castSkill(s, ctx, k, spot(), r() * 6.28); }
        else if (what < 0.7) { if (s.ult?.player) s.ult.player.charge = 1; castUlt(s, ctx, 'player', spot(), r() * 6.28); }
        else if (s.buildable.length) commandProduce(s, s.buildable[Math.floor(r() * s.buildable.length)]);
      }
      const t0 = performance.now(); step(s, ctx); const ms = performance.now() - t0; if (N) { spent += ms; if (ms > worst) worst = ms; }
    } catch (e) { bad.push(`${where} @${s.time.toFixed(1)} 멈춤: ${(e as Error).stack?.split('\n').slice(0, 4).join(' | ')}`); break; }
    for (const u of s.units) {
      if (!Number.isFinite(u.pos.x + u.pos.y + u.hp)) { bad.push(`${where} @${s.time.toFixed(1)} ${u.defId} 자리·체력이 숫자가 아님`); break; }
      if (u.hp > u.stats.maxHp + 1) { bad.push(`${where} @${s.time.toFixed(1)} ${u.defId} 체력 ${u.hp} > 최대 ${u.stats.maxHp}`); break; }
      if (!u.lofted) aloft.delete(u.uid); else if (!aloft.has(u.uid)) aloft.set(u.uid, s.time); else if (s.time - aloft.get(u.uid)! > 15) { bad.push(`${where} @${s.time.toFixed(1)} ${u.defId} 떠서 못 내려옴`); break; }
      const out = u.pos.x < -100 || u.pos.y < -100 || u.pos.x > m.map.width + 100 || u.pos.y > m.map.height + 100;
      if (!out) away.delete(u.uid); else if (!away.has(u.uid)) away.set(u.uid, s.time); // 궁극기로 밖에서 날아 들어오는 동안은 괜찮다
      else if (s.time - away.get(u.uid)! > 10) { bad.push(`${where} @${s.time.toFixed(1)} ${u.defId} 지도 밖에 머묾 ${u.pos.x | 0},${u.pos.y | 0}`); break; }
    }
    if (i % 90 === 0) { const n = findNaN(s); if (n) bad.push(`${where} @${s.time.toFixed(1)} NaN: ${n}`); const l = longArrays(s); if (l.length) bad.push(`${where} @${s.time.toFixed(1)} 불어남: ${l}`); }
    if (s.outcome !== 'running') break;
  }
  if (N && spent / Math.max(1, s.time * 30) > 6) bad.push(`${where} 느림: 평균 ${(spent / s.time / 30).toFixed(1)}ms, 가장 느린 한 칸 ${worst.toFixed(0)}ms, 병력 ${s.units.length}`);
  return bad;
}

describe('아무렇게나 두드리기 (5.111)', () => {
  for (const c of commanders) it(`${c.id}`, () => {
    const docs = [undefined, ...(c.doctrines ?? []).map((d) => d.id)], bad: string[] = [];
    if (N) for (let k = 0; k < N; k++) for (const d of docs) bad.push(...mash(c.id, 1000 + (k + FROM) * 977 + c.order, d, 150));
    else bad.push(...mash(c.id, c.order, docs[c.order % docs.length], 25));
    expect(bad).toEqual([]);
  }, 600000);
});
