/** 손으로 걷는 내 영웅이 바위에 걸리지 않고 돌아가게 한다.
 *  바위의 막힌 자리는 네모 칸이라 비스듬한 가장자리도 계단 꼴이다. 계단의 안쪽 구석에 들어서면 조이스틱을 아무리 밀어도 멈춰 있었다.
 *  컴퓨터 영웅은 처음부터 길을 찾아 걸으므로 쓰지 않는다. 판의 상태는 읽지도 적지도 않는다 */
import { blockedAt, findPath, type Nav } from '../engine/nav';
import type { Vec2 } from '../engine/types';

/** 이만큼 앞이 막혀 있으면 돌아가기 시작한다 · 이만큼 앞이 트일 때까지는 돌던 길을 놓지 않는다 (놓았다 잡았다 하며 떨지 않게) · 바위 너머를 찾아보는 거리 · 곧은 거리의 몇 배까지 돌아가나 */
export const SKIRT = { near: 30, clear: 150, far: 330, wide: 1.7 };
/** 바로 앞으로 못 돌아가면 이만큼씩(라디안) 비껴 본다 */
const LEAN = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05];

/** 우리 본진과 포탑은 둥글어서 비켜 밀리지만, 한가운데를 향해 밀면 비켜 줄 쪽이 없어 그대로 서 버린다. 닿으면 가까운 쪽 옆으로 돌아 걷게 한다.
 *  rounds: 그 자리와 다가설 수 있는 거리. 적 건물은 넣지 않는다 (때리려고 붙어 서는 곳이다) */
export function sidle(at: Vec2, dir: Vec2, rounds: Array<{ x: number; y: number; r: number }>): Vec2 {
  for (const o of rounds) {
    const x = o.x - at.x, y = o.y - at.y, d = Math.hypot(x, y); if (!d || d > o.r + 6) continue;
    const l = Math.hypot(dir.x, dir.y), into = (x * dir.x + y * dir.y) / d; if (!l || into < l * 0.3) continue; // 스치듯 지나가는 중이면 그대로 둔다
    const s = x * dir.y - y * dir.x <= 0 ? 1 : -1; return { x: (y / d) * s * l, y: (-x / d) * s * l };
  }
  return dir;
}

export class Skirter {
  /** 돌아가는 동안 기억하는 것: 밀던 방향과 비껴 본 각 */ private way: { x: number; y: number; lean: number } | null = null;
  /** 밀고 있는 방향(길이 1)으로 바위를 돌아 걸을 방향. 앞이 트였거나 돌아갈 길이 없으면 그대로 돌려준다. w, h 는 싸움터 크기 */
  turn(nav: Nav | null, at: Vec2, dir: Vec2, w: number, h: number): Vec2 {
    if (!nav || !(dir.x || dir.y)) { this.way = null; return dir; }
    const free = (x: number, y: number) => x > 32 && y > 42 && x < w - 32 && y < h - 42 && !blockedAt(nav, { x, y });
    const was = this.way && this.way.x * dir.x + this.way.y * dir.y > 0.94 ? this.way : null; this.way = null; // 스틱을 20도 넘게 돌렸으면 새로 본다
    let shut = false; for (let d = 8; d <= (was ? SKIRT.clear : SKIRT.near) && !shut; d += 11) shut = blockedAt(nav, { x: at.x + dir.x * d, y: at.y + dir.y * d });
    if (!shut) return dir;
    for (const lean of was ? [was.lean, ...LEAN] : LEAN) {
      const c = Math.cos(lean), s = Math.sin(lean), x = dir.x * c - dir.y * s, y = dir.x * s + dir.y * c;
      let gap = 0, to: Vec2 | null = null, far = 0, hit = false;
      for (let d = 8; d <= SKIRT.far; d += 8) { const px = at.x + x * d, py = at.y + y * d; if (!free(px, py)) { gap = 0; hit = true; continue; } if (++gap >= 5 && (hit || d >= 64)) { to = { x: px, y: py }; far = d; break; } }
      if (!to) continue;
      const path = findPath(nav, at, to); if (!path) continue;
      let len = 0, p = at; for (const q of path) { len += Math.hypot(q.x - p.x, q.y - p.y); p = q; }
      if (len > far * SKIRT.wide + (was ? 90 : 24)) continue;
      const next = path.find((q) => Math.hypot(q.x - at.x, q.y - at.y) > 6) ?? to, l = Math.hypot(next.x - at.x, next.y - at.y) || 1;
      this.way = { x: dir.x, y: dir.y, lean }; return { x: (next.x - at.x) / l, y: (next.y - at.y) / l };
    }
    return dir;
  }
}
