/**
 * 5.46 빈 갑옷 (18장): 벨로 기사단과 같은 틀의 옛 의장 갑옷. 바랜 금빛 판 사이로 식은 푸른빛만 샌다.
 * 보스 「카르 오르덴」은 가슴에 해의 마지막 불씨를 품어 혼자만 따뜻한 빛을 낸다. 등불 수레도 여기서 만든다.
 */
import * as THREE from 'three';
import { glowMat, lit, mesh } from './frontierModels';
import { forgeWith, veloArcher, veloKnight, veloRider, veloSquire } from './knightModel';
import { kitOf } from './suitModel';

const keep = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const COLD = () => kitOf(0x6e6450, 0x9c8656, 0x1c1a18, 0x8fc4e6, 0x8fc4e6);
const HERO = () => kitOf(0x3a352c, 0xb8924a, 0x1a1714, 0xff9a3a, 0xff9a3a);

export const hollowGuard = (ph: number) => forgeWith(COLD, 0x8fc4e6, () => veloSquire(ph));
export const hollowArcher = (ph: number) => forgeWith(COLD, 0x8fc4e6, () => veloArcher(ph));
export const hollowRider = (ph: number) => forgeWith(COLD, 0x8fc4e6, () => veloRider(ph));

/** 마지막 기사: 부러진 해 바퀴를 등에 지고, 가슴에 불씨를 품었다 */
export function lastKnight(ph: number): THREE.Group {
  const g = forgeWith(HERO, 0xffa23a, () => veloKnight(ph));
  const gold = keep(new THREE.MeshStandardMaterial({ color: 0xa8843e, roughness: 0.42, metalness: 0.8, flatShading: true })), dark = keep(new THREE.MeshStandardMaterial({ color: 0x2c2822, roughness: 0.6, metalness: 0.4, flatShading: true }));
  const back = new THREE.Group(); back.position.set(-0.34, 1.62, 0); back.rotation.z = 0.12;
  // 등에 진 해 바퀴: 한쪽이 부러져 나갔다
  back.add(mesh(new THREE.TorusGeometry(0.62, 0.045, 6, 40, Math.PI * 1.5).rotateZ(-Math.PI * 0.1).rotateY(Math.PI / 2), gold, 0, 0, 0), mesh(new THREE.TorusGeometry(0.36, 0.025, 6, 30).rotateY(Math.PI / 2), dark, 0, 0, 0));
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI * 0.1 + (i / 12) * Math.PI * 2, gone = a > Math.PI * 1.4, len = gone ? 0.08 : i % 2 ? 0.2 : 0.32, o = new THREE.Group(); o.rotation.x = -a + Math.PI / 2;
    o.add(mesh(new THREE.BoxGeometry(0.03, 0.26, 0.03), dark, 0, 0.49, 0), mesh(new THREE.ConeGeometry(0.055, len, 4), gold, 0, 0.66 + len / 2, 0)); if (gone) o.children[1].visible = false;
    back.add(o);
  }
  g.add(back);
  // 큰 어깨판 두 겹 · 가슴의 불씨
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const p = mesh(new THREE.SphereGeometry(0.17 - i * 0.02, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.05, 0.62, 1.15), i ? dark : gold, 0, 1.72 - i * 0.075, s * (0.34 + i * 0.05)); p.rotation.x = s * 0.55; g.add(p); }
  g.add(lit(new THREE.SphereGeometry(0.085, 12, 8), keep(glowMat(0xffb04a, 3)), 0.2, 1.55, 0));
  g.add(mesh(new THREE.TorusGeometry(0.115, 0.022, 6, 18).rotateY(Math.PI / 2), gold, 0.2, 1.55, 0));
  return g;
}

/** 5.48 불씨를 든 기사: 왼손 위에 해의 불씨가 떠 있다 */
export function emberKnight(ph: number): THREE.Group {
  const g = lastKnight(ph), hot = keep(glowMat(0xffc060, 3.4)), gold = keep(new THREE.MeshStandardMaterial({ color: 0xc89a4a, roughness: 0.35, metalness: 0.85, flatShading: true }));
  const o = new THREE.Group(); o.position.set(0.1, 2.62, 0);
  o.add(lit(new THREE.IcosahedronGeometry(0.2, 1), hot, 0, 0, 0), mesh(new THREE.TorusGeometry(0.34, 0.022, 6, 32).rotateX(1.2), gold, 0, 0, 0), mesh(new THREE.TorusGeometry(0.42, 0.016, 6, 32).rotateX(-0.9).rotateZ(0.5), gold, 0, 0, 0)); g.add(o);
  return g;
}

/** 등불 수레: 여섯 바퀴 위에 거울 꽃잎이 감싼 커다란 등불 */
export function lanternCart(): THREE.Group {
  const g = new THREE.Group();
  const gold = keep(new THREE.MeshStandardMaterial({ color: 0xb08a42, roughness: 0.38, metalness: 0.8, flatShading: true })), wood = keep(new THREE.MeshStandardMaterial({ color: 0x4a3c2c, roughness: 0.85 }));
  const steel = keep(new THREE.MeshStandardMaterial({ color: 0x4a4e56, roughness: 0.5, metalness: 0.7, flatShading: true })), glass = keep(new THREE.MeshStandardMaterial({ color: 0xe2c98c, roughness: 0.12, metalness: 0.95, side: THREE.DoubleSide }));
  g.add(mesh(new THREE.BoxGeometry(4.6, 0.36, 2.3), wood, 0, 0.95, 0), mesh(new THREE.BoxGeometry(4.8, 0.16, 2.5), gold, 0, 1.18, 0), mesh(new THREE.BoxGeometry(0.9, 0.5, 1.7), steel, 2.35, 1.05, 0));
  for (const x of [-1.6, 0, 1.6]) for (const s of [-1, 1]) {
    g.add(mesh(new THREE.TorusGeometry(0.56, 0.12, 8, 22), steel, x, 0.68, s * 1.35), mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.34, 10).rotateX(Math.PI / 2), gold, x, 0.68, s * 1.35));
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(1.06, 0.07, 0.07).rotateZ((i * Math.PI) / 3), wood, x, 0.68, s * 1.35));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.95, 1.2, 0.4, 12), gold, -0.2, 1.45, 0), lit(new THREE.SphereGeometry(0.82, 20, 14), keep(glowMat(0xffc060, 2.6)), -0.2, 2.6, 0));
  for (let i = 0; i < 6; i++) { // 등불을 감싼 거울 꽃잎과 살
    const a = (i / 6) * Math.PI * 2, o = new THREE.Group(); o.position.set(-0.2, 1.6, 0); o.rotation.y = a;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(1.35, 8, 8, -0.32, 0.64, Math.PI * 0.52, Math.PI * 0.34), glass); leaf.position.y = 1.15; o.add(leaf);
    o.add(mesh(new THREE.TorusGeometry(1.15, 0.05, 5, 16, Math.PI), gold, 0, 1, 0).rotateZ(-Math.PI / 2)); g.add(o);
  }
  g.add(mesh(new THREE.ConeGeometry(0.42, 0.55, 8), gold, -0.2, 4, 0), mesh(new THREE.TorusGeometry(0.2, 0.05, 6, 14), gold, -0.2, 4.4, 0));
  for (const s of [-1, 1]) g.add(lit(new THREE.SphereGeometry(0.13, 8, 6), keep(glowMat(0xffc060, 2)), 2.75, 1.35, s * 0.6));
  const p = V(-2.3, 1.6, 0); g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), wood, p.x, p.y, 0.7), mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), wood, p.x, p.y, -0.7), mesh(new THREE.BoxGeometry(0.06, 0.5, 1.5), gold, p.x, 2.2, 0));
  return g;
}
