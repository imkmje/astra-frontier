/** 영웅 고르는 화면의 입체 무대: 받침 위에 선 영웅을 돌려 보고, 스킬을 누르면 시범을 보인다 */
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { Actor } from './actor';
import { DESIGNS, suitOf } from './index';
import { loadRig, type Rig } from './rig';

/** 이웃한 두 자리에서 빛이 번지는 동그라미 */
function glowDisc(size: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d')!, r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.36)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, size, size); return new THREE.CanvasTexture(c);
}

export class Showcase {
  private re: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(24, 1, 0.1, 40); private rig: Rig | null = null; private actor: Actor | null = null; private raf = 0; private last = 0; private t = 10;
  private turn = 0.5; private spin = 0; private held = false; private cast: { id: string; at: number } | null = null; private want = ''; private gone = false; private tint = new THREE.Color(); private lit: Array<THREE.MeshBasicMaterial | THREE.PointsMaterial | THREE.SpriteMaterial> = []; private rimLight = new THREE.DirectionalLight(0xffffff, 3); private dust: THREE.Points; private ro: ResizeObserver;
  /** 처음으로 영웅이 섰을 때 */
  onReady: () => void = () => {};
  constructor(private cv: HTMLCanvasElement) {
    const re = this.re = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); re.toneMapping = THREE.ACESFilmicToneMapping; re.toneMappingExposure = 1.15; re.shadowMap.enabled = true; re.setPixelRatio(Math.min(2, devicePixelRatio));
    const S = this.scene, key = new THREE.DirectionalLight(0xffe9cf, 3.1); key.position.set(2.2, 4.2, 3.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 3.2, bottom: -0.6, near: 0.5, far: 10 }); key.shadow.normalBias = 0.012; S.add(key, this.rimLight); this.rimLight.position.set(-2.6, 2.6, -3.2);
    // 받침: 검은 돌과 새겨진 빛 고리
    const stone = new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.32, metalness: 0.5 }), top = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.1, 0.1, 72), stone); top.position.y = -0.05; top.receiveShadow = true; const low = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.28, 0.1, 72), stone); low.position.y = -0.155; low.receiveShadow = true; S.add(top, low);
    const ringOf = (a: number, b: number, y: number, o: number, arc = Math.PI * 2, from = 0) => { const m = new THREE.MeshBasicMaterial({ transparent: true, opacity: o, side: THREE.DoubleSide, toneMapped: false }); this.lit.push(m); const r = new THREE.Mesh(new THREE.RingGeometry(a, b, 72, 1, from, arc).rotateX(-Math.PI / 2), m); r.position.y = y; S.add(r); };
    ringOf(0.93, 0.945, 0.002, 0.95); ringOf(0.7, 0.705, 0.002, 0.5); for (let i = 0; i < 12; i++) ringOf(0.74, i % 3 ? 0.78 : 0.88, 0.002, 0.7, 0.03, i * Math.PI / 6); ringOf(1.12, 1.128, -0.103, 0.6);
    const tex = glowDisc(128), sp = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending }); this.lit.push(sp); const halo = new THREE.Sprite(sp); halo.scale.set(3, 3.4, 1); halo.position.set(0, 1.05, -1.6); S.add(halo);
    const n = 70, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(Math.random() - 0.5) * 3.4, Math.random() * 2.8, (Math.random() - 0.5) * 2.4], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const pm = new THREE.PointsMaterial({ map: tex, size: 0.035, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }); this.lit.push(pm); this.dust = new THREE.Points(g, pm); S.add(this.dust);
    this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(cv); this.fit();
    void Promise.all([loadRig(), new HDRLoader().loadAsync('./assets3d/hdri/mpumalanga_veld_1k.hdr')]).then(([rig, hdr]) => { if (this.gone) return; hdr.mapping = THREE.EquirectangularReflectionMapping; const pg = new THREE.PMREMGenerator(re); S.environment = pg.fromEquirectangular(hdr).texture; S.environmentIntensity = 0.8; hdr.dispose(); pg.dispose(); this.rig = rig; const w = this.want; this.want = ''; if (w) this.show(w, `#${this.tint.getHexString()}`); }, (e) => console.warn('[아레나] 영웅 무대를 못 차림', e));
    this.raf = requestAnimationFrame(this.tick);
  }
  private fit(): void { const w = this.cv.clientWidth, h = this.cv.clientHeight; if (!w || !h) return; this.re.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  show(id: string, color: string): void {
    this.tint.set(color); for (const m of this.lit) m.color.set(color); this.rimLight.color.set(color).lerp(new THREE.Color(0xffffff), 0.35); if (id === this.want) return; this.want = id; this.cast = null; if (!this.rig) return;
    if (this.actor) { this.actor.dispose(); this.actor.suit.geo.dispose(); /* 그래픽 장치에서 내린다 */ this.actor = null; } this.actor = new Actor(this.rig, suitOf(this.rig, id), DESIGNS[id].moves); this.actor.doll.live.uRim.value.set(color); this.scene.add(this.actor.group); this.turn = 0.5; this.spin = 0; this.fresh = this.t; this.onReady();
  }
  private fresh = 0;
  /** 스킬 시범 */
  play(id: string): void { this.cast = { id, at: this.t }; }
  grab(on: boolean): void { this.held = on; if (on) this.spin = 0; }
  drag(dx: number): void { this.turn += dx * 0.01; this.spin = dx * 0.35; }
  private tick = (ms: number): void => {
    this.raf = requestAnimationFrame(this.tick); const dt = Math.min(0.05, this.last ? (ms - this.last) / 1000 : 0.016); this.last = ms; if (document.hidden) return; this.t += dt;
    if (!this.held) { this.turn += this.spin * dt; this.spin *= Math.exp(-dt * 3); if (!this.cast || this.t - this.cast.at > 3) this.turn += (0.42 + Math.sin(this.t * 0.35) * 0.5 - this.turn) * (1 - Math.exp(-dt * (Math.abs(this.spin) > 0.05 ? 0 : 0.5))); }
    // 키 차이가 그대로 보이게 세운다. 큰 영웅은 카메라가 조금만 물러나 여전히 커 보인다
    const G = DESIGNS[this.want], size = (G?.tall ?? 10) / 10, far = 1 + Math.max(0, size - 1) * 1.05, D = 5.7 * far * Math.max(1, 0.74 / this.cam.aspect), lift = (G?.moves.hover ?? 0) * 0.5 + (far - 1) * 0.95; this.cam.position.set(0, 1.25 + lift, D); this.cam.lookAt(0, 0.98 + lift, 0);
    if (this.actor) { const L = this.actor.doll.live; L.uMelt.value = Math.max(0, 1 - (this.t - this.fresh) * 2.2); this.actor.update(null, { x: 0, y: 0, z: 0, yaw: -Math.PI / 2 + this.turn, pitch: 0, roll: 0, tall: 1.83 * size }, this.t, this.t, { cast: this.cast }); }
    const p = this.dust.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * (0.08 + (i % 7) * 0.02); if (y > 2.8) y = 0; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(this.t + i) * dt * 0.03); } p.needsUpdate = true;
    this.re.render(this.scene, this.cam);
  };
  dispose(): void { this.gone = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.actor?.dispose(); this.scene.environment?.dispose(); this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); }); this.re.dispose(); this.re.forceContextLoss(); }
}
