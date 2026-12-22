/**
 * 4.41 생산 버튼 그림: 전장의 실제 3D 병력 모양을 작은 사진으로 찍어 둔다.
 * 전장 화면과 따로 작은 그리기 판을 잠깐 열어 한 장씩 찍고, 다 찍으면 닫는다.
 * (전장 화면의 판에 찍으면 색 보정이 빠져 빛바랜 그림이 나온다)
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const shots = new Map<string, string>();
const subs = new Set<() => void>();
export function thumbOf(id: string): string | undefined { return shots.get(id); }
export function subscribeThumbs(fn: () => void): () => void { subs.add(fn); return () => { subs.delete(fn); }; }
let version = 0;
export function thumbsVersion(): number { return version; }

const SIZE = 224;
let busy: Promise<void> | null = null;

/** build: id → 찍을 모델(원점 기준). 이미 찍은 id 는 건너뛴다 */
export function makeThumbs(ids: string[], build: (id: string) => THREE.Object3D | null): Promise<void> {
  const todo = [...new Set(ids)].filter((id) => !shots.has(id));
  if (!todo.length || typeof document === 'undefined') return Promise.resolve();
  const run = async () => {
    let r: THREE.WebGLRenderer;
    try {
      r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch { return; }
    r.setPixelRatio(1); r.setSize(SIZE, SIZE, false);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env; scene.environmentIntensity = 0.45;
    const key = new THREE.DirectionalLight(0xfff2dd, 3.1); key.position.set(6, 6, 2); scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fc8ff, 3.2); rim.position.set(-5, 4, -5); scene.add(rim);
    scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x15130f, 0.3));
    const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 500);
    // 앞(+x)·왼쪽에서 비스듬히 내려다보는 각도 (전장에서 보는 느낌과 비슷하게)
    const dir = new THREE.Vector3(1, 0.78, 0.9).normalize();
    for (const id of todo) {
      let m: THREE.Object3D | null = null;
      try { m = build(id); } catch (e) { console.warn('[thumb]', id, e); }
      if (!m) continue;
      scene.add(m);
      m.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(m);
      const sph = box.getBoundingSphere(new THREE.Sphere());
      // 5.68 화면에 찍히는 넓이에 맞춰 꽉 채운다: 꼭짓점을 카메라 가로·세로로 재서 가운데와 거리를 정한다
      const right = new THREE.Vector3(dir.z, 0, -dir.x).normalize(), up = new THREE.Vector3().crossVectors(dir, right).normalize();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      const v = new THREE.Vector3();
      m.traverse((o) => {
        const pos = (o as THREE.Mesh).isMesh ? (o as THREE.Mesh).geometry.getAttribute('position') : null;
        if (!pos) return;
        const step = Math.max(1, Math.floor(pos.count / 3000));
        for (let i = 0; i < pos.count; i += step) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).sub(sph.center);
          const x = v.dot(right), y = v.dot(up);
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      });
      if (x1 > x0) sph.center.addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2);
      const half = x1 > x0 ? Math.max(x1 - x0, y1 - y0) / 2 : sph.radius;
      const dist = (half / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) * 1.1 + half * 0.5;
      cam.position.copy(sph.center).addScaledVector(dir, dist);
      cam.near = dist / 50; cam.far = dist * 4; cam.updateProjectionMatrix();
      cam.lookAt(sph.center);
      r.render(scene, cam);
      try { shots.set(id, r.domElement.toDataURL('image/png')); } catch { /* 그리기 판을 읽지 못하면 도형으로 남긴다 */ }
      scene.remove(m);
      version++;
      for (const fn of subs) fn();
      // 한 장 찍고 숨 돌리기 (전투 화면이 끊기지 않게)
      await new Promise((res) => setTimeout(res, 16));
    }
    env.dispose(); pm.dispose(); r.dispose(); r.forceContextLoss();
  };
  busy = (busy ?? Promise.resolve()).then(run, run);
  return busy;
}
