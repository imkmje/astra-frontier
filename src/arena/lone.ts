/** 한 적만 맞히는 스킬이 실제로 누구를 맞힐지 미리 셈한다. 자동 조준과 조준 표시가 같은 답을 쓴다 (맞히는 규칙은 moves.ts 와 hunt.ts) */
import type { UnitState, Vec2 } from '../engine/types';
import { segD2 } from './ground';
import type { ArenaSkill } from './heroes';
import { HOOK, HUNT } from './hunt';
import { dist, guarded, inSky, kindOf, preyOf, type ArenaState, type HeroSt } from './rules';

/** 자리를 고르는 것 둘, 곧게 던져 처음 닿은 적에게 걸리는 것 셋 */
const SPOT = new Set(['heart', 'grab']), LINE = new Set(['harpoon', 'cliffhook', 'beasthunt']);
export const isLone = (id: string): boolean => SPOT.has(id) || LINE.has(id);
/** 닿을 때까지 걸리는 시간. 작살과 붙잡기는 누르는 순간 닿는다 */
const delay = (id: string, l: number): number => (id === 'cliffhook' ? l / HOOK.fly : id === 'beasthunt' ? HUNT.late + l / HUNT.fly : 0);
/** 그때쯤 그 적이 서 있을 자리 */
export const metAt = (u: UnitState, s: ArenaSkill, t: UnitState): Vec2 => { const k = delay(s.id, dist(t.pos, u.pos)); return { x: t.pos.x + t.vel.x * k, y: t.pos.y + t.vel.y * k }; };

/** p 를 노리면 맞을 적. 아무도 없으면 null */
export function loneHit(a: ArenaState, h: HeroSt, u: UnitState, s: ArenaSkill, p: Vec2): UnitState | null {
  const line = LINE.has(s.id), dir = Math.atan2(p.y - u.pos.y, p.x - u.pos.x), cx = Math.cos(dir), cy = Math.sin(dir), long = s.id === 'cliffhook' ? Math.max(60, Math.min(s.range, dist(p, u.pos))) : s.range, end = { x: u.pos.x + cx * long, y: u.pos.y + cy * long };
  let best: UnitState | null = null, far = Infinity;
  for (const t of preyOf(a, h.side)) {
    const k = kindOf(a, t); if (k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || guarded(a, t)) continue; const at = metAt(u, s, t); let l: number;
    if (!line) {
      l = dist(at, p) + (s.id === 'heart' ? (k === 'hero' ? 0 : 140) : -t.radius - (k === 'hero' ? 40 : 0));
      if (s.id === 'heart' ? dist(at, u.pos) >= s.range + t.radius || dist(at, p) >= 160 : l >= s.size) continue;
    } else {
      const x = at.x - u.pos.x, y = at.y - u.pos.y, along = x * cx + y * cy, off = Math.abs(y * cx - x * cy), wide = (s.id === 'harpoon' ? s.size / 2 : s.id === 'cliffhook' ? HOOK.wide : HUNT.wide) + t.radius;
      if (s.id === 'harpoon') { if (along < 0 || along > long + t.radius || off > wide) continue; l = along; }
      else { if (inSky(a, t) || k === 'decor' || s.id === 'beasthunt' && k !== 'hero' && k !== 'beast' || segD2(at, u.pos, end) > wide * wide) continue; l = along - Math.sqrt(Math.max(0, wide * wide - off * off)); } // 날아가며 먼저 닿는 쪽
    }
    if (l < far) { far = l; best = t; }
  }
  return best;
}
/** 가장 맞히고 싶은 적이 정말로 맞는 자리. 앞이 막혔으면 몸의 옆자락을 노려 비켜 던져 본다. 그래도 막히면 그 영웅 쪽으로 (막은 적이 맞는다) */
export function loneAim(a: ArenaState, h: HeroSt, u: UnitState, s: ArenaSkill, foes: ReadonlyArray<{ u: UnitState; w: number }>): Vec2 | null {
  let best: Vec2 | null = null, top = 0; const worth = new Map(foes.map((f) => [f.u.uid, f.w]));
  for (const f of foes) {
    const at = metAt(u, s, f.u), l = dist(at, u.pos); if (l > s.range + f.u.radius) continue; const nx = -(at.y - u.pos.y) / (l || 1), ny = (at.x - u.pos.x) / (l || 1);
    for (const side of LINE.has(s.id) ? [0, 0.5, -0.5, 0.9, -0.9] : [0]) {
      const k = side * (f.u.radius + (s.id === 'harpoon' ? s.size / 2 : HOOK.wide)), q = { x: at.x + nx * k, y: at.y + ny * k }, r = dist(q, u.pos), m = Math.min(1, s.range / Math.max(1, r)), p = { x: u.pos.x + (q.x - u.pos.x) * m, y: u.pos.y + (q.y - u.pos.y) * m };
      const t = loneHit(a, h, u, s, p); if (!t) continue;
      const v = (worth.get(t.uid) ?? 0.5) + (t === f.u ? 0 : f.w >= 1000 ? 5 : -1) - Math.abs(side) * 0.01 - l * 0.0005; if (v > top) { top = v; best = p; }
    }
  }
  return best;
}
