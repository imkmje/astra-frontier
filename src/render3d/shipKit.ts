/**
 * 비행 기체 모델 (4.33): Quaternius 'Ultimate Spaceship Pack'(CC0, 공개 저작물) 네 대.
 * 질감(무늬·도장·번호)이 입혀진 원본이라 손으로 조립한 도형보다 훨씬 정교하다.
 * 원본 질감은 2048 → 512 로 줄여(webp) 압축(meshopt)한 .glb 하나에 담았다.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export type ShipId = 'bob' | 'striker' | 'insurgent' | 'executioner';
export const SHIP_IDS: readonly ShipId[] = ['bob', 'striker', 'insurgent', 'executioner'];

/** 병종 → 기체 (세라프 공군) */
export const SHIP_UNITS: Record<string, ShipId> = {
  srp_wasp: 'bob',
  srp_gunship: 'striker',
  srp_skylance: 'executioner',
  srp_carrier: 'insurgent',
  srp_tanker: 'insurgent',
};

interface Loaded { geo: THREE.BufferGeometry; tex: THREE.Texture }
const loaded = new Map<ShipId, Loaded>();

export async function loadShips(base: string): Promise<void> {
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(SHIP_IDS.map(async (id) => {
    if (loaded.has(id)) return;
    try { registerShip(id, (await gl.loadAsync(`${base}ships/${id}.glb`)).scene); } catch (e) { console.warn('[3D] 비행 기체 모델을 못 불러옴', id, e); }
  }));
}

export function hasShip(id: ShipId): boolean { return loaded.has(id); }

/**
 * 원본 장면의 형상을 하나로 모은다: 앞 +X, 가운데 원점, 바닥 y=0.
 * 압축 때 UV 에 붙은 질감 변환(offset·repeat)은 UV 에 직접 구워 넣는다 (묶어 굽기에서 잃지 않게).
 */
export function registerShip(id: ShipId, scene: THREE.Object3D): void {
  scene.updateMatrixWorld(true);
  const pos: number[] = [], uvs: number[] = [];
  let tex: THREE.Texture | null = null;
  const v = new THREE.Vector3(), t = new THREE.Vector2();
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
    const map = mat.map;
    if (map && !tex) tex = map;
    if (map) map.updateMatrix();
    const s = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    const p = s.attributes.position as THREE.BufferAttribute, uv = s.attributes.uv as THREE.BufferAttribute | undefined;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      pos.push(v.x, v.y, v.z);
      if (uv) { t.set(uv.getX(i), uv.getY(i)); if (map) t.applyMatrix3(map.matrix); uvs.push(t.x, t.y); } else uvs.push(0, 0);
    }
  });
  if (!tex || !pos.length) throw new Error('질감 또는 형상이 없음');
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
  // 원본은 앞이 +Z → 게임의 +X 로
  geo.rotateY(Math.PI / 2);
  geo.computeBoundingBox();
  const b = geo.boundingBox!;
  geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  geo.computeBoundingBox();
  geo.computeVertexNormals();
  const tx = (tex as THREE.Texture).clone();
  tx.offset.set(0, 0); tx.repeat.set(1, 1); tx.rotation = 0; tx.anisotropy = 4; tx.needsUpdate = true;
  loaded.set(id, { geo, tex: tx });
}

/**
 * 기체 하나: 길이(앞뒤) = length. 질감 재질은 userData.kit 으로 표시해
 * 아군 공통 색 보정(차체색 바꾸기)을 건너뛰고 제 도장을 지킨다.
 */
export function buildShip(id: ShipId, length: number): THREE.Group | null {
  const L = loaded.get(id);
  if (!L) return null;
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: L.tex, roughness: 0.55, metalness: 0.45 });
  mat.userData.kit = true;
  const body = new THREE.Mesh(L.geo, mat);
  body.castShadow = true;
  const b = L.geo.boundingBox!;
  const k = length / Math.max(0.01, b.max.x - b.min.x);
  body.scale.setScalar(k);
  root.add(body);
  return root;
}
