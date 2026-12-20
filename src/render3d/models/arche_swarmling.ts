/**
 * 아르케(공생 군체) 산란충 떼 arc_swarmling 다시 지음: 공+막대 다리 대신 작지만 생물다운 벌레.
 * 키틴 마디 몸통(머리 · 가슴 · 세 마디 배), 무릎을 높이 든 구부러진 다리 여섯, 앞으로 벌린 낫 모양 산성 턱,
 * 위로 말려 올라간 꼬리 끝 산 방울, 등 마디마다 빛 반점. 떼로 많이 나오므로 부품을 적게(삼각형 적게) 짓는다.
 * 걸음: 세 다리씩 번갈아 딛는 삼각 걸음(딛는 발은 땅에 붙어 뒤로 밀린다), 턱이 여닫히고 꼬리가 흔들린다.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다(자세 섞기).
 */
import * as THREE from 'three';
import { chitin, glowMat } from '../frontierModels';
import { TAU, V, Z, hullX, lit, mesh, ngon, prism, step, strut, type P2 } from '../shapeKit';

/** 다리 마디 윤곽 (u 0~1, 위아래 반폭): 뿌리가 굵고 끝이 뾰족 */
const FEMUR: P2[] = [[0, 0.05], [0.2, 0.065], [0.85, 0.045], [1, 0.03], [1, -0.03], [0.2, -0.045], [0, -0.04]];
const TIBIA: P2[] = [[0, 0.035], [0.3, 0.04], [1, 0], [0.3, -0.025], [0, -0.03]];

function swarmling(ph: number): THREE.Group {
  const shell = chitin(0x4a5226), belly = chitin(0x6b6a34), leg = chitin(0x343c1c), glow = glowMat(0xb8e05a, 2.4);
  const g = new THREE.Group();
  const walk = ph >= 0 && ph < 1, t = walk ? ph : 0;
  const STRIDE = 0.44, DUTY = 0.6;
  const y = 0.36 + (walk ? 0.025 * Math.cos(t * TAU * 2) : 0);
  const body = new THREE.Group(); body.position.set(0, y, 0); body.rotation.y = walk ? 0.05 * Math.sin(t * TAU) : 0; body.scale.setScalar(1.1); g.add(body);
  // 머리: 앞이 좁은 납작한 마디, 빛나는 겹눈 둘
  const H = ngon(6, 0.15, 0.1, Math.PI / 6);
  body.add(mesh(hullX([[H, 0.3, 0.8], [H, 0.42, 1, 0.01], [H, 0.56, 0.62, -0.02]]), shell));
  for (const s of [-1, 1]) body.add(lit(new THREE.OctahedronGeometry(0.035, 0), glow, 0.5, 0.05, s * 0.09));
  // 산성 턱: 낫 모양 두 짝이 앞으로 벌렸다 오므린다
  const bite = walk ? 0.25 + 0.2 * Math.sin(t * TAU * 2) : 0.3;
  for (const s of [-1, 1]) {
    const j = new THREE.Group(); j.position.set(0.54, -0.04, s * 0.07); j.rotation.y = -s * bite; body.add(j);
    j.add(mesh(prism([[0, -0.03], [0.14, -0.02], [0.24, 0.04 * s], [0.2, 0.09 * s], [0.18, 0.02 * s], [0.02, 0.03]].map(([a, b]) => [a, b] as P2), 0.03, 0.006).rotateX(-Math.PI / 2), belly));
  }
  // 가슴: 등이 솟은 마디
  const T = ngon(8, 0.2, 0.13, Math.PI / 8);
  body.add(mesh(hullX([[T, 0.02, 0.8], [T, 0.15, 1, 0.02], [T, 0.3, 0.85, 0.01]]), shell));
  // 배: 뒤로 갈수록 작아지며 살짝 들린 세 마디 (마디 사이에 배 쪽 밝은 띠)
  const A = ngon(8, 0.22, 0.15, Math.PI / 8);
  const segs: Array<[number, number, number]> = [[-0.02, 1.05, 0.03], [-0.24, 0.92, 0.06], [-0.44, 0.72, 0.1]];
  segs.forEach(([x, k, dy], i) => {
    body.add(mesh(hullX([[A, x + 0.02, k * 0.85, dy], [A, x - 0.08, k, dy + 0.01], [A, x - 0.18, k * 0.8, dy + 0.02]]), shell));
    body.add(mesh(hullX([[A, x - 0.03, k * 0.72, dy - 0.04], [A, x - 0.14, k * 0.7, dy - 0.03]]), belly));
    body.add(lit(new THREE.OctahedronGeometry(0.04 - i * 0.006, 0).scale(1.3, 0.5, 1), glow, x - 0.08, dy + 0.155 * k, (i % 2 ? -1 : 1) * 0.05));
  });
  // 꼬리: 위로 말려 올라간 세 마디 + 끝 산 방울 (걸을 때 흔들린다)
  const wag = walk ? Math.sin(t * TAU) : 0;
  const c0 = V(-0.6, 0.12, 0), c1 = V(-0.74, 0.28, wag * 0.04), c2 = V(-0.74, 0.4, wag * 0.07), c3 = V(-0.62, 0.46, wag * 0.09);
  strut(body, c0, c1, [[0, 0.07], [1, 0.05], [1, -0.05], [0, -0.07]], 0.11, shell, Z, 0.01);
  strut(body, c1, c2, [[0, 0.05], [1, 0.04], [1, -0.04], [0, -0.05]], 0.08, shell, Z, 0.008);
  strut(body, c2, c3, [[0, 0.04], [1, 0.0], [0, -0.035]], 0.06, belly, Z, 0.006);
  body.add(lit(new THREE.OctahedronGeometry(0.05, 0), glow, c3.x + 0.02, c3.y, c3.z));
  // 다리 여섯: 가슴 옆에서 나와 무릎을 몸보다 높이 들고 바깥 아래로 꺾인다. 세 다리씩 번갈아 딛는다
  g.updateMatrixWorld(true);
  const XS: Array<[number, number]> = [[0.24, 0.66], [0.15, 0.12], [0.05, -0.5]];   // 뿌리 x, 발 x
  XS.forEach(([hx, fx], i) => {
    for (const s of [-1, 1]) {
      const off = (i + (s > 0 ? 0 : 1)) % 2 ? 0.5 : 0;
      const [dx, up] = step(ph, off, STRIDE, 0.14, DUTY);
      const hip = body.localToWorld(V(hx, -0.02, s * 0.13));
      const foot = V(fx + dx, up, s * 0.6);
      const knee = V(hip.x * 0.4 + foot.x * 0.6, y + 0.2 + up * 0.5, s * 0.4);
      strut(g, hip, knee, FEMUR, 0.06, shell, V(0, 1, 0), 0.008);
      strut(g, knee, foot, TIBIA, 0.045, leg, V(0, 1, 0), 0.006);
    }
  });
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { arc_swarmling: swarmling };
