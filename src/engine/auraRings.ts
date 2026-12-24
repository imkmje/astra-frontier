/**
 * 5.97 오라 범위 표시: 여러 기가 모이면 원을 하나하나 겹쳐 칠하지 않고, 합친 모양의 바깥 테두리만 남긴다.
 * (전에는 한 기마다 원판을 따로 칠해, 서너 기가 모이면 바닥이 새파랗게 덮였다)
 */
export interface Ring { x: number; y: number; r: number }
export interface Arc extends Ring { a0: number; a1: number }

/** 다른 원 안에 들어가지 않는 호만 돌려준다. 거의 같은 자리의 원은 하나로 친다 */
export function outerArcs(all: readonly Ring[], steps = 40): Arc[] {
  const rings = all.filter((c, i) => !all.some((o, j) => j < i && Math.abs(o.r - c.r) < 1 && Math.hypot(o.x - c.x, o.y - c.y) < 4));
  const out: Arc[] = [], d = (Math.PI * 2) / steps;
  for (const c of rings) {
    const near = rings.filter((o) => o !== c && Math.hypot(o.x - c.x, o.y - c.y) < o.r + c.r);
    if (!near.length) { out.push({ ...c, a0: 0, a1: Math.PI * 2 }); continue; }
    let from = -1;
    for (let i = 0; i <= steps; i++) {
      const a = (i + 0.5) * d, x = c.x + Math.cos(a) * c.r, y = c.y + Math.sin(a) * c.r;
      const free = i < steps && !near.some((o) => (o.x - x) ** 2 + (o.y - y) ** 2 < o.r * o.r);
      if (free && from < 0) from = i;
      if (!free && from >= 0) { out.push({ ...c, a0: from * d, a1: i * d }); from = -1; }
    }
  }
  return out;
}
