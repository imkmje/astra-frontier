/**
 * 5.90 바닥에 까는 고리·원이 땅의 높낮이를 따라가게 한다.
 * 땅 높이를 작은 그림 한 장(반정밀 실수)에 담아 두고, 그래픽 칩이 꼭짓점마다 그 자리의 높이를 읽어 올리고 내린다.
 * 계산을 CPU 가 하지 않으므로 고리가 많아도 부담이 거의 없다. 하늘에 뜬 고리는 따라가지 않는다.
 */
import * as THREE from 'three';
import type { Heightfield } from './terrain3d';

const U = {
  uDrapeH: { value: null as THREE.Texture | null },
  /** 시작 자리(x, z), 전체 너비·깊이의 역수 */
  uDrapeBox: { value: new THREE.Vector4(0, 0, 0, 0) },
};

/** 바닥용으로 쓰는 납작한 모양에 표시를 한다 */
export function flatGeo<T extends THREE.BufferGeometry>(g: T): T { g.userData.flat = true; return g; }

export function setDrapeGround(hf: Heightfield): void {
  const N = 256, x0 = hf.x0, z0 = hf.z0, w = hf.w - x0 * 2, d = hf.d - z0 * 2; // 맵 둘레에 같은 폭의 여백이 있다
  const px = new Uint16Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    px[j * N + i] = THREE.DataUtils.toHalfFloat(hf.surfaceAt(x0 + ((i + 0.5) / N) * w, z0 + ((j + 0.5) / N) * d));
  }
  const t = new THREE.DataTexture(px, N, N, THREE.RedFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  U.uDrapeH.value?.dispose();
  U.uDrapeH.value = t; U.uDrapeBox.value.set(x0, z0, 1 / w, 1 / d);
}

function patch(m: THREE.Material): void {
  if (m.userData.draped || !(m as THREE.MeshBasicMaterial).isMeshBasicMaterial) return;
  m.userData.draped = true;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDrapeH = U.uDrapeH; sh.uniforms.uDrapeBox = U.uDrapeBox;
    sh.vertexShader = 'uniform sampler2D uDrapeH; uniform vec4 uDrapeBox;\nfloat drapeAt(vec2 p) { return texture2D(uDrapeH, (p - uDrapeBox.xy) * uDrapeBox.zw).r; }\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec3 dpC = modelMatrix[3].xyz; float dpH = drapeAt(dpC.xz);
      float dpK = 1.0 - smoothstep(1.6, 3.2, abs(dpC.y - dpH));
      float dpY = dpK * (drapeAt((modelMatrix * vec4(transformed, 1.0)).xz) - dpH + 0.1);
      mvPosition.xyz += (viewMatrix * vec4(0.0, dpY, 0.0, 0.0)).xyz;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => 'drape';
  m.needsUpdate = true;
}

/** 묶음 안의 바닥용 납작한 그림에만 적용한다 */
export function drapeFlat(root: THREE.Object3D): void {
  root.traverse((o) => {
    const q = o as THREE.Mesh;
    if (!q.isMesh || !q.geometry?.userData.flat || (o as THREE.InstancedMesh).isInstancedMesh) return;
    for (const m of Array.isArray(q.material) ? q.material : [q.material]) patch(m);
  });
}
