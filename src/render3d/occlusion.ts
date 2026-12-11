/**
 * 4.36 틈새 그늘(주변광 차폐): 부품이 맞닿은 틈, 포탑 아래, 차체 밑동처럼 빛이 덜 드는 곳을 어둡게 미리 칠한다.
 * 도형을 쌓은 모델이 '붙어 있는 덩어리'로 읽히게 하는 가장 큰 요소다.
 * 모델을 지을 때 한 번만 계산해 꼭짓점 색에 곱한다(전투 중 비용 없음).
 * 계산은 어림셈: 면 가운데에서 바깥쪽 여러 방향으로 조금 나가 본 점이 다른 부품 상자 안이거나 땅 아래면 가려진 것으로 친다.
 */
import * as THREE from 'three';

/** 반구 표본 방향 (z 위쪽 기준, 고정) */
const DIRS: THREE.Vector3[] = (() => {
  const out: THREE.Vector3[] = [];
  const n = 10;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, a = i * 2.39996;                // 황금각 나선
    const z = Math.sqrt(1 - t * 0.85), r = Math.sqrt(1 - z * z);
    out.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z));
  }
  return out;
})();

function solid(m: THREE.Mesh): boolean {
  const mat = m.material as THREE.MeshStandardMaterial;
  if (Array.isArray(m.material) || !mat) return false;
  if (mat.transparent) return false;
  if (mat.emissive && mat.emissiveIntensity > 1 && mat.emissive.getHex() !== 0) return false;
  return true;
}

export function occlude(root: THREE.Object3D, strength = 0.85): void {
  root.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && solid(m)) meshes.push(m); });
  if (!meshes.length) return;
  const boxes = meshes.map((m) => { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); return m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld); });
  const all = new THREE.Box3(); for (const b of boxes) all.union(b);
  const size = all.getSize(new THREE.Vector3());
  const reach = Math.max(size.x, size.y, size.z) * 0.13;
  const floor = all.min.y + reach * 0.05;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3();
  const quat = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);

  meshes.forEach((m, self) => {
    // 도형은 여러 부품·모델이 나눠 쓸 수 있으니 늘 떼어 칠한다
    const src = m.geometry;
    const geo = src.index ? src.toNonIndexed() : src.clone();
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const prev = geo.attributes.color as THREE.BufferAttribute | undefined;
    const col = new Float32Array(pos.count * 3);
    const mw = m.matrixWorld;
    for (let f = 0; f + 2 < pos.count; f += 3) {
      a.fromBufferAttribute(pos, f).applyMatrix4(mw); b.fromBufferAttribute(pos, f + 1).applyMatrix4(mw); c.fromBufferAttribute(pos, f + 2).applyMatrix4(mw);
      n.subVectors(c, b).cross(d.subVectors(a, b));
      if (n.lengthSq() < 1e-12) n.set(0, 1, 0); else n.normalize();
      const cx = (a.x + b.x + c.x) / 3, cy = (a.y + b.y + c.y) / 3, cz = (a.z + b.z + c.z) / 3;
      quat.setFromUnitVectors(Z, n);
      let hit = 0;
      for (let k = 0; k < DIRS.length; k++) {
        d.copy(DIRS[k]).applyQuaternion(quat);
        const r = reach * (k % 2 ? 0.45 : 1);
        q.set(cx + n.x * reach * 0.04 + d.x * r, cy + n.y * reach * 0.04 + d.y * r, cz + n.z * reach * 0.04 + d.z * r);
        if (q.y < floor) { hit++; continue; }
        for (let j = 0; j < boxes.length; j++) if (j !== self && boxes[j].containsPoint(q)) { hit++; break; }
      }
      const ao = 1 - strength * Math.pow(hit / DIRS.length, 0.8);
      for (let k = 0; k < 3; k++) {
        const i = f + k;
        const r0 = prev ? prev.getX(i) : 1, g0 = prev ? prev.getY(i) : 1, b0 = prev ? prev.getZ(i) : 1;
        col.set([r0 * ao, g0 * ao, b0 * ao], i * 3);
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    m.geometry = geo;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (!mat.vertexColors) { mat.vertexColors = true; mat.needsUpdate = true; }
  });
}
