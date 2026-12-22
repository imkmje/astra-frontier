/**
 * 공생 사령관 세 명의 병력 다시 지음 (5.65): 개미·애벌레·날벌레 모양을 네발짐승으로 바꾼다.
 * 아르케(누런 올리브 가죽 + 연둣빛 산): arc_swarmling·arc_spawnling 산란충 / arc_hornbug 산성 뿔벌레 / arc_carrier 운반수 / arc_mother 거대 모체
 * 셀린(보랏빛 회색 가죽 + 자줏빛): sel_stalker 추적충 / sel_spitter 산성 분사충 / sel_broodmother 포자낭 / sel_behemoth 거각충 / sel_broodling 새끼
 * 베스파(검붉은 포도주빛 가죽 + 분홍빛): ves_larva 기생 유충 / ves_stinger 독침 사수 / ves_host 숙주 거수 / ves_queen 기생 여왕
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { TAU, V, hullX, kitMat, lit, mesh, ngon, tube } from '../shapeKit';
import { backPlates, beast, eyes, hideMat, horn, skull, teeth, type Beast, type BeastSpec } from '../beastKit';

const pal = (a: number, b: number, c: number, p: number, g: number, k: number) => ({ hide: hideMat(a), hide2: hideMat(b), claw: hideMat(c, 0.45), plate: hideMat(p, 0.55), glow: kitMat(glowMat(g, k)) });
type Pal = ReturnType<typeof pal>;
const arche = () => pal(0x7d7446, 0x534c30, 0xe6dcb0, 0x3f4a2c, 0xc6f04a, 1.3);
const selin = () => pal(0x7a6a8e, 0x514463, 0xe8dcec, 0x3c2f52, 0xd08cff, 1.5);
const vespa = () => pal(0x6b3348, 0x452030, 0xf0d8dc, 0x2f1722, 0xff78bc, 1.5);

/** 떼로 나오는 작은 짐승 셋이 함께 쓰는 틀 */
const PUP: BeastSpec = { y: 0.46, fore: 0.27, hind: -0.3, hipZ: 0.17, footZ: 0.21, thigh: 0.09, shin: 0.05, paw: 0.09, stride: 0.52, duty: 0.52, lift: 0.13, lite: true,
  torso: [[-0.46, 0.12, 0.11, 0.01], [-0.15, 0.21, 0.19, 0.02], [0.2, 0.23, 0.21, 0.02], [0.4, 0.14, 0.15, 0.04]], head: [0.52, 0.08], neck: [0.15, 0.14], tail: 0.34, tailR: 0.055, tailUp: 0.06, lunge: 0.3 };
function pupHead(B: Beast, m: Pal, r: number, len: number): THREE.Group {
  const { h, k } = B; h.add(mesh(hullX([[ngon(6, r, r * 0.9), -r * 0.8], [ngon(6, r * 0.95, r * 0.85), r * 0.3], [ngon(6, r * 0.45, r * 0.35), len, 1, -r * 0.15]]), m.hide));
  const J = new THREE.Group(); J.position.set(0, -r * 0.5, 0); J.rotation.z = k.n(-0.12, -0.85, -0.04, -0.8); h.add(J); J.add(mesh(hullX([[ngon(6, r * 0.7, r * 0.25), -r * 0.2], [ngon(6, r * 0.38, r * 0.16), len * 0.85]]), m.hide2));
  for (const s of [-1, 1]) h.add(lit(new THREE.OctahedronGeometry(r * 0.2, 0).scale(1.5, 0.8, 0.8), m.glow, r * 0.35, r * 0.35, s * r * 0.82));
  return J;
}

/* ───────────── 아르케 ───────────── */
function swarmling(ph: number): THREE.Group {
  const m = arche(), B = beast(ph, PUP, m), J = pupHead(B, m, 0.16, 0.36);
  // 멧돼지 새끼: 위로 굽은 엄니와 등줄기 갈기, 턱에 고인 산
  for (const s of [-1, 1]) J.add(mesh(new THREE.ConeGeometry(0.032, 0.2, 4).rotateZ(-0.35), m.claw, 0.22, 0.1, s * 0.09));
  J.add(lit(new THREE.OctahedronGeometry(0.05, 0), m.glow, 0.14, 0.03, 0));
  for (let i = 0; i < 4; i++) B.b.add(mesh(new THREE.ConeGeometry(0.06, 0.26 - Math.abs(i - 1) * 0.04, 4).rotateZ(0.6), m.plate, 0.26 - i * 0.18, 0.28, 0));
  return B.g;
}
function hornbeast(ph: number): THREE.Group {
  const m = arche(), B = beast(ph, { y: 0.88, fore: 0.44, hind: -0.5, hipZ: 0.22, footZ: 0.25, thigh: 0.16, shin: 0.075, paw: 0.14, stride: 0.78, duty: 0.6, lift: 0.18,
    torso: [[-0.72, 0.18, 0.18, 0.02], [-0.4, 0.3, 0.29, 0.02], [0.2, 0.32, 0.33, 0.04], [0.56, 0.22, 0.25, 0.1]], head: [0.82, 0.36], neck: [0.22, 0.17], tail: 0.3, tailR: 0.06, tailUp: 0.02, lunge: 0.1, rear: 1.5 }, m), { b, h, k } = B;
  skull(B, 0.18, 0.42, m, 0.2, 0.02, 0.6); eyes(h, 0.14, 0.05, 0.17, 0.035, m.glow);
  // 가젤처럼 솟아 앞으로 굽은 두 뿔이 산 방울을 받친다
  for (const s of [-1, 1]) horn(h, [V(-0.04, 0.13, s * 0.09), V(-0.2, 0.5, s * 0.22), V(-0.08, 0.86, s * 0.24), V(0.26, 1.08, s * 0.12)], 0.085, m.claw, 6);
  const r = k.n(0.13 + 0.012 * Math.sin(B.a) + 0.012 * B.breath, 0.24, 0.05); h.add(lit(new THREE.IcosahedronGeometry(r, 1), m.glow, 0.24, 0.98, 0));
  backPlates(b, 4, 0.36, 0.26, (i) => [0.32, 0.33, 0.31, 0.26][i], (i) => 0.3 - i * 0.04, 0.2, m.plate, m.glow);
  return B.g;
}
function carrier(ph: number): THREE.Group {
  const m = arche(), B = beast(ph, { y: 0.98, fore: 0.62, hind: -0.72, hipZ: 0.4, footZ: 0.44, thigh: 0.23, shin: 0.13, paw: 0.22, stride: 0.8, duty: 0.64, lift: 0.14,
    torso: [[-1.02, 0.3, 0.28, 0], [-0.66, 0.5, 0.42, 0], [0.3, 0.52, 0.46, 0.04], [0.76, 0.36, 0.38, 0.06]], head: [1.08, 0.04], neck: [0.34, 0.26], tail: 0.4, tailR: 0.09, tailUp: 0, lunge: 0.3 }, m), { b, h } = B;
  skull(B, 0.27, 0.52, m, 0.4, 0.04, 0.66); eyes(h, 0.2, 0.08, 0.25, 0.042, m.glow);
  // 들소의 넓은 뿔
  h.add(mesh(new THREE.BoxGeometry(0.22, 0.14, 0.42), m.plate, 0, 0.24, 0));
  for (const s of [-1, 1]) horn(h, [V(0, 0.24, s * 0.18), V(0.0, 0.2, s * 0.5), V(0.1, 0.4, s * 0.68), V(0.2, 0.62, s * 0.62)], 0.1, m.claw, 6);
  // 등의 둥지: 가지를 엮은 테 안에서 새끼 넷이 고개를 내민다
  for (const y of [0.44, 0.56]) { const o = mesh(new THREE.TorusGeometry(0.5, 0.085, 5, 12).rotateX(Math.PI / 2).scale(1.3, 1, 1), m.plate, -0.16, y, 0); o.rotation.y = y; b.add(o); }
  b.add(mesh(new THREE.CylinderGeometry(0.5, 0.42, 0.1, 10).scale(1.25, 1, 1), m.hide2, -0.16, 0.44, 0));
  [[0.2, 0.2], [0.16, -0.24], [-0.42, 0.24], [-0.46, -0.18]].forEach(([x, z], i) => { const p = new THREE.Group(); p.position.set(x, 0.62 + 0.03 * Math.sin(B.a * 2 + i * 1.6), z); p.rotation.set(0, [-0.4, 0.5, -1.0, 0.9][i], 0.15); b.add(p);
    p.add(mesh(new THREE.IcosahedronGeometry(0.2, 0).scale(1.1, 0.8, 0.9), m.hide, -0.1, -0.02, 0)); p.add(mesh(hullX([[ngon(6, 0.13, 0.12), -0.08], [ngon(6, 0.13, 0.11), 0.08], [ngon(6, 0.06, 0.05), 0.28, 1, -0.02]]), m.hide, 0.02, 0.14, 0));
    for (const s of [-1, 1]) { p.add(lit(new THREE.OctahedronGeometry(0.03, 0), m.glow, 0.12, 0.2, s * 0.1)); p.add(mesh(new THREE.ConeGeometry(0.035, 0.13, 4).rotateZ(0.6), m.plate, -0.02, 0.28, s * 0.07)); } });
  return B.g;
}
function mother(ph: number): THREE.Group {
  const m = arche(), B = beast(ph, { y: 1.5, fore: 0.9, hind: -1.0, hipZ: 0.56, footZ: 0.66, thigh: 0.38, shin: 0.24, paw: 0.4, stride: 1.0, duty: 0.66, lift: 0.2,
    torso: [[-1.5, 0.36, 0.34, -0.1], [-1.0, 0.64, 0.56, -0.02], [0.2, 0.78, 0.78, 0.16], [0.95, 0.56, 0.6, 0.16]], head: [1.46, 0.12], neck: [0.52, 0.4], tail: 0.7, tailR: 0.18, tailUp: 0, lunge: 0.42, rear: 1.9 }, m), { b, h } = B;
  const J = skull(B, 0.42, 0.88, m, 0.7, 0.08, 0.68); eyes(h, 0.34, 0.12, 0.4, 0.06, m.glow); teeth(h, [0.5, 0.68], -0.28, () => 0.24, 0.16, 0.04, m.claw, false);
  // 두 쌍의 엄니와 이마판, 턱에 고인 산
  h.add(mesh(hullX([[ngon(8, 0.44, 0.16), -0.3, 1, 0.3], [ngon(8, 0.36, 0.1), 0.42, 1, 0.24]]), m.plate));
  for (const s of [-1, 1]) for (const [x, l] of [[0.5, 1], [0.22, 0.66]] as const) horn(J, [V(x, 0.02, s * 0.27), V(x + 0.26 * l, 0.14 * l, s * (0.27 + 0.26 * l)), V(x + 0.4 * l, 0.5 * l, s * (0.27 + 0.3 * l)), V(x + 0.34 * l, 0.86 * l, s * (0.27 + 0.2 * l))], 0.1 * (0.6 + 0.4 * l), m.claw, 6);
  J.add(lit(new THREE.SphereGeometry(1, 8, 5).scale(0.32, 0.07, 0.2), m.glow, 0.3, 0.06, 0));
  backPlates(b, 6, 0.85, 0.36, (i) => [0.66, 0.84, 0.88, 0.76, 0.6, 0.46][i], (i) => 0.9 - Math.abs(i - 1.5) * 0.13, 0.5, m.plate, m.glow);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) horn(b, [V(0.7 - i * 0.46, 0.52, s * (0.62 - i * 0.05)), V(0.55 - i * 0.46, 0.84, s * (0.98 - i * 0.07)), V(0.3 - i * 0.46, 1.16, s * (1.06 - i * 0.08))], 0.12, m.claw, 5);
  return B.g;
}

/* ───────────── 셀린 ───────────── */
function broodling(ph: number): THREE.Group {
  const m = selin(), B = beast(ph, PUP, m); pupHead(B, m, 0.15, 0.36);
  for (const s of [-1, 1]) { B.h.add(mesh(new THREE.ConeGeometry(0.055, 0.28, 4).rotateZ(0.9), m.plate, -0.12, 0.17, s * 0.1)); B.b.add(mesh(new THREE.ConeGeometry(0.05, 0.36, 4).rotateZ(0.95), m.claw, 0.08, 0.26, s * 0.12)); }
  return B.g;
}
function stalker(ph: number): THREE.Group {
  const m = selin(), B = beast(ph, { y: 0.8, fore: 0.48, hind: -0.54, hipZ: 0.19, footZ: 0.22, thigh: 0.16, shin: 0.075, paw: 0.14, stride: 0.95, duty: 0.52, lift: 0.2,
    torso: [[-0.72, 0.14, 0.14, 0.02], [-0.42, 0.23, 0.22, 0.02], [0, 0.19, 0.18, 0.05], [0.36, 0.28, 0.29, 0.02], [0.62, 0.18, 0.2, 0.07]], head: [0.84, 0.14], neck: [0.2, 0.17], tail: 0.95, tailR: 0.07, tailUp: 0.06, lunge: 0.44 }, m), { b, h, k } = B;
  const J = skull(B, 0.18, 0.46, m, 0.95, 0.06, 0.5); eyes(h, 0.14, 0.05, 0.17, 0.035, m.glow); teeth(h, [0.28, 0.38], -0.12, (i) => 0.11 - i * 0.02, 0.14, 0.022, m.claw, false); teeth(J, [0.3], 0.04, () => 0.09, 0.1, 0.02, m.claw, true);
  for (const s of [-1, 1]) {
    h.add(mesh(new THREE.ConeGeometry(0.06, 0.32, 4).rotateZ(1.1), m.plate, -0.18, 0.18, s * 0.12));
    // 어깨에서 뒤로 누운 긴 뼈날 한 쌍: 덮칠 때 앞으로 꺾인다
    const o = new THREE.Group(); o.position.set(0.34, 0.24, s * 0.16); o.rotation.z = k.n(0, 0.35, -1.0); b.add(o); horn(o, [V(0, 0, 0), V(-0.24, 0.34, s * 0.12), V(-0.72, 0.46, s * 0.16), V(-1.1, 0.34, s * 0.12)], 0.07, m.claw, 5);
  }
  for (const s of [-1, 1]) b.add(lit(new THREE.BoxGeometry(0.42, 0.03, 0.02), m.glow, 0.1, 0.08, s * 0.235));
  backPlates(b, 5, 0.42, 0.2, (i) => [0.27, 0.24, 0.2, 0.2, 0.18][i], () => 0.12, 0.13, m.plate);
  return B.g;
}
function spitter(ph: number): THREE.Group {
  const m = selin(), acid = kitMat(glowMat(0xb0e85a, 1.2)), B = beast(ph, { y: 0.66, fore: 0.4, hind: -0.44, hipZ: 0.24, footZ: 0.32, thigh: 0.14, shin: 0.08, paw: 0.14, stride: 0.56, duty: 0.62, lift: 0.12, splay: 0.6,
    torso: [[-0.62, 0.17, 0.15, 0], [-0.3, 0.29, 0.25, 0.02], [0.2, 0.28, 0.26, 0.04], [0.5, 0.19, 0.2, 0.08]], head: [0.86, 0.62], neck: [0.19, 0.13], tail: 0.8, tailR: 0.1, tailUp: 0.03, lunge: 0.06, rear: 1.7 }, m), { b, h, k } = B;
  // 목을 곧추세운 도마뱀: 목 옆의 넓은 볏이 뱉기 앞서 활짝 펴진다
  const J = skull(B, 0.16, 0.44, m, 0.75, 0.05, 0.6); eyes(h, 0.12, 0.05, 0.15, 0.034, acid); J.add(lit(new THREE.SphereGeometry(1, 8, 6).scale(0.12, k.n(0.09, 0.19, 0.05), 0.12), acid, 0.02, -0.12, 0));
  for (const s of [-1, 1]) { const f = new THREE.Group(); f.position.set(-0.1, -0.02, s * 0.1); f.rotation.y = s * k.n(0.75, 0.05, 0.3); h.add(f);
    for (let i = 0; i < 4; i++) { const t = -0.55 + i * 0.5; f.add(mesh(new THREE.ConeGeometry(0.1, 0.62, 3).scale(0.25, 1, 1).translate(0, 0.31, 0).rotateX(s * (Math.PI / 2 - t)), i % 2 ? m.plate : m.hide2)); f.add(lit(new THREE.OctahedronGeometry(0.03, 0), m.glow, 0, Math.sin(t) * 0.6, s * Math.cos(t) * 0.6)); } }
  backPlates(b, 5, 0.34, 0.22, (i) => [0.28, 0.27, 0.25, 0.2, 0.15][i], (i) => 0.2 - i * 0.02, 0.16, m.plate);
  return B.g;
}
function sporeBack(ph: number): THREE.Group {
  const m = selin(), stem = hideMat(0xe4d6e8, 0.6), B = beast(ph, { y: 0.74, fore: 0.52, hind: -0.6, hipZ: 0.44, footZ: 0.54, thigh: 0.2, shin: 0.14, paw: 0.2, stride: 0.46, duty: 0.7, lift: 0.1, splay: 0.6,
    torso: [[-0.95, 0.3, 0.2, -0.02], [-0.55, 0.54, 0.34, 0], [0.35, 0.54, 0.36, 0.02], [0.72, 0.32, 0.24, 0.04]], head: [1.06, 0.1], neck: [0.24, 0.2], tail: 0.36, tailR: 0.1, tailUp: 0 }, m), { b, h } = B;
  skull(B, 0.22, 0.36, m, 0.3, 0.02, 0.7); eyes(h, 0.16, 0.07, 0.2, 0.038, m.glow);
  // 거북 등딱지 위의 버섯밭: 갓 밑에서 빛 포자가 새어 나온다
  b.add(mesh(new THREE.SphereGeometry(1, 10, 5, 0, TAU, 0, 1.5).scale(0.92, 0.52, 0.68), m.plate, -0.12, 0.14, 0));
  for (const [x, z, l, r] of [[0.02, 0, 0.72, 0.4], [0.42, 0.22, 0.42, 0.24], [0.36, -0.3, 0.5, 0.27], [-0.44, 0.3, 0.5, 0.3], [-0.5, -0.22, 0.6, 0.31], [-0.82, 0.05, 0.36, 0.2]] as const) {
    const y = 0.52 - (x * x + z * z) * 0.32, p = 1 + 0.05 * Math.sin(B.a + x * 5) + 0.05 * B.breath; tube(b, V(x * 0.9, y, z * 0.9), V(x, y + l, z), r * 0.34, r * 0.24, stem, 6);
    b.add(mesh(new THREE.SphereGeometry(1, 9, 4, 0, TAU, 0, 1.55).scale(r * p, r * 0.62, r * p), m.hide, x, y + l, z)); b.add(lit(new THREE.CylinderGeometry(r * 0.86, r * 0.5, r * 0.14, 9), m.glow, x, y + l - r * 0.03, z)); }
  return B.g;
}
function behemoth(ph: number): THREE.Group {
  const m = selin(), B = beast(ph, { y: 1.08, fore: 0.66, hind: -0.66, hipZ: 0.44, footZ: 0.54, thigh: 0.3, shin: 0.2, paw: 0.34, stride: 0.72, duty: 0.66, lift: 0.18,
    torso: [[-0.98, 0.26, 0.24, -0.14], [-0.6, 0.42, 0.38, -0.08], [0.25, 0.62, 0.62, 0.12], [0.74, 0.44, 0.48, 0.1]], head: [1.08, 0.04], neck: [0.38, 0.28], tail: 0.36, tailR: 0.12, tailUp: 0, lunge: 0.4, rear: 1.9 }, m), { b, h } = B;
  skull(B, 0.28, 0.5, m, 0.4, 0.04, 0.72); eyes(h, 0.24, 0.02, 0.27, 0.042, m.glow);
  // 이마에서 양옆으로 말려 내려온 숫양 뿔
  h.add(mesh(hullX([[ngon(8, 0.34, 0.16), -0.24, 1, 0.22], [ngon(8, 0.28, 0.12), 0.34, 1, 0.18]]), m.claw));
  for (const s of [-1, 1]) horn(h, [V(-0.02, 0.24, s * 0.24), V(-0.36, 0.36, s * 0.46), V(-0.5, 0.02, s * 0.62), V(-0.2, -0.28, s * 0.64), V(0.16, -0.14, s * 0.6)], 0.14, m.claw, 7);
  // 어깨를 덮는 겹갑각
  for (let i = 0; i < 4; i++) { const o = mesh(new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, 1.35).scale(0.44, 0.5, [0.62, 0.74, 0.64, 0.46][i]), m.plate, 0.5 - i * 0.4, [0.28, 0.24, 0.12, -0.02][i], 0); o.rotation.z = 0.2 + i * 0.05; b.add(o);
    b.add(lit(new THREE.TorusGeometry([0.6, 0.72, 0.62, 0.44][i], 0.022, 4, 12, Math.PI * 0.7).rotateZ(Math.PI * 0.15).scale(1, 0.76, 1).rotateY(Math.PI / 2), m.glow, 0.32 - i * 0.4, [0.12, 0.08, -0.02, -0.12][i], 0)); }
  return B.g;
}

/* ───────────── 베스파 ───────────── */
function larva(ph: number): THREE.Group {
  const m = vespa(), B = beast(ph, { ...PUP, stride: 0.48, tail: 0.46 }, m), J = pupHead(B, m, 0.17, 0.34);
  // 몸보다 입이 큰 새끼: 아래위 송곳니와 목덜미의 깃
  for (const s of [-1, 1]) { B.h.add(mesh(new THREE.ConeGeometry(0.026, 0.15, 4).rotateZ(Math.PI), m.claw, 0.24, -0.1, s * 0.07)); J.add(mesh(new THREE.ConeGeometry(0.024, 0.13, 4), m.claw, 0.18, 0.08, s * 0.08)); }
  for (const z of [-0.12, 0, 0.12]) B.b.add(mesh(new THREE.ConeGeometry(0.06, 0.34, 4).rotateZ(1.0), m.plate, 0.26, 0.24, z));
  B.b.add(lit(new THREE.OctahedronGeometry(0.06, 0).scale(2.4, 0.6, 0.8), m.glow, -0.1, 0.22, 0));
  return B.g;
}
function stinger(ph: number): THREE.Group {
  const m = vespa(), B = beast(ph, { y: 0.8, fore: 0.44, hind: -0.48, hipZ: 0.21, footZ: 0.25, thigh: 0.16, shin: 0.08, paw: 0.15, stride: 0.76, duty: 0.58, lift: 0.17,
    torso: [[-0.66, 0.17, 0.17, 0.02], [-0.36, 0.25, 0.25, 0], [0.24, 0.29, 0.29, 0.02], [0.54, 0.2, 0.22, 0.06]], head: [0.76, 0.14], neck: [0.22, 0.19], tail: 0.12, tailR: 0.1, tailUp: 0.1, lunge: 0.12 }, m), { b, h, k } = B;
  skull(B, 0.19, 0.38, m, 0.4, 0.04, 0.58); eyes(h, 0.14, 0.06, 0.18, 0.036, m.glow);
  // 갈기: 얼굴 둘레의 뾰족한 깃 (사자 몸에 독침 꼬리)
  for (let i = 0; i < 9; i++) { const t = (i / 8 - 0.5) * 4.0; h.add(mesh(new THREE.ConeGeometry(0.075, 0.44, 4).rotateX(t).translate(-0.12, Math.cos(t) * 0.24, Math.sin(t) * 0.24).rotateZ(0.22), i % 2 ? m.plate : m.hide2)); }
  // 등 위로 휘어 올라온 꼬리와 독침: 뒤로 젖혔다가 앞으로 내지른다
  const c = k.n(0.04 * Math.sin(B.a) + 0.04 * B.breath, 0.3, -0.62), pts = [V(-0.66, 0.08, 0)]; let q = 2.5;
  for (let i = 0; i < 6; i++) { q -= 0.4 - c * 0.1 + (i > 2 ? 0.08 : 0); pts.push(pts[i].clone().add(V(Math.cos(q + c * 0.5) * 0.3, Math.sin(q + c * 0.5) * 0.3, 0))); tube(b, pts[i], pts[i + 1], 0.12 - i * 0.01, 0.11 - i * 0.01, i % 2 ? m.hide2 : m.hide, 7); }
  const e = pts[6], d = pts[6].clone().sub(pts[5]).normalize(); b.add(mesh(new THREE.IcosahedronGeometry(0.15, 0), m.plate, e.x, e.y, 0)); tube(b, e.clone().addScaledVector(d, 0.08), e.clone().addScaledVector(d, 0.52).add(V(0, -0.08, 0)), 0.085, 0.005, m.glow, 6, true);
  return B.g;
}
function host(ph: number): THREE.Group {
  const m = vespa(), B = beast(ph, { y: 1.08, fore: 0.64, hind: -0.72, hipZ: 0.4, footZ: 0.48, thigh: 0.28, shin: 0.17, paw: 0.28, stride: 0.8, duty: 0.64, lift: 0.17,
    torso: [[-1.0, 0.28, 0.26, 0], [-0.62, 0.46, 0.4, 0], [0.24, 0.52, 0.48, 0.08], [0.76, 0.38, 0.4, 0.08]], head: [1.1, 0.02], neck: [0.36, 0.28], tail: 0.6, tailR: 0.12, tailUp: 0, lunge: 0.42, rear: 1.2 }, m), { b, h } = B;
  const J = skull(B, 0.29, 0.64, m, 0.85, 0.12, 0.64); eyes(h, 0.24, 0.09, 0.28, 0.045, m.glow); teeth(h, [0.36, 0.5], -0.2, (i) => 0.18 - i * 0.03, 0.18, 0.034, m.claw, false); teeth(J, [0.4, 0.54], 0.04, () => 0.15, 0.15, 0.03, m.claw, true);
  for (const s of [-1, 1]) horn(h, [V(0, 0.2, s * 0.16), V(-0.18, 0.44, s * 0.32), V(0.06, 0.7, s * 0.38), V(0.36, 0.76, s * 0.3)], 0.09, m.claw, 6);
  // 양 옆구리에 멘 주머니 셋씩: 가죽 끈으로 묶였고 속에서 새끼들의 빛이 비친다
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = 0.38 - i * 0.44, z = s * [0.56, 0.6, 0.52][i], p = 1 + 0.05 * Math.sin(B.a * 2 + i * 2);
    b.add(mesh(new THREE.IcosahedronGeometry(0.24 * p, 1).scale(0.9, 1.1, 0.7), m.plate, x, 0.02, z)); b.add(lit(new THREE.SphereGeometry(1, 8, 6).scale(0.1, 0.14, 0.06), m.glow, x, 0, z + s * 0.14)); horn(b, [V(x, 0.24, z), V(x, 0.46, z * 0.62), V(x, 0.54, 0)], 0.045, m.claw, 4); }
  backPlates(b, 5, 0.6, 0.3, (i) => [0.48, 0.54, 0.52, 0.44, 0.34][i], (i) => 0.42 - i * 0.05, 0.3, m.plate);
  return B.g;
}
function queen(ph: number): THREE.Group {
  const m = vespa(), silk = hideMat(0x8e3a5e, 0.6), B = beast(ph, { y: 1.5, fore: 0.72, hind: -0.84, hipZ: 0.34, footZ: 0.4, thigh: 0.27, shin: 0.13, paw: 0.24, stride: 1.2, duty: 0.6, lift: 0.26,
    torso: [[-1.16, 0.24, 0.24, 0], [-0.74, 0.42, 0.4, 0], [0.24, 0.42, 0.44, 0.06], [0.82, 0.3, 0.34, 0.16]], head: [1.32, 0.98], neck: [0.32, 0.17], tail: 1.5, tailR: 0.16, tailUp: -0.12, lunge: 0.14, rear: 1.7 }, m), { b, h, k } = B;
  const J = skull(B, 0.24, 0.66, m, 0.7, 0.05, 0.5); eyes(h, 0.2, 0.07, 0.23, 0.045, m.glow); J.add(lit(new THREE.SphereGeometry(1, 8, 6).scale(0.17, k.n(0.1, 0.24, 0.05), 0.15), m.glow, 0.0, -0.14, 0));
  // 왕관처럼 부채꼴로 솟은 뿔 일곱: 끝마다 빛 방울
  for (let i = 0; i < 7; i++) { const t = (i / 6 - 0.5) * 2.2, l = 0.95 - Math.abs(t) * 0.22, p = V(-0.36, Math.cos(t) * (0.2 + l), Math.sin(t) * (0.2 + l)); horn(h, [V(-0.08, Math.cos(t) * 0.18, Math.sin(t) * 0.18), V(-0.26, Math.cos(t) * (0.2 + l * 0.5), Math.sin(t) * (0.2 + l * 0.5)), p], 0.075, m.claw, 5); h.add(lit(new THREE.OctahedronGeometry(0.06, 0), m.glow, p.x, p.y, p.z)); }
  // 어깨에서 뒤로 흐르는 겹 망토 (가죽 깃)
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = 0.6 - i * 0.3, w = 0.05 * Math.sin(B.a + i); horn(b, [V(x, 0.4, s * 0.22), V(x - 0.24, 0.26, s * (0.62 + w)), V(x - 0.6, -0.12, s * (0.76 + w)), V(x - 0.98, -0.5, s * (0.68 - w))], 0.17, i % 2 ? m.hide2 : silk, 5); }
  for (let i = 0; i < 6; i++) b.add(lit(new THREE.OctahedronGeometry(0.08, 0).scale(1.4, 0.7, 0.8), m.glow, 0.66 - i * 0.28, 0.5 - Math.max(0, i - 2) * 0.04, 0));
  return B.g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  arc_swarmling: swarmling, arc_spawnling: swarmling, arc_hornbug: hornbeast, arc_carrier: carrier, arc_mother: mother,
  sel_stalker: stalker, sel_spitter: spitter, sel_broodmother: sporeBack, sel_behemoth: behemoth, sel_broodling: broodling,
  ves_larva: larva, ves_stinger: stinger, ves_host: host, ves_queen: queen,
};
