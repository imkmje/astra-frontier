/**
 * 영웅 대장간. 갑옷판을 몸 표면에서 떠낸다:
 *  1) 뼈 하나를 축으로 몸 둘레를 재어 (둘레 자리 s, 축 자리 l) → 겉넓이 지도를 만들고
 *  2) 그 위에 판의 윤곽을 2차원 도형으로 그린 뒤
 *  3) 윤곽·테두리·이음 홈의 선을 따라 면을 정확히 잘라, 모서리를 깎은 두께 있는 판으로 세운다.
 * 판·투구·칼은 뼈에 단단히 붙고(rigid), 속옷은 살갗을 따라 휜다. 마지막에 재질별로 묶어 한 벌로 합친다.
 * 길이는 모두 미터(키 1.83 기준), 앞은 +z, 위는 +y, 영웅의 왼쪽이 +x.
 */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { nextBone, type Figure } from './rig';
import { weld } from './weld';

export type P2 = [number, number];
type P3 = [number, number, number];
const v3 = (p: P3 | THREE.Vector3) => (Array.isArray(p) ? new THREE.Vector3(...p) : p.clone());
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ramp = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ───────────── 윤곽 ───────────── */
/** 점들을 부드럽게 잇는다 (닫힌 곡선) */
export const curve = (p: P2[], n = 48): P2[] => new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.5).getPoints(n).slice(0, -1).map((v): P2 => [v.x, v.y]);
/** 오른쪽 절반만 적으면 왼쪽을 뒤집어 붙인다 (s ≥ 0 쪽, 아래에서 위로 또는 위에서 아래로) */
export const sym = (p: P2[]): P2[] => [...p, ...p.filter(([x]) => Math.abs(x) > 1e-4).map(([x, y]): P2 => [-x, y]).reverse()];
/** 도형 안쪽이 +, 바깥이 − 인 거리 */
function inside(poly: P2[], x: number, y: number): number {
  let d = Infinity, w = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)), dx = x - ax - ex * t, dy = y - ay - ey * t;
    d = Math.min(d, dx * dx + dy * dy); if ((ay > y) !== (by > y) && x < ex * (y - ay) / (by - ay) + ax) w = !w;
  }
  return (w ? 1 : -1) * Math.sqrt(d);
}
/** 이은 선까지의 거리 */
function near(line: P2[], x: number, y: number): number {
  let d = Infinity;
  for (let i = 1; i < line.length; i++) { const [ax, ay] = line[i - 1], [bx, by] = line[i], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)); d = Math.min(d, Math.hypot(x - ax - ex * t, y - ay - ey * t)); }
  return d;
}

/* ───────────── 축과 둘레 ───────────── */
export interface Axis { a: THREE.Vector3; y: THREE.Vector3; x: THREE.Vector3; z: THREE.Vector3; len: number; /** (각도, 축 자리) → 반지름 */ rad(th: number, l: number): number; mean: number; weigh(l: number): Array<[number, number]> }

export interface Groove { line: P2[]; /** 반폭 */ w: number; /** 깊이 */ d: number; mat?: THREE.Material; both?: boolean }
export interface Plate {
  on: Axis; out: P2[]; mat: THREE.Material;
  th?: number; gap?: number; bev?: number;
  /** 테두리 띠: 폭과 더 솟은 높이 */
  trim?: { /** 이 높이 위로는 테를 두르지 않는다 */ upTo?: number; w: number; h?: number; mat: THREE.Material };
  grooves?: Groove[]; bulge?: (s: number, l: number, f: number) => number;
  /** 단단히 붙일 뼈 (없으면 축의 뼈들을 따라 휜다) */
  bone?: string; cell?: number; crease?: number;
}
interface Item { geo: THREE.BufferGeometry; mat: THREE.Material }

export class Forge {
  private items: Item[] = [];
  /** 화질: 1 보통, 작을수록 성글다 */
  constructor(public fig: Figure, private fine = 1) {}

  /** 뼈 a 에서 b(없으면 다음 뼈)까지를 축으로 삼는다. of: 둘레를 잴 살갗의 뼈들 */
  limb(a: string, b?: string, of?: string[], ext: P2 = [0, 0]): Axis {
    const A = this.fig.at(a), B = this.fig.at(b ?? nextBone(a)!), d = B.clone().sub(A), L = d.length(); d.normalize();
    return this.axis(A.addScaledVector(d, -ext[0]), B.addScaledVector(d, ext[1]), of ?? [a], [[a, 0]], L);
  }
  /** 두 점 사이의 축. along: 축을 따라 따라갈 뼈와 그 자리(축 위 m) */
  axis(a: P3 | THREE.Vector3, b: P3 | THREE.Vector3, of: string[], along: Array<[string, number]>, _l = 0): Axis {
    const A = v3(a), y = v3(b).sub(A), len = y.length(); y.normalize();
    const f = Math.abs(y.z) > 0.8 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1), z = f.addScaledVector(y, -f.dot(y)).normalize(), x = new THREE.Vector3().crossVectors(y, z);
    const NT = 32, NL = Math.max(4, Math.round(len / 0.022)), R = new Float32Array(NT * NL), W = new Float32Array(NT * NL), ids = new Set(of.map((n) => this.fig.id(n))), v = new THREE.Vector3();
    for (const g of this.fig.skin) for (let i = 0; i < g.pos.length / 3; i++) {
      let w = 0; for (let c = 0; c < 4; c++) if (ids.has(g.si[i * 4 + c])) w += g.sw[i * 4 + c]; if (w < 128) continue;
      v.fromArray(g.pos, i * 3).sub(A); const l = v.dot(y), px = v.dot(x), pz = v.dot(z), r = Math.hypot(px, pz), u = l / len * (NL - 1), t = Math.atan2(px, pz) / (Math.PI * 2) * NT;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const j = Math.round(u) + dj, ii = Math.round(t) + di; if (j < 0 || j >= NL) continue; const o = j * NT + ((ii % NT) + NT) % NT, q = Math.exp(-((ii - t) ** 2 + (j - u) ** 2) * 1.4) * (r * 30) ** 2; R[o] += r * q; W[o] += q; }
    }
    // 빈 칸은 이웃에서 번져 채우고 살짝 고르게
    for (let i = 0; i < R.length; i++) if (W[i] > 1e-6) R[i] /= W[i];
    for (let k = 0; k < 60 && W.some((w) => w <= 1e-6); k++) { const R2 = R.slice(), W2 = W.slice(); for (let j = 0; j < NL; j++) for (let i = 0; i < NT; i++) { const o = j * NT + i; if (W[o] > 1e-6) continue; let s = 0, n = 0; for (const [q, e] of [[j * NT + (i + 1) % NT, 1], [j * NT + (i + NT - 1) % NT, 1], [(j - 1) * NT + i, j > 0 ? 1 : 0], [(j + 1) * NT + i, j < NL - 1 ? 1 : 0]]) if (e && W[q] > 1e-6) { s += R[q]; n++; } if (n) { R2[o] = s / n; W2[o] = 1; } } R.set(R2); W.set(W2); }
    for (let k = 0; k < 2; k++) { const q = R.slice(); for (let j = 0; j < NL; j++) for (let i = 0; i < NT; i++) R[j * NT + i] = (q[j * NT + i] * 2 + q[j * NT + (i + 1) % NT] + q[j * NT + (i + NT - 1) % NT] + q[Math.max(0, j - 1) * NT + i] + q[Math.min(NL - 1, j + 1) * NT + i]) / 6; }
    const cub = (a0: number, a1: number, a2: number, a3: number, t: number) => a1 + 0.5 * t * (a2 - a0 + t * (2 * a0 - 5 * a1 + 4 * a2 - a3 + t * (3 * (a1 - a2) + a3 - a0)));
    const rad = (th: number, l: number) => { const t = th / (Math.PI * 2) * NT, i = Math.floor(t), u = clamp(l / len, 0, 1) * (NL - 1), j = Math.floor(u), row = (q: number) => { const o = clamp(q, 0, NL - 1) * NT, g = (n: number) => R[o + ((n % NT) + NT) % NT]; return cub(g(i - 1), g(i), g(i + 1), g(i + 2), t - i); }; return cub(row(j - 1), row(j), row(j + 1), row(j + 2), u - j); };
    let mean = 0; for (const r of R) mean += r / R.length;
    const ks = along.map(([n, l]): P2 => [this.fig.id(n), l]);
    return { a: A, y, x, z, len, rad, mean, weigh: (l) => { let i = 0; while (i < ks.length - 1 && l > ks[i + 1][1]) i++; if (i === ks.length - 1 || l <= ks[0][1]) return [[ks[l <= ks[0][1] ? 0 : i][0], 1]]; const t = ramp(0.25, 0.75, (l - ks[i][1]) / (ks[i + 1][1] - ks[i][1])); return [[ks[i][0], 1 - t], [ks[i + 1][0], t]]; } };
  }
  /** 몸이 아니라 정한 반지름으로 도는 축 (투구처럼) */
  shell(a: P3 | THREE.Vector3, b: P3 | THREE.Vector3, bone: string, rad: (th: number, l: number) => number, mean: number): Axis {
    const A = v3(a), y = v3(b).sub(A), len = y.length(); y.normalize(); const f = Math.abs(y.z) > 0.8 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1), z = f.addScaledVector(y, -f.dot(y)).normalize();
    const id = this.fig.id(bone); return { a: A, y, x: new THREE.Vector3().crossVectors(y, z), z, len, rad, mean, weigh: () => [[id, 1]] };
  }

  /** 축의 꼭대기를 둥글게 덮는다. 판은 꼭대기에서 모서리가 죽어 구멍이 남으므로, 높이 from 의 겉면에서 기울기와 면의 방향이 그대로 이어지는 지붕을 얹는다. lift: 축에서 판 겉까지 */
  crown(on: Axis, mat: THREE.Material, bone: string, from: number, lift: number): this {
    const pos: number[] = [], rim: number[] = [], ix: number[] = [], U = 40, V = 8, d = 0.004, q = new THREE.Vector3();
    const edge = Array.from({ length: U + 1 }, (_, i) => { const a = i / U * Math.PI * 2, r = on.rad(a, from), s = d * 2 / Math.max(1e-4, on.rad(a, from - d) - on.rad(a, from + d)), n = Math.hypot(1, s); return { a, s, n, r: r + lift, y: from }; }), top = edge.reduce((w, e) => w + e.y + e.s * e.r * 0.45, 0) / (U + 1);
    // 둘레의 점마다 제 기울기로 떠나 가운데의 한 점에서 편평하게 만난다
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const e = edge[i], k = 1 - j / V, k2 = k * k, H = top - e.y; pos.push(...q.copy(on.a).addScaledVector(on.y, e.y + H * (1 - k2) + (e.s * e.r / 2 - H) * (k2 - k2 * k2)).addScaledVector(on.x, Math.sin(e.a) * e.r * k).addScaledVector(on.z, Math.cos(e.a) * e.r * k).toArray()); if (!j) rim.push(...q.set(0, 0, 0).addScaledVector(on.y, 1 / e.n).addScaledVector(on.x, Math.sin(e.a) * e.s / e.n).addScaledVector(on.z, Math.cos(e.a) * e.s / e.n).toArray()); if (i < U && j < V) { const b = j * (U + 1) + i; ix.push(b, b + 1, b + U + 1, b + 1, b + U + 2, b + U + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i <= U; i++) N.setXYZ(i, rim[i * 3], rim[i * 3 + 1], rim[i * 3 + 2]); for (let j = 1; j <= V; j++) { const b = j * (U + 1), e = b + U; if (j === V) { for (let i = b; i <= e; i++) N.setXYZ(i, on.y.x, on.y.y, on.y.z); } else { q.set(N.getX(b) + N.getX(e), N.getY(b) + N.getY(e), N.getZ(b) + N.getZ(e)).normalize(); N.setXYZ(b, q.x, q.y, q.z); N.setXYZ(e, q.x, q.y, q.z); } }
    return this.part(g.toNonIndexed(), mat, bone);
  }

  /** 판 하나 */
  plate(o: Plate): this {
    const { on } = o, th = o.th ?? 0.012, bev = o.bev ?? Math.min(0.006, th * 0.6), gap = o.gap ?? 0.004, tw = o.trim?.w ?? 0, G = o.grooves ?? [];
    const xs = o.out.map((p) => p[0]), ys = o.out.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cell = (o.cell ?? 0.026) * 1.2 / this.fine;
    const nx = Math.max(3, Math.ceil((x1 - x0) / cell)), ny = Math.max(3, Math.ceil((y1 - y0) / cell));
    let tri: P2[][] = []; const N = Array.from({ length: (nx + 1) * (ny + 1) }, (_, k): P2 => [x0 + (x1 - x0) * (k % (nx + 1)) / nx, y0 + (y1 - y0) * Math.floor(k / (nx + 1)) / ny]), g = (i: number, j: number): P2 => N[j * (nx + 1) + i];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = g(i, j), b = g(i + 1, j), c = g(i + 1, j + 1), d = g(i, j + 1); if ((i + j) % 2) tri.push([a, b, c], [a, c, d]); else tri.push([a, b, d], [b, c, d]); }
    const F = memo((p) => inside(o.out, p[0], p[1]));
    tri = cut(tri, F, 0, true); tri = cut(tri, F, bev); if (tw) { tri = cut(tri, F, tw); tri = cut(tri, F, tw + bev * 0.8); }
    for (const q of G) {
      const both: P2[][] = q.both ? [q.line, q.line.map(([x, y]): P2 => [-x, y])] : [q.line], D = memo((p) => Math.min(...both.map((l) => near(l, p[0], p[1]))));
      // 홈이 세모보다 가늘면 놓치므로 먼저 홈의 가운데 선을 따라 자른다
      for (const l of both) for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1], [bx, by] = l[i], L = Math.hypot(bx - ax, by - ay) || 1, nx1 = -(by - ay) / L, ny1 = (bx - ax) / L, K = memo((p) => (p[0] - ax) * nx1 + (p[1] - ay) * ny1), part = [l[i - 1], l[i]], hot: P2[][] = [], cold: P2[][] = []; for (const t of tri) (t.some((p) => near(part, p[0], p[1]) < cell * 1.5) ? hot : cold).push(t); tri = cold.concat(cut(hot, K, 0)); }
      tri = cut(tri, D, q.w + bev * 0.8); tri = cut(tri, D, q.w);
    }
    const pos: number[] = [], col: number[] = [], lab: number[] = [], base: number[] = [];
    const put = (p: P2) => {
      const [s, l] = p, f = F(p), t = s / on.mean; let h = th * ramp(-bev * 0.4, bev, f), c = 0.42 + 0.58 * ramp(0, 0.03, f);
      if (tw && l < (o.trim!.upTo ?? 9)) { const k = 1 - ramp(tw, tw + bev * 0.8, f); h += (o.trim!.h ?? 0.004) * k * ramp(0, bev, f); if (k < 1) c *= 0.55 + 0.45 * ramp(tw, tw + 0.02, f); }
      for (const q of G) { const d = Math.min(near(q.line, s, l), q.both ? near(q.line, -s, l) : Infinity), k = 1 - ramp(q.w, q.w + bev * 0.8, d); h -= q.d * k * ramp(0, bev, f); if (!q.mat) c *= 1 - 0.6 * k; }
      h += (o.bulge?.(s, l, f) ?? 0) * ramp(-0.002, 0.014, f);
      const r = on.rad(t, l) + gap + h, v = on.a.clone().addScaledVector(on.y, l).addScaledVector(on.x, Math.sin(t) * r).addScaledVector(on.z, Math.cos(t) * r);
      pos.push(v.x, v.y, v.z); col.push(c, c, c); base.push(l);
    };
    const seenAt = new Map<P2, number>(), put1 = (p: P2) => { const k = seenAt.get(p); if (k === undefined) { seenAt.set(p, base.length); put(p); return; } for (let i = 0; i < 3; i++) { pos.push(pos[k * 3 + i]); col.push(col[k * 3 + i]); } base.push(base[k]); };
    for (const t of tri) {
      const c: P2 = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3]; let k = tw && c[1] < (o.trim!.upTo ?? 9) && F(c) < tw + bev * 0.4 ? 1 : 0;
      G.forEach((q, i) => { if (q.mat && Math.min(near(q.line, c[0], c[1]), q.both ? near(q.line, -c[0], c[1]) : Infinity) < q.w) k = 2 + i; });
      for (const p of t) put1(p); lab.push(k);
    }
    const mats = [o.mat, o.trim?.mat ?? o.mat, ...G.map((q) => q.mat ?? o.mat)], rigid = o.bone ? this.fig.id(o.bone) : -1;
    mats.forEach((mat, k) => {
      const P: number[] = [], C: number[] = [], L: number[] = []; lab.forEach((b, i) => { if (b === k) for (let j = i * 3; j < i * 3 + 3; j++) { P.push(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]); C.push(col[j * 3], col[j * 3 + 1], col[j * 3 + 2]); L.push(base[j]); } });
      if (!P.length) return;
      let q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); q = crease(q, o.crease ?? 0.62);
      this.add(q, mat, rigid >= 0 ? () => [[rigid, 1]] : (i) => on.weigh(L[i]));
    });
    return this;
  }

  /** 단단한 부품을 뼈에 단다. 자리는 처음 자세의 전체 좌표(기본) 또는 뼈 위치 기준(at: 'bone') */
  part(geo: THREE.BufferGeometry, mat: THREE.Material, bone: string, m?: THREE.Matrix4 | P3, shade = 1): this {
    let q = geo.index ? geo.toNonIndexed() : geo.clone(); const id = this.fig.id(bone);
    for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k);
    if (!q.attributes.normal) q = toCreasedNormals(q, 0.5);
    if (Array.isArray(m)) q.translate(...m); else if (m) q.applyMatrix4(m);
    if (!q.attributes.color) q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(shade), 3));
    this.add(q, mat, () => [[id, 1]]); return this;
  }
  /** 몸 살갗을 그대로 한 겹 (속옷). grow: 부풀리기, keep: 남길 뼈 */
  suit(mat: THREE.Material, joint: THREE.Material = mat, grow = 0, keep?: (bone: string, p: THREE.Vector3) => boolean): this {
    this.fig.skin.forEach((g, k) => {
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(g.pos.slice(), 3)); let ix: ArrayLike<number> = g.ix;
      if (keep) { const p = new THREE.Vector3(), out: number[] = []; for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].every((c) => { const j = ix[i + c]; return keep(this.fig.names[g.si[j * 4]], p.fromArray(g.pos, j * 3)); })) out.push(ix[i], ix[i + 1], ix[i + 2]); ix = out; }
      if (!ix.length) return;
      q.setIndex(Array.from(ix)); q.computeVertexNormals();
      if (grow) { const p = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * grow, p.getY(i) + n.getY(i) * grow, p.getZ(i) + n.getZ(i) * grow); }
      q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.pos.length).fill(k ? 0.6 : 0.85), 3));
      const S = new Uint8Array(g.si), W = new Uint8Array(g.sw), f = q.toNonIndexed(), back = Array.from(ix);
      this.add(f, k ? joint : mat, (i) => { const j = back[i], l: Array<[number, number]> = []; for (let c = 0; c < 4; c++) if (W[j * 4 + c]) l.push([S[j * 4 + c], W[j * 4 + c] / 255]); return l; });
    });
    return this;
  }

  private add(q: THREE.BufferGeometry, mat: THREE.Material, weigh: (i: number) => Array<[number, number]>): void {
    const n = q.attributes.position.count, I = new Uint8Array(n * 4), W = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) weigh(i).slice(0, 4).forEach(([b, w], c) => { I[i * 4 + c] = b; W[i * 4 + c] = Math.round(w * 255); });
    q.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); q.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); this.items.push({ geo: q, mat });
  }
  /** l 쪽에 만든 것을 r 쪽에도: 지금까지 표시한 자리 뒤의 조각을 뒤집어 더한다 */
  mark(): number { return this.items.length; }
  mirror(from: number): this {
    const flip = this.fig.names.map((n) => (/_l$/.test(n) ? this.fig.id(n.replace(/_l$/, '_r')) : /_r$/.test(n) ? this.fig.id(n.replace(/_r$/, '_l')) : this.fig.id(n)));
    for (const { geo, mat } of this.items.slice(from)) {
      const q = geo.clone(), n = q.attributes.position.count;
      for (const k of ['position', 'normal']) { const a = q.attributes[k]; for (let i = 0; i < n; i++) a.setX(i, -a.getX(i)); }
      const s = q.attributes.skinIndex.array; for (let i = 0; i < s.length; i++) s[i] = flip[s[i]];
      for (const a of Object.values(q.attributes)) { const A = (a as THREE.BufferAttribute).array, z = (a as THREE.BufferAttribute).itemSize; for (let i = 0; i < n; i += 3) for (let c = 0; c < z; c++) { const t = A[(i + 1) * z + c]; A[(i + 1) * z + c] = A[(i + 2) * z + c]; A[(i + 2) * z + c] = t; } }
      this.items.push({ geo: q, mat });
    }
    return this;
  }
  /** 한 벌로 합친다: 재질마다 한 묶음 */
  done(): { geo: THREE.BufferGeometry; mats: THREE.Material[]; tris: number } {
    const by = new Map<THREE.Material, THREE.BufferGeometry[]>(); for (const { geo, mat } of this.items) { const l = by.get(mat); if (l) l.push(geo); else by.set(mat, [geo]); }
    const mats = [...by.keys()], geo = mergeGeometries([...by.values()].map((l) => { const q = mergeGeometries(l)!; q.setAttribute('bindPos', q.attributes.position.clone()); return weld(q); }), true)!;
    this.items = []; geo.computeBoundingSphere(); return { geo, mats, tris: geo.index!.count / 3 };
  }
}
/** toCreasedNormals 는 색을 버리지 않지만 면마다 펼친 형상을 바라므로 그대로 쓴다 */
const crease = (q: THREE.BufferGeometry, a: number): THREE.BufferGeometry => toCreasedNormals(q, a);

const memo = (f: (p: P2) => number) => { const m = new Map<P2, number>(); return (p: P2) => { let v = m.get(p); if (v === undefined) m.set(p, v = f(p)); return v; }; };
/** 세모들을 함수 값이 iso 인 선에서 자른다. drop: 아래쪽은 버린다 */
function cut(tri: P2[][], F: (p: P2) => number, iso: number, drop = false): P2[][] {
  const out: P2[][] = [], E = 1e-5, mid = new Map<P2, Map<P2, P2>>();
  // 이웃한 세모가 같은 변을 자르면 같은 점을 나눠 쓴다
  const split = (p: P2, q: P2, fp: number, fq: number): P2 => {
    const old = mid.get(p)?.get(q) ?? mid.get(q)?.get(p); if (old) return old; let a = 0, b = 1, k = fp / (fp - fq), m: P2 = p;
    for (let n = 0; n < 5; n++) { m = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; const v = F(m) - iso; if (Math.abs(v) < 2e-5) break; if (v * fp > 0) a = k; else b = k; k = (a + b) / 2; }
    if (!mid.has(p)) mid.set(p, new Map()); mid.get(p)!.set(q, m); return m;
  };
  for (const t of tri) {
    const f = t.map((p) => { const v = F(p) - iso; return Math.abs(v) < E ? 0 : v; }), up = f.some((x) => x > 0), dn = f.some((x) => x < 0);
    if (!dn) { out.push(t); continue; } if (!up) { if (!drop) out.push(t); continue; }
    const A: P2[] = [], B: P2[] = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, p = t[i], q = t[j]; if (f[i] >= 0) A.push(p); if (f[i] <= 0) B.push(p);
      if (f[i] * f[j] < 0) { const m = split(p, q, f[i], f[j]); A.push(m); B.push(m); }
    }
    for (const g of drop ? [A] : [A, B]) for (let i = 2; i < g.length; i++) if (Math.abs((g[i - 1][0] - g[0][0]) * (g[i][1] - g[0][1]) - (g[i][0] - g[0][0]) * (g[i - 1][1] - g[0][1])) > 1e-9) out.push([g[0], g[i - 1], g[i]]);
  }
  return out;
}
