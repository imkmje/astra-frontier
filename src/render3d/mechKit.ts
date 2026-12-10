/**
 * 보행 기계 모델 (3.41): Quaternius 'Animated Mech Pack'(CC0) 세 기체.
 * 뼈대 동작(걷기·서 있기·쏘기)을 몇 자세로 미리 구워(정적 모형) 기존 '자세별 묶음 그리기'에 그대로 넣는다.
 * → 기체가 수십 기여도 그리는 비용은 예전 모델과 비슷하다.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as M from '../mockup/models';

// 3.42: 스탠은 쓰지 않게 되어 뺐다 (파일 1.7MB 절약)
export type MechId = 'leela' | 'mike' | 'george';
export const MECH_IDS: readonly MechId[] = ['leela', 'mike', 'george'];

/** 자세 번호: 서 있기(-1) · 걷기(0~1 위상) · 쏘기(SHOOT_POSE) */
export const SHOOT_POSE = 2;

interface Loaded { scene: THREE.Object3D; clips: Map<string, THREE.AnimationClip>; height: number }
const loaded = new Map<MechId, Loaded>();

/** 재질 이름 → 게임 색 체계 (사령관 도색·피아 색 바꾸기가 그대로 먹게 기존 색 값을 쓴다) */
let mats: Record<string, THREE.MeshStandardMaterial> | null = null;
function matFor(name: string): THREE.MeshStandardMaterial {
  if (!mats) {
    mats = {
      Main: new THREE.MeshStandardMaterial({ color: M.PAL.hull, roughness: 0.45, metalness: 0.4, flatShading: true }),
      // 띠 장갑: 사령관 강조색으로 칠한다(userData.stripe) → 한 가지 색으로 번들거리지 않게
      Accent: Object.assign(new THREE.MeshStandardMaterial({ color: M.PAL.warn, roughness: 0.5, metalness: 0.3, flatShading: true }), { userData: { stripe: true } }),
      Grey: new THREE.MeshStandardMaterial({ color: M.PAL.steel, roughness: 0.38, metalness: 0.8, flatShading: true }),
      LightGrey: new THREE.MeshStandardMaterial({ color: 0x8c9296, roughness: 0.4, metalness: 0.7, flatShading: true }),
      Black: new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.6, metalness: 0.3, flatShading: true }),
      // 눈: 발광 띠로 취급되어 사령관 강조색(적은 붉은빛)으로 바뀐다
      Eye: new THREE.MeshStandardMaterial({ color: M.PAL.holo, emissive: M.PAL.holo, emissiveIntensity: 2.6 }),
    };
  }
  return mats[name] ?? mats.Main;
}

/** 전투 시작 전에 한 번 불러 둔다. 실패하면 예전 모델을 쓴다 */
export async function loadMechs(base: string): Promise<void> {
  // 4.7: 모델은 압축(meshopt)한 .glb — 예전 .gltf 4.7MB → 1.0MB
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(MECH_IDS.map(async (id) => {
    if (loaded.has(id)) return;
    try {
      registerMech(id, await gl.loadAsync(`${base}mechs/${id}.glb`));
    } catch (e) {
      console.warn('[3D] 보행 기계 모델을 못 불러옴', id, e);
    }
  }));
}

export function hasMech(id: MechId): boolean { return loaded.has(id); }

/** 불러온 모델을 등록한다 (시험에서는 파일을 직접 읽어 넣는다) */
export function registerMech(id: MechId, g: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }): void {
  if (id === 'mike') thickenShins(g.scene, 2.6);
  const box = new THREE.Box3().setFromObject(g.scene);
  loaded.set(id, { scene: g.scene, clips: new Map(g.animations.map((a) => [a.name, a])), height: Math.max(0.1, box.max.y - box.min.y) });
}

/**
 * 3.42: 미이크·스탠은 정강이가 바늘처럼 가늘어 전장 시점(위에서 내려다봄)에서는
 * 기체가 막대 하나 위에 떠 있는 것처럼 보인다 → 정강이(LowerLeg 뼈에 붙은 정점)를
 * 다리 방향과 수직인 두 축으로 k 배 굵힌다. 원본 형상을 한 번만 고친다.
 */
function thickenShins(scene: THREE.Object3D, k: number): void {
  scene.updateMatrixWorld(true);
  const done = new Set<THREE.BufferGeometry>();
  scene.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh || done.has(m.geometry)) return;
    done.add(m.geometry);
    const pos = m.geometry.attributes.position as THREE.BufferAttribute;
    const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
    // 정강이 뼈마다 붙은 정점 모으기
    const groups = new Map<number, number[]>();
    for (let i = 0; i < pos.count; i++) {
      let best = 0;
      for (let c = 1; c < 4; c++) if (sw.getComponent(i, c) > sw.getComponent(i, best)) best = c;
      const b = si.getComponent(i, best);
      if (!m.skeleton.bones[b]?.name.startsWith('LowerLeg')) continue;
      (groups.get(b) ?? groups.set(b, []).get(b)!).push(i);
    }
    const v = new THREE.Vector3(), c = new THREE.Vector3();
    for (const [, idx] of groups) {
      // 정점 묶음의 가운데와 가장 긴 축(= 다리 방향)
      const box = new THREE.Box3();
      for (const i of idx) box.expandByPoint(v.fromBufferAttribute(pos, i));
      box.getCenter(c);
      const s = box.getSize(new THREE.Vector3());
      const axis = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2;
      for (const i of idx) {
        v.fromBufferAttribute(pos, i);
        for (let a = 0; a < 3; a++) if (a !== axis) v.setComponent(a, c.getComponent(a) + (v.getComponent(a) - c.getComponent(a)) * k);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
    }
    pos.needsUpdate = true;
    m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere();
  });
}

/**
 * 한 자세를 정적 모형으로 굽는다. 앞쪽은 +X(게임 기준), 발바닥 y=0, 키 = height.
 * ph: -1 서 있기, 0~1 걷기 위상, SHOOT_POSE 쏘기.
 */
export function buildMechPose(id: MechId, ph: number, height: number): THREE.Group | null {
  const L = loaded.get(id);
  if (!L) return null;
  const inst = cloneSkinned(L.scene);
  const clipName = ph === SHOOT_POSE ? 'Shoot' : ph >= 0 ? 'Walk' : 'Idle';
  const clip = L.clips.get(clipName) ?? L.clips.get('Idle');
  if (clip) {
    const mixer = new THREE.AnimationMixer(inst);
    mixer.clipAction(clip).play();
    // 쏘기는 반동이 가장 큰 순간(약 1/3 지점), 서 있기는 처음 자세
    const t = ph === SHOOT_POSE ? clip.duration * 0.3 : ph >= 0 ? ph * clip.duration : 0;
    mixer.setTime(t);
  }
  inst.updateMatrixWorld(true);
  const out = new THREE.Group();
  const v = new THREE.Vector3();
  inst.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (!sm.isMesh) return;
    const src = sm.geometry;
    const pos = src.attributes.position as THREE.BufferAttribute;
    const p = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      if (sm.isSkinnedMesh) sm.applyBoneTransform(i, v);
      v.applyMatrix4(sm.matrixWorld);
      p.set([v.x, v.y, v.z], i * 3);
    }
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    if (src.index) g.setIndex(src.index.clone());
    g = g.toNonIndexed();
    g.computeVertexNormals(); // 면마다 평평한 빛 (낮은 다각형 화풍)
    const name = (Array.isArray(sm.material) ? sm.material[0] : sm.material).name;
    const mesh = new THREE.Mesh(g, matFor(name));
    mesh.castShadow = true;
    out.add(mesh);
  });
  // 크기·방향 맞추기: 키를 height 로, 모델의 앞(+Z)을 게임의 앞(+X)으로
  const k = height / L.height;
  out.scale.setScalar(k);
  out.rotation.y = Math.PI / 2;
  const wrap = new THREE.Group();
  wrap.add(out);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrap);
  out.position.y -= box.min.y;
  return wrap;
}
