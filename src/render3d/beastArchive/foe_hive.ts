/**
 * 결정 군체(2장)와 허기 무리(4장)의 생물 다시 지음 (5.64). 예전에는 모두 여섯 다리 개미·딱정벌레 하나를 크기만 바꿔 썼다.
 * 결정 군체: 돌빛 가죽을 두른 네발짐승의 등에서 보랏빛 결정이 자란다.
 *  - en_mite 결정 진드기: 쪼르르 달리는 고슴도치만 한 짐승. 떼로 나오므로 아주 단순하게 짓는다.
 *  - en_spitter 산성 포자충: 웅크린 두꺼비 몸. 목주머니가 연둣빛으로 부풀었다가 뱉는다.
 *  - en_carapace 갑각 수호충: 코뿔소 몸에 결정 등딱지와 코 결정.
 *  - en_hiveMother 모태: 등에 결정 산을 진 거대한 짐승, 이마의 결정 갈기.
 *  - en_wraith 그림자 날개: 가죽 날개를 편 박쥐 짐승. 꼬리 끝과 등에 결정.
 *  - en_festKing 축제의 왕: 결정 진드기를 그대로 키우고 금빛 왕관을 씌웠다.
 * 허기 무리: 눈이 없고 바짝 마른 검푸른 짐승. 갈비 사이와 목구멍에서 찬 빛이 샌다.
 *  - en_leech 허기 유충 · en_maw 아가리 포식자 · en_brood 알집 군주 · en_abyss 심연의 어미 「모라」
 *  - en_siphon 흡열 촉수: 땅에서 떠다니는 해파리. 찬 빛이 도는 갓 아래로 긴 촉수가 물결친다.
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { TAU, V, hullX, kitMat, lit, mesh, ngon, tube } from '../shapeKit';
import { backPlates, beast, crystal, eyes, hideMat, horn, skull, teeth } from '../beastKit';

const crys = (hex: number, em: number, k: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, emissive: em, emissiveIntensity: k, roughness: 0.22, metalness: 0.1, flatShading: true }));
const hive = () => ({
  hide: hideMat(0x6a5c70), hide2: hideMat(0x453b4c), claw: hideMat(0xc9bcd6, 0.4), plate: hideMat(0x51415f, 0.6),
  cry: crys(0xa977ec, 0x6a2fc0, 0.55), cry2: crys(0xd9b8ff, 0x9a5ce8, 0.8), glow: kitMat(glowMat(0xd6a4ff, 1.8)), acid: kitMat(glowMat(0xa6ec4c, 1.2)), gold: hideMat(0xf0bf4a, 0.3, 0.7),
});
const hunger = () => ({
  hide: hideMat(0x39405a), hide2: hideMat(0x232840), claw: hideMat(0xb9c4d4, 0.5), plate: hideMat(0x1b1f33, 0.5, 0.1), bone: hideMat(0xc6d0dc, 0.55),
  glow: kitMat(glowMat(0x8fc8ff, 1.7)), orb: kitMat(glowMat(0x6fa8e8, 0.9)),
});

/* ───────────── 결정 군체 ───────────── */
function mite(ph: number): THREE.Group {
  const m = hive(), B = beast(ph, { y: 0.42, fore: 0.26, hind: -0.3, hipZ: 0.2, footZ: 0.29, thigh: 0.085, shin: 0.045, paw: 0.09, stride: 0.5, duty: 0.52, lift: 0.12, lite: true, splay: 0.6,
    torso: [[-0.5, 0.12, 0.1, 0], [-0.18, 0.28, 0.22, 0.03], [0.2, 0.26, 0.21, 0.03], [0.42, 0.15, 0.14, 0.02]],
    head: [0.5, 0.03], neck: [0.15, 0.13], tail: 0.2, tailR: 0.06, tailUp: 0.05, lunge: 0.26 }, m);
  B.h.add(mesh(hullX([[ngon(6, 0.15, 0.13), -0.08], [ngon(6, 0.05, 0.05), 0.3, 1, -0.05]]), m.hide2));
  for (const s of [-1, 1]) B.h.add(lit(new THREE.OctahedronGeometry(0.042, 0).scale(1.4, 0.8, 0.8), m.glow, 0.1, 0.045, s * 0.09));
  for (const [x, z, l, tx, tz] of [[0.16, 0, 0.4, -0.15, 0], [-0.1, 0.12, 0.44, -0.4, 0.45], [-0.12, -0.12, 0.38, -0.4, -0.5], [-0.34, 0, 0.36, -0.9, 0]] as const) crystal(B.b, V(x, 0.16, z), V(tx, 1, tz), l, 0.085, m.cry);
  return B.g;
}

function spitter(ph: number): THREE.Group {
  const m = hive(), B = beast(ph, { y: 0.56, fore: 0.34, hind: -0.36, hipZ: 0.34, footZ: 0.5, thigh: 0.16, shin: 0.08, paw: 0.17, stride: 0.42, duty: 0.62, lift: 0.12, splay: 1.2,
    torso: [[-0.6, 0.22, 0.18, -0.06], [-0.28, 0.42, 0.34, 0], [0.2, 0.44, 0.38, 0.06], [0.48, 0.32, 0.27, 0.08]],
    head: [0.62, 0.16], neck: [0.3, 0.28], tail: 0.12, tailR: 0.08, tailUp: 0, lunge: 0.1, rear: 1.6 }, m), { b, h, k } = B;
  // 넓은 머리와 큰 입, 턱 밑 산주머니: 뱉기 앞서 크게 부푼다
  h.add(mesh(hullX([[ngon(8, 0.3, 0.2), -0.14], [ngon(8, 0.32, 0.18), 0.14], [ngon(8, 0.2, 0.08), 0.44, 1, 0]]), m.hide));
  const J = new THREE.Group(); J.position.set(-0.02, -0.1, 0); J.rotation.z = k.n(-0.06, -0.15, -0.6, -0.7); h.add(J); J.add(mesh(hullX([[ngon(8, 0.28, 0.07), -0.1], [ngon(8, 0.19, 0.05), 0.42]]), m.hide2, 0, -0.04, 0));
  const r = k.n(1 + 0.08 * Math.sin(B.a) + 0.08 * B.breath, 1.45, 0.75); J.add(lit(new THREE.SphereGeometry(1, 10, 7).scale(0.22 * r, 0.17 * r, 0.24 * r), m.acid, 0.06, -0.13 * r, 0));
  eyes(h, 0.16, 0.13, 0.25, 0.05, m.acid);
  for (const [x, z, l, tx, tz] of [[0.2, 0.18, 0.4, 0, 0.5], [0.2, -0.18, 0.4, 0, -0.5], [-0.06, 0, 0.56, -0.25, 0], [-0.26, 0.2, 0.42, -0.6, 0.5], [-0.26, -0.2, 0.42, -0.6, -0.5]] as const) { crystal(b, V(x, 0.28, z), V(tx, 1, tz), l, 0.085, m.cry, 6); b.add(lit(new THREE.OctahedronGeometry(0.05, 0), m.acid, x, 0.36, z * 1.15)); }
  return B.g;
}

function carapace(ph: number): THREE.Group {
  const m = hive(), B = beast(ph, { y: 1.0, fore: 0.62, hind: -0.72, hipZ: 0.42, footZ: 0.48, thigh: 0.24, shin: 0.15, paw: 0.25, stride: 0.72, duty: 0.66, lift: 0.14,
    torso: [[-1.05, 0.28, 0.28, -0.02], [-0.7, 0.48, 0.44, 0], [0.2, 0.54, 0.5, 0.06], [0.72, 0.4, 0.42, 0.04]],
    head: [1.08, 0.02], neck: [0.38, 0.3], tail: 0.3, tailR: 0.1, tailUp: -0.02, lunge: 0.42, rear: 1.2 }, m), { b, h } = B;
  skull(B, 0.29, 0.62, m, 0.3, 0.02, 0.62); eyes(h, 0.22, 0.08, 0.27, 0.045, m.glow);
  h.add(mesh(hullX([[ngon(6, 0.28, 0.1), -0.18, 1, 0.22], [ngon(6, 0.2, 0.08), 0.5, 1, 0.12]]), m.plate));
  crystal(h, V(0.46, 0.14, 0), V(0.55, 1, 0), 0.72, 0.13, m.cry2, 6); crystal(h, V(0.16, 0.22, 0), V(0.4, 1, 0), 0.38, 0.09, m.cry, 6);
  // 겹겹의 등딱지: 앞에서 뒤로 겹친 판, 솔기마다 결정이 돋는다
  for (let i = 0; i < 4; i++) { const x = 0.52 - i * 0.42, w = [0.56, 0.68, 0.66, 0.5][i], o = mesh(new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, 1.45).scale(0.42, 0.52, w), m.plate, x, 0.12, 0); o.rotation.z = 0.16; b.add(o);
    for (const [z, l] of [[0, 0.5], [0.3, 0.42], [-0.3, 0.42], [0.52, 0.3], [-0.52, 0.3]]) crystal(b, V(x - 0.2, 0.5 - Math.abs(z) * 0.38, z * w * 1.4), V(-0.5, 1, z * 1.6), l * (1 - Math.abs(i - 1.4) * 0.14), 0.085, i % 2 ? m.cry2 : m.cry, 5); }
  return B.g;
}

function hiveMother(ph: number): THREE.Group {
  const m = hive(), B = beast(ph, { y: 1.55, fore: 1.0, hind: -1.15, hipZ: 0.62, footZ: 0.74, thigh: 0.4, shin: 0.25, paw: 0.4, stride: 0.95, duty: 0.68, lift: 0.2,
    torso: [[-1.75, 0.4, 0.4, -0.05], [-1.2, 0.78, 0.7, 0.04], [0.1, 0.86, 0.84, 0.16], [1.0, 0.62, 0.64, 0.14]],
    head: [1.6, 0.18], neck: [0.6, 0.46], tail: 0.9, tailR: 0.22, tailUp: 0, lunge: 0.3, rear: 1.4 }, m), { b, h } = B;
  const J = skull(B, 0.46, 1.0, m, 0.7, 0.1, 0.66); eyes(h, 0.4, 0.14, 0.44, 0.07, m.glow);
  teeth(h, [0.5, 0.7, 0.9], -0.32, (i) => 0.27 - i * 0.03, 0.2, 0.045, m.claw, false); teeth(J, [0.55, 0.75], 0.08, () => 0.22, 0.18, 0.04, m.claw, true);
  // 이마에서 목까지 부채처럼 선 결정 갈기
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.3; crystal(h, V(-0.16, 0.2 * Math.cos(a), 0.34 * Math.sin(a)), V(-0.6, Math.cos(a), Math.sin(a) * 1.1), 0.95 - Math.abs(a) * 0.2, 0.11, i % 2 ? m.cry2 : m.cry, 6); }
  for (const s of [-1, 1]) horn(h, [V(0.55, -0.22, s * 0.32), V(0.95, -0.3, s * 0.52), V(1.3, -0.08, s * 0.5), V(1.45, 0.24, s * 0.4)], 0.11, m.cry2, 6);
  // 등의 결정 산: 가운데가 높고 둘레로 기운다. 사이사이 새끼를 품은 빛
  for (const [x, z, l, r] of [[-0.1, 0, 1.75, 0.27], [0.45, 0.2, 1.15, 0.2], [0.42, -0.24, 1.25, 0.2], [-0.62, 0.26, 1.35, 0.23], [-0.6, -0.28, 1.2, 0.22], [-1.1, 0, 0.95, 0.2], [0.02, 0.52, 0.85, 0.17], [0, -0.54, 0.9, 0.17], [-0.95, 0.5, 0.65, 0.15], [-0.95, -0.5, 0.65, 0.15]] as const) crystal(b, V(x, 0.72 - Math.abs(z) * 0.4, z), V(x * 0.35 - 0.12, 1, z * 0.95), l, r, l > 1.1 ? m.cry2 : m.cry, 6);
  for (const [x, z] of [[0.25, 0.62], [-0.35, 0.68], [-0.9, 0.62], [0.25, -0.62], [-0.35, -0.68], [-0.9, -0.62]]) b.add(lit(new THREE.IcosahedronGeometry(0.13, 0), m.glow, x, 0.44, z));
  return B.g;
}

function festKing(ph: number): THREE.Group {
  const m = hive(), B = beast(ph, { y: 1.0, fore: 0.62, hind: -0.72, hipZ: 0.5, footZ: 0.68, thigh: 0.24, shin: 0.14, paw: 0.24, stride: 0.72, duty: 0.62, lift: 0.18, splay: 0.6,
    torso: [[-1.2, 0.3, 0.26, 0], [-0.45, 0.72, 0.62, 0.08], [0.45, 0.66, 0.58, 0.08], [1.0, 0.38, 0.36, 0.06]],
    head: [1.22, 0.12], neck: [0.38, 0.34], tail: 0.4, tailR: 0.14, tailUp: 0.08, lunge: 0.3, rear: 1.2 }, m), { b, h } = B;
  skull(B, 0.38, 0.72, m, 0.5, 0.06, 0.45); eyes(h, 0.3, 0.12, 0.3, 0.075, m.glow); teeth(h, [0.42, 0.58], -0.24, () => 0.16, 0.16, 0.035, m.claw, false);
  // 금빛 왕관: 띠 + 끝이 뾰족한 다섯 결정
  const C = new THREE.Group(); C.position.set(-0.06, 0.34, 0); C.rotation.z = 0.12; h.add(C);
  C.add(mesh(new THREE.CylinderGeometry(0.33, 0.29, 0.17, 10, 1), m.gold, 0, 0.06, 0)); C.add(mesh(new THREE.TorusGeometry(0.33, 0.035, 5, 12).rotateX(Math.PI / 2), m.gold, 0, 0.14, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; C.add(mesh(new THREE.ConeGeometry(0.085, 0.36, 4), m.gold, Math.cos(a) * 0.29, 0.3, Math.sin(a) * 0.29)); C.add(lit(new THREE.OctahedronGeometry(0.055, 0), m.glow, Math.cos(a) * 0.31, 0.53, Math.sin(a) * 0.31)); }
  for (const [x, z, l, tx, tz] of [[0.42, 0, 0.85, -0.15, 0], [0.2, 0.32, 0.8, -0.2, 0.55], [0.2, -0.32, 0.8, -0.2, -0.55], [-0.25, 0, 1.15, -0.4, 0], [-0.35, 0.38, 0.9, -0.5, 0.7], [-0.35, -0.38, 0.9, -0.5, -0.7], [-0.85, 0, 0.8, -0.95, 0]] as const) crystal(b, V(x, 0.5 - Math.abs(z) * 0.2, z), V(tx, 1, tz), l, 0.18, Math.abs(z) > 0.1 ? m.cry : m.cry2, 6);
  // 어깨에서 늘어진 금줄
  for (const s of [-1, 1]) { const p = [V(0.85, 0.36, s * 0.34), V(0.55, 0.02, s * 0.68), V(0.1, 0.0, s * 0.74), V(-0.3, 0.36, s * 0.66)]; for (let i = 0; i < 3; i++) tube(b, p[i], p[i + 1], 0.035, 0.035, m.gold, 5); b.add(mesh(new THREE.OctahedronGeometry(0.1, 0), m.gold, 0.32, -0.02, s * 0.74)); }
  return B.g;
}

function wraith(): THREE.Group {
  const m = hive(), g = new THREE.Group(), wing = kitMat(new THREE.MeshStandardMaterial({ color: 0x4a3558, roughness: 0.7, side: THREE.DoubleSide, flatShading: true }));
  g.add(mesh(hullX([[ngon(8, 0.18, 0.16), -1.5], [ngon(8, 0.5, 0.42), -0.5], [ngon(8, 0.66, 0.56), 0.6], [ngon(8, 0.36, 0.34), 1.3, 1, 0.12]]), m.hide));
  const h = new THREE.Group(); h.position.set(1.6, 0.2, 0); h.rotation.z = -0.16; g.add(h);
  h.add(mesh(hullX([[ngon(8, 0.36, 0.34), -0.34], [ngon(8, 0.38, 0.34), 0.14], [ngon(8, 0.16, 0.13), 0.86, 1, -0.06]]), m.hide)); h.add(mesh(hullX([[ngon(6, 0.24, 0.08), -0.1], [ngon(6, 0.12, 0.05), 0.72]]), m.hide2, 0, -0.32, 0)); eyes(h, 0.3, 0.13, 0.31, 0.07, m.glow);
  for (const s of [-1, 1]) horn(h, [V(-0.05, 0.2, s * 0.22), V(-0.45, 0.5, s * 0.36), V(-0.95, 0.62, s * 0.4)], 0.12, m.cry2, 5);
  let p0 = V(-1.4, 0, 0); for (let i = 0; i < 4; i++) { const p1 = V(-2.05 - i * 0.62, 0.04 + i * i * 0.05, 0); tube(g, p0, p1, 0.17 - i * 0.034, 0.136 - i * 0.034, m.hide2); p0 = p1; }
  for (const d of [-0.5, 0, 0.5]) crystal(g, p0, V(-1, 0.4, d), 0.62, 0.09, m.cry, 5);
  for (const [x, l] of [[0.75, 0.62], [0.2, 0.8], [-0.4, 0.6]] as const) crystal(g, V(x, 0.42, 0), V(-0.6, 1, 0), l, 0.13, m.cry, 5);
  // 날개: 어깨에서 손목까지 굵은 팔, 손목에서 부챗살 넷, 살 사이마다 처진 가죽
  for (const s of [-1, 1]) {
    const sh = V(0.75, 0.25, s * 0.45), wr = V(1.35, 0.85, s * 2.3), tips = [V(0.75, 0.3, s * 5.3), V(-0.65, 0.12, s * 4.5), V(-1.6, 0.05, s * 3.0), V(-1.25, 0.05, s * 0.45)];
    tube(g, sh, wr, 0.17, 0.1, m.hide2, 6); for (const q of tips.slice(0, 3)) tube(g, wr, q, 0.075, 0.02, m.hide2, 5); crystal(g, wr, V(0.8, 0.6, s * 0.4), 0.5, 0.09, m.cry2, 5);
    const P: number[] = [], tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => P.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    for (let i = 0; i < 3; i++) { const mid = tips[i].clone().add(tips[i + 1]).multiplyScalar(0.5).lerp(wr, 0.24); mid.y -= 0.1; tri(wr, tips[i], mid); tri(wr, mid, tips[i + 1]); }
    tri(wr, tips[3], sh); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.computeVertexNormals(); g.add(mesh(G, wing));
  }
  for (const s of [-1, 1]) for (const d of [0, 0.14]) horn(g, [V(-0.3, -0.38, s * 0.24), V(-0.42 + d, -0.72, s * 0.3), V(-0.2 + d, -0.92, s * 0.3)], 0.07, m.claw, 4);
  return g;
}

/* ───────────── 허기 무리 ───────────── */
type H = ReturnType<typeof hunger>;
/** 드러난 갈비: 옆구리를 감싸는 뼈 + 사이로 새는 찬 빛 */
function ribs(b: THREE.Object3D, m: H, xs: number[], w: number, hgt: number, y: number, r: number): void {
  for (const x of xs) for (const s of [-1, 1]) horn(b, [V(x, y + hgt * 0.85, s * w * 0.35), V(x + r, y + hgt * 0.3, s * w * 1.04), V(x + r * 2, y - hgt * 0.4, s * w * 0.95), V(x + r * 3, y - hgt * 0.85, s * w * 0.4)], r, m.bone, 4);
  for (const s of [-1, 1]) b.add(lit(new THREE.BoxGeometry(Math.abs(xs[0] - xs[xs.length - 1]), hgt * 0.16, 0.02), m.glow, (xs[0] + xs[xs.length - 1]) / 2 + r, y, s * w));
}
function leech(ph: number): THREE.Group {
  const m = hunger(), B = beast(ph, { y: 0.52, fore: 0.3, hind: -0.36, hipZ: 0.13, footZ: 0.17, thigh: 0.08, shin: 0.04, paw: 0.09, stride: 0.58, duty: 0.52, lift: 0.14, lite: true,
    torso: [[-0.5, 0.09, 0.09, 0.02], [-0.3, 0.14, 0.14, 0], [0, 0.11, 0.1, 0.03], [0.26, 0.17, 0.19, 0], [0.42, 0.11, 0.13, 0.03]],
    head: [0.56, 0.07], neck: [0.12, 0.11], tail: 0.5, tailR: 0.05, tailUp: 0.02, lunge: 0.32 }, m), { b, h, k } = B;
  // 눈 없는 머리: 매끈한 이마판과 크게 벌어지는 입
  h.add(mesh(hullX([[ngon(6, 0.12, 0.09), -0.1, 1, 0.03], [ngon(6, 0.07, 0.04), 0.32, 1, 0.02]]), m.plate));
  const J = new THREE.Group(); J.position.set(-0.02, -0.04, 0); J.rotation.z = k.n(-0.22, -0.95, -0.06, -0.9); h.add(J); J.add(mesh(hullX([[ngon(6, 0.1, 0.035), -0.04], [ngon(6, 0.055, 0.025), 0.3]]), m.hide2));
  h.add(lit(new THREE.OctahedronGeometry(0.075, 0), m.glow, 0.06, -0.03, 0)); for (const s of [-1, 1]) h.add(mesh(new THREE.ConeGeometry(0.02, 0.12, 4).rotateZ(Math.PI), m.bone, 0.25, -0.05, s * 0.045));
  for (let i = 0; i < 4; i++) b.add(mesh(new THREE.ConeGeometry(0.04, 0.2, 4).rotateZ(0.7), m.bone, 0.28 - i * 0.2, 0.2 - Math.abs(i - 0.5) * 0.02, 0));
  return B.g;
}
function gaper(ph: number): THREE.Group {
  const m = hunger(), B = beast(ph, { y: 1.05, fore: 0.58, hind: -0.66, hipZ: 0.26, footZ: 0.32, thigh: 0.18, shin: 0.085, paw: 0.19, stride: 0.98, duty: 0.56, lift: 0.22,
    torso: [[-0.88, 0.16, 0.16, 0], [-0.6, 0.28, 0.27, 0], [-0.1, 0.2, 0.2, 0.06], [0.42, 0.4, 0.42, 0.04], [0.78, 0.28, 0.3, 0.1]],
    head: [1.06, 0.18], neck: [0.32, 0.28], tail: 0.95, tailR: 0.1, tailUp: 0.04, lunge: 0.5 }, m), { b, h, k } = B;
  h.add(mesh(hullX([[ngon(8, 0.28, 0.2), -0.22, 1, 0.06], [ngon(8, 0.29, 0.16), 0.2, 1, 0.1], [ngon(8, 0.17, 0.07), 0.82, 1, 0.08]]), m.plate));
  const J = new THREE.Group(); J.position.set(-0.05, -0.06, 0); J.rotation.z = k.n(-0.4 + Math.sin(B.a) * 0.04, -1.15, -0.1, -1.1); h.add(J);
  J.add(mesh(hullX([[ngon(8, 0.27, 0.1), -0.1], [ngon(8, 0.25, 0.08), 0.4], [ngon(8, 0.14, 0.05), 0.82]]), m.hide2, 0, -0.06, 0));
  h.add(lit(new THREE.SphereGeometry(1, 9, 6).scale(0.17, 0.12, 0.17), m.glow, 0.08, -0.05, 0));
  teeth(h, [0.3, 0.45, 0.6, 0.74], 0, (i) => 0.22 - i * 0.03, 0.22, 0.035, m.bone, false); teeth(J, [0.36, 0.52, 0.68], 0.07, (i) => 0.21 - i * 0.03, 0.2, 0.034, m.bone, true);
  ribs(b, m, [0.5, 0.32, 0.14], 0.4, 0.4, 0.04, 0.036);
  backPlates(b, 7, 0.66, 0.22, (i) => [0.38, 0.42, 0.36, 0.26, 0.24, 0.25, 0.22][i], (i) => 0.2 - i * 0.015, 0.34, m.plate);
  return B.g;
}
/** 알집 군주·모라가 함께 쓰는 큰 몸: 등뼈에서 솟은 갈비가 빛나는 구슬들을 감싸 쥔다 */
function brood(ph: number, grand: boolean): THREE.Group {
  const m = hunger(), B = beast(ph, { y: 1.3, fore: 0.8, hind: -0.92, hipZ: 0.5, footZ: 0.62, thigh: 0.31, shin: 0.18, paw: 0.32, stride: 0.82, duty: 0.66, lift: 0.18,
    torso: [[-1.4, 0.28, 0.28, 0], [-0.95, 0.56, 0.48, 0], [0.1, 0.62, 0.56, 0.05], [0.82, 0.48, 0.5, 0.12]],
    head: [1.36, 0.22], neck: [0.46, 0.34], tail: 1.1, tailR: 0.18, tailUp: 0.05, lunge: 0.3, rear: 1.5 }, m), { b, h } = B;
  const J = skull(B, 0.34, 0.8, m, 0.9, 0.25, 0.6);
  h.add(mesh(hullX([[ngon(8, 0.36, 0.14), -0.26, 1, 0.16], [ngon(8, 0.33, 0.12), 0.16, 1, 0.16], [ngon(8, 0.2, 0.06), 0.8, 1, 0.08]]), m.plate));
  h.add(lit(new THREE.SphereGeometry(1, 9, 6).scale(0.2, 0.13, 0.2), m.glow, 0.2, -0.16, 0)); teeth(h, [0.4, 0.56, 0.72], -0.18, (i) => 0.25 - i * 0.03, 0.22, 0.04, m.bone, false); teeth(J, [0.42, 0.6], 0.06, () => 0.2, 0.18, 0.036, m.bone, true);
  // 등의 구슬: 뼈 갈비 넷이 양쪽에서 감싼다
  for (const [x, y, z, r] of [[0.32, 0.72, 0, 0.34], [-0.28, 0.76, 0.2, 0.34], [-0.3, 0.74, -0.22, 0.33], [-0.8, 0.6, 0, 0.32], [0.05, 1.08, 0, 0.27]] as const) { b.add(lit(new THREE.IcosahedronGeometry(r * 0.62 * (1 + 0.05 * B.breath), 1), m.glow, x, y, z)); b.add(mesh(new THREE.IcosahedronGeometry(r, 0), m.orb, x, y - 0.03, z)); }
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = 0.55 - i * 0.44, k = 1 - Math.abs(i - 1.3) * 0.12; horn(b, [V(x, 0.3, s * 0.5), V(x - 0.04, 0.8 * k, s * 0.72), V(x - 0.08, 1.22 * k, s * 0.5), V(x - 0.1, 1.42 * k, s * 0.14)], 0.085, m.bone, 5); }
  if (grand) {
    // 심연의 어미: 산호처럼 갈라진 뿔 세 쌍과 등 뒤로 끌리는 긴 지느러미 갈기
    for (const s of [-1, 1]) for (const [x, l, w] of [[0.02, 1.15, 0.5], [-0.14, 1.0, 0.85], [-0.28, 0.75, 1.1]] as const) { const p = [V(x, 0.22, s * 0.2), V(x - 0.2, 0.22 + l * 0.45, s * (0.2 + w * 0.3)), V(x - 0.18, 0.22 + l * 0.8, s * (0.2 + w * 0.55)), V(x - 0.36, 0.22 + l * 1.1, s * (0.2 + w * 0.6))]; horn(h, p, 0.1, m.bone, 6); tube(h, p[1], p[1].clone().add(V(0.3, 0.24, s * 0.14)), 0.05, 0.01, m.bone, 5); h.add(lit(new THREE.OctahedronGeometry(0.055, 0), m.glow, p[3].x, p[3].y, p[3].z)); }
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const x = 0.7 - i * 0.4, w = Math.sin(B.a + i * 0.8) * 0.06; const p = [V(x, 0.1, s * 0.56), V(x - 0.2, -0.05, s * (0.88 + w)), V(x - 0.5, -0.35, s * (1.02 + w)), V(x - 0.8, -0.5, s * (0.98 - w))]; horn(b, p, 0.1, m.hide2, 5); b.add(lit(new THREE.OctahedronGeometry(0.045, 0), m.glow, p[2].x, p[2].y + 0.08, p[2].z)); }
  }
  return B.g;
}

function siphon(ph: number): THREE.Group {
  const m = hunger(), g = new THREE.Group(), a = ph >= 0 && ph < 1 ? ph * TAU : 0, p = 1 + 0.05 * Math.sin(a), b = new THREE.Group(); b.position.y = 1.55 + 0.05 * Math.sin(a); g.add(b);
  b.add(mesh(new THREE.SphereGeometry(1, 12, 6, 0, TAU, 0, 1.62).scale(0.72 * p, 0.62 / p, 0.72 * p), m.hide)); b.add(mesh(new THREE.TorusGeometry(0.7 * p, 0.07, 5, 14).rotateX(Math.PI / 2), m.plate, 0, -0.02, 0));
  b.add(lit(new THREE.SphereGeometry(0.34, 10, 7), m.glow, 0, 0.02, 0)); b.add(mesh(new THREE.CylinderGeometry(0.5, 0.34, 0.16, 10), m.hide2, 0, -0.08, 0));
  for (let i = 0; i < 7; i++) { const t = (i / 7) * TAU, c = Math.cos(t), s = Math.sin(t); horn(b, [V(c * 0.2, 0.6, s * 0.2), V(c * 0.52, 0.42, s * 0.52), V(c * 0.72, 0.02, s * 0.72)], 0.055, m.bone, 4); b.add(lit(new THREE.OctahedronGeometry(0.05, 0), m.glow, c * 0.77, -0.02, s * 0.77)); }
  for (let i = 0; i < 6; i++) { const t = ((i + 0.5) / 6) * TAU, c = Math.cos(t), s = Math.sin(t), w = (k: number) => 0.1 * Math.sin(a + i * 1.3 + k), l = i % 2 ? 1 : 0.78;
    horn(b, [V(c * 0.42, -0.05, s * 0.42), V(c * (0.55 + w(0)), -0.45 * l, s * (0.55 + w(0))), V(c * (0.44 + w(1)) - 0.12, -0.92 * l, s * (0.44 + w(1))), V(c * (0.55 + w(2)) - 0.26, -1.36 * l, s * (0.55 + w(2)))], 0.095, i % 2 ? m.hide2 : m.hide, 6); }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  en_mite: mite, en_spitter: spitter, en_carapace: carapace, en_hiveMother: hiveMother, en_festKing: festKing,
  en_wraith: () => wraith(), en_siphon: siphon,
  en_leech: leech, en_maw: gaper, en_brood: (ph) => brood(ph, false), en_abyss: (ph) => brood(ph, true),
};
