/**
 * 방어 포탑 모델 (4.34): Quaternius 'Turret Pack'(CC0, 공개 저작물).
 * 원본은 받침(Base)·기둥(Mid)·포 머리(Gun) 세 부품이고 포 머리가 +Z 를 본다.
 * 포 머리만 따로 돌게 묶고, 재질 두 가지(Dark·Light)는 게임 차체색에 맞춰
 * 사령관 도색·아군/적 색 바꾸기가 그대로 먹게 한다.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as M from '../mockup/models';

export type TurretId = 'laserDouble' | 'upwards';
export const TURRET_IDS: readonly TurretId[] = ['laserDouble', 'upwards'];

/** 병종 → 포탑 모델 */
export const TURRET_UNITS: Record<string, TurretId> = {
  df_turret: 'laserDouble',
  df_mortar: 'upwards',
};

const loaded = new Map<TurretId, THREE.Object3D>();

export async function loadTurrets(base: string): Promise<void> {
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(TURRET_IDS.map(async (id) => {
    if (loaded.has(id)) return;
    try { registerTurret(id, (await gl.loadAsync(`${base}turrets/${id}.glb`)).scene); } catch (e) { console.warn('[3D] 포탑 모델을 못 불러옴', id, e); }
  }));
}
export function registerTurret(id: TurretId, scene: THREE.Object3D): void { loaded.set(id, scene); }
export function hasTurret(id: TurretId): boolean { return loaded.has(id); }

let mats: Record<string, THREE.Material> | null = null;
function matFor(name: string): THREE.Material {
  if (!mats) {
    mats = {
      Light: M.paint(M.PAL.hull, { rough: 0.45, metal: 0.45 }),
      Dark: M.paint(M.PAL.hullDark, { rough: 0.5, metal: 0.55 }),
    };
  }
  return mats[name] ?? mats.Light;
}

/** 양자화된 원본 형상을 보통 실수 형상으로 풀고, 상자 투영 UV 를 붙인다 (때 무늬용) */
function plainGeo(src: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  const s = src.index ? src.toNonIndexed() : src;
  const pos = s.attributes.position as THREE.BufferAttribute;
  const p = new Float32Array(pos.count * 3), uv = new Float32Array(pos.count * 2);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(m);
    p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z;
    uv[i * 2] = (v.x + v.z) * 0.5; uv[i * 2 + 1] = v.y * 0.5;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/**
 * 포탑 하나: 받침 지름 = width, 앞 +X, 바닥 y=0. 포 머리(turret)만 돈다.
 * 받침 둘레에 아군 강조색 발광 띠를 둘러 기존 시설들과 같은 말투를 맞춘다.
 */
export function buildKitTurret(id: TurretId, width: number, weapon: M.Vehicle['weapon'] = 'plasma'): M.Vehicle | null {
  const src = loaded.get(id);
  if (!src) return null;
  src.updateMatrixWorld(true);
  const base = new THREE.Box3();
  src.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh && /Base/.test(nameOf(me))) base.union(new THREE.Box3().setFromObject(me)); });
  if (base.isEmpty()) src.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh) base.union(new THREE.Box3().setFromObject(me)); });
  const k = width / Math.max(0.01, base.max.x - base.min.x);
  // 원본 앞 +Z → 게임 앞 +X (Y 축 +90°)
  const fix = new THREE.Matrix4().makeRotationY(Math.PI / 2).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(0, -base.min.y, 0));

  const root = new THREE.Group();
  const turret = new THREE.Group();
  const gunBox = new THREE.Box3();
  const parts: { mesh: THREE.Mesh; gun: boolean }[] = [];
  src.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh) return;
    const g = plainGeo(me.geometry, new THREE.Matrix4().multiplyMatrices(fix, me.matrixWorld));
    const mat = Array.isArray(me.material) ? me.material[0] : me.material;
    const mesh = new THREE.Mesh(g, matFor(mat.name));
    mesh.castShadow = true; mesh.receiveShadow = true;
    const gun = /Gun/.test(nameOf(me));
    if (gun) { g.computeBoundingBox(); gunBox.union(g.boundingBox!); }
    parts.push({ mesh, gun });
  });
  // 회전 중심: 받침 가운데(원점) 위, 포 머리 바닥 높이
  turret.position.set(0, gunBox.isEmpty() ? 0 : gunBox.min.y, 0);
  root.add(turret);
  for (const p of parts) {
    if (p.gun) { p.mesh.position.sub(turret.position); turret.add(p.mesh); } else root.add(p.mesh);
  }
  const tip = new THREE.Object3D();
  if (!gunBox.isEmpty()) tip.position.set(gunBox.max.x, (gunBox.min.y + gunBox.max.y) / 2, 0).sub(turret.position);
  turret.add(tip);
  // 받침 둘레 발광 띠 (아군 강조색으로 바뀐다)
  const glow = new THREE.MeshStandardMaterial({ color: M.PAL.holo, emissive: M.PAL.holo, emissiveIntensity: 1.6, roughness: 0.4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(width * 0.5, width * 0.014, 6, 24).rotateX(Math.PI / 2), glow);
  ring.position.y = width * 0.08;
  root.add(ring);
  return { root, turret, barrelTip: tip, wheels: [], weapon };
}

/** glTF 로 바꾸며 노드 이름이 부모에 붙기도 한다 → 자신과 부모 이름을 함께 본다 */
function nameOf(o: THREE.Object3D): string { return `${o.name}|${o.parent?.name ?? ''}`; }
