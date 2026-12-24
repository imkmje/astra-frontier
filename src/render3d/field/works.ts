/**
 * 5.44 움직이는 전장의 3D 모양: 골짜기 안개 · 이어지는 다리 · 부서지는 벽 · 거울탑 사이 빛길 · 빛바람의 앞머리.
 * 규칙은 engine/fieldWorks.ts. 여기서는 상태를 읽어 그리기만 한다. (거울탑·다리 장치 몸체는 towers.ts)
 */
import * as THREE from 'three';
import { gatePoly, windDir, windFront } from '../../engine/fieldWorks';
import type { BattleState, FieldGate, MapPointDef, MissionDef } from '../../engine/types';
import { S, type DecalUniforms, type Heightfield } from '../terrain3d';
import { spireGeo, spireMat } from './growth';
import { carveRock, type RockStyle } from './rocks';
import { fieldRng, fieldTime, trs } from './shared';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (k: number) => k * k * (3 - 2 * k);
const NOISE = /* glsl */ `
float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }`;

/** 바닥 표시(선택 고리·조준 원)가 다리 위에도 그려지게 땅과 같은 덧칠을 입힌 재질 */
function deckMat(color: number, decal: DecalUniforms): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, flatShading: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, decal);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D decalTex; uniform vec4 decalRect; uniform float decalOn; uniform float decalLinear; uniform float decalSoft;${NOISE}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.78 + 0.3 * n2(vW.xz * 1.7) + 0.16 * n2(vW.xz * 7.0);')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        if (decalOn > 0.5) { vec2 duv = (vW.xz - decalRect.xy) / decalRect.zw;
          if (duv.x > 0.0 && duv.x < 1.0 && duv.y > 0.0 && duv.y < 1.0) { vec4 dc = texture2D(decalTex, vec2(duv.x, 1.0 - duv.y)); vec3 dcol = decalLinear > 0.5 ? pow(dc.rgb, vec3(2.2)) * 1.6 : dc.rgb; gl_FragColor.rgb = decalSoft > 0.5 ? pow(mix(pow(max(gl_FragColor.rgb, vec3(0.0)), vec3(0.4545)), pow(dcol, vec3(0.4545)), dc.a), vec3(2.2)) : mix(gl_FragColor.rgb, dcol, dc.a); } }`);
  };
  m.customProgramCacheKey = () => 'bridgeDeck';
  return m;
}

interface Bridge { id: string; up: number; slabs: Array<{ o: THREE.Group; k: number }>; lamp: THREE.MeshStandardMaterial; y: number }
interface Wall { id: string; point: MapPointDef; fall: number; im: THREE.InstancedMesh; bits: Array<{ x: number; y: number; z: number; ry: number; s: [number, number, number]; tilt: number; side: number; d: number }>; ember: THREE.InstancedMesh; mat: THREE.MeshStandardMaterial }
interface Beam3D { a: string; b: string; /** 이어진 끝이 문·해 같은 조형물인가 */ prop: boolean; up: number; mesh: THREE.Mesh; mat: THREE.ShaderMaterial }

/** 이 작전에 움직이는 전장이 하나라도 있는가 */
export const hasWorks = (m: MissionDef): boolean =>
  !!(m.map.terrain.chasms?.length || m.map.terrain.gates?.length || m.winds?.length || m.map.points.some((p) => p.relic === 'mirror'));

export class FieldWorks3D {
  readonly group = new THREE.Group();
  private bridges: Bridge[] = [];
  private walls: Wall[] = [];
  private beams: Beam3D[] = [];
  private wind: { root: THREE.Group; mat: THREE.ShaderMaterial } | null = null;
  private first = true;

  constructor(private readonly mission: MissionDef, private readonly hf: Heightfield, decal: DecalUniforms, skin: THREE.Material, st: RockStyle, private readonly colors: { player: THREE.ColorRepresentation; enemy: THREE.ColorRepresentation }) {
    const t = mission.map.terrain;
    if (t.chasms?.length && !hf.airy) this.mist([...t.chasms, ...(t.gates ?? []).filter((g) => g.kind === 'bridge').map(gatePoly)]);
    for (const g of t.gates ?? []) if (g.kind === 'bridge') this.bridge(g, decal); else this.wall(g, skin, st);
    const at = new Map(mission.map.points.map((p) => [p.id, p]));
    for (const a of mission.map.points) if (a.relic === 'mirror') for (const id of a.links ?? []) { const b = at.get(id); if (b && !this.beams.some((q) => q.a === id && q.b === a.id)) this.beam(a, b); }
    if (mission.winds?.length) this.windWall();
  }

  /** 골짜기 바닥에 고인 안개 */
  private mist(polys: Array<Array<{ x: number; y: number }>>): void {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { fieldTime },
      vertexShader: 'varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
      fragmentShader: `varying vec3 vW; uniform float fieldTime;${NOISE}
        void main() { vec2 p = vW.xz * 0.16; float n = n2(p + fieldTime * vec2(0.05, 0.11)) * 0.6 + n2(p * 2.6 - fieldTime * vec2(0.09, 0.04)) * 0.4;
          n = smoothstep(0.25, 0.85, n);
          gl_FragColor = vec4(mix(vec3(0.012, 0.018, 0.035), vec3(0.10, 0.15, 0.24), n), 0.55 + n * 0.25); }`,
    });
    for (const poly of polys) for (const y of [-6.4, -4.9]) {
      const o = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(poly.map((v) => new THREE.Vector2(v.x * S, -v.y * S)))).rotateX(-Math.PI / 2), mat);
      o.position.y = y; o.renderOrder = 1; this.group.add(o);
    }
  }

  private bridge(g: Extract<FieldGate, { kind: 'bridge' }>, decal: DecalUniforms): void {
    const ax = g.a.x * S, az = g.a.y * S, len = Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y) * S + 1.6, W = g.width * S;
    const root = new THREE.Group(), n = Math.max(4, Math.round(len / 2.7)), w = len / n;
    root.position.set(ax, 0, az); root.rotation.y = -Math.atan2(g.b.y - g.a.y, g.b.x - g.a.x);
    const y = this.hf.surfaceAt((g.a.x + g.b.x) / 2 * S, (g.a.y + g.b.y) / 2 * S);
    const stone = deckMat(0xb3a48c, decal), under = new THREE.MeshStandardMaterial({ color: 0x6b6156, roughness: 0.9, flatShading: true });
    const lamp = new THREE.MeshStandardMaterial({ color: 0xffe6a0, emissive: 0xffe6a0, emissiveIntensity: 0.4, roughness: 0.4 });
    const put = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, py: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, py, z); o.castShadow = m !== lamp; o.receiveShadow = true; parent.add(o); return o; };
    const slab = new THREE.BoxGeometry(w * 0.955, 0.6, W), rib = new THREE.BoxGeometry(w * 0.55, 1.1, W * 0.82), curb = new THREE.BoxGeometry(w * 0.955, 0.42, 0.55), strip = new THREE.BoxGeometry(w * 0.6, 0.06, 0.16);
    const slabs = Array.from({ length: n }, (_, i) => {
      const o = new THREE.Group(); o.position.x = -0.8 + (i + 0.5) * w; root.add(o);
      put(o, slab, stone, 0, -0.28, 0); put(o, rib, under, 0, -1.1, 0);
      for (const k of [-1, 1]) { put(o, curb, under, 0, 0.18, k * (W / 2 - 0.27)); put(o, strip, lamp, 0, 0.42, k * (W / 2 - 0.27)); }
      return { o, k: Math.min(i, n - 1 - i) };
    });
    // 양쪽 둑의 돌기둥 등
    for (const x of [-1.6, len + 0.2]) for (const k of [-1, 1]) {
      const z = k * (W / 2 + 0.7);
      put(root, new THREE.CylinderGeometry(0.5, 0.78, 2.6, 6), under, x, y + 1.1, z);
      put(root, new THREE.CylinderGeometry(0.62, 0.55, 0.3, 6), stone, x, y + 2.5, z);
      put(root, new THREE.OctahedronGeometry(0.42).scale(1, 1.5, 1), lamp, x, y + 3.2, z);
    }
    this.group.add(root);
    this.bridges.push({ id: g.id, up: 0, slabs, lamp, y });
  }

  private wall(g: Extract<FieldGate, { kind: 'wall' }>, skin: THREE.Material, st: RockStyle): void {
    const point = this.mission.map.points.find((p) => p.id === g.pointId)!, r = fieldRng(point.pos.x + 3);
    const xs = g.poly.map((v) => v.x * S), zs = g.poly.map((v) => v.y * S), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const alongZ = z1 - z0 >= x1 - x0, L = alongZ ? z1 - z0 : x1 - x0, T = alongZ ? x1 - x0 : z1 - z0, bits: Wall['bits'] = [], embers: THREE.Matrix4[] = [];
    const at = (a: number, b: number) => (alongZ ? { x: x0 + b, z: z0 + a } : { x: x0 + a, z: z0 + b });
    const n = Math.round(L / 2.3);
    for (const side of [0, 1]) for (let i = 0; i < n; i++) {
      const p = at(((i + 0.5) / n) * L + (r() - 0.5) * 0.8, T * (side ? 0.78 : 0.22)), H = 4.6 + r() * 2.4;
      const out = (alongZ ? (side ? Math.PI / 2 : -Math.PI / 2) : side ? 0 : Math.PI) + (r() - 0.5) * 0.5;
      bits.push({ ...p, y: this.hf.at(p.x, p.z) - 0.5, ry: out, s: [2.3 + r() * 0.8, H, 2.4 + r() * 0.7], tilt: -0.05, side: side ? 1 : -1, d: r() });
      // 금 간 자리에서 새는 빛: 「여기는 부술 수 있다」
      const q = at(((i + 0.2 + r() * 0.6) / n) * L, side ? T * 0.97 : T * 0.03);
      for (const h of [0.2, 1.7 + r() * 1.4]) embers.push(trs(q.x + (r() - 0.5) * 0.5, this.hf.at(q.x, q.z) + h, q.z + (r() - 0.5) * 0.9, r() * 6.28, 0.7 + r() * 0.4, 0.6 + r() * 0.4));
    }
    const im = new THREE.InstancedMesh(carveRock(19, { ...st, cuts: st.cuts + 3, cracks: 1 }, 4, 'cliff'), skin, bits.length);
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
    const mat = spireMat(0xffc860, 1.6), ember = new THREE.InstancedMesh(spireGeo(3), mat, embers.length);
    embers.forEach((m, i) => ember.setMatrixAt(i, m)); ember.frustumCulled = false;
    const w: Wall = { id: g.id, point, fall: 0, im, bits, ember, mat };
    this.poseWall(w, 0, 0); this.group.add(im, ember); this.walls.push(w);
  }

  /** 무너진 정도 0(서 있음)~1(돌무더기). 조각마다 때를 조금씩 달리해 주저앉는다 */
  private poseWall(w: Wall, fall: number, shake: number): void {
    w.bits.forEach((b, i) => {
      const k = ease(clamp01(fall * 1.6 - b.d * 0.6)), out = k * (1.6 + b.d * 2.2), j = shake * Math.sin(i * 7.3 + shake * 40) * 0.14;
      const nx = Math.sin(b.ry), nz = Math.cos(b.ry);
      w.im.setMatrixAt(i, trs(b.x + nx * out + j, b.y - k * 0.6, b.z + nz * out, b.ry + k * (b.d - 0.5) * 2, b.s[0] * (1 - k * 0.45), b.s[1] * (1 - k * 0.86), b.s[2] * (1 - k * 0.35), b.tilt + k * 0.35));
    });
    w.im.instanceMatrix.needsUpdate = true;
  }

  private beam(a: MapPointDef, b: MapPointDef): void {
    const top = (p: MapPointDef) => new THREE.Vector3(p.pos.x * S, this.hf.at(p.pos.x * S, p.pos.y * S) + (p.prop === 'gate' ? 7.5 : p.prop ? p.radius * S * 0.4 : Math.max(4, p.radius * S * 0.5) * 1.86), p.pos.y * S - (p.prop === 'gate' ? 3 : 0));
    const A = top(a), B = top(b), len = A.distanceTo(B);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { fieldTime, col: { value: new THREE.Color(1, 0.9, 0.6) }, up: { value: 0 }, len: { value: len } },
      vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vU; uniform vec3 col; uniform float up; uniform float len; uniform float fieldTime;${NOISE}
        void main() { float d = abs(vU.y - 0.5) * 2.0, x = vU.x * len;
          float reach = smoothstep(0.0, 0.04, up - min(vU.x, 1.0 - vU.x) * 2.0);
          float flow = 0.7 + 0.3 * n2(vec2(x * 0.35 - fieldTime * 3.0, vU.y * 5.0));
          float a = (exp(-d * d * 90.0) * 1.3 + exp(-d * d * 7.0) * 0.32 * flow) * smoothstep(1.0, 0.6, d);
          gl_FragColor = vec4(mix(col, vec3(1.0, 0.97, 0.86), exp(-d * d * 60.0) * 0.8) * a * reach, 1.0); }`,
    });
    // 십자로 세운 두 띠: 어느 쪽에서 봐도 굵기가 있다
    const g1 = new THREE.PlaneGeometry(len, 3.4), g2 = g1.clone().rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(g1, mat), cross = new THREE.Mesh(g2, mat); mesh.add(cross);
    mesh.position.copy(A).add(B).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), B.clone().sub(A).normalize());
    mesh.renderOrder = cross.renderOrder = 5; mesh.visible = false;
    this.group.add(mesh); this.beams.push({ a: a.id, b: b.id, prop: !!b.prop, up: 0, mesh, mat });
  }

  /** 빛바람의 앞머리: 겹겹이 선 빛의 장막 */
  private windWall(): void {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { fieldTime, amp: { value: 0 } },
      vertexShader: 'varying vec3 vP; attribute float layer; varying float vL; uniform float fieldTime; void main() { vP = position; vL = layer; vec3 q = position; q.z += sin(position.x * 0.13 + fieldTime * 2.0 + layer * 2.1) * 1.4; gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0); }',
      fragmentShader: `varying vec3 vP; varying float vL; uniform float fieldTime; uniform float amp;${NOISE}
        void main() { float up = vP.y / 15.0;
          float s = n2(vec2(vP.x * 0.55 + vL * 9.0, vP.y * 0.12 - fieldTime * 3.2)) * n2(vec2(vP.x * 0.09 - vL * 4.0, fieldTime * 0.7 + vL));
          float a = smoothstep(0.12, 0.75, s) * smoothstep(1.0, 0.25, up) * smoothstep(-0.02, 0.1, up) * (1.0 - vL * 0.14);
          gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.3), vec3(1.0, 0.95, 0.8), s) * a * amp * 0.75, 1.0); }`,
    });
    const root = new THREE.Group(), span = Math.max(this.hf.w, this.hf.d) + 60;
    for (let i = 0; i < 6; i++) {
      const g = new THREE.PlaneGeometry(span, 15, Math.round(span / 4), 1).translate(0, 7.5, 0);
      g.setAttribute('layer', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1));
      const o = new THREE.Mesh(g, mat); o.position.z = -i * 3.6; o.frustumCulled = false; o.renderOrder = 7; root.add(o);
    }
    root.visible = false; this.group.add(root); this.wind = { root, mat };
  }

  update(s: BattleState, dt: number): void {
    const jump = this.first; this.first = false;
    const go = (v: number, goal: number, rate: number) => (jump ? goal : v + Math.max(-dt * rate, Math.min(dt * rate, goal - v)));
    for (const b of this.bridges) {
      const open = !!s.fw?.open[b.id], closing = s.fw?.closing[b.id] !== undefined;
      b.up = go(b.up, open ? 1 : 0, open ? 1.1 : 0.6);
      const K = Math.max(...b.slabs.map((q) => q.k));
      for (const q of b.slabs) {
        const k = ease(clamp01(b.up * (1 + K * 0.35) - q.k * 0.35));
        q.o.position.y = b.y - 0.02 - (1 - k) * 11 + (closing && open ? Math.sin(s.time * 26 + q.k) * 0.05 : 0); q.o.rotation.z = (1 - k) * 0.35 * (q.k % 2 ? 1 : -1); q.o.visible = k > 0.01;
      }
      b.lamp.emissive.set(closing ? 0xff5a3a : 0xffe6a0); b.lamp.color.copy(b.lamp.emissive);
      b.lamp.emissiveIntensity = closing ? 1.6 + Math.sin(s.time * 14) * 1.2 : 0.35 + b.up * 1.9;
    }
    for (const w of this.walls) {
      const ps = s.points[w.point.id], broke = !!s.fw?.open[w.id], was = w.fall;
      w.fall = go(w.fall, broke ? 1 : 0, 0.85);
      const shake = !broke && ps && ps.hitFlash > 0 ? ps.hitFlash : 0;
      if (w.fall !== was || jump || shake) this.poseWall(w, w.fall, shake);
      const hurt = 1 - clamp01((ps?.hp ?? 0) / (w.point.hp ?? 1));
      w.mat.emissiveIntensity = (1.1 + hurt * 2.6 + (ps?.owner === 'enemy' ? 0.7 + Math.sin(s.time * 5) * 0.4 : 0)) * (1 - w.fall);
      w.ember.visible = w.fall < 0.4;
    }
    for (const b of this.beams) {
      const own = s.points[b.a]?.owner, on = !!own && (b.prop ? own === 'player' : s.points[b.b]?.owner === own);
      b.up = go(b.up, on ? 1 : 0, on ? 0.8 : 2.5); b.mesh.visible = b.up > 0.01;
      (b.mat.uniforms.up.value as number) = b.up * 1.05;
      if (on) (b.mat.uniforms.col.value as THREE.Color).set(own === 'player' ? this.colors.player : this.colors.enemy).lerp(new THREE.Color(1, 0.85, 0.5), 0.45);
    }
    if (this.wind) {
      const w = s.fw?.winds.find((q) => s.time >= q.hitAt - 0.6);
      this.wind.root.visible = !!w;
      if (w) {
        const d = windDir(w), f = windFront(w, this.mission, s.time) * S;
        this.wind.root.rotation.y = Math.atan2(d.x, d.y);
        this.wind.root.position.set(d.x ? d.x * f : this.hf.w / 2, 0, d.y ? d.y * f : this.hf.d / 2);
        this.wind.mat.uniforms.amp.value = clamp01((s.time - w.hitAt + 0.6) / 0.6);
      }
    }
  }
}
