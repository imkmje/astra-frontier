/** 풀숲 모형: 키 큰 풀잎 수백 장을 한 번에 그린다. 내가 들어가 있으면 반투명해진다 */
import * as THREE from 'three';
import type { Bush, MapId } from './map';

/** 전장마다 다른 풀숲: 노을 협곡의 마른 갈대, 깊은 숲의 고사리, 빙원의 서리 갈대, 허공 다리의 보랏빛 별풀 */
const KIND: Record<Exclude<MapId, 'solis'>, { hue: number; vary: number; sat: number; lo: number; up: number; leaf: number[]; w: number; n: number; lean: number }> = {
  horizon: { hue: 0.095, vary: 0.035, sat: 0.55, lo: 0.3, up: 0.2, leaf: [-0.1, 0, 0, 0.1, 0, 0, -0.08, 1.7, 0.08, 0.08, 1.7, 0.08, 0, 2.9, 0.4], w: 1, n: 1.25, lean: 0.4 },
  sylvan: { hue: 0.36, vary: 0.07, sat: 0.42, lo: 0.12, up: 0.14, leaf: [-0.1, 0, 0, 0.1, 0, 0, -0.5, 1.25, 0.75, 0.5, 1.25, 0.75, 0, 1.75, 2.1], w: 1.15, n: 0.62, lean: 0.9 },
  glacia: { hue: 0.54, vary: 0.05, sat: 0.35, lo: 0.62, up: 0.25, leaf: [-0.13, 0, 0, 0.13, 0, 0, -0.09, 1.3, 0.05, 0.09, 1.3, 0.05, 0, 2.6, 0.2], w: 1.1, n: 1, lean: 0.55 },
  stellar: { hue: 0.68, vary: 0.1, sat: 0.5, lo: 0.42, up: 0.28, leaf: [-0.05, 0, 0, 0.05, 0, 0, -0.2, 1.1, 0.1, 0.2, 1.1, 0.1, 0, 2.3, 0.7], w: 1.1, n: 0.95, lean: 0.7 },
};
/** 숨을 자리 하나의 모형. 거울 도시에는 풀이 없어 가게 앞의 차양을 친다 */
export interface Cover { readonly root: THREE.Group; readonly bush: Bush; update(time: number, inside: boolean, dt: number): void; dispose(): void }
export const coverFor = (bush: Bush, scale: number, map: MapId): Cover => (map === 'solis' ? new Awning(bush, scale) : new Grass(bush, scale, map));

export class Grass {
  readonly root = new THREE.Group();
  private mat: THREE.MeshStandardMaterial; private geo: THREE.BufferGeometry; private mesh: THREE.InstancedMesh; private sway = { value: 0 };

  constructor(readonly bush: Bush, /** 지도 px → 장면 길이 */ scale: number, map: Exclude<MapId, 'solis'> = 'horizon') {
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

/**
 * 차양: 숨을 자리(타원)를 덮는 줄무늬 천과 기둥, 바닥에 깔린 어두운 깔개와 둘레의 덩굴 화분.
 * 천 아래가 그늘이라 안이 잘 보이지 않는다. 내가 들어가 있으면 풀숲처럼 비쳐 보인다. 모두 한 덩이로 그린다.
 */
export class Awning implements Cover {
  readonly root = new THREE.Group();
  private mat: THREE.MeshStandardMaterial; private geo = new THREE.BufferGeometry(); private sway = { value: 0 };

  constructor(readonly bush: Bush, scale: number) {
    const rx = bush.rx * scale, ry = bush.ry * scale, pos: number[] = [], col: number[] = [], flap: number[] = [], c = new THREE.Color(); let seed = Math.round(bush.x * 7 + bush.y);
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const tri = (p: number[][], hex: number, k: number[], shade = 1) => { c.setHex(hex).multiplyScalar(shade); p.forEach((v, i) => { pos.push(v[0], v[1], v[2]); col.push(c.r, c.g, c.b); flap.push(k[i]); }); };
    const quad = (a: number[], b: number[], d: number[], e: number[], hex: number, k = [0, 0, 0, 0], shade = 1) => { tri([a, b, d], hex, [k[0], k[1], k[2]], shade); tri([a, d, e], hex, [k[0], k[2], k[3]], shade); };
    const oct = (x: number, y: number, z: number, r: number, hex: number) => { const P = [[x + r, y, z], [x, y, z + r], [x - r, y, z], [x, y, z - r]], T = [x, y + r, z], U = [x, y - r, z]; for (let i = 0; i < 4; i++) { tri([P[(i + 1) % 4], P[i], T], hex, [0, 0, 0], 0.85 + rnd() * 0.3); tri([P[i], P[(i + 1) % 4], U], hex, [0, 0, 0], 0.55); } };
    const block = (x: number, y0: number, z: number, w: number, h: number, d: number, hex: number) => { const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, y = y0 + h; quad([a, y0, f], [b, y0, f], [b, y, f], [a, y, f], hex); quad([b, y0, f], [b, y0, e], [b, y, e], [b, y, f], hex, undefined, 0.75); quad([a, y0, e], [a, y0, f], [a, y, f], [a, y, e], hex, undefined, 0.75); quad([a, y, f], [b, y, f], [b, y, e], [a, y, e], hex, undefined, 1.15); };
    // 깔개: 숨을 수 있는 자리를 그대로 덮는 타원
    const N = 28; for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, p = (w: number, k: number): number[] => [Math.cos(w) * rx * k, 0.1, Math.sin(w) * ry * k]; tri([[0, 0.1, 0], p(b, 0.9), p(a, 0.9)], 0x4e383a, [0, 0, 0]); quad(p(a, 0.9), p(b, 0.9), p(b, 1), p(a, 1), 0xb08a4c); }
    // 천: 세로 줄무늬가 번갈아 이어지고 북쪽이 높다. 가운데는 조금 처진다
    const M = Math.max(6, Math.round(rx * 2 / 1.35)), Q = 5, top = (z: number, x: number) => 3.05 - z / ry * 0.55 - Math.cos(z / ry * 1.5) * 0.16 - Math.abs(x / rx) * 0.12, half = (x: number) => ry * (0.72 + 0.26 * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)));
    for (let i = 0; i < M; i++) {
      const x0 = -rx + rx * 2 * i / M, x1 = x0 + rx * 2 / M, m = (x0 + x1) / 2, z = half(m), worn = 0.9 + ((i * 37) % 11) / 90, hex = i % 2 ? 0xeadcb8 : 0x4f8a7a;
      for (let j = 0; j < Q; j++) { const a = -z + z * 2 * j / Q, b = a + z * 2 / Q, k = (v: number) => 0.4 + 0.6 * Math.abs(v / z); quad([x0, top(b, x0), b], [x1, top(b, x1), b], [x1, top(a, x1), a], [x0, top(a, x0), a], hex, [k(b), k(b), k(a), k(a)], (0.95 + (j % 2) * 0.05) * worn * (j === Q - 1 ? 0.92 : 1)); }
      const y0 = top(z, x0), y1 = top(z, x1); tri([[x0, y0, z], [m, Math.min(y0, y1) - 0.62, z + 0.05], [x1, y1, z]], hex, [1, 1.6, 1], 0.85); // 앞자락
      quad([x0, y0 - 0.02, z + 0.03], [x1, y1 - 0.02, z + 0.03], [x1, y1 + 0.13, z], [x0, y0 + 0.13, z], 0xa8813f, [1, 1, 1, 1]); // 자락 위에 박은 노끈 테
    }
    for (const x of [-0.86, 0, 0.86]) for (const s of [-1, 1]) if (x || s < 0 || rx > 8) { const z = half(x * rx) * s * 0.96; block(x * rx, 0, z, 0.2, top(z, x * rx) - 0.05, 0.2, 0x7a5434); }
    // 화분: 양 끝에서 덩굴이 넘친다
    for (const s of [-1, 1]) { const x = s * rx * 0.9, z = -ry * 0.25; block(x, 0, z, 0.8, 0.7, Math.min(2.4, ry * 0.7), 0xb98a52); for (let i = 0; i < 5; i++) oct(x + (rnd() - 0.5) * 0.5, 0.85 + rnd() * 0.35, z + (i - 2) * ry * 0.13, 0.34 + rnd() * 0.2, i % 2 ? 0x4f8a5c : 0x3d6e52); }
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); this.geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); this.geo.setAttribute('flap', new THREE.Float32BufferAttribute(flap, 1)); this.geo.computeVertexNormals();
    this.mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, transparent: true, forceSinglePass: true });
    this.mat.onBeforeCompile = (sh) => { sh.uniforms.uSway = this.sway; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float flap; uniform float uSway;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += sin(uSway * 1.5 + position.x * 0.9 + position.z * 0.6) * 0.07 * flap;'); };
    const m = new THREE.Mesh(this.geo, this.mat); m.castShadow = false; m.receiveShadow = true; this.root.add(m);
  }
  update(time: number, inside: boolean, dt: number): void { this.sway.value = time; this.mat.opacity += ((inside ? 0.42 : 1) - this.mat.opacity) * Math.min(1, dt * 8); }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}
