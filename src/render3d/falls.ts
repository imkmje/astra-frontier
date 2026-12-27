/** 5.154 쓰러진 자리: 몸이 무엇으로 되어 있느냐에 따라 깨지고, 허물어지고, 흩어진다 (무엇이 어떻게 쓰러지는지는 data/fall) */
import * as THREE from 'three';
import type { FX } from '../mockup/fx';
import type { FallLook } from '../data/fall';
import { CELL } from './puffs';

export type PieceKind = 'shard' | 'rock' | 'chip';
/** 조각 종류마다 한꺼번에 놓일 수 있는 수 */
export const MAX_PIECES = 90;
interface Piece { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; s: number; life: number; c: THREE.Color }

const GEO: Record<PieceKind, () => THREE.BufferGeometry> = {
  shard: () => new THREE.OctahedronGeometry(1, 0).scale(0.34, 1.15, 0.26),
  rock: () => { // 모난 돌: 같은 자리의 꼭짓점은 같은 만큼 움직여 틈이 없다
    const g = new THREE.DodecahedronGeometry(0.75, 0), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(x * 5 + y * 3) * Math.cos(z * 4 - y) * 0.2; p.setXYZ(i, x * k * 1.15, y * k * 0.85, z * k); }
    g.computeVertexNormals(); return g;
  },
  chip: () => new THREE.BoxGeometry(0.22, 1.5, 0.3),
};
const ROCK = new THREE.Color(0x857b6e), OBSIDIAN = new THREE.Color(0x4b4347), BARK = new THREE.Color(0x6e5238), ICE = new THREE.Color(0xcfeaff), WHITE = new THREE.Color(1, 1, 1);

export class Falls {
  readonly group = new THREE.Group();
  private sets = new Map<PieceKind, { mesh: THREE.InstancedMesh; list: Piece[] }>();
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(private fx: FX, private ground: (x: number, z: number) => number) {}

  count(k: PieceKind): number { return this.sets.get(k)?.list.length ?? 0; }
  clear(): void { for (const s of this.sets.values()) { s.list.length = 0; s.mesh.count = 0; s.mesh.visible = false; } }

  /** 그런 몸이 처음 쓰러질 때 만든다 */
  private set(k: PieceKind): { mesh: THREE.InstancedMesh; list: Piece[] } {
    let v = this.sets.get(k);
    if (!v) {
      const glass = k === 'shard';
      const mesh = new THREE.InstancedMesh(GEO[k](), new THREE.MeshStandardMaterial({ roughness: glass ? 0.16 : 0.85, metalness: glass ? 0.1 : 0, flatShading: true }), MAX_PIECES);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = true; mesh.count = 0; mesh.visible = false; mesh.name = `fall:${k}`;
      v = { mesh, list: [] }; this.sets.set(k, v); this.group.add(mesh);
    }
    return v;
  }

  /** 조각 n 개: 몸 높이 h 안에서 떨어져 나와 바깥으로 speed 만큼 튄다 */
  private scatter(k: PieceKind, n: number, x: number, y: number, z: number, h: number, wide: number, speed: number, size: number, c: THREE.Color, vary: number): void {
    const { list } = this.set(k);
    for (let i = 0; i < n; i++) {
      if (list.length >= MAX_PIECES) list.shift();
      const a = ((i + Math.random()) / n) * 6.283, v = speed * (0.35 + Math.random() * 0.65);
      list.push({ x: x + Math.cos(a) * wide * Math.random(), y: y + 0.3 + Math.random() * h, z: z + Math.sin(a) * wide * Math.random(), vx: Math.cos(a) * v, vy: speed * (0.2 + Math.random() * 0.6), vz: Math.sin(a) * v, rx: Math.random() * 6, ry: Math.random() * 6,
        s: size * (0.45 + Math.random() * 0.75), life: 2.4 + Math.random() * 1.4, c: c.clone().multiplyScalar(1 - vary / 2 + Math.random() * vary) });
    }
  }

  /** size 는 몸집(보통 보병 0.5, 거대 병력 2) · dark 는 흑요석으로 된 파수대 */
  fall(look: FallLook, x: number, y: number, z: number, size: number, color: THREE.Color, dark = false): void {
    const { glow, smoke } = this.fx, rnd = () => Math.random() - 0.5, n = (k: number) => Math.max(2, Math.round(k * size));
    const dust = (k: number, r: number, g: number, b: number, a: number, speed: number, rise: number, life: number) => { for (let i = 0; i < n(k); i++) { const q = Math.random() * 6.283, u = 0.4 + Math.random() * 0.6;
      smoke.add({ x: x + rnd() * size, y: y + 0.3 + Math.random() * size, z: z + rnd() * size, vx: Math.cos(q) * speed * u, vy: rise * Math.random(), vz: Math.sin(q) * speed * u, drag: 2.6, life: life * (0.7 + Math.random() * 0.6), s0: 0.9 * size, s1: 3.4 * size, r, g, b, a }); } };
    const motes = (k: number, c: THREE.Color, up: number, speed: number, life: number) => { for (let i = 0; i < n(k); i++) { const q = Math.random() * 6.283;
      glow.add({ cell: CELL.soft, x: x + rnd() * 1.6 * size, y: y + 0.4 + Math.random() * 2.4 * size, z: z + rnd() * 1.6 * size, vx: Math.cos(q) * speed, vy: up * (0.4 + Math.random() * 0.6), vz: Math.sin(q) * speed, drag: 1.4, life: life * (0.6 + Math.random() * 0.6), s0: 0.55, s1: 0.1, r: c.r, g: c.g, b: c.b, a: 0.9 }); } };
    switch (look) {
      case 'crystal': {
        const c = color.clone().lerp(WHITE, 0.25);
        this.scatter('shard', n(13), x, y, z, 2.4 * size, 0.8 * size, 8 * Math.sqrt(size), 0.75 * Math.sqrt(size), c, 0.5);
        glow.add({ x, y: y + 1.2 * size, z, life: 0.14, s0: 3 * size, s1: 4.6 * size, r: color.r, g: color.g, b: color.b, a: 0.5 }); motes(9, c, 3, 3, 0.8); break;
      }
      case 'ice':
        this.scatter('shard', n(14), x, y, z, 2.4 * size, 0.9 * size, 7 * Math.sqrt(size), 0.85 * Math.sqrt(size), ICE, 0.25); dust(8, 0.86, 0.94, 1, 0.42, 6, 2, 1.2); break;
      case 'stone':
        this.scatter('rock', n(12), x, y, z, 2.2 * size, 1 * size, 4.5 * Math.sqrt(size), 0.95 * Math.sqrt(size), dark ? OBSIDIAN : ROCK, 0.35); dust(11, 0.5, 0.45, 0.38, 0.55, 6, 2, 1.3); break;
      case 'wood':
        this.scatter('chip', n(11), x, y, z, 2.4 * size, 0.7 * size, 6 * Math.sqrt(size), 0.9 * Math.sqrt(size), BARK, 0.4); dust(8, 0.34, 0.42, 0.2, 0.5, 5, 3, 1.1); break;
      case 'ghost': // 불도 연기도 없이 위로 풀려 올라간다
        for (let i = 0; i < n(8); i++) smoke.add({ x: x + rnd() * 1.6 * size, y: y + Math.random() * 2.4 * size, z: z + rnd() * 1.6 * size, vx: rnd() * 1.4, vy: 2 + Math.random() * 3, vz: rnd() * 1.4, drag: 0.9, rise: 0.8, life: 1 + Math.random() * 0.7, s0: 1.1 * size, s1: 2.6 * size, r: 0.35 + color.r * 0.5, g: 0.35 + color.g * 0.5, b: 0.38 + color.b * 0.5, a: 0.32 });
        motes(8, color, 5, 0.8, 1.2); break;
      case 'armor': // 갑옷 입은 사람: 불덩이 없이 불똥과 먼지만
        glow.add({ x, y: y + 1, z, life: 0.1, s0: 1.8 * size, s1: 2.8 * size, r: 1, g: 0.66, b: 0.34, a: 0.6 });
        for (let i = 0; i < n(12); i++) { const q = Math.random() * 6.283, v = 4 + Math.random() * 6; glow.add({ x, y: y + 1, z, vx: Math.cos(q) * v, vy: 3 + Math.random() * 5, vz: Math.sin(q) * v, drag: 1.6, life: 0.3 + Math.random() * 0.25, s0: 0.45, s1: 0.1, r: 1, g: 0.62, b: 0.25, a: 1.1 }); }
        dust(6, 0.45, 0.42, 0.37, 0.42, 5, 1.4, 1); break;
      case 'human': dust(9, 0.48, 0.44, 0.38, 0.42, 5, 1.2, 1); break;
      default: break;
    }
  }

  update(dt: number): void {
    for (const { mesh, list } of this.sets.values()) {
      let n = 0;
      for (let i = list.length - 1; i >= 0; i--) {
        const c = list[i]; c.life -= dt;
        if (c.life <= 0) { list.splice(i, 1); continue; }
        c.vy -= 30 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        const g = this.ground(c.x, c.z) + c.s * 0.25;
        if (c.y < g) { c.y = g; c.vy = Math.abs(c.vy) * 0.25; c.vx *= 0.5; c.vz *= 0.5; if (c.vy < 1.2) c.vy = 0; }
        if (c.vy !== 0 || Math.abs(c.vx) > 0.3) { c.rx += dt * 8; c.ry += dt * 6; } else { const lie = (Math.floor(c.rx / Math.PI) + 0.5) * Math.PI; c.rx += (lie - c.rx) * Math.min(1, dt * 14); } // 멈추면 길게 눕는다
        mesh.setMatrixAt(n, this.m.compose(this.p.set(c.x, c.y, c.z), this.q.setFromEuler(this.e.set(c.rx, c.ry, 0)), this.s.setScalar(c.s * Math.min(1, c.life / 0.6)))); mesh.setColorAt(n++, c.c);
      }
      mesh.count = n; mesh.visible = n > 0;
      if (n) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    }
  }
}
