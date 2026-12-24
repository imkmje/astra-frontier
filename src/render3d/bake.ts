/**
 * 모델 굽기 (2.3.0): 여러 부품으로 된 모델을 '재질별 묶음 하나'로 합쳐서,
 * 같은 병종 수십 기를 InstancedMesh 한 번(재질 수만큼)에 그릴 수 있게 한다.
 * 포탑처럼 따로 도는 부품은 별도 묶음(pivot 기준)으로 굽는다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dressSurface } from './surfaces';
import { liftMaterial } from './unitLift';

export interface BakedPart {
  geo: THREE.BufferGeometry;
  mats: THREE.Material[];
  /** 모델 좌표에서 이 부품의 회전 중심 */
  pivot: THREE.Vector3;
}
export interface BakedModel {
  hull: BakedPart;
  turret?: BakedPart;
  /** 위에서 본 가장 긴 폭(m) — 화면 크기 맞추기용 */
  footprint: number;
  height: number;
  /** 포구 위치(모델 좌표, 포탑 기준) */
  muzzle?: THREE.Vector3;
}

/** 장갑 무늬를 입힐지 (화질 낮음에서는 끈다) */
export let panelsOn = !(typeof location !== 'undefined' && location.search.includes('nopanels'));
export function setPanels(on: boolean): void { panelsOn = on; }

const KEEP = ['position', 'normal', 'uv', 'color'] as const;

/** 빛 자국이 든 묶음: 그림자를 그릴 때 빛 자국 부분만 건너뛴다 */
export function skipTrailShadow(mesh: THREE.InstancedMesh, mats: THREE.Material[]): void {
  if (!mats.some((m) => m.userData.trail)) return;
  // 깊이 재질은 여러 병력이 함께 쓰므로 그리고 나서 되돌린다
  mesh.onBeforeShadow = (_r, _o, _c, _sc, _g, depth, group) => { if (group && mats[(group as unknown as { materialIndex: number }).materialIndex]?.userData.trail) depth.depthWrite = depth.colorWrite = false; };
  mesh.onAfterShadow = (_r, _o, _c, _sc, _g, depth) => { depth.depthWrite = depth.colorWrite = true; };
}

/** 합치기 전에 속성 모양을 맞춘다: 색인 없앰, position·normal·uv·color 만 */
function normalize(g: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  const n = (g.index ? g.toNonIndexed() : g.clone()) as THREE.BufferGeometry;
  for (const k of Object.keys(n.attributes)) if (!(KEEP as readonly string[]).includes(k)) n.deleteAttribute(k);
  const cnt = n.attributes.position.count;
  if (!n.attributes.normal) n.computeVertexNormals();
  if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
  if (!n.attributes.color) n.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cnt * 3).fill(1), 3));
  n.morphAttributes = {};
  n.clearGroups();
  n.applyMatrix4(m);
  return n;
}

function bakeBucket(items: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material; m: THREE.Matrix4 }>, pivot: THREE.Vector3, size = 0): BakedPart {
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const it of items) {
    const list = byMat.get(it.mat) ?? [];
    list.push(normalize(it.geo, it.m));
    byMat.set(it.mat, list);
  }
  const mats: THREE.Material[] = [];
  const geos: THREE.BufferGeometry[] = [];
  for (const [mat, list] of byMat) {
    mats.push(mat);
    liftMaterial(mat); // 4.37 어두운 지도에서 유닛 밝히기
    if (size > 0 && panelsOn) dressSurface(mat, list, size); // 재료별 결 (4.35 장갑 무늬, 5.73 나머지)
    geos.push(list.length === 1 ? list[0] : mergeGeometries(list, false)!);
  }
  const geo = mergeGeometries(geos, true)!;
  geo.computeBoundingSphere();
  return { geo, mats, pivot };
}

/**
 * root 를 굽는다. turret 이 주어지면 그 아래 부품은 따로 굽는다.
 * recolor 로 재질을 바꿔 끼울 수 있다 (적 표식 색 등). 같은 재질은 한 번만 바꾼다.
 */
export function bake(root: THREE.Object3D, opts: { turret?: THREE.Object3D; muzzle?: THREE.Object3D; recolor?: (m: THREE.Material) => THREE.Material; bare?: boolean } = {}): BakedModel {
  root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.set(1, 1, 1);
  root.updateMatrixWorld(true);
  const swap = new Map<THREE.Material, THREE.Material>();
  const matOf = (m: THREE.Material) => {
    if (!opts.recolor) return m;
    let r = swap.get(m);
    if (!r) { r = opts.recolor(m); swap.set(m, r); }
    return r;
  };
  // 5.93 칼·창이 지나간 빛 자국(userData.trail)은 빛이라 그림자가 없어야 한다. 따로 묶어 두고 그림자를 그릴 때 건너뛴다 (skipTrailShadow)
  const trails = new Map<THREE.Material, THREE.Material>();
  const trailMat = (m: THREE.Material) => {
    let r = trails.get(m);
    if (!r) { r = m.clone(); r.userData.trail = true; trails.set(m, r); }
    return r;
  };
  const tur = opts.turret;
  const turInv = tur ? new THREE.Matrix4().copy(tur.matrixWorld).invert() : null;
  const hullItems: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material; m: THREE.Matrix4 }> = [];
  const turItems: typeof hullItems = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const mat = mesh.userData.trail ? trailMat(matOf(mesh.material)) : matOf(mesh.material);
    let under = false;
    for (let p: THREE.Object3D | null = mesh; p; p = p.parent) if (p === tur) { under = true; break; }
    if (under && turInv) turItems.push({ geo: mesh.geometry, mat, m: new THREE.Matrix4().multiplyMatrices(turInv, mesh.matrixWorld) });
    else hullItems.push({ geo: mesh.geometry, mat, m: mesh.matrixWorld.clone() });
  });
  // 3.26: 기원 장식(userData.decor)은 몸집 계산에서 뺀다 → 부품 때문에 기체가 작아지지 않는다
  const box = new THREE.Box3();
  const isDecor = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) if (p.userData.decor) return true; return false; };
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || isDecor(mesh)) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    box.union(mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld));
  });
  if (box.isEmpty()) box.setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const pivot = tur ? new THREE.Vector3().setFromMatrixPosition(tur.matrixWorld) : new THREE.Vector3();
  // 무늬 크기는 몸집에 맞춘다 (큰 기체·작은 기체 모두 결 크기가 비슷해 보인다). 바위·나무는 결을 입히지 않는다
  const cell = opts.bare ? 0 : Math.max(size.x, size.y, size.z);
  let muzzle: THREE.Vector3 | undefined;
  if (opts.muzzle) {
    const w = new THREE.Vector3().setFromMatrixPosition(opts.muzzle.matrixWorld);
    muzzle = turInv ? w.applyMatrix4(turInv) : w;
  }
  return {
    hull: bakeBucket(hullItems, new THREE.Vector3(), cell),
    turret: turItems.length ? bakeBucket(turItems, pivot, cell) : undefined,
    footprint: Math.max(size.x, size.z),
    height: size.y,
    muzzle,
  };
}
