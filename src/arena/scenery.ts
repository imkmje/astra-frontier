/** 전장의 장식: 돌로 깐 옛길, 길가 등불, 무너진 기둥, 한복판의 옛 별문, 들꽃 */
import * as THREE from 'three';
import { CORE_POS, MAP, MAP_H, MAP_W, POSTS, RUIN_GATE, ARENA_MISSION, TOWER_POS, laneY, roadOf } from './map';
import { TAU, box, fuse, lathe, photoMat, rib } from './shapes';
import type { Battle3D } from '../render3d/battle3d';
import { leafMat, placeLeaves, treeGeo } from '../render3d/field/plants';
import { instanced, trs } from '../render3d/field/shared';

const BLUE = 0x6cc8ff, RED = 0xff6a34;

export class Scenery {
  readonly root = new THREE.Group();
  private time = { value: 0 };
  private junk: Array<{ dispose(): void }> = [];
  private portal!: THREE.ShaderMaterial;
  private seed = 23;

  constructor(private b3: Battle3D) {
    MAP.roads.forEach((_, r) => this.road(r)); this.lamps(); this.ruins(); this.gate(); if (MAP.id !== 'glacia') this.flowers(); if (MAP.id === 'sylvan') this.forest();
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
      const x = x0 + (x1 - x0) * i / nx, k = (j / nz) * 2 - 1, zc = laneY(r, x / S) * S, bend = (laneY(r, x / S + 10) - laneY(r, x / S - 10)) / 20, z = zc + k * half * wide(x) * Math.hypot(1, bend) + Math.sin(x * 0.07) * 0.8;
      pos.push(x, this.y(x, z) + 0.07, z); uv.push(x * 0.105, z * 0.105); side.push(k * wide(x), wide(x));
      if (i < nx && j < nz) { const a = i * (nz + 1) + j, b = a + nz + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('edge', new THREE.Float32BufferAttribute(side, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = photoMat('road', { color: MAP.id === 'glacia' ? 0xc4d0dc : 0xb9b2a4, roughness: 0.92, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexColors: false }, 1.6), d = this.b3.decals;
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
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.02, 1.0, 0.95), diffuseColor.rgb * ${MAP.id === 'glacia' ? 'vec3(1.5, 1.62, 1.8)' : 'vec3(0.62, 0.72, 0.42)'}, smoothstep(0.25, 0.5, patch2) * smoothstep(0.35, 0.95, e) * 0.8);
        diffuseColor.rgb *= 0.72 + patch2 * 0.8;`)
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
    const S = this.b3.unit, st = this.stone(0xd8d6d0), kinds: THREE.Group[] = [];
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
    for (const poly of ARENA_MISSION.map.terrain.blockers ?? []) {
      const cx = poly.reduce((s, v) => s + v.x, 0) / poly.length, cy = poly.reduce((s, v) => s + v.y, 0) / poly.length, big = poly.length > 5;
      put.push([0, cx - (big ? 75 : 12), cy, 0.3, 0.05, 1], [1, cx + (big ? 60 : 34), cy + 6, 1.1, -0.1, 1]);
      if (big) put.push([0, cx - 5, cy - 8, 0.8, -0.07, 0.92], [3, cx + 105, cy, 0, 0, 1]);
    }
    for (let i = 0; i < 26; i++) { const top = i % 2 === 0, x = 120 + (i / 26) * (MAP_W - 240) + (this.rnd() - 0.5) * 90; if (top && RUIN_GATE.y < 60 && Math.abs(x - RUIN_GATE.x) < 230) continue; put.push([[3, 2, 1, 3, 0][i % 5], x, top ? 8 - this.rnd() * 50 : MAP_H - 8 + this.rnd() * 40, this.rnd() * 6, (this.rnd() - 0.5) * 0.25, 0.9 + this.rnd() * 0.4]); }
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
    const S = this.b3.unit, st = this.stone(0xc4c4c4), gold = new THREE.MeshStandardMaterial({ color: 0x9a7a3c, metalness: 0.9, roughness: 0.42, vertexColors: true }), rune = this.lit(0x8fd8ff, 1.5); this.junk.push(gold);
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
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: this.time },
      vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 p; uniform float t; float h(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5); }
      void main() { float r = length(p) / 9.8, a = atan(p.y, p.x); float sw = sin(a * 3.0 + r * 9.0 - t * 0.9) * 0.5 + 0.5, sw2 = sin(a * 5.0 - r * 14.0 + t * 0.6) * 0.5 + 0.5;
        vec2 c = floor(p * 2.2), q = fract(p * 2.2) - 0.5; float k = h(c), star = step(0.86, k) * smoothstep(0.2, 0.0, length(q)) * (0.5 + 0.5 * sin(t * 2.0 + k * 90.0));
        vec3 col = mix(vec3(0.01, 0.02, 0.07), vec3(0.1, 0.38, 0.8), sw * sw2 * (0.25 + r * r)) + vec3(0.25, 0.6, 1.0) * pow(r, 7.0) * 0.8 + vec3(0.9, 0.95, 1.2) * star; gl_FragColor = vec4(col, 0.94 * smoothstep(1.0, 0.95, r)); }`,
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(9.8, 48), this.portal); disc.position.y = R - 1.6; disc.renderOrder = 3; f.add(disc); this.junk.push(disc.geometry, this.portal);
    if (MAP.id !== 'horizon') f.scale.setScalar(0.68); // 숲 한가운데라 크면 윗길을 가린다
    f.position.set(RUIN_GATE.x * S, this.y(RUIN_GATE.x * S, RUIN_GATE.y * S) - 0.2, RUIN_GATE.y * S - 1);
  }

  /** 숲의 나무: 바위 언덕 위와 전장 둘레에만 세운다. 다니는 땅에 세우면 잎이 영웅을 가린다 */
  private forest(): void {
    const S = this.b3.unit, kinds = 4, at: THREE.Matrix4[][] = Array.from({ length: kinds }, () => []);
    const plant = (x: number, y: number, s: number) => at[Math.floor(this.rnd() * kinds)].push(trs(x * S, this.y(x * S, y * S) - 0.3, y * S, this.rnd() * TAU, s));
    for (const p of ARENA_MISSION.map.terrain.blockers ?? []) {
      const xs = p.map((v) => v.x), ys = p.map((v) => v.y), x0 = Math.min(...xs), x1 = Math.max(...xs), cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      if (x1 > 1800 && x0 < MAP_W - 1800) continue; // 별문 자리
      for (let x = x0 + 45; x < x1 - 30; x += 62) plant(x + (this.rnd() - 0.5) * 24, cy + (this.rnd() - 0.5) * 34, 1.25 + this.rnd() * 0.75);
    }
    for (let i = 0; i < 46; i++) { const top = i % 3 !== 0; plant(120 + (i / 46) * (MAP_W - 240) + (this.rnd() - 0.5) * 70, top ? 24 - this.rnd() * 90 : MAP_H + 30 + this.rnd() * 60, 1.2 + this.rnd()); }
    const leaf = leafMat(0x142a16), bark = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 }); this.junk.push(leaf, bark);
    at.forEach((l, i) => { if (!l.length) return; const t = treeGeo(i + 3), a = instanced(t.trunk, bark, l), b = placeLeaves(t.crown, leaf, l, [0x3e6a34, 0x4a7a3a, 0x2e5a3a, 0x5a7a34], i + 5); this.add(a); this.add(b); this.junk.push(t.trunk, t.crown); });
  }

  /** 들꽃: 십자로 세운 꽃잎 송이를 한 번에 그린다 */
  private flowers(): void {
    const S = this.b3.unit, N = 900, tri: number[] = [], c: number[] = [];
    for (let i = 0; i < 2; i++) { const a = i * Math.PI / 2, x = Math.cos(a), z = Math.sin(a); tri.push(-0.03 * x, 0, -0.03 * z, 0.03 * x, 0, 0.03 * z, 0, 0.6, 0); c.push(0.2, 0.3, 0.1, 0.2, 0.3, 0.1, 0.3, 0.42, 0.14); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, b = a + 0.95, m = (a + b) / 2; tri.push(0, 0.58, 0, Math.cos(a) * 0.13, 0.63, Math.sin(a) * 0.13, Math.cos(m) * 0.27, 0.7, Math.sin(m) * 0.27, 0, 0.58, 0, Math.cos(m) * 0.27, 0.7, Math.sin(m) * 0.27, Math.cos(b) * 0.13, 0.63, Math.sin(b) * 0.13); c.push(1.2, 1, 0.5, 1, 1, 1, 1, 1, 1, 1.2, 1, 0.5, 1, 1, 1, 1, 1, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), im = new THREE.InstancedMesh(g, m, N), q = new THREE.Object3D(), col = new THREE.Color();
    const hue = [0xf4f0e4, 0xf2d45a, 0xb08ae0, 0xf0a0b0]; let n = 0, tries = 0;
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

  update(time: number): void { this.time.value = time; }
  dispose(): void { for (const j of this.junk) j.dispose(); }
}
