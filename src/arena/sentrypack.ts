/**
 * 자동 포탑 여럿을 한꺼번에 그리기. 포탑 하나는 열 조각이라 여덟만 서도 그리기 명령이 그림자까지 백오십 번을 넘었다.
 * 조각의 움직임은 hero/morgan.ts 의 뼈대가 그대로 셈하고, 여기서는 조각의 자리만 모아 같은 모양끼리 한 번에 그린다.
 */
import * as THREE from 'three';
import type { sentryTurret } from './hero/morgan';

type Turret = ReturnType<typeof sentryTurret>;
interface Bit { g: THREE.BufferGeometry; at: THREE.Object3D; lit: boolean }
interface Held { p: Turret; bits: Bit[]; std: THREE.MeshStandardMaterial; glow: THREE.MeshBasicMaterial }
/** 조각의 상한 (포탑 마흔: 다리 셋씩) */
const CAP = 120, lift = new THREE.Color();

export class SentryPack {
  private held = new Set<Held>(); private sets = new Map<string, THREE.InstancedMesh>(); private cold: THREE.MeshStandardMaterial | null = null; private hot: THREE.MeshStandardMaterial | null = null; private lamp = new THREE.MeshBasicMaterial();
  constructor(private home: THREE.Object3D) {}
  /** 포탑을 맡는다. 조각의 그물은 떼어 내고 뼈대만 남긴다 */
  take(p: Turret): Turret {
    const bits: Bit[] = [], gone: THREE.Mesh[] = []; let std: THREE.MeshStandardMaterial | null = null, glow: THREE.MeshBasicMaterial | null = null;
    p.root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !m.parent) return; const q = m.material; if (q instanceof THREE.MeshStandardMaterial) std = q; else if (q instanceof THREE.MeshBasicMaterial) glow = q; else return; bits.push({ g: m.geometry, at: m.parent, lit: q === glow }); gone.push(m); });
    if (!std || !glow) return p; for (const m of gone) m.removeFromParent();
    const h: Held = { p, bits, std, glow }; this.held.add(h); return { ...p, dispose: () => { this.held.delete(h); p.dispose(); } };
  }
  private set(g: THREE.BufferGeometry, kind: 'cold' | 'hot' | 'lit', like: Held): THREE.InstancedMesh {
    const id = `${kind}${g.uuid}`; let m = this.sets.get(id); if (m) return m; let mat: THREE.Material = this.lamp;
    if (kind !== 'lit') { mat = this[kind] ??= like.std.clone(); if (kind === 'cold') (mat as THREE.MeshStandardMaterial).emissive.set(0); }
    m = new THREE.InstancedMesh(g, mat, CAP); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = kind !== 'lit'; m.setColorAt(0, like.glow.color); this.home.add(m); this.sets.set(id, m); return m;
  }
  /** 이번 장면의 포탑들을 그릴 자리에 적는다. 포탑의 자세를 모두 정한 뒤에 부른다 */
  draw(): void {
    for (const m of this.sets.values()) m.count = 0; let top = 0;
    for (const h of this.held) {
      if (!h.p.root.visible || !h.p.root.parent) continue; h.p.root.updateMatrixWorld(true); const e = h.std.emissive, heat = e.r + e.g + e.b, warm = heat > 0.004; this.hot ??= h.std.clone(); lift.setScalar(1 + 2.4 * ((h.p.root.userData.flash as number | undefined) ?? 0)); // 피해를 입으면 옅게 밝아진다
      if (heat > top) { top = heat; this.hot!.emissive.copy(e); }
      for (const b of h.bits) { const m = this.set(b.g, b.lit ? 'lit' : warm ? 'hot' : 'cold', h); if (m.count >= CAP) continue; m.setMatrixAt(m.count, b.at.matrixWorld); m.setColorAt(m.count, b.lit ? h.glow.color : lift); m.count++; }
    }
    for (const m of this.sets.values()) { m.visible = m.count > 0; if (!m.count) continue; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  dispose(): void { for (const m of this.sets.values()) { m.removeFromParent(); m.dispose(); } this.cold?.dispose(); this.hot?.dispose(); this.lamp.dispose(); this.sets.clear(); this.held.clear(); this.cold = this.hot = null; }
}
