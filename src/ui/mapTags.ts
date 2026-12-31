/**
 * 작전 지도 이름표 자리 정하기 (6.0.2).
 * 전에는 늘 지점 바로 아래 가운데에 두어, 가장자리 지점의 이름이 지도 밖으로 잘리고 가까운 지점끼리 이름이 겹쳤다.
 * 아래 → 위 → 오른쪽 → 왼쪽 순서로 자리를 보고, 다른 이름표·순서 번호·기호와 가장 덜 겹치는 곳을 고른다. 어디든 지도 안에 머문다.
 */
import type { MapPointDef } from '../engine/types';

export interface Box { x: number; y: number; w: number; h: number }
export interface PlacedTag extends Box { id: string; text: string }

export const tagWidth = (text: string, s: number) => text.length * s * 1.25 + s * 1.2;
export const pointR = (p: MapPointDef, s: number) => Math.max(p.radius, s * 1.4);

/** 지도에 기호가 그려지는 지점만 이름을 단다 (이야기용으로 숨긴 지점은 빼고, 적 출현지는 화살만) */
const TAGGED = new Set(['playerBase', 'relay', 'etherNode', 'alloyNode', 'core', 'relic']);
export const hasTag = (p: MapPointDef) => !!p.label && TAGGED.has(p.kind);

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** reserve: 지도 위에 얹은 작전 이름처럼 이름표가 피해야 할 곳 */
export function placeTags(points: readonly MapPointDef[], numbered: ReadonlySet<string>, W: number, H: number, reserve: Box[] = []): PlacedTag[] {
  const s = W / 60, h = s * 2.1, edge = s * 0.6;
  const shown = points.filter(hasTag);
  // 순서 번호와 기호는 이미 자리가 정해져 있다
  const badges = points.filter((p) => numbered.has(p.id)).map((p) => { const R = s * 1.6; return { x: p.pos.x - R, y: p.pos.y - pointR(p, s) - s * 1.5 - R, w: R * 2, h: R * 2 }; });
  const icons = shown.map((p) => { const R = Math.min(pointR(p, s), s * 2.2); return { x: p.pos.x - R, y: p.pos.y - R, w: R * 2, h: R * 2 }; });
  const spots = (p: MapPointDef): Box[] => {
    const w = tagWidth(p.label!, s), r = pointR(p, s), { x, y } = p.pos;
    const top = numbered.has(p.id) ? y - r - s * 4.3 : y - r - s * 1.9;
    const at = (cx: number, cy: number): Box => ({ x: Math.min(Math.max(cx - w / 2, edge), W - w - edge), y: Math.min(Math.max(cy - h / 2, edge), H - h - edge), w, h });
    return [at(x, y + r + s * 1.8), at(x, top), at(x + r + s * 0.6 + w / 2, y), at(x - r - s * 0.6 - w / 2, y), at(x + w * 0.45, y + r + s * 1.8), at(x - w * 0.45, y + r + s * 1.8), at(x + w * 0.45, top), at(x - w * 0.45, top)];
  };
  const all = shown.map(spots);
  const pick = shown.map(() => 0);
  const cost = (i: number, k: number) => {
    const b = all[i][k];
    let c = k * h * h * 0.02;
    for (const o of badges) c += overlap(b, o) * 3;
    for (const o of icons) c += overlap(b, o) * 4;
    for (const o of reserve) c += overlap(b, o) * 3;
    for (let j = 0; j < shown.length; j++) if (j !== i) c += overlap(b, all[j][pick[j]]) * 4;
    return c;
  };
  // 한 번에 하나씩 더 나은 자리로 옮기기를 되풀이한다 (지점이 스무 곳 남짓이라 금방 끝난다)
  for (let round = 0; round < 8; round++) {
    let moved = false;
    for (let i = 0; i < shown.length; i++) {
      let best = pick[i], low = cost(i, best);
      for (let k = 0; k < all[i].length; k++) { const c = cost(i, k); if (c < low - 1e-6) { low = c; best = k; } }
      if (best !== pick[i]) { pick[i] = best; moved = true; }
    }
    if (!moved) break;
  }
  return shown.map((p, i) => ({ ...all[i][pick[i]], id: p.id, text: p.label! }));
}
