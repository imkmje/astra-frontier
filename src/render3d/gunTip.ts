/**
 * 5.150 포구 자리를 따로 적어 두지 않은 모델에서 앞 끝(총구·포신 끝·입)을 재어 찾는다.
 * 전에는 몸 한가운데 높이로 어림잡아, 포구 불빛과 탄이 포신 아래 허공에서 나왔다.
 */
import * as THREE from 'three';
import type { BakedModel } from './bake';

const cache = new WeakMap<BakedModel, THREE.Vector3 | null>();

/** 모델 좌표(앞이 +x). 포탑이 있으면 포탑 기준. 찾을 모양이 없으면 null */
export function gunTip(m: BakedModel): THREE.Vector3 | null {
  const hit = cache.get(m); if (hit !== undefined) return hit;
  const pos = (m.turret ?? m.hull).geo.getAttribute('position') as THREE.BufferAttribute | undefined;
  let out: THREE.Vector3 | null = null;
  if (pos && pos.count > 2) {
    // 발끝이나 궤도가 가장 앞일 수 있으니 몸 아래쪽 3분의 1은 보지 않는다
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < lo) lo = y; if (y > hi) hi = y; }
    const floor = m.turret ? lo : lo + (hi - lo) * 0.34;
    let far = -Infinity, near = Infinity;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) >= floor) { const x = pos.getX(i); if (x > far) far = x; if (x < near) near = x; }
    const edge = far - (far - near) * 0.03; let n = 0; const s = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) >= floor && pos.getX(i) >= edge) { s.x += pos.getX(i); s.y += pos.getY(i); s.z += pos.getZ(i); n++; }
    if (n && far > 0) out = s.multiplyScalar(1 / n);
  }
  cache.set(m, out);
  return out;
}
