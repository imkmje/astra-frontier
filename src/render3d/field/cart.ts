/**
 * 5.147 외전 「수레 밀기」의 수레와 양쪽 끝의 식당 문.
 * 수레: 여섯 바퀴 나무 수레에 뚜껑 덮인 큰 무쇠 솥, 앞뒤로 끌채, 뒤에는 우리 깃발, 앞에는 상대 깃발.
 * 앞(+X)이 상대 쪽이다. 길이 2.6 을 기준으로 만들고 부르는 쪽에서 크기를 맞춘다.
 */
import * as THREE from 'three';
import { beam } from './shared';
import { Kit } from './towers';

export interface CartKit {
  root: THREE.Group;
  /** 이기고 있는 쪽 색으로 빛나는 테두리 등 */
  glow: THREE.MeshStandardMaterial;
  /** 우리 깃발 천 (사령관 색을 입힌다) */
  mine: THREE.MeshStandardMaterial;
  /** roll = 굴러간 거리(모형 길이 단위), v = 지금 빠르기(-1~1), t = 시각 */
  pose(roll: number, v: number, t: number): void;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const WOOD = 0x8a6a45, WOOD_DARK = 0x4f3b28, IRON = 0x2b2f35, FOE = 0xd8463c;
const WHEEL_R = 0.44, BED_Y = 0.78, BED_L = 2.6, BED_W = 1.42;

/** 살이 여덟 개인 나무 바퀴. 쇠테를 둘렀다 */
function wheel(K: Kit): THREE.Group {
  const g = new THREE.Group();
  const s: THREE.BufferGeometry[] = [], d: THREE.BufferGeometry[] = [], y: THREE.BufferGeometry[] = [];
  d.push(new THREE.TorusGeometry(WHEEL_R, 0.045, 6, 20));
  y.push(new THREE.TorusGeometry(WHEEL_R - 0.07, 0.05, 6, 20));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; y.push(beam(V(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0), V(Math.cos(a) * (WHEEL_R - 0.08), Math.sin(a) * (WHEEL_R - 0.08), 0), 0.055, 0.05)); }
  d.push(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 10).rotateX(Math.PI / 2));
  s.push(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 8).rotateX(Math.PI / 2));
  K.part(g, { s, d, y });
  return g;
}

/** 세모 깃발 하나: 가는 대와 천 */
function pennant(K: Kit, mat: THREE.MeshStandardMaterial, h: number): THREE.Group {
  const g = new THREE.Group();
  K.part(g, { d: [new THREE.CylinderGeometry(0.025, 0.035, h, 6).translate(0, h / 2, 0)], y: [new THREE.SphereGeometry(0.05, 8, 6).translate(0, h + 0.03, 0)] });
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, h - 0.04, 0, 0, h - 0.5, 0, -0.7, h - 0.27, 0]), 3));
  tri.computeVertexNormals();
  const cloth = new THREE.Mesh(tri, mat); cloth.castShadow = true; g.add(cloth);
  return g;
}

export function buildCart(): CartKit {
  const K = new Kit().tint(0x6d7279, WOOD_DARK, WOOD, 0.08, 0.82), root = new THREE.Group();
  K.steel.metalness = 0.55; K.steel.roughness = 0.45;
  const iron = new THREE.MeshStandardMaterial({ color: IRON, roughness: 0.5, metalness: 0.7, flatShading: true });
  const s: THREE.BufferGeometry[] = [], d: THREE.BufferGeometry[] = [], y: THREE.BufferGeometry[] = [], l: THREE.BufferGeometry[] = [];
  // 짐칸: 널 다섯 장, 둘레 틀, 밑의 가로대와 굴대
  for (let i = 0; i < 5; i++) y.push(new THREE.BoxGeometry(BED_L, 0.09, BED_W / 5 - 0.02).translate(0, BED_Y, (i - 2) * (BED_W / 5)));
  for (const z of [-1, 1]) {
    d.push(new THREE.BoxGeometry(BED_L + 0.12, 0.2, 0.09).translate(0, BED_Y + 0.02, z * (BED_W / 2 + 0.03)));
    l.push(new THREE.BoxGeometry(BED_L - 0.3, 0.035, 0.03).translate(0, BED_Y + 0.02, z * (BED_W / 2 + 0.085)));
    for (const x of [-1, -0.33, 0.33, 1]) s.push(new THREE.BoxGeometry(0.07, 0.24, 0.04).translate(x * (BED_L / 2 - 0.12), BED_Y + 0.02, z * (BED_W / 2 + 0.08)));
  }
  for (const x of [-1, 1]) d.push(new THREE.BoxGeometry(0.09, 0.2, BED_W + 0.14).translate(x * (BED_L / 2 + 0.02), BED_Y + 0.02, 0));
  for (const x of [-0.9, 0, 0.9]) {
    d.push(new THREE.BoxGeometry(0.14, 0.14, BED_W - 0.1).translate(x, BED_Y - 0.13, 0));
    s.push(new THREE.CylinderGeometry(0.05, 0.05, BED_W + 0.5, 8).rotateX(Math.PI / 2).translate(x, WHEEL_R, 0));
    for (const z of [-1, 1]) d.push(beam(V(x, WHEEL_R, z * (BED_W / 2 - 0.12)), V(x, BED_Y - 0.1, z * (BED_W / 2 - 0.2)), 0.09, 0.09));
  }
  // 끌채: 앞뒤로 긴 대 둘과 손잡이 가로대
  for (const dir of [-1, 1]) {
    for (const z of [-0.36, 0.36]) y.push(beam(V(dir * (BED_L / 2), BED_Y - 0.06, z), V(dir * (BED_L / 2 + 0.95), BED_Y + 0.1, z), 0.07, 0.07));
    d.push(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 8).rotateX(Math.PI / 2).translate(dir * (BED_L / 2 + 0.93), BED_Y + 0.1, 0));
  }
  // 솥 받침: 네 귀의 굄목과 쇠띠
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) d.push(new THREE.BoxGeometry(0.22, 0.2, 0.22).translate(x * 0.52, BED_Y + 0.14, z * 0.42));
  K.part(root, { s, d, y, l });

  // 솥: 배가 부른 무쇠 솥, 전(테두리), 양쪽 귀, 뚜껑과 꼭지
  const pot = new THREE.Group(); pot.position.y = BED_Y + 0.2; root.add(pot);
  const prof = [[0.34, 0], [0.6, 0.1], [0.76, 0.32], [0.8, 0.55], [0.72, 0.78], [0.7, 0.84]].map(([r, h]) => new THREE.Vector2(r, h));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 20), iron); body.castShadow = true; body.receiveShadow = true; pot.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.07, 8, 24).rotateX(Math.PI / 2).translate(0, 0.84, 0), iron); rim.castShadow = true; pot.add(rim);
  for (const z of [-1, 1]) { const ear = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 6, 12, Math.PI).rotateY(Math.PI / 2).rotateX(z * 0.5).translate(0, 0.72, z * 0.82), iron); ear.castShadow = true; pot.add(ear); }
  const lid = new THREE.Group(); lid.position.y = 0.88; pot.add(lid);
  const lidProf = [[0.72, 0], [0.6, 0.08], [0.36, 0.15], [0.1, 0.19], [0, 0.2]].map(([r, h]) => new THREE.Vector2(r, h));
  K.part(lid, { y: [new THREE.LatheGeometry(lidProf, 20)], d: [new THREE.CylinderGeometry(0.07, 0.1, 0.12, 8).translate(0, 0.25, 0), new THREE.TorusGeometry(0.5, 0.025, 5, 20).rotateX(Math.PI / 2).translate(0, 0.11, 0)] });

  // 바퀴 여섯
  const wheels: THREE.Group[] = [];
  for (const x of [-0.9, 0, 0.9]) for (const z of [-1, 1]) { const w = wheel(K); w.position.set(x, WHEEL_R, z * (BED_W / 2 + 0.2)); root.add(w); wheels.push(w); }

  // 깃발: 뒤(우리 쪽)에는 우리 색, 앞(상대 쪽)에는 붉은 색. 상대 깃발은 대가 낮고 거꾸로 달려 색이 비슷해도 헷갈리지 않는다
  const mine = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.85, side: THREE.DoubleSide });
  const foe = new THREE.MeshStandardMaterial({ color: FOE, roughness: 0.85, side: THREE.DoubleSide });
  const a = pennant(K, mine, 2.1); a.position.set(-BED_L / 2 + 0.08, BED_Y, 0.5); root.add(a);
  const b = pennant(K, foe, 1.7); b.position.set(BED_L / 2 - 0.08, BED_Y, -0.5); b.rotation.y = Math.PI; root.add(b);

  return {
    root, glow: K.glow, mine,
    pose(roll, v, t) {
      const turn = -roll / WHEEL_R;
      for (const w of wheels) w.rotation.z = turn;
      // 구를 때는 솥이 조금 기울고 뚜껑이 달그락거린다
      const k = Math.min(1, Math.abs(v));
      pot.rotation.z = -v * 0.035 + Math.sin(t * 7.3) * 0.012 * k;
      lid.rotation.x = Math.sin(t * 11.1) * 0.03 * k; lid.position.y = 0.88 + Math.abs(Math.sin(t * 9.7)) * 0.02 * k;
      a.rotation.z = Math.sin(t * 2.3) * 0.03 - v * 0.05; b.rotation.z = Math.sin(t * 2.1 + 1) * 0.03 + v * 0.05;
    },
  };
}

/** 식당 문: 두 기둥에 차양을 얹고 천을 드리웠다. 폭 2 를 기준으로 만든다. 천 재질을 돌려준다 */
export function buildMessGate(): { root: THREE.Group; cloth: THREE.MeshStandardMaterial } {
  const K = new Kit().tint(0x6d7279, WOOD_DARK, WOOD, 0.08, 0.82), root = new THREE.Group();
  const s: THREE.BufferGeometry[] = [], d: THREE.BufferGeometry[] = [], y: THREE.BufferGeometry[] = [], l: THREE.BufferGeometry[] = [];
  for (const z of [-1, 1]) {
    y.push(new THREE.BoxGeometry(0.16, 2.2, 0.16).translate(0, 1.1, z));
    d.push(new THREE.BoxGeometry(0.3, 0.14, 0.3).translate(0, 0.07, z), new THREE.BoxGeometry(0.24, 0.1, 0.24).translate(0, 2.2, z));
    y.push(beam(V(0, 1.55, z), V(0.55, 2.2, z), 0.07, 0.07));
    l.push(new THREE.SphereGeometry(0.09, 8, 6).translate(0.2, 1.75, z * 0.86));
    s.push(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 4).translate(0.2, 1.93, z * 0.86));
  }
  d.push(new THREE.BoxGeometry(0.18, 0.16, 2.5).translate(0, 2.3, 0));
  // 차양: 앞으로 기운 널 지붕
  const roof = new THREE.BoxGeometry(1.1, 0.06, 2.7).rotateZ(-0.32).translate(0.3, 2.42, 0); y.push(roof);
  for (const z of [-1.2, -0.4, 0.4, 1.2]) d.push(new THREE.BoxGeometry(1.14, 0.04, 0.06).rotateZ(-0.32).translate(0.3, 2.46, z));
  // 문 앞에 놓인 솥 자리: 돌 셋을 괸 화덕
  for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.2832 + 0.5; s.push(new THREE.DodecahedronGeometry(0.2, 0).scale(1, 0.7, 1).translate(1.2 + Math.cos(a) * 0.42, 0.1, Math.sin(a) * 0.42)); }
  d.push(new THREE.CylinderGeometry(0.3, 0.34, 0.05, 10).translate(1.2, 0.03, 0));
  K.part(root, { s, d, y, l });
  const cloth = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.9, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.75).rotateY(Math.PI / 2).translate(0.02, 1.83, (i - 1) * 0.6), cloth); c.castShadow = true; root.add(c); }
  K.glow.color.setHex(0xffd9a0); K.glow.emissive.setHex(0xffb860); K.glow.emissiveIntensity = 1.6;
  return { root, cloth };
}
