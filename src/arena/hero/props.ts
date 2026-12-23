/**
 * 로건·모르간·베일이 함께 쓰는 도구: 두 손을 정한 자리에 두는 팔(Arms), 재질별로 묶은 부품(pack·dress), 총구 불꽃, 떼어 내 따로 서는 소품의 틀.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Reach } from './aurea';
import { newLive, paint, type Live, type Look } from './paint';
import type { Doll, Suit } from './stage';

export type P3 = [number, number, number];
export type Bit<K extends string> = [K, THREE.BufferGeometry, THREE.Matrix4?];
/** 재질마다 한 덩이로 묶는다. 무늬는 처음 자리에서 셈하므로 자리를 함께 적는다 */
export function pack<K extends string>(list: Array<Bit<K>>): Array<[K, THREE.BufferGeometry]> {
  const by = new Map<K, THREE.BufferGeometry[]>();
  for (const [k, g0, m] of list) { const g = g0.index ? g0.toNonIndexed() : g0.clone(); for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'color') g.deleteAttribute(a); if (m) g.applyMatrix4(m); if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.95), 3)); by.set(k, [...(by.get(k) ?? []), g]); }
  return [...by].map(([k, l]) => { const g = mergeGeometries(l)!; g.setAttribute('bindPos', g.attributes.position.clone()); return [k, g]; });
}
/** 한 번 지은 모양은 모두가 나눠 쓴다 */
export function once<T>(make: () => T): () => T { let v: T | undefined; return () => (v ??= make()); }
/** 부품을 재질과 함께 단다 */
export function dress<K extends string>(to: THREE.Object3D, list: Array<[K, THREE.BufferGeometry]>, mat: (k: K) => THREE.Material, shadow = true): THREE.Mesh[] {
  return list.map(([k, g]) => { const o = new THREE.Mesh(g, mat(k)); o.castShadow = o.receiveShadow = shadow; o.frustumCulled = false; to.add(o); return o; });
}
/** 이름으로 찾는 재질. 처음 찾을 때 만든다 */
export function shelf<K extends string>(looks: Record<K, Look>, live: Live): { get: (k: K) => THREE.MeshStandardMaterial; all: Map<K, THREE.MeshStandardMaterial>; dispose: () => void } {
  const all = new Map<K, THREE.MeshStandardMaterial>(); return { all, get: (k) => { let m = all.get(k); if (!m) all.set(k, (m = paint(looks[k], live))); return m; }, dispose: () => { for (const m of all.values()) m.dispose(); } };
}
/** 소품의 재질이 읽는 값 (편 색은 옅게) */
export function liveOf(tint?: THREE.Color): Live { const l = newLive(); if (tint) l.uRim.value.copy(tint); return l; }

const QUAD = once(() => new THREE.PlaneGeometry(2, 2));
/** 늘 화면을 보는 총구 불꽃. set(세기 0~1, 난수) */
export function flashOf(c0 = 0xff6b1a, c1 = 0xffedb8): { o: THREE.Mesh; set: (a: number, seed: number) => void; dispose: () => void } {
  const V = (c: number) => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(3)},${k.g.toFixed(3)},${k.b.toFixed(3)})`; };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, s: { value: 0 } }, vertexShader: 'varying vec2 k; void main(){ k=position.xy; vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy*length(modelViewMatrix[0].xyz); gl_Position=projectionMatrix*mv; }', fragmentShader: `varying vec2 k; uniform float a,s; void main(){ float r=length(k),t=atan(k.y,k.x),q=.62+.38*sin(t*5.+s)*sin(t*3.-s*2.); float f=smoothstep(1.,0.,r/q); gl_FragColor=vec4(mix(${V(c0)},${V(c1)},f*f)*f*f*a*2.4,f*a); }` });
  const o = new THREE.Mesh(QUAD(), m); o.frustumCulled = false; o.renderOrder = 6; o.visible = false;
  return { o, set: (a, seed) => { o.visible = a > 0.01; m.uniforms.a.value = a; m.uniforms.s.value = seed; }, dispose: () => m.dispose() };
}

/** 한 손이 갈 자리: p 손목 · f 손가락이 뻗는 쪽 · n 손바닥이 보는 쪽 (몸 기준, 왼쪽이 +x) · w 0 이면 동작 자료의 팔 그대로 */
export interface Hold { p: THREE.Vector3; f: THREE.Vector3; n: THREE.Vector3; w: number }
const T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), T3 = new THREE.Vector3();
/** 두 팔을 손의 자리에 맞춰 접는다. 자리가 바뀌면 한 박자에 걸쳐 부드럽게 옮겨 간다 */
export class Arms {
  /** 바라는 자리와 지금 자리 [오른손, 왼손] */ want: [Hold, Hold]; now: [Hold, Hold]; private reach: [Reach, Reach]; private hand: [THREE.Bone, THREE.Bone]; private first = true;
  constructor(private doll: Doll, fig: Suit['fig']) {
    const H = (): Hold => ({ p: new THREE.Vector3(), f: new THREE.Vector3(0, 0, 1), n: new THREE.Vector3(0, -1, 0), w: 0 }); this.want = [H(), H()]; this.now = [H(), H()];
    this.reach = [new Reach(doll, fig, -1), new Reach(doll, fig, 1)]; this.hand = [doll.bones[fig.id('hand_r')], doll.bones[fig.id('hand_l')]];
  }
  /** 화면마다 먼저 부른다: 아무도 정하지 않은 손은 동작 자료를 따른다 */
  begin(): void { this.want[0].w = this.want[1].w = 0; }
  /** 손 i(0 오른손, 1 왼손)를 k 만큼 그 자리로 끌어온다. 여러 번 부르면 차례로 덮는다 */
  put(i: 0 | 1, p: P3 | THREE.Vector3, f: P3 | THREE.Vector3, n: P3 | THREE.Vector3, k = 1): void {
    if (k <= 0) return; const q = this.want[i], u = q.w < 1e-3 ? 1 : k, S = (o: THREE.Vector3, v: P3 | THREE.Vector3) => (Array.isArray(v) ? o.set(...v) : o.copy(v)); q.p.lerp(S(T1, p), u); q.f.lerp(S(T2, f).normalize(), u); q.n.lerp(S(T3, n).normalize(), u); q.w = q.w + (1 - q.w) * k;
  }
  /** 몸 기준의 손목 자리 */
  wrist(i: 0 | 1, out: THREE.Vector3): THREE.Vector3 { return this.doll.root.worldToLocal(out.setFromMatrixPosition(this.hand[i].matrixWorld)); }
  /** rate: 따라붙는 빠르기 (클수록 바로) */
  step(dt: number, rate = 28): void {
    const root = this.doll.root; root.updateMatrixWorld(true); const e = this.first ? 1 : 1 - Math.exp(-dt * rate); this.first = false;
    for (const i of [0, 1] as const) { const N = this.now[i], W = this.want[i]; N.w += (W.w - N.w) * e; if (W.w < 1e-3 && N.w < 0.01) { N.w = 0; continue; }
      if (N.w < 0.03) { N.p.copy(W.p); N.f.copy(W.f); N.n.copy(W.n); } else if (W.w > 1e-3) { N.p.lerp(W.p, e); N.f.lerp(W.f, e); N.n.lerp(W.n, e); if (N.f.lengthSq() < 1e-4) N.f.copy(W.f); }
      this.reach[i].go(root, T1.copy(N.p), T2.copy(N.f), T3.copy(N.n), Math.min(1, N.w)); }
  }
}
/** 쏜 순간 튀었다가 잦아드는 반동 */
export const kick = (t: number, at: number, d = 7): number => (t < at ? 0 : Math.exp(-(t - at) * d) * Math.min(1, (t - at) / 0.03));
/** 몸이 실제로 옮겨 가는 빠르기 (키 1.83 의 m/s) */
export class Pace { v = 0; private was = new THREE.Vector3(); private first = true;
  step(root: THREE.Object3D, dt: number): number { const p = root.position; if (dt > 0) { const d = Math.hypot(p.x - this.was.x, p.z - this.was.z) / (root.scale.x || 1) / dt; if (!this.first && d < 14) this.v += (d - this.v) * (1 - Math.exp(-dt * 9)); this.first = false; this.was.copy(p); } return this.v; } }
/** 아주 작은 조각은 크게 지어 줄인다. 모서리를 고르는 셈이 1cm 를 한 점으로 묶어, 그대로 지으면 면의 방향이 뭉개진다 */
export const tiny = (make: (up: (p: P3) => P3, k: number) => THREE.BufferGeometry, k = 24): THREE.BufferGeometry => make((p) => [p[0] * k, p[1] * k, p[2] * k], k).scale(1 / k, 1 / k, 1 / k);
/** 빛깔만 다른 조각을 한 덩이로 묶는다 (재질 하나, 점마다 색). 여럿 세우는 소품을 싸게 그릴 때 쓴다 */
export function tone(list: Array<[number, THREE.BufferGeometry, THREE.Matrix4?]>): THREE.BufferGeometry {
  const c = new THREE.Color(); return mergeGeometries(list.map(([k, g0, m]) => { const g = g0.index ? g0.toNonIndexed() : g0.clone(); for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a); if (m) g.applyMatrix4(m); const n = g.attributes.position.count, q = new Float32Array(n * 3); c.set(k); for (let i = 0; i < n; i++) c.toArray(q, i * 3); g.setAttribute('color', new THREE.BufferAttribute(q, 3)); return g; }))!;
}
