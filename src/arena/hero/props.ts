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
      this.reach[i].go(root, T1.copy(N.p), T2.copy(N.f), T3.copy(N.n), Math.min(1, N.w), dt); }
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
/** tone 과 같되 조각이 지닌 점 색(그을음·닳은 데)을 곱하고, 무늬를 셈할 처음 자리도 적는다. paint 재질(흰 바탕) 하나로 그린다 */
export function dye(list: Array<[number, THREE.BufferGeometry, THREE.Matrix4?]>): THREE.BufferGeometry {
  const c = new THREE.Color(), out = mergeGeometries(list.map(([k, g0, m]) => { const g = g0.index ? g0.toNonIndexed() : g0.clone(); for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'color') g.deleteAttribute(a); if (m) { g.applyMatrix4(m); if (m.determinant() < 0) { const P = g.attributes; for (const a of Object.values(P) as THREE.BufferAttribute[]) for (let i = 0; i < a.count; i += 3) { const p = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)]; a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2)); a.setXYZ(i + 2, p[0], p[1], p[2]); } } }
    const n = g.attributes.position.count, old = g.attributes.color as THREE.BufferAttribute | undefined, q = new Float32Array(n * 3); c.set(k); for (let i = 0; i < n; i++) { q[i * 3] = c.r * (old ? old.getX(i) : 1); q[i * 3 + 1] = c.g * (old ? old.getY(i) : 1); q[i * 3 + 2] = c.b * (old ? old.getZ(i) : 1); } g.setAttribute('color', new THREE.BufferAttribute(q, 3)); return g; }))!;
  out.setAttribute('bindPos', out.attributes.position.clone()); return out;
}
/** 자루를 쥔 손의 방향: 자루가 뻗을 쪽 d 와 손가락이 향할 쪽 f 에서 [손가락, 손바닥] 을 셈한다 (side 0 오른손 · 1 왼손) */
export function clasp(d: P3, f: P3, side: 0 | 1 = 0): [P3, P3] {
  const D = new THREE.Vector3(...d).normalize(), F = new THREE.Vector3(...f); F.addScaledVector(D, -F.dot(D)).normalize(); const N = side ? new THREE.Vector3().crossVectors(F, D) : new THREE.Vector3().crossVectors(D, F); return [F.toArray() as P3, N.toArray() as P3];
}
/** 디딘 발: 동작 위에 굽힘을 얹다 보면 뒷발이 땅에서 뜬다. 발 앞쪽을 땅에 붙이고, 다리가 모자라면 뒤꿈치를 든다 */
export class Feet {
  private legs: Array<{ up: THREE.Bone; lo: THREE.Bone; ft: THREE.Bone; ba: THREE.Bone; h: number; r: number; w: number }>; private w = 0;
  constructor(private doll: Doll, fig: Suit['fig']) { this.legs = ['l', 'r'].map((s) => { const b = (n: string) => doll.bones[fig.id(`${n}_${s}`)], a = fig.at(`foot_${s}`), t = fig.at(`ball_${s}`); return { up: b('thigh'), lo: b('calf'), ft: b('foot'), ba: b('ball'), h: t.y, r: a.y - t.y, w: 1 }; }); }
  /** on: 두 발을 땅에 붙이는 정도 0~1 (왼발 · 오른발을 따로 줄 수 있다) */
  step(dt: number, on: number, l = 1, r = 1): void {
    this.w += (on - this.w) * (1 - Math.exp(-dt * 16)); this.legs.forEach((L, i) => { L.w = this.w < 0.01 ? 0 : this.w * (i ? r : l); }); if (this.w < 0.01) return; const root = this.doll.root, k = root.scale.x; root.updateMatrixWorld(true);
    const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion); fw.y = 0; fw.normalize(); const P = (b: THREE.Bone) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld), q = new THREE.Quaternion(), pq = new THREE.Quaternion(), d = new THREE.Quaternion(), turn = (b: THREE.Bone, a: THREE.Vector3, c: THREE.Vector3) => { d.setFromUnitVectors(a.clone().normalize(), c.clone().normalize()); b.getWorldQuaternion(q); b.parent!.getWorldQuaternion(pq).invert(); b.quaternion.copy(pq.multiply(d).multiply(q)); b.updateMatrixWorld(true); };
    this.legs.forEach((L, i) => {
      const w = this.w * (i ? r : l); if (w < 0.01) return; const hip = P(L.up), kn = P(L.lo), an = P(L.ft), ba = P(L.ba), sole = L.ft.getWorldQuaternion(new THREE.Quaternion()), l1 = hip.distanceTo(kn), l2 = kn.distanceTo(an), F = ba.clone().sub(an), len = F.length(), flat = F.clone(); flat.y = 0; flat.normalize();
      const goal = ba.clone(); goal.y += ((this.ground ?? root.position.y) + L.h * k - ba.y) * w; const a0 = Math.asin(Math.min(1, (L.r * k) / len)), now = Math.asin(Math.max(-1, Math.min(1, -F.y / len))); let a = Math.max(now, a0 * w + now * (1 - w)); const dir = new THREE.Vector3(), A = new THREE.Vector3(), max = (l1 + l2) * 0.996;
      for (let j = 0; j < 14; j++) { dir.copy(flat).multiplyScalar(Math.cos(a)); dir.y = -Math.sin(a); A.copy(goal).addScaledVector(dir, -len); if (A.distanceTo(hip) <= max || a > 1.25) break; a += 0.08; }
      const D = A.clone().sub(hip), dist = Math.min(D.length(), max); D.normalize(); const c = Math.min(1, Math.max(-1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist))), line = an.clone().sub(hip).normalize(), bend = kn.clone().sub(hip); bend.addScaledVector(line, -bend.dot(line)).addScaledVector(fw, l1 * 0.1); bend.addScaledVector(D, -bend.dot(D)).normalize();
      const k2 = hip.clone().addScaledVector(D, l1 * c).addScaledVector(bend, l1 * Math.sqrt(1 - c * c)), a2 = hip.clone().addScaledVector(D, dist); turn(L.up, kn.sub(hip), k2.clone().sub(hip)); turn(L.lo, P(L.ft).sub(k2), a2.sub(k2)); d.setFromUnitVectors(F.normalize(), dir.normalize()); L.ft.quaternion.copy(L.lo.getWorldQuaternion(pq).invert().multiply(d).multiply(sole));
      // 뒤꿈치를 든 만큼 발가락은 되꺾여 땅에 붙어 있다
      if (a > a0 + 0.02) { const ax = new THREE.Vector3(0, 1, 0).cross(flat).normalize(); L.ft.updateMatrixWorld(true); L.ba.getWorldQuaternion(q).premultiply(d.setFromAxisAngle(ax, -(a - a0) * 0.85 * w)); L.ba.quaternion.copy(L.ft.getWorldQuaternion(pq).invert().multiply(q)); } L.ft.updateMatrixWorld(true);
    });
  }
  /** 까치발: 발 앞쪽은 그 자리에 두고 뒤꿈치를 a 만큼 들어, 짐승처럼 발목이 뒤로 꺾인 다리로 만든다. drop 만큼 골반을 낮춰 무릎이 굽는다 */
  tip(a: number, drop = 0): void {
    if (a < 0.01) return; const root = this.doll.root; root.updateMatrixWorld(true); const P = (b: THREE.Bone) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld), fw = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion), q = new THREE.Quaternion(), pq = new THREE.Quaternion(), d = new THREE.Quaternion(), turn = (b: THREE.Bone, x: THREE.Vector3, y: THREE.Vector3) => { d.setFromUnitVectors(x.normalize(), y.normalize()); b.getWorldQuaternion(q); b.parent!.getWorldQuaternion(pq).invert(); b.quaternion.copy(pq.multiply(d).multiply(q)); b.updateMatrixWorld(true); };
    const held = this.legs.map((L) => ({ an: P(L.ft), ba: P(L.ba), sole: L.ft.getWorldQuaternion(new THREE.Quaternion()), toe: L.ba.getWorldQuaternion(new THREE.Quaternion()) })), hips = this.legs[0].up.parent!; if (drop > 0) { const p = P(hips as THREE.Bone); p.y -= drop; hips.position.copy(hips.parent!.worldToLocal(p)); hips.updateMatrixWorld(true); }
    for (const [i, L] of this.legs.entries()) { const hip = P(L.up), kn = P(L.lo), { ba, sole, toe } = held[i], an = P(L.ft), l1 = hip.distanceTo(kn), l2 = kn.distanceTo(an), max = (l1 + l2) * 0.996, F = ba.clone().sub(held[i].an), side = new THREE.Vector3(0, 1, 0).cross(new THREE.Vector3(F.x, 0, F.z)).normalize(); if (side.lengthSq() < 0.5) continue; const D0 = F.clone(); let e = a; ba.y += ((this.ground ?? root.position.y) + L.h * root.scale.x - ba.y) * Math.min(1, L.w); const A = new THREE.Vector3();
      // 이미 뒤꿈치를 든 발은 덜 든다
      e *= 1 - Math.min(1, Math.max(0, (-F.y / F.length() - 0.72) / 0.28)); { let n = 0; do { D0.copy(F).applyAxisAngle(side, e); A.copy(ba).sub(D0); } while (A.distanceTo(hip) > max && n++ < 8 && (e += 0.07)); } const D = A.clone().sub(hip), dist = Math.min(D.length(), max); D.normalize(); const c = Math.min(1, Math.max(-1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist))), line = an.clone().sub(hip).normalize(), bend = kn.clone().sub(hip); bend.addScaledVector(line, -bend.dot(line)).addScaledVector(fw, l1 * 0.15); bend.addScaledVector(D, -bend.dot(D)).normalize();
      const k2 = hip.clone().addScaledVector(D, l1 * c).addScaledVector(bend, l1 * Math.sqrt(1 - c * c)), a2 = hip.clone().addScaledVector(D, dist); turn(L.up, kn.sub(hip), k2.clone().sub(hip)); turn(L.lo, P(L.ft).sub(k2), a2.sub(k2)); d.setFromAxisAngle(side, e); L.ft.quaternion.copy(L.lo.getWorldQuaternion(pq).invert().multiply(d).multiply(sole)); L.ft.updateMatrixWorld(true); L.ba.quaternion.copy(L.ft.getWorldQuaternion(pq).invert().multiply(toe)); L.ba.updateMatrixWorld(true); }
  }
  /** 땅 높이 (없으면 몸의 뿌리) */ ground?: number;
}
