/**
 * 전장의 안개: 우리 편 눈에 안 보이는 땅을 어둡게 한다. 보이고 안 보이고는 rules.ts 의 look() 이 정하고, 여기서는 같은 거리로 그림만 그린다.
 * 땅을 네모칸으로 나누어 밝기(0 안개 ~ 1 보임)를 재고, 화면을 합칠 때 점마다 제 땅의 밝기를 찾아 어둡게 한다 (framePipe 의 veil).
 */
import * as THREE from 'three';
import type { Side, Vec2 } from '../engine/types';
import { MAP, MAP_H, MAP_W, bushAt, type ArenaMap } from './map';
import { BOTH, litBy, shows } from './mirrors';
import { SIGHT, kindOf, living, type ArenaState } from './rules';

const CELL = 25, NX = MAP_W / CELL;
const rows = (): number => MAP_H / CELL;
/** 칸마다 어느 풀숲인지 (-1 풀숲 아님) */
const leaves = new Map<ArenaMap, number[]>();
const leafOf = (): number[] => { let l = leaves.get(MAP); if (!l) { l = Array.from({ length: NX * rows() }, (_, i) => bushAt({ x: (i % NX + 0.5) * CELL, y: (Math.floor(i / NX) + 0.5) * CELL })); leaves.set(MAP, l); } return l; };
/** 거울탑의 빛에 드러나는 칸들 (편 × 위아래 탑). 한 번만 셈해 둔다 */
const glow = new Map<string, number[]>();
const glowOf = (side: Side, n: 0 | 1): number[] => { const D = MAP.mirrors!, key = `${MAP.id} ${side} ${n}`; let l = glow.get(key); if (!l) { l = []; for (let i = 0; i < NX * rows(); i++) if (shows(D, side, n, { x: (i % NX + 0.5) * CELL, y: (Math.floor(i / NX) + 0.5) * CELL })) l.push(i); glow.set(key, l); } return l; };
const EDGE = 90, BUSH_DIM = 0.7;

/** 그 편이 보는 땅의 밝기. 가장자리는 부드럽게 흐려지고, 아무도 들어가 있지 않은 풀숲 속은 조금 어둡다 */
export function sightOf(a: ArenaState, side: Side, out: Float32Array = new Float32Array(NX * rows())): Float32Array {
  const NY = rows(), LEAF = leafOf(); out.fill(0); const inside = new Set<number>();
  for (const e of living(a, side)) {
    const R = SIGHT[kindOf(a, e) ?? 'melee'] ?? 300, k = R + EDGE * 0.4, b = bushAt(e.pos); if (b >= 0) inside.add(b);
    const x0 = Math.max(0, Math.floor((e.pos.x - k) / CELL)), x1 = Math.min(NX - 1, Math.floor((e.pos.x + k) / CELL)), y0 = Math.max(0, Math.floor((e.pos.y - k) / CELL)), y1 = Math.min(NY - 1, Math.floor((e.pos.y + k) / CELL));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * NX + x; if (out[i] >= 1) continue; const dx = (x + 0.5) * CELL - e.pos.x, dy = (y + 0.5) * CELL - e.pos.y, d = Math.sqrt(dx * dx + dy * dy), v = Math.min(1, Math.max(0, (k - d) / EDGE)); if (v > out[i]) out[i] = v;
    }
  }
  for (let i = 0; i < out.length; i++) if (LEAF[i] >= 0 && !inside.has(LEAF[i])) out[i] *= BUSH_DIM;
  if (a.mirrors) for (const n of BOTH) if (litBy(a.mirrors.m[n]) === side) for (const i of glowOf(side, n)) out[i] = 1;
  return out;
}
export const sightAt = (g: Float32Array, p: Vec2): number => g[Math.min(rows() - 1, Math.max(0, Math.floor(p.y / CELL))) * NX + Math.min(NX - 1, Math.max(0, Math.floor(p.x / CELL)))];

export class FogOfWar {
  private want = new Float32Array(NX * rows()); private now = new Float32Array(NX * rows()); private bytes = new Uint8Array(NX * rows()); private at = -1; private fresh = true;
  readonly tex: THREE.DataTexture;
  /** 작은 지도에 덮을 그림 (칸 하나가 점 하나) */
  readonly mini = document.createElement('canvas'); private g: CanvasRenderingContext2D; private img: ImageData;
  constructor() {
    const NY = rows();
    this.tex = new THREE.DataTexture(this.bytes, NX, NY, THREE.RedFormat); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.unpackAlignment = 1;
    this.mini.width = NX; this.mini.height = NY; this.g = this.mini.getContext('2d')!; this.img = this.g.createImageData(NX, NY);
  }
  update(a: ArenaState, dt: number): void {
    // 판이 끝나면 안개가 걷힌다
    if (a.winner) this.want.fill(1); else if (Math.abs(a.b.time - this.at) >= 0.1) { this.at = a.b.time; sightOf(a, 'player', this.want); }
    const e = this.fresh ? 1 : 1 - Math.exp(-dt * 5); this.fresh = false; const D = this.img.data;
    for (let i = 0; i < this.now.length; i++) { this.now[i] += (this.want[i] - this.now[i]) * e; this.bytes[i] = this.now[i] * 255; const k = i * 4; D[k] = 6; D[k + 1] = 8; D[k + 2] = 14; D[k + 3] = (1 - this.now[i]) * 165; }
    this.tex.needsUpdate = true; this.g.putImageData(this.img, 0, 0);
  }
  dispose(): void { this.tex.dispose(); }
}
