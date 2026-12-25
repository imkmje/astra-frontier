/**
 * 그림자용 셰이더 미리 만들기. 그림자를 그릴 때 쓰는 재질은 three 가 안에서 따로 만들어, 장면의 재질만 준비해서는 빠진다.
 * 그림자를 드리우는 물건을 갈래(여러 개 한꺼번에 그리기·뼈대·모습 섞기)마다 하나씩만 골라 넓이 없는 세모로 대신 세우고, 그림자를 한 번 그린다.
 * three 는 그림자 재질 하나를 돌려 쓰며 면 방향·법선만 달라진 것은 그냥 지나친다. 그래서 무엇이 만들어지는지가 그리는 차례에 달렸다:
 * 갈래마다 나올 수 있는 면 방향과 법선 유무를 모두 세우고, 그때마다 다시 고르게 한다.
 */
import * as THREE from 'three';

type Caster = THREE.Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; instanceColor?: unknown; skeleton?: THREE.Skeleton; dispose?: () => void };
const names = (list: Record<string, unknown>): string => Object.keys(list).sort().join();
/** 화면에는 나오지 않고 그림자를 그릴 때만 불리는 대역 */
function standIn(o: Caster, side: THREE.Side, normal: boolean, sun: THREE.DirectionalLight): Caster {
  const g = new THREE.BufferGeometry(), blank = (a: { itemSize: number }) => new THREE.BufferAttribute(new Float32Array(3 * a.itemSize), a.itemSize);
  for (const [k, a] of Object.entries(o.geometry.attributes)) if (k !== 'normal') g.setAttribute(k, blank(a));
  if (normal) g.setAttribute('normal', blank({ itemSize: 3 }));
  for (const [k, list] of Object.entries(o.geometry.morphAttributes)) (g.morphAttributes as Record<string, unknown>)[k] = list!.map(blank);
  const mat = new THREE.MeshBasicMaterial({ side }); let m: Caster;
  if (o.isInstancedMesh) { const q = new THREE.InstancedMesh(g, mat, 1); if (o.instanceColor) q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); m = q as unknown as Caster; }
  else if (o.isSkinnedMesh) { const q = new THREE.SkinnedMesh(g, mat), b = new THREE.Bone(); q.add(b); q.bind(new THREE.Skeleton([b])); m = q as unknown as Caster; }
  else m = new THREE.Mesh(g, mat);
  if (o.customDepthMaterial) m.customDepthMaterial = o.customDepthMaterial;
  m.castShadow = true; m.frustumCulled = true;
  m.intersectsFrustum = (f: THREE.Frustum) => f === sun.shadow.getFrustum();
  m.onBeforeShadow = (_r, _o, _c, _s, _g, depth) => { depth.needsUpdate = true; };
  return m;
}

export class ShadowKinds {
  private readonly kinds = new Map<string, Caster>(); private readonly sides = new Set<THREE.Side>(); private readonly normals = new Set<boolean>();
  constructor(private readonly sun: THREE.DirectionalLight) {}
  /** root 아래에서 그림자를 드리우는 물건의 갈래를 적는다. 안 보이는 물건도 센다 */
  note(root: THREE.Object3D): void {
    root.traverse((q) => {
      const o = q as Caster; if (!o.isMesh || !o.castShadow || !o.geometry?.attributes.position) return;
      for (const x of Array.isArray(o.material) ? o.material : [o.material]) this.sides.add(x.side);
      this.normals.add(!!o.geometry.attributes.normal); const own = o.customDepthMaterial;
      const key = [o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0, !!o.isSkinnedMesh, names(o.geometry.morphAttributes), own ? own.uuid + names(o.geometry.attributes) : ''].join('|');
      if (!this.kinds.has(key)) this.kinds.set(key, o);
    });
  }
  /** 세울 대역들 */
  cast(): Caster[] { return [...this.kinds.values()].flatMap((o) => [...this.sides].flatMap((s) => [...this.normals].map((n) => standIn(o, s, n, this.sun)))); }
  /** 대역을 장면에 세우고 draw 로 한 장면을 그린 뒤 치운다 */
  draw(scene: THREE.Object3D, draw: () => void): void {
    const g = new THREE.Group(), all = this.cast(); g.add(...all); scene.add(g);
    try { draw(); } finally { g.removeFromParent(); for (const m of all) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose?.(); m.skeleton?.dispose(); } this.kinds.clear(); }
  }
}
