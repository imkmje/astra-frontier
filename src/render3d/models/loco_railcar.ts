/**
 * 장갑 객차 (로코 · 궤도 기관사, 다시 지음): 옛 철도국 객차에 철판을 몇 겹 덧대 앞줄에 세운 차량.
 * 예전에는 상자 객차에 바퀴 여덟을 붙였다 → 로코의 기관차와 같은 말씨로 다시 짓는다:
 *  - 아래가 넓고 위가 좁아지는 비탈진 철갑 객차, 위에 한 단 솟은 채광 지붕(옛 객차 지붕) · 놋쇠 띠
 *  - 옆구리에 제멋대로 덧댄 철판(모양·색이 서로 다름)과 놋쇠 리벳 줄, 창문 자리를 막고 남긴 화실빛 사격 틈, 틈으로 내민 기관총
 *  - 앞뒤 두 대차(바퀴 넷씩 · 놋쇠 축 머리 · 판 스프링), 앞 배장기(쇠 빗살 쟁기), 앞뒤 완충기 둘, 앞 전조등
 *  - 지붕 앞쪽 방패 두른 기관총 둥지, 뒤쪽 난로 굴뚝과 흰 김
 * 도색: 그을린 철판 · 짙은 쇠 · 놋쇠 · 화실 주황빛.
 * 앞이 +x, 위가 +y. 바퀴 차량이라 서 있는 자세 하나만 쓴다.
 */
import * as THREE from 'three';
import { type P2, V, facePlate, kitMat, lit, mesh, prism, rod, strut } from '../formKit';
import { hullX, rivet } from '../shapeKit';
import { glowMat } from '../frontierModels';

const iron = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7, metalness: 0.6, flatShading: true }));
function mats() {
  return {
    iron: iron(0x4a4038), dark: iron(0x2a2622), patchA: iron(0x6e5c48), patchB: iron(0x3e3630), rust: iron(0x6a4a32),
    brass: kitMat(new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: 0.35, metalness: 0.85 })),
    gun: kitMat(new THREE.MeshStandardMaterial({ color: 0x1e1c1a, roughness: 0.45, metalness: 0.8 })),
    fire: glowMat(0xff8a3a, 2.4),
    lamp: glowMat(0xffd9a0, 2.8),
    steam: kitMat(new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 1, metalness: 0, transparent: true, opacity: 0.45, depthWrite: false, flatShading: true })),
  };
}
type Mats = ReturnType<typeof mats>;

/** 대차 하나: 옆 틀 + 바퀴 넷 + 놋쇠 축 머리 + 판 스프링 */
function bogie(g: THREE.Group, M: Mats, cx: number): void {
  for (const s of [-1, 1]) {
    g.add(mesh(prism([[0.5, 0.2], [0.42, 0.42], [-0.42, 0.42], [-0.5, 0.2], [-0.32, 0.12], [0.32, 0.12]], 0.07, 0.015), M.dark, cx, 0, s * 0.6));
    for (const dx of [-0.3, 0.3]) {
      g.add(mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 12).rotateX(Math.PI / 2), M.dark, cx + dx, 0.25, s * 0.52));
      g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.11, 12).rotateX(Math.PI / 2), M.patchB, cx + dx, 0.25, s * 0.52));
      g.add(mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.08, 6).rotateX(Math.PI / 2), M.brass, cx + dx, 0.25, s * 0.66));
    }
    // 판 스프링: 가운데가 처진 얇은 판 셋
    for (let i = 0; i < 3; i++) g.add(mesh(prism([[-0.24 + i * 0.04, 0.02], [0, -0.03 + i * 0.02], [0.24 - i * 0.04, 0.02], [0.24 - i * 0.04, 0.05], [0, 0], [-0.24 + i * 0.04, 0.05]].map(([x, y]) => [x, y + 0.36 + i * 0.035] as P2), 0.06, 0), M.iron, cx, 0, s * 0.66));
  }
}

function railcar(): THREE.Group {
  const g = new THREE.Group(), M = mats();
  bogie(g, M, 0.68); bogie(g, M, -0.68);
  // 바닥 틀
  g.add(mesh(prism([[1.2, 0.5], [1.2, 0.64], [-1.2, 0.64], [-1.2, 0.5]], 1.1, 0.02), M.dark));
  // ── 객차 몸: 아래가 넓고 위가 좁은 비탈진 철갑 (앞뒤 모서리 깎임)
  const SEC: P2[] = [[0.6, 0.64], [0.62, 1.02], [0.48, 1.44], [-0.48, 1.44], [-0.62, 1.02], [-0.6, 0.64]];
  g.add(mesh(hullX([[SEC, 1.16, 0.9], [SEC, 1.04, 1], [SEC, -1.04, 1], [SEC, -1.16, 0.9]]), M.iron));
  // 채광 지붕: 한 단 솟은 좁은 지붕 + 처마 + 놋쇠 띠
  g.add(mesh(prism([[1.12, 1.42], [1.12, 1.48], [-1.12, 1.48], [-1.12, 1.42]], 1.06, 0.02), M.dark));
  g.add(mesh(hullX([[[[0.3, 0], [0.3, 0.14], [0.2, 0.2], [-0.2, 0.2], [-0.3, 0.14], [-0.3, 0]], 0.98, 1, 1.48], [[[0.3, 0], [0.3, 0.14], [0.2, 0.2], [-0.2, 0.2], [-0.3, 0.14], [-0.3, 0]], -0.98, 1, 1.48]]), M.patchB));
  for (const s of [-1, 1]) rod(g, V(1.0, 1.56, s * 0.31), V(-1.0, 1.56, s * 0.31), 0.018, 0.018, M.brass, 5);
  // ── 옆구리: 덧댄 철판(모양 제각각) · 놋쇠 리벳 · 사격 틈 · 기관총
  for (const s of [-1, 1]) {
    const side = (pts: P2[], m: THREE.Material, z: number, tilt: number) => { const o = mesh(prism(pts, 0.04, 0.01), m, 0, 0, s * z); o.rotation.x = -s * tilt; g.add(o); };
    side([[-1.05, 0.7], [-0.15, 0.68], [-0.1, 1.08], [-0.6, 1.12], [-1.02, 1.06]], M.patchA, 0.655, 0.04);
    side([[0.05, 0.72], [1.0, 0.7], [1.02, 1.0], [0.55, 1.06], [0.08, 1.02]], M.patchB, 0.655, 0.04);
    side([[-0.3, 0.86], [0.32, 0.84], [0.3, 1.12], [-0.28, 1.14]], M.rust, 0.68, 0.05);
    for (let i = 0; i < 9; i++) rivet(g, V(-1.0 + i * 0.25, 0.74, s * 0.685), 0.03, M.brass);
    for (const x of [-0.7, 0.0, 0.7]) {                                                                            // 사격 틈 셋 (위쪽 비탈에)
      const slot = lit(new THREE.BoxGeometry(0.26, 0.05, 0.03), M.fire, x, 1.24, s * 0.565); slot.rotation.x = s * 0.47; g.add(slot);
      const hood = mesh(new THREE.BoxGeometry(0.34, 0.03, 0.1), M.dark, x, 1.3, s * 0.55); hood.rotation.x = s * 0.47; g.add(hood);
    }
    for (const x of [-0.7, 0.7]) rod(g, V(x, 1.23, s * 0.5), V(x + 0.04, 1.22, s * 0.76), 0.028, 0.022, M.gun, 6);    // 틈으로 내민 기관총
  }
  // ── 앞뒤: 완충기 · 끝판 · 앞 배장기 · 전조등
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) {
      g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 8).rotateZ(Math.PI / 2), M.dark, e * 1.26, 0.56, s * 0.36));
      g.add(mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 10).rotateZ(Math.PI / 2), M.brass, e * 1.34, 0.56, s * 0.36));
    }
    g.add(mesh(facePlate([[-0.58, 0.5], [0.58, 0.5], [0.6, 0.68], [-0.6, 0.68]], 0.06, 0.01), M.dark, e * 1.2, 0, 0));
  }
  // 배장기: 앞으로 뾰족한 쇠 빗살 쟁기 (빗살 다섯 + 위 틀)
  for (let i = 0; i < 5; i++) {
    const z = -0.5 + i * 0.25, back = V(1.2, 0.5, z), tip = V(1.4 - Math.abs(z) * 0.36, 0.08, z * 0.3);
    strut(g, back, tip, [[0, 0.025], [1, 0.02], [1, -0.02], [0, -0.025]], 0.05, M.iron, V(1, 0, 0), 0.008);
  }
  rod(g, V(1.24, 0.46, -0.52), V(1.24, 0.46, 0.52), 0.03, 0.03, M.rust, 6);
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 10).rotateZ(Math.PI / 2), M.dark, 1.2, 1.32, 0));          // 전조등 몸
  g.add(lit(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 10).rotateZ(Math.PI / 2), M.lamp, 1.29, 1.32, 0));
  // ── 지붕 기관총 둥지: 낮은 원통 + 앞 방패판 + 쌍열 총
  const N = new THREE.Group(); N.position.set(0.5, 1.68, 0); g.add(N);
  N.add(mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.14, 10), M.dark, 0, 0, 0));
  N.add(mesh(facePlate([[-0.26, -0.06], [0.26, -0.06], [0.22, 0.2], [0.08, 0.26], [-0.08, 0.26], [-0.22, 0.2]], 0.05, 0.01), M.patchA, 0.22, 0.04, 0));
  for (const dz of [-0.06, 0.06]) rod(N, V(0.1, 0.1, dz), V(0.62, 0.1, dz), 0.025, 0.02, M.gun, 6);
  N.add(lit(new THREE.BoxGeometry(0.03, 0.03, 0.1), M.fire, 0.26, 0.16, 0));
  // ── 난로 굴뚝과 김
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 8), M.dark, -0.72, 1.82, 0.12));
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.07, 8), M.brass, -0.72, 2.0, 0.12));
  g.add(lit(new THREE.IcosahedronGeometry(0.12, 0), M.steam, -0.8, 2.14, 0.12));
  g.add(lit(new THREE.IcosahedronGeometry(0.09, 0), M.steam, -0.94, 2.24, 0.1));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { lc_railcar: railcar };
