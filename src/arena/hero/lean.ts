/**
 * 영웅 모형의 부담 덜기. 모습은 그대로 두고, 그림 장치가 헛되이 하는 일만 줄인다.
 *  · 전장용 몸: 화면의 반 점보다 작은 차이만 내는 세모를 합친다. 영웅 고르는 화면은 손대지 않은 몸을 그대로 쓴다
 *  · 그림자용 몸: 그림자 그림의 한 점은 몇 cm 나 되므로 아주 성근 몸 하나로, 재질을 가리지 않고 한 번에 그린다
 *  · 셰이더 나눠 쓰기: 재질마다 숫자만 다른 셰이더를 하나로 묶고 숫자는 따로 넘긴다 (불러오는 시간과 메모리)
 */
import * as THREE from 'three';
import type { Suit } from './stage';

/** three 에 들어 있는 meshoptimizer 의 세모 줄이기 (형식 선언이 없어 쓰는 것만 적는다) */
export interface Simplifier {
  ready: Promise<void>; supported: boolean; useExperimentalFeatures: boolean;
  generatePositionRemap(pos: Float32Array, stride: number): Uint32Array;
  simplifyWithAttributes(ix: Uint32Array, pos: Float32Array, ps: number, attr: Float32Array, as: number, weights: number[], lock: Uint8Array | null, target: number, error: number, flags: string[]): [Uint32Array, number];
}
let tool: Promise<Simplifier | null> | null = null;
/** 도구를 읽는다. 못 읽는 기기에서는 null 이고, 그러면 줄이지 않은 몸을 쓴다 */
export const loadSimplifier = (): Promise<Simplifier | null> => (tool ??= import('three/examples/jsm/libs/meshopt_simplifier.module.js').then(async (m) => { const Z = m.MeshoptSimplifier as Simplifier; if (!Z.supported) return null; await Z.ready; Z.useExperimentalFeatures = true; return Z; }).catch(() => null));

/** 화질마다 참아 줄 어긋남(m, 키 1.83 기준). 가장 가까운 시야에서 화면 한 점이 '높음' 약 7mm, '보통' 약 9mm 다 */
export const SLIM = { high: 0.0014, normal: 0.0018, saver: 0.0035 };
/** 그림자용 몸의 어긋남. 그림자 그림의 한 점은 '높음'에서도 2cm 가 넘는다 */
const SHADE = 0.012;

/** 뼈가 다른 점끼리는 합치지 않게, 점마다 '붙은 뼈의 자리'를 함께 견준다 (합치면 관절이 굽을 때 찢어진다) */
function anchors(s: Suit, to: Float32Array, stride: number, from: number): void {
  const I = s.geo.attributes.skinIndex, W = s.geo.attributes.skinWeight, at = s.fig.world.map((m) => [m.elements[12], m.elements[13], m.elements[14]]);
  for (let i = 0; i < I.count; i++) for (let c = 0; c < 4; c++) { const w = W.getComponent(i, c); if (w) { const p = at[I.getComponent(i, c)]; for (let k = 0; k < 3; k++) to[i * stride + from + k] += p[k] * w; } }
}
/** 망토와 안감, 깃털과 방패처럼 등을 맞댄 두 겹은 사이가 1~2mm 라, 따로 줄이면 뒤의 겹이 앞으로 비어져 나와 얼룩진다. 그런 점은 움직이지 않게 묶는다. 머리칼 같은 가는 조각(thin)은 뺀다 */
export function paired(P: Float32Array, N: ArrayLike<number>, weld: Uint32Array, thin: Uint8Array, near: number): Uint8Array {
  const n = weld.length, lock = new Uint8Array(n), Q = new Int32Array(n * 3); for (let i = 0; i < n * 3; i++) Q[i] = Math.floor(P[i] / near);
  // 칸마다 든 점을 번호 차례로 늘어놓는다 (칸 이름표 → 칸 번호 → 점들)
  let size = 64; while (size < n * 2) size *= 2; const mask = size - 1, names = new Float64Array(size), slot = new Int32Array(size), own = new Int32Array(n).fill(-1);
  const find = (x: number, y: number, z: number, make: number): number => { const k = (x + 2048) * 16777216 + (y + 2048) * 4096 + z + 2048; let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791); h = (h ^ (h >>> 15)) & mask; while (slot[h]) { if (names[h] === k) return slot[h] - 1; h = (h + 1) & mask; } if (make < 0) return -1; names[h] = k; slot[h] = make + 1; return make; };
  let m = 0; for (let i = 0; i < n; i++) if (!thin[i]) { own[i] = find(Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2], m); if (own[i] === m) m++; }
  const from = new Int32Array(m + 1), list = new Int32Array(n); for (let i = 0; i < n; i++) if (own[i] >= 0) from[own[i] + 1]++; for (let i = 0; i < m; i++) from[i + 1] += from[i]; { const o = from.slice(); for (let i = 0; i < n; i++) if (own[i] >= 0) list[o[own[i]]++] = i; }
  for (let i = 0; i < n; i++) {
    if (lock[i] || thin[i]) continue; const x = Q[i * 3], y = Q[i * 3 + 1], z = Q[i * 3 + 2];
    hunt: for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
      const k = find(x + a, y + b, z + c, -1); if (k < 0) continue;
      for (let o = from[k]; o < from[k + 1]; o++) { const j = list[o]; if (N[i * 3] * N[j * 3] + N[i * 3 + 1] * N[j * 3 + 1] + N[i * 3 + 2] * N[j * 3 + 2] < -0.5 && Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]) < near) { lock[i] = lock[j] = 1; break hunt; } }
    }
  }
  const any = new Uint8Array(n); for (let i = 0; i < n; i++) if (lock[i]) any[weld[i]] = 1; for (let i = 0; i < n; i++) lock[i] = any[weld[i]]; return lock;
}
/** 이어진 조각마다의 크기(m)와, 머리칼·끈처럼 길이에 견주어 가는가 (점 번호 → 값) */
export function pieces(ix: ArrayLike<number>, P: Float32Array, weld: Uint32Array): { size: Float32Array; thin: Uint8Array } {
  const n = weld.length, up = Uint32Array.from(weld), root = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  for (let i = 0; i < ix.length; i += 3) { const a = root(ix[i]); for (let k = 1; k < 3; k++) { const b = root(ix[i + k]); if (a !== b) up[b] = a; } }
  const box = new Float32Array(n * 6).fill(-9), area = new Float32Array(n), size = new Float32Array(n), thin = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const r = root(i) * 6; for (let c = 0; c < 3; c++) { const v = P[i * 3 + c]; box[r + c] = Math.max(box[r + c], v); box[r + 3 + c] = Math.max(box[r + 3 + c], -v); } }
  for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3], x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2]; area[root(ix[i])] += Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / 2; }
  for (let i = 0; i < n; i++) { const r = root(i), q = r * 6; size[i] = Math.hypot(box[q] + box[q + 3], box[q + 1] + box[q + 4], box[q + 2] + box[q + 5]); thin[i] = area[r] < 0.22 * size[i] * size[i] ? 1 : 0; }
  return { size, thin };
}
/** 도구는 어긋남을 '줄이는 조각의 크기'에 견주어 센다. 빛깔·뼈의 무게를 미터로 맞추려면 그 크기로 나눠야 한다 (안 나누면 작은 조각의 무늬가 뭉개진다) */
const spanOf = (ix: Uint32Array, P: Float32Array): number => { let m = 0; for (let c = 0; c < 3; c++) { let a = 9, b = -9; for (const i of ix) { const v = P[i * 3 + c]; if (v < a) a = v; if (v > b) b = v; } m = Math.max(m, b - a); } return m || 1; };
/** 고른 면만 남겨 쓰는 점만 모은 새 형상 */
function pack(g: THREE.BufferGeometry, parts: Uint32Array[], names: string[]): THREE.BufferGeometry {
  const map = new Int32Array(g.attributes.position.count).fill(-1), keep: number[] = [], total = parts.reduce((n, p) => n + p.length, 0), all = new Uint32Array(total); let o = 0;
  for (const p of parts) for (const i of p) { if (map[i] < 0) { map[i] = keep.length; keep.push(i); } all[o++] = map[i]; }
  const q = new THREE.BufferGeometry(); q.setIndex(new THREE.BufferAttribute(keep.length < 65536 ? Uint16Array.from(all) : all, 1));
  for (const n of names) { const a = g.attributes[n] as THREE.BufferAttribute, z = a.itemSize, A = a.array, B = new (A.constructor as new (n: number) => Float32Array)(keep.length * z); keep.forEach((i, j) => { for (let c = 0; c < z; c++) B[j * z + c] = A[i * z + c]; }); q.setAttribute(n, new THREE.BufferAttribute(B, z, a.normalized)); }
  return q;
}
/** 점의 방향과 반대로 감긴 세모의 넓이 몫 (0~1) */
export function against(ix: ArrayLike<number>, P: ArrayLike<number>, N: ArrayLike<number>): number {
  let bad = 0, sum = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2], fx = P[c] - P[a], fy = P[c + 1] - P[a + 1], fz = P[c + 2] - P[a + 2];
    const x = ey * fz - ez * fy, y = ez * fx - ex * fz, z = ex * fy - ey * fx, A = Math.sqrt(x * x + y * y + z * z); sum += A;
    if (x * (N[a] + N[b] + N[c]) + y * (N[a + 1] + N[b + 1] + N[c + 1]) + z * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) bad += A;
  }
  return sum > 0 ? bad / sum : 0;
}
/** 전장에서 쓸 한 벌: 줄인 몸과 그림자용 몸 */
export function slim(s: Suit, Z: Simplifier, error: number): Suit {
  const g = s.geo, P = g.attributes.position.array as Float32Array, N = g.attributes.normal.array, C = g.attributes.color.array as Float32Array, n = g.attributes.position.count, ST = 9, A = new Float32Array(n * ST), ix = g.index!.array, turn = error * 10, hue = error * 60;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { if (!Number.isFinite(C[i * 3 + c])) C[i * 3 + c] = 0; A[i * ST + c] = N[i * 3 + c]; A[i * ST + 3 + c] = C[i * 3 + c]; }
  anchors(s, A, ST, 6);
  const weld = Z.generatePositionRemap(P, 3), all = pieces(ix, P, weld), pin = paired(P, N, weld, all.thin, 0.0018), local = new Int32Array(n).fill(-1);
  // 도구가 쓰는 메모리는 한 번 늘면 줄지 않으므로, 온몸이 아니라 그 묶음이 쓰는 점만 넘긴다
  const cut = (from: Uint32Array, lock: Uint8Array | null, e: number, k: number[], tiny: string[] = []): Uint32Array => {
    const own: number[] = [], ix = from.map((i) => { if (local[i] < 0) { local[i] = own.length; own.push(i); } return local[i]; }), m = own.length, p = new Float32Array(m * 3), a = new Float32Array(m * ST), l = lock && new Uint8Array(m), d = spanOf(from, P);
    own.forEach((i, j) => { for (let c = 0; c < 3; c++) p[j * 3 + c] = P[i * 3 + c]; for (let c = 0; c < ST; c++) a[j * ST + c] = A[i * ST + c]; if (l) l[j] = lock[i]; local[i] = -1; });
    return Z.simplifyWithAttributes(ix, p, 3, a, ST, k.map((x) => x / d), l, 0, e, ['ErrorAbsolute', 'Permissive', ...tiny])[0].map((j) => own[j]);
  }, bone = 0.04;
  // 줄이다가 뒤집힌 세모가 늘면 빛을 거꾸로 받아 색이 달라 보인다. 덜 줄여 보고, 그래도 뒤집히면 그 묶음은 그대로 둔다
  const trim = (from: Uint32Array): Uint32Array => { const was = against(from, P, N) + 0.01; for (const e of [error, error * 0.4]) { const L = cut(from, pin, e, [turn, turn, turn, hue, hue, hue, bone, bone, bone]); if (against(L, P, N) <= was) return L; } return from; };
  // 짧은 머리칼·이빨·못처럼 작은 조각은 줄이면 사라지므로 그대로 두고 큰 것만 줄인다
  const parts = g.groups.map((q) => { const keep: number[] = [], big: number[] = []; for (let i = q.start; i < q.start + q.count; i += 3) (all.size[ix[i]] < 0.009 ? keep : big).push(ix[i], ix[i + 1], ix[i + 2]); const L = big.length ? trim(Uint32Array.from(big)) : [], o = new Uint32Array(keep.length + L.length); o.set(keep); o.set(L, keep.length); return o; }), geo = pack(g, parts, Object.keys(g.attributes)); let at = 0;
  parts.forEach((p, i) => { geo.addGroup(at, p.length, g.groups[i].materialIndex); at += p.length; }); geo.boundingSphere = g.boundingSphere?.clone() ?? null;
  // 그림자: 겹친 점을 하나로 보고 온몸을 한꺼번에 줄인다
  const whole = new Uint32Array(at); { let o = 0; for (const p of parts) for (const i of p) whole[o++] = weld[i]; }
  const dark = pack(g, [cut(whole, null, SHADE, [0, 0, 0, 0, 0, 0, bone, bone, bone], ['Prune'])], ['position', 'skinIndex', 'skinWeight']); dark.boundingSphere = geo.boundingSphere;
  return { ...s, geo, shade: dark, tris: at / 3 };
}

/* ───────────── 그림자 ───────────── */
export const hush = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
/**
 * 그림자만 드리우는 몸을 단다. 화면을 그릴 때는 건너뛰고, 그림자를 그릴 때만 제 세모를 낸다.
 * 부품들이 몸의 castShadow 를 켜고 끄므로, 그 값을 그림자용 몸이 대신 받는다.
 */
export function shadeOn(mesh: THREE.SkinnedMesh, geo: THREE.BufferGeometry): void {
  const s = new THREE.SkinnedMesh(geo, hush), n = geo.index!.count; s.name = 'shade'; s.bind(mesh.skeleton, mesh.bindMatrix); s.bindMode = mesh.bindMode; s.frustumCulled = false; s.receiveShadow = false; s.castShadow = mesh.castShadow;
  const off = () => geo.setDrawRange(0, -1); // 음수면 three 가 그리기를 아예 부르지 않는다
  off(); s.onBeforeShadow = () => geo.setDrawRange(0, n); s.onAfterShadow = off;
  mesh.castShadow = false; Object.defineProperty(mesh, 'castShadow', { configurable: true, get: () => false, set: (v: boolean) => { s.castShadow = v; } });
  mesh.parent!.add(s); s.updateMatrixWorld(true);
}

/* ───────────── 셰이더 나눠 쓰기 ───────────── */
const NUM = /(?<![\w.])\d+\.\d{4}(?![\w.])/g;
/** 글 속의 숫자(소수 넷째 자리까지 적은 것 = 재질마다 다른 값)를 값 묶음으로 뺀다 */
export function lift(glsl: string): { text: string; k: number[] } {
  const k: number[] = [], text = glsl.replace(NUM, (x) => { k.push(Number(x)); return `uLit[${k.length - 1}]`; });
  return k.length ? { text: `uniform float uLit[${k.length}];\n${text}`, k } : { text: glsl, k };
}
const hash = (s: string): string => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
type Sketch = Parameters<THREE.Material['onBeforeCompile']>[0];
/** 재질의 셰이더를 숫자만 뺀 글로 바꾼다. 글이 같은 재질은 프로그램 하나를 나눠 쓴다 */
export function share(m: THREE.Material): void {
  const std = (m as THREE.MeshStandardMaterial).isMeshStandardMaterial, lib = std ? THREE.ShaderLib.physical : (m as THREE.MeshBasicMaterial).isMeshBasicMaterial ? THREE.ShaderLib.basic : null;
  if (!lib || m.userData.shared || !Object.hasOwn(m, 'onBeforeCompile')) return; m.userData.shared = true;
  const old = m.onBeforeCompile, sketch = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader } as unknown as Sketch;
  old.call(m, sketch, null as never); const key = `lit${hash(sketch.vertexShader + lift(sketch.fragmentShader).text)}`;
  m.onBeforeCompile = (s, r) => { old.call(m, s, r); const L = lift(s.fragmentShader); s.fragmentShader = L.text; if (L.k.length) s.uniforms.uLit = { value: L.k }; };
  m.customProgramCacheKey = () => key;
}
/** 묶음 안의 모든 재질을 한 번에 */
export function shareAll(o: THREE.Object3D): void { o.traverse((q) => { const m = (q as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) share(x); }); }
