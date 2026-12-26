/**
 * 전장 꾸미기 공용 (5.42.0): 땅·풀·바위가 함께 쓰는 시간값, 구름 그림자, 난수.
 */
import * as THREE from 'three';

/** 모든 전장 재질이 같은 시계를 본다 (바람·구름) */
export const fieldTime = { value: 0 };

/**
 * 그림 장치의 일을 더는 손잡이. 본편은 모두 꺼 둔다 (외전 아레나가 전장을 세우기 전에 켠다)
 *  split: 화면 둘레에서 그림자만 들어오는 바위·나무는 그림자를 그릴 때만 낸다 · rock: 바위의 한 면에 거의 보이지 않는 방향의 사진은 읽지 않는다
 */
export const FIELD_LEAN = { split: false, rock: false };

/** 구름 그림자: 크게 떠가는 옅은 그늘. 땅·풀·바위가 같은 식을 써야 그늘이 이어져 보인다 */
export const CLOUD_GLSL = /* glsl */ `
uniform float fieldTime;
float cloudShade(vec2 p) {
  p = p * 0.021 + vec2(fieldTime * 0.018, fieldTime * 0.007);
  float n = sin(p.x * 1.7 + sin(p.y * 1.3 + 0.6) * 1.4) + sin(p.y * 2.1 - p.x * 0.8 + 1.7) + 0.5 * sin(p.x * 4.3 + p.y * 3.1);
  return mix(1.08, 0.84, smoothstep(0.35, 1.5, n));
}`;

export function fieldRng(seed: number): () => number {
  let s = (Math.abs(Math.round(seed * 7919)) % 2147483646) + 1;
  for (let i = 0; i < 3; i++) s = (s * 16807) % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** 두 점을 잇는 각재 */
export function beam(a: THREE.Vector3, b: THREE.Vector3, w: number, d = w): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const g = new THREE.BoxGeometry(w, len, d);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q);
  const m = a.clone().add(b).multiplyScalar(0.5);
  return g.translate(m.x, m.y, m.z);
}

/** 위치·회전·크기 행렬 */
export function trs(x: number, y: number, z: number, ry: number, sx: number, sy = sx, sz = sx, tilt = 0): THREE.Matrix4 {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, ry, 0, 'YXZ')), new THREE.Vector3(sx, sy, sz));
}

export function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], cast = true): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((m, i) => im.setMatrixAt(i, m));
  im.castShadow = cast; im.receiveShadow = true;
  im.computeBoundingSphere();
  return im;
}
