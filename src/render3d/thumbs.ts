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

const SIZE = 160;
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
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env; scene.environmentIntensity = 0.75;
    const key = new THREE.DirectionalLight(0xfff2dd, 2.4); key.position.set(4, 7, 5); scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fc8ff, 1.4); rim.position.set(-5, 3, -4); scene.add(rim);
    scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2620, 0.8));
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
      const dist = (sph.radius / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2))) * 0.74;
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
