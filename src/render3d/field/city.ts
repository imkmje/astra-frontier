/**
 * 5.46 거울 도시 폐허 (18장): 금빛 돌집과 거울 지붕, 그리고 제단 위의 꺼진 해.
 * 켠 거울탑만큼(setDay 0~1) 창과 거울, 해의 불씨가 밝아진다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { solidOf, inPolygon } from '../../engine/fieldWorks';
import type { MissionDef } from '../../engine/types';
import { S, type Heightfield } from '../terrain3d';
import { fieldRng, instanced, trs } from './shared';
import { carveRock } from './rocks';

type Parts = { stone: THREE.BufferGeometry[]; glass: THREE.BufferGeometry[]; lamp: THREE.BufferGeometry[] };
const put = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, x: number, y: number, z: number, shade = 1) => {
  const q = (g.index ? g.toNonIndexed() : g).translate(x, y, z), n = q.attributes.position.count;
  q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(shade), 3)); q.deleteAttribute('uv'); q.computeVertexNormals(); list.push(q);
};
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);

/** 네 벽에 아치창을 늘어놓는다 */
function windows(p: Parts, w: number, d: number, y: number, h: number, step: number, far: boolean): void {
  for (const [len, off, turn] of [[w, d / 2, 0], [w, -d / 2, 0], [d, w / 2, 1], [d, -w / 2, 1]] as const) {
    const n = Math.max(1, Math.floor((len - 0.8) / step));
    for (let i = 0; i < n; i++) {
      const t = (i - (n - 1) / 2) * step, sgn = Math.sign(off), at = (g: THREE.BufferGeometry, o: number, list: THREE.BufferGeometry[], yy: number, c: number) =>
        put(list, turn ? g.rotateY(Math.PI / 2) : g, turn ? off + sgn * o : t, yy, turn ? t : off + sgn * o, c);
      at(box(0.56, h, 0.1), 0.06, p.lamp, y, 1); if (far) continue;
      at(box(0.86, h + 0.34, 0.1), 0.02, p.stone, y, 1.15); at(box(0.98, 0.13, 0.26), 0.06, p.stone, y - h / 2 - 0.18, 0.8);
    }
  }
}
/** 가장자리 난간: 토막토막 솟은 돌 */
function parapet(p: Parts, w: number, d: number, y: number, far: boolean): void {
  put(p.stone, box(w + 0.5, 0.3, d + 0.5), 0, y, 0, 1.12); if (far) return;
  for (const s of [-1, 1]) {
    for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 4) put(p.stone, box(0.42, 0.42, 0.3), x, y + 0.34, s * (d / 2 + 0.08), 1);
    for (let z = -d / 2 + d / 4; z < d / 2 - 0.1; z += d / 4) put(p.stone, box(0.3, 0.42, 0.42), s * (w / 2 + 0.08), y + 0.34, z, 1);
  }
}

/** 집 넷 (바닥 6×6 안팎): 0 = 기운 거울 지붕, 1 = 둥근 거울 지붕, 2 = 층진 탑, 3 = 무너진 집 */
export function houseGeo(kind: number, far = false): { stone: THREE.BufferGeometry; glass: THREE.BufferGeometry | null; lamp: THREE.BufferGeometry | null } {
  const p: Parts = { stone: [], glass: [], lamp: [] }, r = fieldRng(31 + kind);
  put(p.stone, box(6.5, 0.7, 6.5), 0, 0.35, 0, 0.72);
  if (kind === 0) {
    put(p.stone, box(5.7, 4, 5.7), 0, 2.6, 0); windows(p, 5.7, 5.7, 2.7, 1.5, 1.7, far); parapet(p, 5.7, 5.7, 4.65, far);
    for (const x of [-1.32, 1.32]) for (const z of [-1.3, 1.3]) { // 해를 향해 기운 거울판 넷
      put(p.stone, box(0.28, 0.9, 0.28), x, 5.05, z, 0.6);
      put(p.stone, box(2.46, 0.12, 2.36).rotateZ(-0.36), x, 5.46, z, 0.7); put(p.glass, box(2.26, 0.1, 2.16).rotateZ(-0.36), x + 0.03, 5.55, z);
    }
  } else if (kind === 1) {
    put(p.stone, box(5.4, 3.3, 5.4), 0, 2.3, 0); windows(p, 5.4, 5.4, 2.3, 1.3, 1.6, far); parapet(p, 5.4, 5.4, 4, far);
    put(p.stone, new THREE.CylinderGeometry(2.25, 2.35, 0.8, far ? 12 : 20), 0, 4.5, 0, 1.05);
    put(p.glass, new THREE.SphereGeometry(2.12, far ? 12 : 18, far ? 4 : 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.82, 1), 0, 4.85, 0);
    if (!far) for (let i = 0; i < 8; i++) put(p.stone, new THREE.TorusGeometry(2.16, 0.06, 3, 8, Math.PI / 2).scale(1, 0.82, 1).rotateY((i * Math.PI) / 4), 0, 4.85, 0, 1.25);
    put(p.stone, new THREE.ConeGeometry(0.16, 1.1, 6), 0, 7.1, 0, 1.25);
  } else if (kind === 2) {
    put(p.stone, box(5, 3.6, 5), 0, 2.4, 0); windows(p, 5, 5, 2.5, 1.4, 1.5, far); parapet(p, 5, 5, 4.25, far);
    put(p.stone, box(3.3, 2.9, 3.3), 0, 5.8, 0, 1.05); windows(p, 3.3, 3.3, 5.8, 1.3, 1.2, far); parapet(p, 3.3, 3.3, 7.3, far);
    put(p.stone, new THREE.CylinderGeometry(0.2, 0.26, 1.1, 8), 0, 7.9, 0, 0.7);
    put(p.glass, new THREE.CylinderGeometry(1.5, 1.5, 0.12, far ? 12 : 20).rotateZ(-0.5), 0, 8.6, 0); if (!far) put(p.stone, new THREE.TorusGeometry(1.53, 0.1, 4, 20).rotateX(Math.PI / 2).rotateZ(-0.5), 0, 8.6, 0, 1.2);
  } else {
    // 무너진 집: 들쭉날쭉한 벽과 돌무더기, 떨어진 거울판
    for (const [off, turn] of [[2.6, 0], [-2.6, 0], [2.6, 1], [-2.6, 1]] as const) for (let i = 0; i < 7; i++) {
      const t = (i - 3) * 0.8, h = Math.max(0.5, 3.4 - Math.abs(i - (off > 0 ? 0 : 6)) * 0.42 - r() * 1.5);
      put(p.stone, box(turn ? 0.55 : 0.8, h, turn ? 0.8 : 0.55), turn ? off : t, 0.7 + h / 2, turn ? t : off, 0.85 + r() * 0.25);
    }
    for (let i = 0; i < 12; i++) { const s = 0.4 + r() * 0.7; put(p.stone, box(s, s * 0.7, s * 0.9).rotateY(r() * 3), (r() - 0.5) * 4, 0.8 + r() * 0.4, (r() - 0.5) * 4, 0.7 + r() * 0.3); }
    put(p.glass, box(2.1, 0.1, 1.9).rotateZ(0.5).rotateY(0.7), 0.7, 1.4, 0.5); put(p.glass, box(1.3, 0.1, 1.5).rotateZ(-0.25).rotateY(2), -1.3, 1.15, -0.9);
  }
  return { stone: mergeGeometries(p.stone)!, glass: p.glass.length ? mergeGeometries(p.glass)! : null, lamp: p.lamp.length ? mergeGeometries(p.lamp)! : null };
}

/** 길가의 등: 가는 기둥 위 기운 거울 접시와 등잔 */
function lampGeo(): { stone: THREE.BufferGeometry; glass: THREE.BufferGeometry; lamp: THREE.BufferGeometry } {
  const p: Parts = { stone: [], glass: [], lamp: [] };
  put(p.stone, box(0.9, 0.3, 0.9), 0, 0.15, 0, 0.8); put(p.stone, new THREE.CylinderGeometry(0.1, 0.17, 2.7, 8), 0, 1.6, 0, 0.9); put(p.stone, new THREE.TorusGeometry(0.42, 0.05, 5, 16).rotateX(Math.PI / 2), 0, 2.75, 0, 1.2);
  put(p.lamp, new THREE.SphereGeometry(0.27, 10, 8), 0, 2.98, 0); put(p.glass, new THREE.CylinderGeometry(0.62, 0.62, 0.06, 18).rotateZ(-0.35), 0, 3.5, 0); put(p.stone, new THREE.CylinderGeometry(0.03, 0.03, 0.5, 5), 0, 3.3, 0, 0.8);
  return { stone: mergeGeometries(p.stone)!, glass: mergeGeometries(p.glass)!, lamp: mergeGeometries(p.lamp)! };
}
/** 무너진 담 토막 둘 (무릎 높이라 병력을 가리지 않는다) */
function stubGeo(kind: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [], r = fieldRng(51 + kind), n = kind ? 5 : 8;
  for (let i = 0; i < n; i++) { const h = 0.35 + r() * 0.75; put(list, box(0.78, h, 0.6), (i - n / 2) * 0.8, h / 2, 0, 0.8 + r() * 0.25); }
  if (kind) for (let i = 0; i < 4; i++) { const h = 0.3 + r() * 0.6; put(list, box(0.6, h, 0.78), -n * 0.4, h / 2, 0.7 + i * 0.8, 0.8 + r() * 0.25); }
  for (let i = 0; i < 6; i++) { const s = 0.25 + r() * 0.35; put(list, box(s, s * 0.7, s).rotateY(r() * 3), (r() - 0.5) * n * 0.8, s * 0.3, (r() - 0.3) * 2.2, 0.7 + r() * 0.3); }
  return mergeGeometries(list)!;
}

/** 꺼진 해의 층계 제단: 거울 기둥이 둘러서고, 부러진 고리가 걸려 있다 */
function altarGeo(stone: THREE.Material, glass: THREE.Material): THREE.Group {
  const g = new THREE.Group(), parts: THREE.BufferGeometry[] = [];
  [[11, 0.35], [9, 0.7], [7, 1.05]].forEach(([R, h], i) => put(parts, new THREE.CylinderGeometry(R, R + 0.3, 0.4, 40), 0, h - 0.15, 0, 0.8 + i * 0.12));
  for (let i = 0; i < 10; i++) { // 해를 둘러선 거울 기둥 (남쪽은 비운다)
    const a = (i / 10) * Math.PI * 2; if (Math.sin(a) > 0.75) continue;
    const cx = Math.cos(a) * 9.6, cz = Math.sin(a) * 9.6, H = i % 3 === 1 ? 2.2 : 4.2;
    put(parts, new THREE.CylinderGeometry(0.42, 0.55, H, 10), cx, H / 2 + 0.4, cz, 1); put(parts, box(1.3, 0.3, 1.3), cx, H + 0.5, cz, 1.15);
  }
  const base = new THREE.Mesh(mergeGeometries(parts)!, stone); base.castShadow = base.receiveShadow = true; g.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(6.1, 0.16, 8, 72, Math.PI * 1.55), glass); ring.rotation.set(Math.PI / 2 - 0.35, 0.25, 0.8); ring.position.y = 7.4; ring.castShadow = true; g.add(ring);
  return g;
}

/** 꺼진 해: 식은 껍질 조각을 두른 불덩어리(반지름 4). 갈라진 틈으로만 불씨가 비친다. bits 는 깨어날 때 벗겨지는 껍질의 처음 자리 */
export function sunOrb(core: THREE.Material, skin: THREE.Material): { orb: THREE.Group; shell: THREE.InstancedMesh; bits: THREE.Matrix4[] } {
  const orb = new THREE.Group();
  orb.add(new THREE.Mesh(new THREE.SphereGeometry(4.05, 32, 20), core));
  const shell = skin.clone() as THREE.MeshStandardMaterial; shell.color = new THREE.Color(0x3a3230); shell.roughness = 0.95;
  const r = fieldRng(9), piece = carveRock(12, { cuts: 9, strata: 0, cracks: 0.7 }, 3, 'boulder'), list: THREE.Matrix4[] = [], N = 70;
  for (let i = 0; i < N; i++) { // 식은 껍질 조각을 구면에 고르게 붙인다
    const v = 1 - ((i + 0.5) / N) * 2, a = i * 2.39996, q = Math.sqrt(1 - v * v), n = new THREE.Vector3(Math.cos(a) * q, v, Math.sin(a) * q), s = 0.92 + r() * 0.24;
    list.push(new THREE.Matrix4().compose(n.clone().multiplyScalar(3.95), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n), new THREE.Vector3(s, 0.42, s)));
  }
  const im = instanced(piece, shell, list); orb.add(im); return { orb, shell: im, bits: list };
}

export class City {
  readonly group = new THREE.Group();
  private readonly glass = new THREE.MeshStandardMaterial({ color: 0xc9a45a, roughness: 0.16, metalness: 0.95, emissive: 0xffc25a, emissiveIntensity: 0, flatShading: true });
  private readonly lamp = new THREE.MeshStandardMaterial({ color: 0x1a1712, emissive: 0xffb450, emissiveIntensity: 0.02, roughness: 0.6 });
  private readonly core = new THREE.MeshStandardMaterial({ color: 0xff8a30, emissive: 0xff7a20, emissiveIntensity: 0.6, roughness: 0.6 });
  private readonly suns: THREE.Object3D[] = [];

  constructor(mission: MissionDef, hf: Heightfield, skin: THREE.Material) {
    const r = fieldRng((mission.map.terrain.contourSeed % 997) + 71), stone = new THREE.MeshStandardMaterial({ color: 0xa08a5e, roughness: 0.82, vertexColors: true, flatShading: true });
    const at: THREE.Matrix4[][] = [[], [], [], [], [], [], [], []], w = hf.w, d = hf.d;
    // 외전 아레나의 광장: 집이 뒷골목의 영웅을 가리지 않게 낮고, 다니는 땅에는 무너진 담과 등을 두지 않는다
    const tidy = mission.map.terrain.biome === 'plaza', low = tidy ? 0.6 : 1;
    const kind = (ruin: number) => (r() < ruin ? 3 : Math.floor(r() * 3));
    // 1) 지나갈 수 없는 구역: 석단 위에 집을 채운다
    const plinth: THREE.BufferGeometry[] = [];
    for (const poly of solidOf(mission)) {
      const P = poly.map((v) => ({ x: v.x * S, y: v.y * S })), xs = P.map((v) => v.x), zs = P.map((v) => v.y);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), y = hf.at((x0 + x1) / 2, (z0 + z1) / 2);
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(P.map((v) => new THREE.Vector2(v.x, -v.y))), { depth: 2.4, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.2, bevelSegments: 1 }).rotateX(-Math.PI / 2);
      put(plinth, g, 0, y - 1.9, 0, 0.66);
      const nx = Math.max(1, Math.round((x1 - x0) / 8.4)), nz = Math.max(1, Math.round((z1 - z0) / 8.4)), sx = (x1 - x0) / nx, sz = (z1 - z0) / nz;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const x = x0 + (i + 0.5) * sx, z = z0 + (j + 0.5) * sz;
        if (!inPolygon({ x, y: z }, P)) continue;
        const k = Math.min(sx, sz) / 7.1; at[kind(0.18)].push(trs(x, y + 0.5, z, (Math.floor(r() * 4) * Math.PI) / 2, k, k * low * (0.85 + r() * 0.25), k));
      }
    }
    // 2) 맵 바깥(먼 집은 간단한 모양): 골목을 사이에 두고 늘어선 집들. 남쪽은 시야를 가리지 않게 물러난다
    for (let gx = -34; gx < w + 36; gx += 9.2) for (let gz = -71; gz < d + 36; gz += 9.2) {
      const x = gx + (r() - 0.5) * 1.2, z = gz + (r() - 0.5) * 1.2, out = Math.max(-x, x - w, -z, z - d);
      if (out < (z > d ? 7.5 : 4.6) || r() < 0.1) continue;
      const k = 0.95 + r() * 0.3; at[kind(0.24) + (out > 13 ? 4 : 0)].push(trs(x, hf.at(x, z) - 0.5, z, (Math.floor(r() * 4) * Math.PI) / 2, k, k * (z > d ? 0.6 : 0.8 + r() * 0.5), k));
    }
    // 3) 거리: 길가의 등과 무너진 담
    const spots = mission.map.points.filter((p) => p.kind !== 'waypoint' || p.prop).map((p) => ({ x: p.pos.x * S, z: p.pos.y * S, r: p.radius * S + (p.prop ? 6 : 2.5) }));
    const polys = solidOf(mission).map((q) => q.map((v) => ({ x: v.x * S, y: v.y * S })));
    const free = (x: number, z: number) => x > 3 && z > 3 && x < w - 3 && z < d - 3 && spots.every((p) => Math.hypot(p.x - x, p.z - z) > p.r) && ![[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([a, b]) => polys.some((q) => inPolygon({ x: x + a, y: z + b }, q)));
    const posts: Array<{ x: number; z: number }> = [], stubs: THREE.Matrix4[][] = [[], []];
    if (!tidy) for (let i = 0; i < 9000 && posts.length < 80; i++) {
      const x = r() * w, z = r() * d, k = hf.trailAt(x, z);
      if (k < 0.12 || k > 0.5 || !free(x, z) || posts.some((p) => Math.hypot(p.x - x, p.z - z) < 11)) continue;
      posts.push({ x, z });
    }
    if (!tidy) for (let i = 0, n = 0; i < 900 && n < Math.round((w * d) / 900); i++) {
      const x = r() * w, z = r() * d; if (hf.trailAt(x, z) > 0.05 || !free(x, z)) continue;
      n++; stubs[Math.floor(r() * 2)].push(trs(x, hf.at(x, z) - 0.05, z, (Math.floor(r() * 4) * Math.PI) / 2 + (r() - 0.5) * 0.15, 0.9 + r() * 0.5));
    }
    stubs.forEach((l, i) => l.length && this.group.add(instanced(stubGeo(i), stone, l)));
    if (posts.length) { const g = lampGeo(), l = posts.map((p) => trs(p.x, hf.at(p.x, p.z) - 0.05, p.z, 0, 1, 1, 1, (r() - 0.5) * 0.14)); this.group.add(instanced(g.stone, stone, l), instanced(g.glass, this.glass, l), instanced(g.lamp, this.lamp, l, false)); }
    if (plinth.length) { const m = new THREE.Mesh(mergeGeometries(plinth)!, stone); m.castShadow = m.receiveShadow = true; this.group.add(m); }
    at.forEach((l, i) => {
      if (!l.length) return;
      const far = i > 3, g = houseGeo(i % 4, far); this.group.add(instanced(g.stone, stone, l, !far));
      if (g.glass) this.group.add(instanced(g.glass, this.glass, l, !far)); if (g.lamp) this.group.add(instanced(g.lamp, this.lamp, l, false));
    });
    for (const p of mission.map.points) if (p.prop === 'deadSun') { const g = new THREE.Group(); g.add(altarGeo(stone, this.glass)); const o = sunOrb(this.core, skin).orb; o.position.y = 7.4; g.add(o); this.suns.push(o); g.position.set(p.pos.x * S, hf.at(p.pos.x * S, p.pos.y * S), p.pos.y * S); this.group.add(g); }
  }

  /** k: 켠 거울탑 비율 0~1 */
  update(time: number, k: number): void {
    this.glass.emissiveIntensity = k * 0.42; this.lamp.emissiveIntensity = 0.02 + k * 1.5;
    this.core.emissiveIntensity = 0.7 + k * 1.3 + Math.sin(time * 0.9) * 0.18;
    for (const o of this.suns) { o.rotation.y = time * 0.03; o.position.y = 7.4 + Math.sin(time * 0.5) * 0.2; }
  }
}
