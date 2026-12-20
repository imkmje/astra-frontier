/**
 * 방패 만들기 도구 (방패 다시 짓기): 납작한 상자·원판 대신 두께·휜 앞면·깎은 모서리·덧댄 테를 가진 방패.
 * 방패 하나는 '모양'(높이마다 반폭)으로 정한다. 좌우 대칭인 방패(탑형·연(鳶)형·문장형·육각·둥근)를 모두 이것으로 짓는다.
 * 방패 자리 좌표: 앞이 +x, 위가 +y(v), 옆이 z(u). 부품 수·꼭짓점 수는 늘 같다(자세 사이 섞기를 위해).
 */
import * as THREE from 'three';

type V2 = [number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface ShieldForm {
  /** 높이 v 에서의 반폭 (v0~v1) */
  hw: (v: number) => number;
  v0: number; v1: number;
  /** 판 두께 */
  thick: number;
  /** 판 가운데 면이 앞(+x)으로 나온 정도 (u 가로, v 세로) */
  bulge?: (u: number, v: number) => number;
  /** 세로·가로(한쪽) 나눔 수 */
  rows?: number; cols?: number;
}

/** 삼각형마다 바깥 방향 힌트를 받아 감김 방향을 맞추는 작은 꼭짓점 모음 */
class Mesher {
  pos: number[] = []; idx: number[] = [];
  private p(i: number) { return V(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]); }
  v(p: THREE.Vector3): number { this.pos.push(p.x, p.y, p.z); return this.pos.length / 3 - 1; }
  tri(a: number, b: number, c: number, hint: THREE.Vector3): void {
    const A = this.p(a), n = this.p(b).sub(A).cross(this.p(c).sub(A));
    if (n.lengthSq() < 1e-14) return;
    if (n.dot(hint) < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  quad(a: number, b: number, c: number, d: number, hint: THREE.Vector3): void { this.tri(a, b, c, hint); this.tri(a, c, d, hint); }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setIndex(this.idx); g.computeVertexNormals();
    return g;
  }
}

const bulgeOf = (f: ShieldForm, u: number, v: number) => (f.bulge ? f.bulge(u, v) : 0);
/** 앞면 위의 점 (lift 만큼 면에서 띄움) */
export function frontPoint(f: ShieldForm, u: number, v: number, lift = 0): THREE.Vector3 {
  return V(bulgeOf(f, u, v) + f.thick / 2 + lift, v, u);
}
/** 앞면의 바깥 방향 */
export function frontNormal(f: ShieldForm, u: number, v: number): THREE.Vector3 {
  const e = 0.01, du = (bulgeOf(f, u + e, v) - bulgeOf(f, u - e, v)) / (2 * e), dv = (bulgeOf(f, u, v + e) - bulgeOf(f, u, v - e)) / (2 * e);
  return V(1, -dv, -du).normalize();
}
/** 부품을 앞면 (u, v) 자리에 붙인다: 부품의 +x 가 면 바깥을 향한다 */
export function onFront(f: ShieldForm, o: THREE.Object3D, u: number, v: number, lift = 0, spin = 0): THREE.Object3D {
  o.position.copy(frontPoint(f, u, v, lift));
  o.quaternion.setFromUnitVectors(V(1, 0, 0), frontNormal(f, u, v));
  if (spin) o.rotateX(spin);
  return o;
}

/** 격자 (i 행, j 열) → (u, v). inset 만큼 안으로 줄인 둘레 */
function gridUV(f: ShieldForm, i: number, j: number, inset: number): V2 {
  const R = f.rows ?? 10, C = f.cols ?? 5;
  const tip0 = f.hw(f.v0) < 0.02, tip1 = f.hw(f.v1) < 0.02;
  const a = f.v0 + inset * (tip0 ? 1.6 : 1), b = f.v1 - inset * (tip1 ? 1.6 : 1);
  const v = a + (b - a) * (i / R);
  return [Math.max(0, f.hw(v) - inset) * (j / C), v];
}
/** 둘레를 반시계로 도는 격자 번호 (오른쪽 아래 → 위 → 왼쪽 → 아래) */
function loopIJ(f: ShieldForm): V2[] {
  const R = f.rows ?? 10, C = f.cols ?? 5, out: V2[] = [];
  for (let i = 0; i <= R; i++) out.push([i, C]);
  for (let j = C - 1; j >= -C; j--) out.push([R, j]);
  for (let i = R - 1; i >= 0; i--) out.push([i, -C]);
  for (let j = -C + 1; j <= C - 1; j++) out.push([0, j]);
  return out;
}
/** 둘레 점들 (겹치는 점 뺌) + 안쪽 방향 */
function outline(f: ShieldForm, inset = 0): Array<{ p: V2; n: V2 }> {
  const pts: V2[] = [];
  for (const [i, j] of loopIJ(f)) {
    const p = gridUV(f, i, j, inset), q = pts[pts.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4) pts.push(p);
  }
  if (pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-4) pts.pop();
  const N = pts.length;
  return pts.map((p, k) => {
    const a = pts[(k - 1 + N) % N], b = pts[(k + 1) % N];
    const t1 = [p[0] - a[0], p[1] - a[1]], t2 = [b[0] - p[0], b[1] - p[1]];
    const l1 = Math.hypot(t1[0], t1[1]) || 1, l2 = Math.hypot(t2[0], t2[1]) || 1;
    const n1: V2 = [-t1[1] / l1, t1[0] / l1], n2: V2 = [-t2[1] / l2, t2[0] / l2];
    let n: V2 = [n1[0] + n2[0], n1[1] + n2[1]]; const ln = Math.hypot(n[0], n[1]) || 1; n = [n[0] / ln, n[1] / ln];
    const miter = Math.min(2, 1 / Math.max(0.5, n[0] * n1[0] + n[1] * n1[1]));
    return { p, n: [n[0] * miter, n[1] * miter] as V2 };
  });
}

/** 방패 판: 휜 앞면 + 깎은 앞 모서리 + 옆면 + 뒷면 */
export function shieldBody(f: ShieldForm, bevel = 0.025): THREE.BufferGeometry {
  const M = new Mesher(), R = f.rows ?? 10, C = f.cols ?? 5, t = f.thick / 2;
  const X = (u: number, v: number) => bulgeOf(f, u, v);
  // 앞면·뒷면 격자
  for (const [side, inset, dx] of [[1, bevel, t], [-1, 0, -t]] as const) {
    const id: number[][] = [];
    for (let i = 0; i <= R; i++) { id.push([]); for (let j = -C; j <= C; j++) { const [u, v] = gridUV(f, i, j, inset); id[i].push(M.v(V(X(u, v) + dx, v, u))); } }
    for (let i = 0; i < R; i++) for (let j = 0; j < 2 * C; j++) M.quad(id[i][j], id[i][j + 1], id[i + 1][j + 1], id[i + 1][j], V(side, 0, 0));
  }
  // 깎은 모서리(앞 둘레 → 바깥 둘레) · 옆면(바깥 둘레 앞 → 뒤)
  const lp = loopIJ(f);
  const ring = (inset: number, dx: number) => lp.map(([i, j]) => { const [u, v] = gridUV(f, i, j, inset); return V(X(u, v) + dx, v, u); });
  const fIn = ring(bevel, t), fOut = ring(0, t - bevel), bOut = ring(0, -t);
  const out2 = (k: number) => { const a = fOut[(k + lp.length - 1) % lp.length], b = fOut[(k + 1) % lp.length]; const d = b.clone().sub(a); return V(0, -d.z, d.y).normalize(); };
  for (let k = 0; k < lp.length; k++) {
    const k2 = (k + 1) % lp.length, o = out2(k);   // 둘레가 반시계라 접선을 시계로 돌린 쪽이 바깥
    const hintBev = o.clone().add(V(1, 0, 0)), hintSide = o;
    const a = M.v(fIn[k]), b = M.v(fIn[k2]), c = M.v(fOut[k2]), d = M.v(fOut[k]);
    M.quad(a, b, c, d, hintBev);
    const e = M.v(fOut[k]), g2 = M.v(fOut[k2]), h = M.v(bOut[k2]), i2 = M.v(bOut[k]);
    M.quad(e, g2, h, i2, hintSide);
  }
  return M.geo();
}

/**
 * 둘레를 감싸는 테: 뒤 가장자리부터 앞면 위로 솟은 띠 (너비 w, 앞으로 솟은 높이 h).
 * 단면 모서리를 깎아 금속 테처럼 보이게 한다.
 */
export function shieldRim(f: ShieldForm, w: number, h: number, wrap = 0.012): THREE.BufferGeometry {
  const M = new Mesher(), t = f.thick / 2, c = Math.min(w, h) * 0.45;
  const ol = outline(f);
  const X = (u: number, v: number) => bulgeOf(f, u, v);
  // 단면 (d: 안쪽으로 든 거리, s: 0 = 뒷면 기준 / 1 = 앞면 기준, x: 덧붙는 높이)
  const prof: Array<[number, number, number]> = [[w * 0.55, -1, -wrap], [-wrap, -1, -wrap], [-wrap, 1, h - c], [-wrap + c, 1, h], [w - c, 1, h], [w, 1, h - c], [w, 1, -0.004]];
  const at = (k: number, pi: number) => {
    const { p, n } = ol[k], [d, s, x] = prof[pi];
    const u = p[0] + n[0] * d, v = p[1] + n[1] * d;
    return V(X(u, v) + s * t + x, v, u);
  };
  const N = ol.length;
  for (let pi = 0; pi < prof.length - 1; pi++) {
    const a0 = prof[pi], a1 = prof[pi + 1];
    // 단면 선분의 바깥 방향 (d, x 평면): 선분을 시계로 돌림
    const dd = a1[0] - a0[0], dx = (a1[1] - a0[1]) * t + (a1[2] - a0[2]);
    const hd = -dx, hx = dd; // 위로 가는 선분의 왼쪽 = 바깥(d 음수)
    const ids: Array<[number, number]> = [];
    for (let k = 0; k < N; k++) ids.push([M.v(at(k, pi)), M.v(at(k, pi + 1))]);
    for (let k = 0; k < N; k++) {
      const k2 = (k + 1) % N, n = ol[k].n;
      const hint = V(hx, n[1] * hd, n[0] * hd);
      M.quad(ids[k][0], ids[k2][0], ids[k2][1], ids[k][1], hint);
    }
  }
  return M.geo();
}

/** 앞면 위를 따라가는 도드라진 띠 (갈비살·세로 능선·십자 등). pts 는 (u, v) 꺾은선 */
export function frontRib(f: ShieldForm, line: V2[], w: number, h: number, base = 0): THREE.BufferGeometry {
  // 휜 면을 따라가도록 잘게 나눈다
  const pts: V2[] = [line[0]];
  for (let k = 1; k < line.length; k++) {
    const a = line[k - 1], b = line[k], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05));
    for (let i = 1; i <= n; i++) pts.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  }
  const M = new Mesher(), c = Math.min(w / 2, h) * 0.5;
  const prof: V2[] = [[-w / 2, -0.004], [-w / 2 + c * 0.6, h], [w / 2 - c * 0.6, h], [w / 2, -0.004]];
  const rows: number[][] = [];
  const side = (k: number): V2 => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  };
  const P = (k: number, [o, x]: V2) => { const s = side(k), u = pts[k][0] + s[0] * o, v = pts[k][1] + s[1] * o; return frontPoint(f, u, v, x + base); };
  for (let k = 0; k < pts.length; k++) rows.push(prof.map((q) => M.v(P(k, q))));
  for (let k = 0; k < pts.length - 1; k++) for (let q = 0; q < prof.length - 1; q++) {
    const s = side(k), dq = prof[q + 1][0] - prof[q][0], dxq = prof[q + 1][1] - prof[q][1];
    const n = frontNormal(f, pts[k][0], pts[k][1]);
    const hint = n.clone().multiplyScalar(Math.abs(dq) > 1e-6 ? 1 : 0.2).add(V(0, s[1], s[0]).multiplyScalar(dxq > 0 ? -1 : dxq < 0 ? 1 : 0));
    M.quad(rows[k][q], rows[k + 1][q], rows[k + 1][q + 1], rows[k][q + 1], hint);
  }
  // 양 끝 마개
  for (const k of [0, pts.length - 1]) {
    const a = pts[k], b = pts[k === 0 ? 1 : k - 1];
    const hint = V(0, a[1] - b[1], a[0] - b[0]);
    const r = rows[k], cc = M.v(P(k, [0, -0.004]));
    for (let q = 0; q < prof.length - 1; q++) M.tri(r[q], r[q + 1], cc, hint);
  }
  return M.geo();
}

/** 앞면 위에 얹는 작은 덧판: 같은 휨을 따르는 도톰한 판 (모양은 ShieldForm 처럼 반폭으로) */
export function frontPlate(f: ShieldForm, sub: Omit<ShieldForm, 'bulge' | 'thick'> & { thick: number; lift?: number }, bevel = 0.015): THREE.BufferGeometry {
  const lift = sub.lift ?? 0;
  const form: ShieldForm = { ...sub, bulge: (u, v) => bulgeOf(f, u, v) + f.thick / 2 + lift + sub.thick / 2 };
  return shieldBody(form, bevel);
}
