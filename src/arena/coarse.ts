/**
 * 전장의 물건을 가볍게 그린다. 영웅의 몸은 hero/lean.ts 가 이미 하고 있고, 여기는 바위·병사·괴수·고철처럼 여럿이 한꺼번에 서는 것들이다.
 *  · 그림자용 세모: 그림자 그림의 한 점은 몇 cm 나 된다. 성근 세모를 같은 형상의 뒤에 이어 두고, 그림자를 그리는 동안만 그쪽을 가리킨다
 *  · 가벼운 모형: 화면의 한 점보다 작은 차이만 내는 세모를 합친다
 * 도구(세모 줄이기)를 못 읽은 기기에서는 겹친 점만 하나로 모으고, 화면에 보이는 모형은 그대로 쓴다.
 */
import * as THREE from 'three';
import type { Battle3D } from '../render3d/battle3d';
import { loadSimplifier, type Simplifier } from './hero/lean';

let tool: Simplifier | null = null;
/** 세모 줄이는 도구를 읽어 둔다. 전장의 물건을 세우기 전에 기다린다 */
export const toolReady = (): Promise<void> => loadSimplifier().then((z) => { tool = z; });

const FLAT = 1e-4;
/** 자리가 같은 점을 하나로 본 세모. 모습은 똑같고, 점마다 하는 셈만 준다 */
export function weld(P: ArrayLike<number>, ix: ArrayLike<number> | null): Uint32Array {
  const n = P.length / 3, lead = new Uint32Array(n), first = new Map<string, number>(), out: number[] = [], m = ix?.length ?? n;
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] / FLAT)},${Math.round(P[i * 3 + 1] / FLAT)},${Math.round(P[i * 3 + 2] / FLAT)}`, f = first.get(k); if (f === undefined) { first.set(k, i); lead[i] = i; } else lead[i] = f; }
  for (let t = 0; t < m; t += 3) { const [a, b, c] = [0, 1, 2].map((q) => lead[ix ? ix[t + q] : t + q]); if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  return Uint32Array.from(out);
}
const span = (P: ArrayLike<number>): number => { let d = 0; for (let c = 0; c < 3; c++) { let a = Infinity, b = -Infinity; for (let i = c; i < P.length; i += 3) { a = Math.min(a, P[i]); b = Math.max(b, P[i]); } d = Math.max(d, b - a); } return d || 1; };
/** 세모 줄이기. feel: 점마다 지킬 값(방향·색·뼈)과, 그 값 1 의 차이를 몇 m 의 어긋남으로 칠지 */
function pare(ix: Uint32Array, P: Float32Array, error: number, feel: Array<[THREE.BufferAttribute, number]>, tiny: boolean): Uint32Array {
  if (!tool) return ix; const n = P.length / 3, d = span(P), z = feel.reduce((s, [a]) => s + a.itemSize, 0), A = new Float32Array(n * Math.max(1, z)); let o = 0;
  for (const [a] of feel) { for (let i = 0; i < n; i++) for (let c = 0; c < a.itemSize; c++) A[i * z + o + c] = a.getComponent(i, c); o += a.itemSize; }
  return tool.simplifyWithAttributes(ix, P, 3, A, Math.max(1, z), z ? feel.flatMap(([a, w]) => Array(a.itemSize).fill(w / d) as number[]) : [0], null, 0, error, ['ErrorAbsolute', 'Permissive', ...(tiny ? ['Prune'] : [])])[0];
}
const full = new WeakMap<THREE.BufferGeometry, number>();
/** 그림자에만 성근 세모를 쓴다 (error 는 모형의 길이로 센 어긋남, 0 이면 모습이 똑같다). 재질이 하나인 모형만. 그림자용 세모의 수를 준다 */
export function dimShadow(o: THREE.Mesh, error = 0, feel: Array<[THREE.BufferAttribute, number]> = []): number {
  const g = o.geometry, P = g.attributes.position; if (!P || g.groups.length || Array.isArray(o.material)) return 0; let n = full.get(g);
  if (n === undefined) {
    const was = g.index?.array ?? null; let less = weld(P.array, was); if (error && less.length) less = pare(less, Float32Array.from(P.array), error, feel, true); if (!less.length) return 0;
    n = was?.length ?? P.count; const all = new (P.count < 65536 ? Uint16Array : Uint32Array)(n + less.length); if (was) all.set(was); else for (let i = 0; i < n; i++) all[i] = i;
    all.set(less, n); g.setIndex(new THREE.BufferAttribute(all, 1)); g.setDrawRange(0, n); full.set(g, n);
  }
  const seen = n, dark = g.index!.count - n, was = o.onBeforeShadow, end = o.onAfterShadow;
  o.onBeforeShadow = (...q) => { was.apply(o, q); g.setDrawRange(seen, dark); }; o.onAfterShadow = (...q) => { end.apply(o, q); g.setDrawRange(0, seen); }; return dark / 3;
}
/** 전장 바위의 그림자가 어긋나도 되는 길이(판의 길이). 그림자 그림의 한 점은 '높음'에서도 0.13 이다 */
const EDGE = 0.05;
/** 전장에 흩어진 바위의 그림자를 성글게 한다. 묶음마다 가운데 크기에 맞춰 어긋남을 정한다. 도구를 읽은 뒤에 부른다 */
export function dimField(b3: Battle3D): void {
  (b3 as unknown as { dress: { group: THREE.Object3D } | null }).dress?.group.traverse((o) => {
    const m = o as THREE.InstancedMesh; if (!m.isInstancedMesh || !m.castShadow || m.customDepthMaterial || m.geometry.index) return; const A = m.instanceMatrix.array, L: number[] = [];
    for (let i = 0; i < A.length; i += 16) L.push(Math.hypot(A[i], A[i + 1], A[i + 2])); L.sort((x, y) => x - y); dimShadow(m, Math.min(0.03, EDGE / (L[L.length >> 1] || 1)));
  });
}
/** 뼈마다 서로 먼 자리를 하나씩 준다. 이 값을 함께 견주면 다른 뼈에 붙은 점끼리 합쳐지지 않는다 */
export function boneMarks(index: THREE.BufferAttribute, weight: THREE.BufferAttribute): THREE.BufferAttribute {
  const A = new Float32Array(index.count * 3), r = (b: number, c: number) => { const v = Math.sin(b * 127.1 + c * 311.7 + 3.1) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < index.count; i++) for (let k = 0; k < index.itemSize; k++) for (let c = 0; c < 3; c++) A[i * 3 + c] += r(Math.round(index.getComponent(i, k)), c) * weight.getComponent(i, k); return new THREE.BufferAttribute(A, 3);
}
/** 작은 물건의 가벼운 모형. 방향과 색을 지키며 줄이고, 쓰는 점만 모은 새 형상을 준다. 도구가 없으면 받은 형상 그대로 */
export function lighter(g: THREE.BufferGeometry, error: number, plain = false): THREE.BufferGeometry {
  if (!tool) return g; const P = Float32Array.from(g.attributes.position.array), at = g.attributes, ix = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: at.position.count }, (_, i) => i);
  const less = pare(plain ? weld(P, ix) : ix, P, error, plain ? [] : [[at.normal as THREE.BufferAttribute, error * 10], ...(at.color ? [[at.color as THREE.BufferAttribute, error * 60] as [THREE.BufferAttribute, number]] : [])], plain); if (!less.length) return g;
  const map = new Map<number, number>(), q = new THREE.BufferGeometry(); for (const i of less) if (!map.has(i)) map.set(i, map.size);
  for (const [k, a] of Object.entries(at) as Array<[string, THREE.BufferAttribute]>) { const z = a.itemSize, B = new (a.array.constructor as new (n: number) => Float32Array)(map.size * z); for (const [i, j] of map) for (let c = 0; c < z; c++) B[j * z + c] = a.array[i * z + c]; q.setAttribute(k, new THREE.BufferAttribute(B, z, a.normalized)); }
  q.setIndex(Array.from(less, (i) => map.get(i)!)); return q;
}
