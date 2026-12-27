/** 전장의 장식: 돌로 깐 옛길, 길가 등불, 무너진 기둥, 한복판의 옛 별문, 들꽃 */
import * as THREE from 'three';
import { type MapId, CORE_POS, MAP, MAP_H, MAP_W, POSTS, RUIN_GATE, ARENA_MISSION, TOWER_POS, laneY, roadOf } from './map';
import { TAU, box, fuse, lathe, photoMat, rib } from './shapes';
import { raiseHavens } from './haven';
import { solidOf } from '../engine/fieldWorks';
import type { Vec2 } from '../engine/types';
import type { Battle3D } from '../render3d/battle3d';
import { bareTreeGeo, capGeo, pineGeo, spireGeo, spireMat } from '../render3d/field/growth';
import { leafMat, placeLeaves, treeGeo } from '../render3d/field/plants';
import { instanced, trs } from '../render3d/field/shared';

const BLUE = 0x6cc8ff, RED = 0xff6a34;
/** 전장마다 다른 돌빛: 길, 길 가장자리에 덮이는 것(흙·이끼·눈), 유적, 별문 */
const LOOK: Record<MapId, { road: number; cover: string; ruin: number; gate: number }> = {
  horizon: { road: 0xd8b498, cover: 'vec3(1.05, 0.66, 0.46)', ruin: 0xd0a88c, gate: 0xc8a890 },
  sylvan: { road: 0x8f9684, cover: 'vec3(0.4, 0.62, 0.3)', ruin: 0x7f9468, gate: 0x86986e },
  glacia: { road: 0xb4bec8, cover: 'vec3(1.7, 1.85, 2)', ruin: 0xb8d0e0, gate: 0xb4cce0 },
  stellar: { road: 0xeadcc0, cover: 'vec3(0.62, 0.64, 0.86)', ruin: 0xb8b8cc, gate: 0xd0c8c0 },
  solis: { road: 0xe6c690, cover: 'vec3(0.86, 0.7, 0.5)', ruin: 0xc8a468, gate: 0xc8a876 },
};

/** 점이 다각형 안(또는 40 안쪽 둘레)에 드는가. 전장 밖으로 살짝 나간 점은 가장자리로 당겨 잰다 */
const inPoly = (x: number, y: number, v: Vec2[]): boolean => {
  const px = x, py = Math.min(MAP_H - 2, Math.max(2, y)); let on = false;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) { if ((v[i].y > py) !== (v[j].y > py) && px < ((v[j].x - v[i].x) * (py - v[i].y)) / (v[j].y - v[i].y) + v[i].x) on = !on; }
  return on || v.some((p) => Math.hypot(p.x - px, p.y - py) < 40);
};

export class Scenery {
  readonly root = new THREE.Group();
  private time = { value: 0 };
  private junk: Array<{ dispose(): void }> = [];
  private portal!: THREE.ShaderMaterial; private wake = { value: 0 }; private flow = { value: 0 };
  private seed = 23;
  /** 빙원에서는 기둥 자리에 얼음 기둥을 세운다 */ private pillars: number[][] = [];

  constructor(private b3: Battle3D) {
    MAP.roads.forEach((_, r) => this.road(r)); raiseHavens(b3, this.root, this.junk); this.lamps(); if (MAP.id !== 'solis') this.ruins(); this.gate(); if (MAP.id === 'sylvan') { this.flowers(); this.forest(); this.shafts(); } else if (MAP.id === 'glacia') this.icefield(); else if (MAP.id === 'horizon') this.canyon(); else if (MAP.id === 'solis') this.square();
  }
  private rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private y(x: number, z: number): number { return this.b3.heightAt(x, z); }
  private add(o: THREE.Object3D): void { this.root.add(o); }

  /** 길: 크고 작은 돌이 맞물린 포장. 가장자리는 닳아 풀 속으로 사라진다 */
  private road(r: number): void {
    // 둘째 길부터는 갈라지는 자리에서 시작한다 (본진 앞 길이 두 겹이 되지 않게)
    const S = this.b3.unit, cut = r !== (MAP.roads.length > 2 ? 1 : 0) ? 48 : 9, x0 = CORE_POS.player.x * S + cut, x1 = CORE_POS.enemy.x * S - cut, half = 7.4, nx = Math.round((x1 - x0) / 1.2), nz = 12;
    const pos: number[] = [], uv: number[] = [], side: number[] = [], idx: number[] = [];
    // 포탑 앞에서는 둥글게 넓어진다
    const wide = (x: number) => { let k = 1; for (const t of [...TOWER_POS.player, ...TOWER_POS.enemy]) if (t.road === undefined || t.road === r) k = Math.max(k, 1 + 0.55 * Math.exp(-(((x - t.x * S) / 6) ** 2))); return Math.max(k, 1 + 0.9 * Math.exp(-(((x - (x0 + x1) / 2) / 9) ** 2))); };
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const x = x0 + (x1 - x0) * i / nx, k = (j / nz) * 2 - 1, zc = laneY(r, x / S) * S, bend = (laneY(r, x / S + 10) - laneY(r, x / S - 10)) / 20, z = zc + k * half * wide(x) * Math.hypot(1, bend) + (MAP.id === 'solis' ? 0 : Math.sin(x * 0.07) * 0.8);
      pos.push(x, this.y(x, z) + 0.07, z); uv.push(x * 0.105, z * 0.105); side.push(k * wide(x), wide(x));
      if (i < nx && j < nz) { const a = i * (nz + 1) + j, b = a + nz + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('edge', new THREE.Float32BufferAttribute(side, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = photoMat('road', { color: LOOK[MAP.id].road, roughness: 0.92, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexColors: false }, 1.6), d = this.b3.decals;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, d);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 edge; varying vec2 vEdge; varying vec2 vXZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = edge; vXZ = position.xz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vEdge; varying vec2 vXZ; uniform sampler2D decalTex; uniform vec4 decalRect; uniform float decalOn; uniform float decalLinear;')
        .replace('#include <map_fragment>', `#include <map_fragment>
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)), patch1 = texture2D(map, vXZ * 0.013).g, patch2 = texture2D(map, vXZ * 0.031 + 0.4).g;
        float e = abs(vEdge.x) / vEdge.y;
        // 돌 윗면은 오래 남고 틈부터 흙에 묻힌다
        diffuseColor.a = smoothstep(0.0, 0.16, lum * 1.3 + 0.55 - e * e * 0.95 - (patch1 - 0.3) * 0.9 * e);
        diffuseColor.a *= smoothstep(1.0, 0.86, e);
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.02, 1.0, 0.95), diffuseColor.rgb * ${LOOK[MAP.id].cover}, smoothstep(0.25, 0.5, patch2) * smoothstep(0.35, 0.95, e) * 0.8);
        diffuseColor.rgb *= 0.72 + patch2 * 0.8;${MAP.id !== 'solis' ? '' : `
        // 거울 도시의 큰길은 흙에 묻히지 않는다: 반듯한 가장자리에 밝은 경계석을 두른다
        diffuseColor.a = smoothstep(1.0, 0.985, e); float curb = smoothstep(0.9, 0.915, e) * smoothstep(0.985, 0.97, e), joint = smoothstep(0.03, 0.06, abs(fract(vXZ.x * 0.42) - 0.5));
        diffuseColor.rgb = mix(diffuseColor.rgb * mix(1.0, 0.72, smoothstep(0.82, 0.9, e)), vec3(0.62, 0.46, 0.26) * (0.75 + patch1 * 0.6) * mix(0.55, 1.0, joint), curb);`}`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        if (decalOn > 0.5) { vec2 q = (vXZ - decalRect.xy) / decalRect.zw; if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) { vec4 dc = texture2D(decalTex, vec2(q.x, 1.0 - q.y)); vec3 k = decalLinear > 0.5 ? pow(dc.rgb, vec3(2.2)) * 1.6 : dc.rgb; gl_FragColor.rgb = mix(gl_FragColor.rgb, k, dc.a); } }`);
    };
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 1; this.add(o); this.junk.push(g, m);
  }

  private stone(tint: number): THREE.MeshStandardMaterial { const m = photoMat('marble', { color: tint, roughness: 0.8 }, 1); this.junk.push(m); return m; }
  private lit(c: number, k = 2): THREE.MeshStandardMaterial { const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k }); m.userData.lit = true; this.junk.push(m); return m; }
  private part(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; }

  /** 길가 등불: 우리 쪽은 푸른 빛, 적 쪽은 붉은 빛 */
  private lamps(): void {
    const S = this.b3.unit, iron = photoMat('iron', { color: 0x5a5650, roughness: 0.45, metalness: 0.8 }), st = this.stone(0xc8c8c4); this.junk.push(iron);
    for (const left of [true, false]) {
      const g = new THREE.Group(), fire = this.lit(left ? BLUE : RED, 2.2);
      g.add(this.part(lathe([[0.75, 0], [0.75, 0.3], [0.5, 0.45], [0.4, 0.9], [0, 0.9]], 8), st), this.part(lathe([[0.2, 0.85], [0.13, 1.2], [0.11, 4.2], [0.2, 4.35], [0, 4.4]], 8), iron));
      g.add(this.part(rib([[0, 4.1, 0.16, 0.16], [0.3, 4.9, 0.14, 0.14], [0.95, 5.2, 0.12, 0.12], [1.35, 4.9, 0.05, 0.05]], 12), iron));
      g.add(this.part(lathe([[0, 0], [0.12, 0.05], [0.34, 0.3], [0.3, 0.9], [0.42, 1], [0.1, 1.35], [0, 1.4]], 6), iron, 1.3, 3.3, 0), this.part(new THREE.CylinderGeometry(0.33, 0.36, 0.5, 6), fire, 1.3, 3.9, 0));
      const at = POSTS.filter((p) => (p.x < MAP_W / 2) === left), one = fuse(g, 0.4, 0.3);
      for (const c of one.children as THREE.Mesh[]) {
        const im = new THREE.InstancedMesh(c.geometry, c.material, at.length), q = new THREE.Object3D(); im.castShadow = c.castShadow; im.receiveShadow = true;
        at.forEach((p, i) => { q.position.set(p.x * S, this.y(p.x * S, p.y * S) - 0.05, p.y * S); q.rotation.y = p.y < laneY(roadOf(p), p.x) ? -Math.PI / 2 : Math.PI / 2; q.updateMatrix(); im.setMatrixAt(i, q.matrix); });
        im.computeBoundingSphere(); this.add(im); this.junk.push(c.geometry, im);
      }
    }
  }

  /** 바위 언덕과 전장 가장자리에 남은 옛 기둥과 돌무더기 */
  private ruins(): void {
    const S = this.b3.unit, st = this.stone(LOOK[MAP.id].ruin), kinds: THREE.Group[] = [];
    const col = (h: number, top: boolean) => {
      const g = new THREE.Group(), n = 14;
      g.add(this.part(box(2.1, 0.45, 2.1), st, 0, 0.2, 0), this.part(lathe([[0.95, 0.4], [0.95, 0.65], [0.75, 0.8], [0.66, 1], [0.58, h], [0, h + (top ? 0 : 0.35)]], n), st));
      for (const y of [h * 0.35, h * 0.68]) g.add(this.part(lathe([[0.62, y], [0.7, y + 0.06], [0.7, y + 0.18], [0.62, y + 0.24]], n), st));
      if (top) g.add(this.part(lathe([[0.58, h - 0.1], [0.85, h + 0.3], [1, h + 0.4], [1, h + 0.7], [0, h + 0.7]], n), st), this.part(box(2.1, 0.4, 2.1), st, 0, h + 0.85, 0));
      return g;
    };
    kinds.push(col(6.2, true), col(3.4, false));
    { // 쓰러진 기둥 토막
      const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const p = this.part(lathe([[0, -0.9], [0.6, -0.9], [0.6, 0.9], [0, 0.9]], 12), st, i * 2.1 - 2.1, 0.5, (i - 1) * 0.35); p.rotation.set(0, i * 0.25, Math.PI / 2); g.add(p); } g.add(this.part(box(1.6, 0.8, 1.2), st, 3.4, 0.35, 0.9)); kinds.push(g); }
    { const g = new THREE.Group(); for (let i = 0; i < 7; i++) { const k = 0.5 + this.rnd() * 0.8, p = this.part(box(k * 1.5, k * 0.8, k), st, (this.rnd() - 0.5) * 3.6, k * 0.3, (this.rnd() - 0.5) * 2.6); p.rotation.set(this.rnd() * 0.6, this.rnd() * 6, this.rnd() * 0.5); g.add(p); } kinds.push(g); }
    const put: Array<[number, number, number, number, number, number]> = []; // 종류, x, y, 돌림, 기움, 크기
    for (const poly of solidOf(ARENA_MISSION)) {
      const cx = poly.reduce((s, v) => s + v.x, 0) / poly.length, cy = poly.reduce((s, v) => s + v.y, 0) / poly.length, big = poly.length > 5;
      put.push([0, cx - (big ? 75 : 12), cy, 0.3, 0.05, 1], [1, cx + (big ? 60 : 34), cy + 6, 1.1, -0.1, 1]);
      if (big) put.push([0, cx - 5, cy - 8, 0.8, -0.07, 0.92], [3, cx + 105, cy, 0, 0, 1]);
    }
    for (let i = 0; i < 26; i++) { const top = i % 2 === 0, x = 120 + (i / 26) * (MAP_W - 240) + (this.rnd() - 0.5) * 90; if (top && RUIN_GATE.y < 60 && Math.abs(x - RUIN_GATE.x) < 230) continue; put.push([[3, 2, 1, 3, 0][i % 5], x, top ? 8 - this.rnd() * 50 : MAP_H - 8 + this.rnd() * 40, this.rnd() * 6, (this.rnd() - 0.5) * 0.25, 0.9 + this.rnd() * 0.4]); }
    if (MAP.skyway) for (let i = put.length; i--;) if (MAP.skyway.voids.some((v) => inPoly(put[i][1], put[i][2], v))) put.splice(i, 1); // 허공 위에는 세우지 않는다
    if (MAP.id === 'glacia') { this.pillars = put.splice(0).filter((p) => p[0] < 2 || p[0] === 3); }
    kinds.forEach((g, k) => {
      const at = put.filter((p) => p[0] === k); if (!at.length) return;
      for (const c of fuse(g, 0.2, 0.35).children as THREE.Mesh[]) {
        const im = new THREE.InstancedMesh(c.geometry, c.material, at.length), q = new THREE.Object3D(); im.castShadow = im.receiveShadow = true;
        at.forEach(([, x, y, r, lean, s], i) => { q.position.set(x * S, this.y(x * S, y * S) - 0.3, y * S); q.rotation.set(lean, r, lean * 0.7); q.scale.setScalar(s); q.updateMatrix(); im.setMatrixAt(i, q.matrix); });
        im.computeBoundingSphere(); this.add(im); this.junk.push(c.geometry, im);
      }
    });
  }

  /** 옛 별문: 반쯤 부서진 거대한 고리. 안쪽에 아직 희미한 별빛이 남아 있다 */
  private gate(): void {
    const S = this.b3.unit, st = this.stone(LOOK[MAP.id].gate), gold = new THREE.MeshStandardMaterial({ color: 0x9a7a3c, metalness: 0.9, roughness: 0.42, vertexColors: true }), rune = this.lit(0x8fd8ff, 1.5); this.junk.push(gold);
    const g = new THREE.Group(), R = 11, n = 22;
    for (let i = 0; i < n; i++) {
      if (i === 5 || i === 6 || i === 7) continue; // 오른쪽 위가 떨어져 나갔다
      const a = (i / n) * TAU - Math.PI / 2 + 0.14, b = new THREE.Group(); b.position.set(Math.cos(a) * R, Math.sin(a) * R + R - 1.6, 0); b.rotation.z = a - Math.PI / 2;
      const w = TAU * R / n * 0.96; b.add(this.part(box(w, 2.5, 2.4, 0.16), st), this.part(box(w * 1.01, 0.36, 2.7), gold, 0, 0.95, 0), this.part(box(w * 1.01, 0.3, 2.6), gold, 0, -1, 0));
      if (i % 2 === 0) b.add(this.part(new THREE.OctahedronGeometry(0.42), rune, 0, 0, 1.22)); else b.add(this.part(box(0.9, 0.14, 0.1), rune, 0, 0, 1.22));
      g.add(b);
    }
    for (const s of [-1, 1]) g.add(this.part(lathe([[2.4, -1], [2.4, 0.6], [2, 0.9], [1.7, 3.4], [2.1, 3.8], [2.1, 4.3], [0, 4.3]], 8), st, s * 8.6, 0, 0), this.part(rib([[0, 0, 1.4, 1.4], [s * 1, 4, 1.2, 1.1], [s * 0.4, 8, 0.8, 0.7], [-s * 1.2, 10.6, 0.05, 0.05]], 14), st, s * 12.6, -0.6, 0));
    for (let i = 0; i < 4; i++) g.add(this.part(box(16 - i * 1.6, 0.5, 9 - i * 1.6), st, 0, 0.1 + i * 0.42, 1.4 - i * 0.2));
    for (const [x, z, r] of [[7, 6.4, 0.5], [9.8, 5, 1.7], [4.6, 8, 2.4]]) { const b = this.part(box(3, 2.4, 2.3, 0.16), st, x, 0.6, z); b.rotation.set(0.4, r, 0.35); g.add(b); }
    const f = fuse(g, 0.16, 0.3); this.root.add(f); f.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) this.junk.push(m.geometry); });
    this.portal = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: this.flow, w: this.wake },
      vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 p; uniform float t, w; float h(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5); }
      void main() { float r = length(p) / 9.8, a = atan(p.y, p.x); float sw = sin(a * 3.0 + r * 9.0 - t * 0.9) * 0.5 + 0.5, sw2 = sin(a * 5.0 - r * 14.0 + t * 0.6) * 0.5 + 0.5;
        vec2 c = floor(p * 2.2), q = fract(p * 2.2) - 0.5; float k = h(c), star = step(0.86, k) * smoothstep(0.2, 0.0, length(q)) * (0.5 + 0.5 * sin(t * 2.0 + k * 90.0));
        vec3 col = mix(vec3(0.01, 0.02, 0.07), vec3(0.1, 0.38, 0.8), sw * sw2 * (0.25 + r * r)) + vec3(0.25, 0.6, 1.0) * pow(r, 7.0) * 0.8 + vec3(0.9, 0.95, 1.2) * star; float arm = pow(sin(a * 2.0 + r * 7.0 + t * 0.8) * 0.5 + 0.5, 3.0); col += w * (vec3(0.95, 0.16, 0.6) * arm * (0.35 + r) + vec3(1.0, 0.45, 0.8) * (smoothstep(0.75, 1.0, r) * 0.9 + smoothstep(0.35, 0.0, r) * 0.6)); gl_FragColor = vec4(col, 0.94 * smoothstep(1.0, 0.95, r)); }`,
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(9.8, 48), this.portal); disc.position.y = R - 1.6; disc.renderOrder = 3; f.add(disc); this.junk.push(disc.geometry, this.portal);
    if (MAP.id !== 'horizon') f.scale.setScalar(0.68); // 숲 한가운데라 크면 윗길을 가린다
    f.position.set(RUIN_GATE.x * S, this.y(RUIN_GATE.x * S, RUIN_GATE.y * S) - 0.2, RUIN_GATE.y * S - 1);
  }

  /** 숲의 나무: 바위 언덕 위와 전장 둘레에만 세운다. 다니는 땅에 세우면 잎이 영웅을 가린다 */
  private forest(): void {
    const S = this.b3.unit, kinds = 4, at: THREE.Matrix4[][] = Array.from({ length: kinds }, () => []);
    const plant = (x: number, y: number, s: number) => at[Math.floor(this.rnd() * kinds)].push(trs(x * S, this.y(x * S, y * S) - 0.3, y * S, this.rnd() * TAU, s));
    for (const p of solidOf(ARENA_MISSION)) {
      const xs = p.map((v) => v.x), ys = p.map((v) => v.y), x0 = Math.min(...xs), x1 = Math.max(...xs), cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      if (x1 > 1800 && x0 < MAP_W - 1800) continue; // 별문 자리
      for (let x = x0 + 45; x < x1 - 30; x += 62) plant(x + (this.rnd() - 0.5) * 24, cy + (this.rnd() - 0.5) * 34, 1.6 + this.rnd() * 1.1);
    }
    for (let i = 0; i < 92; i++) { const top = i % 3 !== 0; plant(120 + (i / 92) * (MAP_W - 240) + (this.rnd() - 0.5) * 70, top ? 24 - this.rnd() * 90 : MAP_H + 30 + this.rnd() * 60, 1.2 + this.rnd()); }
    const leaf = leafMat(0x0c2012), bark = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 }); this.junk.push(leaf, bark);
    at.forEach((l, i) => { if (!l.length) return; const t = treeGeo(i + 3), a = instanced(t.trunk, bark, l), b = placeLeaves(t.crown, leaf, l, [0x28563a, 0x34683a, 0x1e4a3a, 0x4a6c2c], i + 5); this.add(a); this.add(b); this.junk.push(t.trunk, t.crown); });
  }

  /** 둘레: 다니는 땅에는 세우지 않는다. 위쪽이 더 촘촘하다 */
  private rim(n: number, f: (x: number, y: number) => void): void {
    for (let i = 0; i < n; i++) { const x = 100 + (i / n) * (MAP_W - 200) + (this.rnd() - 0.5) * 90, top = i % 3 !== 0; if (top && RUIN_GATE.y < 60 && Math.abs(x - RUIN_GATE.x) < 240) continue; f(x, top ? 20 - this.rnd() * 90 : MAP_H + 30 + this.rnd() * 60); }
  }
  /** 바위 언덕 위의 자리 */
  private crest(step: number, f: (x: number, y: number) => void): void {
    for (const p of solidOf(ARENA_MISSION)) {
      const xs = p.map((v) => v.x), ys = p.map((v) => v.y), x0 = Math.min(...xs), x1 = Math.max(...xs), cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      for (let x = x0 + 40; x < x1 - 25; x += step) f(x + (this.rnd() - 0.5) * 24, cy + (this.rnd() - 0.5) * 34);
    }
  }
  private at(x: number, y: number, s: number, sy = s, sink = 0.3): THREE.Matrix4 { const S = this.b3.unit; return trs(x * S, this.y(x * S, y * S) - sink, y * S, this.rnd() * TAU, s, sy, s); }
  private plant(geos: THREE.BufferGeometry[], mat: THREE.Material, list: THREE.Matrix4[]): void {
    this.junk.push(mat); geos.forEach((g, i) => { const l = list.filter((_, j) => j % geos.length === i); this.junk.push(g); if (l.length) this.add(instanced(g, mat, l)); });
  }

  /** 노을 협곡: 바위 언덕 위로 선 사암 첨탑과 잎이 진 고목 */
  private canyon(): void {
    const rock = this.stone(0xb87858), spire = (h: number, k: number) => { // 바람에 깎인 사암: 굵은 층 몇과 얇은 층이 번갈아 나오고, 꼭대기는 뭉툭하다
      const n = 26, seg = 14, pos: number[] = [], idx: number[] = [], g = new THREE.BufferGeometry();
      for (let i = 0; i <= n; i++) for (let j = 0; j < seg; j++) { const u = i / n, a = j / seg * TAU, hard = Math.sin(u * 17 + k) > 0.1 ? 1 : 0.86, r = (1.75 - u * 0.95 - 0.35 * Math.sin(u * 3.1)) * hard * (1 + 0.16 * Math.sin(a * 2 + k + u * 1.4) + 0.09 * Math.sin(a * 5 + k * 3 - u * 2) + 0.04 * Math.sin(a * 11 + i)) * (i === n ? 0.02 : i === n - 1 ? 0.7 : 1);
        pos.push(Math.cos(a) * r + u * u * 0.5, u * h + (i === n - 1 ? -0.04 * h : 0), Math.sin(a) * r); if (i < n) { const q = i * seg + j, w = i * seg + (j + 1) % seg; idx.push(q, q + seg, w, w, q + seg, w + seg); } }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); g.dispose(); f.computeVertexNormals(); const o = new THREE.Group(); o.add(this.part(f, rock)); return o; };
    const tall: THREE.Matrix4[] = [], dead: THREE.Matrix4[] = [];
    this.crest(110, (x, y) => tall.push(this.at(x, y, 0.8 + this.rnd() * 0.5, 0.7 + this.rnd() * 0.6))); this.rim(34, (x, y) => (this.rnd() < 0.55 ? tall : dead).push(this.at(x, y, 1 + this.rnd() * 0.9, 1 + this.rnd() * 0.9)));
    for (const c of fuse(spire(7.5, 0.4), 0.14, 0.3).children as THREE.Mesh[]) { this.add(instanced(c.geometry, c.material as THREE.Material, tall.filter((_, i) => i % 2 === 0))); this.junk.push(c.geometry); }
    for (const c of fuse(spire(4.8, 2.1), 0.14, 0.3).children as THREE.Mesh[]) { this.add(instanced(c.geometry, c.material as THREE.Material, tall.filter((_, i) => i % 2))); this.junk.push(c.geometry); }
    this.plant([bareTreeGeo(3), bareTreeGeo(8)], new THREE.MeshStandardMaterial({ color: 0x5a3c2c, roughness: 1 }), dead); 
  }

  /** 거울 도시의 광장: 한복판 바닥의 해 문양과 집 모퉁이의 살림들. 집은 땅 그림이 구역마다 세운다 (render3d/field/city.ts) */
  private square(): void {
    const S = this.b3.unit, X = MAP_W / 2 * S, Z = MAP.mid * S, R = 15.5, pos: number[] = [], uv: number[] = [], idx: number[] = [], N = 24;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const u = i / N * 2 - 1, v = j / N * 2 - 1, x = X + u * R, z = Z + v * R; pos.push(x, this.y(x, z) + 0.1, z); uv.push(u, v); if (i < N && j < N) { const k = i * (N + 1) + j; idx.push(k, k + 1, k + N + 1, k + N + 1, k + 1, k + N + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide, // 발밑 고리와 조준 표시가 비쳐 보이게 가는 금선만 긋는다
      vertexShader: 'varying vec2 p; void main() { p = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 p; float band(float r, float at, float w) { return smoothstep(w, w * 0.4, abs(r - at)); }
      void main() { float r = length(p), a = atan(p.y, p.x) / 6.28318, f = abs(fract(a * 16.0) - 0.5) * 2.0, tip = mix(0.5, 0.86, step(0.5, fract(a * 8.0)));
        float line = band(r, 0.95, 0.012) + band(r, 0.9, 0.007) + band(r, 0.4, 0.012) + band(r, 0.16, 0.012), k = clamp((r - 0.42) / (tip - 0.42), 0.0, 1.0), ray = step(0.42, r) * step(r, tip) * smoothstep(0.05, 0.0, abs(f - (1.0 - k) * 0.8) * r), body = step(0.42, r) * step(r, tip) * step(f, (1.0 - k) * 0.8);
        gl_FragColor = vec4(mix(vec3(0.9, 0.62, 0.26), vec3(0.3, 0.18, 0.08), body * (1.0 - ray)), clamp(line + ray, 0.0, 1.0) * 0.6 + body * 0.24 * (1.0 - ray)); }` });
    const o = new THREE.Mesh(g, m); o.renderOrder = 2; this.add(o); this.junk.push(g, m);
    // 집 모퉁이: 항아리와 나무 상자, 덩굴이 넘친 화분. 벽에 붙여 다니는 길을 막지 않는다
    const st = this.stone(0xc8a468), clay = new THREE.MeshStandardMaterial({ color: 0x9a5a38, roughness: 0.9, vertexColors: true }), wood = new THREE.MeshStandardMaterial({ color: 0x6e4c30, roughness: 0.9, vertexColors: true }), leaf = new THREE.MeshStandardMaterial({ color: 0x4f7a5c, roughness: 0.9, flatShading: true, vertexColors: true }); this.junk.push(clay, wood, leaf);
    const jar = (k: number, x: number, z: number) => { const p = this.part(lathe([[0, 0], [0.42, 0], [0.62, 0.55], [0.5, 1], [0.26, 1.2], [0.34, 1.36], [0, 1.36]], 10), clay, x, 0, z); p.scale.setScalar(k); return p; };
    const A = new THREE.Group(), B = new THREE.Group(); A.add(jar(1, 0, 0), jar(0.75, 1.05, 0.25), this.part(box(1.15, 1.05, 1.1), wood, -1.35, 0.5, 0), this.part(box(0.8, 0.75, 0.8), wood, -1.25, 1.4, 0));
    B.add(this.part(box(2.6, 0.75, 1.05, 0.1), st, 0, 0.36, 0)); for (let i = 0; i < 6; i++) B.add(this.part(new THREE.IcosahedronGeometry(0.42 + (i % 3) * 0.12, 0), leaf, -1.05 + i * 0.42, 0.9 + (i % 2) * 0.18, (i % 2 - 0.5) * 0.4));
    const at: Array<Array<[number, number, number]>> = [[], []];
    solidOf(ARENA_MISSION).forEach((p, i) => { const xs = p.map((v) => v.x), ys = p.map((v) => v.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); // 모퉁이 가운데 큰길이나 골목을 보는 쪽
      if (y1 < 120 || y0 > MAP_H - 120) return; const face = (y0 + y1) / 2 < MAP.mid ? [y1 + 9, 0] : [y0 - 9, Math.PI]; at[i % 2].push([x0 + 34, face[0], face[1]]); at[(i + 1) % 2].push([x1 - 34, face[0], face[1]]); });
    [A, B].forEach((k, i) => { for (const c of fuse(k, 0.2, 0.35).children as THREE.Mesh[]) { const im = instanced(c.geometry, c.material as THREE.Material, at[i].map(([x, y, r]) => trs(x * S, this.y(x * S, y * S) - 0.05, y * S, r, 1))); this.add(im); this.junk.push(c.geometry, im); } });
  }

  /** 빙원: 기둥 대신 얼음 기둥, 언덕과 둘레의 눈 덮인 침엽수, 길 사이의 얼어붙은 못 */
  private icefield(): void {
    const S = this.b3.unit, ice: THREE.Matrix4[] = [], pine: THREE.Matrix4[] = [];
    for (const p of this.pillars) ice.push(this.at(p[1], p[2], 1.5 + this.rnd() * 0.8, (p[0] === 0 ? 2.7 : 1.7) * (0.85 + this.rnd() * 0.4)));
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) ice.push(this.at(RUIN_GATE.x + s * (96 + i * 20), RUIN_GATE.y + 10 - i * 8, 1.6 - i * 0.15, 3 - i * 0.5));
    this.crest(75, (x, y) => { if (Math.abs(x - RUIN_GATE.x) > 170) pine.push(this.at(x, y, 1.1 + this.rnd() * 0.7)); }); this.rim(60, (x, y) => pine.push(this.at(x, y, 1.4 + this.rnd())));
    this.plant([spireGeo(3), spireGeo(11), spireGeo(19)], spireMat(0x9adcff, 0.35), ice);
    const leaf = leafMat(0x24424a), bark = new THREE.MeshStandardMaterial({ color: 0x3a342e, roughness: 1 }); this.junk.push(leaf, bark);
    for (const k of [0, 1]) { const l = pine.filter((_, i) => i % 2 === k), t = pineGeo(k); this.add(instanced(t.trunk, bark, l)); this.add(placeLeaves(t.crown, leaf, l, [0xb4c8d4, 0xd0dee8, 0x86a4b0], k + 5)); this.junk.push(t.trunk, t.crown); }
    // 못: 가장자리가 들쭉날쭉한 푸른 얼음판. 금이 희게 번져 있고 그 위로 걸어 다닌다
    const m = new THREE.MeshStandardMaterial({ color: 0x3e8a94, roughness: 0.16, metalness: 0.1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); this.junk.push(m);
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float rim; varying float vRim; varying vec2 vXZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRim = rim; vXZ = position.xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying float vRim; varying vec2 vXZ; vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5); }
        float crack(vec2 p) { vec2 n = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), o = h2(n + g); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        float cr = smoothstep(0.05, 0.0, crack(vXZ * 0.16)) + 0.5 * smoothstep(0.04, 0.0, crack(vXZ * 0.45 + 7.0));
        diffuseColor.rgb = mix(mix(diffuseColor.rgb * 0.7, vec3(0.62, 0.82, 0.86), smoothstep(0.45, 1.0, vRim)), vec3(0.88, 0.96, 1.0), min(1.0, cr * 0.75)); diffuseColor.a = 0.92 * smoothstep(1.0, 0.86, vRim);`);
    };
    for (const [px, py, rx, ry] of [[MAP_W / 2, 748, 190, 72], [1290, 1420, 150, 62], [MAP_W - 1290, 1420, 150, 62], [880, 700, 130, 52], [MAP_W - 880, 700, 130, 52], [880, 1300, 130, 52], [MAP_W - 880, 1300, 130, 52]]) {
      const pos: number[] = [], rim: number[] = [], idx: number[] = [], R = 7, N = 48, ph = this.rnd() * 9;
      for (let j = 0; j <= R; j++) for (let i = 0; i < N; i++) { const a = i / N * TAU, k = j / R * (1 + 0.1 * Math.sin(a * 3 + ph) + 0.06 * Math.sin(a * 7 + ph * 2)), x = (px + Math.cos(a) * rx * k) * S, z = (py + Math.sin(a) * ry * k) * S; pos.push(x, this.y(x, z) + 0.06, z); rim.push(j / R); if (j < R) { const q = j * N + i, w = j * N + (i + 1) % N; idx.push(q, w, q + N, w, w + N, q + N); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('rim', new THREE.Float32BufferAttribute(rim, 1)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
      const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 1; this.add(o); this.junk.push(g);
    }
  }

  /** 깊은 숲: 나뭇잎 사이로 비스듬히 떨어지는 빛줄기와 나무 밑의 큰 버섯 */
  private shafts(): void {
    const S = this.b3.unit, cap = new THREE.MeshStandardMaterial({ color: 0x8a5a44, roughness: 0.8, vertexColors: true }), glow = this.lit(0xffb04a, 0.9), spots: THREE.Matrix4[] = [];
    this.crest(70, (x, y) => { if (this.rnd() < 0.6) spots.push(this.at(x, y + 30, 1.2 + this.rnd(), undefined, 0.1)); }); this.rim(40, (x, y) => spots.push(this.at(x, y + (y < 100 ? 30 : -14), 1.3 + this.rnd() * 1.3, undefined, 0.1)));
    for (const k of [0, 1]) { const g = capGeo(k), l = spots.filter((_, i) => i % 2 === k); this.add(instanced(g.body, cap, l)); this.add(instanced(g.glow, glow, l, false)); this.junk.push(g.body, g.glow); } this.junk.push(cap);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: this.time },
      vertexShader: 'varying vec2 u; varying float k; void main() { u = uv; vec4 w = instanceMatrix * vec4(position, 1.0); k = instanceMatrix[3][0]; gl_Position = projectionMatrix * modelViewMatrix * w; }',
      fragmentShader: 'varying vec2 u; varying float k; uniform float t; void main() { float e = 1.0 - abs(u.x * 2.0 - 1.0), a = e * e * (3.0 - 2.0 * e) * smoothstep(0.0, 0.25, u.y) * smoothstep(1.0, 0.5, u.y); a *= 0.7 + 0.3 * sin(t * 0.5 + k); gl_FragColor = vec4(vec3(1.0, 0.86, 0.5) * a * 0.17, 1.0); }' });
    const g = new THREE.PlaneGeometry(6, 34).translate(0, 17, 0), at: THREE.Matrix4[] = [], q = new THREE.Object3D(); for (let i = 0; i < 26; i++) { const x = this.rnd() * MAP_W * S, z = (0.12 + this.rnd() * 0.76) * MAP_H * S; q.position.set(x, this.y(x, z) - 1, z); q.rotation.set(-0.35, 0, 0.42 + this.rnd() * 0.1); q.scale.set(0.6 + this.rnd() * 1.1, 1, 1); q.updateMatrix(); at.push(q.matrix.clone()); }
    const o = instanced(g, m, at, false); o.renderOrder = 4; this.add(o); this.junk.push(g, m);
  }

  /** 들꽃: 십자로 세운 꽃잎 송이를 한 번에 그린다 */
  private flowers(): void {
    const S = this.b3.unit, N = 420, tri: number[] = [], c: number[] = [];
    for (let i = 0; i < 2; i++) { const a = i * Math.PI / 2, x = Math.cos(a), z = Math.sin(a); tri.push(-0.03 * x, 0, -0.03 * z, 0.03 * x, 0, 0.03 * z, 0, 0.6, 0); c.push(0.2, 0.3, 0.1, 0.2, 0.3, 0.1, 0.3, 0.42, 0.14); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, b = a + 0.95, m = (a + b) / 2; tri.push(0, 0.58, 0, Math.cos(a) * 0.13, 0.63, Math.sin(a) * 0.13, Math.cos(m) * 0.27, 0.7, Math.sin(m) * 0.27, 0, 0.58, 0, Math.cos(m) * 0.27, 0.7, Math.sin(m) * 0.27, Math.cos(b) * 0.13, 0.63, Math.sin(b) * 0.13); c.push(1.2, 1, 0.5, 1, 1, 1, 1, 1, 1, 1.2, 1, 0.5, 1, 1, 1, 1, 1, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), im = new THREE.InstancedMesh(g, m, N), q = new THREE.Object3D(), col = new THREE.Color();
    const hue = [0xe8e4f4, 0xd8b85a, 0xa07ad8]; let n = 0, tries = 0;
    while (n < N && tries++ < 400) { // 무리 지어 핀다
      const cx = this.rnd() * MAP_W, cy = this.rnd() * MAP_H, k = hue[Math.floor(this.rnd() * hue.length)], w = 25 + this.rnd() * 55;
      if (Math.abs(cy - laneY(roadOf({ x: cx, y: cy }), cx)) < 105) continue;
      for (let i = 0; i < 14 && n < N; i++) {
        const a = this.rnd() * TAU, r = Math.sqrt(this.rnd()) * w, x = (cx + Math.cos(a) * r) * S, z = (cy + Math.sin(a) * r * 0.7) * S; if (Math.abs(z / S - laneY(roadOf({ x: x / S, y: z / S }), x / S)) < 90) continue;
        q.position.set(x, this.y(x, z) - 0.03, z); q.rotation.set((this.rnd() - 0.5) * 0.5, this.rnd() * TAU, 0); q.scale.setScalar(0.75 + this.rnd() * 0.6); q.updateMatrix(); im.setMatrixAt(n, q.matrix); im.setColorAt(n++, col.setHex(k).multiplyScalar(0.8 + this.rnd() * 0.3));
      }
    }
    im.count = n; im.receiveShadow = true; im.computeBoundingSphere(); this.add(im); this.junk.push(g, m, im);
  }

  /** open 0~1: 별문이 깨어난 정도. 거수가 나올 때 별빛이 달아오르고 소용돌이가 빨라진다 */
  update(time: number, open = 0): void {
    const dt = Math.min(0.1, Math.max(0, time - this.time.value)); this.time.value = time;
    this.wake.value += (open - this.wake.value) * (1 - Math.exp(-dt * 3)); this.flow.value += dt * (1 + this.wake.value * 5);
  }
  dispose(): void { for (const j of this.junk) j.dispose(); }
}
