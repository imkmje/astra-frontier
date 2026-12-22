/**
 * 5.47 회랑 깊은 곳 (19장): 선주의 기록 회당과 하늘문의 안쪽 면.
 * 막힌 곳마다 글줄이 새겨진 비석이 줄지어 서고, 둘레에는 거대한 아치 기둥이 선다.
 * 문(gate)은 고리를 두 팔로 받친 선주의 석상들이다. k(0~1, 깨운 기록·문의 힘)만큼 글줄과 고리의 빛이 밝아진다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { inPolygon, solidOf } from '../../engine/fieldWorks';
import type { MissionDef } from '../../engine/types';
import { S, type Heightfield } from '../terrain3d';
import { beam, fieldRng, instanced, trs } from './shared';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const put = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, x: number, y: number, z: number, shade = 1) => {
  const q = (g.index ? g.toNonIndexed() : g).translate(x, y, z), n = q.attributes.position.count;
  q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(shade), 3)); q.deleteAttribute('uv'); q.computeVertexNormals(); list.push(q);
};
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
type Pair = { stone: THREE.BufferGeometry; line: THREE.BufferGeometry };

/** 비석: 앞뒤로 글줄이 새겨진 판돌. 0 = 네모, 1 = 어깨가 깎인 것, 2 = 위가 부러진 것 */
export function slabGeo(kind: number): Pair {
  const st: THREE.BufferGeometry[] = [], ln: THREE.BufferGeometry[] = [], r = fieldRng(41 + kind), H = [5.6, 6.6, 3.6][kind], W = 2.5;
  put(st, box(W + 0.5, 0.5, 1.5), 0, 0.25, 0, 0.7); put(st, box(W + 0.2, 0.22, 1.2), 0, 0.6, 0, 1.05);
  const top = kind === 1 ? [[-W / 2, H - 0.8], [-W / 2 + 0.7, H], [W / 2 - 0.7, H], [W / 2, H - 0.8]] : kind === 2 ? [[-W / 2, H], [-0.4, H - 0.7], [0.2, H - 0.3], [W / 2, H - 1.5]] : [[-W / 2, H], [W / 2, H]];
  const sh = new THREE.Shape([[-W / 2, 0], ...top, [W / 2, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  put(st, new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 1 }), 0, 0.7, -0.25, 1);
  for (const f of [-1, 1]) for (let c = 0; c < 4; c++) { // 세로로 내려쓴 글줄 (빈 칸이 드문드문)
    const x = (c - 1.5) * 0.5; let y = (kind === 2 ? H - 1.9 : H - 1.2) + 0.4;
    while (y > 1.3) { const h = 0.16 + r() * 0.42; if (r() > 0.16) put(ln, box(0.1 + r() * 0.12, h, 0.03), x, y - h / 2 + 0.3, f * 0.34); y -= h + 0.13; }
  }
  return { stone: mergeGeometries(st)!, line: mergeGeometries(ln)! };
}

/** 벽 한 칸(너비 12): 기둥 하나, 아치, 뒤에 층층이 꽂힌 기록판 */
function bayGeo(tall: number): Pair {
  const st: THREE.BufferGeometry[] = [], ln: THREE.BufferGeometry[] = [], r = fieldRng(7);
  put(st, box(3.2, 1.2, 3.2), 0, 0.6, 0, 0.7); put(st, new THREE.CylinderGeometry(1.05, 1.3, tall, 10), 0, tall / 2 + 1, 0, 1); put(st, box(3, 1, 3), 0, tall + 1.4, 0, 1.1);
  for (const y of [4, tall * 0.62]) put(st, new THREE.CylinderGeometry(1.4, 1.4, 0.35, 10), 0, y, 0, 1.15);
  put(st, new THREE.TorusGeometry(5.6, 0.62, 5, 14, Math.PI), 6, tall + 0.6, 0, 0.95); put(st, box(12, 1.4, 1.6), 6, tall + 7, 0, 0.8);
  put(st, box(12, tall + 7, 0.6), 6, (tall + 7) / 2, -2.2, 0.42);
  for (let row = 0; row < 4; row++) { const y = 0.6 + row * (tall / 4); put(st, box(9, 0.3, 1.4), 6, y, -1.4, 0.75); for (let i = 0; i < 8; i++) { const h = tall / 4 - 0.9 - r() * 0.7, x = 2.2 + i * 1.08; put(st, box(0.86, h, 0.34).rotateX(-0.08), x, y + h / 2 + 0.15, -1.4, 0.7 + r() * 0.35); if (r() > 0.45) put(ln, box(0.12, h * (0.35 + r() * 0.35), 0.03), x, y + h / 2 + 0.2, -1.17); } }
  return { stone: mergeGeometries(st)!, line: mergeGeometries(ln)! };
}

/** 문을 받친 선주: 두건을 쓰고 두루마기를 입은 거인. 두 팔이 to(제 자리 기준)로 뻗는다 */
function bearer(list: THREE.BufferGeometry[], at: THREE.Vector3, H: number, to: readonly THREE.Vector3[], bend: number): void {
  const k = H / 14, robe = new THREE.LatheGeometry([[3, 0], [2.7, 1], [2, 4.6], [1.55, 7.6], [1.95, 9.6], [2.05, 10.6], [0.9, 11.5]].map(([a, b]) => new THREE.Vector2(a * k, b * k)), 18), p = robe.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / (11.5 * k), a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + (1 - y) * 0.09 * Math.sin(a * 9); p.setXYZ(i, p.getX(i) * f + bend * y * y * 2.6 * k, p.getY(i), p.getZ(i) * f); }
  put(list, robe, at.x, at.y, at.z, 1);
  const hd = at.clone().add(V(bend * 3 * k, 12.4 * k, 0));
  put(list, new THREE.SphereGeometry(1.15 * k, 12, 9).scale(0.95, 1.2, 1), hd.x, hd.y, hd.z, 1.05); put(list, new THREE.ConeGeometry(1.2 * k, 2 * k, 12), hd.x, hd.y + 1.5 * k, hd.z - 0.2 * k, 0.95); put(list, box(1.1 * k, 1.5 * k, 0.3 * k), hd.x, hd.y - 0.1 * k, hd.z + 1.02 * k, 0.5);
  for (const q of to) { // 어깨 → 팔꿈치 → 손: 넓은 소매와 손바닥
    const s = at.clone().add(V(bend * 2.3 * k + Math.sign(q.x - at.x) * 1.3 * k, 10.3 * k, 0.4 * k)), e = s.clone().lerp(q, 0.5).add(V(0, -0.9 * k, 0.9 * k));
    put(list, beam(s, e, 1.25 * k, 1.35 * k), 0, 0, 0, 0.95); put(list, beam(e, q, 0.95 * k, 1.05 * k), 0, 0, 0, 1.05); put(list, box(0.7 * k, 1.7 * k, 1.6 * k), q.x, q.y, q.z, 1.2);
  }
}

/** 하늘문의 안쪽 면: 반쯤 땅에 묻힌 고리, 그것을 받친 선주들, 고리 안의 어두운 막 */
export function skyGate(stone: THREE.Material, gold: THREE.Material): { group: THREE.Group; veil: THREE.ShaderMaterial } {
  const g = new THREE.Group(), st: THREE.BufferGeometry[] = [], gl: THREE.BufferGeometry[] = [], R = 14, cy = 7.5;
  for (let i = 0; i < 30; i++) { // 마디진 고리
    const a = (i / 30) * Math.PI * 2, px = Math.cos(a) * R, py = Math.sin(a) * R + cy; if (py < -2) continue;
    put(st, box(3.1, 2.75, 2.8).rotateZ(a), px, py, 0, i % 2 ? 1.1 : 0.85); put(st, box(0.7, 2.2, 3.3).rotateZ(a), px * 1.1, (py - cy) * 1.1 + cy, 0, 0.7);
    put(gl, box(0.16, 2, 0.1).rotateZ(a), px * 0.94, (py - cy) * 0.94 + cy, 1.44); if (i % 3 === 0) put(gl, new THREE.TorusGeometry(0.62, 0.09, 5, 14), Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02 + cy, 1.46);
  }
  [[24, 1.4], [21, 1], [18, 0.6]].forEach(([W, h], i) => put(st, box(W * 2, 0.5, 5 + i * 1.6), 0, h - 1.05, 0.6 + i * 1.2, 0.7 + i * 0.12));
  for (const s of [-1, 1]) {
    const on = (deg: number, f = 1.12) => { const a = (deg * Math.PI) / 180; return V(s * Math.cos(a) * R * f, Math.sin(a) * R * f + cy, 0.8); };
    bearer(st, V(s * 20.5, 0.2, 1.2), 14.5, [on(38), on(12)], -s * 0.5);
    bearer(st, V(s * 26.5, 0, -0.6), 17.5, [on(56, 1.14), on(28, 1.2)], -s * 0.8);
    bearer(st, V(s * 10.5, 0.2, 5.4), 7.2, [V(s * 12.2, 3.6, 2.2), V(s * 9.4, 4.3, 1.4)], s * 0.2); // 앞에서 밑동을 떠받친 이
  }
  const body = new THREE.Mesh(mergeGeometries(st)!, stone); body.castShadow = body.receiveShadow = true; g.add(body, new THREE.Mesh(mergeGeometries(gl)!, gold));
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 0.5 } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `varying vec2 q; uniform float t, k;
      void main() { float r = length(q) / 12.6, a = atan(q.y, q.x);
        float s = sin(a * 5.0 + r * 9.0 - t * 0.5) + sin(a * 3.0 - r * 14.0 + t * 0.35) * 0.7, crack = smoothstep(0.16, 0.0, abs(s)) * smoothstep(0.05, 0.5, r);
        vec3 c = mix(vec3(0.02, 0.012, 0.02), vec3(0.09, 0.035, 0.025), 1.0 - r) + crack * mix(vec3(1.1, 0.34, 0.08), vec3(0.24, 0.2, 0.16), k) * (0.45 + 0.35 * sin(t * 1.3 + r * 4.0));
        c += smoothstep(0.82, 1.0, r) * vec3(0.5, 0.4, 0.24) * k; gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const veil = new THREE.Mesh(new THREE.CircleGeometry(12.6, 48), mat); veil.position.set(0, cy, -0.4); g.add(veil); return { group: g, veil: mat };
}

export class Hall {
  readonly group = new THREE.Group();
  private readonly line = new THREE.MeshStandardMaterial({ color: 0x10141c, emissive: 0x8fb8ff, emissiveIntensity: 0.3, roughness: 0.5 });
  private readonly gold = new THREE.MeshStandardMaterial({ color: 0x1a1610, emissive: 0xffcf86, emissiveIntensity: 0.4, roughness: 0.5 });
  private veil: THREE.ShaderMaterial | null = null;

  constructor(mission: MissionDef, hf: Heightfield) {
    const r = fieldRng((mission.map.terrain.contourSeed % 997) + 13), stone = new THREE.MeshStandardMaterial({ color: 0x747a8c, roughness: 0.84, vertexColors: true, flatShading: true });
    const w = hf.w, d = hf.d, slabs: THREE.Matrix4[][] = [[], [], []], plinth: THREE.BufferGeometry[] = [], gate = mission.map.points.find((p) => p.prop === 'gate');
    // 1) 막힌 곳: 낮은 단 위에 줄지어 선 비석
    for (const poly of solidOf(mission)) {
      const P = poly.map((v) => ({ x: v.x * S, y: v.y * S })), xs = P.map((v) => v.x), zs = P.map((v) => v.y), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), y = hf.at((x0 + x1) / 2, (z0 + z1) / 2);
      put(plinth, new THREE.ExtrudeGeometry(new THREE.Shape(P.map((v) => new THREE.Vector2(v.x, -v.y))), { depth: 2, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.2, bevelSegments: 1 }).rotateX(-Math.PI / 2), 0, y - 1.7, 0, 0.62);
      const nx = Math.max(1, Math.round((x1 - x0) / 3.6)), nz = Math.max(1, Math.round((z1 - z0) / 3.7)), sx = (x1 - x0) / nx, sz = (z1 - z0) / nz;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + (i + 0.5) * sx, z = z0 + (j + 0.5) * sz; if (inPolygon({ x, y: z }, P)) slabs[r() < 0.18 ? 2 : r() < 0.5 ? 1 : 0].push(trs(x, y + 0.4, z, (r() - 0.5) * 0.14, 0.94, 0.85 + r() * 0.35, 1, (r() - 0.5) * 0.04)); }
    }
    slabs.forEach((l, i) => { if (!l.length) return; const g = slabGeo(i); this.group.add(instanced(g.stone, stone, l), instanced(g.line, this.line, l, false)); });
    if (plinth.length) { const m = new THREE.Mesh(mergeGeometries(plinth)!, stone); m.castShadow = m.receiveShadow = true; this.group.add(m); }
    // 2) 둘레의 벽: 적이 드나드는 자리와 문은 비운다. 남쪽은 낮은 담만 둔다
    const holes = mission.map.points.filter((p) => p.kind === 'spawn' || p.prop).map((p) => ({ x: p.pos.x * S, z: p.pos.y * S, r: p.prop === 'gate' ? 31 : 7 }));
    const bays: THREE.Matrix4[] = [], open = (x: number, z: number) => holes.some((h) => Math.min(Math.abs(h.x - x) + Math.max(0, Math.abs(h.z - z) - 16), Math.abs(h.z - z) + Math.max(0, Math.abs(h.x - x) - 16)) < h.r);
    for (let x = -14; x < w + 8; x += 12) if (!open(x + 6, -4)) bays.push(trs(x, hf.at(x, -7) - 0.4, -7, 0, 1));
    for (let z = -4; z < d + 2; z += 12) { if (!open(-4, z + 6)) bays.push(trs(-7, hf.at(-7, z) - 0.4, z + 12, Math.PI / 2, 1)); if (!open(w + 4, z + 6)) bays.push(trs(w + 7, hf.at(w + 7, z) - 0.4, z, -Math.PI / 2, 1)); }
    const bay = bayGeo(13); this.group.add(instanced(bay.stone, stone, bays, false), instanced(bay.line, this.line, bays, false));
    const low: THREE.BufferGeometry[] = []; put(low, box(w + 30, 1.5, 2), w / 2, hf.at(w / 2, d + 4) + 0.1, d + 6, 0.6); for (let x = -8; x < w + 9; x += 8) put(low, box(2.2, 1.1, 2.6), x, hf.at(x, d + 4) + 1.1, d + 6, 0.8);
    this.group.add(new THREE.Mesh(mergeGeometries(low)!, stone));
    // 3) 바닥에 넘어진 비석 조각 (무릎 높이)
    const spots = mission.map.points.map((p) => ({ x: p.pos.x * S, z: p.pos.y * S, r: p.radius * S + 3 })), polys = solidOf(mission).map((q) => q.map((v) => ({ x: v.x * S, y: v.y * S }))), bits: THREE.Matrix4[] = [];
    for (let i = 0; i < 900 && bits.length < Math.round((w * d) / 700); i++) {
      const x = 4 + r() * (w - 8), z = 4 + r() * (d - 8); if (hf.trailAt(x, z) > 0.05 || spots.some((p) => Math.hypot(p.x - x, p.z - z) < p.r) || polys.some((q) => [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].some(([a, b]) => inPolygon({ x: x + a, y: z + b }, q)))) continue;
      bits.push(trs(x, hf.at(x, z) + 0.12, z, r() * 6.28, 0.34 + r() * 0.2, 0.3 + r() * 0.12, 0.6, -Math.PI / 2 + (r() - 0.5) * 0.12));
    }
    if (bits.length) { const g = slabGeo(2); this.group.add(instanced(g.stone, stone, bits), instanced(g.line, this.line, bits, false)); }
    // 4) 바닥 등: 길가에 선 무릎 높이 돌등 (기록과 함께 밝아진다)
    const lamps: THREE.Matrix4[] = [], at: { x: number; z: number }[] = [];
    for (let i = 0; i < 1600 && lamps.length < Math.round((w * d) / 900); i++) {
      const x = 4 + r() * (w - 8), z = 4 + r() * (d - 8), k = hf.trailAt(x, z); if (k < 0.04 || k > 0.4 || spots.some((p) => Math.hypot(p.x - x, p.z - z) < p.r) || at.some((q) => Math.hypot(q.x - x, q.z - z) < 9) || polys.some((q) => inPolygon({ x, y: z }, q))) continue;
      at.push({ x, z }); lamps.push(trs(x, hf.at(x, z), z, r() * 1.5, 1));
    }
    const ls: THREE.BufferGeometry[] = [], ll: THREE.BufferGeometry[] = []; put(ls, box(0.8, 0.3, 0.8), 0, 0.15, 0, 0.8); put(ls, new THREE.CylinderGeometry(0.16, 0.24, 1.1, 6), 0, 0.8, 0, 1); put(ls, new THREE.ConeGeometry(0.5, 0.32, 4), 0, 1.95, 0, 0.9); put(ll, box(0.42, 0.42, 0.42), 0, 1.56, 0);
    if (lamps.length) this.group.add(instanced(mergeGeometries(ls)!, stone, lamps), instanced(mergeGeometries(ll)!, this.gold, lamps, false));
    if (gate) { const G = skyGate(stone, this.gold); this.veil = G.veil; G.group.position.set(gate.pos.x * S, hf.at(gate.pos.x * S, gate.pos.y * S), gate.pos.y * S - 3); this.group.add(G.group); }
  }

  update(time: number, k: number): void {
    this.line.emissiveIntensity = 0.45 + k * 1.5 + Math.sin(time * 1.1) * 0.08; this.gold.emissiveIntensity = 0.35 + k * 2.2 + Math.sin(time * (k < 0.35 ? 7 : 1.4)) * (k < 0.35 ? 0.3 : 0.12);
    if (this.veil) { this.veil.uniforms.t.value = time; this.veil.uniforms.k.value = k; }
  }
}
