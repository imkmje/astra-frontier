/**
 * 그늘 붙들기. 그림자 지도는 두 장면에 한 번만 그리므로, 그사이 움직인 몸이 지금 자리에서 그늘을 읽으면 제 그늘에 한 장면씩 걸려 깜빡인다.
 * 지도를 그리는 순간의 뼈와 물건 자리를 적어 두었다가 다음 장면에서 그 자리로 되돌려 읽게 한다 (paint.ts 의 SHADE_AT). 옷감은 점마다 적으므로 cloth.ts 가 맡는다.
 */
import * as THREE from 'three';
import type { Doll } from './stage';

/** 셰이더가 무엇으로 되돌리나. NONE: 몸이 옮겨 간 만큼(uLag)만 */
export const BACK = { NONE: 0, CLOTH: 1, RIGID: 2, BONES: 3 } as const;
/** 재질 하나가 쥐는 값: 되돌리는 법 · 그때의 뼈 · 지금 자리를 그때 자리로 옮기는 행렬 */
export interface Ink { how: { value: number }; bones: { value: THREE.DataTexture | null }; back: { value: THREE.Matrix4 } }
export const inkOf = (m: THREE.Material): Ink => (m.userData.ink as Ink | undefined) ?? (m.userData.ink = { how: { value: BACK.NONE }, bones: { value: null }, back: { value: new THREE.Matrix4() } });

const ONE = new THREE.Matrix4();
/** 뼈 행렬을 적어 둘 그림 (three 의 boneTexture 와 같은 꼴) */
function copyBones(sk: THREE.Skeleton, to: Ink['bones']): void {
  if (!sk.boneTexture) sk.computeBoneTexture(); const { width, height } = sk.boneTexture!.image as { width: number; height: number }, B = sk.boneMatrices!;
  to.value ??= new THREE.DataTexture(new Float32Array(B.length), width, height, THREE.RGBAFormat, THREE.FloatType); (to.value.image.data as Float32Array).set(B); to.value.needsUpdate = true;
}
/** 부품을 다 단 뒤에 부른다. 돌려주는 것은 몸을 옮긴 뒤 장면마다 부른다 (k: 몸 크기) */
export function shadeLag(d: Doll, group: THREE.Object3D): (k: number) => void {
  const cast = d.root.getObjectByName('shade') ?? d.mesh, before = cast.onBeforeShadow, at = new THREE.Vector3(), lag = d.live.uLag.value, taken = new Set<THREE.Material>(); let age = 9, off = true;
  const skins = new Map<THREE.Skeleton, { bones: Ink['bones']; hows: Array<Ink['how']> }>(), rigid: Array<{ o: THREE.Mesh; was: THREE.Matrix4 }> = [], users = new Map<THREE.Material, THREE.Mesh[]>();
  group.traverse((q) => {
    const o = q as THREE.Mesh; if (!o.isMesh || !o.receiveShadow || o.geometry.attributes.aInk) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m.userData.ink) continue; // paint 로 만든 재질만 되돌려 읽을 줄 안다
      const sk = (o as THREE.SkinnedMesh).isSkinnedMesh ? (o as THREE.SkinnedMesh).skeleton : null; if (!sk) { if (!(o as THREE.InstancedMesh).isInstancedMesh) users.set(m, [...(users.get(m) ?? []), o]); continue; }
      if (taken.has(m)) continue; taken.add(m); let s = skins.get(sk); if (!s) skins.set(sk, s = { bones: { value: null }, hows: [] }); const ink = inkOf(m); ink.bones = s.bones; s.hows.push(ink.how);
    }
  });
  // 뼈 없는 물건 (자리가 원점 그대로인 것은 점을 전체 좌표로 적는 밧줄 같은 것이라 uLag 에 맡긴다): 한 재질을 따로 움직이는 여러 물건이 나눠 쓰면 값을 하나밖에 못 쥐므로 건너뛴다
  for (const [m, L] of users) {
    if (taken.has(m) || (L.length > 1 && !L.every((o) => o.parent === L[0].parent && o.matrixAutoUpdate))) continue; const ink = inkOf(m);
    for (const o of L) { const e = { o, was: new THREE.Matrix4() }, old = o.onBeforeRender; rigid.push(e); o.onBeforeRender = (...q) => { old.apply(o, q); const still = off || age === 0 || o.matrixWorld.equals(ONE); ink.how.value = still ? BACK.NONE : BACK.RIGID; if (!still) ink.back.value.copy(o.matrixWorld).invert().premultiply(e.was); }; }
  }
  (d.mesh.material as THREE.Material[])[0]?.addEventListener('dispose', () => { for (const s of skins.values()) { s.bones.value?.dispose(); s.bones.value = null; } });
  cast.onBeforeShadow = (...q) => {
    before.apply(cast, q); if (age === 0 && at.equals(d.root.position)) return; // 재질마다 불리므로 한 번만 적는다
    at.copy(d.root.position); lag.set(0, 0, 0); age = 0; for (const [sk, s] of skins) { copyBones(sk, s.bones); for (const h of s.hows) h.value = BACK.NONE; } for (const e of rigid) e.was.copy(e.o.matrixWorld);
  };
  return (k) => {
    lag.subVectors(d.root.position, at); off = lag.length() > 0.5 * k || ++age > 3; if (lag.length() > 0.5 * k) lag.set(0, 0, 0); // 순간 이동했거나 그림자를 끈 몸은 제자리에서 읽는다
    for (const s of skins.values()) for (const h of s.hows) h.value = off ? BACK.NONE : BACK.BONES;
  };
}

/** 값(되돌리는 법과 행렬)만 따로 쥔 쌍둥이 재질. 셰이더와 나머지 값은 본디 재질의 것을 그대로 쓰고, 본디 재질을 치울 때 함께 치운다 */
function twinOf(m: THREE.Material): THREE.Material {
  const keep = m.userData; m.userData = {}; const c = m.clone(); m.userData = keep; const ink = inkOf(c);
  c.onBeforeCompile = (s, r) => { m.onBeforeCompile(s, r); s.uniforms.uInk = ink.how; s.uniforms.uBoneWas = ink.bones; s.uniforms.uBack = ink.back; }; c.customProgramCacheKey = () => m.customProgramCacheKey(); m.addEventListener('dispose', () => c.dispose()); return c;
}
/** 영웅의 몸에 딸리지 않고 홀로 서서 움직이는 물건(고철 거인·큰 자석·방벽)의 그늘 붙들기. 다 지은 뒤 한 번만 부른다. 조각마다 그림자 지도를 그린 때의 자리를 적고, 그릴 때 그 자리로 되돌려 읽는다 */
export function propLag(root: THREE.Object3D): void {
  const taken = new Set<THREE.Material>();
  root.traverse((q) => {
    const o = q as THREE.Mesh; if (!o.isMesh || !o.receiveShadow || !o.castShadow || Array.isArray(o.material) || !o.material.userData.ink || (o as THREE.InstancedMesh).isInstancedMesh) return;
    if (taken.has(o.material)) o.material = twinOf(o.material); taken.add(o.material); const ink = inkOf(o.material), was = new THREE.Matrix4(), sink = o.onBeforeShadow, draw = o.onBeforeRender; let at = -1e9;
    const sk = (o as THREE.SkinnedMesh).isSkinnedMesh ? (o as THREE.SkinnedMesh).skeleton : null;
    if (sk) { // 여러 조각을 한 덩이로 엮은 물건은 조각의 자리(뼈)를 통째로 적는다
      o.onBeforeShadow = (...a) => { sink.apply(o, a); const f = a[0].info.render.frame; if (f !== at) copyBones(sk, ink.bones); at = f; };
      o.onBeforeRender = (...a) => { draw.apply(o, a); ink.how.value = a[0].info.render.frame - at < 90 ? BACK.BONES : BACK.NONE; };
      o.material.addEventListener('dispose', () => { ink.bones.value?.dispose(); ink.bones.value = null; }); return;
    }
    o.onBeforeShadow = (...a) => { sink.apply(o, a); was.copy(o.matrixWorld); at = a[0].info.render.frame; };
    // 막 적었으면 되돌릴 것이 없어 제자리다. 한참 안 적혔으면(그림자를 껐거나 숨었던 물건) 제자리에서 읽는다
    o.onBeforeRender = (...a) => { draw.apply(o, a); const on = a[0].info.render.frame - at < 90; ink.how.value = on ? BACK.RIGID : BACK.NONE; if (on) ink.back.value.copy(o.matrixWorld).invert().premultiply(was); };
  });
}
