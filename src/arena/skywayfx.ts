/**
 * 스텔라 브리지의 그림: 별다리(돌판이 하나씩 날아와 놓인다)와 장치, 허공 둘레의 빛나는 테와 등석, 허공 아래의 별자리.
 * 규칙(skyway.ts 의 a.skyway)은 읽기만 한다. 등은 하나도 켜지 않는다 (켜진 등의 수가 바뀌면 모든 셰이더를 새로 만든다).
 * 움직이는 것은 처음부터 모두 세워 두고 크기와 빛만 바꾼다: 다리가 놓이는 순간에 새로 만드는 것이 없다.
 */
import * as THREE from 'three';
import type { Side, Vec2 } from '../engine/types';
import { instanced, trs } from '../render3d/field/shared';
import type { Battle3D } from '../render3d/battle3d';
import { MAP, type SkywayDef } from './map';
import type { ArenaState } from './rules';
import { TAU, box, fuse, lathe, photoMat } from './shapes';
import { SKYWAY, spanEnd } from './skyway';

const TONE: Record<Side, THREE.Color> = { player: new THREE.Color(0x4fb8ff), enemy: new THREE.Color(0xff5a34) }, GOLD = new THREE.Color(0xffc866), DIM = new THREE.Color(0x5a6cc0);
const ENDS: Side[] = ['player', 'enemy'];
/** 다리 하나의 돌판: 길이로 ROWS 줄, 너비로 셋 */
const ROWS = 11, COLS = 3;
const C01 = (x: number): number => Math.min(1, Math.max(0, x)), ease = (x: number): number => { const k = 1 - C01(x); return 1 - k * k * k; };
const rnd = (i: number): number => { const s = Math.sin(i * 91.7 + 3.1) * 43758.55; return s - Math.floor(s); };

export class SkywayFx {
  readonly root = new THREE.Group();
  private junk: Array<{ dispose(): void }> = [];
  private slabs!: THREE.InstancedMesh; private gems!: THREE.InstancedMesh; private heart!: THREE.Mesh;
  private u = { t: { value: 0 }, tone: { value: new THREE.Color() }, k: { value: 0 }, wake: { value: 0 }, open: { value: new THREE.Vector2() }, blink: { value: 0 }, lay: { value: new THREE.Vector2() } };
  private o = new THREE.Object3D(); private c = new THREE.Color();
  private grow: Record<Side, number> = { player: 0, enemy: 0 }; private last: Record<Side, Side> = { player: 'enemy', enemy: 'player' };
  private gemAt: Array<{ x: number; y: number; z: number; end: Side | null }> = []; private was = -1; private still = false;

  constructor(private b3: Battle3D) {
    const D = MAP.skyway!; this.stones(D); this.deck(D); this.floor(D); this.rims(D); this.deep(D); b3.world.add(this.root);
  }
  private get S(): number { return this.b3.unit; }
  private y(x: number, z: number): number { return this.b3.heightAt(x, z); }
  private part(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, ry = 0): THREE.Mesh { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; return o; }

  /** 장치와 다리 어귀의 돌기둥. 재질마다 하나로 합친다 */
  private stones(D: SkywayDef): void {
    const S = this.S, st = photoMat('marble', { color: 0xb8bcdc, roughness: 0.8 }, 1), gold = new THREE.MeshStandardMaterial({ color: 0xb08a44, metalness: 0.9, roughness: 0.4, vertexColors: true }), g = new THREE.Group(); this.junk.push(st, gold);
    const X = D.at.x * S, Z = D.at.y * S, Y = this.y(X, Z);
    // 장치: 낮은 단 위의 받침과 네 갈래 팔
    const altar = new THREE.Group(); altar.position.set(X, Y, Z);
    altar.add(this.part(lathe([[4.4, -0.3], [4.4, 0.16], [4.1, 0.3], [3.2, 0.3], [3.1, 0.55], [0, 0.55]], 32), st), this.part(lathe([[4.12, 0.28], [4.12, 0.38], [3.86, 0.38], [3.86, 0.28]], 48), gold), this.part(lathe([[1.5, 0.5], [1.25, 0.9], [0.7, 1.2], [0.62, 2], [1.1, 2.5], [1.35, 2.6], [1.35, 2.85], [0, 2.85]], 8), st), this.part(lathe([[1.38, 2.62], [1.46, 2.72], [1.38, 2.82]], 24), gold));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); altar.add(this.part(box(0.7, 2.3, 0.7), st, c * 3.35, 1.4, s * 3.35, -a), this.part(box(0.84, 0.16, 0.84), gold, c * 3.35, 2.5, s * 3.35, -a), this.part(box(0.84, 0.12, 0.84), gold, c * 3.35, 0.75, s * 3.35, -a)); }
    g.add(altar);
    // 다리 어귀: 섬 쪽과 땅 쪽에 두 개씩
    for (const end of ENDS) for (const x of [D.spans[end].x0 - 22, D.spans[end].x1 + 22]) for (const s of [-1, 1]) {
      const px = x * S, pz = (D.mid + s * (D.half + 20)) * S, py = this.y(px, pz), p = new THREE.Group(); p.position.set(px, py, pz);
      p.add(this.part(box(1.7, 0.6, 1.7), st, 0, 0.2, 0), this.part(lathe([[0.7, 0.4], [0.62, 0.7], [0.46, 3.2], [0.66, 3.5], [0.66, 3.8], [0, 3.8]], 6), st), this.part(lathe([[0.72, 3.48], [0.78, 3.58], [0.72, 3.68]], 6), gold), this.part(lathe([[0.68, 0.85], [0.74, 0.95], [0.66, 1.05]], 6), gold)); g.add(p);
      this.gemAt.push({ x: px, y: py + 4.7, z: pz, end });
    }
    this.root.add(g); const f = fuse(g, 0.2, 0.3); this.root.remove(g); this.root.add(f); f.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) this.junk.push(m.geometry); });
    // 빛나는 결정: 장치 위의 별과 어귀 기둥 끝
    const lit = new THREE.MeshBasicMaterial({ color: 0xffffff }), oct = new THREE.OctahedronGeometry(0.42).scale(1, 1.6, 1); this.junk.push(lit, oct);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; this.gemAt.push({ x: X + Math.cos(a) * 3.35, y: Y + 3.35, z: Z + Math.sin(a) * 3.35, end: null }); }
    this.gems = new THREE.InstancedMesh(oct, lit, this.gemAt.length); this.gems.frustumCulled = false; this.gems.castShadow = false; this.gemAt.forEach((_, i) => this.gems.setColorAt(i, DIM)); this.root.add(this.gems); this.junk.push(this.gems);
    // 별: 여덟 갈래로 뻗은 가시 결정
    const pos: number[] = [], spike = (x: number, y: number, z: number, w: number) => { const d = new THREE.Vector3(x, y, z), a = new THREE.Vector3(-z || 0.01, 0, x).normalize().multiplyScalar(w); if (!a.length()) a.set(w, 0, 0); const b = d.clone().cross(a).normalize().multiplyScalar(w); const r = [a, b, a.clone().negate(), b.clone().negate()]; for (let i = 0; i < 4; i++) for (const v of [r[i], r[(i + 1) % 4], d]) pos.push(v.x, v.y, v.z); };
    spike(0.01, 1.9, 0, 0.34); spike(0.01, -1.9, 0, 0.34); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; spike(Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25, 0.3); spike(Math.cos(a + 0.785) * 0.8, 0.02, Math.sin(a + 0.785) * 0.8, 0.22); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const sm = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }); this.heart = new THREE.Mesh(sg, sm); this.heart.position.set(X, Y + 5.2, Z); this.root.add(this.heart); this.junk.push(sg, sm);
  }

  /** 다리의 돌판과, 그 밑을 흐르는 빛의 길 */
  private deck(D: SkywayDef): void {
    const S = this.S, len = (D.spans.player.x1 - D.spans.player.x0) * S, L = len / ROWS, W = D.half * 2 * S / COLS;
    const m = photoMat('road', { color: 0xc4c8e8, roughness: 0.8 }, 1.3), d = this.b3.decals; this.junk.push(m);
    m.onBeforeCompile = (sh) => { // 발밑 고리와 조준 표시가 다리 위에서도 보이게 한다
      Object.assign(sh.uniforms, d);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (instanceMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D decalTex; uniform vec4 decalRect; uniform float decalOn; uniform float decalLinear;')
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif (decalOn > 0.5) { vec2 q = (vW.xz - decalRect.xy) / decalRect.zw; if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) { vec4 dc = texture2D(decalTex, vec2(q.x, 1.0 - q.y)); vec3 k = decalLinear > 0.5 ? pow(dc.rgb, vec3(2.2)) * 1.6 : dc.rgb; gl_FragColor.rgb = mix(gl_FragColor.rgb, k, dc.a); } }');
    };
    const one = new THREE.Group(); one.add(this.part(box(L * 0.95, 0.7, W * 0.95, 0.14), m, 0, -0.35, 0)); const geo = (fuse(one, 0.13, 0).children[0] as THREE.Mesh).geometry; this.junk.push(geo);
    this.slabs = new THREE.InstancedMesh(geo, m, ROWS * COLS * 2); this.slabs.castShadow = false; this.slabs.receiveShadow = true; this.slabs.frustumCulled = false; this.root.add(this.slabs); this.junk.push(this.slabs);
    // 빛의 길: 접혀 있을 때는 놓일 자리를 알리는 점선, 놓이면 건너는 쪽으로 흐르는 빛
    const pos: number[] = [], q: number[] = [], idx: number[] = [];
    ENDS.forEach((end, e) => { const { x0, x1 } = D.spans[end], n = pos.length / 3, from = end === 'player' ? x1 : x0, to = end === 'player' ? x0 : x1; for (const [x, k] of [[from, 0], [to, 1]]) for (const s of [-1, 1]) { pos.push(x * S, this.y(x * S, D.mid * S) + 0.16, (D.mid + s * (D.half + 6)) * S); q.push(k * len, s * (D.half + 6) * S, e); } idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...this.u, len: { value: len }, wd: { value: (D.half + 6) * S } },
      vertexShader: 'attribute vec3 q; varying vec3 p; void main() { p = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 p; uniform float t; uniform vec3 tone; uniform float wake; uniform vec2 open; uniform vec2 lay; uniform float blink; uniform float len; uniform float wd;
      void main() {
        float on = p.z < 0.5 ? open.x : open.y, laid = p.z < 0.5 ? lay.x : lay.y, a = p.x / len, e = wd - abs(p.y);
        float line = smoothstep(0.75, 0.35, abs(e - 0.6)), dash = step(0.45, fract(p.x / 2.6)), thin = smoothstep(0.32, 0.1, abs(e - 0.6));
        vec3 idle = vec3(0.45, 0.56, 1.0) * thin * dash * (0.42 + 0.5 * wake * (0.6 + 0.4 * sin(t * 3.0 - p.x * 0.3)));
        float w = fract((p.x + abs(p.y) * 0.55) / 7.0 - t * 0.55), arrow = smoothstep(0.62, 0.8, w) * smoothstep(0.98, 0.88, w) * smoothstep(0.4, 2.0, e);
        vec3 lit = tone * (line * 1.7 + arrow * 0.34 + 0.05) * step(a, laid) * (1.0 - blink * (0.5 + 0.5 * sin(t * 13.0)));
        gl_FragColor = vec4(mix(idle, lit, on), 1.0);
      }`,
    });
    const o = new THREE.Mesh(g, mat); o.renderOrder = 4; o.frustumCulled = false; this.root.add(o); this.junk.push(g, mat);
  }

  /** 장치 둘레의 바닥 고리: 차지하는 만큼 한 바퀴 찬다. 위로는 빛기둥이 선다 */
  private floor(D: SkywayDef): void {
    const S = this.S, X = D.at.x * S, Z = D.at.y * S, R = D.r * S, N = 72, pos: number[] = [], q: number[] = [], idx: number[] = [];
    for (let j = 0; j <= 8; j++) for (let i = 0; i <= N; i++) { const a = i / N * TAU, r = R * (0.36 + 0.7 * j / 8), x = X + Math.sin(a) * r, z = Z - Math.cos(a) * r; pos.push(x, this.y(x, z) + 0.12, z); q.push(i / N, r / R); if (j < 8 && i < N) { const k = j * (N + 1) + i; idx.push(k, k + 1, k + N + 1, k + N + 1, k + 1, k + N + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: 'attribute vec2 q; varying vec2 p; void main() { p = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 p; uniform float t; uniform vec3 tone; uniform float k; uniform float wake;
      float band(float r, float at, float w) { return smoothstep(w, w * 0.4, abs(r - at)); }
      void main() {
        float tick = smoothstep(0.46, 0.4, abs(fract(p.x * 24.0) - 0.5)), a8 = abs(fract(p.x * 8.0) - 0.5);
        float full = step(p.x, k) * step(0.001, k);
        vec3 gold = vec3(1.0, 0.76, 0.38), c = mix(vec3(0.42, 0.5, 0.95), gold, wake);
        float edge = band(p.y, 1.0, 0.022), gauge = band(p.y, 0.9, 0.055) * tick, inner = band(p.y, 0.62, 0.012), rays = smoothstep(0.03, 0.01, a8 * p.y) * step(0.44, p.y) * step(p.y, 0.62);
        float a = edge * (0.5 + 0.5 * wake) + inner * 0.5 + rays * 0.5 + gauge * 0.25; vec3 col = c * a;
        a = max(a, gauge * full); col = mix(col, tone * 1.5, gauge * full);
        float fill = full * smoothstep(0.62, 0.9, p.y) * step(p.y, 1.0) * 0.22, wave = wake * (1.0 - full) * band(fract(p.y * 1.2 - t * 0.35), 0.5, 0.3) * step(p.y, 1.0) * 0.12;
        col += tone * fill + c * wave; a = max(a, fill + wave);
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
      }`,
    });
    const o = new THREE.Mesh(g, m); o.renderOrder = 3; this.root.add(o); this.junk.push(g, m);
    const cg = new THREE.CylinderGeometry(0.5, 1.5, 40, 20, 1, true).translate(0, 25, 0), cm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: 'varying vec2 p; varying float f; void main() { p = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); f = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying vec2 p; varying float f; uniform float t; uniform vec3 tone; uniform float k; uniform float wake; void main() { vec3 c = mix(vec3(1.0, 0.76, 0.38), tone, smoothstep(0.0, 0.2, k)); gl_FragColor = vec4(c * wake * f * f * (1.0 - p.y) * (0.34 + 0.1 * sin(p.y * 40.0 - t * 5.0)), 1.0); }' });
    const col = new THREE.Mesh(cg, cm); col.position.set(X, this.y(X, Z), Z); col.renderOrder = 5; this.root.add(col); this.junk.push(cg, cm);
  }

  /** 허공 둘레: 걸어 들어갈 수 없는 자리를 가는 빛의 테로 두르고, 군데군데 낮은 등석을 세운다 */
  private rims(D: SkywayDef): void {
    const S = this.S, pos: number[] = [], e: number[] = [], idx: number[] = [], posts: THREE.Matrix4[] = [], w = MAP.mission.map.width * S; let walked = 0;
    const spanAt = (x: number, z: number) => ENDS.some((s) => x > (D.spans[s].x0 - 14) * S && x < (D.spans[s].x1 + 14) * S && Math.abs(z - D.mid * S) < (D.half + 12) * S);
    D.voids.forEach((poly, v) => {
      const P = poly.map((p: Vec2) => ({ x: p.x * S, z: p.y * S })), cx = P.reduce((s, p) => s + p.x, 0) / P.length, cz = P.reduce((s, p) => s + p.z, 0) / P.length;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length], len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(len / 2));
        for (let j = 0; j < n; j++) {
          const at = (k: number) => { const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, l = Math.hypot(x - cx, z - cz) || 1; return { x: x + (x - cx) / l * 0.9, z: z + (z - cz) / l * 0.9 }; }, p = at(j / n), q = at((j + 1) / n);
          if (p.z < 0.5 || p.z > MAP.h * S - 0.5 || p.x < 0 || p.x > w || spanAt(p.x, p.z) || spanAt(q.x, q.z)) continue;
          const nx = -(q.z - p.z), nz = q.x - p.x, nl = Math.hypot(nx, nz) || 1, k = pos.length / 3;
          for (const r of [p, q]) for (const s of [-1, 1]) { const x = r.x + nx / nl * s * 0.42, z = r.z + nz / nl * s * 0.42; pos.push(x, this.y(x, z) + 0.13, z); e.push(s); }
          idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
          if ((walked += len / n) > 8.5 + v % 3) { walked = 0; const o = 1.25, l = Math.hypot(p.x - cx, p.z - cz) || 1, x = p.x + (p.x - cx) / l * o * 0.2, z = p.z + (p.z - cz) / l * o * 0.2; posts.push(trs(x, this.y(x, z) - 0.05, z, rnd(posts.length) * TAU, 0.9 + rnd(posts.length + 40) * 0.3)); }
        }
      }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(e, 1)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: 'attribute float e; varying float k; varying vec2 w; void main() { k = e; w = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float k; varying vec2 w; uniform float t; void main() { float c = smoothstep(0.34, 0.12, abs(k)), h = smoothstep(1.0, 0.0, abs(k)); gl_FragColor = vec4(vec3(1.0, 0.78, 0.42) * (0.75 + 0.25 * sin(w.x * 0.16 + w.y * 0.2 + t * 1.1)), c * 0.85 + h * 0.16); }' });
    const o = new THREE.Mesh(g, m); o.renderOrder = 3; this.root.add(o); this.junk.push(g, m);
    const st = photoMat('marble', { color: 0xa6acd0, roughness: 0.8 }, 1), lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9fc4ff).multiplyScalar(1.5) }), one = new THREE.Group(); this.junk.push(st, lit);
    one.add(this.part(lathe([[0.42, 0], [0.42, 0.2], [0.3, 0.3], [0.24, 0.95], [0.36, 1.05], [0.36, 1.2], [0, 1.2]], 6), st), this.part(new THREE.OctahedronGeometry(0.2).scale(1, 1.5, 1), lit, 0, 1.5, 0));
    for (const c of fuse(one, 0.3, 0.2).children as THREE.Mesh[]) { const im = instanced(c.geometry, c.material as THREE.Material, posts, c.material === st); this.root.add(im); this.junk.push(c.geometry, im); }
  }

  /** 허공 아래: 금빛 선으로 이은 별자리와 천천히 도는 큰 고리. 별 하늘(voidSky)과 돌길 사이에 떠 있다 */
  private deep(D: SkywayDef): void {
    const S = this.S, pos: number[] = [], q: number[] = [], idx: number[] = [], quad = (ax: number, az: number, bx: number, bz: number, w: number, kind: number) => { const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * w, nz = (bx - ax) / l * w, k = pos.length / 3; for (const [x, z, u] of [[ax, az, 0], [bx, bz, 1]]) for (const s of [-1, 1]) { pos.push(x + nx * s, 0, z + nz * s); q.push(u, s, kind); } idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); };
    const star = (x: number, z: number, r: number) => quad(x - r, z, x + r, z, r, 1);
    D.voids.forEach((poly, v) => {
      const xs = poly.map((p: Vec2) => p.x * S), zs = poly.map((p: Vec2) => p.y * S), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), n = x1 - x0 > 30 ? 8 : 4; let last: [number, number] | null = null;
      for (let i = 0; i < n; i++) { const x = x0 - 4 + (x1 - x0 + 8) * (i + 0.5) / n, z = z0 + (z1 - z0) * (0.1 + 0.8 * rnd(v * 13 + i)) - 9; if (last) quad(last[0], last[1], x, z, 0.12, 0); star(x, z, 0.9 + rnd(v * 7 + i) * 1.1); last = [x, z]; }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: 'attribute vec3 q; varying vec3 p; varying float w; void main() { p = q; w = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 p; varying float w; uniform float t; void main() { vec3 c; if (p.z < 0.5) c = vec3(1.0, 0.8, 0.5) * (1.0 - abs(p.y)) * 0.5; else { vec2 v = vec2(p.x * 2.0 - 1.0, p.y); float r = length(v); c = vec3(1.0, 0.88, 0.66) * (pow(max(0.0, 1.0 - r), 3.0) * 1.6 + 0.35 * max(0.0, 1.0 - abs(v.x * v.y) * 60.0) * max(0.0, 1.0 - r)) * (0.8 + 0.2 * sin(t * 1.3 + w)); } gl_FragColor = vec4(c, 1.0); }' });
    const o = new THREE.Mesh(g, m); o.position.y = -20; o.renderOrder = -4; o.frustumCulled = false; this.root.add(o); this.junk.push(g, m);
  }

  update(a: ArenaState, real: number): void {
    const s = a.skyway, D = MAP.skyway, U = this.u; if (!s || !D) return;
    const now = a.b.time, dt = this.was < 0 ? 9 : Math.min(0.1, Math.max(0, real - this.was)); this.was = real; U.t.value = real;
    const end = spanEnd(s), left = s.at - now, awake = s.phase === 'awake' ? 1 : 0;
    if (s.side) U.tone.value.copy(TONE[s.side]); U.k.value = s.phase === 'sleep' ? 0 : s.k;
    U.wake.value += ((s.phase === 'sleep' ? 0 : awake ? 1 : 0.55) - U.wake.value) * Math.min(1, dt * 3);
    U.blink.value = s.phase === 'open' && left < SKYWAY.warn ? 0.4 + 0.6 * (1 - left / SKYWAY.warn) : 0;
    const S = this.S, len = (D.spans.player.x1 - D.spans.player.x0) * S; let moved = false;
    ENDS.forEach((e, n) => {
      const on = end === e; if (on && s.side) this.last[e] = s.side;
      const g = this.grow[e] = on ? Math.min(1, dt > 1 ? 1 : this.grow[e] + dt / 1.5) : Math.max(0, dt > 1 ? 0 : this.grow[e] - dt / 1.1);
      U.open.value.setComponent(n, C01(g * 3)); U.lay.value.setComponent(n, on ? ease(g * 1.2) * 1.02 : 1.02);
      const shake = on && U.blink.value > 0; if (g > 0 && (g < 1 || shake) || !on && this.still) moved = true;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const i = n * ROWS * COLS + r * COLS + c, k = r / ROWS, x = e === 'player' ? D.spans[e].x1 * S - (k + 0.5 / ROWS) * len : D.spans[e].x0 * S + (k + 0.5 / ROWS) * len, z = (D.mid + (c - 1) * D.half * 2 / COLS) * S, j = rnd(i), f = on ? ease((g * 1.6 - k * 0.6 - j * 0.12) / 0.55) : C01(1 - ((1 - g) * 1.7 - j * 0.6) / 0.9);
        const o = this.o, y = this.y(x, z) + 0.1;
        if (f <= 0.001) o.scale.setScalar(0); else o.scale.setScalar(on ? 0.6 + 0.4 * f : 0.35 + 0.65 * f);
        o.position.set(x + (1 - f) * (j - 0.5) * 9, y - (1 - f) * (on ? 9 : 16) + (shake ? Math.sin(real * 26 + i * 2.1) * 0.05 * U.blink.value : 0) - j * 0.07, z + (1 - f) * (rnd(i + 90) - 0.5) * 8);
        o.rotation.set((1 - f) * (j - 0.5) * 3, (1 - f) * (rnd(i + 7) - 0.5) * 2 + (j - 0.5) * 0.03, (1 - f) * (rnd(i + 31) - 0.5) * 3); o.updateMatrix(); this.slabs.setMatrixAt(i, o.matrix);
      }
    });
    if (moved || dt > 1 || end) this.slabs.instanceMatrix.needsUpdate = true; this.still = !!end; this.slabs.visible = this.grow.player > 0 || this.grow.enemy > 0 || dt > 1;
    // 결정: 잠들면 어둡고, 깨어나면 금빛, 차지하면 편의 빛깔
    const tone = s.side && (s.phase === 'open' || s.k > 0) ? this.c.copy(GOLD).lerp(TONE[s.side], s.phase === 'open' ? 1 : C01(s.k * 1.6)) : this.c.copy(DIM).lerp(GOLD, U.wake.value), spin = real * (0.4 + awake * 0.8 + s.k * 1.4);
    (this.heart.material as THREE.MeshBasicMaterial).color.copy(tone).multiplyScalar(1.1 + U.wake.value * 0.8); this.heart.rotation.y = spin; this.heart.position.y = this.y(D.at.x * S, D.at.y * S) + 4.9 + Math.sin(real * 1.4) * 0.18 + (s.phase === 'sleep' ? -0.7 : 0); this.heart.scale.setScalar(s.phase === 'sleep' ? 0.72 : 1 + s.k * 0.2);
    const col = new THREE.Color(); this.gemAt.forEach((p, i) => { const lit = p.end === null || p.end === end; this.o.position.set(p.x, p.y + Math.sin(real * 1.7 + i) * 0.1, p.z); this.o.rotation.set(0, real * 0.7 + i, 0); this.o.scale.setScalar(p.end === null ? 0.8 : 1); this.o.updateMatrix(); this.gems.setMatrixAt(i, this.o.matrix); this.gems.setColorAt(i, col.copy(lit ? tone : DIM).multiplyScalar(lit ? 1.5 : 0.9 + 0.5 * awake)); });
    this.gems.instanceMatrix.needsUpdate = true; this.gems.instanceColor!.needsUpdate = true;
  }
  dispose(): void { this.root.removeFromParent(); for (const j of this.junk) j.dispose(); }
}
