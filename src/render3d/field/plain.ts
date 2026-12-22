/**
 * 5.48 검은 유리 벌판 (20장): 해가 뜨고 지던 자리라 모래가 녹아 굳은 땅.
 * 막힌 곳마다 검은 유리 기둥이 다발로 솟고, 둘레에는 기울어진 유리판이 멀리까지 흩어져 있다.
 * k(0~1, 돌려준 빛)만큼 유리에 노을이 비치고, 엎드린 해의 껍질이 벗겨지며 떠오른다.
 */
import * as THREE from 'three';
import { inPolygon, solidOf } from '../../engine/fieldWorks';
import type { MissionDef } from '../../engine/types';
import { S, type Heightfield } from '../terrain3d';
import { sunOrb } from './city';
import { skyGate } from './hall';
import { fieldRng, instanced, trs } from './shared';

/** 유리 기둥 하나: 비스듬히 잘린 여섯모 기둥. 크기 1 = 높이 1 */
export function shardGeo(kind: number): THREE.BufferGeometry {
  const n = [5, 6, 4][kind], g = new THREE.CylinderGeometry([0.13, 0.17, 0.09][kind], [0.2, 0.23, 0.24][kind], 1, n, 1).toNonIndexed().translate(0, 0.5, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.9) p.setY(i, 1 + p.getX(i) * [1.5, -1.1, 2.4][kind] + p.getZ(i) * [0.6, 1.2, -0.7][kind]);
  g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
/** 기울어 박힌 유리판 */
function plateGeo(): THREE.BufferGeometry {
  const sh = new THREE.Shape([[-1.1, -0.1], [-0.8, 0.9], [-0.1, 1.5], [0.7, 1.1], [1.2, -0.1]].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }).toNonIndexed(); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}

const DAWN = new THREE.Color(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3();
interface Sun { root: THREE.Group; orb: THREE.Group; shell: THREE.InstancedMesh; bits: THREE.Matrix4[]; y: number; halo: THREE.Mesh; mat: THREE.ShaderMaterial }

export class Plain {
  readonly group = new THREE.Group();
  private readonly glass = new THREE.MeshStandardMaterial({ color: 0x15131c, roughness: 0.14, metalness: 0.55, envMapIntensity: 2.6, emissive: 0xff8a3c, emissiveIntensity: 0, flatShading: true });
  private readonly vein = new THREE.MeshStandardMaterial({ color: 0x1a120c, emissive: 0xff8a3c, emissiveIntensity: 0.5, roughness: 0.6 });
  private readonly core = new THREE.MeshStandardMaterial({ color: 0xff8a30, emissive: 0xff7a20, emissiveIntensity: 0.6, roughness: 0.6 });
  private readonly gold = new THREE.MeshStandardMaterial({ color: 0x1a1610, emissive: 0xffcf86, emissiveIntensity: 1.4, roughness: 0.5 });
  private veil: THREE.ShaderMaterial | null = null;
  private sun: Sun | null = null;
  private last = -1;

  constructor(mission: MissionDef, hf: Heightfield, skin: THREE.Material) {
    const r = fieldRng((mission.map.terrain.contourSeed % 997) + 29), w = hf.w, d = hf.d, L: THREE.Matrix4[][] = [[], [], []], far: THREE.Matrix4[][] = [[], [], []], plates: THREE.Matrix4[] = [], glow: THREE.Matrix4[] = [];
    const put = (list: THREE.Matrix4[][], x: number, z: number, H: number, lean: number, dir: number, fat = 1) => list[Math.floor(r() * 3)].push(trs(x, hf.at(x, z) - H * 0.08, z, dir, H * 0.62 * fat, H, H * 0.62 * fat, lean));
    // 1) 막힌 곳: 가운데가 높고 가장자리로 갈수록 눕는 유리 기둥 다발. 사이에 식다 만 불빛
    for (const poly of solidOf(mission)) {
      const V = poly.map((v) => ({ x: v.x * S, y: v.y * S })), xs = V.map((v) => v.x), zs = V.map((v) => v.y), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const nx = Math.round((x1 - x0) / 2.3), nz = Math.round((z1 - z0) / 2.3);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const x = x0 + ((i + 0.5 + (r() - 0.5) * 0.5) / nx) * (x1 - x0), z = z0 + ((j + 0.5 + (r() - 0.5) * 0.5) / nz) * (z1 - z0); if (!inPolygon({ x, y: z }, V)) continue;
        const e = Math.min(1, Math.hypot((x - cx) / (x1 - x0), (z - cz) / (z1 - z0)) * 2);
        put(L, x, z, (9.6 - e * 4.6) * (0.75 + r() * 0.5), 0.06 + e * 0.3, Math.atan2(x - cx, z - cz) + (r() - 0.5) * 0.5, 0.8 + r() * 0.35);
        if (r() < 0.35) glow.push(trs(x + r() - 0.5, hf.at(x, z) + 0.05, z + r() - 0.5, r() * 6.28, 0.5 + r() * 0.6, 0.25, 0.5 + r() * 0.6));
      }
    }
    // 2) 둘레: 멀어질수록 큰 유리 기둥과 판. 남쪽은 시야를 가리지 않게 낮게. 문과 해 앞은 비운다
    const holes = mission.map.points.filter((p) => p.kind === 'spawn' || p.prop).map((p) => ({ x: p.pos.x * S, z: p.pos.y * S, r: p.prop === 'gate' ? 36 : p.prop ? 20 : 7 }));
    for (let i = 0; i < 420; i++) {
      const side = i % 4, t = r(), off = 3 + r() * r() * 46, x = side < 2 ? t * (w + 70) - 35 : side === 2 ? -off : w + off, z = side === 0 ? -off : side === 1 ? d + off + 2 : t * (d + 60) - 30;
      if (holes.some((h) => Math.hypot(h.x - x, h.z - z) < h.r)) continue;
      const H = (side === 1 ? 1.4 + r() * 1.6 : 3 + r() * 4 + off * 0.2); r() < 0.3 ? plates.push(trs(x, hf.at(x, z) - 0.2, z, r() * 6.28, H * 0.45, H * 0.5, H * 0.45, (r() - 0.5) * 1.1)) : put(far, x, z, H, r() * 0.55, r() * 6.28, 1.1);
    }
    // 3) 벌판 위의 자잘한 조각 (무릎 높이 아래)
    const spots = mission.map.points.map((p) => ({ x: p.pos.x * S, z: p.pos.y * S, r: p.radius * S + (p.prop ? 5 : 2) })), small: THREE.Matrix4[][] = [[], [], []];
    for (let i = 0; i < Math.round((w * d) / 60); i++) {
      const x = r() * w, z = r() * d; if (hf.trailAt(x, z) > 0.08 || spots.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)) continue;
      const c = 1 + Math.floor(r() * 3), a = r() * 6.28; for (let j = 0; j < c; j++) put(small, x + (r() - 0.5) * 1.1, z + (r() - 0.5) * 1.1, 0.5 + r() * 0.9, 0.2 + r() * 0.7, a + j * 2.1, 0.9);
    }
    [L, far, small].forEach((set, q) => set.forEach((l, i) => { if (l.length) this.group.add(instanced(shardGeo(i), this.glass, l, q === 0)); }));
    if (plates.length) this.group.add(instanced(plateGeo(), this.glass, plates, false));
    if (glow.length) this.group.add(instanced(new THREE.IcosahedronGeometry(1, 0), this.vein, glow, false));
    for (const p of mission.map.points) {
      const x = p.pos.x * S, z = p.pos.y * S, y = hf.at(x, z);
      if (p.prop === 'deadSun') this.placeSun(x, y, z, skin, Math.max(1.5, p.radius * S * 0.13));
      if (p.prop === 'gate') { const G = skyGate(new THREE.MeshStandardMaterial({ color: 0x747a8c, roughness: 0.84, vertexColors: true, flatShading: true }), this.gold); this.veil = G.veil; G.group.position.set(x, y, z - 3); this.group.add(G.group); }
    }
  }

  /** 땅에 반쯤 박혀 엎드린 해. 둘레의 땅이 우그러져 유리 테가 섰다 */
  private placeSun(x: number, y: number, z: number, skin: THREE.Material, size: number): void {
    const root = new THREE.Group(), { orb, shell, bits } = sunOrb(this.core, skin), r = fieldRng(5), rim: THREE.Matrix4[] = [];
    orb.scale.setScalar(size); root.add(orb);
    for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.2832 + r() * 0.1, R = 4.15 * size + r() * 2.6, H = 1.2 + r() * 2.6; rim.push(trs(Math.cos(a) * R, -0.2, Math.sin(a) * R, Math.PI / 2 - a, H * 0.62, H, H * 0.62, 0.35 + r() * 0.45)); }
    root.add(instanced(shardGeo(1), this.glass, rim));
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, t: { value: 0 } },
      vertexShader: 'varying vec2 q; void main() { q = position.xy; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }',
      fragmentShader: `varying vec2 q; uniform float k, t; void main() { float d = length(q) / ${(size * 15).toFixed(1)}, a = atan(q.y, q.x);
        float ray = 0.75 + 0.25 * sin(a * 9.0 + t * 0.2) * sin(a * 5.0 - t * 0.13); gl_FragColor = vec4(mix(vec3(1.0, 0.42, 0.14), vec3(1.0, 0.8, 0.46), k) * pow(max(0.0, 1.0 - d), 2.6) * ray * k * 1.15, 1.0); }` });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(size * 30, size * 30), mat); halo.renderOrder = 6; halo.frustumCulled = false; root.add(halo);
    root.position.set(x, y, z); this.group.add(root); this.sun = { root, orb, shell, bits, y: size, halo, mat };
  }

  update(time: number, k: number): void {
    this.glass.emissiveIntensity = k * 0.09; this.glass.emissive.setHex(0xff7a30).lerp(DAWN.setHex(0xffc070), k); this.vein.emissiveIntensity = 0.5 + k * 1.4 + Math.sin(time * 0.8) * 0.12;
    this.gold.emissiveIntensity = Math.max(0.12, 1.9 * (1 - k * 0.92)); if (this.veil) { this.veil.uniforms.t.value = time; this.veil.uniforms.k.value = 1 - k; }
    const s = this.sun; if (!s) return;
    this.core.emissiveIntensity = 0.6 + k * 3.2 + Math.sin(time * (0.9 + k)) * 0.14; this.core.emissive.setHex(0xff6a1a).lerp(DAWN.setHex(0xffc46a), k);
    const up = Math.max(0, (k - 0.55) / 0.45), e = up * up * (3 - 2 * up);
    s.orb.position.y = s.y * (1.7 + e * 3.6) + Math.sin(time * 0.6) * 0.15 * (0.3 + e); s.orb.rotation.y = time * (0.02 + e * 0.12); s.halo.position.y = s.orb.position.y; s.mat.uniforms.k.value = 0.12 + k * 0.88; s.mat.uniforms.t.value = time;
    // 껍질이 한 조각씩 벗겨져 떠오르며 작아진다
    if (Math.abs(k - this.last) > 0.004 || (k > 0.02 && k < 0.99)) {
      this.last = k; const M = new THREE.Matrix4();
      s.bits.forEach((b, i) => { const at = 0.12 + ((i * 37) % s.bits.length) / s.bits.length * 0.72, q = Math.max(0, Math.min(1, (k - at) / 0.14)); b.decompose(P, Q, Z); P.multiplyScalar(1 + q * 0.75); Z.multiplyScalar(Math.max(0.001, 1 - q)); s.shell.setMatrixAt(i, M.compose(P, Q, Z)); });
      s.shell.instanceMatrix.needsUpdate = true;
    }
  }
}
