/** 풀숲 모형: 키 큰 풀잎 수백 장을 한 번에 그린다. 내가 들어가 있으면 반투명해진다 */
import * as THREE from 'three';
import type { Bush } from './map';

export class Grass {
  readonly root = new THREE.Group();
  private mat: THREE.MeshStandardMaterial; private geo: THREE.BufferGeometry; private mesh: THREE.InstancedMesh; private sway = { value: 0 };

  constructor(readonly bush: Bush, /** 지도 px → 장면 길이 */ scale: number) {
    // 끝이 뾰족하고 살짝 휜 잎 한 장
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, -0.15, 1.2, 0.1, 0.15, 1.2, 0.1, 0, 2.5, 0.55], 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]); g.computeVertexNormals(); this.geo = g;
    this.mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide, transparent: true });
    this.mat.onBeforeCompile = (sh) => {
      sh.uniforms.uSway = this.sway;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSway;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2];\ntransformed.x += sin(uSway * 1.6 + ph) * 0.09 * position.y;');
    };
    const rx = bush.rx * scale, ry = bush.ry * scale, n = Math.round(bush.rx * bush.ry / 13);
    this.mesh = new THREE.InstancedMesh(g, this.mat, n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(); let seed = Math.round(bush.x * 7 + bush.y);
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < n; i++) {
      const w = rnd() * Math.PI * 2, r = Math.sqrt(rnd()), k = (0.75 + rnd() * 0.6) * (1.1 - r * 0.35);
      e.set((rnd() - 0.5) * 0.5, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.5);
      m.compose(new THREE.Vector3(Math.cos(w) * r * rx, -0.05, Math.sin(w) * r * ry), q.setFromEuler(e), new THREE.Vector3(1.15, k, 1));
      this.mesh.setMatrixAt(i, m); this.mesh.setColorAt(i, c.setHSL(0.2 + rnd() * 0.09, 0.42, 0.2 + rnd() * 0.16));
    }
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.root.add(this.mesh);
  }
  update(time: number, inside: boolean, dt: number): void { this.sway.value = time; this.mat.opacity += ((inside ? 0.42 : 1) - this.mat.opacity) * Math.min(1, dt * 8); }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); this.mesh.dispose(); }
}
