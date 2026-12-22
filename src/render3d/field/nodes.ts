/**
 * 전장 자원지 (5.42.0): 차지하기 전에는 자연 그대로의 결정·광석, 차지하면 채굴 장비가 땅에서 솟아 조립된다.
 * 장비의 등은 차지한 쪽 색으로 빛난다. 차지하는 중에는 진행만큼 반쯤 올라온다.
 * 크기는 지점 반지름 1 을 기준으로 만든 뒤 맞춘다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { beam, fieldRng } from './shared';
import { carveRock, type RockStyle } from './rocks';

export interface NodeKit {
  /** 늘 보이는 자연물 */
  wild: THREE.Group;
  /** 차지하면 솟는 장비 */
  rig: THREE.Group;
  glow: THREE.MeshStandardMaterial;
  /** 돌아가는 부분과 빠르기 */
  spin: Array<{ o: THREE.Object3D; k: number; bob?: number }>;
  /** 결정처럼 스스로 빛나는 재질 */
  heart?: THREE.MeshStandardMaterial;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const flat = (g: THREE.BufferGeometry) => { const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute('uv'); if (o !== g) g.dispose(); return o; };
const join = (gs: THREE.BufferGeometry[], m: THREE.Material) => { const o = new THREE.Mesh(mergeGeometries(gs.map(flat), false)!, m); o.castShadow = true; o.receiveShadow = true; return o; };

const steel = () => new THREE.MeshStandardMaterial({ color: 0x8b96a3, roughness: 0.42, metalness: 0.65, flatShading: true });
const dark = () => new THREE.MeshStandardMaterial({ color: 0x343a42, roughness: 0.6, metalness: 0.5, flatShading: true });
const paint = () => new THREE.MeshStandardMaterial({ color: 0xc98f1e, roughness: 0.5, metalness: 0.25, flatShading: true });
const lamp = () => new THREE.MeshStandardMaterial({ color: 0xd8dde2, emissive: 0xd8dde2, emissiveIntensity: 1.2, roughness: 0.3 });

/** 결정 하나: 여섯 모 기둥에 한쪽으로 기운 끝. 아래는 짙고 위로 갈수록 밝다 */
function shard(r: () => number, rad: number, h: number): THREE.BufferGeometry {
  const n = 6, pos: number[] = [], col: number[] = [];
  const ring = (R: number, y: number, tilt: number) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283; const k = 0.82 + 0.3 * Math.abs(Math.sin(i * 2.3 + rad * 40)); return V(Math.cos(a) * R * k, y + Math.cos(a) * tilt, Math.sin(a) * R * k); });
  const a = ring(rad * 0.8, 0, 0), b = ring(rad, h * 0.35, 0), c = ring(rad * 0.86, h * 0.8, rad * (0.2 + r() * 0.5)), t = V(rad * (r() - 0.5) * 0.9, h, rad * (r() - 0.5) * 0.9);
  const shade = (y: number) => { const k = Math.min(1, Math.max(0, y / h)); return [0.16 + 0.55 * k * k, 0.07 + 0.5 * k * k * k, 0.42 + 0.58 * k]; };
  const tri = (...p: THREE.Vector3[]) => { const f = 0.8 + r() * 0.4; for (const q of p) { pos.push(q.x, q.y, q.z); const s = shade(q.y); col.push(s[0] * f, s[1] * f, s[2] * f); } };
  const band = (p: THREE.Vector3[], q: THREE.Vector3[]) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(p[i], q[i], q[j]); tri(p[i], q[j], p[j]); } };
  band(a, b); band(b, c);
  for (let i = 0; i < n; i++) tri(c[i], t, c[(i + 1) % n]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function rocksRound(r: () => number, seed: number, st: RockStyle, skin: THREE.Material, spots: Array<[number, number, number, number]>): THREE.Mesh {
  const gs = spots.map(([x, z, s, h], i) => { const g = carveRock(seed + i * 3, st, 4, 'boulder'); g.scale(s, h, s * (0.8 + r() * 0.4)); g.rotateY(r() * 6.28); return g.translate(x, -0.03, z); });
  const o = new THREE.Mesh(mergeGeometries(gs, false)!, skin); o.castShadow = true; o.receiveShadow = true;
  return o;
}

export function buildEtherNode(seed: number, st: RockStyle, skin: THREE.Material): NodeKit {
  const r = fieldRng(seed + 11), wild = new THREE.Group(), rig = new THREE.Group();
  const heart = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, emissive: 0x9a6cff, emissiveIntensity: 1, roughness: 0.12, metalness: 0.05, flatShading: true });
  heart.onBeforeCompile = (sh) => {
    // 속에서 배어 나오는 빛: 꼭짓점 색을 따라 위로 갈수록, 가장자리일수록 밝다
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */ `
      float rimE = pow(clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.0);
      totalEmissiveRadiance *= vColor.rgb * vColor.rgb * 1.1 + rimE * vec3(0.55, 0.35, 0.8);`);
  };
  heart.customProgramCacheKey = () => 'fieldEther';
  const spots: Array<[number, number, number, number]> = [[0, 0, 0.42, 0.16]];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28 + r() * 0.5, d = 0.36 + r() * 0.14; spots.push([Math.cos(a) * d, Math.sin(a) * d, 0.13 + r() * 0.1, 0.12 + r() * 0.12]); }
  wild.add(rocksRound(r, seed, st, skin, spots));
  const gs: THREE.BufferGeometry[] = [];
  const n = 13;
  for (let i = 0; i < n; i++) {
    const big = i < 4, a = i === 0 ? 0 : (big ? (i / 3) * 6.28 + 0.4 : r() * 6.28), d = i === 0 ? 0 : big ? 0.13 + r() * 0.06 : 0.2 + r() * 0.24;
    const h = i === 0 ? 0.98 : big ? 0.62 + r() * 0.2 : 0.16 + r() * 0.26;
    const g = shard(r, i === 0 ? 0.105 : big ? 0.075 + r() * 0.02 : 0.03 + r() * 0.025, h);
    const lean = i === 0 ? 0.07 : big ? 0.36 + r() * 0.16 : 0.5 + r() * 0.4;
    g.rotateY(r() * 6.28); g.rotateZ(-lean); g.rotateY(-a);
    gs.push(g.translate(Math.cos(a) * d, 0.06, Math.sin(a) * d));
  }
  const cr = new THREE.Mesh(mergeGeometries(gs, false)!, heart); cr.castShadow = true; wild.add(cr);

  // 장비: 받침 셋에서 휘어 오른 팔이 결정을 감싸고, 고리가 빛을 모은다
  const s: THREE.BufferGeometry[] = [], k: THREE.BufferGeometry[] = [], l: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 6.283 + 0.52, c = Math.cos(a), z = Math.sin(a);
    const at = (d: number, y: number) => V(c * d, y, z * d);
    k.push(new THREE.CylinderGeometry(0.13, 0.17, 0.12, 6).translate(c * 0.72, 0.06, z * 0.72));
    s.push(beam(at(0.72, 0.1), at(0.8, 0.5), 0.075, 0.1), beam(at(0.8, 0.48), at(0.68, 0.86), 0.065, 0.085), beam(at(0.685, 0.84), at(0.5, 1.02), 0.05, 0.065));
    k.push(new THREE.BoxGeometry(0.1, 0.12, 0.1).rotateY(-a).translate(c * 0.81, 0.5, z * 0.81));
    l.push(new THREE.BoxGeometry(0.03, 0.2, 0.05).rotateY(-a).translate(c * 0.835, 0.3, z * 0.835), new THREE.OctahedronGeometry(0.045).translate(c * 0.5, 1.02, z * 0.5));
  }
  const glow = lamp();
  rig.add(join(s, steel()), join(k, dark()), join(l, glow));
  const ring = new THREE.Group();
  ring.add(join([new THREE.TorusGeometry(0.4, 0.022, 6, 28).rotateX(Math.PI / 2)], glow));
  ring.add(join([0, 1, 2, 3].map((i) => new THREE.BoxGeometry(0.12, 0.05, 0.05).translate(0.43, 0, 0).rotateY((i * Math.PI) / 2)), steel()));
  ring.position.y = 1.02; rig.add(ring);
  return { wild, rig, glow, heart, spin: [{ o: ring, k: 0.9, bob: 0.04 }] };
}

export function buildAlloyNode(seed: number, st: RockStyle, skin: THREE.Material): NodeKit {
  const r = fieldRng(seed + 29), wild = new THREE.Group(), rig = new THREE.Group();
  const spots: Array<[number, number, number, number]> = [[-0.26, 0.02, 0.4, 0.62], [-0.56, -0.26, 0.28, 0.38], [-0.12, -0.44, 0.26, 0.3], [-0.5, 0.36, 0.25, 0.3]];
  for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = 0.6 + r() * 0.2; spots.push([Math.cos(a) * d, Math.sin(a) * d, 0.05 + r() * 0.05, 0.05 + r() * 0.05]); }
  wild.add(rocksRound(r, seed, st, skin, spots));
  // 바위 틈에 박힌 금속 광석: 덩이마다 몇 알씩 뭉쳐 있다
  const ore = new THREE.MeshStandardMaterial({ color: 0xb9c6d2, roughness: 0.24, metalness: 0.9, flatShading: true, emissive: 0x20303c, emissiveIntensity: 0.6 });
  const nug: THREE.BufferGeometry[] = [];
  for (const [x, z, s, h] of spots.slice(0, 4)) for (let c = 0; c < 3; c++) {
    const a = r() * 6.28, y = h * (0.35 + r() * 0.5), rr = s * (0.95 - y / h * 0.45);
    for (let i = 0; i < 4; i++) {
      const q = 0.04 + r() * 0.05, g = new THREE.DodecahedronGeometry(q, 0); g.scale(1, 0.8 + r() * 0.6, 1); g.rotateX(r() * 3); g.rotateY(r() * 3);
      nug.push(g.translate(x + Math.cos(a + (r() - 0.5) * 0.5) * rr, y + (r() - 0.5) * 0.08, z + Math.sin(a + (r() - 0.5) * 0.5) * rr));
    }
  }
  wild.add(join(nug, ore));

  // 장비: 네 다리 굴착탑 + 드릴 + 광석 통
  const cx = 0.42, cz = 0.14, s: THREE.BufferGeometry[] = [], y: THREE.BufferGeometry[] = [], k: THREE.BufferGeometry[] = [], l: THREE.BufferGeometry[] = [];
  const leg = (i: number, t: number) => { const a = (i / 4) * 6.283 + 0.785, d = 0.34 - 0.2 * t; return V(cx + Math.cos(a) * d, 0.06 + t * 1.14, cz + Math.sin(a) * d); };
  for (let i = 0; i < 4; i++) {
    y.push(beam(leg(i, 0), leg(i, 1), 0.05));
    k.push(new THREE.CylinderGeometry(0.07, 0.09, 0.07, 6).translate(leg(i, 0).x, 0.035, leg(i, 0).z));
    const j = (i + 1) % 4;
    for (const [a, b] of [[0.08, 0.42], [0.42, 0.76]]) s.push(beam(leg(i, a), leg(j, b), 0.022), beam(leg(j, a), leg(i, b), 0.022));
    s.push(beam(leg(i, 0.42), leg(j, 0.42), 0.03), beam(leg(i, 0.76), leg(j, 0.76), 0.03));
  }
  k.push(new THREE.BoxGeometry(0.32, 0.12, 0.32).translate(cx, 1.24, cz), new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8).translate(cx, 1.37, cz));
  l.push(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 8).translate(cx, 1.47, cz), new THREE.BoxGeometry(0.34, 0.025, 0.34).translate(cx, 1.17, cz));
  // 광석 통과 이송대
  k.push(new THREE.BoxGeometry(0.34, 0.16, 0.24).rotateY(0.3).translate(0.32, 0.09, -0.52), new THREE.BoxGeometry(0.2, 0.14, 0.2).rotateY(-0.4).translate(0.7, 0.07, -0.42));
  s.push(beam(V(0.4, 0.42, -0.08), V(0.33, 0.24, -0.44), 0.12, 0.03), beam(V(0.4, 0.4, -0.08), V(0.4, 0.02, -0.08), 0.03));
  l.push(new THREE.BoxGeometry(0.36, 0.02, 0.03).rotateY(0.3).translate(0.36, 0.13, -0.4));
  const heap: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) heap.push(new THREE.DodecahedronGeometry(0.035 + r() * 0.03, 0).translate(0.32 + (r() - 0.5) * 0.24, 0.19 + r() * 0.03, -0.52 + (r() - 0.5) * 0.14));
  const glow = lamp();
  rig.add(join(s, steel()), join(y, paint()), join(k, dark()), join(l, glow), join(heap, ore));
  const drill = new THREE.Group(); drill.position.set(cx, 0, cz);
  const thread = Array.from({ length: 7 }, (_, i) => new THREE.TorusGeometry(0.075, 0.018, 4, 10).rotateX(Math.PI / 2 + 0.25).translate(0, 0.2 + i * 0.1, 0));
  drill.add(join([new THREE.CylinderGeometry(0.045, 0.045, 0.95, 8).translate(0, 0.68, 0), new THREE.ConeGeometry(0.1, 0.22, 6).rotateX(Math.PI).translate(0, 0.12, 0), ...thread], steel()));
  rig.add(drill);
  return { wild, rig, glow, spin: [{ o: drill, k: 5, bob: 0.05 }] };
}
