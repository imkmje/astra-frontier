/**
 * 5.26 묶음 A 공용: 빛 알갱이 묶음 (InstancedMesh 하나, 카메라를 보는 판).
 * 칸을 미리 만들어 돌려 쓴다(매 프레임 새로 만들지 않는다). 덧칠 섞기라 색을 줄이면 옅어진다.
 */
import * as THREE from 'three';

export class Sparks {
  readonly mesh: THREE.InstancedMesh;
  private readonly max: number;
  private px: Float32Array; private py: Float32Array; private pz: Float32Array;
  private vx: Float32Array; private vy: Float32Array; private vz: Float32Array;
  private age: Float32Array; private life: Float32Array; private size: Float32Array;
  private grav: Float32Array; private drag: Float32Array; private stretch: Float32Array;
  private cr: Float32Array; private cg: Float32Array; private cb: Float32Array;
  private next = 0;
  live = 0;
  private m4 = new THREE.Matrix4();
  private v3 = new THREE.Vector3();
  private s3 = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private col = new THREE.Color();

  private readonly additive: boolean;
  /**
   * additive: 덧칠 섞기 (어두운 바닥에서 빛난다). false 면 보통 섞기 — 눈밭처럼 밝은 바닥에서도 색이 보이게 채도 높은 색을 쓴다.
   * 보통 섞기는 알갱이마다 투명도를 줄 수 없어 크기를 줄여 사라지게 한다.
   */
  constructor(max: number, map: THREE.Texture | null, additive = true, geo?: THREE.BufferGeometry) {
    this.max = max;
    this.additive = additive;
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
    this.mesh = new THREE.InstancedMesh(geo ?? new THREE.PlaneGeometry(1, 1), mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = 6;
    const f = () => new Float32Array(max);
    this.px = f(); this.py = f(); this.pz = f(); this.vx = f(); this.vy = f(); this.vz = f();
    this.age = f(); this.life = f(); this.size = f(); this.grav = f(); this.drag = f(); this.stretch = f();
    this.cr = f(); this.cg = f(); this.cb = f();
    this.mesh.setColorAt(0, this.col.setRGB(0, 0, 0));
    for (let i = 0; i < max; i++) this.life[i] = 0;
  }

  /** 알갱이 하나. c 는 색(밝기 1 넘게 줘도 된다), stretch 는 움직이는 쪽으로 늘이는 정도 */
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, c: THREE.Color, mul = 1, grav = 0, drag = 0, stretch = 0): void {
    const i = this.next; this.next = (this.next + 1) % this.max;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.age[i] = 0; this.life[i] = life; this.size[i] = size; this.grav[i] = grav; this.drag[i] = drag; this.stretch[i] = stretch;
    this.cr[i] = c.r * mul; this.cg[i] = c.g * mul; this.cb[i] = c.b * mul;
  }

  /** dt 초 흘리고 판을 카메라 쪽으로 돌린다 */
  tick(dt: number, camera: THREE.Camera): void {
    const q = this.q.copy(camera.quaternion);
    let n = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { this.life[i] = 0; continue; }
      const dk = this.drag[i] > 0 ? Math.max(0, 1 - this.drag[i] * dt) : 1;
      this.vx[i] *= dk; this.vy[i] = this.vy[i] * dk - this.grav[i] * dt; this.vz[i] *= dk;
      this.px[i] += this.vx[i] * dt; this.py[i] += this.vy[i] * dt; this.pz[i] += this.vz[i] * dt;
      const f = this.age[i] / this.life[i];
      const fade = (1 - f) * Math.min(1, f * 8);
      const sz = this.size[i] * (this.additive ? 0.6 + 0.4 * (1 - f) : Math.sqrt(fade));
      let sy = sz;
      if (this.stretch[i] > 0) sy = sz + this.stretch[i] * Math.hypot(this.vx[i], this.vy[i], this.vz[i]) * 0.06;
      this.m4.compose(this.v3.set(this.px[i], this.py[i], this.pz[i]), q, this.s3.set(sz, sy, 1));
      this.mesh.setMatrixAt(n, this.m4);
      const cf = this.additive ? fade : 1;
      this.mesh.setColorAt(n, this.col.setRGB(this.cr[i] * cf, this.cg[i] * cf, this.cb[i] * cf));
      n++;
    }
    this.live = n;
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

/** 둥근 빛 그림 (가운데 밝음) */
export function softDot(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); if (!g) return null;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.7)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.15)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** 속은 어둡고 테두리가 빛나는 알갱이 (밝은 바닥에서도 보이게) */
export function rimDot(core: string, rim: string): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); if (!g) return null;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, core); gr.addColorStop(0.45, core); gr.addColorStop(0.62, rim); gr.addColorStop(0.8, rim.replace(/[\d.]+\)$/, '0.35)')); gr.addColorStop(1, rim.replace(/[\d.]+\)$/, '0)'));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** 캔버스 그림 하나 */
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); if (!g) return null;
  draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** 전투 시간 기준 dt (멈추면 0, 너무 크면 자른다) */
export class Clock {
  private last = -1;
  step(t: number): number {
    const dt = this.last < 0 || t < this.last ? 0 : Math.min(0.1, t - this.last);
    this.last = t;
    return dt;
  }
  reset(): void { this.last = -1; }
}

/** 카메라 앞, 화면 (nx, ny) 자리에서 카메라로부터 d 만큼 떨어진 점. 그 거리에서 화면 높이 한 칸이 몇 m 인지도 돌려준다 */
const _v = new THREE.Vector3();
export function screenPoint(camera: THREE.Camera, nx: number, ny: number, d: number, out: THREE.Vector3): number {
  camera.updateMatrixWorld();
  _v.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
  out.copy(camera.position).addScaledVector(_v, d);
  const fov = (camera as THREE.PerspectiveCamera).fov ?? 30;
  return 2 * d * Math.tan((fov * Math.PI) / 360);
}

/** 카메라에서 땅(높이 y0 평면)까지의 거리 (화면 가운데 방향) */
export function groundDist(camera: THREE.Camera, y0: number): number {
  _v.set(0, 0, 0.5).unproject(camera).sub(camera.position).normalize();
  return _v.y < -0.05 ? (camera.position.y - y0) / -_v.y : 40;
}

/** 화면 (nx, ny) 를 지나는 눈길이 땅(높이 y0)과 만나는 점 */
export function screenGround(camera: THREE.Camera, nx: number, ny: number, y0: number, out: THREE.Vector3): THREE.Vector3 {
  _v.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
  const d = _v.y < -0.02 ? (camera.position.y - y0) / -_v.y : 60;
  return out.copy(camera.position).addScaledVector(_v, d);
}
