/**
 * 5.76 작은 조명 모으기: 거점·포탑·둥지마다 조명을 하나씩 켜 두면, 화면의 모든 점이 멀리 있는 조명까지 전부 계산한다.
 * 진짜 조명은 정해진 수만 두고, 화면에 가까운 것부터 자리를 내준다. 자리가 바뀔 때는 서서히 꺼지고 켜진다.
 */
import * as THREE from 'three';

interface Slot { lamp: THREE.PointLight; src: THREE.PointLight | null; k: number }

export class LampPool {
  readonly group = new THREE.Group();
  private sources: THREE.PointLight[] = [];
  private slots: Slot[] = [];
  private picked = new Set<THREE.PointLight>();

  constructor(max: number) {
    for (let i = 0; i < max; i++) { const lamp = new THREE.PointLight(0xffffff, 0, 10, 2); this.group.add(lamp); this.slots.push({ lamp, src: null, k: 0 }); }
  }

  /** 장면에 바로 넣지 않고 여기에 맡긴다 (밝기·색은 맡긴 조명을 그대로 고치면 된다) */
  add(l: THREE.PointLight): void { this.sources.push(l); }

  /** focus: 화면 가운데, reach: 화면에 보이는 거리 */
  update(focus: THREE.Vector3, reach: number, dt: number): void {
    const near = this.sources
      .map((l) => ({ l, d: Math.hypot(l.position.x - focus.x, l.position.z - focus.z) - l.distance }))
      .filter((q) => q.d < reach && q.l.intensity > 0)
      .sort((a, b) => a.d - b.d).slice(0, this.slots.length);
    this.picked.clear(); for (const q of near) this.picked.add(q.l);
    const held = new Set<THREE.PointLight>();
    for (const s of this.slots) if (s.src && this.picked.has(s.src)) held.add(s.src);
    for (const s of this.slots) {
      if (s.src && !this.picked.has(s.src)) { s.k = Math.max(0, s.k - dt * 3); if (s.k <= 0) s.src = null; }
      if (!s.src) { const next = near.find((q) => !held.has(q.l)); if (next) { s.src = next.l; held.add(next.l); s.k = 0; } }
      if (s.src && this.picked.has(s.src)) s.k = Math.min(1, s.k + dt * 3);
      if (!s.src) { s.lamp.intensity = 0; continue; }
      s.lamp.position.copy(s.src.position); s.lamp.color.copy(s.src.color);
      s.lamp.distance = s.src.distance; s.lamp.decay = s.src.decay; s.lamp.intensity = s.src.intensity * s.k;
    }
  }
}
