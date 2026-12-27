import type { UnitDef } from '../engine/types';
import { deathBodyOf } from './combatSound';

/** 5.154 쓰러질 때 보이는 모습.
 *  blast 불덩이로 터지고 잔해가 탄다(기계) · armor 갑옷에서 불똥과 쇳조각 · human 먼지만 · beast 체액 · wood 나뭇조각과 잎
 *  crystal·ice 산산이 깨진다 · stone 돌무더기로 허물어진다 · ghost 옅어지며 흩어진다 */
export type FallLook = 'blast' | 'armor' | 'human' | 'beast' | 'wood' | 'crystal' | 'ice' | 'stone' | 'ghost';

/** 결정으로 치지만 얼음으로 된 것 */
const ICE = new Set(['bor_colossus', 'df_frostSpire', 'gd_giant']);

const cache = new Map<string, FallLook>();
export function fallOf(def: UnitDef): FallLook {
  let l = cache.get(def.id);
  if (!l) {
    const b = deathBodyOf(def), t = def.tags;
    l = ICE.has(def.id) ? 'ice' : b ?? (t.includes('infantry') && !t.includes('mech') && !t.includes('drone') ? 'armor' : 'blast');
    // 결정으로 싸우지만 몸은 사람인 영웅: 깨지지 않고 빛으로 흩어진다
    if (l === 'crystal' && t.includes('hero')) l = 'ghost';
    cache.set(def.id, l);
  }
  return l;
}
