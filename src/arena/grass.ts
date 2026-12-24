/** 풀숲 모형: 키 큰 풀잎 수백 장을 한 번에 그린다. 내가 들어가 있으면 반투명해진다 */
import * as THREE from 'three';
import type { Bush, MapId } from './map';

/** 전장마다 다른 풀숲: 노을 협곡의 마른 갈대, 깊은 숲의 고사리, 빙원의 서리 갈대, 허공 다리의 보랏빛 별풀 */
const KIND: Record<MapId, { hue: number; vary: number; sat: number; lo: number; up: number; leaf: number[]; w: number; n: number; lean: number }> = {
  horizon: { hue: 0.095, vary: 0.035, sat: 0.55, lo: 0.3, up: 0.2, leaf: [-0.1, 0, 0, 0.1, 0, 0, -0.08, 1.7, 0.08, 0.08, 1.7, 0.08, 0, 2.9, 0.4], w: 1, n: 1.25, lean: 0.4 },
  sylvan: { hue: 0.36, vary: 0.07, sat: 0.42, lo: 0.12, up: 0.14, leaf: [-0.1, 0, 0, 0.1, 0, 0, -0.5, 1.25, 0.75, 0.5, 1.25, 0.75, 0, 1.75, 2.1], w: 1.15, n: 0.62, lean: 0.9 },
  glacia: { hue: 0.54, vary: 0.05, sat: 0.35, lo: 0.62, up: 0.25, leaf: [-0.13, 0, 0, 0.13, 0, 0, -0.09, 1.3, 0.05, 0.09, 1.3, 0.05, 0, 2.6, 0.2], w: 1.1, n: 1, lean: 0.55 },
  stellar: { hue: 0.68, vary: 0.1, sat: 0.5, lo: 0.42, up: 0.28, leaf: [-0.05, 0, 0, 0.05, 0, 0, -0.2, 1.1, 0.1, 0.2, 1.1, 0.1, 0, 2.3, 0.7], w: 1.1, n: 0.95, lean: 0.7 },
};

export class Grass {
  readonly root = new THREE.Group();
  private mat: THREE.MeshStandardMaterial; private geo: THREE.BufferGeometry; private mesh: THREE.InstancedMesh; private sway = { value: 0 };

  constructor(readonly bush: Bush, /** 지도 px → 장면 길이 */ scale: number, map: MapId = 'horizon') {
    const K = KIND[map];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(K.leaf, 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]); g.computeVertexNormals(); this.geo = g;
    this.mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide, transparent: true, forceSinglePass: true }); // 앞뒤를 두 번 나누어 그리면 장면마다 재질을 새로 맞춘다
    this.mat.onBeforeCompile = (sh) => {
      sh.uniforms.uSway = this.sway;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSway;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2];\ntransformed.x += sin(uSway * 1.6 + ph) * 0.09 * position.y;');
    };
    const rx = bush.rx * scale, ry = bush.ry * scale, n = Math.round(bush.rx * bush.ry / 13 * K.n);
    this.mesh = new THREE.InstancedMesh(g, this.mat, n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(); let seed = Math.round(bush.x * 7 + bush.y);
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < n; i++) {
      const w = rnd() * Math.PI * 2, r = Math.sqrt(rnd()), k = (0.75 + rnd() * 0.6) * (1.1 - r * 0.35);
      e.set((rnd() - 0.5) * K.lean, rnd() * Math.PI * 2, (rnd() - 0.5) * K.lean);
      m.compose(new THREE.Vector3(Math.cos(w) * r * rx, -0.05, Math.sin(w) * r * ry), q.setFromEuler(e), new THREE.Vector3(K.w, k, 1));
      this.mesh.setMatrixAt(i, m); this.mesh.setColorAt(i, c.setHSL(K.hue + rnd() * K.vary, K.sat, K.lo + rnd() * K.up));
    }
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.root.add(this.mesh);
  }
  update(time: number, inside: boolean, dt: number): void { this.sway.value = time; this.mat.opacity += ((inside ? 0.42 : 1) - this.mat.opacity) * Math.min(1, dt * 8); }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); this.mesh.dispose(); }
}
