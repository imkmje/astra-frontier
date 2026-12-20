/**
 * 5.26 묶음 C(아우레아·오연·테레스) 궁극기 연출이 함께 쓰는 작은 도구.
 *  · CParts : 미리 만든 칸을 돌려 쓰는 빛 조각 묶음 (InstancedMesh 하나, 새 객체를 만들지 않는다)
 *  · cTex   : 캔버스 그림 한 장 (한 번만 만든다)
 *  · 그 밖  : 투명도 바꾸기, 깊이 검사 없이 위에 그리기, 묶음 속 재질 모으기
 */
import * as THREE from 'three';
import { clamp01 } from '../skillVfx';

export const op = (m: THREE.Mesh, v: number): void => { (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, v); };

/** 울퉁불퉁한 땅에 바닥 그림이 묻히지 않게 깊이 검사 없이 위에 그린다 */
export function onTop(...ms: THREE.Mesh[]): void { for (const m of ms) { (m.material as THREE.Material).depthTest = false; m.renderOrder = 5; } }

export function cTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); if (!g) return null;
  draw(g);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 묶음 속 재질 (같은 재질은 한 번만) */
export function matsOf(root: THREE.Object3D): THREE.Material[] {
  const out = new Set<THREE.Material>();
  root.traverse((o) => { const m = (o as THREE.Mesh).material; if (m && !Array.isArray(m)) out.add(m as THREE.Material); });
  return [...out];
}

/** 0~1 사이의 늘 같은 흩음 값 */
export const hash = (n: number): number => { const v = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return v - Math.floor(v); };

/** 빛 조각 하나: 위치·속도·중력·끌림, 수명, 크기, 색(rgb, 1 넘으면 더 밝게) */
export interface CPart {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  g: number; drag: number; age: number; life: number; delay: number; s: number; r: number; gg: number; b: number;
  /** 진행 방향으로 늘이기 (1 = 그대로) */ stretch: number;
  on: boolean;
}

/** 빛 조각 묶음: max 칸을 미리 만들어 두고 돌려 쓴다 */
export class CParts {
  readonly mesh: THREE.InstancedMesh;
  private pool: CPart[] = [];
  private head = 0;
  private live = 0;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private sc = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0); private dir = new THREE.Vector3(); private c = new THREE.Color();
  constructor(geo: THREE.BufferGeometry, readonly max: number, blending: THREE.Blending = THREE.AdditiveBlending) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending, depthWrite: false, toneMapped: false, fog: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.count = 0; this.mesh.frustumCulled = false;
    for (let i = 0; i < max; i++) this.pool.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, age: 0, life: 1, delay: 0, s: 1, r: 1, gg: 1, b: 1, stretch: 1, on: false });
  }
  get size(): number { return this.live; }
  /** 빈 칸 하나를 꺼내 준다 (없으면 가장 오래된 칸). 값을 채운 뒤 on 은 이미 true */
  take(): CPart {
    const p = this.pool[this.head];
    this.head = (this.head + 1) % this.max;
    if (!p.on) this.live++;
    p.on = true; p.age = 0; p.delay = 0; p.g = 0; p.drag = 0; p.stretch = 1;
    return p;
  }
  tick(dt: number): void {
    let n = 0;
    for (const p of this.pool) {
      if (!p.on) continue;
      p.age += dt;
      const t = p.age - p.delay;
      if (t >= p.life) { p.on = false; this.live--; continue; }
      if (t < 0) continue;
      const f = Math.exp(-p.drag * dt);
      p.vx *= f; p.vz *= f; p.vy = p.vy * f - p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = t / p.life;
      const a = clamp01(t / 0.08) * (1 - k * k);
      this.dir.set(p.vx, p.vy, p.vz);
      if (this.dir.lengthSq() < 1e-4) this.dir.set(0, 1, 0);
      this.q.setFromUnitVectors(this.up, this.dir.normalize());
      const s = p.s * (0.6 + 0.4 * (1 - k));
      this.m.compose(this.v.set(p.x, p.y, p.z), this.q, this.sc.set(s, s * p.stretch, s));
      this.mesh.setMatrixAt(n, this.m);
      this.mesh.setColorAt(n, this.c.setRGB(p.r * a, p.gg * a, p.b * a));
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  dispose(): void { this.mesh.dispose(); }
}
