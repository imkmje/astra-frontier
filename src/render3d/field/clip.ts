/**
 * 땅 그물을 줄 하나로 매끈하게 자른다 (외전 아레나의 허공 다리).
 * 점마다 값이 하나 있고(0보다 크면 허공), 0 이 되는 줄을 따라 세모를 나눈다. 세모째로 남기거나 빼면 끝이 톱니처럼 들쭉날쭉하고 그 토막이 벽 앞으로 비어져 나온다.
 */
import * as THREE from 'three';

export interface Cut {
  /** 남은 세모 (새 점의 번호는 count 부터) */ index: number[];
  /** 새 점: 두 점 a·b 사이 t 자리 */ added: Array<[number, number, number]>;
  /** 잘린 둘레: 점 번호를 차례로 이은 닫힌 고리들 */ loops: number[][];
}

/** 격자의 세모 차례. PlaneGeometry 와 같다 */
export function gridIndex(nx: number, nz: number): number[] {
  const out: number[] = [];
  for (let z = 0; z < nz - 1; z++) for (let x = 0; x < nx - 1; x++) { const a = z * nx + x, b = a + nx, c = b + 1, d = a + 1; out.push(a, b, d, b, c, d); }
  return out;
}

export function cutMesh(index: ArrayLike<number>, field: Float32Array): Cut {
  const n = field.length, out: number[] = [], added: Cut['added'] = [], seen = new Map<number, number>(), next = new Map<number, number>();
  const mid = (a: number, b: number): number => { const lo = Math.min(a, b), hi = Math.max(a, b), key = lo * n + hi; let v = seen.get(key); if (v === undefined) { v = n + added.length; added.push([lo, hi, field[lo] / (field[lo] - field[hi])]); seen.set(key, v); } return v; };
  for (let i = 0; i < index.length; i += 3) {
    const T = [index[i], index[i + 1], index[i + 2]], dry = T.map((v) => field[v] <= 0), k = dry.filter(Boolean).length;
    if (!k) continue; if (k === 3) { out.push(...T); continue; }
    const P: number[] = []; let leave = -1, enter = -1; // 땅에서 허공으로 나가는 점, 다시 들어오는 점
    for (let j = 0; j < 3; j++) { const a = T[j], b = T[(j + 1) % 3]; if (dry[j]) P.push(a); if (dry[j] !== dry[(j + 1) % 3]) { const m = mid(a, b); P.push(m); if (dry[j]) leave = m; else enter = m; } }
    for (let j = 1; j + 1 < P.length; j++) out.push(P[0], P[j], P[j + 1]);
    next.set(leave, enter);
  }
  const loops: number[][] = [];
  while (next.size) { const first = next.keys().next().value as number, l: number[] = []; for (let v: number | undefined = first; v !== undefined && next.has(v);) { l.push(v); const w: number = next.get(v)!; next.delete(v); v = w; } if (l.length > 2) loops.push(l); }
  return { index: out, added, loops };
}

/** 그물을 잘라, 딸린 값(자리·방향·무늬 자리·재질 비율)까지 새 점에 이어 준다 */
export function clipGeometry(g: THREE.BufferGeometry, field: Float32Array): void {
  const c = cutMesh(g.index!.array, field), n = field.length;
  for (const k of Object.keys(g.attributes)) {
    const a = g.attributes[k] as THREE.BufferAttribute, s = a.itemSize, v = new Float32Array((n + c.added.length) * s); v.set(a.array as Float32Array);
    c.added.forEach(([p, q, t], i) => { for (let j = 0; j < s; j++) v[(n + i) * s + j] = v[p * s + j] * (1 - t) + v[q * s + j] * t; });
    g.setAttribute(k, new THREE.BufferAttribute(v, s));
  }
  g.setIndex(c.index);
}
