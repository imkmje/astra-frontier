/**
 * 5.85 헛일 덜기: 그림은 그대로 두고, 결과를 바꾸지 않는 일만 건너뛴다.
 *  · 전등 빛이 닿지 않는 점에서는 전등 계산을 하지 않는다
 *  · 깊이를 적지 않는 양면 재질(빛·연기·막)은 뒷면·앞면 두 번 대신 한 번에 그린다.
 *    두 번 그리기는 한 장면에 재질을 두 번씩 새로 맞추게 해서 그리기보다 준비가 더 비쌌다
 *  · 정점 묶음은 실제로 쓰는 앞부분만 그래픽 장치로 보낸다
 */
import * as THREE from 'three';

const LIT = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';

/** 조명 셰이더에서 점 전등의 계산을 "빛이 닿을 때만"으로 바꾼다. 모양이 다르면(three 판이 바뀌면) 그대로 돌려준다 */
export function skipUnlit(glsl: string): string {
  const from = glsl.indexOf('getPointLightInfo( pointLight'), to = from < 0 ? -1 : glsl.indexOf(LIT, from);
  if (to < 0 || glsl.slice(from, to).includes('unroll_loop_end')) return glsl;
  return `${glsl.slice(0, to)}if ( directLight.visible ) ${glsl.slice(to)}`;
}

let done = false;
export function leanSetup(): void {
  if (done) return;
  done = true;
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  C.lights_fragment_begin = skipUnlit(C.lights_fragment_begin);
  const own = new WeakMap<THREE.Material, boolean>();
  Object.defineProperty(THREE.Material.prototype, 'forceSinglePass', {
    configurable: true, enumerable: false,
    get(this: THREE.Material) { return own.get(this) || !this.depthWrite; },
    set(this: THREE.Material, v: boolean) { if (v) own.set(this, true); else own.delete(this); },
  });
}

/** 앞에서부터 n 개만 올린다 (n = 0 이면 올릴 것이 없다) */
export function upload(a: THREE.BufferAttribute | THREE.InstancedBufferAttribute, n: number): void {
  if (n <= 0) return;
  a.clearUpdateRanges(); a.addUpdateRange(0, Math.min(a.array.length, n * a.itemSize)); a.needsUpdate = true;
}
