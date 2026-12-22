/**
 * 본진 모형(아군 「데이브레이크」, 적 「나이트폴」)과 그 둘을 닮은 포탑 모형.
 * 조각마다 "몇 단계에서 무너지는지"를 달아 두고, 체력이 줄면 그 조각이 실제로 쓰러진다.
 * 단계: 0 온전 · 1 외벽 무너짐 · 2 탑 꺾임 · 3 핵 드러남 · 4 잔해
 */
import * as THREE from 'three';
import type { Side } from '../engine/types';

/** 그림 쪽에서 피워 달라고 부탁하는 연기·불꽃 (모형 기준 좌표) */
export type Puff = (kind: 'smoke' | 'fire' | 'spark', x: number, y: number, z: number, size: number) => void;
interface Piece { o: THREE.Object3D; at: number; t: number; v: THREE.Vector3; w: THREE.Vector3; ground: number }

const TAU = Math.PI * 2;
/** 단계별 꼭대기 높이 (체력 막대 자리) */
const TOPS = { base: [22, 22, 20, 14, 6], tower: [12.5, 12.5, 11, 8.5, 3] };

export class Citadel {
  readonly root = new THREE.Group();
  stage = 0;
  private pieces: Piece[] = [];
  /** 그 단계부터 나타나는 것 (잔해·드러난 속) */
  private shown: Array<{ o: THREE.Object3D; from: number; to: number }> = [];
  private spin: Array<{ o: THREE.Object3D; k: number }> = [];
  private orb!: THREE.Mesh; private orbY = 0; private light: THREE.PointLight;
  private glow: THREE.MeshStandardMaterial; private crack: THREE.MeshStandardMaterial;
  private smokeAt = 0; private hot: THREE.Color; private base: THREE.Color; private flash = 0; private seed = 7;
  private stone: THREE.MeshStandardMaterial; private dark: THREE.MeshStandardMaterial; private trim: THREE.MeshStandardMaterial;

  constructor(readonly side: Side, readonly kind: 'base' | 'tower' = 'base') {
    const blue = side === 'player', hue = blue ? 0x5cc4ff : 0xff5a26;
    this.base = new THREE.Color(hue); this.hot = new THREE.Color(blue ? 0xffd9a0 : 0xffc060);
    this.stone = new THREE.MeshStandardMaterial({ color: blue ? 0xb9c2c9 : 0x4a3a38, roughness: 0.62, metalness: 0.25, flatShading: true });
    this.dark = new THREE.MeshStandardMaterial({ color: blue ? 0x46525f : 0x241c1e, roughness: 0.55, metalness: 0.45, flatShading: true });
    this.trim = new THREE.MeshStandardMaterial({ color: blue ? 0xd2a554 : 0x8c3b22, roughness: 0.32, metalness: 0.85 });
    this.glow = new THREE.MeshStandardMaterial({ color: hue, emissive: hue, emissiveIntensity: 2.6, roughness: 0.4 });
    this.crack = new THREE.MeshStandardMaterial({ color: 0x20140e, emissive: 0xff6a20, emissiveIntensity: 2.4, roughness: 0.7 });
    this.light = new THREE.PointLight(hue, 260, 60, 1.8); this.light.visible = kind === 'base'; // 포탑 넷까지 등을 달면 태블릿에 무겁다
    this.root.add(this.light);
    if (kind === 'tower') this.tower(blue); else if (blue) this.dawn(); else this.dusk();
    this.rubble();
    this.sync();
  }

  get top(): number { return TOPS[this.kind][this.stage]; }

  private rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = m !== this.glow; o.receiveShadow = true; return o;
  }
  /** at 단계에서 쓰러지는 조각 (5 = 끝까지 남음) */
  private put(o: THREE.Object3D, at: number): THREE.Object3D {
    this.root.add(o); if (at < 5) this.pieces.push({ o, at, t: -1, v: new THREE.Vector3(), w: new THREE.Vector3(), ground: 0.5 }); return o;
  }
  private reveal(o: THREE.Object3D, from: number, to = 9): void { this.root.add(o); this.shown.push({ o, from, to }); }
  /** 위로 갈수록 좁아지며 안으로 굽는 버팀 날개 */
  private fin(h: number, w: number, lean: number, d: number): THREE.BufferGeometry {
    const s = new THREE.Shape([[0, 0], [w, 0], [w * 0.92, h * 0.32], [w * 0.5 - lean * 0.45, h * 0.72], [-lean, h], [-lean - w * 0.14, h * 0.97], [-lean * 0.42, h * 0.62], [0, h * 0.3]].map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 });
    return g.translate(0, 0, -d / 2);
  }
  private plinth(n: number): void {
    const p = (r0: number, r1: number, h: number, y: number, m: THREE.Material) => this.put(this.mesh(new THREE.CylinderGeometry(r0, r1, h, n), m, 0, y + h / 2, 0), 5);
    p(9.4, 10, 0.55, 0, this.dark); p(7.6, 8.3, 0.9, 0.5, this.stone); p(5.6, 6.2, 1.1, 1.35, this.dark);
    for (const [r, y] of [[9.45, 0.58], [7.65, 1.42], [5.65, 2.48]]) { const t = this.mesh(new THREE.TorusGeometry(r, 0.1, 6, n).rotateX(Math.PI / 2).rotateY(Math.PI / 2), this.glow, 0, y, 0); this.put(t, 5); }
  }
  /** 뒤쪽을 두르는 성벽과 앞문 양옆 문루 (dir: 길 쪽) */
  private walls(dir: number, spike: boolean): void {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI / 2 + (i / 8) * Math.PI, x = Math.cos(a) * 11.4 * dir, z = Math.sin(a) * 11.4;
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -Math.atan2(z, x) + Math.PI / 2;
      g.add(this.mesh(new THREE.BoxGeometry(4.3, 2.6, 0.9), this.stone, 0, 1.3, 0), this.mesh(new THREE.BoxGeometry(4.4, 0.35, 1.2), this.dark, 0, 2.7, 0), this.mesh(new THREE.BoxGeometry(3, 0.14, 0.1), this.glow, 0, 1.7, -0.5), this.mesh(new THREE.BoxGeometry(3, 0.14, 0.1), this.glow, 0, 1.7, 0.5));
      if (spike) for (const k of [-1.4, 0, 1.4]) g.add(this.mesh(new THREE.ConeGeometry(0.3, 1.7, 4), this.dark, k, 3.6, 0));
      else for (const k of [-1.6, -0.55, 0.55, 1.6]) g.add(this.mesh(new THREE.BoxGeometry(0.6, 0.6, 1), this.stone, k, 3.1, 0));
      this.put(g, i % 2 ? 1 : i % 4 === 2 ? 2 : 3);
    }
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(5.6 * dir, 0, s * 10.4);
      g.add(this.mesh(new THREE.CylinderGeometry(1.25, 1.7, 5.4, 6), this.stone, 0, 2.7, 0), this.mesh(new THREE.CylinderGeometry(1.7, 1.35, 0.7, 6), this.dark, 0, 5.7, 0), this.mesh(new THREE.ConeGeometry(1.5, spike ? 3.8 : 2.2, spike ? 4 : 6), spike ? this.dark : this.trim, 0, spike ? 7.9 : 7.1, 0), this.mesh(new THREE.CylinderGeometry(1.32, 1.36, 0.35, 6), this.glow, 0, 4.4, 0));
      this.put(g, s < 0 ? 1 : 2);
    }
  }

  /** 데이브레이크: 흰 돌 탑이 떠오르는 해를 금빛 고리로 받든다 */
  private dawn(): void {
    this.plinth(12); this.walls(1, false);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + TAU / 16, g = new THREE.Group(), h = i % 2 ? 9.5 : 12.5;
      g.position.set(Math.cos(a) * 4.7, 1.3, Math.sin(a) * 4.7); g.rotation.y = -a;
      g.add(this.mesh(this.fin(h, 2.6, 2.1, 0.75), this.stone), this.mesh(this.fin(h * 0.9, 0.5, 2, 0.95), this.trim, -0.1, 0.4, 0));
      this.put(g, [1, 3, 2, 4, 1, 3, 2, 4][i]);
    }
    this.put(this.mesh(new THREE.CylinderGeometry(1.7, 2.7, 6, 8), this.stone, 0, 5.4, 0), 4);
    this.put(this.mesh(new THREE.CylinderGeometry(1.76, 1.86, 0.4, 8), this.glow, 0, 7.6, 0), 4);
    const spire = new THREE.Group(); spire.position.set(0, 8.3, 0);
    spire.add(this.mesh(new THREE.CylinderGeometry(1.1, 1.75, 4, 8), this.stone, 0, 2, 0), this.mesh(new THREE.CylinderGeometry(1.9, 1.1, 0.7, 8), this.trim, 0, 4.2, 0));
    this.put(spire, 3);
    this.sun(1.75, 14.6);
    for (const [r, k, x, at] of [[3.7, 0.5, 0.45, 2], [2.8, -0.8, -0.9, 3]]) {
      const g = new THREE.Group(); g.position.y = 14.6; const t = this.mesh(new THREE.TorusGeometry(r, 0.19, 6, 40), this.trim); g.add(t);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, c = this.mesh(new THREE.ConeGeometry(0.22, 0.9, 4), this.trim, Math.cos(a) * (r + 0.5), Math.sin(a) * (r + 0.5), 0); c.rotation.z = a - Math.PI / 2; g.add(c); }
      g.rotation.x = x; this.put(g, at); this.spin.push({ o: g, k });
    }
  }
  /** 나이트폴: 검은 뿔이 지는 해를 움켜쥔 쇳물 화로 */
  private dusk(): void {
    this.plinth(6); this.walls(-1, true);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, g = new THREE.Group(), h = i % 2 ? 12 : 16;
      g.position.set(Math.cos(a) * 5.2, 1.2, Math.sin(a) * 5.2); g.rotation.y = -a;
      g.add(this.mesh(this.fin(h, 2.5, 2.6, 1.3), this.dark), this.mesh(this.fin(h * 0.82, 0.55, 2.2, 1.5), this.trim, -0.12, 0.3, 0), this.mesh(new THREE.BoxGeometry(0.2, h * 0.34, 0.3), this.glow, 2.5, h * 0.2, 0));
      this.put(g, [2, 1, 3, 4, 2, 3][i]);
    }
    this.put(this.mesh(new THREE.CylinderGeometry(4.3, 2.8, 2.6, 6), this.stone, 0, 3.7, 0), 5);
    this.put(this.mesh(new THREE.TorusGeometry(4.2, 0.36, 6, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 2), this.trim, 0, 5.05, 0), 4);
    this.put(this.mesh(new THREE.CylinderGeometry(3.8, 3.8, 0.3, 6), this.glow, 0, 4.9, 0), 4);
    this.sun(3.1, 7.6);
    const crown = new THREE.Group(); crown.position.y = 7.6;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, c = this.mesh(new THREE.OctahedronGeometry(0.75), this.dark, Math.cos(a) * 5, 1.2, Math.sin(a) * 5); c.scale.y = 2.2; crown.add(c); }
    this.put(crown, 2); this.spin.push({ o: crown, k: 0.35 });
  }
  /** 포탑: 본진을 줄여 놓은 망루. 아군은 흰 돌기둥 위 금빛 고리, 적은 검은 발톱이 쥔 불씨 */
  private tower(blue: boolean): void {
    const n = blue ? 8 : 6;
    this.put(this.mesh(new THREE.CylinderGeometry(2.9, 3.2, 0.6, n), this.dark, 0, 0.3, 0), 5);
    this.put(this.mesh(new THREE.CylinderGeometry(2.1, 2.5, 0.7, n), this.stone, 0, 0.95, 0), 5);
    this.put(this.mesh(new THREE.TorusGeometry(2.92, 0.08, 6, n).rotateX(Math.PI / 2).rotateY(Math.PI / 2), this.glow, 0, 0.62, 0), 5);
    this.put(this.mesh(new THREE.CylinderGeometry(0.85, 1.35, 3.4, n), this.stone, 0, 3, 0), 4);
    this.put(this.mesh(new THREE.CylinderGeometry(0.93, 1, 0.25, n), this.glow, 0, 4.1, 0), 4);
    const neck = new THREE.Group(); neck.position.y = 4.7;
    neck.add(this.mesh(new THREE.CylinderGeometry(0.7, 0.85, 2.2, n), this.stone, 0, 1.1, 0), this.mesh(new THREE.CylinderGeometry(1.35, 0.7, 0.6, n), this.trim, 0, 2.4, 0));
    this.put(neck, 3);
    for (let i = 0; i < (blue ? 4 : 3); i++) {
      const a = (i / (blue ? 4 : 3)) * TAU + (blue ? TAU / 8 : TAU / 12), g = new THREE.Group(), h = blue ? 6 : 10.4;
      g.position.set(Math.cos(a) * 1.9, 0.6, Math.sin(a) * 1.9); g.rotation.y = -a;
      g.add(this.mesh(this.fin(h, 1.1, blue ? 0.9 : 0.75, 0.5), blue ? this.stone : this.dark), this.mesh(this.fin(h * 0.85, 0.25, blue ? 0.85 : 0.7, 0.62), this.trim, -0.06, 0.2, 0));
      this.put(g, blue ? [1, 2, 1, 3][i] : [1, 2, 3][i]);
    }
    this.sun(blue ? 0.95 : 1.15, 8.8);
    const ring = new THREE.Group(); ring.position.y = 8.8;
    if (blue) { ring.add(this.mesh(new THREE.TorusGeometry(1.7, 0.13, 6, 28), this.trim)); ring.rotation.x = 0.5; }
    else for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, c = this.mesh(new THREE.OctahedronGeometry(0.32), this.dark, Math.cos(a) * 2, 0, Math.sin(a) * 2); c.scale.y = 2; ring.add(c); }
    this.put(ring, 2); this.spin.push({ o: ring, k: blue ? 0.7 : -0.6 });
  }
  private sun(r: number, y: number): void {
    this.orb = this.mesh(new THREE.IcosahedronGeometry(r, 3), this.glow.clone(), 0, y, 0); this.orb.castShadow = false; this.orbY = y; this.root.add(this.orb);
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
      this.reveal(g, s);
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
      this.reveal(g, s);
    }
  }

  private sync(): void { for (const s of this.shown) s.o.visible = this.stage >= s.from && this.stage < s.to; }

  /** 맞았을 때 번쩍 */
  hit(): void { this.flash = 1; }
  /** 불덩이를 쏘는 순간: 해가 확 밝아지며 오므라들었다 부푼다 */
  fire(): void { this.flash = 1.6; this.kick = 1; }
  private kick = 0;

  /** r: 남은 체력 비율의 단계, quick: 무너지는 움직임 없이 바로 그 모습으로 */
  update(stage: number, dt: number, time: number, puff: Puff | null): void {
    const small = this.kind === 'tower' ? 0.45 : 1;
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
    for (const s of this.spin) s.o.rotation.y += s.k * dt;
    // 해: 온전할 때는 고르게 숨 쉬고, 드러나면 가까이 내려와 가쁘게 뛴다
    this.flash = Math.max(0, this.flash - dt * 4);
    const m = this.orb.material as THREE.MeshStandardMaterial, bare = this.stage === 3;
    const y = this.stage < 3 ? this.orbY : this.kind === 'tower' ? 5.8 : this.side === 'player' ? 9.6 : 6.6;
    this.orb.position.y += ((this.stage === 4 ? 1.2 : y + Math.sin(time * 1.3) * 0.18) - this.orb.position.y) * Math.min(1, dt * 2.6);
    const beat = bare ? 0.5 + 0.5 * Math.sin(time * 9) : 0.5 + 0.5 * Math.sin(time * 1.8);
    this.orb.scale.setScalar(this.stage === 4 ? Math.max(0.001, this.orb.scale.x - dt * 1.2) : (bare && this.side === 'player' && this.kind === 'base' ? 1.25 : 1) + beat * (bare ? 0.12 : 0.03));
    this.kick = Math.max(0, this.kick - dt * 3); if (this.stage < 4) this.orb.scale.multiplyScalar(1 - 0.45 * this.kick * this.kick + 0.18 * Math.sin(this.kick * Math.PI));
    m.emissive.copy(this.base).lerp(this.hot, bare ? beat * 0.7 : 0.1); m.emissiveIntensity = (bare ? 2.4 + beat * 2.6 : 2.6) + this.flash * 2;
    this.light.position.y = this.orb.position.y; this.light.intensity = this.stage === 4 ? 0 : 200 + beat * (bare ? 260 : 50) + this.flash * 200;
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
