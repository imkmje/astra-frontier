/**
 * 크쉬르 병력 다시 지음 (5.62: 개미·전갈·거미처럼 보이던 모양 → 뿔 달린 네발 사냥짐승).
 * 한 무리로 보이는 것: 검붉은 가죽 · 그을린 등판 · 뼈빛 뿔과 엄니 · 판 틈의 잉걸불.
 *  - 송곳턱: 마르고 긴 사냥개 몸. 아래턱에서 앞으로 뻗은 긴 엄니 한 쌍, 뒤로 누운 뿔.
 *  - 가시 투척꾼: 어깨가 높은 땅딸막한 몸. 등에 부채처럼 선 긴 가시, 몸을 숙이며 하나를 튕겨 보낸다.
 *  - 덫거미: 땅에 납작 붙은 넓은 몸, 옆으로 벌린 다리. 등에 감아 둔 빛나는 실타래.
 *  - 대턱 거수: 기둥 다리에 몸의 절반이 턱인 거수. 숫양처럼 말린 뿔, 목구멍의 잉걸불.
 * 미친 심층 무리(cd_jaw 등)도 deepModels 에서 이 모양을 빌려 쓴다.
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { V, hullX, lit, kitMat, mesh, ngon, tube } from '../shapeKit';
import { backPlates, beast, eyes, hideMat, horn, skull, teeth } from '../beastKit';

const mats = () => ({
  hide: hideMat(0x7a3022), hide2: hideMat(0x4c1f18), plate: hideMat(0x33191a, 0.5, 0.15), bone: hideMat(0xe0c79c, 0.55), claw: hideMat(0xcdb287, 0.55),
  glow: kitMat(glowMat(0xff6a22, 2.2)),
});

function jaw(ph: number): THREE.Group {
  const M = mats(), B = beast(ph, { y: 0.78, fore: 0.46, hind: -0.5, hipZ: 0.17, footZ: 0.2, thigh: 0.115, shin: 0.052, paw: 0.12, stride: 0.8, duty: 0.55, lift: 0.18,
    torso: [[-0.66, 0.12, 0.13, 0.02], [-0.46, 0.19, 0.19, 0], [-0.08, 0.14, 0.14, 0.04], [0.32, 0.23, 0.26, 0], [0.6, 0.15, 0.17, 0.06]],
    head: [0.88, 0.2], neck: [0.17, 0.13], tail: 0.6, tailR: 0.06, tailUp: 0.14, lunge: 0.36 }, M);
  backPlates(B.b, 6, 0.46, 0.2, (i) => 0.2 - Math.abs(i - 1) * 0.018, (i) => 0.26 - Math.abs(i - 1.5) * 0.035, 0.17, M.plate, M.glow);
  const J = skull(B, 0.15, 0.4, M, 0.8, 0.12);
  B.h.add(mesh(hullX([[ngon(6, 0.13, 0.05), -0.12, 1, 0.12], [ngon(6, 0.11, 0.045), 0.14, 1, 0.13], [ngon(6, 0.045, 0.03), 0.4, 1, 0.045]]), M.plate));
  eyes(B.h, 0.13, 0.07, 0.13, 0.034, M.glow);
  for (const s of [-1, 1]) {
    horn(B.h, [V(-0.04, 0.12, s * 0.09), V(-0.22, 0.24, s * 0.17), V(-0.44, 0.26, s * 0.2), V(-0.62, 0.36, s * 0.18)], 0.045, M.bone);
    horn(J, [V(0.16, -0.04, s * 0.1), V(0.38, 0.0, s * 0.19), V(0.6, 0.1, s * 0.17), V(0.74, 0.24, s * 0.1)], 0.048, M.bone);   // 송곳 같은 엄니
  }
  teeth(B.h, [0.24, 0.33], -0.1, () => 0.05, 0.1, 0.018, M.bone, false);
  return B.g;
}

function thrower(ph: number): THREE.Group {
  const M = mats(), B = beast(ph, { y: 0.74, fore: 0.36, hind: -0.42, hipZ: 0.22, footZ: 0.25, thigh: 0.14, shin: 0.07, paw: 0.14, stride: 0.66, duty: 0.6, lift: 0.14,
    torso: [[-0.62, 0.16, 0.15, -0.04], [-0.4, 0.26, 0.25, 0], [0.1, 0.3, 0.34, 0.08], [0.42, 0.22, 0.25, 0.06]],
    head: [0.72, 0.02], neck: [0.2, 0.15], tail: 0.26, tailR: 0.07, tailUp: 0.03, lunge: 0.12, rear: 1.5 }, M);
  const { b, h, k } = B, J = skull(B, 0.16, 0.36, M, 0.35, 0.08, 0.55);
  h.add(mesh(hullX([[ngon(6, 0.14, 0.05), -0.12, 1, 0.12], [ngon(6, 0.09, 0.04), 0.3, 1, 0.06]]), M.plate));
  eyes(h, 0.12, 0.07, 0.14, 0.032, M.glow); teeth(J, [0.2, 0.29], 0.03, () => 0.07, 0.1, 0.02, M.bone, true);
  for (const s of [-1, 1]) horn(h, [V(-0.05, 0.1, s * 0.12), V(-0.12, 0.2, s * 0.24), V(0.0, 0.32, s * 0.3)], 0.04, M.bone);
  b.add(mesh(hullX([[ngon(8, 0.2, 0.08), -0.42, 1, 0.2], [ngon(8, 0.27, 0.12), 0.05, 1, 0.33], [ngon(8, 0.18, 0.08), 0.34, 1, 0.26]]), M.plate));
  // 등가시 부채: 앞으로 튕기면 다발이 함께 선다. 가운데 하나는 날아갔다가 다시 돋는다
  const F = new THREE.Group(); F.position.set(-0.05, 0.36, 0); F.rotation.z = k.n(0.62, 1.0, -0.12); b.add(F);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) {
    const a = (i / 4 - 0.5) * (1.5 - r * 0.25), len = (0.98 - Math.abs(a) * 0.22) * (r ? 0.78 : 1), q = new THREE.Group(); q.position.set(r ? -0.24 : 0, r ? -0.06 : 0, Math.sin(a) * 0.17); q.rotation.set(a * 0.85, 0, r * 0.28); F.add(q);
    if (!r && i === 2) q.scale.setScalar(1 - 0.96 * k.n(0, 0, 1, 0));
    q.add(mesh(new THREE.CylinderGeometry(0.02, 0.036, len * 0.72, 5).translate(0, len * 0.36, 0), M.bone)); q.add(lit(new THREE.ConeGeometry(0.03, len * 0.3, 5).translate(0, len * 0.86, 0), M.glow));
  }
  return B.g;
}

function trapper(ph: number): THREE.Group {
  const M = mats(), B = beast(ph, { y: 0.5, fore: 0.44, hind: -0.5, hipZ: 0.32, footZ: 0.62, thigh: 0.13, shin: 0.075, paw: 0.17, stride: 0.5, duty: 0.64, lift: 0.1, splay: 1.6,
    torso: [[-0.78, 0.2, 0.13, -0.02], [-0.45, 0.4, 0.21, 0], [0.12, 0.44, 0.24, 0.02], [0.5, 0.3, 0.18, 0]],
    head: [0.8, 0.02], neck: [0.2, 0.18], tail: 0.6, tailR: 0.12, tailUp: -0.03, lunge: 0.14, rear: 1.3 }, M);
  const { b, h, k } = B, J = skull(B, 0.2, 0.42, M, 0.8, 0.08, 0.75);
  h.add(mesh(hullX([[ngon(7, 0.2, 0.06), -0.16, 1, 0.13], [ngon(7, 0.17, 0.05), 0.12, 1, 0.16], [ngon(7, 0.13, 0.035), 0.42, 1, 0.06]]), M.plate));
  eyes(h, 0.16, 0.1, 0.19, 0.036, M.glow); teeth(h, [0.18, 0.28, 0.38], -0.13, (i) => 0.13 - i * 0.012, 0.1, 0.02, M.bone, false); teeth(J, [0.24, 0.34], 0.05, () => 0.1, 0.1, 0.02, M.bone, true);
  for (const s of [-1, 1]) horn(h, [V(-0.08, 0.12, s * 0.15), V(-0.26, 0.16, s * 0.28), V(-0.46, 0.12, s * 0.3)], 0.045, M.bone);
  // 어깨에서 엉덩이까지 덮은 넓은 등판, 가장자리로 뻗은 뼈 가시
  for (let i = 0; i < 4; i++) {
    const x = 0.4 - i * 0.3, w = [0.34, 0.45, 0.43, 0.3][i];
    b.add(mesh(hullX([[ngon(8, w * 0.92, 0.1), x - 0.2, 1, 0.18], [ngon(8, w, 0.13), x + 0.12, 1, 0.14]]), M.plate));
    for (const s of [-1, 1]) horn(b, [V(x, 0.12, s * w * 0.9), V(x - 0.1, 0.12, s * (w + 0.12)), V(x - 0.24, 0.08, s * (w + 0.18))], 0.035, M.bone, 5);
  }
  // 실타래: 등 위에 뼈 심을 두고 감아 둔 빛나는 실. 쏠 때 위로 들린다
  const T = new THREE.Group(); T.position.set(-0.12, 0.38 + k.n(0, 0.1, 0.02), 0); T.rotation.z = k.n(0, 0.35, -0.3); b.add(T);
  T.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.62, 7).rotateX(Math.PI / 2), M.bone));
  for (let i = 0; i < 5; i++) T.add((i % 2 ? mesh : lit)(new THREE.TorusGeometry(0.13 + (i === 2 ? 0.03 : 0), 0.05, 5, 12), i % 2 ? M.bone : M.glow, 0, 0, (i - 2) * 0.09));
  return B.g;
}

function maw(ph: number): THREE.Group {
  const M = mats(), B = beast(ph, { y: 1.25, fore: 0.7, hind: -0.95, hipZ: 0.46, footZ: 0.52, thigh: 0.27, shin: 0.16, paw: 0.3, stride: 1.05, duty: 0.62, lift: 0.22,
    torso: [[-1.3, 0.3, 0.3, 0], [-0.9, 0.5, 0.48, 0.02], [0.1, 0.62, 0.66, 0.16], [0.75, 0.55, 0.56, 0.16]],
    head: [1.3, 0.2], neck: [0.52, 0.48], tail: 0.8, tailR: 0.18, tailUp: 0.06, lunge: 0.4 }, M);
  const { b, h, k } = B;
  backPlates(b, 6, 0.75, 0.36, (i) => [0.68, 0.76, 0.72, 0.62, 0.52, 0.42][i], (i) => 0.8 - Math.abs(i - 1) * 0.11, 0.42, M.plate, M.glow);
  // 머리: 넓적한 위턱 + 크게 벌어지는 아래턱, 사이로 잉걸불 목구멍
  h.add(mesh(hullX([[ngon(8, 0.5, 0.42), -0.35, 1, 0.08], [ngon(8, 0.54, 0.38), 0.25, 1, 0.16], [ngon(8, 0.4, 0.2), 1.05, 1, 0.12]]), M.hide));
  h.add(mesh(hullX([[ngon(7, 0.44, 0.1), -0.3, 1, 0.46], [ngon(7, 0.42, 0.1), 0.25, 1, 0.5], [ngon(7, 0.26, 0.07), 1.04, 1, 0.28]]), M.plate));
  h.add(lit(new THREE.SphereGeometry(1, 10, 7).scale(0.34, 0.22, 0.34), M.glow, 0.2, -0.16, 0));
  eyes(h, 0.42, 0.34, 0.44, 0.075, M.glow);
  const J = new THREE.Group(); J.position.set(-0.05, -0.2, 0); J.rotation.z = k.n(-0.3 + Math.sin(B.a) * 0.04, -0.95, -0.08, -0.9); h.add(J);
  J.add(mesh(hullX([[ngon(8, 0.48, 0.2), -0.15], [ngon(8, 0.52, 0.2), 0.6, 1, -0.02], [ngon(8, 0.36, 0.13), 1.15, 1, 0.02]]), M.hide2, 0, -0.12, 0));
  teeth(h, [0.5, 0.7, 0.9], -0.13, (i) => 0.4 - i * 0.05, 0.26, 0.055, M.bone, false);
  teeth(J, [0.5, 0.72, 0.92], 0.12, (i) => 0.42 - i * 0.05, 0.26, 0.055, M.bone, true);
  for (const s of [-1, 1]) {
    horn(J, [V(1.0, 0.0, s * 0.3), V(1.2, 0.16, s * 0.42), V(1.26, 0.46, s * 0.42)], 0.09, M.bone);   // 아래 엄니
    // 숫양처럼 말린 뿔
    horn(h, [V(0.0, 0.46, s * 0.34), V(-0.3, 0.66, s * 0.6), V(-0.5, 0.42, s * 0.82), V(-0.3, 0.1, s * 0.92), V(0.08, 0.08, s * 0.9), V(0.3, 0.28, s * 0.86)], 0.17, M.bone, 7);
    tube(b, V(0.55, 0.1, s * 0.5), V(0.2, 0.45, s * 0.62), 0.2, 0.12, M.plate, 7);
  }
  return B.g;
}

export const KSHIR_BEASTS = { jaw, thrower, trapper, maw };
