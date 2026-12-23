/**
 * 묶음 B 궁극기 연출이 함께 쓰는 작은 도구.
 *  · Beams   : 두 점 사이 빛 띠 (화면 쪽을 보는 납작한 띠) 여러 개를 InstancedMesh 하나로
 *  · Sprites : 화면을 보는 빛 점 / 바닥에 누운 무늬 여러 개를 InstancedMesh 하나로
 * 매 프레임 begin() → add…() → end(). 칸이 모자라면 조용히 버린다 (새로 만들지 않는다).
 */
import * as THREE from 'three';

export function canvasTex(n: number, draw: (g: CanvasRenderingContext2D, c: number) => void): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'); if (!g) return null;
  draw(g, n / 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 가운데가 밝은 둥근 빛 */
export function softDot(n = 64): THREE.Texture | null {
  return canvasTex(n, (g, c) => {
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, n, n);
  });
}

/** 가로로 가운데가 밝은 띠 (빛 줄기) */
export function bandTex(): THREE.Texture | null {
  return canvasTex(64, (g, c) => {
    const gr = g.createLinearGradient(0, 0, c * 2, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.38, 'rgba(255,255,255,0.35)');
    gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(0.62, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
}

const blendOf = (additive: boolean) => (additive ? THREE.AdditiveBlending : THREE.NormalBlending);

/** decal: 바닥 무늬. 병력은 가리지 않고(깊이 검사는 한다) 땅에는 묻히지 않게 앞으로 당겨 그린다 */
function instMat(map: THREE.Texture | null, additive: boolean, decal = false): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: 0xffffff, map, transparent: true, blending: blendOf(additive), depthWrite: false,
    side: THREE.DoubleSide, toneMapped: false, fog: false,
    ...(decal ? { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 } : {}),
  });
}

/**
 * 5.92 빛 점 재질 손질.
 *  · 보통 섞기(구름·안개)는 장마다 투명도(instK)를 따로 준다. 예전에는 색을 곱해 옅게 하려다 구름이 까맣게 보였다.
 *  · 카메라를 보는 큰 판은 아래쪽이 땅에 묻혀 반듯하게 잘렸다. 깊이만 카메라 쪽으로 당겨 땅 위에 놓는다 (puffs.ts 와 같은 방법).
 *  · 바닥에 눕힌 큰 고리도 솟은 땅에 군데군데 묻혀 끊겼다. 크기에 견주어 조금만 당긴다 (병력 발치를 덮지 않게).
 */
function patchSprite(mat: THREE.MeshBasicMaterial, additive: boolean, flat: boolean): void {
  mat.onBeforeCompile = (sh) => {
    if (!additive) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float instK; varying float vInstK;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vInstK = instK;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vInstK;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= vInstK;');
    }
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        float spr = max(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        float lift = min(${flat ? 'clamp((spr - 6.0) * 0.1, 0.0, 3.0)' : 'max(spr - 1.5, 0.0) * 0.5'}, -mvPosition.z * 0.6);
        vec4 nz = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + lift, 1.0);
        gl_Position.z = nz.z / nz.w * gl_Position.w;`);
  };
  mat.customProgramCacheKey = () => `kitB-sprite-${additive ? 'a' : 'n'}-${flat ? 'f' : 'b'}`;
}

const _m = new THREE.Matrix4();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3();
const _c = new THREE.Color();
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _sc = new THREE.Vector3();

/** 두 점 사이 빛 띠. 띠의 넓은 면이 늘 카메라를 본다 */
export class Beams {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private cam = new THREE.Vector3();
  constructor(max: number, map: THREE.Texture | null, additive = true, order = 6) {
    // x: 폭(-0.5~0.5), z: 길이(0~1)
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    // PlaneGeometry 의 u 는 x 방향 → 띠 텍스처(가로 그라데이션)가 폭 방향으로 놓인다
    this.mesh = new THREE.InstancedMesh(geo, instMat(map, additive), max);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  begin(camera: THREE.Camera): void { this.n = 0; camera.getWorldPosition(this.cam); }
  /** 색은 밝기를 곱해 넣는다 (더하기 섞기라 어둡게 하면 흐려진다) */
  add(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, col: THREE.Color, k: number): void {
    if (this.n >= this.mesh.instanceMatrix.count || k <= 0.002) return;
    _a.set(ax, ay, az); _b.set(bx, by, bz);
    _d.subVectors(_b, _a); const len = _d.length(); if (len < 1e-4) return;
    _d.multiplyScalar(1 / len);
    _v.subVectors(this.cam, _a);
    _s.crossVectors(_d, _v); if (_s.lengthSq() < 1e-8) _s.set(1, 0, 0); _s.normalize();
    _n.crossVectors(_s, _d);
    // 기본 띠: 폭 x, 면의 법선 y, 길이 z → (side, normal, dir)
    _m.makeBasis(_s.multiplyScalar(w), _n, _d.multiplyScalar(len)).setPosition(_a);
    this.mesh.setMatrixAt(this.n, _m);
    this.mesh.setColorAt(this.n, _c.copy(col).multiplyScalar(k));
    this.n++;
  }
  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}

/** 빛 점 (billboard) 또는 바닥 무늬 (flat). 크기는 지름(m) */
export class Sprites {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private camQ = new THREE.Quaternion();
  /** 보통 섞기일 때 장마다 투명도 (더하기 섞기는 색 밝기로 옅어지므로 없다) */
  private alpha: THREE.InstancedBufferAttribute | null = null;
  constructor(max: number, map: THREE.Texture | null, readonly flat = false, additive = true, order = 6, decal = false) {
    const geo = new THREE.PlaneGeometry(1, 1);
    if (flat) geo.rotateX(-Math.PI / 2);
    const mat = instMat(map, additive, decal);
    patchSprite(mat, additive, flat);
    if (!additive) { this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(max).fill(1), 1); geo.setAttribute('instK', this.alpha); }
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  /** 전체 투명도 (장마다의 투명도 k 에 곱해진다) */
  set opacity(v: number) { (this.mesh.material as THREE.MeshBasicMaterial).opacity = v; }
  begin(camera: THREE.Camera): void { this.n = 0; camera.getWorldQuaternion(this.camQ); }
  /** rot: 화면(또는 바닥)에서 도는 각 */
  add(x: number, y: number, z: number, size: number, col: THREE.Color, k: number, rot = 0, stretch = 1): void {
    if (this.n >= this.mesh.instanceMatrix.count || k <= 0.002 || size <= 0) return;
    if (this.flat) { _e.set(0, rot, 0); _q.setFromEuler(_e); }
    else { _e.set(0, 0, rot); _q.setFromEuler(_e); _q.premultiply(this.camQ); }
    _m.compose(_p.set(x, y, z), _q, _sc.set(size, this.flat ? 1 : size * stretch, this.flat ? size * stretch : 1));
    this.mesh.setMatrixAt(this.n, _m);
    if (this.alpha) { this.alpha.setX(this.n, Math.min(1, k)); this.mesh.setColorAt(this.n, _c.copy(col).multiplyScalar(Math.max(1, k))); }
    else this.mesh.setColorAt(this.n, _c.copy(col).multiplyScalar(k));
    this.n++;
  }
  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.alpha) this.alpha.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}

/** 0~1 사이 고정 난수 (씨앗 두 개) */
export const hash = (a: number, b = 0): number => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
export const smooth = (t: number): number => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };

/** 카메라가 내려다보는 땅 위 한 점 (y=0 평면과 만나는 곳) */
export function lookPoint(camera: THREE.Camera, out: THREE.Vector3): THREE.Vector3 {
  camera.getWorldPosition(out);
  camera.getWorldDirection(_v);
  if (_v.y > -0.05) return out.set(out.x, 0, out.z);
  const t = -out.y / _v.y;
  return out.addScaledVector(_v, t).setY(0);
}

/** 짝을 이룬 텍스처 버리기 */
export function disposeTex(...ts: Array<THREE.Texture | null>): void { for (const t of ts) t?.dispose(); }

/**
 * 땅 굴곡을 따라 휘는 바닥 무늬 한 장 (넓은 무늬가 울퉁불퉁한 땅에 묻히지 않게).
 * 꼭짓점 높이를 그때그때 땅에 맞춘다. 병력보다 앞에 그리지 않는다(깊이 검사).
 */
export class GroundDecal {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.MeshBasicMaterial;
  private base: Float32Array;
  private pos: THREE.BufferAttribute;
  constructor(map: THREE.Texture | null, color: THREE.Color, additive = true, seg = 28, order = 5) {
    const geo = new THREE.PlaneGeometry(2, 2, seg, seg).rotateX(-Math.PI / 2);
    this.pos = geo.getAttribute('position') as THREE.BufferAttribute;
    this.base = Float32Array.from(this.pos.array as Float32Array);
    this.mat = new THREE.MeshBasicMaterial({
      color, map, transparent: true, opacity: 0, blending: blendOf(additive), depthWrite: false, side: THREE.DoubleSide,
      toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false;
  }
  /** 가운데 (x,z), 반지름 R(m), 바닥에서 도는 각 rot, 땅 위로 lift(m) 띄운다. opacity 0 이면 숨긴다 */
  place(x: number, z: number, R: number, rot: number, opacity: number, ground: (x: number, z: number) => number, lift = 0.25): void {
    if (opacity <= 0.003 || R <= 0) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    this.mat.opacity = opacity;
    const c = Math.cos(rot), s = Math.sin(rot);
    const a = this.pos.array as Float32Array, b = this.base;
    for (let i = 0; i < a.length; i += 3) {
      const lx = b[i] * R, lz = b[i + 2] * R;
      const wx = x + lx * c - lz * s, wz = z + lx * s + lz * c;
      a[i] = wx; a[i + 2] = wz; a[i + 1] = ground(wx, wz) + lift;
    }
    this.pos.needsUpdate = true;
  }
  hide(): void { this.mesh.visible = false; }
  dispose(): void { this.mesh.geometry.dispose(); this.mat.dispose(); }
}
