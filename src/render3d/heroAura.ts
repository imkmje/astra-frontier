/**
 * 4.54 영웅 외형 단계: 전장에 직접 나선 사령관 유닛이 전투 중 단계를 올릴수록 겉모습이 달라진다.
 *  1단계 — 발밑에 사령관 색 빛 고리
 *  2단계 — 무기 끝 불꽃 + 몸 둘레를 도는 빛 알갱이
 *  3단계 — 머리 위 광륜 + 더 큰 불꽃
 * 단계 계산은 엔진(heroTier)과 같다. 주력·AI 아군 영웅 둘까지 그린다.
 */
import * as THREE from 'three';
import { commanderById, unitById } from '../data/registry';
import { heroTier } from '../engine/hero';
import { ascensionRings } from '../data/ascension';
import type { BattleState } from '../engine/types';
import type { UnitLayer } from './units3d';
import { diveOffset } from './units3d';

const MOTES = 6;
const add = (color: THREE.ColorRepresentation, map?: THREE.Texture) => new THREE.MeshBasicMaterial({
  color, map: map ?? null, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
});

let flareTex: THREE.Texture | null = null;
function flare(): THREE.Texture {
  if (flareTex) return flareTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.7)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  flareTex = new THREE.CanvasTexture(c);
  return flareTex;
}

class Slot {
  root = new THREE.Group();
  ring: THREE.Mesh; ring2: THREE.Mesh; halo: THREE.Mesh; spark: THREE.Sprite; motes: THREE.Mesh[] = [];
  /** 5.8 승천 고리 (승천 5마다 하나, 4개까지): 머리 위에 겹겹이 기울어 돈다 */
  asc: THREE.Mesh[] = [];
  color = '';
  private mats: Array<THREE.MeshBasicMaterial | THREE.SpriteMaterial> = [];
  constructor(scene: THREE.Object3D) {
    const m = () => { const x = add(0xffffff); this.mats.push(x); return x; };
    // 땅 고리는 보통 섞기: 눈밭처럼 밝은 땅에서 더하기 빛은 보이지 않는다
    const flat = () => { const x = m(); x.blending = THREE.NormalBlending; return x; };
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 56), flat()); this.ring.rotation.x = -Math.PI / 2;
    this.ring2 = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.6, 56), flat()); this.ring2.rotation.x = -Math.PI / 2;
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 48), m());
    const sm = new THREE.SpriteMaterial({ map: flare(), color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    this.mats.push(sm);
    this.spark = new THREE.Sprite(sm);
    const mg = new THREE.SphereGeometry(0.12, 8, 6);
    for (let i = 0; i < MOTES; i++) { const x = new THREE.Mesh(mg, m()); this.motes.push(x); this.root.add(x); }
    this.root.add(this.ring, this.ring2, this.halo);
    const ag = new THREE.TorusGeometry(1, 0.045, 6, 56);
    for (let i = 0; i < 4; i++) { const x = new THREE.Mesh(ag, m()); this.asc.push(x); this.root.add(x); }
    scene.add(this.root);
    scene.add(this.spark);
    this.hide();
  }
  paint(color: string): void {
    if (color === this.color) return;
    this.color = color;
    for (const m of this.mats) m.color.set(color);
  }
  hide(): void { this.root.visible = false; this.spark.visible = false; }
  dispose(): void {
    this.root.parent?.remove(this.root); this.spark.parent?.remove(this.spark);
    for (const o of [this.ring, this.ring2, this.halo, ...this.motes.slice(0, 1), ...this.asc.slice(0, 1)]) o.geometry.dispose();
    for (const m of this.mats) m.dispose();
  }
}

const _v = new THREE.Vector3();

export class HeroAuraLayer {
  private slots: Slot[];
  constructor(scene: THREE.Object3D) { this.slots = [new Slot(scene), new Slot(scene)]; }

  update(s: BattleState, units: UnitLayer, ground: (x: number, z: number) => number, t: number): void {
    (['player', 'allyAI'] as const).forEach((who, i) => {
      const slot = this.slots[i];
      const st = s.heroes?.[who];
      const u = st && st.uid !== null ? s.units.find((x) => x.uid === st.uid && x.hp > 0) : undefined;
      const tier = st ? heroTier(st.rank) : 0;
      const def = u && unitById.get(u.defId);
      const rings = ascensionRings(s.ascension?.[who] ?? 0);
      if (!u || !def || (tier === 0 && rings === 0)) { slot.hide(); return; }
      const cid = who === 'player' ? s.loadout.mainCommanderId : s.ally?.commanderId;
      slot.paint(commanderById.get(cid ?? '')?.themeColor ?? '#ffd166');
      // 날아가 내려앉는 중이면 화면 속 자리를 따라간다 (units3d 와 같은 곡선)
      let X = u.pos.x * 0.1, Z = u.pos.y * 0.1;
      if (u.leapFrom && u.leapAt !== undefined && s.time - u.leapAt < 0.45) {
        const k = Math.max(0, (s.time - u.leapAt) / 0.45), e = k * k * (3 - 2 * k);
        X = (u.leapFrom.x + (u.pos.x - u.leapFrom.x) * e) * 0.1; Z = (u.leapFrom.y + (u.pos.y - u.leapFrom.y) * e) * 0.1;
      }
      // 4.70 유성락: 하늘로 솟은 동안은 고리를 감춘다
      if (diveOffset(u, s.time)) { slot.hide(); return; }
      const gy = ground(X, Z);
      const R = Math.max(2.6, u.radius * 0.1 * 2.4);
      const top = units.topOf(u, def);
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 + i);
      slot.root.visible = true;
      slot.root.position.set(X, gy, Z);
      // 1단계: 발밑 고리 (2겹, 서로 반대로 천천히 돈다)
      slot.ring.position.y = 0.25; slot.ring.scale.setScalar(R * (1 + 0.04 * pulse)); slot.ring.rotation.z = t * 0.6;
      (slot.ring.material as THREE.MeshBasicMaterial).opacity = tier ? 0.5 + 0.2 * pulse + 0.08 * tier : 0;
      // 5.8 승천 고리: 머리 위에서 서로 다른 기울기로 돈다
      slot.asc.forEach((m, k) => {
        m.visible = k < rings;
        if (k >= rings) return;
        m.position.set(0, top * 0.92 + 0.35 + k * 0.32 + 0.08 * Math.sin(t * 1.5 + k), 0);
        m.rotation.set(Math.PI / 2 + 0.35 * Math.sin(t * 0.6 + k * 1.7), 0.3 * Math.cos(t * 0.5 + k), t * (k % 2 ? -0.5 : 0.5));
        m.scale.setScalar(Math.max(0.8, R * 0.3) * (1 + k * 0.22));
        (m.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.2 * pulse;
      });
      slot.ring2.position.y = 0.27; slot.ring2.scale.setScalar(R); slot.ring2.rotation.z = -t * 0.9;
      (slot.ring2.material as THREE.MeshBasicMaterial).opacity = tier >= 2 ? 0.55 + 0.2 * pulse : 0;
      // 2단계: 몸 둘레를 나선으로 오르는 빛 알갱이
      slot.motes.forEach((m, k) => {
        const on = tier >= 2 && (tier >= 3 || k % 2 === 0);
        m.visible = on;
        if (!on) return;
        const ph = (t * 0.35 + k / MOTES) % 1;
        const a = t * 1.6 + (k / MOTES) * Math.PI * 2;
        m.position.set(Math.cos(a) * R * 0.8, ph * top * 1.05, Math.sin(a) * R * 0.8);
        m.scale.setScalar(tier >= 3 ? 1.4 : 1);
        (m.material as THREE.MeshBasicMaterial).opacity = Math.sin(ph * Math.PI) * 0.9;
      });
      // 3단계: 머리 위 광륜 (살짝 기울어 돈다)
      slot.halo.visible = tier >= 3;
      if (tier >= 3) {
        slot.halo.position.set(0, top * 0.86 + 0.12 * Math.sin(t * 2), 0);
        slot.halo.rotation.set(Math.PI / 2 + 0.25 * Math.sin(t * 0.8), 0, t * 0.7);
        slot.halo.scale.setScalar(Math.max(0.9, R * 0.45));
        (slot.halo.material as THREE.MeshBasicMaterial).opacity = 0.75 + 0.25 * pulse;
      }
      // 2단계부터: 무기 끝 불꽃 (쏘거나 휘두를 때 크게 번쩍)
      slot.spark.visible = tier >= 2;
      if (tier >= 2) {
        units.muzzleOf(u, def, ground, _v);
        slot.spark.position.copy(_v);
        const sz = (tier >= 3 ? 2.2 : 1.4) * (1 + Math.min(1, u.recoil * 2) * 0.8) * (0.9 + 0.2 * Math.sin(t * 17 + i));
        slot.spark.scale.setScalar(sz);
        (slot.spark.material as THREE.SpriteMaterial).opacity = 0.8;
      }
    });
  }

  dispose(): void { for (const s of this.slots) s.dispose(); }
}
