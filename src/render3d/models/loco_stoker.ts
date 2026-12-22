/**
 * 로코(고철) 화부 다시 지음: 기관실에서 석탄을 퍼 넣던 일꾼.
 *  - 어깨가 떡 벌어지고 다리가 짧은 다부진 몸, 앞으로 구부정하게 선다.
 *  - 그을린 작업복 · 앞을 덮는 가죽 앞치마 · 걷어 올린 소매 아래 맨 팔뚝 · 목에 붉은 수건 · 챙 모자 위에 얹은 보안경.
 *  - 등에 작은 화덕 통(빛나는 불창 · 짧은 굴뚝)을 졌다.
 *  - 두 손으로 비스듬히 쥔 큰 삽, 삽날 위에 달군 석탄 덩이. 걸을 때 삽이 출렁인다.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { glowMat } from '../frontierModels';
import { facePlate, hull, kitMat, lit, mesh, prism, rivet, tube } from '../shapeKit';
import { TAU, V, arm, bobOf, legs, oval, upperBody, w2 } from '../trooperKit';

function mats() {
  const cloth = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.95, metalness: 0, flatShading: true }));
  const iron = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7, metalness: 0.6, flatShading: true }));
  return {
    suit: cloth(0x4a3a2c), suit2: cloth(0x3a2e24), apron: cloth(0x2e2218), boot: cloth(0x1e1a16),
    skin: kitMat(new THREE.MeshStandardMaterial({ color: 0xb48a68, roughness: 0.8, metalness: 0 })),
    red: cloth(0x8a2a22), cap: cloth(0x2a2622),
    iron: iron(0x3a3632), iron2: iron(0x5a5450),
    brass: kitMat(new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: 0.35, metalness: 0.85 })),
    wood: cloth(0x6a4a2a),
    fire: glowMat(0xff8a3a, 3.2), coal: glowMat(0xff7a2a, 2.4),
  };
}

function stoker(ph: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph); ph = k.ph; const M = mats();
  const walk = ph >= 0 && ph < 1;
  const bob = bobOf(ph, 0.035), hipY = 0.76 + bob;
  // 짧고 굵은 다리, 무거운 장화
  legs(g, ph, { hipY, hipZ: 0.15, footZ: 0.18, L1: 0.38, L2: 0.36, w: 0.1, stride: 0.5, duty: 0.62, lift: 0.12, thigh: M.suit, shin: M.suit2, boot: M.boot, boot3: [0.32, 0.16, 0.14], split: k.on * (0.08 + 0.14 * k.lunge) });
  const up = upperBody(g, ph, hipY, k.n(-0.22, -0.02, -0.42), 0.09); up.rotation.y += k.n(0, -0.6, 0.55);
  // 몸통: 배가 나오고 어깨가 넓은 덩어리 (가슴 반폭 0.3)
  up.add(mesh(hull([[oval(8, 0.17, 0.21), -0.06], [oval(8, 0.2, 0.24), 0.1]]), M.suit2));
  up.add(mesh(hull([[oval(8, 0.2, 0.24), 0.1], [oval(8, 0.23, 0.28, 1.1), 0.3], [oval(8, 0.2, 0.31), 0.5], [oval(8, 0.13, 0.22), 0.6]]), M.suit));
  // 가죽 앞치마: 가슴에서 무릎까지, 앞으로 살짝 휜 판 + 구리 고리 둘
  const ap = mesh(facePlate([[-0.17, 0.5], [0.17, 0.5], [0.22, 0.05], [0.2, -0.38], [-0.2, -0.38], [-0.22, 0.05]], 0.03, 0.01), M.apron, 0.21, 0, 0);
  ap.rotation.z = 0.12; up.add(ap);
  for (const s of [-1, 1]) rivet(up, V(0.215, 0.46, s * 0.13), 0.025, M.brass);
  // 목 수건 · 머리 · 챙 모자 + 모자 위 보안경
  up.add(mesh(new THREE.TorusGeometry(0.11, 0.045, 3, 8).rotateX(Math.PI / 2), M.red, 0.02, 0.6, 0));
  up.add(mesh(new THREE.SphereGeometry(1, 8, 6).scale(0.13, 0.14, 0.12), M.skin, 0.06, 0.74, 0));
  up.add(mesh(hull([[oval(7, 0.14, 0.13), 0.8], [oval(7, 0.13, 0.12), 0.9]]), M.cap, 0.04, 0, 0));
  up.add(mesh(prism([[0.0, 0], [0.24, -0.02], [0.22, 0.02], [0.0, 0.03]], 0.22, 0.01), M.cap, 0.08, 0.8, 0));                   // 모자 챙
  for (const s of [-1, 1]) up.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 6).rotateZ(Math.PI / 2 - 0.4), M.brass, 0.15, 0.89, s * 0.05));
  up.add(mesh(new THREE.BoxGeometry(0.02, 0.02, 0.27), M.cap, 0.08, 0.86, 0));                                                // 보안경 끈
  up.add(mesh(new THREE.BoxGeometry(0.05, 0.03, 0.14), M.suit2, 0.18, 0.7, 0));                                               // 덥수룩한 콧수염
  // 등의 화덕 통: 쇠 통 + 구리 테 둘 + 빛나는 불창 + 짧은 굴뚝 (걸을 때 불빛이 일렁인다)
  up.add(mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.42, 8), M.iron, -0.32, 0.34, 0));
  for (const y of [0.18, 0.5]) up.add(mesh(new THREE.TorusGeometry(0.155, 0.018, 3, 8).rotateX(Math.PI / 2), M.brass, -0.32, y, 0));
  up.add(lit(new THREE.BoxGeometry(0.03, 0.09 + (walk ? Math.sin(ph * TAU * 3) * 0.02 : 0), 0.14), M.fire, -0.47, 0.3, 0));
  up.add(mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.28, 6), M.iron2, -0.36, 0.68, -0.06));
  up.add(mesh(new THREE.CylinderGeometry(0.07, 0.045, 0.06, 6), M.iron, -0.36, 0.84, -0.06));
  for (const s of [-1, 1]) tube(up, V(-0.18, 0.55, s * 0.18), V(-0.24, 0.12, s * 0.16), 0.02, 0.02, M.apron, 4);                 // 멜빵
  // 큰 삽: 왼손(뒤 z-)이 자루 끝, 오른손(z+)이 자루 가운데. 삽날이 앞 아래를 향하고, 걸을 때 출렁인다
  const sw = walk ? Math.sin(ph * TAU * 2) * 0.05 : 0;
  up.updateMatrixWorld(true);
  // 공격: 삽을 오른어깨 뒤로 들어 올렸다가 앞으로 후려친다
  const butt = k.v(V(0.0, 0.98 + bob, -0.12), V(0.14, 1.12, 0.06), V(0.26, 1.0, 0.0), V(0.28, 1.22, 0.1));
  const tip = k.v(V(0.5, 0.74 + bob + sw, 0.12), V(-0.24, 1.5, 0.42), V(0.78, 0.82, -0.16), V(0.62, 1.66, 0.3));
  tip.sub(butt).setLength(0.61).add(butt);
  tube(g, butt, tip, 0.026, 0.026, M.wood, 5);
  g.add(mesh(new THREE.BoxGeometry(0.1, 0.035, 0.1), M.wood, butt.x - 0.02, butt.y + 0.01, butt.z));                           // 손잡이 가로대
  const blade = new THREE.Group(); blade.position.copy(tip); blade.lookAt(tip.clone().add(tip.clone().sub(butt))); g.add(blade);
  // 삽날 (자루 방향이 +z): 우묵한 판 + 양옆 턱
  blade.add(mesh(prism([[-0.13, 0], [0.13, 0], [0.15, 0.24], [0.08, 0.3], [-0.08, 0.3], [-0.15, 0.24]], 0.025, 0.008).rotateX(Math.PI / 2), M.iron2, 0, 0, 0));
  for (const s of [-1, 1]) blade.add(mesh(new THREE.BoxGeometry(0.02, 0.05, 0.24), M.iron, s * 0.14, 0.025, 0.13));
  for (const [x, z, r] of [[0.04, 0.12, 0.05], [-0.05, 0.16, 0.045], [0.0, 0.22, 0.04]] as const)
    blade.add(lit(new THREE.DodecahedronGeometry(r, 0), M.coal, x, 0.04, z));
  const grip1 = butt.clone().lerp(tip, 0.08), grip2 = butt.clone().lerp(tip, 0.55);
  const e1 = arm(g, w2(up, 0, 0.5, -0.3), grip1, 0.26, 0.28, V(-0.3, -1, -0.8), 0.08, M.suit, M.skin, M.skin, 0.075);
  const e2 = arm(g, w2(up, 0, 0.5, 0.3), grip2, 0.28, 0.3, V(-0.3, -1, 0.8), 0.08, M.suit, M.skin, M.skin, 0.075);
  // 걷어 올린 소매 끝 (팔꿈치 쯤의 천 고리)
  for (const e of [e1, e2]) g.add(mesh(new THREE.OctahedronGeometry(0.09, 0).scale(1, 0.8, 1), M.suit2, e.x, e.y, e.z));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { lc_stoker: stoker };
