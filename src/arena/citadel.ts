/**
 * 본진 모형(아군 「데이브레이크」, 적 「나이트폴」)과 그 둘을 닮은 포탑 모형.
 * 조각마다 "몇 단계에서 무너지는지"를 달아 두고, 체력이 줄면 그 조각이 실제로 쓰러진다.
 * 단계: 0 온전 · 1 외벽 무너짐 · 2 탑 꺾임 · 3 핵 드러남 · 4 잔해
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ease } from './brawl';
import type { Side } from '../engine/types';
import { TAU, box, fuse, lathe, photoMat, rib, windowShape } from './shapes';

/** 그림 쪽에서 피워 달라고 부탁하는 연기·불꽃 (모형 기준 좌표) */
export type Puff = (kind: 'smoke' | 'fire' | 'spark', x: number, y: number, z: number, size: number) => void;
interface Piece { o: THREE.Object3D; at: number; t: number; v: THREE.Vector3; w: THREE.Vector3; ground: number }

/** 단계별 꼭대기 높이 (체력 막대 자리) */
const TOPS = { base: [22, 22, 20, 14, 6], tower: [12.8, 12.8, 11, 8.5, 3] };
/** 본진 바로 앞 포탑은 이만큼 크다 */
const GATE = 1.3;
/** 바람에 흔들리는 깃발들이 함께 쓰는 시각 */
const wind = { value: 0 };
const NOISE = `float sn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 n = vec4(0.0, 57.0, 113.0, 170.0) + dot(i, vec3(1.0, 57.0, 113.0));\n#define H(a) fract(sin(a) * 43758.5453)\n return mix(mix(mix(H(n.x), H(n.x + 1.0), f.x), mix(H(n.y), H(n.y + 1.0), f.x), f.y), mix(mix(H(n.z), H(n.z + 1.0), f.x), mix(H(n.w), H(n.w + 1.0), f.x), f.y), f.z); }`;

export class Citadel {
  readonly root = new THREE.Group();
  stage = 0;
  private pieces: Piece[] = [];
  /** 그 단계부터 나타나는 것 (잔해·드러난 속) */
  private shown: Array<{ o: THREE.Object3D; from: number; to: number }> = [];
  /** 등을 뺀 몸 */ private body = new THREE.Group();
  private spin: Array<{ o: THREE.Object3D; k: number; z?: boolean }> = [];
  private orb!: THREE.Mesh; private orbY = 0; private light: THREE.PointLight;
  private glow: THREE.MeshStandardMaterial; private crack: THREE.MeshStandardMaterial;
  private smokeAt = 0; private hot: THREE.Color; private base: THREE.Color; private flash = 0; private seed = 7;
  private stone: THREE.MeshStandardMaterial; private dark: THREE.MeshStandardMaterial; private trim: THREE.MeshStandardMaterial;

  private cloth: THREE.MeshStandardMaterial;
  readonly size: number;

  /** gate: 본진 바로 앞을 지키는 큰 포탑 */
  constructor(readonly side: Side, readonly kind: 'base' | 'tower' = 'base', readonly gate = false) {
    const blue = side === 'player', hue = blue ? 0x5cc4ff : 0xff5a26;
    this.size = gate ? GATE : 1; this.root.scale.setScalar(this.size);
    this.base = new THREE.Color(hue); this.hot = new THREE.Color(blue ? 0xffd9a0 : 0xffc060);
    this.stone = blue ? photoMat('marble', { color: 0xe4e2dc, roughness: 0.5, metalness: 0.05 }, 0.8) : photoMat('brick', { color: 0x8a7c7a, roughness: 0.75, metalness: 0.1 }, 1.4);
    this.dark = blue ? photoMat('brick', { color: 0x9fb2c8, roughness: 0.6, metalness: 0.15 }, 1.2) : photoMat('iron', { color: 0x4c4246, roughness: 0.42, metalness: 0.8 });
    this.trim = new THREE.MeshStandardMaterial({ color: blue ? 0xe0aa4c : 0x9a4424, roughness: 0.28, metalness: 0.95, vertexColors: true });
    this.glow = new THREE.MeshStandardMaterial({ color: hue, emissive: hue, emissiveIntensity: 1.7, roughness: 0.4 }); this.glow.userData.lit = true;
    this.crack = new THREE.MeshStandardMaterial({ color: 0x20140e, emissive: 0xff6a20, emissiveIntensity: 2.4, roughness: 0.7 }); this.crack.userData.lit = true;
    this.cloth = new THREE.MeshStandardMaterial({ color: blue ? 0x1f5fae : 0x8e1c14, roughness: 0.8, side: THREE.DoubleSide, vertexColors: true, emissive: blue ? 0x0a2a55 : 0x3a0805, emissiveIntensity: 0.5 });
    this.cloth.onBeforeCompile = (sh) => {
      sh.uniforms.uWind = wind;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat hang = clamp(-uv.y, 0.0, 6.0); transformed += normal * sin(uWind * 2.2 - hang * 1.5 + position.x * 0.6) * 0.07 * hang;');
    };
    this.light = new THREE.PointLight(blue ? 0xbfe2ff : hue, 200, 60, 1.8); this.light.visible = kind === 'base'; // 포탑까지 등을 달면 태블릿에 무겁다
    this.root.add(this.light, this.body); ease(this.root); ease(this.body);
    if (kind === 'tower') { if (blue) this.dawnTower(); else this.duskTower(); } else if (blue) this.dawn(); else this.dusk();
    this.rubble();
    this.settle(); this.sync();
  }

  /** 재질마다 하나로 합쳐 그린 것들. ends: 단계마다 앞에서부터 그릴 점의 수 */
  private whole: Array<{ m: THREE.Mesh; ends: number[] }> = [];
  /** 아직 서 있어 합친 그림에 든 조각과, 무너지는 단계 */
  private calm = new Map<THREE.Object3D, number>();
  /**
   * 조각마다 따로 그리던 것을 재질 수만큼으로 줄인다. 서 있는 조각은 늦게 무너지는 것부터, 잔해는 일찍 나타나는 것부터 늘어놓아 단계마다 앞에서 그만큼만 그린다.
   * 무너지는 조각은 그때부터 제 모습으로 따로 그리고, 도는 것과 해는 처음부터 따로 그린다
   */
  private settle(): void {
    const at = new Map(this.pieces.map((p) => [p.o, p.at])), apart = new Set<THREE.Object3D>([this.orb, ...this.spin.map((s) => s.o), ...this.shown.map((s) => s.o)]);
    const stay = this.body.children.filter((o) => !apart.has(o)).map((o) => ({ o, at: at.get(o) ?? 5 })).sort((a, b) => b.at - a.at), pile = this.shown.filter((s) => s.to > 4).sort((a, b) => a.from - b.from);
    for (const { o, at } of stay) this.calm.set(o, at);
    this.join(stay.map(({ o, at }) => ({ o, on: (stage) => at > stage }))); this.join(pile.map(({ o, from }) => ({ o, on: (stage) => stage >= from })));
    for (const { o } of pile) { o.removeFromParent(); o.traverse((q) => (q as THREE.Mesh).geometry?.dispose()); } this.shown = this.shown.filter((s) => s.to <= 4);
  }
  /** 차례대로 이어 붙인다. on: 그 단계에 보이나 (앞의 것이 안 보이면 뒤의 것도 안 보여야 한다) */
  private join(list: Array<{ o: THREE.Object3D; on: (stage: number) => boolean }>): void {
    const by = new Map<THREE.Material, Array<{ g: THREE.BufferGeometry; on: (stage: number) => boolean; cast: boolean }>>(); this.body.updateMatrixWorld(true); const inv = this.body.matrixWorld.clone().invert();
    for (const { o, on } of list) o.traverse((q) => {
      const m = q as THREE.Mesh; if (!m.isMesh) return; const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)), n = g.attributes.position.count, mat = m.material as THREE.Material, e = { g, on, cast: m.castShadow }, l = by.get(mat);
      if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) g.deleteAttribute(a); if (l) l.push(e); else by.set(mat, [e]);
    });
    for (const [mat, l] of by) {
      const ends = [0, 1, 2, 3, 4].map((stage) => l.reduce((n, e) => n + (e.on(stage) ? e.g.attributes.position.count : 0), 0)), m = new THREE.Mesh(mergeGeometries(l.map((e) => e.g))!, mat);
      for (const e of l) e.g.dispose(); m.castShadow = l.some((e) => e.cast); m.receiveShadow = mat !== this.cloth; this.whole.push({ m, ends }); this.body.add(m);
    }
  }

  /** 화면 밖이면 그리지도, 자리를 셈하지도, 그림자를 드리우지도 않는다 (전장에 여럿 서 있어 그림자 그리기의 대부분을 차지했다). 등은 그대로 둔다: 켜진 등의 수가 바뀌면 모든 셰이더를 새로 만들어 화면이 멈춘다 */
  away(off: boolean): void { this.body.visible = !off; }
  get top(): number { return TOPS[this.kind][this.stage] * this.size; }

  private rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = !m.userData.lit; o.receiveShadow = true; return o;
  }
  /** at 단계에서 쓰러지는 조각 (5 = 끝까지 남음) */
  private put(o: THREE.Object3D, at: number): THREE.Object3D {
    // 본진은 무늬를 크게, 포탑은 촘촘하게
    const raw = o; o = fuse(raw, this.kind === 'base' ? 0.15 : 0.24); raw.traverse((x) => (x as THREE.Mesh).geometry?.dispose());
    this.body.add(o); if (at < 5) this.pieces.push({ o, at, t: -1, v: new THREE.Vector3(), w: new THREE.Vector3(), ground: 0.5 }); return o;
  }
  private reveal(o: THREE.Object3D, from: number, to = 9): void { this.body.add(o); this.shown.push({ o, from, to }); }
  private group(x = 0, y = 0, z = 0, ry = 0): THREE.Group { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; return g; }
  /** 바닥에 새긴 빛줄기 고리 */
  private inlay(r: number, y: number, n: number, w = 0.12): THREE.Mesh { return this.mesh(new THREE.RingGeometry(r - w, r + w, n).rotateX(-Math.PI / 2), this.glow, 0, y, 0); }
  /** 늘어뜨린 깃발. 위 가장자리가 원점 */
  private flag(w: number, h: number): THREE.Group {
    const g = new THREE.Group(), q = new THREE.PlaneGeometry(w, h, 4, 10).translate(0, -h / 2, 0), p = q.attributes.position as THREE.BufferAttribute, c = new Float32Array(p.count * 3), uv = q.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = Math.abs(p.getX(i)) / (w / 2), y = -p.getY(i) / h; uv.setXY(i, 0, p.getY(i));
      if (y > 0.99) p.setY(i, -h + (1 - x) * -w * 0.45); // 제비 꼬리 대신 뾰족한 끝
      const k = (x > 0.9 ? 1.9 : 1) * (0.75 + 0.5 * (1 - y)); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k;
    }
    q.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Mesh(q, this.cloth); m.castShadow = true;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, w + 0.5, 6).rotateZ(Math.PI / 2), this.trim); bar.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(bar.geometry.attributes.position.count * 3).fill(1), 3));
    // 문장: 아군은 해, 적은 마름모
    const e = new THREE.Mesh(this.side === 'player' ? new THREE.CircleGeometry(w * 0.2, 16) : new THREE.CircleGeometry(w * 0.26, 4), this.glow); e.position.set(0, -h * 0.42, 0.14); g.add(m, bar, e); return g;
  }
  private hang(w: number, h: number, x: number, y: number, z: number, ry: number, at: number): void { const f = this.flag(w, h); f.position.set(x, y, z); f.rotation.y = ry; this.body.add(f); this.pieces.push({ o: f, at, t: -1, v: new THREE.Vector3(), w: new THREE.Vector3(), ground: 0.5 }); }
  /** 세로로 선 해무리: 바깥 고리와 길고 짧은 햇살 */
  private halo(r: number, y: number, rays: number, thick: number, at: number, k: number): void {
    const g = this.group(0, y, -0.4);
    g.add(this.mesh(new THREE.TorusGeometry(r, thick, 8, 56), this.trim), this.mesh(new THREE.TorusGeometry(r * 0.86, thick * 0.45, 6, 48), this.trim));
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * TAU, l = r * (i % 2 ? 0.28 : 0.52), c = this.mesh(new THREE.ConeGeometry(thick * 1.25, l, 4), this.trim, Math.cos(a) * (r + l / 2), Math.sin(a) * (r + l / 2), 0); c.rotation.z = a - Math.PI / 2; c.scale.z = 0.6; g.add(c);
    }
    this.spin.push({ o: this.put(g, at), k, z: true });
  }
  /** 해를 도는 혼천의 고리 */
  private orbit(r: number, y: number, thick: number, tilt: number, at: number, k: number): void {
    const g = this.group(0, y, 0); const t = this.mesh(new THREE.TorusGeometry(r, thick, 8, 52), this.trim); g.add(t);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; g.add(this.mesh(new THREE.OctahedronGeometry(thick * 2.1), this.glow, Math.cos(a) * r, Math.sin(a) * r, 0)); }
    const o = this.put(g, at); o.rotation.x = tilt; this.spin.push({ o, k });
  }
  /** 총안을 낸 성벽과 모서리 탑 (dir: 길 쪽) */
  private walls(dir: number, spike: boolean): void {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI / 2 + (i / 8) * Math.PI, x = Math.cos(a) * 11.9 * dir, z = Math.sin(a) * 11.9, g = this.group(x, 0, z, -Math.atan2(z, x) + Math.PI / 2);
      g.add(this.mesh(box(4.7, 0.7, 1.7), this.dark, 0, 0.35, 0), this.mesh(box(4.5, 2.6, 1), this.stone, 0, 1.9, 0), this.mesh(box(4.7, 0.3, 1.35), this.trim, 0, 3.2, 0));
      for (const k of [-1.55, 0, 1.55]) g.add(this.mesh(windowShape(0.34, 1.15), this.glow, k, 1.25, 0.46), this.mesh(windowShape(0.34, 1.15).rotateY(Math.PI), this.glow, k, 1.25, -0.46));
      if (spike) for (const k of [-1.7, -0.6, 0.6, 1.7]) { const c = this.mesh(rib([[0, 0, 0.55, 0.45], [0.05, 1, 0.42, 0.34], [-0.35, 2.3, 0.02, 0.02]], 6), this.dark, k, 3.2, 0); c.rotation.y = Math.PI / 2; g.add(c); }
      else for (const k of [-1.75, -0.6, 0.6, 1.75]) g.add(this.mesh(box(0.72, 0.75, 1.05), this.stone, k, 3.7, 0), this.mesh(box(0.8, 0.14, 1.15), this.trim, k, 4.1, 0));
      g.add(this.mesh(box(0.6, 3.6, 1.5), this.stone, 2.3, 1.8, 0));
      this.put(g, i % 2 ? 1 : i % 4 === 2 ? 2 : 3);
    }
    for (const s of [-1, 1]) {
      const g = this.group(5.2 * dir, 0, s * 11), n = spike ? 6 : 24;
      g.add(this.mesh(lathe([[0, 0], [2, 0], [2, 0.5], [1.7, 0.75], [1.45, 1.2], [1.3, 5.2], [1.65, 5.6], [1.9, 5.7], [1.9, 6.2], [1.5, 6.25], [0, 6.25]], n), this.stone));
      g.add(this.mesh(lathe([[1.93, 5.7], [2, 5.8], [2, 6.05], [1.93, 6.15]], n), this.trim));
      if (spike) { g.add(this.mesh(lathe([[1.5, 6.2], [1.1, 7], [0.55, 8.6], [0, 11]], 6), this.dark)); for (let i = 0; i < 3; i++) { const c = this.mesh(rib([[1.4, 5.4, 0.5, 0.4], [2.1, 6.6, 0.4, 0.3], [1.5, 8.8, 0.02, 0.02]], 8), this.dark); const h = this.group(0, 0, 0, (i / 3) * TAU + 0.5); h.add(c); g.add(h); } }
      else { g.add(this.mesh(lathe([[1.35, 6.2], [1.35, 7.1], [1.6, 7.2], [1.5, 7.9], [0.95, 8.7], [0.25, 9.3], [0.12, 10], [0, 10.6]], 24), this.trim)); for (let i = 0; i < 8; i++) { const h = this.group(0, 6.3, 0, (i / 8) * TAU); h.add(this.mesh(windowShape(0.4, 0.75, 0.1), this.glow, 0, 0, 1.3)); g.add(h); } }
      for (const a of [0, 1, 2, 3]) { const h = this.group(0, 2.2, 0, a * Math.PI / 2 + 0.4); h.add(this.mesh(windowShape(0.42, 1.9, 0.2), this.glow, 0, 0, 1.24)); g.add(h); }
      this.put(g, s < 0 ? 1 : 2);
      this.hang(1.5, 3.4, 5.2 * dir + dir * 1.75, 5.3, s * 11 + 0.9, 0.35 * dir, s < 0 ? 1 : 2);
    }
  }

  /** 데이브레이크: 흰 대리석 단 위, 꽃잎처럼 벌어진 갈비들이 떠오르는 해를 받든다 */
  private dawn(): void {
    const g = this.group();
    g.add(this.mesh(lathe([[0, 0], [10.7, 0], [10.7, 0.3], [10.4, 0.4], [10.4, 0.8], [10.6, 0.92], [10.6, 1.05], [8.4, 1.05], [8.4, 1.9], [8.6, 2], [8.6, 2.15], [6.5, 2.15], [6.5, 2.9], [6.7, 3], [6.7, 3.15], [0, 3.15]], 56), this.stone));
    for (const [r, y] of [[10.62, 0.98], [8.62, 2.08], [6.72, 3.08]]) g.add(this.mesh(new THREE.TorusGeometry(r, 0.07, 6, 56).rotateX(Math.PI / 2), this.trim, 0, y, 0));
    g.add(this.inlay(9.5, 1.07, 56), this.inlay(7.55, 2.17, 56));
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, t = this.mesh(new THREE.PlaneGeometry(0.9, 0.09).rotateX(-Math.PI / 2), this.glow, Math.cos(a) * 9.9, 1.075, Math.sin(a) * 9.9); t.rotation.y = -a; g.add(t); }
    for (const [ry, r] of [[0, 1], [-Math.PI / 2, 1]] as const) { // 길 쪽과 앞쪽 계단
      const st = this.group(0, 0, 0, ry); for (let i = 0; i < 7; i++) st.add(this.mesh(box(0.75, 0.32, 4.4 * r, 0.04), this.dark, 11.6 - i * 0.62, 0.16 + i * 0.42, 0)); for (const s of [-1, 1]) { st.add(this.mesh(box(4.8, 0.9, 0.5), this.stone, 9.7, 1.2, s * 2.5)); st.add(this.mesh(lathe([[0.4, 0], [0.4, 0.3], [0.25, 0.4], [0.25, 1.5], [0.5, 1.8], [0.5, 2], [0, 2]], 16), this.trim, 11.8, 0, s * 2.5), this.mesh(new THREE.IcosahedronGeometry(0.36, 2), this.glow, 11.8, 2.3, s * 2.5)); } g.add(st);
    }
    this.put(g, 5); this.walls(1, false);
    // 열두 기둥 회랑: 셋씩 네 토막
    for (let q = 0; q < 4; q++) {
      const c = this.group(0, 2.15, 0), a0 = q * TAU / 4 + TAU / 8;
      for (let i = 0; i < 3; i++) {
        const a = a0 + ((i + 0.5) / 3) * TAU / 4, x = Math.cos(a) * 7.7, z = Math.sin(a) * 7.7;
        c.add(this.mesh(lathe([[0.5, 0], [0.5, 0.2], [0.34, 0.35], [0.3, 0.5], [0.25, 3.3], [0.32, 3.45], [0.5, 3.6], [0.5, 3.75]], 14), this.stone, x, 0, z), this.mesh(lathe([[0.33, 3.35], [0.4, 3.45], [0.33, 3.52]], 14), this.trim, x, 0, z));
      }
      const f = Math.PI / 2 - a0 - TAU / 4;
      c.add(this.mesh(lathe([[7.2, 3.75], [8.25, 3.75], [8.25, 4.15], [8.45, 4.3], [8.45, 4.5], [7.05, 4.5], [7.2, 3.75]], 14, f, TAU / 4), this.stone), this.mesh(lathe([[8.28, 3.86], [8.36, 3.92], [8.36, 4.04], [8.28, 4.1]], 14, f, TAU / 4), this.trim));
      this.put(c, [1, 2, 3, 2][q]);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + TAU / 16, h = i % 2 ? 0.82 : 1, r = this.group(Math.cos(a) * 3.4, 3.1, Math.sin(a) * 3.4, -a);
      const w = (k: number, d: number, o: number): Array<[number, number, number, number]> => [[1.5 + o, 0, 1.7 * k, d], [2.4 + o, 2.6 * h, 1.5 * k, d * 0.95], [2.1 + o, 6 * h, 1.15 * k, d * 0.8], [0.5 + o, 9.2 * h, 0.8 * k, d * 0.6], [0.1 + o, 11.2 * h, 0.5 * k, d * 0.45], [0.9 + o, 13 * h, 0.03, 0.03]];
      r.add(this.mesh(rib(w(1, 0.95, 0)), this.stone), this.mesh(rib(w(0.26, 0.5, 0.52)), this.trim)); // 등줄기의 금
      r.add(this.mesh(windowShape(0.34, 2.4 * h, 0.3).rotateY(Math.PI / 2), this.glow, 3.02, 1.7 * h, 0));
      this.put(r, [1, 3, 2, 4, 1, 3, 2, 4][i]);
    }
    const t = this.group(0, 3.1, 0);
    t.add(this.mesh(lathe([[3, 0], [3, 0.5], [2.6, 0.8], [2.3, 4.6], [2.6, 5], [2.6, 5.4], [2, 5.5], [0, 5.5]], 32), this.stone), this.mesh(lathe([[2.62, 5], [2.75, 5.1], [2.75, 5.3], [2.62, 5.4]], 32), this.trim));
    for (let i = 0; i < 10; i++) { const w = this.group(0, 1.3, 0, (i / 10) * TAU); w.add(this.mesh(windowShape(0.7, 2.7, 0.3), this.glow, 0, 0, 2.28), this.mesh(windowShape(1, 3.05, 0.2), this.trim, 0, -0.12, 2.2)); t.add(w); }
    this.put(t, 4);
    const spire = this.group(0, 8.5, 0);
    spire.add(this.mesh(lathe([[1.9, 0], [1.5, 0.5], [1.15, 1.8], [1.1, 2.6], [1.7, 3.3], [2.3, 4.1], [2.5, 4.6], [2.2, 4.6], [1.5, 3.9], [0, 3.6]], 32), this.trim));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; const c = this.group(0, 0, 0, a); c.add(this.mesh(rib([[2.2, 4.2, 0.35, 0.5], [2.7, 5, 0.3, 0.35], [2.5, 6, 0.02, 0.02]], 8), this.trim)); spire.add(c); }
    this.put(spire, 3);
    this.sun(1.75, 14.6);
    this.halo(3.9, 14.6, 20, 0.17, 2, 0.12); this.orbit(2.9, 14.6, 0.13, 0.9, 3, -0.8); this.orbit(3.3, 14.6, 0.11, -0.5, 2, 0.55);
  }

  /** 나이트폴: 검은 발톱 여섯이 저무는 해를 움켜쥔 쇳물 화로 */
  private dusk(): void {
    const g = this.group();
    g.add(this.mesh(lathe([[0, 0], [11, 0], [11, 0.5], [10.4, 0.9], [10.4, 1.1], [8.8, 1.1], [8.2, 2.1], [8.2, 2.3], [6.8, 2.3], [6.2, 3.3], [0, 3.3]], 6), this.stone));
    for (const [r, y] of [[10.45, 1.1], [8.25, 2.3]]) g.add(this.mesh(new THREE.TorusGeometry(r, 0.13, 4, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 6), this.dark, 0, y, 0));
    for (let i = 0; i < 6; i++) { // 단을 타고 흐르는 쇳물
      const c = this.group(0, 0, 0, (i / 6) * TAU); c.add(this.mesh(new THREE.PlaneGeometry(1.7, 0.5).rotateX(-Math.PI / 2), this.glow, 8, 1.13, 0), this.mesh(new THREE.PlaneGeometry(1.2, 0.36).rotateX(-Math.PI / 2), this.glow, 6.4, 2.33, 0));
      for (const s of [-1, 1]) c.add(this.mesh(box(2.4, 0.35, 0.3), this.dark, 8.2, 1.2, s * 0.45)); g.add(c);
    }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + TAU / 12, c = this.group(Math.cos(a) * 9.7, 1.1, Math.sin(a) * 9.7, -a); c.add(this.mesh(rib([[0, 0, 0.9, 0.7], [0.5, 1.4, 0.7, 0.5], [0.1, 3.4, 0.03, 0.03]], 8), this.dark)); g.add(c); }
    this.put(g, 5); this.walls(-1, true);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, h = i % 2 ? 0.84 : 1.08, r = this.group(Math.cos(a) * 4, 2.2, Math.sin(a) * 4, -a);
      const w = (k: number, d: number, o: number): Array<[number, number, number, number]> => [[1.8 + o, 0, 2.5 * k, d], [3.3 + o, 3.2 * h, 2 * k, d * 0.95], [3.1 + o, 7 * h, 1.6 * k, d * 0.75], [1.2 + o, 10.6 * h, 1.05 * k, d * 0.55], [-1.2 + o, 12.9 * h, 0.55 * k, d * 0.35], [-2.9 + o, 13.4 * h, 0.03, 0.03]];
      r.add(this.mesh(rib(w(1, 1.6, 0), 26), this.dark), this.mesh(rib(w(0.24, 1.72, -0.42), 26), this.glow), this.mesh(rib(w(0.22, 1.9, 0.5), 26), this.trim));
      for (const [y, x, l] of [[2.6, 4.1, 1.7], [5.4, 4.2, 1.5], [8.2, 3.2, 1.2]]) { const c = this.mesh(rib([[0, 0, 0.8, 0.6], [l * 0.5, l * 0.35, 0.5, 0.4], [l, l * 1.1, 0.02, 0.02]], 8), this.dark, x, y * h, 0); r.add(c); }
      for (const y of [1.6, 4.4]) r.add(this.mesh(box(2.6, 0.32, 1.95), this.trim, 2.5 + y * 0.18, y * h, 0));
      this.put(r, [2, 1, 3, 4, 2, 3][i]);
    }
    const f = this.group(0, 3.2, 0);
    f.add(this.mesh(lathe([[2.4, 0], [2.6, 0.5], [3.6, 1.4], [4.5, 1.8], [4.6, 2.3], [4.1, 2.3], [3.4, 1.7], [0, 1.6]], 12), this.dark), this.mesh(new THREE.CircleGeometry(4, 12).rotateX(-Math.PI / 2), this.glow, 0, 1.85, 0));
    for (let i = 0; i < 12; i++) { const c = this.group(0, 0, 0, (i / 12) * TAU); c.add(this.mesh(rib([[4.4, 2, 0.4, 0.5], [4.9, 2.7, 0.3, 0.3], [4.5, 3.5, 0.02, 0.02]], 6), this.trim)); f.add(c); }
    this.put(f, 4);
    this.sun(2.9, 8.2);
    for (const [tilt, k, at] of [[0.25, 0.3, 2], [1.25, -0.42, 3], [-0.7, 0.5, 2]]) { // 해를 가둔 우리
      const c = this.group(0, 8.2, 0); c.add(this.mesh(new THREE.TorusGeometry(3.3, 0.26, 5, 40), this.dark));
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, q = this.mesh(new THREE.ConeGeometry(0.26, 1.1, 4), this.dark, Math.cos(a) * 3.9, Math.sin(a) * 3.9, 0); q.rotation.z = a - Math.PI / 2; c.add(q); }
      const o = this.put(c, at); o.rotation.x = tilt; this.spin.push({ o, k });
    }
    const crown = this.group(0, 15, 0);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, c = this.mesh(new THREE.OctahedronGeometry(0.42), i % 2 ? this.glow : this.dark, Math.cos(a) * 2.6, Math.sin(i * 2) * 0.7, Math.sin(a) * 2.6); c.scale.y = 2.4; crown.add(c); }
    this.spin.push({ o: this.put(crown, 2), k: 0.35 });
  }

  /** 아군 포탑: 대리석 망루 위에 해무리를 두른 작은 해 */
  private dawnTower(): void {
    const g = this.group();
    g.add(this.mesh(lathe([[0, 0], [3.3, 0], [3.3, 0.25], [3.05, 0.4], [3.05, 0.6], [2.5, 0.6], [2.5, 1.05], [2.6, 1.15], [2.6, 1.25], [0, 1.25]], 36), this.stone), this.mesh(new THREE.TorusGeometry(2.62, 0.05, 6, 36).rotateX(Math.PI / 2), this.trim, 0, 1.2, 0), this.inlay(2.78, 0.62, 36, 0.09));
    this.put(g, 5);
    const b = this.group(0, 1.2, 0);
    b.add(this.mesh(lathe([[1.75, 0], [1.75, 0.3], [1.45, 0.55], [1.15, 3.1], [1.35, 3.35], [1.35, 3.6], [0, 3.6]], 8), this.stone), this.mesh(lathe([[1.38, 3.35], [1.48, 3.42], [1.48, 3.54], [1.38, 3.6]], 8), this.trim));
    for (let i = 0; i < 4; i++) { const w = this.group(0, 0.85, 0, i * Math.PI / 2 + Math.PI / 8); w.add(this.mesh(windowShape(0.44, 1.85, 0.2), this.glow, 0, 0, 1.12), this.mesh(windowShape(0.66, 2.1, 0.14), this.trim, 0, -0.1, 1.1)); b.add(w); }
    this.put(b, 4);
    const n = this.group(0, 4.8, 0);
    n.add(this.mesh(lathe([[1.05, 0], [0.8, 0.4], [0.7, 1.6], [0, 1.6]], 8), this.stone), this.mesh(lathe([[0.72, 1.45], [0.85, 1.7], [1.25, 2.3], [1.4, 2.8], [1.2, 2.8], [0.8, 2.3], [0, 2.2]], 24), this.trim));
    for (let i = 0; i < 6; i++) { const c = this.group(0, 0, 0, (i / 6) * TAU); c.add(this.mesh(rib([[1.2, 2.5, 0.2, 0.3], [1.55, 3.1, 0.18, 0.22], [1.4, 3.8, 0.02, 0.02]], 6), this.trim)); n.add(c); }
    this.put(n, 3);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + TAU / 8, r = this.group(Math.cos(a) * 1.5, 1.1, Math.sin(a) * 1.5, -a);
      const w = (k: number, d: number, o: number): Array<[number, number, number, number]> => [[0.6 + o, 0, 0.8 * k, d], [0.85 + o, 1.5, 0.66 * k, d * 0.9], [0.45 + o, 3.7, 0.5 * k, d * 0.7], [-0.15 + o, 5.2, 0.34 * k, d * 0.5], [0.25 + o, 6.9, 0.02, 0.02]];
      r.add(this.mesh(rib(w(1, 0.5, 0), 14), this.stone), this.mesh(rib(w(0.3, 0.28, 0.24), 14), this.trim)); this.put(r, [1, 2, 1, 3][i]);
    }
    if (this.gate) for (const s of [-1, 1]) { // 본진 포탑: 양옆 날개벽과 깃발
      const w = this.group(0, 0.5, s * 3.1); w.add(this.mesh(lathe([[0.75, 0], [0.75, 0.3], [0.5, 0.5], [0.42, 3.2], [0.65, 3.5], [0.65, 3.8], [0, 3.8]], 16), this.stone), this.mesh(lathe([[0.6, 3.75], [0.6, 4.1], [0.35, 4.6], [0, 5.3]], 16), this.trim), this.mesh(new THREE.IcosahedronGeometry(0.2, 1), this.glow, 0, 5.4, 0)); this.put(w, s < 0 ? 1 : 2);
      this.hang(0.85, 2, 0.3, 3.8, s * 3.1 + 0.62, 0.15, s < 0 ? 1 : 2);
    }
    this.sun(0.92, 8.8); this.halo(1.75, 8.8, 16, 0.09, 2, 0.2); this.orbit(1.4, 8.8, 0.07, 0.8, 3, 0.9);
    if (this.gate) this.orbit(2.5, 8.8, 0.08, -0.35, 1, -0.5);
  }
  /** 적 포탑: 비틀린 쇠기둥과 불씨를 움켜쥔 세 발톱 */
  private duskTower(): void {
    const g = this.group();
    g.add(this.mesh(lathe([[0, 0], [3.4, 0], [3.4, 0.3], [2.9, 0.65], [2.5, 0.65], [2.2, 1.25], [0, 1.25]], 6), this.stone), this.inlay(2.72, 0.68, 6, 0.08));
    for (let i = 0; i < 6; i++) { const c = this.group(0, 0.4, 0, (i / 6) * TAU); c.add(this.mesh(rib([[2.9, 0, 0.45, 0.4], [3.3, 0.7, 0.35, 0.3], [3.1, 1.7, 0.02, 0.02]], 6), this.dark)); g.add(c); }
    this.put(g, 5);
    const b = this.group(0, 1.2, 0);
    for (let i = 0; i < 5; i++) { const r = 1.5 - i * 0.14, c = this.group(0, i * 0.72, 0, i * 0.32); c.add(this.mesh(lathe([[r * 0.86, 0], [r, 0.14], [r * 0.94, 0.62], [r * 0.8, 0.74], [0, 0.74]], 6), i % 2 ? this.stone : this.dark)); if (i % 2) c.add(this.mesh(lathe([[r * 0.98, 0.3], [r * 1.02, 0.36], [r * 0.98, 0.42]], 6), this.glow)); b.add(c); }
    this.put(b, 4);
    const n = this.group(0, 4.8, 0);
    n.add(this.mesh(lathe([[0.9, 0], [0.62, 0.6], [0.55, 1.5], [1.1, 2.3], [1.35, 2.7], [1.05, 2.7], [0.6, 2.2], [0, 2.1]], 6), this.dark), this.mesh(new THREE.CircleGeometry(0.95, 6).rotateX(-Math.PI / 2), this.glow, 0, 2.45, 0)); this.put(n, 3);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + TAU / 12, r = this.group(Math.cos(a) * 1.5, 0.9, Math.sin(a) * 1.5, -a);
      const w = (k: number, d: number, o: number): Array<[number, number, number, number]> => [[0.7 + o, 0, 1.1 * k, d], [1.3 + o, 2, 0.85 * k, d * 0.95], [1.35 + o, 5, 0.7 * k, d * 0.75], [0.7 + o, 8, 0.5 * k, d * 0.5], [-0.6 + o, 9.9, 0.03, 0.03]];
      r.add(this.mesh(rib(w(1, 0.75, 0), 18), this.dark), this.mesh(rib(w(0.24, 0.82, -0.2), 18), this.glow), this.mesh(rib(w(0.24, 0.9, 0.24), 18), this.trim));
      for (const [y, x] of [[2, 1.65], [4.6, 1.65]]) r.add(this.mesh(rib([[0, 0, 0.4, 0.32], [0.45, 0.3, 0.28, 0.22], [0.85, 1, 0.02, 0.02]], 6), this.dark, x, y, 0));
      this.put(r, [1, 2, 3][i]);
    }
    if (this.gate) for (const s of [-1, 1]) {
      const w = this.group(0, 0.4, s * 3.2); w.add(this.mesh(lathe([[0.8, 0], [0.6, 0.5], [0.5, 3], [0.75, 3.4], [0.75, 3.7], [0.35, 4.6], [0, 6.2]], 6), this.dark), this.mesh(lathe([[0.77, 3.45], [0.83, 3.5], [0.83, 3.6], [0.77, 3.65]], 6), this.glow)); this.put(w, s < 0 ? 1 : 2);
      this.hang(0.85, 2.1, -0.3, 3.8, s * 3.2 + 0.68, -0.15, s < 0 ? 1 : 2);
    }
    this.sun(1.05, 8.8);
    const ring = this.group(0, 8.8, 0); ring.add(this.mesh(new THREE.TorusGeometry(1.3, 0.1, 5, 28).rotateX(1.2), this.dark), this.mesh(new THREE.TorusGeometry(1.3, 0.1, 5, 28).rotateX(-0.5), this.dark));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, c = this.mesh(new THREE.OctahedronGeometry(0.24), i % 2 ? this.glow : this.dark, Math.cos(a) * 2, 0, Math.sin(a) * 2); c.scale.y = 2; ring.add(c); }
    this.spin.push({ o: this.put(ring, 2), k: -0.6 });
  }
  private sun(r: number, y: number): void {
    const m = new THREE.MeshStandardMaterial({ color: 0x120804, emissive: this.base, emissiveIntensity: 2, roughness: 0.6 }); m.userData.lit = true;
    // 이글거리는 겉면: 밝은 쌀알 무늬가 흐르고, 가장자리로 갈수록 붉게 가라앉는다
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uWind = wind;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSun = normalize(position);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSun; uniform float uWind;\n${NOISE}`)
        .replace('#include <emissivemap_fragment>', `float gr = sn(vSun * 3.4 + vec3(0.0, uWind * 0.35, uWind * 0.2)) * 0.6 + sn(vSun * 8.0 - vec3(uWind * 0.5)) * 0.4;
        float edge = pow(clamp(dot(normalize(vViewPosition), normalize(vNormal)), 0.0, 1.0), 0.7);
        totalEmissiveRadiance *= (0.35 + 1.5 * smoothstep(0.3, 0.75, gr)) * (0.45 + 0.75 * edge); totalEmissiveRadiance += vec3(1.0, 0.86, 0.6) * smoothstep(0.62, 0.86, gr) * edge * 1.1;`);
    };
    this.orb = this.mesh(new THREE.IcosahedronGeometry(r, 5), m, 0, y, 0); this.orb.castShadow = false; this.orbY = y; this.body.add(this.orb);
  }
  /** 무너진 뒤 바닥에 쌓이는 돌무더기와 달아오른 금 */
  private rubble(): void {
    if (this.kind === 'tower') { this.litter(); return; }
    const n = [0, 9, 12, 12, 22];
    for (let s = 1; s <= 4; s++) {
      const g = new THREE.Group();
      for (let i = 0; i < n[s]; i++) {
        const a = this.rnd() * TAU, d = s === 4 ? this.rnd() * 7 : 6.5 + this.rnd() * 5.5, k = 0.5 + this.rnd() * (s === 4 ? 2 : 1.2);
        const o = this.mesh(new THREE.DodecahedronGeometry(k, 0), i % 3 ? this.stone : this.dark, Math.cos(a) * d, k * 0.3 + (d < 6 ? 2.2 : d < 8 ? 1.1 : 0.4), Math.sin(a) * d);
        o.rotation.set(this.rnd() * 6, this.rnd() * 6, 0); o.scale.y = 0.6; g.add(o);
      }
      for (let i = 0; i < 4 + s; i++) { // 받침을 가르는 금
        const a = this.rnd() * TAU, c = this.mesh(new THREE.BoxGeometry(3.4 + this.rnd() * 2.4, 0.08, 0.16 + s * 0.05), this.crack, Math.cos(a) * 7, 1.45, Math.sin(a) * 7); c.rotation.y = -a + (this.rnd() - 0.5); c.castShadow = false; g.add(c);
      }
      this.reveal(fuse(g, 0.2, 0.2), s);
    }
  }

  /** 포탑 잔해: 무너진 뒤에는 그 위를 지나다니므로 낮게 흩는다 */
  private litter(): void {
    for (let s = 1; s <= 4; s++) {
      const g = new THREE.Group();
      for (let i = 0; i < (s === 4 ? 12 : 4); i++) {
        const a = this.rnd() * TAU, d = s === 4 ? this.rnd() * 3 : 2.7 + this.rnd() * 1.4, k = 0.28 + this.rnd() * 0.42;
        const o = this.mesh(new THREE.DodecahedronGeometry(k, 0), i % 3 ? this.stone : this.dark, Math.cos(a) * d, k * 0.3 + (d < 2.2 ? 1.2 : d < 3 ? 0.6 : 0), Math.sin(a) * d);
        o.rotation.set(this.rnd() * 6, this.rnd() * 6, 0); o.scale.y = 0.6; g.add(o);
      }
      for (let i = 0; i < 2 + s; i++) { const a = this.rnd() * TAU, c = this.mesh(new THREE.BoxGeometry(1.1, 0.06, 0.12), this.crack, Math.cos(a) * 1.55, 1.32, Math.sin(a) * 1.55); c.rotation.y = -a; c.castShadow = false; g.add(c); }
      this.reveal(fuse(g, 0.2, 0.2), s);
    }
  }

  private sync(): void {
    for (const s of this.shown) s.o.visible = this.stage >= s.from && this.stage < s.to;
    for (const { m, ends } of this.whole) { m.geometry.setDrawRange(0, ends[this.stage]); m.visible = ends[this.stage] > 0; }
    for (const [o, at] of this.calm) if (at > this.stage) o.visible = false; else { this.calm.delete(o); o.visible = true; }
  }

  /** 맞았을 때 번쩍 */
  hit(): void { this.flash = 1; }
  /** 불덩이를 쏘는 순간: 해가 확 밝아지며 오므라들었다 부푼다 */
  fire(): void { this.flash = 1.6; this.kick = 1; }
  private kick = 0;

  /** r: 남은 체력 비율의 단계, quick: 무너지는 움직임 없이 바로 그 모습으로 */
  /** 오래전에 이 단계가 된 모습으로: 부서진 조각이 다 가라앉을 때까지 연기 없이 넘긴다 */
  age(stage: number): void { for (let i = 0; i < 480 && stage > 0; i++) this.update(stage, 1 / 30, i / 30, null); this.smokeAt = 0; }
  update(stage: number, dt: number, time: number, puff: Puff | null): void {
    const small = this.kind === 'tower' ? 0.45 * this.size : 1; wind.value = time;
    if (puff && this.size !== 1) { const f = puff, k = this.size; puff = (a, x, y, z, w) => f(a, x * k, y * k, z * k, w); }
    if (stage > this.stage) {
      for (const p of this.pieces) if (p.at > this.stage && p.at <= stage) {
        const { x, z } = p.o.position, l = Math.hypot(x, z) || 1, out = l > 1 ? 1 : 0, a = this.rnd() * TAU;
        p.t = this.rnd() * 0.5;
        p.v.set(out ? x / l * (1.5 + this.rnd() * 2) : Math.cos(a) * 2.4, 0.5 + this.rnd(), out ? z / l * (1.5 + this.rnd() * 2) : Math.sin(a) * 2.4);
        p.w.set((this.rnd() - 0.5) * 1.6, (this.rnd() - 0.5) * 0.8, (this.rnd() - 0.5) * 1.6);
        this.spin = this.spin.filter((s) => s.o !== p.o);
        if (puff) for (let i = 0; i < 5; i++) puff('smoke', x + (this.rnd() - 0.5) * 3, 1 + this.rnd() * 5, z + (this.rnd() - 0.5) * 3, 1.5 * small);
      }
      if (puff) for (let i = 0; i < 14; i++) { const a = this.rnd() * TAU; puff(i % 2 ? 'fire' : 'spark', Math.cos(a) * 5 * small, 1 + this.rnd() * 7, Math.sin(a) * 5 * small, (stage === 4 ? 2.4 : 1.4) * small); }
      this.stage = stage; this.sync(); this.flash = 1.6;
      // 그을음: 단계가 갈수록 돌빛이 어두워진다
      this.stone.color.multiplyScalar(stage === 4 ? 0.45 : 0.84); this.dark.color.multiplyScalar(stage === 4 ? 0.5 : 0.9);
      if (stage === 4) { this.glow.emissiveIntensity = 0; this.glow.color.setHex(0x1c1a1a); this.crack.emissiveIntensity = 1.4; }
    }
    // 쓰러지는 조각
    for (const p of this.pieces) {
      if (p.t < 0) continue;
      if (p.t < 90) {
        if (p.t < 0.5) { p.t += dt; p.o.rotation.z += Math.sin(time * 60) * 0.006; continue; }
        p.t += dt; p.v.y -= 15 * dt;
        p.o.position.addScaledVector(p.v, dt); p.o.rotation.x += p.w.x * dt; p.o.rotation.y += p.w.y * dt; p.o.rotation.z += p.w.z * dt;
        if (p.o.position.y < -0.6 || p.t > 3) { p.t = 100; if (puff) for (let i = 0; i < 3; i++) puff('smoke', p.o.position.x, 0.8, p.o.position.z, 1.8 * small); }
      } else if (p.t < 106) { p.t += dt; p.o.position.y -= dt * 2.2; if (p.t >= 104) { p.t = 200; p.o.visible = false; } }
    }
    for (const s of this.spin) s.o.rotation[s.z ? 'z' : 'y'] += s.k * dt;
    // 해: 온전할 때는 고르게 숨 쉬고, 드러나면 가까이 내려와 가쁘게 뛴다
    this.flash = Math.max(0, this.flash - dt * 4);
    const m = this.orb.material as THREE.MeshStandardMaterial, bare = this.stage === 3;
    const y = this.stage < 3 ? this.orbY : this.kind === 'tower' ? 5.8 : this.side === 'player' ? 9.6 : 6.6;
    this.orb.position.y += ((this.stage === 4 ? 1.2 : y + Math.sin(time * 1.3) * 0.18) - this.orb.position.y) * Math.min(1, dt * 2.6);
    const beat = bare ? 0.5 + 0.5 * Math.sin(time * 9) : 0.5 + 0.5 * Math.sin(time * 1.8);
    this.orb.scale.setScalar(this.stage === 4 ? Math.max(0.001, this.orb.scale.x - dt * 1.2) : (bare && this.side === 'player' && this.kind === 'base' ? 1.25 : 1) + beat * (bare ? 0.12 : 0.03));
    this.kick = Math.max(0, this.kick - dt * 3); if (this.stage < 4) this.orb.scale.multiplyScalar(1 - 0.45 * this.kick * this.kick + 0.18 * Math.sin(this.kick * Math.PI));
    m.emissive.copy(this.base).lerp(this.hot, bare ? beat * 0.7 : 0.1); m.emissiveIntensity = (bare ? 2.2 + beat * 2 : 1.9) + this.flash * 1.8;
    this.light.position.y = this.orb.position.y; this.light.intensity = this.stage === 4 ? 0 : 80 + beat * (bare ? 260 : 50) + this.flash * 200;
    // 2단계부터 연기, 3단계부터 불길
    if (puff && this.stage > 0 && time > this.smokeAt) {
      this.smokeAt = time + [0, 0.42, 0.2, 0.12, 0.25][this.stage];
      const a = this.rnd() * TAU, d = (3 + this.rnd() * 5) * small;
      puff('smoke', Math.cos(a) * d, 2, Math.sin(a) * d, 1.3 * small);
      if (this.stage >= 2 && this.rnd() < 0.8) puff('fire', Math.cos(a) * d, 1.8, Math.sin(a) * d, (this.stage === 3 ? 1.5 : 1) * small);
      if (bare) puff('spark', 0, this.orb.position.y, 0, 1.2 * small);
    }
  }
  dispose(): void { this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); }
}
