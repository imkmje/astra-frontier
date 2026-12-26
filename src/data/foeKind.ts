/** 적 세력 (5.143): 적이 나오는 자리의 생김새를 고르는 데 쓴다 */
import type { MissionDef } from '../engine/types';

export type FoeKind = 'wreck' | 'hive' | 'sentinel' | 'hunger' | 'union' | 'deep' | 'cradle' | 'coldsun' | 'agwi' | 'hollow';

const BY_ID: Array<[FoeKind, RegExp]> = [
  ['deep', /^(cd|cd15)_/],
  ['union', /^(un|ug)_/],
  ['hive', /^en_(mite|spitter|carapace|wraith|hiveMother|festKing)$/],
  ['sentinel', /^en_(shard|spear|colossus|obelisk|archon|warden)$/],
  ['hunger', /^en_(leech|maw|siphon|brood|abyss)$/],
  ['cradle', /^en_(rammer|hullguard|cradle)$/],
  ['coldsun', /^en_(coldMote|coldHusk|sunHand)$/],
  ['hollow', /^en_(hollowGuard|hollowArcher|hollowRider|lastKnight)$/],
  ['agwi', /^en_(grasp|voice|agwi)$/],
  ['wreck', /^en_/],
];
export const foeKind = (unitId: string): FoeKind | undefined => BY_ID.find(([, re]) => re.test(unitId))?.[0];

/** 이 자리에서 가장 많이 나오는 세력. 적 공세가 없는 자리는 undefined */
export function spawnFoe(m: MissionDef, pointId: string): FoeKind | undefined {
  const n = new Map<FoeKind, number>();
  for (const w of m.waves) {
    if (w.spawnPointId !== pointId || w.allied || w.pathId || w.tunnelId || w.fromCollapse) continue;
    for (const g of w.groups) { const k = foeKind(g.unitId); if (k) n.set(k, (n.get(k) ?? 0) + g.count); }
  }
  let best: FoeKind | undefined;
  for (const [k, c] of n) if (!best || c > n.get(best)!) best = k;
  return best;
}
