/**
 * 적이 깔아 둔 위험한 자리. 스킬 그림은 저마다 빛깔이 달라 난전에서는 누구 것인지 알기 어렵다.
 * 그래서 서 있으면 다치는 적의 자리에는 모두 똑같은 붉은 테를 스킬 그림 위에 두른다. 규칙은 읽기만 하고, 우리 편 눈에 안 보이는 것은 알려 주지 않는다.
 */
import type { Side, Vec2 } from '../engine/types';
import { inView } from './groundfx';
import type { ArenaState } from './rules';

export interface Zone { pos: Vec2; r: number; /** 짙기 0~1 */ k: number }
interface Laid { kind: string; side: Side; pos: Vec2; r: number; born?: number; at: number; until: number; gone?: number; lit?: number }

/** 머무르면 거듭 다치거나 곧 터지는 것들 (지뢰와 덫은 숨겨진 것이라 넣지 않는다) */
const HOT = { elems: ['blizzard', 'iceage', 'smelter', 'storm'], tides: ['whirl', 'field'], hatch: ['acid'], relics: ['wail', 'nade', 'storm'], posts: ['rain', 'rift', 'big'], orbits: ['shroud', 'guns'], glades: ['sun', 'mist'] } as const;
/** in 테가 떠오르는 시간 · out 스러지는 시간 (초) · cap 한꺼번에 두르는 수 */
export const DANGER = { in: 0.18, out: 0.25, cap: 8 };

/** 지금 붉은 테를 두를 자리들. near 에 가까운 것부터 cap 개까지. out 에 채워 돌려준다 */
export function dangers(a: ArenaState, near: Vec2, out: Zone[] = []): Zone[] {
  out.length = 0; const now = a.b.time;
  const add = (p: Omit<Laid, 'kind'>): void => {
    if (p.side !== 'enemy' || p.lit || p.gone) return;
    const k = Math.min(1, (now - (p.born ?? p.at)) / DANGER.in, (p.until - now) / DANGER.out); if (k > 0 && inView(a, p)) out.push({ pos: p.pos, r: p.r, k });
  };
  for (const key of Object.keys(HOT) as Array<keyof typeof HOT>) for (const p of a[key] as Laid[]) if ((HOT[key] as readonly string[]).includes(p.kind)) add(p);
  for (const c of a.clouds) add(c);
  if (out.length > DANGER.cap) { const far = (z: Zone) => Math.hypot(z.pos.x - near.x, z.pos.y - near.y) - z.r; out.sort((p, q) => far(p) - far(q)); out.length = DANGER.cap; }
  return out;
}
