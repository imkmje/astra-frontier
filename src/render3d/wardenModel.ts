/**
 * 5.45 안쪽 문지기 「세른」(17장 보스) 전용 모양: 흑요석 몸에 거대한 문짝 둘을 방패처럼 든 거인.
 * 가슴의 열쇠 구멍에서 푸른빛이 새고, 머리 뒤에 끊어진 문고리가 떠 있다. 얼굴은 없다.
 * 앞이 +x, 위가 +y. 크기는 굽는 단계에서 병종 크기에 맞춘다.
 */
import * as THREE from 'three';
import { glowMat, limb, lit, mesh } from './frontierModels';

const keep = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** 깎은 돌덩이: 위아래 굵기가 다른 팔각 기둥 */
const block = (top: number, bot: number, h: number, squash = 0.8) => new THREE.CylinderGeometry(top, bot, h, 8).rotateY(Math.PI / 8).scale(squash, 1, 1);

export function wardenModel(ph: number): THREE.Group {
  const g = new THREE.Group();
  const obs = keep(new THREE.MeshStandardMaterial({ color: 0x232a40, roughness: 0.35, metalness: 0.45, flatShading: true }));
  const pale = keep(new THREE.MeshStandardMaterial({ color: 0x626c8c, roughness: 0.75, metalness: 0.1, flatShading: true }));
  const brass = keep(new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 0.4, metalness: 0.75, flatShading: true }));
  const blue = keep(glowMat(0x7fb4ff, 1.15)), sw = ph >= 0 ? Math.sin(ph * Math.PI * 2) : 0, cw = ph >= 0 ? Math.cos(ph * Math.PI * 2) : 0;

  // 다리: 기둥 같은 정강이와 넓은 발
  for (const s of [-1, 1]) {
    const k = sw * s * 0.8, lift = Math.max(0, cw * s) * 0.45; // 발은 앞으로 나갈 때만 들린다
    limb(g, V(0, 3.1, s * 0.75), V(k * 0.6 + 0.15, 1.7 + lift, s * 0.95), 0.55, 0.48, obs, 8);
    g.add(mesh(block(0.5, 0.72, 1.5), pale, k, 0.95 + lift, s * 1), mesh(new THREE.BoxGeometry(1.7, 0.4, 1.2), obs, k + 0.2, 0.2 + lift, s * 1));
    g.add(mesh(new THREE.TorusGeometry(0.56, 0.09, 6, 8).rotateX(Math.PI / 2), brass, k, 1.62 + lift, s * 1));
  }
  // 몸통: 역삼각형 가슴, 어깨 들보
  g.add(mesh(block(0.85, 0.95, 0.7), pale, 0, 3.2, 0), mesh(block(1.55, 0.9, 2, 0.72), obs, 0, 4.5, 0), mesh(new THREE.BoxGeometry(1.5, 0.65, 4.3), pale, -0.05, 5.55, 0), mesh(new THREE.BoxGeometry(1.62, 0.14, 4.4), brass, -0.05, 5.2, 0));
  // 가슴의 열쇠 구멍
  g.add(lit(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 16).rotateZ(Math.PI / 2), blue, 1.06, 4.85, 0));
  g.add(lit(new THREE.CylinderGeometry(0.12, 0.27, 0.8, 4).scale(0.35, 1, 1), blue, 1.0, 4.35, 0));
  g.add(mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 20).rotateY(Math.PI / 2), brass, 1.08, 4.85, 0));
  // 머리: 얼굴 없는 투구에 세로 빛줄기 하나, 뒤에 끊어진 문고리
  g.add(mesh(block(0.42, 0.55, 1.05), obs, 0.1, 6.4, 0), mesh(new THREE.ConeGeometry(0.46, 0.6, 8), pale, 0.1, 7.2, 0), lit(new THREE.BoxGeometry(0.08, 0.7, 0.1), blue, 0.53, 6.4, 0));
  g.add(mesh(new THREE.TorusGeometry(1.35, 0.13, 8, 36, Math.PI * 1.62).rotateZ(-Math.PI * 0.31 + Math.PI / 2).rotateY(Math.PI / 2), brass, -0.75, 6.6, 0));
  for (const a of [0.5, 1.2, 1.94, 2.64]) g.add(lit(new THREE.OctahedronGeometry(0.13), blue, -0.75, 6.6 + Math.sin(a) * 1.35, Math.cos(a) * 1.35));

  // 양팔과 문짝: 문짝은 앞쪽 바깥으로 살짝 벌어져 있고, 걸을 때 번갈아 앞으로 나온다
  for (const s of [-1, 1]) {
    const f = sw * -s * 0.28, el = V(0.5 + f, 4.3, s * 2.55), hand = V(1.45 + f, 3.7, s * 2.05);
    g.add(mesh(block(0.62, 0.7, 0.95, 1), obs, 0, 5.6, s * 2.25));
    limb(g, V(0, 5.3, s * 2.3), el, 0.38, 0.34, obs, 8); limb(g, el, hand, 0.36, 0.3, pale, 8);
    const door = new THREE.Group(); door.position.set(1.75 + f, 3.3, s * 1.95); door.rotation.y = -s * 0.3;
    door.add(mesh(new THREE.BoxGeometry(0.34, 5, 1.9), obs, 0, 0, 0));
    for (const y of [-2.35, 0, 2.35]) door.add(mesh(new THREE.BoxGeometry(0.46, 0.26, 2.02), brass, 0, y, 0));
    for (const z of [-0.88, 0.88]) door.add(mesh(new THREE.BoxGeometry(0.42, 5, 0.2), pale, 0, 0, z));
    for (const y of [-1.2, 1.2]) { // 문짝에 새긴 빛 홈
      door.add(lit(new THREE.TorusGeometry(0.46, 0.05, 6, 24).rotateY(Math.PI / 2), blue, 0.2, y, 0));
      door.add(lit(new THREE.BoxGeometry(0.05, 1.7, 0.07), blue, 0.19, y, 0));
    }
    door.add(mesh(new THREE.ConeGeometry(0.95, 0.75, 4).rotateY(Math.PI / 4).scale(0.18, 1, 1), pale, 0, 2.85, 0));
    g.add(door);
  }
  // 등 뒤로 늘어진 사슬 둘
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.add(mesh(new THREE.TorusGeometry(0.17, 0.05, 5, 8).rotateY(i % 2 ? Math.PI / 2 : 0), brass, -0.85 - i * 0.07 - sw * 0.03 * i, 5.1 - i * 0.3, s * 0.9));
  g.scale.set(0.74, 0.62, 0.74); // 크기는 발자국 너비에 맞춰지므로, 키를 눌러 다부지게
  const root = new THREE.Group(); root.add(g);
  return root;
}
