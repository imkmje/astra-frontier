/**
 * 카야·무영·시구르의 그림. 규칙은 rove.ts (a.roves 와 h.rove 를 읽기만 한다).
 * 카야: 던진 올가미와 조이는 밧줄, 모래 연막, 겨누는 선과 한 발의 자국, 머리 위의 해와 시계판, 여섯 발의 궤적.
 * 무영: 탈이 터뜨리는 고리와 떠오르는 큰 탈, 한삼이 그리는 세 줄의 천, 날아가는 탈, 등불을 두른 놀이판과 차례로 우는 세 탈.
 * 시구르: 날아가고 꽂히고 돌아오는 도끼, 갈라지는 땅과 얼음, 자라나 쓰러지는 언 나무와 천년목.
 * 색으로만 알리지 않는다: 적의 것은 테가 붉고 톱니가 있으며, 우리 것은 테가 매끈하다. 빛(Light)은 켜지 않고 조각과 판으로만 그린다.
 */
import * as THREE from 'three';
import type { Side, UnitState } from '../engine/types';
import { Crowd, LEAN, dye, soot, stain, streak } from './elementsfx';
import { hoop, light, pond, type FinaleStage } from './finale';
import { inView } from './groundfx';
import { AXE_HEAD, axeMesh } from './hero/sigur';
import { needles, pine } from './hero/pine';
import { MASK_LOOK, maskShape } from './hero/muyoung';
import { newLive, paint } from './hero/paint';
import { layDecal, rubble, type Decal } from './outpostfx';
import { AXE, CHOP, LASSO, MASK, NOON, REVEL, RINGS, TIMBER, TREE, verveOf, wanted, type Face, type Rove } from './rove';
import { bodyOf, heroOf, seen, type ArenaState } from './rules';
import { chip, glacier, rind, spike, spray } from './tidefx';

const PI = Math.PI, TAU = PI * 2, C01 = (x: number) => Math.min(1, Math.max(0, x)), S = (a: number, b: number, x: number) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k, up = (a: number, b: number, c: number, d: number, x: number) => S(a, b, x) * (1 - S(c, d, x));
const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, fr = (x: number) => x - Math.floor(x);
type V3 = [number, number, number];
/** 탈마다의 빛깔 (붉은 탈 · 검은 탈 · 흰 탈) */
export const FACE_HUE = [0xf04a34, 0x7a62e8, 0xffe9bd] as const;
const FOE = 0xff5a44, SAND = 0xd9b183, EARTH = 0x5d4a3a, AMBER = 0xffb63a, HOT = 0xfff3cf, ROPE = 0xd8b178, ICE = 0xa6e2ff, FOAM = 0xf0faff;
/** 손의 높이 (장면의 길이). 시구르의 도끼는 그의 키에 맞춘다 */
const HAND = 7.4, AXE_K = 6.9;

/* ───────────── 모양 ───────────── */
/** 밧줄 한 토막: 두 가닥으로 꼬인 굵은 줄. 길이 1 이 +x */
const cord = () => dye(new THREE.CylinderGeometry(1, 1, 1.12, 7, 4, false).rotateZ(PI / 2), (x, y, z) => { const k = 0.82 + 0.18 * Math.sin(Math.atan2(z, y) * 2 + x * 6); return [k, k, k, 1]; });
/** 편 가르는 테: 우리 것은 매끈하고 적의 것은 안쪽으로 톱니가 난다 */
const teeth = () => { const n = 40, P: number[] = [], C: number[] = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(b), 0, Math.sin(b), Math.cos(m) * 0.9, 0, Math.sin(m) * 0.9); C.push(1, 1, 1, 1, 1, 1, 0.2, 0.2, 0.2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
/** 정오의 시계판: 열두 눈금과 두 겹의 테 */
const dial = () => { const P: number[] = [], quad = (a: number, r0: number, r1: number, w: number) => { const c = Math.cos(a), s = Math.sin(a), p = (r: number, o: number) => [c * r - s * o, 0, s * r + c * o]; P.push(...p(r0, -w), ...p(r1, -w * 1.5), ...p(r0, w), ...p(r0, w), ...p(r1, -w * 1.5), ...p(r1, w * 1.5)); }; for (let i = 0; i < 60; i++) { const big = i % 5 === 0; quad(i / 60 * TAU, big ? 0.8 : 0.9, 0.95, big ? (i % 15 ? 0.011 : 0.019) : 0.0035); } for (let i = 0; i < 90; i++) for (const [r, w] of [[0.965, 0.012], [0.76, 0.004]]) { const a = i / 90 * TAU, b = (i + 1) / 90 * TAU, q = (t: number, R: number) => [Math.cos(t) * R, 0, Math.sin(t) * R]; P.push(...q(a, r), ...q(a, r + w), ...q(b, r), ...q(b, r), ...q(a, r + w), ...q(b, r + w)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return dye(g, () => [1, 1, 1, 1]); };
/** 해: 흰 속, 금빛 살, 뻗는 햇살 열여섯 가닥 */
const sun = () => { const disc = dye(new THREE.RingGeometry(0.001, 1, 48, 6), (x, y) => { const r = Math.hypot(x, y), k = S(0.55, 1, r); const rim = S(0.9, 0.93, r); return [mix(1, 0.5, rim), mix(mix(0.86, 0.5, k), 0.14, rim), mix(mix(0.42, 0.04, k), 0.02, rim), 1 - S(0.985, 1, r)]; }), P: number[] = [], C: number[] = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, w = i % 2 ? 0.045 : 0.075, l = i % 2 ? 1.6 : 2.15, p = (r: number, o: number) => [Math.cos(a + o) * r, Math.sin(a + o) * r, 0]; P.push(...p(1.12, -w), ...p(1.12, w), ...p(l, 0)); C.push(1, 0.62, 0.1, 1, 1, 0.62, 0.1, 1, 1, 0.42, 0.04, 0.25); } const ray = new THREE.BufferGeometry(); ray.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ray.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return { disc, ray }; };
/** 놀이판의 그림: 멍석 위의 삼태극과 오방색 테. 휜 경계가 톱니지지 않게 점마다 네 번 셈해 고른다 */
function mat(): THREE.DataTexture {
  const N = 384, D = new Uint8Array(N * N * 4), T: V3[] = [[0.62, 0.09, 0.07], [0.07, 0.16, 0.44], [0.72, 0.48, 0.1]], E: V3[] = [T[0], [0.78, 0.73, 0.62], T[1], T[2]];
  const at = (x: number, y: number): [number, number, number, number] => { const r = Math.hypot(x, y), w = Math.atan2(y, x), o = r > 0.44 && r < 0.47 || r > 0.845 && r < 0.862; if (r > 1) return [0, 0, 0, 0]; if (o) return [0.16, 0.09, 0.05, 0.9]; if (r <= 0.44) return [...T[Math.floor(fr((w + 3 * r / 0.44) / TAU + 1) * 3) % 3], 0.92]; if (r >= 0.862) return [...E[Math.floor(fr(w / TAU + 1) * 48) % 4], r > 0.975 ? 0.5 : 0.88]; const m = 0.72 + 0.16 * Math.sin(r * 170) + 0.12 * Math.sin(w * 60 + Math.floor(r * 27) * 2); return [0.5 * m, 0.35 * m, 0.18 * m, 0.78]; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const s = [0, 0, 0, 0]; for (const [a, b] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { const c = at((i + a) / N * 2 - 1, (j + b) / N * 2 - 1); for (let k = 0; k < 3; k++) s[k] += c[k] * c[3]; s[3] += c[3]; } const o = (j * N + i) * 4; for (let k = 0; k < 3; k++) D[o + k] = s[3] ? 255 * (s[k] / s[3]) ** (1 / 2.2) : 0; D[o + 3] = 255 * s[3] / 4; }
  const t = new THREE.DataTexture(D, N, N); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const court = () => dye(new THREE.RingGeometry(0.001, 1, 72, 12).rotateX(-PI / 2), () => [1, 1, 1, 1]);
/** 한삼과 띠가 도는 한 줄: 반지름 1 의 띠, 머리가 넓고 꼬리로 갈수록 가늘게 스러진다. y 는 -0.5~0.5 */
const ribbon = () => { const g = new THREE.PlaneGeometry(1, 1, 64, 4), P = g.attributes.position; dye(g, (x, y) => { const u = x + 0.5, f = 0.72 + 0.28 * Math.sin(u * 40 + y * 5) * Math.cos(y * 7); return [f, f, f, S(0, 0.5, u) * (1 - S(0.9, 1, u) * 0.4) * (1 - S(0.36, 0.5, Math.abs(y)))]; }); for (let i = 0; i < P.count; i++) { const u = P.getX(i) + 0.5, v = P.getY(i), a = (u - 1) * 3.6, w = 0.25 + 0.75 * S(0, 0.55, u), r = 1 + 0.05 * Math.sin(u * 23) * (1 - u) + v * 0.14; P.setXYZ(i, Math.cos(a) * r, v * w + 0.16 * Math.sin(u * 9) * (1 - 0.4 * u), Math.sin(a) * r); } return g; };
const murk = () => dye(new THREE.RingGeometry(0.02, 1, 48, 6).rotateX(-PI / 2), (x, _y, z) => [1, 1, 1, 1 - S(0.4, 1, Math.hypot(x, z))]);
const veil = (c: number) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false }); return m; };
/** 겨누는 선 (땅에 까는 띠): 가운데의 가는 심과 좁혀 드는 두 선, 흐르는 눈금. uN 은 겨눈 정도 0~1, uF 는 쏜 뒤 식는 정도 */
function sightMat(c: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetUnits: -2600, uniforms: { uC: { value: new THREE.Color(c) }, uN: { value: 0 }, uF: { value: 0 }, uA: { value: 1 }, uL: { value: 1 }, uT: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; uniform vec3 uC; uniform float uN,uF,uA,uL,uT; void main(){ float y=abs(vU.y*2.-1.),x=vU.x*uL; float half_=mix(.92,.16,uN); float side=smoothstep(.09,.0,abs(y-half_)); float core=smoothstep(.07,.0,y)*(.35+.65*uN); float fill=smoothstep(half_,half_-.5,y)*.2; float tick=step(.86,fract(x*.22-uT*1.6*(1.-uF)))*step(y,half_)*.5; float a=max(max(side,core),max(fill,tick*.7)); vec3 col=mix(uC,vec3(1.,.97,.86),core*.8);
 float burn=smoothstep(.34,.0,y)*(1.-uF)*(.6+.4*fract(sin(dot(floor(vec2(x*3.,y*4.)),vec2(12.9,78.2)))*43758.5)); if(uF>0.){ a=burn; col=mix(vec3(.13,.09,.06),uC,1.-smoothstep(0.,.35,uF)); } a*=uA*smoothstep(0.,.03,vU.x)*smoothstep(1.,.97,vU.x); gl_FragColor=vec4(col,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
}

interface Show { draw(now: number, real: number): void; dispose(): void; live: boolean }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V4 = new THREE.Vector3(), EYE = new THREE.Vector3(0, 0.85, 0.52), X1 = new THREE.Matrix4(), E1 = new THREE.Euler(), Q1 = new THREE.Quaternion();

export class RoveFx {
  private own: Array<{ dispose(): void }> = []; private root = new THREE.Group(); private kit: ReturnType<RoveFx['build']> | null = null; private crowds: Crowd[] = [];
  private shows = new Map<number, Show>(); private a!: ArenaState; private roots = new Map<number, THREE.Object3D>(); private marks = new Map<string, { d: Decal; live: boolean }>();
  private live = newLive();
  constructor(private st: FinaleStage, private lite = false) { this.root.name = 'rove'; }

  private build() {
    const k = <T extends { dispose(): void }>(g: T): T => { this.own.push(g); return g; }, flat = (add = false) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, fog: false, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, o: number) => { const c = k(new Crowd(g, m, this.lite ? Math.ceil(n * 0.6) : n, o)); this.root.add(c.mesh); this.crowds.push(c); return c; };
    this.st.world.add(this.root); const sheet = () => new THREE.PlaneGeometry(2, 2), s = sun();
    const mask = ([0, 1, 2] as const).map((i) => { const g = maskShape(i).clone(); g.computeBoundingBox(); const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3()), h = b.max.y - b.min.y; g.translate(-c.x, -c.y, -c.z).scale(1 / h, 1 / h, 1 / h); return k(g); });
    const G = {
      pond: k(pond(1)), murk: k(murk()), hoop: k(hoop(0.14)), rim: k(hoop(0.05)), teeth: k(teeth()), scar: k(stain(3, 0.25, 0.3)), dial: k(dial()), court: k(court()), mat: k(mat()), disc: k(s.disc), ray: k(s.ray), ribbon: k(ribbon()), mask, wood: k(paint(MASK_LOOK, this.live)), pine: k(pine(2, 13, 0.021, 0.18, 0.2)), giant: k(pine(5, 22, 0.027, 0.145, 0.27)), needle: k(needles()),
      mist: many(sheet(), spray(), 460, 9), low: many(sheet(), spray(), 260, 7), dust: many(soot(), flat(), 260, 6), glow: many(soot(), flat(true), 200, 11), spark: many(streak(), flat(true), 520, 12), ink: many(streak(), flat(), 420, 10),
      cord: many(cord(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, emissive: 0x2a1c0c }), 620, 1), lamp: many(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshBasicMaterial({ fog: false }), 60, 1),
      ice: many(spike(), glacier(), 260, 1), rind: many(rind(), new THREE.MeshBasicMaterial({ color: 0x06305c, side: THREE.BackSide, fog: false }), 260, 0), chip: many(chip(), new THREE.MeshStandardMaterial({ roughness: 0.35, emissive: 0x123a50, emissiveIntensity: 0.4, flatShading: true }), 320, 2), rock: many(rubble(), new THREE.MeshStandardMaterial({ roughness: 0.92 }), 200, 0),
    };
    for (const c of [G.ice, G.rock, G.cord]) c.mesh.castShadow = !this.lite; return G;
  }
  private get G() { return (this.kit ??= this.build()); }
  private y(x: number, y: number): number { return this.st.heightAt(x * this.st.unit, y * this.st.unit) || 0; }
  private hue(side: Side, c: number): number { return side === 'player' ? c : FOE; }
  /** 바닥 표시: 짙은 그늘 위에 편의 테. 적의 것은 톱니를 하나 더 두른다 */
  private ring(side: Side, p: { x: number; y: number }, r: number, c: number, extra: Array<[THREE.BufferGeometry, THREE.Material]> = []): Decal { const G = this.G; return layDecal(this.root, this.st, p, r, 0.16, [[G.murk, veil(0x120c08)], [G.rim, light(this.hue(side, c), 0, 2.6)], [side === 'player' ? G.rim : G.teeth, light(this.hue(side, c), 0, 2.4)], ...extra]); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: number, to = this.G.spark): void {
    V1.set(bx - ax, by - ay, bz - az); const l = V1.length(); if (l < 0.01) return; V1.multiplyScalar(1 / l); V4.crossVectors(EYE, V1); if (V4.lengthSq() < 1e-4) V4.set(0, 0, 1); V4.normalize(); V2.crossVectors(V1, V4); X1.makeBasis(V1, V4, V2); E1.setFromRotationMatrix(X1); to.put((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, l, w, 1, E1.x, E1.y, E1.z, c);
  }
  private puff(x: number, y: number, z: number, s: number, k: number, c: number, turn = 0, to = this.G.mist): void { if (k > 0.02) to.put(x, y, z, s, s * 0.88, k, LEAN, 0, turn, c); }
  private orb(x: number, y: number, z: number, s: number, c: number): void { this.G.glow.put(x, y, z, s, s, 1, LEAN, 0, 0, c); }
  /** 밧줄: 점들을 잇는 꼬인 줄 */
  private rope(L: V3[], r: number, c = ROPE): void { for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1]; V1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = V1.length(); if (l < 0.01) continue; Q1.setFromUnitVectors(V2.set(1, 0, 0), V1.multiplyScalar(1 / l)); E1.setFromQuaternion(Q1); this.G.cord.put((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, l, r, r, E1.x, E1.y, E1.z, c); } }
  /** 먼지와 튀는 돌 */
  private kickUp(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, c = SAND): void {
    if (t < 0 || t > 1) return; const e = 1 - (1 - t) ** 3; for (let i = 0; i < n * 2; i++) { const w = i * TAU / (n * 2) + rnd(i + seed), d = R * (0.3 + 0.85 * e * (0.8 + 0.3 * rnd(i + 2))); this.puff(x + Math.cos(w) * d, y + 0.8 + 2 * t * rnd(i + 4), z + Math.sin(w) * d, R * (0.2 + 0.24 * e) * (0.7 + 0.6 * rnd(i)), 0.75 * (1 - t), i % 3 ? c : EARTH, i, this.G.low); }
    for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, sp = R * (0.7 + 0.9 * rnd(i)), h = 15 * t * (1 + rnd(i + 3)) - 28 * t * t, s = (0.25 + 0.5 * rnd(i + 1)) * (1 - t); this.G.rock.put(x + Math.cos(w) * (R * 0.25 + sp * t), y + Math.max(0.2, h), z + Math.sin(w) * (R * 0.25 + sp * t), s, s, s, t * 8 + i, i, 0, i % 2 ? 0x4d443f : 0x9c8f84); }
  }
  private sparks(x: number, y: number, z: number, t: number, n: number, seed: number, c: number, dir: number | null = null, k = 1): void { if (t < 0 || t > 0.45) return; for (let i = 0; i < n; i++) { const w = dir === null ? i * 2.4 + seed : dir + (rnd(i + seed) - 0.5) * 1.6, sp = (12 + 24 * rnd(i + seed)) * k, u = (5 + 16 * rnd(i + 5)) * k, X = x + Math.cos(w) * sp * t, Y = y + u * t - 34 * t * t, Z = z + Math.sin(w) * sp * t, q = 0.05; this.seg(X, Y, Z, X + Math.cos(w) * sp * q, Y + (u - 68 * t) * q, Z + Math.sin(w) * sp * q, 0.4 * k * (1 - t / 0.45), i % 3 ? c : HOT); } }
  private shatter(x: number, y: number, z: number, R: number, t: number, n: number, seed: number, tall: number, dark = false): void {
    if (t < 0 || t > 1) return; for (let i = 0; i < n; i++) { const w = i * 2.4 + seed, sp = 5 + 13 * rnd(i + seed), o = R * Math.sqrt(rnd(i + 4)), h = Math.max(0.15, tall * rnd(i + 8) + (6 + 13 * rnd(i + 2)) * t - 34 * t * t), s = (0.25 + 0.7 * rnd(i + 6) ** 2) * (1 - S(0.6, 1, t)); this.G.chip.put(x + Math.cos(w) * (o + sp * Math.min(t, 0.6)), y + h, z + Math.sin(w) * (o + sp * Math.min(t, 0.6)), s * 0.6, s * 1.5, s * 0.5, i + t * 9, i * 2, t * 7, dark && i % 2 ? 0xb98a55 : i % 3 ? 0xbfe9ff : 0x5fb4e0); }
  }
  private thorn(x: number, y: number, z: number, w: number, lean: number, l: number, fat: number): void { const G = this.G; G.ice.put(x, y, z, l * fat, l, l * fat, 0, -w, -lean); G.rind.put(x, y, z, l * fat, l, l * fat, 0, -w, -lean); }
  /** 땅을 따라 까는 띠 (길이 1 이 len) */
  private strip(p: { x: number; y: number }, dir: number, len: number, wide: number, m: THREE.Material): THREE.Mesh { const g = new THREE.PlaneGeometry(1, 1, 40, 2), P = g.attributes.position, U = this.st.unit, cx = Math.cos(dir), cy = Math.sin(dir); for (let i = 0; i < P.count; i++) { const l = (P.getX(i) + 0.5) * len, o = P.getY(i) * wide, X = p.x + cx * l - cy * o, Y = p.y + cy * l + cx * o; P.setXYZ(i, X * U, this.y(X, Y) + 0.3, Y * U); } const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; this.root.add(o); return o; }

  /** 몸을 그릴 때마다: 모형이 읽을 값(지금 탈, 도끼가 떠났나, 되부르는 동작)을 적는다 */
  seat(a: ArenaState, u: UnitState, root: THREE.Object3D): void {
    const h = heroOf(a, u); if (!h) return; const k = h.def.key, D = root.userData; if (k === 'muyoung') D.mask = h.rove.mask; else if (k !== 'kaya' && k !== 'sigur') return;
    if (k === 'sigur') { D.axeOut = !!h.rove.axe; const c = u.cast; if (c && c.at !== D.castOn) { D.castOn = c.at; D.castAs = a.roves.some((p) => p.kind === 'back' && p.hero === h.id && Math.abs(p.born - c.at) < 0.02) ? { mech_sigur: 'sg_back' } : undefined; } }
    if (this.roots.get(u.uid) !== root) { if (this.roots.size > 24) this.roots.clear(); this.roots.set(u.uid, root); }
  }
  /** 영웅의 총구나 손의 자리. 아직 못 보았으면 가슴 앞 */
  private hand(p: Rove, dir: number, out: THREE.Vector3): THREE.Vector3 { const u = bodyOf(this.a, this.a.heroes[p.hero]), m = u && this.roots.get(u.uid)?.userData.muzzle as THREE.Object3D | undefined, U = this.st.unit; if (m) return m.getWorldPosition(out); const q = u?.pos ?? p.pos; return out.set(q.x * U + Math.cos(dir) * 6, this.y(q.x, q.y) + HAND, q.y * U + Math.sin(dir) * 6); }

  update(a: ArenaState, real: number): void {
    this.a = a; const now = a.b.time; if (!this.kit && !a.heroes.some((h) => h.def.key === 'kaya' || h.def.key === 'muyoung' || h.def.key === 'sigur')) return; this.live.uTime.value = real % 600;
    for (const s of this.shows.values()) s.live = false; for (const m of this.marks.values()) m.live = false; void this.G; for (const c of this.crowds) c.begin();
    for (const p of a.roves) { if (!inView(a, p) && !this.near(p)) continue; let s = this.shows.get(p.id); if (!s) { s = this.make(p); this.shows.set(p.id, s); } s.live = true; s.draw(now, real); }
    this.auras(a, now, real); for (const c of this.crowds) c.end(); for (const [id, s] of this.shows) if (!s.live) { s.dispose(); this.shows.delete(id); } for (const [k, m] of this.marks) if (!m.live) { m.d.dispose(); this.marks.delete(k); }
  }
  private near(p: Rove): boolean { const u = bodyOf(this.a, this.a.heroes[p.hero]); return !!u && seen(this.a, 'player', u); }
  private make(p: Rove): Show {
    switch (p.kind) { case 'lasso': return this.lasso(p); case 'smoke': return this.smoke(p); case 'aim': return this.aim(p); case 'noon': return this.noon(p); case 'turn': return this.turn(p); case 'whirl': return this.whirl(p); case 'toss': return this.toss(p); case 'revel': return this.revel(p); case 'axe': return this.axe(p); case 'back': return this.back(p); case 'chop': return this.chop(p); case 'ice': return this.frost(p); case 'timber': case 'tree': return this.tree(p); }
  }
  /** 몸에 딸린 것: 탈의 기운이 닿는 데, 수배된 적의 표적, 나이테 */
  private auras(a: ArenaState, now: number, real: number): void {
    const U = this.st.unit, G = this.G, mark = (key: string, make: () => Decal): Decal => { let m = this.marks.get(key); if (!m) this.marks.set(key, m = { d: make(), live: true }); m.live = true; return m.d; };
    for (const h of a.heroes) {
      const u = bodyOf(a, h); if (!u || u.hp <= 0 || !seen(a, 'player', u)) continue; const x = u.pos.x * U, z = u.pos.y * U, y = this.y(u.pos.x, u.pos.y);
      if (h.def.key === 'muyoung') {
        const f = h.rove.mask, d = mark(`m${h.id}${f}`, () => layDecal(this.root, this.st, u.pos, MASK.r, 0.14, [[G.rim, light(this.hue(h.side, FACE_HUE[f]), 0, 2)]])); d.move(u.pos); d.on(0, 0.16 + 0.04 * Math.sin(real * 2), 1);
        const n = verveOf(a, h); for (let i = 0; i < n; i++) { const w = i / n * TAU + real * 1.6, X = x + Math.cos(w) * 4, Z = z + Math.sin(w) * 4, Y = y + 1.6 + Math.sin(real * 3 + i); this.orb(X, Y, Z, 0.9, FACE_HUE[i % 3]); this.seg(X - Math.cos(w + PI / 2) * 2, Y, Z - Math.sin(w + PI / 2) * 2, X, Y, Z, 0.5, FACE_HUE[i % 3]); }
      }
      if (h.def.key === 'sigur' && h.rove.rings) { const n = h.rove.rings, d = mark(`r${h.id}`, () => layDecal(this.root, this.st, u.pos, 34, 0.14, [[G.murk, veil(0x1c120a)], ...[0, 1, 2].map((): [THREE.BufferGeometry, THREE.Material] => [G.rim, light(0xffc98a, 0, 2.4)])])); d.move(u.pos); d.on(0, 0.4 * n / RINGS.max); for (let i = 0; i < 3; i++) d.on(i + 1, C01(n / RINGS.max * 3 - i) * 0.6, 0.5 + 0.23 * i); }
      if (wanted(a, h)) { const d = mark(`w${h.id}`, () => layDecal(this.root, this.st, u.pos, u.radius + 24, 0.15, [[G.dial, veil(h.side === 'player' ? FOE : AMBER)]])); d.move(u.pos); d.on(0, 0.5 + 0.12 * Math.sin(real * 4), 1, real * 0.35); }
    }
    void now;
  }

  /* ───────────── 카야 ───────────── */
  private lasso(p: Rove): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, AMBER), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), h0 = new THREE.Vector3(), n = this.lite ? 26 : 38;
    return { live: true, draw: (now, real) => {
      const t = now - p.at, e = now - (p.gone || p.at + LASSO.stun), k = 1 - S(0, 0.5, e); if (p.gone && p.gone < p.at) { for (let i = 0; i < 3; i++) d.on(i, 0); return; }
      d.on(0, 0.55 * k); d.on(1, (t < 0 ? 0.35 + 0.3 * S(-0.45, 0, t) : 0.8) * k, 1); d.on(2, (t < 0 ? 0.4 : 0.7) * k, t < 0 ? mix(1.5, 1, S(-0.3, 0, t)) : 0.97); if (k <= 0) return; this.hand(p, p.dir, h0);
      const f = C01((t + 0.2) / 0.2); if (t < -0.2) return; // 놓기 전까지는 손 위에서 돈다 (모형이 그린다)
      const tight = t < 0 ? mix(0.5, 1, f) : mix(1, p.hits.length ? 0.3 : 0.62, S(0, 0.16, t)) + 0.03 * Math.sin(t * 40) * Math.exp(-t * 6), cx = mix(h0.x, x, f), cz = mix(h0.z, z, f), cy = t < 0 ? mix(h0.y, y + 0.6, f) + 7 * Math.sin(PI * f) : y + mix(0.6, p.hits.length ? 4.2 : 0.5, S(0, 0.14, t)), spin = t < 0 ? real * 22 : 0, tilt = (1 - f) * 0.5;
      const L: V3[] = []; for (let i = 0; i <= n; i++) { const w = i / n * TAU + spin, wob = 1 + 0.04 * Math.sin(w * 3 + p.id); L.push([cx + Math.cos(w) * R * tight * wob, cy + Math.sin(w) * tilt * R * 0.4 + 0.25 * Math.sin(w * 2), cz + Math.sin(w) * R * tight * wob]); } this.rope(L, 0.32 * k); if (t > 0 && p.hits.length) this.rope(L.map(([a, b, c]) => [x + (a - x) * 1.06, b - 1.1, z + (c - z) * 1.06]), 0.24 * k);
      // 손까지 이어진 줄: 날 때는 늘어지고, 조이면 팽팽하다
      const a = Math.atan2(h0.z - cz, h0.x - cx), sx = cx + Math.cos(a) * R * tight, sz = cz + Math.sin(a) * R * tight, T: V3[] = [], N = this.lite ? 12 : 20, sag = t < 0 ? 3 : 2.6 * (1 - S(0, 0.15, t)) + 6 * S(0, 0.4, e); for (let i = 0; i <= N; i++) { const v = i / N; T.push([mix(sx, h0.x, v), mix(cy, h0.y, v) - Math.sin(PI * v) * sag + (t < 0 ? Math.sin(v * 14 - real * 30) * 0.7 * (1 - v) : 0), mix(sz, h0.z, v)]); } if (e < 0.25) this.rope(T, 0.24 * k);
      if (t >= 0) { this.kickUp(x, y, z, R * 0.9, t / 0.7, this.lite ? 7 : 12, p.id); for (const q of p.hits) this.sparks(q.x * U, this.y(q.x, q.y) + 5, q.y * U, t, 8, q.x, AMBER); }
    }, dispose: () => d.dispose() };
  }
  /** 연막: 모래 먼지가 낮게 깔려 돌고(안에 선 몸이 비치게 가운데는 옅다), 구른 길을 따라 한 줄이 남는다 */
  private smoke(p: Rove): Show {
    const U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, SAND), x = p.pos.x * U, z = p.pos.y * U, n = this.lite ? 26 : 46;
    return { live: true, draw: (now, real) => {
      const t = now - p.at, e = now - (p.gone || p.until), k = S(0, 0.25, t) * (1 - S(-0.3, 0.9, e)); d.on(0, 0.5 * k); d.on(1, 0.55 * k); d.on(2, 0.4 * k, 0.98);
      const g = 1 - (1 - C01(t / 0.45)) ** 3; for (let i = 0; i < n; i++) { const lift = R * 0.12; const w = i * 2.4 + real * (0.25 + 0.2 * rnd(i)) * (i % 2 ? 1 : -1), o = R * g * Math.sqrt((i + 0.5) / n) * 0.94, X = p.pos.x + Math.cos(w) * o / U, Y = p.pos.y + Math.sin(w) * o / U, up1 = 1.4 + 3.4 * rnd(i + 5) * (1 - o / R * 0.6) + 0.6 * Math.sin(real + i); this.puff(X * U, this.y(X, Y) + up1 + lift, Y * U, R * (0.3 + 0.16 * rnd(i + 8)) * (0.6 + 0.4 * g), mix(0.1, 0.42, S(0.5, 0.85, o / R)) * k, i % 4 === 0 ? 0x8a6a4c : i % 3 ? SAND : 0xf0dcb8, w * 0.5, up1 < 2.6 ? this.G.low : this.G.mist); }
      if (t < 0.8) for (let i = 0; i < 12; i++) { const v = i / 11, X = mix(p.from.x, p.to.x, v), Y = mix(p.from.y, p.to.y, v), q = C01((t - v * 0.25) / 0.55); if (q > 0 && q < 1) this.puff(X * U, this.y(X, Y) + 1 + 2 * q, Y * U, 2 + 3 * q, 0.7 * (1 - q), i % 2 ? SAND : 0xb08a62, i, this.G.low); }
      void x; void z;
    }, dispose: () => d.dispose() };
  }
  /** 정조준: 두 선이 가운데로 좁혀 들고, 0.7초에 한 줄기가 지나간 자리가 탄다 */
  private aim(p: Rove): Show {
    const U = this.st.unit, c = this.hue(p.side, AMBER), full = p.r, m = sightMat(c), o = this.strip(p.pos, p.dir, full, p.wide * 2, m), h0 = new THREE.Vector3(), h1 = new THREE.Vector3(); m.uniforms.uL.value = full * U; let shot = false;
    return { live: true, draw: (now, real) => {
      const t = now - p.at, born = now - p.born, cut = p.gone && !p.n; if (p.n && !shot) { shot = true; this.hand(p, p.dir, h1); if (p.r < full) { o.scale.set(1, 1, 1); m.uniforms.uL.value = full * U; } } m.uniforms.uT.value = real; m.uniforms.uN.value = S(0, 0.62, born);
      if (!shot) { m.uniforms.uA.value = S(0, 0.12, born) * (cut ? 1 - S(0, 0.3, now - p.gone) : 1); if (cut) return; this.hand(p, p.dir, h0); const f = 0.6 + 0.4 * Math.sin(real * 30); this.orb(h0.x, h0.y, h0.z, 0.8 + 1.4 * S(0.2, 0.7, born) * f, c); const ex = p.to.x * U, ez = p.to.y * U; this.seg(h0.x, h0.y, h0.z, ex, this.y(p.to.x, p.to.y) + 3.5, ez, 0.16 + 0.22 * S(0.3, 0.7, born), c); return; }
      m.uniforms.uF.value = C01(0.02 + t / 1.5); m.uniforms.uA.value = 1 - S(1, 1.6, t); const ex = p.to.x * U, ez = p.to.y * U, ey = this.y(p.to.x, p.to.y) + (p.r < full ? 6 : 2.5), k = 1 - S(0.03, 0.26, t);
      if (k > 0) { this.seg(h1.x, h1.y, h1.z, ex, ey, ez, 2.6 * k, c); this.seg(h1.x, h1.y, h1.z, ex, ey, ez, 1.0 * k, HOT); this.orb(h1.x, h1.y, h1.z, 6 * k, AMBER); this.orb(ex, ey, ez, 7 * k, c); }
      const N = this.lite ? 14 : 26; for (let i = 0; i < N; i++) { const v = (i + 0.5) / N, q = C01(t / (0.7 + 0.5 * rnd(i))); if (q >= 1) continue; this.puff(mix(h1.x, ex, v) + (rnd(i) - 0.5) * 2 * q, mix(h1.y, ey, v) + 2.2 * q, mix(h1.z, ez, v) + (rnd(i + 9) - 0.5) * 2 * q, 0.7 + 1.9 * q, 0.6 * (1 - q), i % 3 ? 0xe8dcc8 : 0x8d7c6a, i); }
      for (const q of p.hits) { this.sparks(q.x * U, this.y(q.x, q.y) + 5.5, q.y * U, t, this.lite ? 10 : 18, q.x, AMBER, p.dir, 1.3); } if (p.r < full) this.kickUp(ex, this.y(p.to.x, p.to.y), ez, 5, t / 0.7, 7, p.id); else this.kickUp(ex, ey - 2, ez, 3.4, t / 0.6, 6, p.id);
    }, dispose: () => { o.removeFromParent(); o.geometry.dispose(); m.dispose(); } };
  }
  /** 정오: 시계판이 깔리고 해가 머리 위에 선다. 한 발마다 눈금 하나가 타오르고 총알이 곧게 난다 */
  private noon(p: Rove): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, AMBER, [[G.dial, veil(p.side === 'player' ? 0xffc654 : 0xff8a5a)], [G.pond, light(0xff9a2a, 0, 1.4)]]), sm = [veil(0xffffff), veil(0xffffff)], g = new THREE.Group(), disc = new THREE.Mesh(G.disc, sm[0]), ray = new THREE.Mesh(G.ray, sm[1]), h0 = new THREE.Vector3(), from: THREE.Vector3[] = [];
    for (const o of [disc, ray]) { o.renderOrder = 13; o.frustumCulled = false; g.add(o); } sm.forEach((m) => { m.depthTest = false; }); g.rotation.x = -0.75; this.root.add(g);
    return { live: true, draw: (now, real) => {
      const t = now - p.born, cut = p.gone && p.n < NOON.n, e = now - (p.gone || p.until), k = S(0, 0.35, t) * (1 - S(cut ? 0 : 0.1, cut ? 0.35 : 0.9, e)), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y); d.move(p.pos);
      const beat = p.hits.length ? Math.exp(-(now - p.hits[p.hits.length - 1].at) * 9) : 0, open = 1 - (1 - C01(t / 0.45)) ** 3; d.on(0, 0.55 * k, 1.04); d.on(1, 0.9 * k, open); d.on(2, 0.6 * k, open * 0.975); d.on(3, 0.75 * k, open, -PI / 2 * (1 - S(0, NOON.late, t))); d.on(4, (0.22 + 0.3 * beat) * k, 0.95 * open);
      // 해가 동쪽 낮은 데서 떠올라 정수리에 선다
      const s = S(0.05, NOON.late, t), wx = mix(-26, 0, s), hy = mix(12, 25, Math.sin(s * PI / 2)); g.visible = k > 0.01; g.position.set(x + wx, y + hy, z - 3); const big = (3.6 + 1.1 * s + 0.9 * beat) * (0.4 + 0.6 * k); g.scale.setScalar(big); ray.rotation.z = real * 0.5; const rs = 1 + 0.12 * Math.sin(real * 6) + 0.35 * beat; ray.scale.set(rs, rs, 1); sm[0].opacity = k; sm[1].opacity = 0.9 * k * S(0.2, 0.7, t); this.orb(x + wx, y + hy, z - 3, big * 2.5, 0x8a4208);
      for (let i = 0; i < (this.lite ? 6 : 10); i++) { const w = i / 10 * TAU + 0.3, r0 = R * 0.5 * rnd(i + 4) * s; this.seg(x + wx, y + hy, z - 3, x + Math.cos(w) * r0, y + 0.5, z + Math.sin(w) * r0, 1.7 * k * s, 0x6e3d0c); } // 내리꽂히는 볕
      for (let i = 0; i < 14; i++) { const v = fr(real * 0.5 + rnd(i)), w = i * 2.4, o = R * (0.2 + 0.75 * rnd(i + 3)); this.seg(x + Math.cos(w) * o, y + 1 + 7 * v, z + Math.sin(w) * o, x + Math.cos(w) * o, y + 2.2 + 7 * v, z + Math.sin(w) * o, 0.3 * k * Math.sin(PI * v), AMBER); } // 아지랑이와 먼지
      p.hits.forEach((q, i) => { const f = now - q.at; if (!from[i]) this.hand(p, Math.atan2(q.y - p.pos.y, q.x - p.pos.x), from[i] = new THREE.Vector3()); if (f > 1) return; h0.copy(from[i]); const X = q.x * U, Z = q.y * U, Y = this.y(q.x, q.y) + 6, b = 1 - S(0.02, 0.2, f); if (b > 0) { this.seg(h0.x, h0.y, h0.z, X, Y, Z, 2 * b, this.hue(p.side, AMBER)); this.seg(h0.x, h0.y, h0.z, X, Y, Z, 0.75 * b, HOT); this.orb(h0.x, h0.y, h0.z, 4.6 * b, AMBER); this.orb(X, Y, Z, 5 * b, 0xff8a2a); }
        for (let j = 0; j < 9; j++) { const v = (j + 0.5) / 9, g1 = C01(f / 0.8); this.puff(mix(h0.x, X, v), mix(h0.y, Y, v) + 1.6 * g1, mix(h0.z, Z, v), 0.6 + 1.2 * g1, 0.45 * (1 - g1), 0xe9dcc6, j); } this.sparks(X, Y, Z, f, 11, i * 7, AMBER, Math.atan2(q.y - p.pos.y, q.x - p.pos.x)); });
    }, dispose: () => { d.dispose(); g.removeFromParent(); sm.forEach((m) => m.dispose()); } };
  }

  /* ───────────── 무영 ───────────── */
  /** 떠 있는 탈 하나 */
  private face(i: Face): { o: THREE.Mesh; at: (x: number, y: number, z: number, s: number, tilt?: number, turn?: number, roll?: number) => void; drop: () => void } { const o = new THREE.Mesh(this.G.mask[i], this.G.wood); o.frustumCulled = false; o.castShadow = !this.lite; o.visible = false; this.root.add(o); return { o, at: (x, y, z, s, tilt = -0.45, turn = 0, roll = 0) => { o.visible = s > 0.02; o.position.set(x, y, z); o.scale.setScalar(Math.max(0.001, s)); o.rotation.set(tilt, turn, roll, 'YXZ'); }, drop: () => { o.removeFromParent(); } }; }
  /** 탈이 우는 순간의 고리. 붉은 탈은 불티, 검은 탈은 내리꽂히는 먹빛 줄, 흰 탈은 피어오르는 흰 꽃잎 */
  private cry(x: number, y: number, z: number, R: number, t: number, f: Face, k = 1): void {
    if (t < 0 || t > 0.9) return; const G = this.G, v = C01(t / 0.55), e = 1 - (1 - v) ** 3, c = FACE_HUE[f], n = this.lite ? 14 : 26;
    for (let i = 0; i < n; i++) { const w = i / n * TAU + f, o = R * (0.2 + 0.8 * e), X = x + Math.cos(w) * o, Z = z + Math.sin(w) * o; if (v < 1) this.puff(X, y + 1.3, Z, R * 0.13 * (1 + v), 0.65 * (1 - v) * k, f === 1 ? 0x2a2050 : i % 2 ? c : 0xffffff, w, G.low);
      if (f === 0) this.seg(X, y + 1 + 9 * t * rnd(i), Z, X + Math.cos(w) * 2.6, y + 2.4 + 9 * t * rnd(i), Z + Math.sin(w) * 2.6, 0.7 * (1 - v) * k, i % 3 ? c : 0xffc25a);
      else if (f === 1) { const h = 9 * (1 - S(0, 0.22, t)) + 1; this.seg(X, y + h + 5, Z, X, y + 0.3, Z, 0.9 * (1 - S(0.2, 0.55, t)) * k, 0x1a1236, G.ink); this.seg(X, y + h + 4, Z, X, y + 0.3, Z, 0.4 * (1 - S(0.2, 0.55, t)) * k, 0xa594ff); }
      else { const h = 1 + 8 * t * (0.6 + rnd(i)), s = 0.55 * (1 - S(0.4, 0.9, t)) * k; G.chip.put(X + Math.sin(t * 6 + i), y + h, Z, s, s * 0.35, s * 0.8, t * 5 + i, i, t * 3, i % 4 ? 0xfffaf0 : 0xffd9a8); } }
    this.orb(x, y + 2, z, R * 0.5 * (1 - v) * k, f === 1 ? 0x4a36a8 : c);
  }
  private turn(p: Rove): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = FACE_HUE[p.face], d = this.ring(p.side, p.pos, p.r, c, [[G.hoop, light(c, 0, 2.6)]]), f = this.face(p.face);
    return { live: true, draw: (now) => { const t = now - p.at, x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), k = 1 - S(0.3, 0.8, t), o = t < 0 ? 0.15 : 0.15 + 0.85 * (1 - (1 - C01(t / 0.3)) ** 3); d.move(p.pos); d.on(0, 0.5 * k); d.on(1, 0.8 * k, o); d.on(2, 0.5 * k, o * 0.97); d.on(3, t < 0 ? 0 : 0.8 * (1 - S(0, 0.5, t)), o);
      const g = up(-0.02, 0.14, 0.4, 0.8, t); f.at(x, y + 17 + 5 * S(0, 0.8, t), z, 7.5 * g * (1 + 0.15 * Math.exp(-Math.max(0, t) * 8)), -0.5, 0.25 * Math.sin(t * 5)); if (g > 0) this.orb(x, y + 17 + 5 * S(0, 0.8, t), z - 1.5, 7 * g, p.face === 1 ? 0x4a36a8 : c); this.cry(x, y, z, R, t, p.face);
    }, dispose: () => { d.dispose(); f.drop(); } };
  }
  /** 맴돌기: 흰 한삼 두 줄과 붉은 띠, 푸른 띠가 층을 이루어 돈다 */
  private whirl(p: Rove): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, d = this.ring(p.side, p.pos, p.r, 0xfff0d8), L = ([[0xfffaf0, 1, 5.2, 4.6, 0], [0xfffaf0, 0.94, 7.4, 4.2, PI], [0xe23a2c, 0.7, 3.4, 1.7, 1.2], [0x2f5fd8, 0.66, 6.4, 1.6, 4.2]] as const).map(([c, r, y, w, a]) => { const m = veil(c); m.opacity = 1; const o = new THREE.Mesh(G.ribbon, m); o.frustumCulled = false; o.renderOrder = 9; this.root.add(o); return { o, m, r, y, w, a }; });
    return { live: true, draw: (now, real) => { const t = now - p.at, e = now - (p.gone || p.until), k = S(0, 0.25, t) * (1 - S(-0.1, 0.3, e)), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), v = t < 0 ? 0 : fr(t / 0.5), beat = e < 0 ? Math.exp(-v * 5) : 0; d.move(p.pos); d.on(0, 0.45 * k); d.on(1, (0.5 + 0.4 * beat) * k); d.on(2, 0.6 * beat * k, 0.55 + 0.45 * S(0, 0.6, v));
      for (const q of L) { q.o.visible = k > 0.01; q.o.position.set(x, y + q.y + 0.5 * Math.sin(real * 7 + q.a), z); q.o.rotation.set(0.1 * Math.sin(real * 5 + q.a), -(t * TAU * 2 + q.a), 0.1 * Math.cos(real * 4 + q.a), 'XZY'); const s = R * q.r * (0.5 + 0.5 * k) * (1 + 0.05 * beat); q.o.scale.set(s, q.w, s); q.m.opacity = 0.95 * k; }
      for (let i = 0; i < (this.lite ? 10 : 18); i++) { const w = i * 2.4 + t * 9, g = fr(real * 1.4 + rnd(i)), o = R * (0.4 + 0.6 * g); this.puff(x + Math.cos(w) * o, y + 0.8 + 1.6 * g, z + Math.sin(w) * o, 1.6 + 2 * g, 0.5 * k * Math.sin(PI * g), i % 3 ? 0xe9dcc6 : 0xa08870, w, G.low); } for (const q of p.hits) this.sparks(q.x * U, this.y(q.x, q.y) + 5, q.y * U, now - q.at, 6, q.x, 0xffdca0);
    }, dispose: () => { d.dispose(); for (const q of L) { q.o.removeFromParent(); q.m.dispose(); } } };
  }
  private toss(p: Rove): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, c = FACE_HUE[p.face], d = this.ring(p.side, p.pos, p.r, c, [[G.hoop, light(c, 0, 2.6)]]), f = this.face(p.face), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), fx = p.from.x * U, fz = p.from.y * U, fy = this.y(p.from.x, p.from.y) + HAND;
    return { live: true, draw: (now, real) => { const t = now - p.at, k = 1 - S(0.5, 1.1, t); if (p.gone && p.gone < p.at) { for (let i = 0; i < 4; i++) d.on(i, 0); f.o.visible = false; return; } d.on(0, 0.55 * k); d.on(1, (t < 0 ? 0.5 : 0.8) * k); d.on(2, 0.5 * k, t < 0 ? mix(1.4, 0.98, S(-0.4, 0, t)) : 0.98); d.on(3, t < 0 ? 0 : 0.8 * (1 - S(0, 0.45, t)), 0.2 + 0.8 * S(0, 0.35, t));
      const v = C01((t + 0.25) / 0.25); if (t < -0.25) { f.o.visible = false; return; } // 놓기 전에는 손에 있다
      if (t < 0) { const X = mix(fx, x, v), Z = mix(fz, z, v), Y = mix(fy, y + 3, v) + 8 * Math.sin(PI * v); f.at(X, Y, Z, mix(2, 7, v), -0.45, 0, real * 26); for (let i = 1; i < 8; i++) { const q = Math.max(0, v - i * 0.05), q0 = Math.max(0, v - (i + 1) * 0.05), P = (s: number): V3 => [mix(fx, x, s), mix(fy, y + 3, s) + 8 * Math.sin(PI * s), mix(fz, z, s)]; this.seg(...P(q0), ...P(q), 2.4 * (1 - i / 8), c); } return; }
      const b = Math.exp(-t * 7) * Math.sin(t * 26); f.at(x, y + 5 + 2.5 * S(0, 0.5, t), z, 10.5 * k * (1 + 0.18 * b), -0.7, 0, 0.1 * b); this.cry(x, y, z, R, t, p.face, 1.1); this.kickUp(x, y, z, R * 0.7, t / 0.6, 7, p.id);
    }, dispose: () => { d.dispose(); f.drop(); } };
  }
  /** 놀이판: 등불을 매단 줄이 둘러서고, 세 탈이 판 위를 돌다가 차례로 앞으로 나와 운다 */
  private revel(p: Rove): Show {
    const G = this.G, U = this.st.unit, R = p.r * U, cm = veil(0xffffff); cm.map = G.mat; const d = this.ring(p.side, p.pos, p.r, 0xffc860, [[G.court, cm], [G.hoop, light(0xffffff, 0, 2.2)], [G.hoop, light(0xffffff, 0, 2.2)]]), F = ([0, 1, 2] as const).map((i) => this.face(i)), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), n = 12;
    const post = Array.from({ length: n }, (_, i): [number, number, number] => { const w = (i + 0.5) / n * TAU, X = p.pos.x + Math.cos(w) * p.r * 0.97, Y = p.pos.y + Math.sin(w) * p.r * 0.97; return [X * U, this.y(X, Y), Y * U]; });
    return { live: true, draw: (now, real) => { const t = now - p.at, e = now - (p.gone || p.until), k = S(-0.1, 0.3, t) * (1 - S(-0.1, 0.6, e)), g = 1 - (1 - C01((t + 0.1) / 0.4)) ** 3; if (p.gone && p.gone < p.at) { d.root.visible = false; return; }
      const q = t - REVEL.first, turn = Math.min(REVEL.n - 1, Math.floor(q / REVEL.every)), v = q < 0 || turn < 0 ? 9 : q - turn * REVEL.every, who = ((turn % 3) + 3) % 3 as Face, beat = Math.exp(-v * 5); d.on(0, 0.7 * k, 1.05); d.on(1, 0.95 * k, g); d.on(2, 0.7 * k, g * 0.975); d.on(3, 0.85 * k, g, t * 0.12); for (const i of [4, 5]) { const s = C01((v - (i - 4) * 0.12) / 0.55); (d.root.children[i] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.color.setHex(FACE_HUE[who]); d.on(i, s >= 1 || v > 2 ? 0 : 0.75 * (1 - s) * k, 0.15 + 0.85 * (1 - (1 - s) ** 2)); }
      // 등불 줄
      if (k > 0.02) for (let i = 0; i < n; i++) { const a = post[i], b = post[(i + 1) % n], h = 11 * k, pts: V3[] = []; this.rope([[a[0], a[1] - 0.3, a[2]], [a[0], a[1] + h, a[2]]], 0.26, 0x5a3b26); for (let j = 0; j <= 6; j++) { const s = j / 6; pts.push([mix(a[0], b[0], s), mix(a[1], b[1], s) + h - 2.4 * Math.sin(PI * s) + 0.25 * Math.sin(real * 2 + i + s * 3), mix(a[2], b[2], s)]); } if (!this.lite) this.rope(pts, 0.1, 0x7a5a3a); for (const j of [2, 4]) { const s = pts[j], c = (i + (j >> 1)) % 2 ? 0xff6a3c : 0x5f9cff, r = 0.95 * k * (1 + 0.12 * beat); G.lamp.put(s[0], s[1] - 1.2, s[2], r, r * 1.2, r, 0, 0, 0, c); this.orb(s[0], s[1] - 1.2, s[2], 2.6 * k, c); } }
      // 세 탈: 판 위를 천천히 돌다가 제 차례에 가운데로 나와 커진다
      for (const i of [0, 1, 2] as const) { const w = t * 0.55 + i * TAU / 3 + 0.4, on = i === who && v < REVEL.every ? up(0, 0.09, 0.55, 1.15, v) : 0, X = x + Math.cos(w) * R * 0.5 * (1 - 0.85 * on), Z = z + Math.sin(w) * R * 0.42 * (1 - 0.85 * on), Y = y + mix(12.5, 19, on) + 0.9 * Math.sin(real * 2.2 + i * 2), s = (8.2 + 7.5 * on * (1 + 0.1 * Math.sin(v * 34) * beat)) * k; F[i].at(X, Y, Z, s, mix(-0.4, -0.55, on), 0.3 * Math.sin(real * 1.7 + i * 2) * (1 - on), 0.16 * Math.sin(real * 2.6 + i) + 0.1 * on * Math.sin(v * 30) * beat); this.orb(X, Y, Z - 1.5, s * (0.72 + 0.3 * on), i === 1 ? 0x3a2a90 : FACE_HUE[i]);
        for (let j = 0; j < 3; j++) this.seg(X + (j - 1) * s * 0.22, Y - s * 0.5, Z, X + (j - 1) * s * 0.3 + Math.sin(real * 3 + j + i) * 1.4, Y - s * (0.95 + 0.12 * j), Z, 0.9 * k, [0xc8342a, 0xf4ecd8, 0x2a50b8][j], G.ink); } // 탈 끝에 매단 띠
      if (v < 1 && k > 0.2) this.cry(x, y, z, R, v, who, 1.2); for (const h of p.hits) if (who === 0) this.sparks(h.x * U, this.y(h.x, h.y) + 5, h.y * U, now - h.at, 6, h.x, 0xff7a3a);
      for (let i = 0; i < 18; i++) { const s = fr(real * 0.35 + rnd(i)), w = i * 2.4 + real * 0.3, o = R * Math.sqrt(rnd(i + 3)); this.seg(x + Math.cos(w) * o, y + 1 + 12 * s, z + Math.sin(w) * o, x + Math.cos(w) * o + 0.4, y + 2 + 12 * s, z + Math.sin(w) * o, 0.34 * k * Math.sin(PI * s), FACE_HUE[i % 3]); }
    }, dispose: () => { d.dispose(); F.forEach((f) => f.drop()); } };
  }

  /* ───────────── 시구르 ───────────── */
  /** 도끼 한 자루. mid 는 도는 한가운데가 원점, 아니면 날끝이 원점 */
  private blade(): { o: THREE.Group; spin: THREE.Group; drop: () => void } { const A = axeMesh(this.live), o = new THREE.Group(), spin = new THREE.Group(); A.o.traverse((q) => { (q as THREE.Mesh).castShadow = !this.lite && (q as THREE.Mesh).castShadow; }); A.o.position.z = -AXE_HEAD * 0.62; spin.add(A.o); spin.scale.setScalar(AXE_K); o.add(spin); this.root.add(o); return { o, spin, drop: () => { o.removeFromParent(); A.dispose(); } }; }
  /** 도는 도끼가 남기는 서릿발 */
  private wake(x: number, y: number, z: number, dir: number, a: number, k: number, c: number): void { const cx = Math.cos(dir), cz = Math.sin(dir), P = (w: number, r: number): V3 => [x + cx * Math.cos(w) * r, y + Math.sin(w) * r, z + cz * Math.cos(w) * r]; for (const o of [0, PI]) for (let i = 0; i < 7; i++) this.seg(...P(a + o - (i + 1) * 0.24, 5.4), ...P(a + o - i * 0.24, 5.4), 1.9 * (1 - i / 7) * k, i < 2 ? 0xe8faff : c); }
  private axe(p: Rove): Show {
    const G = this.G, U = this.st.unit, B = this.blade(), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), fx = p.from.x * U, fz = p.from.y * U, fy = this.y(p.from.x, p.from.y) + HAND, dir = Math.atan2(z - fz, x - fx), d = this.ring(p.side, p.pos, AXE.slowR, ICE, [[G.scar, veil(0xcfeefb)], [G.hoop, light(ICE, 0, 2.4)]]), R = p.r * U;
    return { live: true, draw: (now, real) => { const t = now - p.at, gone = p.gone ? now - p.gone : -1, k = p.gone ? 1 - S(0, 0.5, gone) : 1; const fly = C01((t + AXE.fly - 0.13) / (AXE.fly - 0.13)); B.o.visible = gone < 0 && t > 0.13 - AXE.fly; if (p.gone && p.gone < p.at) { for (let i = 0; i < 5; i++) d.on(i, 0); return; }
      d.on(0, 0.45 * k * S(-0.1, 0.2, t)); d.on(1, (t < 0 ? 0.35 : 0.6) * k, t < 0 ? p.r / AXE.slowR : mix(p.r / AXE.slowR, 1, S(0, 0.3, t))); d.on(2, 0.4 * k * S(0, 0.2, t), 0.98); d.on(3, 0.5 * k * S(0, 0.4, t), 0.85 * S(0, 0.5, t)); const pu = fr(t / 1.2); d.on(4, t < 0 ? 0 : 0.4 * k * (1 - pu), 0.2 + 0.8 * pu);
      if (t < 0) { const v = fly, X = mix(fx, x, v), Z = mix(fz, z, v), Y = mix(fy, y + 5, v) + 5 * Math.sin(PI * v), a = -v * TAU * 1.5; B.o.position.set(X, Y, Z); B.o.rotation.set(0, PI / 2 - dir, 0); B.spin.rotation.set(a - PI / 2, 0, 0); if (B.o.visible) this.wake(X, Y, Z, dir, a + PI / 2 + PI, 1, ICE); return; }
      // 꽂힌 도끼: 날이 땅에 박히고 자루는 던진 이 쪽으로 비스듬히 선다. 박힌 순간 부르르 떤다
      const sh = Math.exp(-t * 7) * Math.sin(t * 60) * 0.14; B.o.position.set(x, y + 3.0, z); B.o.rotation.set(0, -PI / 2 - dir, 0); B.spin.rotation.set(0.62 + sh, 0, 0); (B.spin.children[0] as THREE.Object3D).position.set(0, -0.3, -AXE_HEAD); if (gone < 0) { B.spin.rotation.x = PI - 0.75 + sh; B.o.position.y = y + 1.6; }
      this.kickUp(x, y, z, R, t / 0.7, this.lite ? 7 : 12, p.id, 0xcfe4ee); this.sparks(x, y + 2, z, t, 14, p.id, ICE); const grow = S(0, 0.25, t) * k; for (let i = 0; i < 9; i++) { const w = i / 9 * TAU + p.id, o = 2 + 2.6 * rnd(i); this.thorn(x + Math.cos(w) * o, y - 0.3, z + Math.sin(w) * o, w, 0.5 + 0.3 * rnd(i + 3), (1.6 + 2.6 * rnd(i + 5)) * grow, 1.3); }
      const Q = AXE.slowR * U; for (let i = 0; i < 12; i++) { const w = i * 2.4 + real * 0.4, s = fr(real * 0.4 + rnd(i)), o = Q * (0.25 + 0.7 * s); this.puff(x + Math.cos(w) * o, y + 0.9, z + Math.sin(w) * o, 2.4 + 2 * s, 0.4 * k * Math.sin(PI * s) * S(0, 0.4, t), i % 3 ? FOAM : 0x9fd0e8, w, G.low); }
      const L = 1 - S(-1, 0, now - p.until) * (0.5 + 0.5 * Math.sin(real * 20)); if (gone < 0) this.orb(x, y + 3.5, z, 4.4 * L, 0x2f8fd0);
    }, dispose: () => { d.dispose(); B.drop(); } };
  }
  /** 되부른 도끼: 가로로 돌며 주인에게 곧장 날아온다 */
  private back(p: Rove): Show {
    const U = this.st.unit, B = this.blade(), T: V3[] = []; let lx = p.pos.x, ly = p.pos.y;
    return { live: true, draw: (now, real) => { const e = p.gone ? now - p.gone : -1; lx = mix(lx, p.pos.x, 0.6); ly = mix(ly, p.pos.y, 0.6); const x = lx * U, z = ly * U, y = this.y(lx, ly) + mix(3, HAND, S(0, 0.2, now - p.born)); B.o.visible = e < 0; if (e < 0) { const a = -real * 24; B.o.position.set(x, y, z); B.o.rotation.set(0.12, a, 0.1); B.spin.rotation.set(0, 0, PI / 2); T.push([x, y, z]); if (T.length > 16) T.shift(); for (const o of [0, PI]) for (let i = 0; i < 7; i++) { const w = -a + PI / 2 + o + i * 0.24, q = w + 0.24, r = 5.2; this.seg(x + Math.cos(q) * r, y, z + Math.sin(q) * r, x + Math.cos(w) * r, y, z + Math.sin(w) * r, 1.9 * (1 - i / 7), i < 2 ? 0xe8faff : this.hue(p.side, ICE)); } } else if (T.length) { if (e < 0.4) this.sparks(x, y, z, e, 10, p.id, ICE); T.shift(); }
      for (let i = 0; i + 1 < T.length; i++) { const k = i / T.length; this.seg(...T[i], ...T[i + 1], 3 * k, 0x3f9ad8); this.puff(T[i][0], T[i][1] - 2.4 + rnd(i), T[i][2], 1.6 + 1.6 * (1 - k), 0.5 * k, i % 2 ? FOAM : 0x9fd0e8, i); } for (const q of p.hits) { this.shatter(q.x * U, this.y(q.x, q.y), q.y * U, 1.6, (now - q.at) / 0.8, 8, q.x, 6); }
    }, dispose: () => B.drop() };
  }
  /** 장작 패기: 도끼가 박힌 데서 앞으로 땅이 갈라지고 쪼개진 조각이 튄다 */
  private chop(p: Rove): Show {
    const U = this.st.unit, G = this.G, R = p.r * U, cx = Math.cos(p.dir), cz = Math.sin(p.dir), x = p.pos.x * U, z = p.pos.y * U, d = this.ring(p.side, { x: p.pos.x + cx * p.r * 0.55, y: p.pos.y + cz * p.r * 0.55 }, p.r * 0.62, 0xffd9a0, [[G.scar, veil(0x1a120c)]]), n = this.lite ? 5 : 7;
    return { live: true, draw: (now) => { const t = now - p.at, k = 1 - S(0.5, 1.3, t); if (t < 0) { d.on(1, 0.35 * S(-0.35, 0, t)); return; } d.on(0, 0.35 * k); d.on(1, 0.7 * (1 - S(0, 0.6, t)), 0.6 + 0.45 * S(0, 0.25, t)); d.on(2, 0); d.on(3, 0.7 * k, S(0, 0.12, t));
      for (let i = 0; i < n; i++) { const w = p.dir + (i / (n - 1) - 0.5) * p.wide * PI / 90 * 0.9, L = R * (0.75 + 0.35 * rnd(i + p.id)) * S(0, 0.14, t), M = 7; let px = x + cx * 3, pz = z + cz * 3; for (let j = 1; j <= M; j++) { const v = j / M, o = (rnd(i * 9 + j) - 0.5) * 2.4 * v, X = x + Math.cos(w) * L * v - Math.sin(w) * o, Z = z + Math.sin(w) * L * v + Math.cos(w) * o, Y = this.y(X / U, Z / U) + 0.4; this.seg(px - (X - px) * 0.3, Y, pz - (Z - pz) * 0.3, X + (X - px) * 0.3, Y, Z + (Z - pz) * 0.3, 2.3 * (1 - v * 0.7) * k, 0x140d08, G.ink); this.seg(px, Y + 0.05, pz, X, Y + 0.05, Z, 1.1 * (1 - v * 0.7) * (1 - S(0.05, 0.5, t)), p.face ? 0x7fdcff : 0xffa048); px = X; pz = Z; } }
      const hx = x + cx * R * 0.42, hz = z + cz * R * 0.42, y = this.y(hx / U, hz / U); this.kickUp(hx, y, hz, R * 0.55, t / 0.75, this.lite ? 8 : 14, p.id); this.sparks(hx, y + 1, hz, t, 16, p.id, 0xffb060, p.dir, 1.2); const b = 1 - S(0, 0.16, t); if (b > 0) { this.seg(hx, y + 18, hz, hx, y, hz, 5 * b, 0xbfe9ff); this.orb(hx, y + 1.5, hz, 8 * b, 0xffc070); }
      if (p.face) for (const q of p.hits) this.shatter(q.x * U, this.y(q.x, q.y), q.y * U, 2.4, t / 0.9, 12, q.x, 7);
      for (let i = 0; i < 9; i++) { const w = p.dir + (rnd(i) - 0.5) * 1.6, sp = 10 + 13 * rnd(i + 3), h = 12 * t * (1 + rnd(i + 5)) - 30 * t * t, s = 0.55 * (1 - S(0.5, 0.9, t)); if (h > -1) G.chip.put(hx + Math.cos(w) * sp * t, y + Math.max(0.2, h), hz + Math.sin(w) * sp * t, s * 0.6, s * 2, s * 0.6, t * 11 + i, i, t * 8, i % 2 ? 0xd7a766 : 0x8a5a34); }
    }, dispose: () => d.dispose() };
  }
  /** 꽂아 둔 도끼 둘레로 얼음이 솟는다 */
  private frost(p: Rove): Show {
    const G = this.G, U = this.st.unit, R = CHOP.ice * U, d = this.ring(p.side, p.pos, CHOP.ice, ICE, [[G.scar, veil(0xdff4ff)], [G.hoop, light(ICE, 0, 2.6)]]), x = p.pos.x * U, z = p.pos.y * U, y = this.y(p.pos.x, p.pos.y), n = this.lite ? 18 : 30;
    return { live: true, draw: (now) => { const t = now - p.at, k = 1 - S(0.75, 1.1, t); d.on(1, (t < 0 ? 0.5 * S(-0.35, 0, t) : 0.8) * k); d.on(2, (t < 0 ? 0.4 : 0.6) * k, t < 0 ? mix(1.4, 0.98, S(-0.3, 0, t)) : 0.98); if (t < 0) return; d.on(0, 0.6 * k); d.on(3, 0.7 * k, S(0, 0.15, t)); d.on(4, 0.8 * (1 - S(0, 0.45, t)), 0.2 + 0.85 * S(0, 0.3, t));
      for (let i = 0; i < n; i++) { const v = (i + 1) / n, w = i * 2.4 + p.id, o = R * 0.94 * Math.sqrt(v), g = S(v * 0.12, v * 0.12 + 0.12, t) * (1 + 0.2 * Math.exp(-(t - v * 0.12) * 9)) * (1 - S(0.75, 0.95, t)); if (g > 0.02) this.thorn(x + Math.cos(w) * o, y - 0.4, z + Math.sin(w) * o, w, 0.15 + 0.5 * v, (3.4 + 5.5 * (1 - v) + 2.6 * rnd(i)) * g, 1.15); }
      this.shatter(x, y, z, R * 0.9, (t - 0.78) / 0.9, this.lite ? 16 : 30, p.id, 6); this.kickUp(x, y, z, R * 0.9, t / 0.6, 9, p.id, 0xd8eef8);
    }, dispose: () => d.dispose() };
  }
  /** 언 나무와 천년목: 앞에서 자라나 도끼를 맞고, 기울다가 한꺼번에 쓰러져 땅을 덮는다 */
  private tree(p: Rove): Show {
    const G = this.G, U = this.st.unit, big = p.kind === 'tree', c = this.hue(p.side, big ? 0x8fe0ff : ICE), cx = Math.cos(p.dir), cz = Math.sin(p.dir), off = big ? 40 : 26, bx = (p.pos.x + cx * off), bz = (p.pos.y + cz * off), L = (p.r - off) * U, y = this.y(bx, bz), end = this.y(p.to.x, p.to.y), o = new THREE.Mesh(big ? G.giant : G.pine, G.needle), m = sightMat(c), path = this.strip(p.pos, p.dir, p.r, p.wide * 2, m), axis = new THREE.Vector3(cz, 0, -cx), flat = PI / 2 - Math.atan2(end - y, L), fat = (big ? 0.026 : 0.02) * L * 1.3; o.castShadow = o.receiveShadow = !this.lite; o.frustumCulled = false; this.root.add(o); m.uniforms.uL.value = p.r * U;
    const cuts = big ? TREE.cuts : [0.27], tip = big ? TREE.cuts[2] + 0.06 : 0.34, late = big ? TREE.late : TIMBER.late, X = bx * U, Z = bz * U, n = this.lite ? 10 : big ? 22 : 12;
    return { live: true, draw: (now, real) => { const t = now - p.born, h = now - p.at, stop = (p.gone || p.until) - p.born, e = t - stop, cut = p.gone && p.gone < p.at; m.uniforms.uT.value = real; m.uniforms.uN.value = 0; m.uniforms.uA.value = h < 0 ? S(0, 0.2, t) * (cut ? 1 - S(0, 0.2, e) : 1) * 0.9 : (1 - S(0.1, 0.7, h)) * 0.9; path.visible = m.uniforms.uA.value > 0.01;
      const grow = S(0, big ? 0.34 : 0.22, t) ** 0.8, over = 1 + 0.06 * Math.sin(C01(t / 0.5) * PI), fall = C01((t - tip) / (late - tip)), hit = cuts.reduce((s, q) => s + (t >= q ? Math.exp(-(t - q) * 9) * Math.sin((t - q) * 46) : 0), 0), lean = cuts.filter((q) => t >= q).length * (big ? 0.022 : 0.03), bounce = h > 0 ? 0.05 * Math.exp(-h * 6) * Math.abs(Math.sin(h * 13)) : 0, ang = h >= 0 ? flat - bounce : Math.min(flat, lean + 0.02 * hit + (flat - lean) * fall ** 2.6), melt = cut ? S(0, 0.3, e) : S(big ? -0.15 : 0, big ? 0.12 : 0.6, e), s = L * grow * over * (big && h > 0 ? 1 : 1);
      o.visible = grow > 0.01 && melt < 0.99; o.position.set(X, y + (h > -0.1 ? fat * 0.55 * S(-0.1, 0, h) : 0) - (1 - grow) * 1.5 - (big ? 0 : 6 * melt), Z); o.quaternion.setFromAxisAngle(axis, ang).multiply(Q1.setFromAxisAngle(V2.set(0, 1, 0), p.id * 1.7)); const w = big ? 1 - melt : 1 - 0.3 * melt; o.scale.set(s * (big ? 0.92 : 0.8) * w, s, s * (big ? 0.92 : 0.8) * w);
      if (t < 0.6) { this.kickUp(X, y, Z, big ? 10 : 6, t / 0.6, big ? 14 : 8, p.id, 0xdcebf2); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; this.thorn(X + Math.cos(a) * fat * 1.5, y - 0.4, Z + Math.sin(a) * fat * 1.5, a, 0.6, (big ? 5 : 3) * up(0, 0.15, 0.4, 0.6, t), 1.2); } }
      cuts.forEach((q, i) => { const f = t - q; if (f < 0 || f > 0.7) return; const sx = X - cx * fat, sz = Z - cz * fat, Y = y + 6.5; this.orb(sx, Y, sz, (big ? 9 : 6) * (1 - S(0, 0.18, f)), 0xbfe9ff); this.sparks(sx, Y, sz, f, big ? 16 : 10, i * 9 + 3, ICE, p.dir + PI, 1.2); for (let j = 0; j < (big ? 12 : 7); j++) { const a = p.dir + PI + (rnd(j + i * 5) - 0.5) * 2.4, sp = 8 + 12 * rnd(j + 3), g = Math.max(0.2, 6.5 + (3 + 9 * rnd(j)) * f - 32 * f * f), z1 = (0.4 + 0.5 * rnd(j + 6)) * (1 - f / 0.7); G.chip.put(sx + Math.cos(a) * sp * f, y + g, sz + Math.sin(a) * sp * f, z1 * 0.7, z1 * 1.8, z1 * 0.5, f * 12 + j, j, f * 9, j % 3 ? 0xdcae6c : 0xbfe9ff); }
        for (let j = 0; j < 14; j++) { const a = j * 2.4, r = L * 0.12 * rnd(j + 2), v = f / 0.7; if (big || j < 6) this.puff(X + Math.cos(a) * r, y + L * (0.25 + 0.6 * rnd(j)) - 16 * v * v, Z + Math.sin(a) * r, 1.6 + 2 * v, 0.6 * (1 - v), FOAM, j); } }); // 가지에서 쏟아지는 눈
      if (h < 0) return; // 쓰러져 땅을 친 뒤
      const side = p.wide * U * 0.5; for (let i = 0; i < n; i++) { const v = (i + 0.5) / n, f = h - v * 0.05, g = C01(f / (big ? 1.1 : 0.7)); if (f < 0 || g >= 1) continue; const px = X + cx * L * v, pz = Z + cz * L * v, py = mix(y, end, v); for (const q of [1, -1]) { const d = side * (0.5 + 1.0 * (1 - (1 - g) ** 3)); this.puff(px - cz * d * q, py + 1.2 + 3 * g * rnd(i), pz + cx * d * q, (big ? 4 : 2.4) * (0.7 + 0.8 * g), 0.8 * (1 - g), i % 3 ? 0xe9f5fb : 0x8fb0c2, i * q, i % 2 ? G.low : G.mist); if (big || i % 2) { const s1 = (0.4 + 0.6 * rnd(i + q)) * (1 - g); G.rock.put(px - cz * d * q * 1.25, py + Math.max(0.2, 13 * f * (1 + rnd(i)) - 32 * f * f), pz + cx * d * q * 1.25, s1, s1, s1, f * 9, i, 0, i % 2 ? 0x54606a : 0xb8d4e2); } } }
      if (h < 0.4) { const b = 1 - S(0, 0.4, h); this.seg(X, y + 1.2, Z, p.to.x * U, end + 1.2, p.to.y * U, (big ? 9 : 5) * b, 0x5fbfe8); }
      // 줄기 곁에 돋는 얼음: 얼어붙은 자리가 어디까지인지 보인다
      const keep = C01(h / 0.14) * (cut ? 0 : 1 - S(-0.1, 0.4, e)), N = this.lite ? 14 : big ? 34 : 20; if (keep > 0.02) for (let i = 0; i < N; i++) { const v = (i + 0.5) / N, q = i % 2 ? 1 : -1, d = side * (0.72 + 0.28 * rnd(i)), px = X + cx * L * v - cz * d * q, pz = Z + cz * L * v + cx * d * q; this.thorn(px, this.y(px / U, pz / U) - 0.3, pz, Math.atan2(cx * q, -cz * q), 0.35 + 0.4 * rnd(i + 4), (big ? 3 + 4.5 * rnd(i + 2) : 1.6 + 2 * rnd(i + 2)) * keep, 1.2); }
      if (big && e > -0.1) for (let i = 0; i < 6; i++) { const v = (i + 0.5) / 6; this.shatter(X + cx * L * v, mix(y, end, v), Z + cz * L * v, L / 13, e + 0.1, this.lite ? 12 : 24, i * 5, 5, true); }
      for (const q of p.hits) this.sparks(q.x * U, this.y(q.x, q.y) + 5, q.y * U, now - q.at, 7, q.x, ICE);
    }, dispose: () => { o.removeFromParent(); path.removeFromParent(); path.geometry.dispose(); m.dispose(); } };
  }
  dispose(): void { for (const s of this.shows.values()) s.dispose(); this.shows.clear(); for (const m of this.marks.values()) m.d.dispose(); this.marks.clear(); this.root.removeFromParent(); for (const o of this.own) o.dispose(); this.own = []; this.crowds = []; this.kit = null; this.roots.clear(); }
}
