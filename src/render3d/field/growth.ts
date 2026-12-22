/**
 * 지형마다 다른 자라난 것들 (5.43.0): 결정 무리, 잎 진 나무, 침엽수, 빛나는 갓버섯, 적이 나오는 자리의 돌.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fieldRng } from './shared';
import { leafBlob, leafGeo } from './plants';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function paint(g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
  const p = g.getAttribute('position'), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = f(p.getX(i), p.getY(i), p.getZ(i)); c.set([k, k, k], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv');
  return g;
}

/** 결정 무리 (높이 약 1): 가운데 큰 기둥과 비스듬한 작은 기둥들. 밝기만 담고 색은 재질이 정한다 */
export function spireGeo(seed: number): THREE.BufferGeometry {
  const r = fieldRng(seed + 301), gs: THREE.BufferGeometry[] = [];
  const n = 6 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const big = i === 0, h = big ? 1 : 0.3 + r() * 0.42, rad = big ? 0.13 : 0.05 + r() * 0.05, a = r() * 6.28, d = big ? 0 : 0.12 + r() * 0.28;
    const body = new THREE.CylinderGeometry(rad, rad * 0.72, h * 0.78, 6, 1).toNonIndexed().translate(0, h * 0.39, 0);
    const tip = new THREE.ConeGeometry(rad, h * 0.22, 6, 1).toNonIndexed().translate(0, h * 0.89, 0);
    const g = mergeGeometries([body, tip], false)!;
    paint(g, (_x, y) => 0.22 + 0.78 * Math.min(1, Math.max(0, y / h)) ** 1.5);
    g.rotateY(r() * 6.28); g.rotateZ(-(big ? 0.08 : 0.3 + r() * 0.45)); g.rotateY(-a);
    gs.push(g.translate(Math.cos(a) * d, -0.05, Math.sin(a) * d));
  }
  const out = mergeGeometries(gs, false)!; out.computeVertexNormals();
  return out;
}

export function spireMat(color: number, glow: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, color, emissive: color, emissiveIntensity: glow, roughness: 0.16, metalness: 0.05, flatShading: true });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */ `
      float rimS = pow(clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.0);
      totalEmissiveRadiance *= vColor.r * vColor.r * 0.7 + rimS * 0.8;`);
  };
  m.customProgramCacheKey = () => 'fieldSpire';
  return m;
}

/** 잎이 진 나무 (높이 약 5): 갈라지며 가늘어지는 가지 */
export function bareTreeGeo(seed: number): THREE.BufferGeometry {
  const r = fieldRng(seed + 401), gs: THREE.BufferGeometry[] = [];
  const grow = (a: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
    const b = a.clone().addScaledVector(dir, len);
    const g = new THREE.CylinderGeometry(rad * 0.62, rad, len * 1.04, depth > 1 ? 6 : 4, 1).toNonIndexed();
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir));
    const m = a.clone().add(b).multiplyScalar(0.5); gs.push(g.translate(m.x, m.y, m.z));
    if (depth <= 0) return;
    const n = depth === 3 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const q = V(r() - 0.5, r() * 0.35, r() - 0.5).normalize();
      grow(b, dir.clone().multiplyScalar(0.75).addScaledVector(q, 0.75).normalize(), len * (0.6 + r() * 0.2), rad * 0.6, depth - 1);
    }
  };
  grow(V(0, -0.2, 0), V((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3).normalize(), 1.7, 0.26, 3);
  return paint(mergeGeometries(gs, false)!, (_x, y) => 0.6 + Math.min(0.4, y * 0.1));
}

/** 침엽수 (높이 약 6): 층층이 처진 잎. 위로 갈수록 눈·이슬 빛 */
export function pineGeo(seed: number): { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry } {
  const r = fieldRng(seed + 501), blobs = [];
  for (let i = 0; i < 6; i++) blobs.push(leafBlob(r, (r() - 0.5) * 0.15, 1.3 + i * 0.82, (r() - 0.5) * 0.15, 1.55 - i * 0.24, 54 - i * 5, 0.42));
  const trunk = new THREE.CylinderGeometry(0.1, 0.24, 4.6, 6).toNonIndexed().translate(0, 2.1, 0);
  return { trunk, crown: leafGeo(blobs) };
}

/** 갓버섯 무리 (높이 약 1): 휜 대와 넓은 갓. 갓 아랫면만 빛난다 → 대·갓은 한 덩이, 빛은 따로 */
export function capGeo(seed: number): { body: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const r = fieldRng(seed + 601), body: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [];
  const n = 4 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const h = i === 0 ? 0.95 : 0.3 + r() * 0.42, a = r() * 6.28, d = i === 0 ? 0 : 0.22 + r() * 0.3, R = h * (0.3 + r() * 0.1);
    const x = Math.cos(a) * d, z = Math.sin(a) * d, lx = (r() - 0.5) * 0.16, lz = (r() - 0.5) * 0.16;
    const stem = new THREE.CylinderGeometry(0.03 + h * 0.022, 0.05 + h * 0.035, h, 5, 2).toNonIndexed().translate(0, h / 2, 0);
    const p = stem.getAttribute('position') as THREE.BufferAttribute;
    for (let j = 0; j < p.count; j++) { const k = (p.getY(j) / h) ** 2; p.setX(j, p.getX(j) + lx * k); p.setZ(j, p.getZ(j) + lz * k); }
    body.push(paint(stem.translate(x, 0, z), () => 0.55));
    const cap = new THREE.SphereGeometry(R, 9, 4, 0, 6.2832, 0, 1.5).toNonIndexed().scale(1, 0.55, 1).translate(x + lx, h - R * 0.12, z + lz);
    body.push(paint(cap, (_x, y) => 0.55 + 0.45 * Math.min(1, Math.max(0, (y - h) / (R * 0.4)))));
    const under = new THREE.ConeGeometry(R * 0.97, R * 0.2, 9, 1).toNonIndexed().rotateX(Math.PI).translate(x + lx, h - R * 0.16, z + lz);
    glow.push(paint(under, () => 1));
    glow.push(paint(new THREE.TorusGeometry(R * 0.98, R * 0.07, 3, 9).rotateX(Math.PI / 2).toNonIndexed().translate(x + lx, h - R * 0.08, z + lz), () => 1));
  }
  const b = mergeGeometries(body, false)!, g = mergeGeometries(glow, false)!;
  b.computeVertexNormals(); g.computeVertexNormals();
  return { body: b, glow: g };
}
