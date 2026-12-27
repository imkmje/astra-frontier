/**
 * 솔리스 스퀘어의 그림: 거울탑 둘(본편의 거울탑 모형), 둘레의 차오르는 고리, 큰길로 내려오는 빛의 길, 포탑을 비추는 빛줄기.
 * 규칙(mirrors.ts 의 a.mirrors)은 읽기만 한다. 등은 하나도 켜지 않는다 (켜진 등의 수가 바뀌면 모든 셰이더를 새로 만든다).
 * 움직이는 것은 처음부터 모두 세워 두고 셰이더에 넣는 값과 방향만 바꾼다.
 */
import * as THREE from 'three';
import type { Side, Vec2 } from '../engine/types';
import type { Battle3D } from '../render3d/battle3d';
import { buildMirror, type TowerKit } from '../render3d/field/towers';
import { MAP, type MirrorsDef } from './map';
import { BOTH, MIRRORS, bothLit, litBy, type MirrorNo } from './mirrors';
import type { ArenaState } from './rules';
import { TAU } from './shapes';

const TONE: Record<Side, THREE.Color> = { player: new THREE.Color(0x4fb8ff), enemy: new THREE.Color(0xff5a34) }, GOLD = new THREE.Color(0xffc866), DIM = new THREE.Color(0x7a6a52);
const SIDES: Side[] = ['player', 'enemy'];
/** 탑의 크기와 거울이 달린 높이 (본편 모형을 키운다) */
const BIG = 2.3, HEAD = 2.1 * BIG;
const C01 = (x: number): number => Math.min(1, Math.max(0, x));
const ADD = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending } as const;

interface Spot { kit: TowerKit; u: { t: { value: number }; tone: { value: THREE.Color }; k: { value: number }; wake: { value: number } }; open: number; yaw: number; x: number; y: number; z: number }
interface Way { side: Side; n: MirrorNo; up: number; mat: THREE.ShaderMaterial; parts: THREE.Mesh[] }

export class MirrorsFx {
  readonly root = new THREE.Group();
  private junk: Array<{ dispose(): void }> = []; private t = { value: 0 };
  private spots: Spot[] = []; private ways: Way[] = []; private rays: THREE.Mesh[] = []; private rayMat!: THREE.ShaderMaterial; private ring!: THREE.Mesh; private aimed = -1; private ray = 0; private was = -1;

  constructor(private b3: Battle3D) {
    const D = MAP.mirrors!; for (const n of BOTH) this.spot(D, n); for (const s of SIDES) for (const n of BOTH) this.way(D, s, n); this.shafts(); b3.world.add(this.root);
  }
  private get S(): number { return this.b3.unit; }
  private y(x: number, z: number): number { return this.b3.heightAt(x, z); }

  /** 탑과, 둘레에 차오르는 바닥 고리 */
  private spot(D: MirrorsDef, n: MirrorNo): void {
    const S = this.S, X = D.at[n].x * S, Z = D.at[n].y * S, Y = this.y(X, Z), kit = buildMirror(0); kit.root.scale.setScalar(BIG); kit.root.position.set(X, Y, Z); this.root.add(kit.root);
    kit.root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; this.junk.push(m.geometry); const w = m.material as THREE.MeshStandardMaterial; if (this.junk.includes(w)) return; this.junk.push(w);
      if (w.color.getHex() === 0x929daa) { w.color.setHex(0xc2a066); w.metalness = 0.25; w.roughness = 0.65; } else if (w.color.getHex() === 0x3a4048) w.color.setHex(0x4a3c2c); }); // 쇳빛 대신 이 도시의 금빛 돌
    const u: Spot['u'] = { t: this.t, tone: { value: GOLD.clone() }, k: { value: 0 }, wake: { value: 0 } };
    const R = D.r * S, N = 64, J = 6, pos: number[] = [], q: number[] = [], idx: number[] = [];
    for (let j = 0; j <= J; j++) for (let i = 0; i <= N; i++) { const a = i / N * TAU, r = R * (0.3 + 0.76 * j / J), x = X + Math.sin(a) * r, z = Z - Math.cos(a) * r; pos.push(x, this.y(x, z) + 0.12, z); q.push(i / N, r / R); if (j < J && i < N) { const k = j * (N + 1) + i; idx.push(k, k + 1, k + N + 1, k + N + 1, k + 1, k + N + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: 'attribute vec2 q; varying vec2 p; void main() { p = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 p; uniform float t; uniform vec3 tone; uniform float k; uniform float wake;
      float band(float r, float at, float w) { return smoothstep(w, w * 0.4, abs(r - at)); }
      void main() {
        float tick = smoothstep(0.47, 0.4, abs(fract(p.x * 32.0) - 0.5)), full = step(p.x, k) * step(0.001, k);
        vec3 c = mix(vec3(0.42, 0.36, 0.28), vec3(1.0, 0.76, 0.38), wake);
        float edge = band(p.y, 1.0, 0.024), gauge = band(p.y, 0.89, 0.06) * tick, ray = smoothstep(0.02, 0.006, abs(fract(p.x * 16.0) - 0.5) * p.y) * step(0.36, p.y) * smoothstep(0.78, 0.4, p.y);
        float a = edge * (0.45 + 0.55 * wake) + ray * (0.25 + 0.45 * wake) + gauge * (0.14 + 0.18 * wake); vec3 col = c * a;
        a = max(a, gauge * full); col = mix(col, tone * 1.5, gauge * full);
        float fill = full * smoothstep(0.5, 0.88, p.y) * step(p.y, 1.0) * 0.2, wave = wake * (1.0 - full) * band(fract(p.y * 1.2 - t * 0.35), 0.5, 0.3) * step(p.y, 1.0) * 0.12;
        col += tone * fill + c * wave; a = max(a, fill + wave);
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
      }`,
    });
    const o = new THREE.Mesh(g, m); o.renderOrder = 3; this.root.add(o); this.junk.push(g, m);
    this.spots.push({ kit, u, open: 0, yaw: n ? Math.PI / 2 : -Math.PI / 2, x: X, y: Y, z: Z });
  }

  /** 빛의 길 하나: 탑에서 땅으로 내려오는 빛줄기와, 땅에 깔린 띠 */
  private way(D: MirrorsDef, side: Side, n: MirrorNo): void {
    const S = this.S, W = D.ways[side][n].map((p: Vec2) => ({ x: p.x * S, z: p.y * S })), H = D.half * S, pos: number[] = [], q: number[] = [], idx: number[] = [], cum: number[] = [0];
    for (let i = 1; i < W.length; i++) cum.push(cum[i - 1] + Math.hypot(W[i].x - W[i - 1].x, W[i].z - W[i - 1].z)); const len = cum[cum.length - 1], skip = D.r * S * 0.36;
    // 가운데 선을 촘촘히 나누고, 꺾이는 곳은 둥글게 돌린다
    const at = (d: number) => { let i = 1; while (i < W.length - 1 && d > cum[i]) i++; const k = (d - cum[i - 1]) / (cum[i] - cum[i - 1]); return { x: W[i - 1].x + (W[i].x - W[i - 1].x) * k, z: W[i - 1].z + (W[i].z - W[i - 1].z) * k }; }, C = 6, N = Math.round(len / 1.6), soft = 5;
    for (let i = 0; i <= N; i++) {
      const d = skip + (len - skip) * i / N, a = at(Math.max(0, d - soft)), b = at(Math.min(len, d + soft)), p = at(d), m = { x: (a.x + b.x + p.x * 2) / 4, z: (a.z + b.z + p.z * 2) / 4 }, l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      for (let j = 0; j <= C; j++) { const s = j / C * 2 - 1, x = m.x + nx * s * H, z = m.z + nz * s * H; pos.push(x, this.y(x, z) + 0.13, z); q.push(d, s, 0); if (i < N && j < C) { const k = i * (C + 1) + j; idx.push(k, k + 1, k + C + 1, k + C + 1, k + 1, k + C + 2); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      ...ADD, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { t: this.t, tone: { value: TONE[side].clone() }, up: { value: 0 }, dim: { value: 1 }, len: { value: len }, wd: { value: H } },
      vertexShader: 'attribute vec3 q; varying vec3 p; void main() { p = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 p; uniform float t; uniform vec3 tone; uniform float up; uniform float dim; uniform float len; uniform float wd;
      void main() {
        float e = (1.0 - abs(p.y)) * wd, x = p.x, gold = 0.0, a = 0.0; vec3 g = vec3(1.0, 0.8, 0.46);
        if (p.z < 0.5) {
          float line = smoothstep(0.42, 0.14, abs(e - 0.5)), w = fract((x + abs(p.y) * 3.2) / 9.0 - t * 0.5), arrow = smoothstep(0.55, 0.8, w) * smoothstep(1.0, 0.88, w) * smoothstep(0.6, 2.4, e);
          float mote = pow(0.5 + 0.5 * sin(x * 1.7 - t * 2.6 + sin(p.y * 7.0) * 2.0), 6.0) * smoothstep(1.0, 0.2, abs(p.y));
          float cap = smoothstep(0.0, 3.0, len - x);
          gl_FragColor = vec4((tone * (line * 0.95 + arrow * 0.2) + g * (0.085 + 0.07 * mote) * smoothstep(0.2, 2.0, e)) * cap * step(x, up * (len + 1.0)) * dim, 1.0);
        } else {
          float d = abs(p.y); gl_FragColor = vec4(mix(g, tone, 0.35) * (exp(-d * d * 40.0) * 0.55 + exp(-d * d * 6.0) * 0.16) * smoothstep(1.0, 0.7, d) * smoothstep(1.0, 0.55, x) * smoothstep(0.0, 0.2, up) * dim, 1.0);
        }
      }`,
    });
    const o = new THREE.Mesh(g, mat); o.renderOrder = 4; this.root.add(o); this.junk.push(g, mat);
    // 거울에서 길이 꺾이는 곳으로 떨어지는 빛줄기: 십자로 세운 두 띠
    const A = new THREE.Vector3(W[0].x, this.y(W[0].x, W[0].z) + HEAD, W[0].z), B = new THREE.Vector3(W[1].x, this.y(W[1].x, W[1].z) + 0.4, W[1].z), air = new THREE.Mesh(this.strip(A.distanceTo(B), 2.2), mat); this.lay(air, A, B); air.renderOrder = 5; this.root.add(air);
    this.ways.push({ side, n, up: 0, mat, parts: [o, air] });
  }
  /** 길이 len 인 십자 띠. q = (0~1 자리, -1~1 너비, 1) */
  private strip(len: number, w: number): THREE.BufferGeometry {
    const pos: number[] = [], q: number[] = []; for (const up of [0, 1]) for (const [x, s] of [[0, -1], [1, -1], [0, 1], [0, 1], [1, -1], [1, 1]]) { pos.push(x * len, up ? s * w : 0, up ? 0 : s * w); q.push(x, s, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 3)); this.junk.push(g); return g;
  }
  private lay(o: THREE.Mesh, A: THREE.Vector3, B: THREE.Vector3): void { o.position.copy(A); o.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), B.clone().sub(A).normalize()); }

  /** 둘을 모두 켰을 때 두 탑에서 적의 포탑으로 가는 빛줄기와 포탑 발치의 고리 */
  private shafts(): void {
    const m = this.rayMat = new THREE.ShaderMaterial({ ...ADD, uniforms: { t: this.t, tone: { value: GOLD.clone() }, k: { value: 0 } },
      vertexShader: 'attribute vec3 q; varying vec3 p; void main() { p = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 p; uniform float t; uniform vec3 tone; uniform float k;
      void main() { vec3 g = vec3(1.0, 0.84, 0.5);
        if (p.z > 0.5) { float d = abs(p.y); gl_FragColor = vec4(mix(g, tone, 0.25) * (exp(-d * d * 60.0) * 0.8 + exp(-d * d * 7.0) * 0.18 * (0.8 + 0.2 * sin(p.x * 60.0 - t * 9.0))) * smoothstep(1.0, 0.7, d) * k, 1.0); }
        else { float r = p.y, w = fract(r * 1.5 - t * 0.6); gl_FragColor = vec4((g * smoothstep(0.05, 0.02, abs(r - 0.93)) * 1.1 + mix(g, tone, 0.4) * smoothstep(0.5, 0.9, w) * smoothstep(1.0, 0.92, w) * 0.35 * smoothstep(1.0, 0.8, r)) * step(0.4, r) * k, 1.0); } }` }); this.junk.push(m);
    for (const n of BOTH) { void n; const o = new THREE.Mesh(this.strip(1, 1.5), m); o.renderOrder = 5; o.frustumCulled = false; this.root.add(o); this.rays.push(o); }
    const g = new THREE.RingGeometry(3, 8, 48, 1).rotateX(-Math.PI / 2), v = g.attributes.position, q: number[] = []; for (let i = 0; i < v.count; i++) q.push(0, Math.hypot(v.getX(i), v.getZ(i)) / 8, 0); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 3));
    this.ring = new THREE.Mesh(g, m); this.ring.renderOrder = 4; this.ring.frustumCulled = false; this.root.add(this.ring); this.junk.push(g);
  }

  private c = new THREE.Color();
  update(a: ArenaState, real: number): void {
    const M = a.mirrors; if (!M) return;
    const now = a.b.time, first = this.was < 0, dt = first ? 9 : Math.min(0.1, Math.max(0, real - this.was)); this.was = real; this.t.value = real; let shine = 0;
    for (const n of BOTH) {
      const s = M.m[n], p = this.spots[n], lit = litBy(s), wake = s.phase === 'sleep' ? 0 : s.phase === 'awake' ? 1 : 0.6, on = lit ? 1 : 0; if (lit) shine += 0.5;
      p.u.wake.value += (wake - p.u.wake.value) * Math.min(1, dt * 3); p.u.k.value = s.phase === 'sleep' ? 0 : s.k; if (s.side) p.u.tone.value.copy(TONE[s.side]);
      // 잠들면 고개를 숙이고, 깨어나면 조금 들고, 켜지면 빛의 길 쪽을 본다
      const goal = lit ? 1 : s.phase === 'awake' ? 0.45 + 0.4 * s.k : 0; p.open += (goal - p.open) * Math.min(1, dt * 2.5);
      if (lit) { const w = MAP.mirrors!.ways[lit][n]; const want = -Math.atan2(w[1].y - w[0].y, w[1].x - w[0].x); let d = want - p.yaw; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; p.yaw += d * Math.min(1, dt * 3); }
      p.kit.root.rotation.y = p.yaw; p.kit.pose(p.open, real, on);
      const blink = lit && s.at - now < MIRRORS.warn ? 0.55 + 0.45 * Math.sin(real * 13) : 1, tone = s.phase === 'sleep' ? this.c.copy(DIM) : s.side && s.k > 0 ? this.c.copy(GOLD).lerp(TONE[s.side], C01(s.k * 1.4) * 0.8) : this.c.copy(GOLD);
      p.kit.glow.color.copy(tone).multiplyScalar((s.phase === 'sleep' ? 0.5 : 1.5) * blink); p.kit.glow.emissive.copy(p.kit.glow.color);
      for (const w of this.ways) if (w.n === n) {
        const mine = lit === w.side; w.up = mine ? Math.min(1, w.up + dt / 1.1) : Math.max(0, w.up - dt / 0.5); const show = first || w.up > 0; for (const o of w.parts) o.visible = show;
        w.mat.uniforms.up.value = mine ? 1 - (1 - w.up) ** 2 : 1; w.mat.uniforms.dim.value = mine ? blink : w.up;
      }
    }
    // 포탑을 비추는 빛줄기
    const T = M.shone, u = T && a.b.units.find((x) => x.uid === T.uid);
    if (u && T.uid !== this.aimed) {
      this.aimed = T.uid; const S = this.S, x = u.pos.x * S, z = u.pos.y * S, y = this.y(x, z), B = new THREE.Vector3(x, y + 7, z); this.rayMat.uniforms.tone.value.copy(TONE[T.side]); this.ring.position.set(x, y + 0.3, z);
      this.rays.forEach((o, n) => { const p = this.spots[n], A = new THREE.Vector3(p.x, p.y + HEAD + 0.6, p.z); this.lay(o, A, B); o.scale.x = A.distanceTo(B); });
    }
    if (!u && this.ray <= 0) this.aimed = -1;
    this.ray = Math.max(0, Math.min(1, this.ray + (u ? dt / 0.8 : -dt / 0.4))); const B = bothLit(M), k = this.ray * (B && B.until - now < MIRRORS.warn ? 0.6 + 0.4 * Math.sin(real * 13) : 1); this.rayMat.uniforms.k.value = k; for (const o of [...this.rays, this.ring]) o.visible = first || k > 0;
    this.b3.shineTo = shine;
  }
  dispose(): void { this.root.removeFromParent(); for (const j of this.junk) j.dispose(); }
}
