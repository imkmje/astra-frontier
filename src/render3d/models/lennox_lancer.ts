/**
 * 레녹스(강철) 미사일 포대 lnx_lancer 다시 지음: 강화복과 같은 색·같은 각진 판(건메탈 장갑 · 티타늄 판 · 검은 속 프레임 · 청록 빛줄).
 * 이름(창기병)처럼 위에서 봐도 "앞으로 겨눈 긴 창"이 읽히게: 낮은 쐐기 차체 위 받침대에서 길고 뾰족한 발사 창(레일)이
 * 차체 앞코를 넘어 앞으로 비스듬히 뻗고, 창 양옆에 가는 미사일이 셋씩 매달려 있다(끝이 빛난다).
 * 바퀴 여섯은 각진 흙받이 장갑에 반쯤 덮여 있고, 뒤에 접힌 감지판과 안테나.
 * 앞이 +x, 위가 +y. 바퀴로 다니므로 자세는 하나다.
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { kitOf } from '../suitModel';
import { V, facePlate, hull, hullX, lit, mesh, prism, strut, tube, type P2 } from '../shapeKit';

function lancer(): THREE.Group {
  const g = new THREE.Group(); const k = kitOf(0x4a535c, 0xaab3ba, 0x16191d, 0x6ff2e2, 0x5fe6d6);
  const tip = glowMat(0x9ffff2, 3), seam = k.seam;
  // 차체: 앞이 낮게 깎인 쐐기, 옆구리가 안으로 기운 장갑
  const LO: P2[] = [[0.92, 0], [0.8, 0.36], [-0.78, 0.42], [-0.9, 0.3], [-0.9, -0.3], [-0.78, -0.42], [0.8, -0.36]];
  const HI: P2[] = [[0.42, 0], [0.32, 0.3], [-0.74, 0.34], [-0.82, 0.24], [-0.82, -0.24], [-0.74, -0.34], [0.32, -0.3]];
  g.add(mesh(hull([[LO, 0.22, 0.92], [LO, 0.42, 1], [HI, 0.62, 1]]), k.armor));
  g.add(mesh(hull([[HI, 0.62, 0.92], [HI, 0.66, 0.8]]), k.plate));
  // 앞 경사판과 빛줄, 옆 빛줄
  const nose = mesh(facePlate([[-0.3, -0.06], [0.3, -0.06], [0.24, 0.07], [-0.24, 0.07]], 0.04), k.plate, 0.68, 0.52, 0); nose.rotation.z = -0.95; g.add(nose);
  g.add(lit(new THREE.BoxGeometry(0.02, 0.025, 0.5), seam, 0.9, 0.38, 0));
  for (const s of [-1, 1]) g.add(lit(new THREE.BoxGeometry(1.3, 0.015, 0.015), seam, -0.05, 0.47, s * 0.415));
  // 바퀴 여섯 + 각진 흙받이
  for (const s of [-1, 1]) {
    for (const x of [0.55, 0, -0.55]) {
      g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.15, 12).rotateX(Math.PI / 2), k.under, x, 0.2, s * 0.43));
      g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.17, 6).rotateX(Math.PI / 2), k.plate, x, 0.2, s * 0.43));
    }
    const fend = mesh(prism([[0.92, 0.3], [0.78, 0.44], [-0.8, 0.46], [-0.92, 0.3], [-0.8, 0.36], [0.78, 0.36]], 0.06, 0.012), k.plate, 0, 0, s * 0.52);
    g.add(fend);
  }
  // 받침대: 뒤쪽 회전 고리 위 갈래 받침, 앞으로 기운 피스톤
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.1, 8), k.under, -0.3, 0.7, 0));
  g.add(lit(new THREE.TorusGeometry(0.23, 0.012, 3, 16).rotateX(Math.PI / 2), seam, -0.3, 0.74, 0));
  for (const s of [-1, 1]) g.add(mesh(prism([[-0.16, 0], [0.12, 0], [0.04, 0.24], [-0.08, 0.24]], 0.05, 0.01), k.armor, -0.3, 0.74, s * 0.12));
  // 발사 창: 받침에서 앞으로 12°쯤 치켜든 길고 뾰족한 레일. 끝은 앞코를 넘어 뻗는다
  const lance = new THREE.Group(); lance.position.set(-0.3, 0.94, 0); lance.rotation.z = 0.2; g.add(lance);
  lance.add(mesh(hullX([
    [[[0.09, 0], [0.06, 0.07], [-0.06, 0.07], [-0.09, 0], [-0.06, -0.06], [0.06, -0.06]], -0.5],
    [[[0.1, 0], [0.07, 0.08], [-0.07, 0.08], [-0.1, 0], [-0.07, -0.07], [0.07, -0.07]], -0.2],
    [[[0.07, 0], [0.04, 0.05], [-0.04, 0.05], [-0.07, 0], [-0.04, -0.05], [0.04, -0.05]], 1.05],
    [[[0.01, 0], [-0.01, 0]], 1.45],
  ]), k.armor));
  lance.add(mesh(prism([[-0.45, 0.06], [0.9, 0.04], [1.25, 0.01], [0.9, 0.08], [-0.4, 0.1]], 0.06, 0.01), k.plate));      // 윗등 판
  lance.add(lit(new THREE.BoxGeometry(1.5, 0.014, 0.014), seam, 0.35, 0.03, 0.075));
  lance.add(lit(new THREE.BoxGeometry(1.5, 0.014, 0.014), seam, 0.35, 0.03, -0.075));
  lance.add(lit(new THREE.OctahedronGeometry(0.035, 0).scale(1.6, 1, 1), tip, 1.45, 0, 0));                                 // 창끝 빛
  // 날개판: 창 뒤쪽 양옆으로 뻗은 지느러미 (위에서 보면 화살·창 모양)
  for (const s of [-1, 1]) {
    const fin = mesh(prism([[-0.5, 0], [-0.05, 0], [-0.3, 0.26], [-0.5, 0.26]], 0.025, 0.006).rotateX(-s * Math.PI / 2), k.plate, 0, 0, s * 0.08);
    lance.add(fin);
  }
  // 미사일: 창 양옆 매달이 틀에 셋씩. 가는 몸통 + 빛나는 탄두 + 꼬리 날개
  for (const s of [-1, 1]) {
    lance.add(mesh(prism([[-0.25, -0.02], [0.75, -0.02], [0.75, 0.02], [-0.25, 0.02]], 0.04, 0.008), k.under, 0, -0.02, s * 0.15));
    for (let i = 0; i < 3; i++) {
      const x = -0.1 + i * 0.32, z = s * (0.21 + (i % 2) * 0.02), y = -0.08 + (i % 2) * 0.02;
      lance.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 8).rotateZ(-Math.PI / 2), k.plate, x, y, z));
      lance.add(lit(new THREE.ConeGeometry(0.04, 0.1, 8).rotateZ(-Math.PI / 2), tip, x + 0.22, y, z));
      lance.add(mesh(new THREE.BoxGeometry(0.08, 0.1, 0.012), k.under, x - 0.15, y, z));
    }
  }
  // 받침 피스톤: 차체 앞쪽에서 창 배를 받친다
  g.updateMatrixWorld(true);
  tube(g, V(0.2, 0.66, 0), lance.localToWorld(V(0.45, -0.05, 0)), 0.035, 0.025, k.under, 6);
  // 뒤 감지판: 접힌 육각 판 + 안테나 둘
  const pan = mesh(facePlate([[-0.2, -0.12], [0.2, -0.12], [0.24, 0.02], [0.12, 0.15], [-0.12, 0.15], [-0.24, 0.02]], 0.03), k.plate, -0.82, 0.82, 0);
  pan.rotation.z = 0.5; g.add(pan);
  g.add(lit(new THREE.BoxGeometry(0.01, 0.015, 0.3), seam, -0.8, 0.84, 0));
  for (const s of [-1, 1]) tube(g, V(-0.78, 0.66, s * 0.3), V(-0.86, 1.08, s * 0.3), 0.012, 0.008, k.under, 4);
  g.add(lit(new THREE.SphereGeometry(0.03, 6, 4), glowMat(0x6ff2e2, 3), -0.86, 1.1, -0.3));
  // 위 덮개 옆 장갑 띠
  for (const s of [-1, 1]) strut(g, V(0.3, 0.64, s * 0.3), V(-0.7, 0.64, s * 0.34), [[0, 0], [1, 0], [0.95, 0.04], [0.05, 0.04]], 0.04, k.plate, V(0, 1, 0), 0.008);
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { lnx_lancer: () => lancer() };
