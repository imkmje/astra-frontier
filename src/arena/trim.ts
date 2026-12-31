/**
 * 그리기 명령 덜기. 셋 다 화면에 나오는 그림은 그대로 두고, 그림 장치에 보내는 명령만 줄인다. 전장을 세울 때 한 번 부른다.
 *  · joinGrass: 잘게 나뉜 풀밭 네 칸을 하나로 묶는다
 *  · byProgram: 불투명한 것들을 셰이더가 같은 것끼리 잇달아 그린다. 셰이더가 바뀔 때마다 빛과 안개의 값을 모두 다시 보내기 때문이다
 *  · dimFar: 그림자가 화면에 닿을 수 없는 물건은 그림자 지도에 그리지 않는다. 해가 낮아 그림자 지도의 틀이 전장의 끝에서 끝까지 걸친다
 */
import * as THREE from 'three';
import type { Battle3D } from '../render3d/battle3d';

type Inside = { renderer: THREE.WebGLRenderer; sun: THREE.DirectionalLight; camera: THREE.PerspectiveCamera; dress: { group: THREE.Object3D; grass: Array<{ im: THREE.InstancedMesh; n: number }> } | null };

/** 묶는 칸의 크기(m). 풀은 30m 칸으로 심겨 있다 */
export const PLOT = 60;
/** 여러 묶음을 하나로. 풀을 덜어 낼 때 앞에서부터 남기므로, 어느 칸도 먼저 비지 않게 고르게 섞어 담는다 */
export function joinOf(list: THREE.InstancedMesh[]): THREE.InstancedMesh {
  const n = list.reduce((s, o) => s + o.count, 0), a = list[0], im = new THREE.InstancedMesh(a.geometry, a.material, n), turn: Array<[number, number, number]> = [];
  list.forEach((o, k) => { for (let i = 0; i < o.count; i++) turn.push([(i + 0.5) / o.count, k, i]); }); turn.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const M = im.instanceMatrix.array as Float32Array, tint = a.instanceColor ? new Float32Array(n * 3) : null;
  turn.forEach(([, k, i], at) => { M.set(list[k].instanceMatrix.array.subarray(i * 16, i * 16 + 16), at * 16); if (tint) tint.set(list[k].instanceColor!.array.subarray(i * 3, i * 3 + 3), at * 3); });
  if (tint) im.instanceColor = new THREE.InstancedBufferAttribute(tint, 3); im.castShadow = a.castShadow; im.receiveShadow = a.receiveShadow; im.renderOrder = a.renderOrder; im.computeBoundingSphere(); return im;
}
export function joinGrass(b3: Battle3D): void {
  const d = (b3 as unknown as Inside).dress; if (!d || d.grass.length < 2) return; const by = new Map<string, THREE.InstancedMesh[]>(), c = new THREE.Vector3();
  for (const { im } of d.grass) { if (!im.boundingSphere) im.computeBoundingSphere(); c.copy(im.boundingSphere!.center); const k = `${im.geometry.id},${Math.floor(c.x / PLOT)},${Math.floor(c.z / PLOT)}`, l = by.get(k); if (l) l.push(im); else by.set(k, [im]); }
  const home = d.grass[0].im.parent!, next: typeof d.grass = [];
  for (const l of by.values()) { if (l.length === 1) { next.push({ im: l[0], n: l[0].count }); continue; } const im = joinOf(l); for (const o of l) { o.removeFromParent(); o.dispose(); } home.add(im); next.push({ im, n: im.count }); }
  d.grass = next;
}

type Item = { groupOrder: number; renderOrder: number; material: THREE.Material & { drawnBy?: number }; z: number; id: number };
/** 불투명한 것의 차례. 차례 번호를 따로 단 것은 그대로 지키고, 그 안에서만 셰이더끼리 모은다 */
export const opaqueOrder = (of: (m: THREE.Material) => number) => (a: Item, b: Item): number => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.material === b.material ? 0 : of(a.material) - of(b.material) || a.material.id - b.material.id) || a.z - b.z || a.id - b.id;
export function byProgram(b3: Battle3D): void {
  const r = (b3 as unknown as Inside).renderer, P = r.properties as unknown as { has(m: object): boolean; get(m: object): { currentProgram?: { id: number } } }, met = new WeakMap<THREE.Material, number>();
  // 셰이더가 뒤에 바뀌면 모으는 보람만 조금 줄 뿐 그림은 같으므로, 한 번 안 번호를 그대로 쓴다
  const of = (m: THREE.Material): number => { let n = met.get(m); if (n === undefined) { const p = P.has(m) ? P.get(m).currentProgram : undefined; if (!p) return 1e9; met.set(m, n = p.id); } return n; };
  (r.setOpaqueSort as unknown as (f: ReturnType<typeof opaqueOrder>) => void)(opaqueOrder(of));
}

/** 그림자 지도는 몇 장면에 한 번만 그리므로 그사이 화면이 옮겨 가는 거리(m)를 더 본다 · low: 그림자가 떨어지는 가장 낮은 땅 */
export const REACH = { pad: 6, low: -30 };
/** 그 둥근 물건의 그림자가 화면 틀에 닿을 수 있나. 해의 반대쪽으로 땅에 닿을 때까지 민 자리까지 본다. (x, y, z) 는 빛이 나아가는 쪽 */
export function casts(eye: THREE.Frustum, s: THREE.Sphere, way: THREE.Vector3): boolean {
  if (way.y > -0.02) return true; const far = Math.max(0, s.center.y + s.radius - REACH.low) / -way.y;
  for (const p of eye.planes) if (p.distanceToPoint(s.center) + Math.max(0, p.normal.dot(way) * far) < -s.radius - REACH.pad) return false;
  return true;
}
export function dimFar(b3: Battle3D): void {
  const { sun, camera } = b3 as unknown as Inside, f = sun.shadow.getFrustum(), was = f.intersectsSphere.bind(f), eye = new THREE.Frustum(), m = new THREE.Matrix4(), way = new THREE.Vector3(), at = new Float64Array(5).fill(NaN);
  f.intersectsSphere = (s) => {
    if (!was(s)) return false; const e = camera.matrixWorld.elements, p = camera.projectionMatrix.elements;
    if (at[0] !== e[12] || at[1] !== e[13] || at[2] !== e[14] || at[3] !== p[0] || at[4] !== p[5]) { at[0] = e[12]; at[1] = e[13]; at[2] = e[14]; at[3] = p[0]; at[4] = p[5]; eye.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth); way.subVectors(sun.target.position, sun.position).normalize(); }
    return casts(eye, s, way);
  };
}
