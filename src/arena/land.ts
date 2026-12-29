/**
 * 세 벌판의 풍경: 실반 크로스(숲) · 글라시아 델타(빙원) · 호라이즌 로드(붉은 협곡).
 * 바위섬 위와 싸움터 바깥에만 세운다. 다니는 땅에는 몸이 막히지 않는 볕·나비·눈가루·모래바람만 둔다.
 * 자리 계산(누가 어디에 서는가)은 landspots.ts, 땅의 모양과 빛깔은 render3d/field/outland.ts 가 맡는다.
 */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Battle3D } from '../render3d/battle3d';
import { InstanceCull } from '../render3d/field/cull';
import { bareTreeGeo, pineGeo, spireMat } from '../render3d/field/growth';
import { scarpAt } from '../render3d/field/outland';
import { leafMat, placeLeaves } from '../render3d/field/plants';
import { CLOUD_GLSL, FIELD_LEAN, fieldRng, fieldTime, instanced, trs } from '../render3d/field/shared';
import { inPolygon } from '../engine/fieldWorks';
import { type Isle, beamSpots, clearSpots, fit, groveSpots, isles, rimSpots } from './landspots';
import { MAP, MAP_H, MAP_W } from './map';
import { TAU, box, lathe } from './shapes';

type Inner = { camera: THREE.PerspectiveCamera; quality: string; dress: { skin: THREE.Material } | null };

/** 잎 한 줌: 작은 잎 여러 장이 겹친 그림. 코드로 그려 한 번만 만든다 */
let sprig: THREE.CanvasTexture | null = null;
function sprigTex(): THREE.CanvasTexture {
  if (sprig) return sprig;
  const N = 128, c = document.createElement('canvas'), g = c.getContext('2d')!, r = fieldRng(11); c.width = c.height = N;
  const leaf = (x: number, y: number, a: number, L: number, v: number) => {
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(-L * 0.1, -L * 0.62, L, 0); g.quadraticCurveTo(-L * 0.1, L * 0.62, -L, 0); g.fill();
    g.strokeStyle = `rgba(${v * 0.6},${v * 0.6},${v * 0.6},0.7)`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L * 0.8, 0); g.stroke(); g.restore();
  };
  for (let i = 0; i < 46; i++) { const k = i / 46, a = r() * TAU, d = (1 - k) * 44 * Math.sqrt(r() * 0.6 + 0.4); leaf(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, a + (r() - 0.5) * 1.3, 11 + r() * 5, Math.round(130 + k * 80 + r() * 45)); }
  sprig = new THREE.CanvasTexture(c); sprig.colorSpace = THREE.SRGBColorSpace; sprig.anisotropy = 2;
  return sprig;
}

/** 잎 덩어리들. 겉은 잎 그림을 붙인 판, 속은 어두운 알맹이라 하늘이 숭숭 비치지 않는다 */
function crown(r: () => number, blobs: Array<[number, number, number, number]>, cards: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], bh: number[] = [], n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), p = new THREE.Vector3();
  const lo = Math.min(...blobs.map((b) => b[1] - b[3])), hi = Math.max(...blobs.map((b) => b[1] + b[3] * 0.8));
  for (const [cx, cy, cz, R] of blobs) {
    const core = new THREE.IcosahedronGeometry(R * 0.72, 0).getAttribute('position');
    for (let i = 0; i < core.count; i++) { pos.push(cx + core.getX(i), cy + core.getY(i) * 0.7, cz + core.getZ(i)); nor.push(0, 1, 0); uv.push(0.5, 0.5); bh.push(0.02); }
    for (let i = 0; i < cards; i++) {
      n.set(r() * 2 - 1, r() * 1.5 - 0.5, r() * 2 - 1).normalize(); p.copy(n).multiplyScalar(R * (0.74 + r() * 0.24)); p.y *= 0.72; p.x += cx; p.y += cy; p.z += cz;
      u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(n).normalize(); v.copy(n).cross(u).addScaledVector(n, (r() - 0.3) * 0.9).normalize();
      const s = R * (0.5 + r() * 0.2), h = Math.max(0, Math.min(1, 0.12 + 0.34 * (n.y + 0.35) + 0.44 * ((p.y - lo) / (hi - lo)) + (r() - 0.5) * 0.24));
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(p.x + (u.x * a + v.x * b) * s, p.y + (u.y * a + v.y * b) * s, p.z + (u.z * a + v.z * b) * s); nor.push(n.x * 0.8, n.y * 0.8 + 0.4, n.z * 0.8); uv.push((a + 1) / 2, (b + 1) / 2); bh.push(h); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('bladeH', new THREE.Float32BufferAttribute(bh, 1));
  return g;
}
/** 나무 (높이 약 5): 뿌리가 벌어진 줄기와 갈라진 가지, 볕을 받는 우듬지 */
function broadleaf(seed: number): { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry } {
  const r = fieldRng(seed + 900), parts: THREE.BufferGeometry[] = [], up = new THREE.Vector3(0, 1, 0);
  const limb = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => { const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 6, 1).toNonIndexed().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize())), m = a.clone().add(b).multiplyScalar(0.5); parts.push(g.translate(m.x, m.y, m.z)); };
  const knee = new THREE.Vector3((r() - 0.5) * 0.5, 1.5, (r() - 0.5) * 0.4), top = new THREE.Vector3((r() - 0.5) * 0.9, 2.7, (r() - 0.5) * 0.7);
  limb(new THREE.Vector3(0, -0.4, 0), knee, 0.36, 0.22); limb(knee, top, 0.22, 0.15);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + r(); limb(new THREE.Vector3(Math.cos(a) * 0.62, -0.25, Math.sin(a) * 0.62), new THREE.Vector3(0, 0.65, 0), 0.05, 0.17); }
  const blobs: Array<[number, number, number, number]> = [[top.x, 4.25, top.z, 1.2]];
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + r() * 0.9, d = 1.05 + r() * 0.55, e = new THREE.Vector3(top.x + Math.cos(a) * d, 3 + r() * 0.8, top.z + Math.sin(a) * d); limb(knee.clone().lerp(top, 0.7), e, 0.12, 0.05); blobs.push([e.x, e.y + 0.25, e.z, 0.88 + r() * 0.3]); }
  return { trunk: mergeGeometries(parts, false)!, crown: crown(r, blobs, 24) };
}
/** 잎 재질: 아래는 푸른 그늘, 위는 따뜻한 볕. 바람에 조금 흔들린다 */
function sunLeaf(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ map: sprigTex(), alphaTest: 0.42, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.fieldTime = fieldTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float bladeH; varying float vBh; varying vec2 vAt; uniform float fieldTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip = instanceMatrix[3].xyz; vBh = bladeH; vAt = ip.xz; float sway = sin(fieldTime * 1.4 + ip.x * 0.3 + position.y * 1.3) * 0.05 * bladeH; transformed.x += sway; transformed.z += sway * 0.5;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBh; varying vec2 vAt;\n' + CLOUD_GLSL).replace('#include <color_fragment>', `#include <color_fragment>
      vec3 dark = diffuseColor.rgb * vec3(0.24, 0.4, 0.46), lit = diffuseColor.rgb * vec3(1.62, 1.36, 0.66);
      diffuseColor.rgb = mix(mix(dark, diffuseColor.rgb, smoothstep(0.05, 0.5, vBh)), lit, smoothstep(0.5, 0.92, vBh)) * cloudShade(vAt);`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => 'arenaSunLeaf';
  return m;
}

/** 바위 재질(rockSkin)이 읽는 색을 넣는다. f 는 자리와 방향을 보고 밝기나 색을 준다 */
function tint(g: THREE.BufferGeometry, f: (x: number, y: number, z: number, up: number) => number | [number, number, number]): THREE.BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)); c.set(typeof k === 'number' ? [k, k, k] : k, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g;
}
const grid = (pos: number[], nx: number, ny: number, loop = false): THREE.BufferGeometry => { // 가로 nx+1(고리면 nx) × 세로 ny+1 점
  const idx: number[] = [], w = loop ? nx : nx + 1; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * w + i, b = j * w + (i + 1) % w; idx.push(a, b, a + w, b, b + w, a + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
};
/** 사암의 층: 굳은 층은 나오고 무른 층은 패인다 (0~1) */
const strata = (y: number, k = 0) => { const s = Math.sin(y * 2.3 + k) * 0.6 + Math.sin(y * 5.1 + k * 2 + 1) * 0.4; return Math.max(0, Math.min(1, s * 1.6 + 0.5)); };
const BANDS = (y: number): [number, number, number] => { const s = strata(y); return [0.74 + s * 0.42, 0.6 + s * 0.5, 0.56 + s * 0.5]; };

export class Land {
  readonly root = new THREE.Group();
  private junk: Array<{ dispose(): void }> = []; private time = { value: 0 }; private cull = new InstanceCull();
  private in: Inner; private lite: boolean; private r = fieldRng(MAP_H + 7); private S: number;

  constructor(private b3: Battle3D) {
    this.in = b3 as unknown as Inner; this.lite = this.in.quality === 'low'; this.S = b3.unit;
    const was = FIELD_LEAN.split; FIELD_LEAN.split = true; // 화면 밖에서 그림자만 들어오는 것은 그림자를 그릴 때만 낸다
    if (MAP.id === 'sylvan') this.grove(); else if (MAP.id === 'glacia') this.floe(); else if (MAP.id === 'horizon') this.canyon();
    FIELD_LEAN.split = was;
  }
  private y(x: number, y: number): number { return this.b3.heightAt(x * this.S, y * this.S); }
  /** 지도 자리에 세우는 행렬 */
  private at(x: number, y: number, s: number, sy = s, sink = 0.3, turn = this.r() * TAU, tilt = 0): THREE.Matrix4 { return trs(x * this.S, this.y(x, y) - sink, y * this.S, turn, s, sy, s, tilt); }
  /** 여럿을 한 번에 그리고, 화면 밖의 것은 뺀다 */
  private put(im: THREE.InstancedMesh, cast = im.castShadow): void { im.castShadow = cast && !this.lite; this.cull.add(im); this.root.add(im); this.junk.push(im.geometry, im); }
  private many(geos: THREE.BufferGeometry[], mat: THREE.Material, list: THREE.Matrix4[], cast = true): void { geos.forEach((g, i) => { const l = list.filter((_, j) => j % geos.length === i); if (l.length) this.put(instanced(g, mat, l, cast)); else g.dispose(); }); }
  private solid(g: THREE.BufferGeometry, m: THREE.Material, cast = true): void { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; this.root.add(o); this.junk.push(g); }
  private keep<T extends { dispose(): void }>(o: T): T { this.junk.push(o); return o; }

  /* ───────────── 숲 ───────────── */
  private grove(): void {
    const K = 3, trees: THREE.Matrix4[][] = Array.from({ length: K }, () => []), bush: THREE.Matrix4[][] = [[], []], r = this.r;
    for (const t of groveSpots(r, this.lite)) if (t.bush) bush[Math.floor(r() * 2)].push(this.at(t.x, t.y, t.s, t.s * (0.8 + r() * 0.3), 0.15)); else trees[Math.floor(r() * K)].push(this.at(t.x, t.y, t.s, t.s * (0.9 + r() * 0.2)));
    const leaf = this.keep(sunLeaf()), bark = this.keep(new THREE.MeshStandardMaterial({ color: 0x6a5038, roughness: 1 })), hue = [0x3f7a34, 0x55893a, 0x2f6a40, 0x6c9238, 0x3c7446];
    trees.forEach((l, i) => { if (!l.length) return; const t = broadleaf(i * 7 + 3); this.put(instanced(t.trunk, bark, l)); this.put(placeLeaves(t.crown, leaf, l, hue, i + 5)); });
    bush.forEach((l, i) => { if (!l.length) return; const q = fieldRng(i + 60), g = crown(q, Array.from({ length: 3 }, (_, k) => [(q() - 0.5) * 1.2, 0.4 + q() * 0.2, (q() - 0.5) * 1.1, 0.55 + (k ? 0 : 0.2)] as [number, number, number, number]), 12); this.put(placeLeaves(g, leaf, l, [0x2f6236, 0x3b6e34, 0x4a7a34], i + 2)); });
    if (!this.lite) { this.beams(); this.moths(); }
  }
  /** 볕: 해가 있는 쪽 하늘에서 비스듬히 내려오는 빛줄기와 바닥의 밝은 얼룩. 빛줄기는 늘 보는 쪽으로 폭을 벌린다 */
  private beams(): void {
    const at = beamSpots(this.r).map((p) => this.at(p.x, p.y, p.s, p.s, 0, 0)), pos: number[] = [], uv: number[] = [], pool: number[] = [];
    for (const k of [0, 1]) for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { pos.push(a, k ? b * 2 - 1 : b, 0); uv.push(a, k ? b * 2 - 1 : b); pool.push(k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('pool', new THREE.Float32BufferAttribute(pool, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: this.time },
      vertexShader: `attribute float pool; varying vec2 u; varying float vP; varying float k; void main() { u = uv; vP = pool; k = instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2]; float s = length(instanceMatrix[0].xyz);
        vec3 base = instanceMatrix[3].xyz, sun = normalize(vec3(-0.74, 0.86, 0.36)), w = normalize(cross(sun, cameraPosition - base));
        vec3 p = pool > 0.5 ? base + vec3(position.x * 5.4 * s, 0.25, position.y * 3.4 * s) : base + sun * position.y * 27.0 * s + w * position.x * (2.7 + position.y * 1.1) * s;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec2 u; varying float vP; varying float k; uniform float t; void main() { float a, breath = 0.78 + 0.22 * sin(t * 0.45 + k);
        if (vP > 0.5) { float d = length(u) + 0.12 * sin(atan(u.y, u.x) * 5.0 + k); a = smoothstep(1.0, 0.0, d); a *= a * 0.3; }
        else { float e = 1.0 - u.x * u.x, rays = 0.55 + 0.3 * sin(u.x * 6.0 + k * 3.0 + t * 0.12) + 0.15 * sin(u.x * 13.0 - k + t * 0.2); a = e * e * rays * smoothstep(1.0, 0.3, u.y) * smoothstep(0.0, 0.3, u.y) * 0.27; }
        gl_FragColor = vec4(vec3(1.0, 0.9, 0.62) * a * breath, 1.0); }` });
    const o = instanced(g, m, at, false); o.receiveShadow = false; o.frustumCulled = false; o.renderOrder = 4; this.root.add(o); this.junk.push(g, m, o);
  }
  /** 나비: 꽃 둘레를 맴도는 작은 날개. 날갯짓과 길은 그림 장치가 셈한다 */
  private moths(): void {
    const r = this.r, spots = clearSpots(r, 30, 70), pos: number[] = [], tri = (s: number) => { for (const [x, z] of [[0, -0.12], [0.62, -0.62], [0.7, 0.02], [0, -0.12], [0.7, 0.02], [0.5, 0.5], [0, -0.12], [0.5, 0.5], [0, 0.22]]) pos.push(x * s, 0, z); }; tri(1); tri(-1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: this.time },
      vertexShader: `uniform float t; varying vec3 vC; varying float vE; void main() { vec3 b = instanceMatrix[3].xyz; float k = b.x * 1.7 + b.z * 0.9, a = t * 0.55 + k, f = sin(t * 13.0 + k) * 0.95; vE = abs(position.x);
        vec3 p = vec3(position.x * cos(f), abs(position.x) * sin(f), position.z); float d = a + 1.6 + sin(a * 2.0), c = cos(d), s = sin(d); p.xz = vec2(p.x * c - p.z * s, p.x * s + p.z * c);
        p = p * 0.85 + b + vec3(sin(a) * 3.2 + sin(a * 2.3) * 1.1, 1.7 + sin(a * 1.9) * 0.7 + sin(t * 6.0 + k) * 0.12, cos(a * 0.9) * 2.4); vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: 'varying vec3 vC; varying float vE; void main() { gl_FragColor = vec4(vC * mix(1.0, 0.42, smoothstep(0.42, 0.66, vE)), 1.0); }' });
    const o = instanced(g, m, spots.map((p) => this.at(p.x, p.y, 1, 1, 0, 0)), false), c = new THREE.Color(), hue = [0xfff3c8, 0xf7c85a, 0xffffff, 0xd8b0ff]; spots.forEach((_, i) => o.setColorAt(i, c.set(hue[i % 4]).multiplyScalar(1.1)));
    o.frustumCulled = false; this.root.add(o); this.junk.push(g, m, o);
  }

  /* ───────────── 빙원 ───────────── */
  private floe(): void {
    const r = this.r, ice: THREE.Matrix4[] = [], pine: THREE.Matrix4[] = [], drift: THREE.Matrix4[] = [], log: THREE.Matrix4[] = [], snag: THREE.Matrix4[] = [];
    const LOOKS = [0, 1, 2, 2, 0, 1] as const; // 왼쪽 여섯 섬의 갈래: 0 얼음 기둥, 1 눈 쌓인 바위, 2 쓰러진 나무
    for (const e of isles()) {
      if (e.gate) { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) ice.push(this.at(e.x + s * (96 + i * 20), e.y + 14 - i * 8, 1.6 - i * 0.15, 3 - i * 0.5)); continue; }
      const kind = LOOKS[e.i], w = (e.x1 - e.x0) / 2, h = (e.y1 - e.y0) / 2, on = (u: number, v: number): [number, number] => [e.x + u * w, e.y + v * h];
      if (kind === 0) for (const [u, v, s, k] of [[-0.05, -0.05, 3.3, 6.4], [0.3, 0.1, 2.6, 4.6], [-0.38, 0.12, 2.5, 4.2], [0.55, -0.15, 1.9, 3], [-0.62, -0.1, 1.8, 2.7], [0.1, 0.45, 1.9, 2.4]]) ice.push(this.at(...on(u, v), s * (0.9 + r() * 0.2), k * (0.9 + r() * 0.2), 0.6));
      else if (kind === 1) { for (const [u, v, s, k] of [[-0.18, 0, 4.6, 2.5], [0.36, 0.08, 3.5, 1.9], [-0.6, 0.05, 2.7, 1.4], [0.7, -0.05, 2.3, 1.1]]) drift.push(this.at(...on(u, v), s, k, 0.5, (r() - 0.5) * 0.9)); pine.push(this.at(...on(0.12, -0.35), 1.25), this.at(...on(0.55, -0.4), 0.9)); }
      else { log.push(this.at(...on(-0.08, 0.1), 1.25, 1.25, -0.5, 0.35 + r() * 0.3, 0), this.at(...on(0.3, -0.15), 1, 1, -0.4, 2.5 + r() * 0.4, 0)); snag.push(this.at(...on(-0.55, -0.2), 1.15, 1.25), this.at(...on(0.62, 0.05), 0.95, 1)); drift.push(this.at(...on(0.15, 0.15), 2.9, 1, 0.5, 0.3)); pine.push(this.at(...on(-0.25, -0.45), 1)); }
    }
    // 둘레: 눈 쌓인 침엽수가 무리 지어 서고, 사이에 눈더미와 얼음 기둥이 섞인다
    for (const p of rimSpots(r, this.lite ? 80 : 230, 0.42)) { const k = r(); if (k < 0.74) pine.push(this.at(p.x, p.y, fit(p, 1.2 + r() * 1.1))); else if (k < 0.9) drift.push(this.at(p.x, p.y, 2.6 + r() * 3.4, 1.2 + r() * 1.6, 0.6)); else if (k < 0.96) snag.push(this.at(p.x, p.y, 1 + r() * 0.6)); else ice.push(this.at(p.x, p.y, 1.8 + r() * 1.4, 3 + r() * 2.6)); }
    this.many([columnIce(3), columnIce(8)], this.keep(spireMat(0x86c4ee, 0.24)), ice);
    const leaf = this.keep(leafMat(0x28505a)), bark = this.keep(new THREE.MeshStandardMaterial({ color: 0x463a32, roughness: 1 }));
    for (const k of [0, 1]) { const l = pine.filter((_, i) => i % 2 === k), t = pineGeo(k); this.put(instanced(t.trunk, bark, l)); this.put(placeLeaves(t.crown, leaf, l, [0xb4c8d4, 0xdae6ee, 0x86a4b0], k + 5)); }
    const snow = this.keep(new THREE.MeshStandardMaterial({ color: 0xc4d6ea, vertexColors: true, roughness: 0.92 }));
    this.many([moundGeo(1), moundGeo(2)], snow, drift);
    const wood = this.keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); this.many([logGeo()], wood, log);
    this.many([snowTop(bareTreeGeo(4))], wood, snag);
    if (!this.lite) this.wisps(46, 0xd2e6ff, 0.4, 7);
  }

  /* ───────────── 붉은 협곡 ───────────── */
  private canyon(): void {
    const S = this.S, r = this.r, skin = this.in.dress?.skin; if (!skin) return;
    // 북쪽 절벽 두 단: 층마다 들고 나며 바람에 깎인 골이 세로로 진다. 넷으로 나누어 화면 밖은 그리지 않는다
    const X0 = -58, X1 = MAP_W * S + 58, PART = 4, NX = this.lite ? 44 : 110, NY = [11, 11];
    for (let part = 0; part < PART; part++) {
      const gs: THREE.BufferGeometry[] = [];
      for (const t of [0, 1] as const) {
        const pos: number[] = [], a = X0 + (X1 - X0) * part / PART, b = X0 + (X1 - X0) * (part + 1) / PART;
        for (let j = 0; j <= NY[t] + 1; j++) for (let i = 0; i <= NX; i++) {
          const x = a + (b - a) * i / NX, v = Math.min(1, j / NY[t]), foot = scarpAt(t, x), z0 = -foot, y0 = this.b3.heightAt(x, z0 + 0.4) - 0.8, y1 = this.b3.heightAt(x, z0 - 4.2) + 0.25 + 0.5 * Math.sin(x * 0.6 + t);
          const gully = Math.abs(Math.sin(x * 0.21 + 1.3 * Math.sin(x * 0.083) + t * 2)), rib = Math.abs(Math.sin(x * 0.67 + v * 0.5 + t)), y = y0 + (y1 - y0) * v, shelf = strata(y + 0.5 * Math.sin(x * 0.05), 0.4), split = Math.max(0, 1 - Math.abs(Math.sin(x * 0.37 + 0.9 * Math.sin(x * 0.19))) / 0.2), out = (1 - v) * 2 + (shelf - 0.5) * (0.35 + 0.45 * Math.sin(x * 0.27 + y * 0.3 + t) ** 2) + (gully - 0.6) * 1.9 + rib * 0.4 - split * 1.1;
          pos.push(x + Math.sin(y * 3 + x) * 0.12, j > NY[t] ? this.b3.heightAt(x, z0 - 6.4) - 0.25 : y, j > NY[t] ? z0 - 6.4 : z0 - 1.6 + out);
        }
        const g = toCreasedNormals(grid(pos, NX, NY[t] + 1), 0.5); flipDown(g); gs.push(g);
      }
      const g = mergeGeometries(gs, false)!; for (const q of gs) q.dispose();
      const wall = tint(g, (x, y, z) => { const q = BANDS(y), ao = 0.72 + 0.28 * Math.min(1, Math.max(0, y - this.b3.heightAt(x, z + 2.5)) / 3); return [q[0] * ao, q[1] * ao, q[2] * ao]; });
      // 바위섬 갈래: 0 층층이 쌓인 대지, 1 유적이 남은 바위(기둥은 scenery 의 ruins), 2 선돌 무리(scenery 의 canyon), 3 바위 문. 가까운 절벽 토막에 붙여 한 번에 그린다
      const one = [wall]; for (const e of isles()) if (Math.floor((e.x * S - X0) / (X1 - X0) * PART) === part) { if (e.i === 0) one.push(mesaGeo(e, S, this.y(e.x, e.y), r)); else if (e.i === 3) one.push(archGeo(e, S, this.y(e.x, e.y))); }
      this.solid(mergeGeometries(one, false)!, skin, !this.lite); for (const q of one) q.dispose();
    }
    // 멀리 무너진 유적: 절벽 턱과 남쪽 모래에 반쯤 묻힌 기둥 줄
    const st = this.keep(new THREE.MeshStandardMaterial({ color: 0xcfa07c, roughness: 0.9, vertexColors: true }));
    const old = [620, 1330, 2700, 3420].map((x) => { const X = x * S, z = -scarpAt(0, X) - 9; return trs(X, this.b3.heightAt(X, z) - 0.5, z, (r() - 0.5) * 0.5, 1.15); });
    for (const [x, off] of [[930, 7], [2250, 9], [3080, 6]]) { const X = x * S, z = MAP_H * S + off; old.push(trs(X, this.b3.heightAt(X, z) - 4.2, z, 0.2 + r() * 0.6, 0.9, 0.9, 0.9, 0.08)); }
    this.many([ruinGeo()], st, old);
    if (!this.lite) this.wisps(38, 0xe8b07c, 0.3, 9);
  }

  /** 땅을 스치는 바람: 눈가루나 모래가 길게 끌리며 지나간다. 다 합쳐 한 번에 그린다 */
  private wisps(n: number, color: number, thick: number, speed: number): void {
    const r = this.r, S = this.S, at = Array.from({ length: n }, () => trs(r() * MAP_W * S, 0, r() * MAP_H * S, r() * TAU, 0.75 + r() * 0.7)); for (const m of at) m.elements[13] = this.b3.heightAt(m.elements[12], m.elements[14]) + 0.7;
    const g = new THREE.PlaneGeometry(26, 4.6, 6, 1).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: this.time, col: { value: new THREE.Color(color) } },
      vertexShader: `uniform float t; varying vec2 u; varying float k; varying float life; void main() { u = uv; vec3 b = instanceMatrix[3].xyz; k = fract(b.x * 0.137 + b.z * 0.071); float s = length(instanceMatrix[0].xyz), q = fract(t * ${(speed / 90).toFixed(4)} * (0.8 + k * 0.4) + k * 7.0); life = smoothstep(0.0, 0.25, q) * smoothstep(1.0, 0.7, q);
        vec3 p = vec3(position.x * s, 0.0, position.z * s); p.z += p.x * 0.24 + sin(p.x * 0.17 + k * 9.0 + t * 0.6) * 0.9; p.x += (q - 0.5) * 90.0; p.z += (q - 0.5) * 21.0; p.y = sin(uv.x * 6.0 + k * 20.0) * 0.25; gl_Position = projectionMatrix * viewMatrix * vec4(p + b, 1.0); }`,
      fragmentShader: `uniform float t; uniform vec3 col; varying vec2 u; varying float k; varying float life; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() { vec2 q = vec2(u.x * 5.0 - t * 1.6 + k * 40.0, u.y * 7.0 + k * 17.0); float a = smoothstep(0.42, 0.85, n(q) * 0.6 + n(q * vec2(2.4, 2.8)) * 0.4 + 0.12), e = smoothstep(0.0, 0.3, u.x) * smoothstep(1.0, 0.6, u.x) * smoothstep(0.0, 0.35, u.y) * smoothstep(1.0, 0.65, u.y); gl_FragColor = vec4(col, a * e * life * ${thick.toFixed(2)}); }` });
    const o = instanced(g, m, at, false); o.receiveShadow = false; o.frustumCulled = false; o.renderOrder = 4; this.root.add(o); this.junk.push(g, m, o);
  }

  /** 장면마다: 시간과, 화면에 드는 것 추리기 */
  update(time: number): void { this.time.value = time; this.cull.update(this.in.camera); }
  dispose(): void { for (const j of this.junk) j.dispose(); }
}

/** 말아 올린 판의 앞뒤를 바깥(보는 쪽)으로 맞춘다: 위나 남쪽을 보지 않는 면을 뒤집는다 */
function flipDown(g: THREE.BufferGeometry): void {
  const n = g.getAttribute('normal'); let s = 0; for (let i = 0; i < n.count; i++) s += n.getZ(i) + n.getY(i); if (s > 0) return;
  turnOver(g);
}
/** 섬의 가운데에서 a 쪽으로 다각형 가장자리까지의 거리 (지도 길이) */
const reach = (e: Isle, a: number): number => { let R = 0; for (let k = 10; k < 260; k += 6) if (inPolygon({ x: e.x + Math.cos(a) * k, y: e.y + Math.sin(a) * k }, e.poly)) R = k; return R; };
/** 층층이 쌓인 대지: 섬의 모양을 따라 위로 갈수록 좁아지는 넓적한 사암 판. 모서리는 떨어져 나가 들쭉날쭉하다 */
function mesaGeo(e: Isle, S: number, top: number, r: () => number): THREE.BufferGeometry {
  const N = 46, gs: THREE.BufferGeometry[] = [], rim = Array.from({ length: N }, (_, i) => reach(e, i / N * TAU) * S); let y = top - 2.4;
  for (let k = 0; k < 4; k++) {
    const H = [2.5, 1.2, 1.7, 0.8][k], f = [0.86, 0.72, 0.62, 0.4][k], ph = r() * 9, ox = k > 1 ? (r() - 0.5) * 2.4 : 0, pos: number[] = [];
    for (const [v, q] of [[0, 1.04], [0.45, 0.97], [0.55, 1], [1, 0.97], [1, 0.02]]) for (let i = 0; i < N; i++) { const a = i / N * TAU, chip = Math.max(0, Math.sin(a * 6 + ph) - 0.35) * 0.16 + Math.max(0, Math.sin(a * 11 + ph * 2) - 0.5) * 0.12, R = rim[i] * f * q * (1 - chip + 0.05 * Math.sin(a * 3 + ph)); pos.push(e.x * S + ox + Math.cos(a) * R, y + H * v + (v === 1 ? 0.12 * Math.sin(a * 5 + ph) : 0), e.y * S + Math.sin(a) * R); }
    const g = toCreasedNormals(grid(pos, N, 4, true), 0.4); flipOut(g, e.x * S, e.y * S); gs.push(g); y += H * 0.96;
  }
  const g = mergeGeometries(gs, false)!; for (const q of gs) q.dispose(); return tint(g, (_x, v, _z, up) => { const q = BANDS(v * 1.4); return up > 0.7 ? [1.02, 0.92, 0.86] : q; });
}
/** 바위 문: 다리가 굵고 등이 납작한 사암 다리. 층을 따라 모가 진다 */
function archGeo(e: Isle, S: number, top: number): THREE.BufferGeometry {
  const pos: number[] = [], NX = 26, N = 14, span = (e.x1 - e.x0) / 2 * S * 0.58;
  for (let j = 0; j <= NX; j++) { const a = Math.PI * (-0.08 + 1.16 * j / NX), c = Math.cos(a), lean = 0.5 * Math.sin(j * 0.7), cx = Math.sign(c) * Math.abs(c) ** 0.8 * span + lean, cy = Math.max(-1, Math.sin(a)) ** 1 * 5.6 + (c > 0 ? 0.5 : 0), R = 1.15 + 1.25 * Math.abs(c) ** 3 + 0.25 * Math.sin(j * 2.3);
    for (let i = 0; i < N; i++) { const b = i / N * TAU, sq = 1 / Math.max(Math.abs(Math.cos(b)), Math.abs(Math.sin(b))) ** 0.6, yy = cy + Math.sin(a) * Math.cos(b) * R, k = R * sq * (1 + 0.16 * (strata(yy * 1.2) - 0.5) + 0.07 * Math.sin(b * 5 + j)); pos.push(e.x * S + cx + c * Math.cos(b) * k, top - 0.6 + cy + Math.sin(a) * Math.cos(b) * k * 0.85, e.y * S + Math.sin(b) * k * 1.05); } }
  const g = toCreasedNormals(grid(pos, N, NX, true), 0.38); flipOut(g, e.x * S, e.y * S, true); return tint(g, (_x, v) => BANDS(v));
}
/** 얼음 기둥 무리 (높이 약 1): 굵은 여섯모 기둥이 키를 달리해 붙어 서고, 머리는 비스듬히 잘렸다 */
function columnIce(seed: number): THREE.BufferGeometry {
  const r = fieldRng(seed), gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const h = i ? 0.28 + r() * 0.5 : 1, R = i ? 0.17 + r() * 0.12 : 0.3, a = r() * 0.8 + i / 6 * TAU, d = i ? 0.34 + r() * 0.2 : 0, g = new THREE.CylinderGeometry(R * 0.8, R, h, 6, 2).toNonIndexed().translate(0, h / 2, 0), p = g.getAttribute('position') as THREE.BufferAttribute, tx = (r() - 0.5) * 0.9, tz = (r() - 0.5) * 0.9;
    for (let j = 0; j < p.count; j++) if (p.getY(j) > h * 0.95) p.setY(j, h + (p.getX(j) * tx + p.getZ(j) * tz) * 0.9); // 비스듬히 잘린 머리
    g.rotateZ(i ? -0.05 - r() * 0.2 : 0.04).rotateY(-a).translate(Math.cos(a) * d, -0.05, Math.sin(a) * d); gs.push(g);
  }
  const g = mergeGeometries(gs, false)!; for (const x of gs) x.dispose(); g.computeVertexNormals(); return tint(g, (_x, y, _z, up) => Math.min(1, 0.2 + 0.7 * Math.max(0, y) ** 1.2 + (up > 0.6 ? 0.25 : 0)));
}
/** 닫힌 덩어리의 면이 바깥을 보게 한다. bent: 문처럼 휜 덩어리는 앞뒤 방향으로만 잰다 */
function flipOut(g: THREE.BufferGeometry, cx: number, cz: number, bent = false): void {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'); let s = 0;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i) - cx; const z = p.getZ(i) - cz; if (bent) x = 0; s += n.getX(i) * x + n.getZ(i) * z; } if (s <= 0) turnOver(g);
}
/** 면의 앞뒤를 뒤집는다 (펼친 세모꼴) */
function turnOver(g: THREE.BufferGeometry): void {
  const P = g.getAttribute('position').array as Float32Array, M = g.getAttribute('normal').array as Float32Array; for (let i = 0; i < P.length; i += 9) for (let c = 0; c < 3; c++) { let t = P[i + 3 + c]; P[i + 3 + c] = P[i + 6 + c]; P[i + 6 + c] = t; t = M[i + 3 + c]; M[i + 3 + c] = M[i + 6 + c]; M[i + 6 + c] = t; } for (let i = 0; i < M.length; i++) M[i] = -M[i];
}
/** 눈더미 (반지름 약 1, 높이 1): 바람맞이는 완만하고 그 뒤는 가파르다 */
function moundGeo(seed: number): THREE.BufferGeometry {
  const N = 20, R = 7, pos: number[] = [];
  for (let j = 0; j <= R; j++) for (let i = 0; i < N; i++) { const a = i / N * TAU, k = j / R, w = 1 + 0.14 * Math.sin(a * 2 + seed) + 0.08 * Math.sin(a * 5 + seed * 3); pos.push(Math.cos(a) * k * w + 0.22 * (1 - k) * (1 - k), Math.cos(k * Math.PI / 2) ** 0.8 * (1 + 0.1 * Math.sin(a * 3 + k * 4 + seed)) - (j === R ? 0.15 : 0), Math.sin(a) * k * w * 0.72); }
  const g = grid(pos, N, R, true); g.computeVertexNormals(); const n = g.getAttribute('normal'); if (n.getY(N * 3) < 0) { const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, t); } g.computeVertexNormals(); }
  return tint(g, (_x, y, _z, up) => { const k = 0.62 + 0.38 * Math.min(1, Math.max(0, up)) * (0.6 + 0.4 * Math.min(1, y * 2)); return [k * 0.94, k * 0.98, k]; });
}
/** 윗면에 눈이 앉은 나무빛 */
const snowTop = (g: THREE.BufferGeometry): THREE.BufferGeometry => tint(g, (_x, y, _z, up) => (up > 0.8 ? [0.56, 0.64, 0.76] : [0.2 + y * 0.006, 0.105 + y * 0.004, 0.055 + y * 0.004]));
/** 쓰러진 나무: 뿌리가 들린 굵은 통나무와 부러진 가지 */
function logGeo(): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), stick = (a: [number, number, number], d: [number, number, number], L: number, r0: number, r1: number, n = 6) => { const v = new THREE.Vector3(...d).normalize(); gs.push(new THREE.CylinderGeometry(r1, r0, L, n, 1).toNonIndexed().deleteAttribute('uv').applyQuaternion(q.setFromUnitVectors(up, v)).translate(a[0] + v.x * L / 2, a[1] + v.y * L / 2, a[2] + v.z * L / 2)); };
  // 줄기: 마디마다 굵기와 방향이 조금씩 달라 곧은 쇠막대처럼 보이지 않는다
  const N = 10, K = 9, pos: number[] = []; for (let j = 0; j <= K + 1; j++) for (let i = 0; i < N; i++) { const u = Math.min(1, j / K), a = i / N * TAU, R = j > K ? 0.02 : (1.05 - u * 0.5 + 0.1 * Math.sin(j * 2.7)) * (1 + 0.07 * Math.sin(a * 2 + j * 1.3) + 0.07 * Math.sin(a * 3 - j)); pos.push(-5.6 + u * 11.5 + (j === K ? 0.35 * Math.sin(a * 3) : 0), 0.9 + 0.32 * Math.sin(u * 5) + Math.cos(a) * R, 0.35 * Math.sin(u * 4 + 1) + Math.sin(a) * R); }
  const body = toCreasedNormals(grid(pos, N, K + 1, true), 0.9); body.deleteAttribute('uv'); { const n = body.getAttribute('normal'), p = body.getAttribute('position'); let s = 0; for (let i = 0; i < n.count; i++) s += n.getY(i) * (p.getY(i) - 0.9); if (s < 0) turnOver(body); } gs.push(body);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; stick([-5.4, 0.9, 0], [-0.55, Math.cos(a), Math.sin(a)], 1.5 + (i % 3) * 0.45, 0.24, 0.05, 4); }
  for (const [x, dy, dz, L] of [[-1.5, 1, 0.5, 2.1], [0.6, 0.6, -1, 2.4], [2.2, 1, 0.2, 1.7], [3.4, 0.4, 1, 1.9], [4.6, 0.9, -0.5, 1.3]]) stick([x, 1, 0], [0.6, dy, dz], L, 0.17, 0.05, 5);
  const g = mergeGeometries(gs, false)!; for (const x of gs) x.dispose(); return snowTop(g);
}
/** 무너진 유적 한 채 (너비 약 17, 높이 약 8): 키가 다른 기둥 여섯, 끊긴 들보, 층계 */
function ruinGeo(): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, x: number, y: number, z: number, rz = 0, ry = 0) => { const q = g.index ? g.toNonIndexed() : g; gs.push(q.rotateZ(rz).rotateY(ry).translate(x, y, z)); };
  [7.4, 7.4, 7.4, 4.2, 5.8, 2].forEach((h, i) => add(lathe([[1, 0], [1, 0.4], [0.7, 0.6], [0.58, h - 0.6], [0.95, h - 0.2], [0.95, h], [0, h]], 10), i * 3.1 - 7.7, 0.9, i % 2 ? 0.15 : 0));
  add(box(7.4, 1, 1.7, 0.12), -4.6, 8.8, 0); add(box(3.4, 0.7, 1.5, 0.1), -6.2, 9.6, 0); add(box(3.6, 0.9, 1.6, 0.12), 3.2, 1.6, 2.6, 0.32, 0.5);
  add(box(19, 0.6, 4.6, 0.1), 0, 0.6, 0); add(box(21, 0.6, 6.6, 0.1), 0, 0.1, 0.4); add(lathe([[0, 0], [0.62, 0], [0.62, 3], [0, 3]], 10), 7.2, 1.2, 2.8, 1.5, 0.5);
  const g = mergeGeometries(gs, false)!; for (const x of gs) x.dispose(); return tint(g, (_x, y) => { const k = 0.62 + 0.38 * Math.min(1, y / 4); return [k, k * 0.96, k * 0.9]; });
}
