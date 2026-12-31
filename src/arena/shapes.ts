/** 건축 모양 도구: 물레로 깎은 돌, 휘어진 갈비, 모서리를 깎은 상자. 재질별로 하나로 합쳐 그리는 횟수를 줄인다 */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const TAU = Math.PI * 2;

/** 옆모습 [반지름, 높이] 을 돌려 깎는다. n 이 작으면 각진 기둥이 된다 */
export function lathe(p: Array<[number, number]>, n = 40, from = 0, len = TAU): THREE.BufferGeometry {
  return toCreasedNormals(new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n, from, len), n < 13 ? 0.35 : 0.6);
}
export const box = (w: number, h: number, d: number, r = 0.07): THREE.BufferGeometry => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w * 0.3, h * 0.3, d * 0.3));

/**
 * 휘어진 갈비 하나. 점마다 [x, y, 너비, 두께] 를 주면 그 사이를 매끄럽게 이어 모서리를 깎은 단면으로 뽑는다.
 * 마지막 점의 너비가 0에 가까우면 뾰족하게 끝난다.
 */
export function rib(pts: Array<[number, number, number, number]>, seg = 22): THREE.BufferGeometry {
  const path = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), size = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[2], p[3], 0)));
  const c = 0.3, ring = [[-1, -1 + c], [-1 + c, -1], [1 - c, -1], [1, -1 + c], [1, 1 - c], [1 - c, 1], [-1 + c, 1], [-1, 1 - c]];
  const pos: number[] = [], idx: number[] = [], v = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg; path.getPoint(u, v); path.getTangent(u, t); size.getPoint(u, s);
    for (const [a, b] of ring) pos.push(v.x + t.y * a * Math.max(0.01, s.x) / 2, v.y - t.x * a * Math.max(0.01, s.x) / 2, b * Math.max(0.01, s.y) / 2);
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < 8; j++) { const a = i * 8 + j, b = i * 8 + (j + 1) % 8; idx.push(a, a + 8, b, b, a + 8, b + 8); }
  for (let j = 1; j < 7; j++) { idx.push(0, j, j + 1); const e = seg * 8; idx.push(e, e + j + 1, e + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return toCreasedNormals(g, 0.55);
}

/** 뾰족한 아치 창: 바닥 가운데가 원점, +z 를 본다 */
export function windowShape(w: number, h: number, d = 0.12): THREE.BufferGeometry {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h * 0.62); s.quadraticCurveTo(w * 0.42, h * 0.86, 0, h); s.quadraticCurveTo(-w * 0.42, h * 0.86, -w / 2, h * 0.62);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 5 });
}

/** 무늬 자리: 면이 향한 쪽에서 비추어 입힌다. 아래로 갈수록 때가 타 어둡다 */
function dress(g: THREE.BufferGeometry, tile: number, grime: number, up: number): void {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    uv[i * 2] = (ay > ax && ay > az ? x : ax > az ? z : x) * tile; uv[i * 2 + 1] = (ay > ax && ay > az ? z : y) * tile;
    const k = 1 - grime * Math.exp(-Math.max(0, y + up) / 2.4) - (n.getY(i) < -0.3 ? 0.25 : 0);
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = Math.max(0.2, k);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

/** 묶음 안의 조각을 재질마다 하나로 합친다. 자리는 묶음 기준 그대로 */
export function fuse(g: THREE.Object3D, tile = 0.16, grime = 0.4): THREE.Object3D {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  g.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const q = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
    const k = m.material as THREE.Material, l = by.get(k); if (l) l.push(q); else by.set(k, [q]);
  });
  const out = new THREE.Group(); out.position.copy(g.position); out.quaternion.copy(g.quaternion); out.scale.copy(g.scale);
  for (const [mat, list] of by) {
    const q = mergeGeometries(list)!; for (const x of list) x.dispose(); dress(q, tile, grime, g.position.y);
    const m = new THREE.Mesh(q, mat); m.castShadow = !mat.userData.lit; m.receiveShadow = true; out.add(m);
  }
  return out;
}

/** 함께만 움직이는 조각들을 재질마다 한 덩이로 합친다. 점의 값은 그대로 두므로 모습이 같고, 그리는 횟수만 준다. 받은 조각의 형상은 치운다 */
export function heap(g: THREE.Object3D): THREE.Group {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), by = new Map<string, { m: THREE.Material; cast: boolean; take: boolean; list: THREE.BufferGeometry[] }>(), out = new THREE.Group();
  g.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; const q = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)), mat = m.material as THREE.Material, k = `${mat.uuid}${m.castShadow}${m.receiveShadow}${Object.keys(q.attributes).sort().join()}`;
    m.geometry.dispose(); const l = by.get(k); if (l) l.list.push(q); else by.set(k, { m: mat, cast: m.castShadow, take: m.receiveShadow, list: [q] });
  });
  for (const { m, cast, take, list } of by.values()) { const o = new THREE.Mesh(list.length > 1 ? mergeGeometries(list)! : list[0], m); if (list.length > 1) for (const x of list) x.dispose(); o.castShadow = cast; o.receiveShadow = take; out.add(o); }
  out.position.copy(g.position); out.quaternion.copy(g.quaternion); out.scale.copy(g.scale); return out;
}

const cache = new Map<string, THREE.Texture>();
/** 아레나 재질 사진 (한 번만 읽는다). 도착하기 전에는 빈 색으로 보인다 */
export function photo(name: string, color: boolean): THREE.Texture {
  const key = `${name}_${color ? 'd' : 'n'}`; let t = cache.get(key);
  if (!t) { t = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}assets3d/arena/${key}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (color) t.colorSpace = THREE.SRGBColorSpace; cache.set(key, t); }
  return t;
}
export const photoMat = (name: string, o: THREE.MeshStandardMaterialParameters, bump = 1): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ map: photo(name, true), normalMap: photo(name, false), normalScale: new THREE.Vector2(bump, bump), vertexColors: true, ...o });
