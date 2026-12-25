/**
 * 이바르 「오로라 드리우기」 · 고드름 · 하얀 밤 · 뜨거운 찻주전자 · 궁극기 「하늘이 내려앉는 밤」 입체 연출 (그림만, 5.109)
 * 읽는 값: state.curtains, state.whiteNights, state.skyFx (짧은 그림), state.ultRuns 의 lowSky.
 *
 *  · 오로라   : 양 끝에 얼음 기둥이 솟고, 그 사이에 초록에서 보라로 번지는 빛의 장막이 천처럼 물결친다. 바닥에 빛이 어린다.
 *  · 지나는 공격: 장막에 물무늬가 번진다.  · 어는 적: 얼음 덩이가 몸을 감쌌다가 깨진다.
 *  · 고드름   : 사람 몇 배만 한 얼음 송곳이 내리꽂힌다.  · 하얀 밤: 낮은 눈안개가 깔려 소용돌이친다.
 *  · 찻주전자 : 커다란 놋주전자가 기울며 김을 뿜고, 아군 머리 위로 따뜻한 김이 오른다.
 *  · 하늘이 내려앉는 밤: 여섯 장막이 둘러서고 머리 위에서 오로라가 돌다가 땅으로 내려앉아 얼음 가시로 터진다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { puffTex, thinRing } from './fKit';

const GREEN = new THREE.Color(0x6ff0b8), PALE = new THREE.Color(0xd8fff0), VIOLET = new THREE.Color(0xa080ff), ICE = new THREE.Color(0xbfe8ff), SNOW = new THREE.Color(0xf4f9ff), STEAM = new THREE.Color(0xfff3e2), WARM = new THREE.Color(0xffb878), DARK = new THREE.Color(0x0a1622), LIT = new THREE.Color(0x3fd8a0), TAU = Math.PI * 2;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const std = (color: number, r: number, mt: number, em = 0, ei = 0, op = 1) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: mt, emissive: em, emissiveIntensity: ei, flatShading: true, transparent: op < 1, opacity: op, side: THREE.DoubleSide });
const lathe = (pts: Array<[number, number]>, seg: number) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, shadow = true) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0; }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): void { if (this.n >= this.max || sx < 0.02 || sy < 0.02) return; this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz))); }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
const join = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false)!;

/** 물결치는 빛 천: 가로 u(0~1) · 세로 v(0 땅 ~ 1 꼭대기). 보통 섞기라 밝은 눈밭에서도 색이 보인다 */
const VEIL_V = /* glsl */`
  uniform float uT, uAmp, uSeed, uLen, uLean; varying vec2 vUv; varying float vFold;
  void main() {
    vUv = uv; vec3 p = position; float x = uv.x * uLen, h = uv.y;
    float a = sin(x * 0.42 + uT * 0.9 + uSeed) * 0.62 + sin(x * 0.95 - uT * 1.25 + uSeed * 2.1) * 0.3 + sin(x * 1.9 + uT * 1.9) * 0.12;
    vFold = cos(x * 0.42 + uT * 0.9 + uSeed) * 0.62 + cos(x * 0.95 - uT * 1.25 + uSeed * 2.1) * 0.55;
    p.z += a * uAmp * (0.35 + 0.65 * h) * smoothstep(0.0, 0.08, uv.x) * smoothstep(1.0, 0.92, uv.x);
    p.z -= uLean * pow(h, 1.35) * (0.86 + 0.14 * sin(x * 0.3 + uT * 0.7 + uSeed));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const VEIL_F = /* glsl */`
  uniform float uT, uK, uSeed, uLen, uRise; uniform vec4 uHit[4]; varying vec2 vUv; varying float vFold;
  float h1(float n) { return fract(sin(n * 91.7 + uSeed) * 4375.5); }
  float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
  void main() {
    float x = vUv.x * uLen, v = vUv.y;
    float ray = 0.55 * n1(x * 1.7 + uT * 0.55) + 0.45 * n1(x * 4.6 - uT * 0.8);
    float top = 0.55 + 0.45 * n1(x * 0.7 + uT * 0.35 + 7.0);
    float body = smoothstep(0.0, 0.05, v) * (1.0 - smoothstep(top * 0.35, top, v));
    float hem = exp(-pow((v - 0.07) / 0.05, 2.0));
    vec3 c = mix(vec3(0.10, 0.86, 0.50), vec3(0.10, 0.62, 0.80), smoothstep(0.12, 0.45, v));
    c = mix(c, vec3(0.50, 0.24, 0.95), smoothstep(0.38, 0.85, v));
    c = mix(c, vec3(0.75, 1.25, 0.95), hem * 0.75) * (0.85 + 0.55 * ray + 0.22 * vFold);
    float a = body * (0.34 + 0.62 * ray + 0.14 * vFold) + hem * 0.55;
    for (int i = 0; i < 4; i++) { float d = distance(vec2(x, v * 12.0), uHit[i].xy), g = uHit[i].z; float r = exp(-pow((d - g * 5.0) / 0.55, 2.0)) * (1.0 - g) * uHit[i].w; c += vec3(0.9, 1.3, 1.1) * r; a += r * 0.8; }
    a *= smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x) * uK * (1.0 - smoothstep(uRise - 0.15, uRise, v));
    if (a < 0.004) discard;
    gl_FragColor = vec4(c * 1.15, clamp(a, 0.0, 0.92));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
/** 땅에 깔려 도는 눈안개 한 겹: 이어진 구름 무늬 */
const FOG_F = /* glsl */`
  uniform float uT, uK, uSeed; varying vec2 vUv;
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
  void main() {
    vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = uT * 0.16 + (1.0 - r) * 1.9;
    p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
    vec2 q = p * 3.4 + uSeed; float w = n2(q + uT * 0.12);
    float f = 0.52 * n2(q + w * 1.6) + 0.3 * n2(q * 2.3 - uT * 0.1) + 0.18 * n2(q * 5.1 + w);
    float k = smoothstep(0.24, 0.72, f) * (1.0 - smoothstep(0.72, 1.0, r + (f - 0.5) * 0.24)) * uK;
    if (k < 0.004) discard;
    gl_FragColor = vec4(mix(vec3(0.66, 0.78, 0.92), vec3(1.0, 1.02, 1.05), smoothstep(0.35, 0.75, f)), k);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
/** 머리 위에서 도는 오로라 (가운데는 비워 싸움이 보이게) */
const SKY_F = /* glsl */`
  uniform float uT, uK; varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x);
    float b = 0.5 + 0.5 * sin(a * 3.0 + r * 9.0 - uT * 1.7 + 0.8 * sin(a * 2.0 - uT)), c2 = 0.5 + 0.5 * sin(a * 5.0 - r * 6.0 + uT * 1.1);
    vec3 c = mix(vec3(0.12, 0.88, 0.55), vec3(0.48, 0.28, 0.95), c2);
    float k = b * smoothstep(0.32, 0.72, r) * (1.0 - smoothstep(0.82, 1.0, r)) * uK;
    if (k < 0.004) discard;
    gl_FragColor = vec4(c * (0.9 + 0.5 * b), k);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
class Veil {
  readonly mesh: THREE.Mesh; readonly u: Record<string, THREE.IUniform>;
  constructor(geo: THREE.BufferGeometry, seed: number) {
    this.u = { uT: { value: 0 }, uK: { value: 0 }, uAmp: { value: 1 }, uLean: { value: 6 }, uSeed: { value: seed }, uLen: { value: 28 }, uRise: { value: 1 }, uHit: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 1, 0)) } };
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VEIL_V, fragmentShader: VEIL_F, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false;
  }
}
const VEILS = 12;

export function makeIvarUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.05), band = bandTex(), puffT = puffTex();
  const rings = new Sprites(40, ringT, true, true, 6), glows = new Sprites(150, dot, false, true, 9), pools = new Sprites(90, dot, true, false, 4), fog = new Sprites(150, puffT, false, false, 8), steam = new Sprites(70, puffT, false, false, 9), beams = new Beams(24, band, true, 8), sparks = new Sparks(320, dot, true);
  const veilGeo = new THREE.PlaneGeometry(1, 1, 64, 10).translate(0, 0.5, 0), veils = Array.from({ length: VEILS * 2 }, (_, i) => new Veil(veilGeo, i * 2.3));
  const skyU = { uT: { value: 0 }, uK: { value: 0 } }, sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY_F, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  const mistGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mists = Array.from({ length: 6 }, (_, i) => { const u = { uT: { value: 0 }, uK: { value: 0 }, uSeed: { value: i * 5.7 } }, m = new THREE.Mesh(mistGeo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: FOG_F, transparent: true, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 8; m.visible = false; return { m, u }; });
  sky.frustumCulled = false; sky.renderOrder = 10; sky.visible = false;
  const iceM = (op: number, ei = 0.4) => std(0xa9dcf6, 0.1, 0.15, 0x3a9ad0, ei, op);
  const shard = (h: number, r: number) => new THREE.CylinderGeometry(r * 0.12, r, h, 5).translate(0, h / 2, 0);
  // 장막 끝의 얼음 기둥 다발
  const post = new Prop(join([shard(5.2, 0.62), shard(3.1, 0.46).rotateZ(0.32).translate(0.35, 0, 0.1), shard(2.6, 0.42).rotateZ(-0.36).translate(-0.3, 0, -0.15), shard(2.1, 0.36).rotateX(0.42).translate(0.05, 0, 0.35), shard(1.8, 0.34).rotateX(-0.45).translate(0, 0, -0.35)]), iceM(1, 0.55), 26);
  // 어는 적을 감싸는 얼음 · 깨진 조각 · 가시
  const block = new Prop(join([new THREE.IcosahedronGeometry(1, 0).scale(1, 1.35, 0.95).translate(0, 1.05, 0), shard(1.9, 0.42).rotateZ(-0.5).translate(0.55, 0, 0.2), shard(1.6, 0.38).rotateZ(0.55).translate(-0.6, 0, -0.1), shard(1.4, 0.34).rotateX(0.6).translate(0, 0, 0.6)]), iceM(0.62, 0.3), 60);
  const chip = new Prop(new THREE.TetrahedronGeometry(0.62, 0), iceM(1, 0.45), 180), spike = new Prop(shard(1, 0.17), iceM(1, 0.5), 90);
  // 고드름: 끝이 원점, 위로 갈수록 굵다
  const icicle = new Prop(join([new THREE.CylinderGeometry(1.25, 0.05, 9, 7).translate(0, 4.5, 0), new THREE.CylinderGeometry(0.62, 0.04, 5.4, 6).rotateZ(-0.09).translate(1.05, 6.1, 0.2), new THREE.CylinderGeometry(0.55, 0.04, 4.6, 6).rotateZ(0.11).translate(-1, 6.5, -0.3)]), iceM(0.94, 0.5), 14);
  // 놋주전자: 몸통 · 뚜껑 · 부리 · 손잡이
  const brass = std(0xd09a48, 0.28, 0.85, 0x4a2c08, 0.45);
  const kettle = new Prop(join([lathe([[0.01, 0], [1.5, 0.05], [1.95, 0.6], [1.9, 1.4], [1.35, 2.15], [0.8, 2.4]], 16), lathe([[0.86, 2.38], [0.6, 2.7], [0.16, 2.82], [0.16, 2.95], [0.27, 3.08], [0.16, 3.24], [0.01, 3.28]], 12), new THREE.CylinderGeometry(0.2, 0.46, 1.9, 8).rotateZ(-0.85).translate(2.35, 1.65, 0), new THREE.CylinderGeometry(0.3, 0.2, 0.3, 8).rotateZ(-0.85).translate(3.12, 2.32, 0)]), brass, 3);
  const handle = new Prop(join([new THREE.TorusGeometry(1.45, 0.14, 6, 18, Math.PI).translate(0, 2.45, 0), new THREE.CylinderGeometry(0.24, 0.24, 1.2, 8).rotateZ(Math.PI / 2).translate(0, 3.9, 0)]), std(0x4a3222, 0.8, 0.1), 3);
  const props = [post, block, chip, spike, icicle, kettle, handle], sprites = [rings, glows, pools, fog, steam];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), ...veils.map((v) => v.mesh), ...mists.map((q) => q.m), sky, beams.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'lowSky');
      if (!st.curtains?.length && !run && !st.whiteNights?.length && !st.skyFx?.length && sparks.live === 0) { if (group.visible) { group.visible = false; for (const v of veils) v.mesh.visible = false; } return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); beams.begin(ctx.camera);
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.5, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      const spray = (x: number, y: number, z: number, n: number, v0: number, up: number, col: THREE.Color, seed: number) => { for (let j = 0; j < Math.ceil(n * n3); j++) { const a = hash(j, seed) * TAU, v = v0 * (0.5 + hash(j, 3) * 0.8); sparks.emit(x, y, z, Math.cos(a) * v, up * (0.5 + hash(j, 5) * 0.8), Math.sin(a) * v, 0.6 + hash(j, 7) * 0.5, 0.55, j % 3 ? col : PALE, 1, 10, 0.6, 0.8); } };
      /** 얼음 조각이 튀어 떨어진다 */
      const chips = (x: number, y: number, z: number, age: number, n: number, v0: number, up: number, size: number, seed: number) => { if (age < 0 || age > 1.2) return; for (let j = 0; j < Math.ceil(n * n3); j++) { const a = hash(j, seed) * TAU, v = v0 * (0.4 + hash(j, seed + 1) * 0.8), h = y + 0.6 + up * (0.5 + hash(j, seed + 2) * 0.7) * age - 16 * age * age, s = size * (0.45 + hash(j, seed + 3) * 0.7) * (1 - smooth((age - 0.8) / 0.4)); chip.put(x + Math.cos(a) * v * age, Math.max(y + 0.12, h), z + Math.sin(a) * v * age, s, s, s * 0.6, age * 7 + j, j, age * 5); } };

      // 장막
      let vi = 0;
      const passes = (st.skyFx ?? []).filter((f) => f.kind === 'pass' && t - f.at < 0.8);
      for (const c of st.curtains ?? []) {
        if (vi >= VEILS) break;
        const age = t - c.at, left = c.until - t; if (age < 0) continue;
        const x = c.x * S, z = c.y * S, y = G(x, z), L = c.half * 2 * S, k = smooth(age / 0.5) * smooth(left / 0.7), H = (c.ult ? 17 : 11.5), sx = -Math.sin(c.ang), sz = Math.cos(c.ang), yaw = -c.ang - Math.PI / 2;
        for (let layer = 0; layer < (ctx.heavy ? 2 : 1); layer++) {
          const v = veils[vi * 2 + layer], off = layer ? -0.75 : 0; v.mesh.visible = true;
          v.mesh.position.set(x + Math.cos(c.ang) * off, y - 0.1, z + Math.sin(c.ang) * off); v.mesh.rotation.set(0, yaw, 0); v.mesh.scale.set(L * (0.35 + 0.65 * smooth(age / 0.4)), H * (layer ? 0.82 : 1), 1);
          // uLean: 위쪽이 적 쪽으로 넘실댄다 (옆에서 보아도 넓은 천으로 읽힌다)
          v.u.uT.value = t + layer * 3.1; v.u.uLen.value = L; v.u.uK.value = k * (layer ? 0.5 : 0.95); v.u.uAmp.value = c.ult ? 1.9 : 1.6; v.u.uLean.value = c.ult ? (layer ? -2 : -4.5) : layer ? 4.2 : 8.2;
          v.u.uRise.value = 1.15 * smooth(age / 0.55); v.u.uSeed.value = (c.id % 17) * 1.3 + layer * 2;
          const hits = v.u.uHit.value as THREE.Vector4[]; let h = 0;
          for (let i = passes.length - 1; i >= 0 && h < 4; i--) { const f = passes[i], dx = f.x - c.x, dy = f.y - c.y; if (Math.abs(dx * Math.cos(c.ang) + dy * Math.sin(c.ang)) > 26) continue; const l = dx * sx + dy * sz; if (Math.abs(l) > c.half) continue; hits[h++].set((0.5 - l * S / L) * L, 1.7, (t - f.at) / 0.8, 1); }
          for (; h < 4; h++) hits[h].w = 0;
        }
        vi++;
        // 바닥에 어린 빛 · 양 끝 얼음 기둥
        const n = Math.max(4, Math.round(L / 3.2));
        for (let i = 0; i < n; i++) { const q = ((i + 0.5) / n - 0.5) * L, w = 6.5 + Math.sin(t * 1.3 + i * 1.9) * 1.1, o = c.ult ? 0 : 2, px = x + sx * q + Math.cos(c.ang) * o, pz = z + sz * q + Math.sin(c.ang) * o; pools.add(px, G(px, pz) + 0.1, pz, w, i % 3 === 2 ? VIOLET : LIT, 0.4 * k); }
        const g2 = 6; for (let i = 0; i < g2; i++) { const a0 = (i / g2 - 0.5) * L, a1 = ((i + 1) / g2 - 0.5) * L, ax = x + sx * a0, az = z + sz * a0, bx = x + sx * a1, bz = z + sz * a1; if (vi <= 3) beams.add(ax, G(ax, az) + 0.28, az, bx, G(bx, bz) + 0.28, bz, 0.8, GREEN, 0.7 * k); }
        for (const e of [-1, 1]) { const px = x + sx * e * L / 2, pz = z + sz * e * L / 2, py = G(px, pz), up = smooth(age / 0.3) * smooth(left / 0.4), s = c.ult ? 1.35 : 1.05; post.put(px, py - 0.2, pz, s, s * up, s, 0, e * 1.3 + c.id, 0); glows.add(px, py + 3.4 * up, pz, 5, GREEN, 0.4 * k); }
        if (once(`veil:${c.id}`)) for (const e of [-1, 1]) spray(x + sx * e * L / 2, y + 1, z + sz * e * L / 2, 10, 4, 8, PALE, c.id + e);
      }
      for (let i = vi; i < VEILS; i++) { veils[i * 2].mesh.visible = false; veils[i * 2 + 1].mesh.visible = false; }
      if (!ctx.heavy) for (let i = 0; i < vi; i++) veils[i * 2 + 1].mesh.visible = false;

      // 하얀 밤: 낮게 깔려 도는 눈안개 (병력 머리가 비치게)
      let mi = 0;
      for (const w of st.whiteNights ?? []) {
        const x = w.x * S, z = w.y * S, R = w.r * S, k = smooth((t - w.at) / 0.6) * smooth((w.until - t) / 0.9), n = Math.round(14 * n3);
        for (let l = 0; l < 3 && mi < mists.length; l++) { const q = mists[mi++]; q.m.visible = true; q.m.position.set(x, G(x, z) + 0.7 + l * 0.95, z); q.m.scale.setScalar(R * (1.06 - l * 0.05)); q.u.uT.value = t * (1 + l * 0.35) + l * 20; q.u.uK.value = (0.78 - l * 0.16) * k; }
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU + t * 0.2, r = R * (0.9 + 0.06 * Math.sin(t + i * 2)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; fog.add(px, G(px, pz) + 1.1, pz, 6.5 + hash(i, 5) * 3, SNOW, 0.26 * k); }
        for (let i = 0; i < 26 * n3; i++) { const q = (t * 0.45 + hash(i, 11)) % 1, a = hash(i, 12) * TAU + t * 0.7, r = R * Math.sqrt(hash(i, 13)); glows.add(x + Math.cos(a) * r, G(x, z) + 6 * (1 - q), z + Math.sin(a) * r, 0.5, SNOW, 0.9 * k * Math.sin(q * Math.PI)); }
        pools.add(x, G(x, z) + 0.1, z, R * 2.05, ICE, 0.42 * k); rings.add(x, G(x, z) + 0.2, z, R * 2 * smooth((t - w.at) / 0.6), ICE, 0.8 * k, 0);
      }

      for (; mi < mists.length; mi++) mists[mi].m.visible = false;
      for (const f of st.skyFx ?? []) {
        const age = t - f.at, u = f.uid === undefined ? undefined : st.units.find((q) => q.uid === f.uid), x = (u?.pos.x ?? f.x) * S, z = (u?.pos.y ?? f.y) * S, y = G(x, z), R = f.r * S, key = `${f.kind}:${f.at.toFixed(3)}:${f.uid ?? (f.x | 0) * 4096 + (f.y | 0)}`;
        if (f.kind === 'ice') { // 얼음이 몸을 감쌌다가 깨진다
          if (age < 0) continue;
          const alive = !!u && u.hp > 0, end = alive ? f.k : Math.min(f.k, age), s = Math.max(1.1, R * 1.75);
          if (alive && age < f.k) { const g = smooth(age / 0.12) * (1 + 0.1 * Math.max(0, 1 - Math.abs(age - 0.14) / 0.08)); block.put(x, y - 0.1, z, s * g, s * g * (0.9 + 0.1 * g), s * g, 0, f.k * 7 + (f.uid ?? 0), 0); if (once(key)) spray(x, y + 1, z, 5, 3, 4, ICE, f.uid ?? 1); }
          else chips(x, y, z, age - end, 7, 4.5, 7, 0.6, (f.uid ?? 1) % 97);
        } else if (f.kind === 'pass') {
          if (age >= 0 && age < 0.3) glows.add(x, y + 1.7, z, 3.4 * (1 + age * 3), f.k ? PALE : VIOLET, 0.9 * (1 - age / 0.3));
        } else if (f.kind === 'icicle') {
          const fall = 0.3; if (age < -fall) continue;
          const q = Math.min(1, (age + fall) / fall), sc = 0.78 + 0.14 * hash(f.k, 2), out = smooth((age - 0.85) / 0.35), h = y + 26 * (1 - q * q) - 0.9;
          if (out < 1) icicle.put(x, h - out * 1.5, z, sc * (1 - out * 0.3), sc * (1 - out), sc * (1 - out * 0.3), 0, f.k * 1.1, (hash(f.k, 4) - 0.5) * 0.24);
          pools.add(x, y + 0.09, z, R * 1.7, DARK, 0.5 * q * (1 - smooth((age - 0.7) / 0.5)));
          if (age >= 0) {
            if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.03); spray(x, y + 0.8, z, 12, 7, 8, ICE, f.k + 3); }
            if (age < 0.8) { const g = age / 0.8; for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + f.k; fog.add(x + Math.cos(a) * (1.5 + g * 4), y + 0.8 + g, z + Math.sin(a) * (1.5 + g * 4), 3 + 3 * g, SNOW, 0.6 * (1 - g)); } rings.add(x, y + 0.18, z, R * 2 * smooth(g * 2), ICE, 1.3 * (1 - g), 0); }
            chips(x, y, z, age, 6, 7, 11, 0.7, f.k * 9 + 5); chips(x, y + 2, z, age - 0.85, 9, 5, 5, 0.9, f.k * 9 + 6);
            for (let j = 0; j < 7; j++) { const a = j / 7 * TAU + f.k, d = 1.7 + hash(j, f.k + 8) * 1.2, g = smooth(age / 0.12) * (1 - smooth((age - 1) / 0.4)); spike.put(x + Math.cos(a) * d, y - 0.1, z + Math.sin(a) * d, 2.4 * g, (1.4 + hash(j, 3)) * g, 2.4 * g, Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); }
          }
        } else if (f.kind === 'kettle') {
          if (age < 0 || age > 2.8) continue;
          const k = smooth(age / 0.25) * (1 - smooth((age - 2.35) / 0.4)), pop = 1 + 0.15 * Math.max(0, 1 - Math.abs(age - 0.28) / 0.12), tilt = -0.5 * smooth((age - 0.4) / 0.35) * (1 - smooth((age - 1.9) / 0.35)), sc = 1.5 * k * pop, h = y + 1.6 + 1.6 * smooth(age / 0.4) + 0.12 * Math.sin(t * 5);
          kettle.put(x, h, z, sc, sc, sc, 0, 0.5, tilt); handle.put(x, h, z, sc, sc, sc, 0, 0.5, tilt); pools.add(x, y + 0.09, z, 7 * k, DARK, 0.45);
          const lx = 3.1 * Math.cos(tilt) - 2.3 * Math.sin(tilt), ly = 3.1 * Math.sin(tilt) + 2.3 * Math.cos(tilt), nx = x + lx * Math.cos(0.5) * sc, nz = z - lx * Math.sin(0.5) * sc, ny = h + ly * sc;
          for (let i = 0; i < 22 * n3; i++) { const q = (age * 1.1 + i / (22 * n3)) % 1; if (age < 0.4) break; const a = 0.5 + (hash(i, 4) - 0.5) * 0.9; steam.add(nx + Math.cos(a) * q * R * 0.75, ny + 3.4 * q + Math.sin(i + t * 3) * 0.3, nz - Math.sin(a) * q * R * 0.75, 1.4 + 5 * q, STEAM, 0.72 * (1 - q) * k); }
          for (let i = 0; i < 3; i++) { const q = age / 1.2 - 0.3 - i * 0.28; if (q > 0 && q < 1) rings.add(x, y + 0.18, z, R * 2 * smooth(q), WARM, 1.3 * (1 - q), 0); }
          pools.add(x, y + 0.08, z, R * 2 * smooth(age / 0.9), WARM, 0.3 * k); glows.add(x, h + 2, z, 13, WARM, 0.4 * k);
          if (once(key)) spray(x, y + 3, z, 14, 5, 8, WARM, 21);
        } else if (f.kind === 'warm') {
          if (age < 0 || age > 1.9) continue;
          const top = u ? ctx.topOf(u) : 3; for (let i = 0; i < 3; i++) { const q = age / 1.9 - i * 0.12; if (q > 0 && q < 1) steam.add(x + Math.sin(t * 3 + i * 2 + (f.uid ?? 0)) * 0.5, y + top + 0.4 + 2.6 * q, z, 1.1 + 1.5 * q, STEAM, 0.75 * Math.sin(q * Math.PI)); } glows.add(x, y + 1.4, z, 4, WARM, 0.42 * (1 - age / 1.9));
        } else if (f.kind === 'break') {
          if (age < 0 || age > 1.4) continue;
          const ang = f.ang ?? 0, L = R * 2, n = Math.max(4, Math.round(L / 3)), sx = -Math.sin(ang), sz = Math.cos(ang);
          for (let i = 0; i < n; i++) { const q = ((i + 0.5) / n - 0.5) * L, px = x + sx * q, pz = z + sz * q, py = G(px, pz); chips(px, py + 1.5 + hash(i, 5) * 3, pz, age, 6, 9, 6, 1.1, i * 5 + 40); if (age < 0.9) fog.add(px, py + 1.2 + age, pz, 4 + 5 * age, SNOW, 0.5 * (1 - age / 0.9)); if (once(`${key}:${i}`)) spray(px, py + 2, pz, 8, 8, 5, PALE, i); const g = smooth(age / 0.15) * (1 - smooth((age - 0.8) / 0.4)); for (const e of [-1, 1]) spike.put(px + Math.cos(ang) * e * 2.6, py - 0.1, pz + Math.sin(ang) * e * 2.6, 3 * g, 2.2 * g, 3 * g, Math.sin(ang) * e * 0.6, 0, -Math.cos(ang) * e * 0.6); }
          if (once(key)) vfx.kick = Math.max(vfx.kick, 0.05);
        } else if (f.kind === 'fall') {
          if (age < 0 || age > 2.4) continue;
          const g = smooth(age / 0.18) * (1 - smooth((age - 1.5) / 0.7));
          for (let i = 0; i < 46; i++) { const q = Math.sqrt((i + 0.5) / 46), a = i * 2.4, r = R * 0.95 * q, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, d = smooth((age - q * 0.18) / 0.14) * g, w = 4.5 + hash(i, 2) * 3.5; spike.put(px, G(px, pz) - 0.2, pz, w * d, (3 + hash(i, 4) * 4.2) * d, w * d, (hash(i, 5) - 0.5) * 0.7, i, (hash(i, 6) - 0.5) * 0.7); }
          for (let i = 0; i < 3; i++) { const q = age / 1.1 - i * 0.18; if (q > 0 && q < 1) rings.add(x, y + 0.2, z, R * 2.5 * smooth(q), i % 2 ? VIOLET : PALE, 1.7 * (1 - q), 0); }
          if (age < 1.3) for (let i = 0; i < 18 * n3; i++) { const a = i / (18 * n3) * TAU, r = R * (0.25 + 0.9 * smooth(age / 0.9)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; fog.add(px, G(px, pz) + 1.4, pz, 4.5 + 4 * age, SNOW, 0.42 * (1 - age / 1.3)); }
          chips(x, y + 2, z, age, 40, 22, 14, 1.2, 77); glows.add(x, y + 3, z, 26, PALE, 0.4 * Math.max(0, 1 - age / 0.3));
          if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.09); spray(x, y + 2, z, 60, 20, 14, PALE, 5); }
        }
      }

      sky.visible = !!run;
      if (run) { // 머리 위 오로라: 돌다가 마지막 0.8초에 내려앉는다
        const age = t - run.start, left = run.until - t, x = run.x * S, z = run.y * S, R = run.r * S, y = G(x, z), down = 1 - smooth(left / 0.8);
        sky.position.set(x, y + 21 - 20 * down * down, z); sky.scale.set(R * 1.3, 1, R * 1.3); skyU.uT.value = t; skyU.uK.value = 0.5 * smooth((age - 0.4) / 1) * (1 + 0.6 * down);
        for (let i = 0; i < 34 * n3; i++) { const q = (t * 0.3 + hash(i, 21)) % 1, a = hash(i, 22) * TAU + t * 0.25, r = R * Math.sqrt(hash(i, 23)); glows.add(x + Math.cos(a) * r, y + 17 * (1 - q), z + Math.sin(a) * r, 0.75, i % 3 ? PALE : VIOLET, 1.1 * Math.sin(q * Math.PI)); }
        pools.add(x, y + 0.08, z, R * 2.05, DARK, 0.34 * smooth(age / 0.8)); pools.add(x, y + 0.09, z, R * 1.9, LIT, 0.22 * smooth(age / 0.8));
        if (once(`low:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.05);
      }
      if (burst.size > 400) burst.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); beams.end(); sparks.tick(dt, ctx.camera);
    },
    dispose(): void { for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); for (const v of veils) (v.mesh.material as THREE.Material).dispose(); veilGeo.dispose(); mistGeo.dispose(); for (const q of mists) (q.m.material as THREE.Material).dispose(); sky.geometry.dispose(); (sky.material as THREE.Material).dispose(); beams.dispose(); sparks.dispose(); disposeTex(dot, ringT, band, puffT); },
  };
  return vfx;
}
