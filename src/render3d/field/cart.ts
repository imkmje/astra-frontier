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

/**
 * 식당 문 (5.148.1 다시 만듦): 차양을 친 야전 식당 천막.
 * 뒤는 땅까지 내려온 천막 지붕, 앞(+X, 수레가 오는 쪽)은 기둥 둘로 받친 차양. 차양 밑에 긴 상과 그릇, 옆에 돌을 괸 화덕과 솥,
 * 상자와 물통, 그리고 편 색 깃발과 차양 끝의 작은 깃발 줄. 높이는 병력 서넛 키쯤.
 */
export function buildMessGate(): { root: THREE.Group; cloth: THREE.MeshStandardMaterial } {
  const K = new Kit().tint(0x6d7279, WOOD_DARK, WOOD, 0.08, 0.82), root = new THREE.Group();
  const s: THREE.BufferGeometry[] = [], d: THREE.BufferGeometry[] = [], y: THREE.BufferGeometry[] = [], l: THREE.BufferGeometry[] = [];
  const RIDGE = 1.2, EAVE = 0.86, HALF = 1.35;
  // 뼈대: 용마루 기둥 셋과 용마루, 차양 기둥 둘과 도리
  for (const z of [-HALF, 0, HALF]) { y.push(new THREE.BoxGeometry(0.07, RIDGE, 0.07).translate(0, RIDGE / 2, z)); d.push(new THREE.BoxGeometry(0.14, 0.05, 0.14).translate(0, 0.025, z)); }
  d.push(new THREE.BoxGeometry(0.07, 0.07, HALF * 2 + 0.3).translate(0, RIDGE, 0));
  for (const z of [-HALF + 0.1, HALF - 0.1]) {
    y.push(new THREE.BoxGeometry(0.06, EAVE, 0.06).translate(1.05, EAVE / 2, z));
    d.push(new THREE.BoxGeometry(0.12, 0.05, 0.12).translate(1.05, 0.025, z));
    // 버팀줄과 말뚝
    s.push(beam(V(1.05, EAVE, z), V(1.55, 0.02, z * 1.18), 0.012, 0.012), new THREE.BoxGeometry(0.04, 0.12, 0.04).translate(1.55, 0.06, z * 1.18));
    l.push(new THREE.SphereGeometry(0.055, 8, 6).translate(1.02, EAVE - 0.14, z * 0.94));
  }
  y.push(new THREE.BoxGeometry(0.05, 0.05, HALF * 2).translate(1.05, EAVE, 0));
  // 긴 상: 다리 넷, 위에 그릇 더미와 국자 통
  y.push(new THREE.BoxGeometry(0.46, 0.04, 1.7).translate(0.55, 0.4, 0));
  for (const [x, z] of [[0.37, -0.78], [0.73, -0.78], [0.37, 0.78], [0.73, 0.78]] as const) d.push(new THREE.BoxGeometry(0.05, 0.4, 0.05).translate(x, 0.2, z));
  d.push(new THREE.BoxGeometry(0.05, 0.04, 1.6).translate(0.55, 0.16, 0));
  for (let i = 0; i < 5; i++) s.push(new THREE.CylinderGeometry(0.075, 0.05, 0.05 + (i % 3) * 0.035, 10).translate(0.5 + (i % 2) * 0.12, 0.445 + (i % 3) * 0.018, -0.6 + i * 0.26));
  d.push(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8).translate(0.6, 0.5, 0.68));
  // 화덕: 돌 넷을 괴고 솥을 올렸다. 밑에서 불빛이 샌다
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.2832 + 0.4; s.push(new THREE.DodecahedronGeometry(0.13, 0).scale(1, 0.75, 1).translate(1.0 + Math.cos(a) * 0.26, 0.08, -1.95 + Math.sin(a) * 0.26)); }
  l.push(new THREE.CylinderGeometry(0.15, 0.17, 0.05, 10).translate(1.0, 0.05, -1.95));
  d.push(new THREE.SphereGeometry(0.24, 14, 10, 0, 6.2832, 1.2, 1.94).translate(1.0, 0.36, -1.95), new THREE.TorusGeometry(0.235, 0.02, 6, 16).rotateX(Math.PI / 2).translate(1.0, 0.45, -1.95));
  // 짐: 상자 둘과 물통 하나
  y.push(new THREE.BoxGeometry(0.4, 0.3, 0.4).translate(-0.1, 0.15, 1.85), new THREE.BoxGeometry(0.32, 0.26, 0.32).rotateY(0.4).translate(-0.05, 0.43, 1.83));
  d.push(new THREE.BoxGeometry(0.42, 0.03, 0.06).translate(-0.1, 0.3, 1.85), new THREE.BoxGeometry(0.06, 0.03, 0.42).translate(-0.1, 0.3, 1.85));
  y.push(new THREE.CylinderGeometry(0.17, 0.15, 0.42, 12).translate(0.45, 0.21, 1.9));
  for (const h of [0.1, 0.32]) d.push(new THREE.TorusGeometry(0.168, 0.012, 5, 14).rotateX(Math.PI / 2).translate(0.45, h, 1.9));
  // 깃대
  y.push(new THREE.CylinderGeometry(0.022, 0.028, 1.95, 6).translate(0.2, 0.975, -HALF - 0.32));
  K.part(root, { s, d, y, l });
  // 천막 천: 뒤 지붕은 땅 가까이까지, 앞 차양은 기둥까지. 옆은 세모 막
  const canvas = new THREE.MeshStandardMaterial({ color: 0xcdbf9c, roughness: 0.95, side: THREE.DoubleSide });
  const sheet = (ax: number, ay: number, bx: number, by: number, len: number) => {
    const w = Math.hypot(bx - ax, by - ay), g = new THREE.PlaneGeometry(w, len, 4, 6);
    // 살짝 처진 천: 가운데가 내려앉는다
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -Math.sin((p.getX(i) / w + 0.5) * Math.PI) * 0.035 * (1 + Math.cos((p.getY(i) / len) * Math.PI * 4) * 0.4));
    g.rotateX(-Math.PI / 2); g.computeVertexNormals();
    const m = new THREE.Mesh(g, canvas); m.rotation.z = Math.atan2(by - ay, bx - ax); m.position.set((ax + bx) / 2, (ay + by) / 2, 0); m.castShadow = true; m.receiveShadow = true; root.add(m);
  };
  sheet(-1.0, 0.12, 0, RIDGE + 0.02, HALF * 2 + 0.2);
  sheet(0, RIDGE + 0.02, 1.12, EAVE + 0.02, HALF * 2 + 0.2);
  for (const z of [-HALF - 0.02, HALF + 0.02]) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1.0, 0.12, z, 0, RIDGE, z, 0, 0.02, z], 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, canvas); m.castShadow = true; root.add(m);
  }
  // 편 색: 깃발 하나와 차양 끝에 늘어뜨린 작은 세모 깃발 줄
  const cloth = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.85, side: THREE.DoubleSide });
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36, 5, 1), cloth); { const p = flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 0.31) * 7) * 0.035 * (p.getX(i) + 0.31)); flag.geometry.computeVertexNormals(); }
  flag.position.set(0.2 + 0.33, 1.72, -HALF - 0.32); flag.castShadow = true; root.add(flag);
  for (let i = 0; i < 9; i++) {
    const g = new THREE.BufferGeometry(), z = -HALF + 0.25 + (i * (HALF * 2 - 0.5)) / 8;
    g.setAttribute('position', new THREE.Float32BufferAttribute([1.13, EAVE, z - 0.1, 1.13, EAVE, z + 0.1, 1.15, EAVE - 0.2, z], 3)); g.computeVertexNormals();
    root.add(new THREE.Mesh(g, cloth));
  }
  K.glow.color.setHex(0xffd9a0); K.glow.emissive.setHex(0xffb860); K.glow.emissiveIntensity = 1.6;
  return { root, cloth };
}
