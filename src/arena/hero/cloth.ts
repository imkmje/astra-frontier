/** 천: 망토·치맛자락·깃발. 점들을 실로 이어 중력과 바람, 몸통에 부딪히게 하고, 그 사이를 곡면으로 메워 그린다 */
import * as THREE from 'three';
import { BACK, inkOf } from './shade';

export interface ClothSpec {
  /** 매다는 뼈와 맨 윗줄의 자리(처음 자세 좌표), 아래로 펼쳐질 방향과 길이 */
  bone: string; top: Array<[number, number, number]>; drop: [number, number, number]; len: number; rows?: number;
  /** 아래로 갈수록 퍼지는 배율 */
  flare?: number; look: number;
  /** 뻣뻣함 0~1 · 바람 타는 정도 */
  stiff?: number; wind?: number;
  /** 밑단 모양: 가로 0~1 → 길이 배율 (찢어진 자락) */
  hem?: (u: number) => number;
  /** 세로 주름: [가로로 몇 골, 깊이(m)]. 안 적으면 폭에 맞춰 잡고 뻣뻣할수록 얕게. 깊이 0 이면 민판 */
  pleat?: [number, number];
  /** 접히지 않으려는 힘 [세로, 가로] 0~1: 두 칸 건너 있는 점이 이 배율보다 가까워지지 않게 벌린다. 걸을 때 자락이 뭉치거나 끝이 말리는 옷에만 적는다 */
  crisp?: [number, number];
  /** 앞자락: 이 다리뼈를 따라 덮인다 [뼈, 세기 0~1, 첫 줄 쪽 반이 따라갈 다른 다리뼈]. 다리가 나아가도 자락이 옆으로 미끄러지지 않고 허벅지 위에 얹힌다. 무릎 아래로는 약해져 끝이 처진다 */
  lap?: [string, number, string?];
  /** 팔에도 부딪힌다: 팔의 굵기(m). 어깨에서 옆까지 넓게 두른 망토가 휘두르는 팔에 뚫리지 않게 */
  arms?: number;
  /** 다리에 부딪히는 굵기의 배율: 통 넓은 바지 위에 덮이는 자락에 적는다 */
  legs?: number;
  /** 몸이 돌아설 때 함께 도는 정도 0~1: 몸 앞에 붙는 두꺼운 자락에 적는다. 안 적으면 제자리에 남았다가 끌려오느라, 빨리 돌면 다리가 자락을 뚫는다 */
  cling?: number;
  /** 등 망토: 매단 줄의 가운데보다 이만큼(m) 앞까지만 온다. 뛰다가 멈춰도 자락이 옆구리로 감겨 와 몸 앞에 걸리지 않게 */
  back?: number;
  /** 위에서 밑단으로 물드는 두 빛깔. 재질은 흰색으로 둔다 */
  dye?: [number, number];
}
const UPX = 4, _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
export interface Capsule { a: THREE.Vector3; b: THREE.Vector3; r: number }

/** 천의 길이를 맞추는 셈을 몇 번 되풀이하나. 아주 느린 기기에서만 줄인다 (thrift.ts) */
export const CARE = { turns: 5 };
/** 매다는 점의 차례를 뒤집어 왼쪽 끝에서 시작하게 한다. 가로 자리로 줄 세우면 옆구리를 돌아 뒤로 간 점이 앞의 점 사이에 끼어, 천이 꼬이고 걸을 때 틈이 벌어진다 */
export const fromLeft = (line: Array<[number, number, number]>): Array<[number, number, number]> => (line[0][0] <= line[line.length - 1][0] ? line : line.slice().reverse());
export class Cloth {
  mesh: THREE.Mesh; private C: number; private R: number; private p: Float32Array; private q: Float32Array; private rest: Float32Array; private hor: number[] = []; private ver: number[] = []; private fresh = true; /** 지난 장면에 매단 뼈가 보던 쪽 */ private face = 0;
  private W: number; private H: number; private cut: number[]; private fold: Float32Array | null = null; private k = 1;
  constructor(private s: ClothSpec, mat: THREE.Material) {
    const C = this.C = s.top.length, R = this.R = s.rows ?? 8, n = C * R; this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.rest = new Float32Array(n * 3);
    const d = new THREE.Vector3(...s.drop).normalize(), mid = s.top.reduce((a, t) => a.add(_a.set(...t)), new THREE.Vector3()).multiplyScalar(1 / C);
    this.cut = s.top.map((_, c) => s.hem?.(c / (C - 1)) ?? 1);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const f = r / (R - 1); _a.set(...s.top[c]); const wide = 1 + ((s.flare ?? 1.3) - 1) * f; _b.copy(_a).sub(mid).multiplyScalar(wide).add(mid).addScaledVector(d, s.len * f * this.cut[c]); _b.toArray(this.rest, (r * C + c) * 3); }
    const L = (a: number, b: number) => Math.hypot(this.rest[a * 3] - this.rest[b * 3], this.rest[a * 3 + 1] - this.rest[b * 3 + 1], this.rest[a * 3 + 2] - this.rest[b * 3 + 2]);
    for (let r = 0; r < R; r++) for (let c = 0; c < C - 1; c++) this.hor.push(L(r * C + c, r * C + c + 1)); for (let r = 0; r < R - 1; r++) for (let c = 0; c < C; c++) this.ver.push(L(r * C + c, (r + 1) * C + c));
    const W = this.W = (C - 1) * UPX + 1, H = this.H = (R - 1) * UPX + 1, g = new THREE.BufferGeometry(), N = W * H, col = new Float32Array(N * 3), bind = new Float32Array(N * 3), ix: number[] = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 3, f = 0.62 + 0.38 * Math.min(1, j / 5); col[o] = col[o + 1] = col[o + 2] = f; bind[o] = i / (W - 1) * s.top.length * 0.09; bind[o + 1] = -j / (H - 1) * s.len; bind[o + 2] = 0; if (i < W - 1 && j < H - 1) { const a = j * W + i; ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); } }
    // 주름: 위는 매단 자리에 붙고 아래로 갈수록 깊어진다. 골마다 깊이와 너비를 조금씩 달리해 자로 그은 듯하지 않게
    const wide = this.hor.slice(0, C - 1).reduce((a, b) => a + b, 0), [pn, pd] = s.pleat ?? [Math.max(2, Math.round(wide / 0.085)), Math.min(0.024, 0.008 + wide * 0.035) * Math.min(1, Math.max(0.4, 1.15 - 1.8 * (s.stiff ?? 0.16)))];
    if (pd > 0) { const F = this.fold = new Float32Array(N); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = i / (W - 1), v = j / (H - 1), x = u * pn * Math.PI * 2 + 0.25 * Math.sin(u * 9 + pn), grow = Math.min(1, v / 0.3); F[j * W + i] = pd * grow * grow * (3 - 2 * grow) * (0.7 + 0.3 * v) * (Math.sin(x + 0.9) + 0.28 * Math.sin(x * 2.3 + 1.7)) * (0.72 + 0.28 * Math.sin(u * 5.3 + 2)); } }
    if (s.dye) { const c = new THREE.Color(), e = new THREE.Color(s.dye[1]); for (let j = 0; j < H; j++) { const t = c.set(s.dye[0]).lerp(e, Math.min(1, j / (H - 1) * 1.1)).toArray(); for (let i = 0; i < W * 3; i++) col[j * W * 3 + i] *= t[i % 3]; } }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('bindPos', new THREE.BufferAttribute(bind, 3)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    // 그림자 지도를 그린 때의 점 자리를 적어 둔다. 다음 장면에서는 거기서 그늘을 읽어, 펄럭이는 천에 제 그늘이 한 장면씩 얼룩지지 않는다 (paint.ts 의 SHADE_AT)
    const ink = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aInk', ink);
    this.mesh.onBeforeShadow = () => { (ink.array as Float32Array).set(g.attributes.position.array as Float32Array); ink.needsUpdate = true; this.ink.value = BACK.NONE; this.age = 0; }; this.ink = inkOf(mat).how; // 한 재질을 두 자락이 나눠 쓰기도 한다
  }
  /** 셰이더가 적어 둔 자리를 읽나 (BACK) · 적은 뒤로 몇 장면 */ private ink: { value: number }; private age = 9;
  reset(): void { this.fresh = true; }
  /** lap: 앞자락이 따라갈 다리뼈의 행렬 · m: 매단 뼈가 처음 자세에서 옮겨 간 행렬 (전체 좌표) · scale: 몸 크기 · wind: 바람 · firm 0~1: 몸에 붙여 끌고 간다 (땅속으로 뛰어드는 것처럼 아주 빠를 때) */
  step(m: THREE.Matrix4, scale: number, dt: number, t: number, hit: Capsule[], wind: THREE.Vector3, firm = 0, lap?: THREE.Matrix4, lap2?: THREE.Matrix4): void {
    const { C, R, p, q, rest } = this, n = C * R; this.k = scale;
    _a.fromArray(rest, 0).applyMatrix4(m); if (!this.fresh && Math.hypot(_a.x - p[0], _a.y - p[1], _a.z - p[2]) > 2.2 * scale) this.fresh = true;
    const jumped = this.fresh; if (jumped) { for (let i = 0; i < n; i++) { _a.fromArray(rest, i * 3).applyMatrix4(m); _a.toArray(p, i * 3); _a.toArray(q, i * 3); } this.fresh = false; }
    const face = Math.atan2(m.elements[8], m.elements[10]), spun = Math.atan2(Math.sin(face - this.face), Math.cos(face - this.face)) * (this.s.cling ?? 0); this.face = face;
    if (spun && !jumped) { // 매단 줄의 가운데를 축으로, 점과 그 빠르기를 함께 돌린다
      _a.fromArray(rest, 0).add(_b.fromArray(rest, (C - 1) * 3)).multiplyScalar(0.5); _a.z = 0; _a.applyMatrix4(m); const cs = Math.cos(spun), sn = Math.sin(spun); for (const l of [p, q]) for (let i = C; i < n; i++) { const x = l[i * 3] - _a.x, z = l[i * 3 + 2] - _a.z; l[i * 3] = _a.x + x * cs + z * sn; l[i * 3 + 2] = _a.z + z * cs - x * sn; }
    }
    let fx = 0, fz = 0, edge = 0; if (this.s.back !== undefined) { fx = m.elements[8]; fz = m.elements[10]; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; _a.fromArray(rest, 0).add(_b.fromArray(rest, (C - 1) * 3)).multiplyScalar(0.5).applyMatrix4(m); edge = _a.x * fx + _a.z * fz + this.s.back * scale; }
    const sub = 2, h = Math.min(0.034, dt) / sub, g = -9.8 * scale * 1.5, st = this.s.stiff ?? 0.16, wk = (this.s.wind ?? 1) * scale;
    for (let z = 0; z < sub; z++) {
      for (let c = 0; c < C; c++) { _a.fromArray(rest, c * 3).applyMatrix4(m); for (let i = 0; i < 3; i++) { const o = c * 3 + i, v = _a.getComponent(i); p[o] += (v - p[o]) * (z + 1) / sub; q[o] = p[o]; } }
      for (let i = C; i < n; i++) {
        const o = i * 3, r = Math.floor(i / C), c = i % C, damp = Math.pow(0.025, h), gust = Math.sin(t * 3.1 + c * 0.7 - r * 0.8) * 0.6 + Math.sin(t * 7.3 + c * 1.9 - r * 1.3) * 0.3;
        _b.fromArray(rest, o).applyMatrix4(m); if (lap) { _c.fromArray(rest, o).applyMatrix4(lap); if (lap2) { const u = Math.min(1, Math.max(0, (c / (C - 1) - 0.3) / 0.4)); _c.lerp(_d.fromArray(rest, o).applyMatrix4(lap2), 1 - u); } _b.lerp(_c, this.s.lap![1] * Math.min(1, r / (R - 1) / 0.4, 1.7 - 1.4 * r / (R - 1))); }
        for (let k = 0; k < 3; k++) { const v = (p[o + k] - q[o + k]) * damp; q[o + k] = p[o + k]; p[o + k] += v + ((k === 1 ? g : 0) + wind.getComponent(k) * wk * (1.4 + gust)) * h * h + (_b.getComponent(k) - p[o + k]) * st * (1 - r / R) * h * 14; if (firm > 0) { const e = firm * 0.5, d = (_b.getComponent(k) - p[o + k]) * e; p[o + k] += d; q[o + k] += (p[o + k] - q[o + k]) * e; } }
      }
      for (let it = 0; it < CARE.turns; it++) {
        for (let r = 0; r < R - 1; r++) for (let c = 0; c < C; c++) this.pull(r * C + c, (r + 1) * C + c, this.ver[r * C + c] * scale, r === 0);
        for (let r = 1; r < R; r++) for (let c = 0; c < C - 1; c++) this.pull(r * C + c, r * C + c + 1, this.hor[r * (C - 1) + c] * scale, false);
        if (this.s.crisp) this.press(this.s.crisp[0] * scale, this.s.crisp[1] * scale);
        for (let i = C; i < n; i++) { const o = i * 3; for (const w of hit) { _a.fromArray(p, o); _c.subVectors(w.b, w.a); const u = Math.min(1, Math.max(0, _d.subVectors(_a, w.a).dot(_c) / (_c.lengthSq() || 1))); _d.copy(w.a).addScaledVector(_c, u); _a.sub(_d); const l = _a.length(); if (l < w.r && l > 1e-5) { _a.multiplyScalar(w.r / l).add(_d); _a.toArray(p, o); } } }
        if (this.s.back !== undefined) for (let i = C; i < n; i++) { const o = i * 3, d = p[o] * fx + p[o + 2] * fz - edge; if (d > 0) { p[o] -= d * fx; p[o + 2] -= d * fz; } }
      }
    }
    this.ink.value = jumped || ++this.age > 3 ? BACK.NONE : BACK.CLOTH; // 순간 이동했거나 그림자를 끈 천은 제자리에서 읽는다
    this.draw();
  }
  private pull(a: number, b: number, L: number, pin: boolean): void {
    const p = this.p, i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, k = (d - L) / d; if (!pin && d < L * 0.86) return; // 구겨지는 것은 어느 만큼 놔둔다
    const f = pin ? 0 : 0.5, e = pin ? 1 : 0.5; p[i] += x * k * f; p[i + 1] += y * k * f; p[i + 2] += z * k * f; p[j] -= x * k * e; p[j + 1] -= y * k * e; p[j + 2] -= z * k * e;
  }
  /** 두 칸 건너 있는 점끼리 밀어 벌려 자락을 편다 (세로와 가로) */
  private press(v: number, w: number): void {
    const { C, R, ver, hor } = this;
    for (let r = 0; r < R - 2; r++) for (let c = 0; c < C; c++) this.spread(r * C + c, (r + 2) * C + c, (ver[r * C + c] + ver[(r + 1) * C + c]) * v, r === 0);
    if (w > 0) for (let r = 1; r < R; r++) for (let c = 0; c < C - 2; c++) this.spread(r * C + c, r * C + c + 2, (hor[r * (C - 1) + c] + hor[r * (C - 1) + c + 1]) * w, false);
  }
  private spread(a: number, b: number, L: number, pin: boolean): void {
    const p = this.p, i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6; if (d >= L) return;
    const k = (d - L) / d * 0.5, f = pin ? 0 : 0.5, e = pin ? 1 : 0.5; p[i] += x * k * f; p[i + 1] += y * k * f; p[i + 2] += z * k * f; p[j] -= x * k * e; p[j + 1] -= y * k * e; p[j + 2] -= z * k * e;
  }
  /** 성근 점 사이를 부드러운 곡면으로 */
  private draw(): void {
    const { C, R, W, H, p } = this, P = this.mesh.geometry.attributes.position as THREE.BufferAttribute, N = this.mesh.geometry.attributes.normal as THREE.BufferAttribute, A = P.array as Float32Array, B = N.array as Float32Array;
    const w = CUB, row = ROW.length < C * 3 * H ? (ROW = new Float32Array(C * 3 * H)) : ROW, cl = (x: number, m: number) => (x < 0 ? 0 : x > m ? m : x);
    for (let j = 0; j < H; j++) { const r = Math.min(R - 2, Math.floor(j / UPX)), f = w[j - r * UPX]; for (let c = 0; c < C; c++) for (let k = 0; k < 3; k++) { let v = 0; for (let e = 0; e < 4; e++) v += f[e] * p[(cl(r - 1 + e, R - 1) * C + c) * 3 + k]; row[(j * C + c) * 3 + k] = v; } }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const c = Math.min(C - 2, Math.floor(i / UPX)), f = w[i - c * UPX]; for (let k = 0; k < 3; k++) { let v = 0; for (let e = 0; e < 4; e++) v += f[e] * row[(j * C + cl(c - 1 + e, C - 1)) * 3 + k]; A[(j * W + i) * 3 + k] = v; } }
    const norm = (): void => normals(A, B, W, H);
    norm();
    // 주름을 면의 수직 방향으로 밀어 넣고, 굴곡이 빛을 받도록 방향을 다시 잰다
    if (this.fold) { const F = this.fold, k = this.k; for (let i = 0, n = W * H; i < n; i++) { const o = i * 3, d = F[i] * k; A[o] += B[o] * d; A[o + 1] += B[o + 1] * d; A[o + 2] += B[o + 2] * d; } norm(); }
    P.needsUpdate = N.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); }
}
let ROW = new Float32Array(0);
/** 면의 방향. 장면마다 점마다 하는 셈이라 상자(Vector3)를 거치지 않고 숫자로만 한다 */
export function normals(A: Float32Array, B: Float32Array, W: number, H: number): void {
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const l = (j * W + (i > 0 ? i - 1 : 0)) * 3, r = (j * W + (i < W - 1 ? i + 1 : i)) * 3, u = ((j > 0 ? j - 1 : 0) * W + i) * 3, d = ((j < H - 1 ? j + 1 : j) * W + i) * 3, o = (j * W + i) * 3;
    const ax = A[r] - A[l], ay = A[r + 1] - A[l + 1], az = A[r + 2] - A[l + 2], bx = A[d] - A[u], by = A[d + 1] - A[u + 1], bz = A[d + 2] - A[u + 2];
    const x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax, n = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    B[o] = x * n; B[o + 1] = y * n; B[o + 2] = z * n;
  }
}
/** three 의 computeVertexNormals 와 같은 답을 상자를 거치지 않고 낸다 (장면마다 모양이 바뀌는, 번호로 엮은 세모들) */
export function meshNormals(A: ArrayLike<number>, B: Float32Array, ix: ArrayLike<number>): void {
  B.fill(0);
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, ux = A[c] - A[b], uy = A[c + 1] - A[b + 1], uz = A[c + 2] - A[b + 2], vx = A[a] - A[b], vy = A[a + 1] - A[b + 1], vz = A[a + 2] - A[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    B[a] += x; B[a + 1] += y; B[a + 2] += z; B[b] += x; B[b + 1] += y; B[b + 2] += z; B[c] += x; B[c + 1] += y; B[c + 2] += z;
  }
  for (let i = 0; i < B.length; i += 3) { const n = 1 / (Math.sqrt(B[i] * B[i] + B[i + 1] * B[i + 1] + B[i + 2] * B[i + 2]) || 1); B[i] *= n; B[i + 1] *= n; B[i + 2] *= n; }
}
/** 점 사이를 UPX 칸으로 나눈 자리마다의 곡선 무게 */
const CUB = Array.from({ length: UPX + 1 }, (_, i) => i / UPX).map((t) => [(-t + 2 * t * t - t * t * t) / 2, (2 - 5 * t * t + 3 * t * t * t) / 2, (t + 4 * t * t - 3 * t * t * t) / 2, (-t * t + t * t * t) / 2]);
