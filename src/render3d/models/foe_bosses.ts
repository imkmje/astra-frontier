/**
 * 보행기 대장 셋 다시 지음 (예전에는 일반 보행기를 크게 늘린 모양이었다).
 *  - en_juggernaut 거대 파성기 「붕괴」: 굵은 네 다리 위의 이동 포대. 거대한 포 두 문, 등에 포탄 발사관, 앞에 부수는 쐐기.
 *  - ug_bulwark 방패 보행기 「보루」: 성벽을 두른 두 다리 거인. 양팔이 성문만 한 방패, 어깨 위에 성가퀴와 포탑, 금테.
 *  - un_governor 강화 기갑 「총독」: 금관과 긴 망토를 두른 지휘 기갑. 갑옷 틈으로 굶주림의 보랏빛이 새어 나온다. 한 손은 큰 칼, 한 손은 쌍포.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { facePlate, hull, hullX, joint, kitMat, lit, mesh, ngon, prism, seg, strut, tube, type P2 } from '../shapeKit';
import { TAU, V, X, oval } from '../trooperKit';
import { RUST, bob, lamp, leg, mats, type Pal } from './foe_walkers';

const LACQUER: Pal = { plate: 0x6a2733, plate2: 0x471c27, frame: 0x3d373f, dark: 0x201c23, trim: 0xc49a4a, glow: 0xff5a3c };
const cyl = (r0: number, r1: number, l: number, n = 9) => new THREE.CylinderGeometry(r1, r0, l, n).rotateZ(-Math.PI / 2);

/* ─────────────── 거대 파성기 「붕괴」 ─────────────── */
function juggernaut(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats({ ...RUST, plate: 0x7d3526 }), y = 2.0 + bob(ph, 0.05), sw = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) : 0;
  for (const f of [-1, 1]) for (const s of [-1, 1]) leg(g, ph, M, { hip: V(f * 1.0, y, s * 0.95), footZ: s * 1.6, footX: f * 1.45 - 0.05, off: f * s > 0 ? 0 : 0.5, stride: 1.5, duty: 0.64, lift: 0.36, w: 0.38, L1: 1.2, L2: 1.25, foot: [1.35, 0.95, 0.2], armor: true });
  const b = new THREE.Group(); b.position.set(0, y, 0); b.rotation.set(sw * 0.015, 0, 0); g.add(b);
  b.add(mesh(hullX([[ngon(8, 0.9, 0.5), -1.9], [ngon(8, 1.3, 0.8), -1.1], [ngon(8, 1.35, 0.82), 0.7], [ngon(8, 0.95, 0.5), 1.7]]), M.plate, 0, 0.25, 0));
  b.add(mesh(prism([[-1.5, 0], [1.1, 0], [0.8, -0.42], [-1.2, -0.42]], 1.7, 0.06), M.frame, 0, -0.15, 0));
  // 앞 쐐기: 아래로 벌어진 이빨 다섯
  for (let i = 0; i < 5; i++) { const z = (i - 2) * 0.42; const p = mesh(prism([[-0.4, 0.35], [0.25, 0.3], [0.85 - Math.abs(i - 2) * 0.14, -0.55], [0.15, -0.35], [-0.4, -0.2]], 0.32, 0.04), i % 2 ? M.plate2 : M.trim, 1.55 - Math.abs(i - 2) * 0.12, 0.05, z); b.add(p); }
  // 가슴 화로: 창살 뒤로 불이 보인다
  b.add(lit(new THREE.BoxGeometry(0.08, 0.32, 1.1), M.glow, 1.68, 0.52, 0)); for (let i = 0; i < 5; i++) b.add(mesh(new THREE.BoxGeometry(0.12, 0.4, 0.07), M.dark, 1.71, 0.52, (i - 2) * 0.24));
  // 가운데 지휘탑: 좁은 눈창
  b.add(mesh(hull([[oval(8, 0.75, 0.62), 0.95], [oval(8, 0.62, 0.5, 1.1), 1.55], [oval(8, 0.35, 0.3), 1.85]]), M.plate2, 0.25, 0, 0)); lamp(b, M, 0.9, 1.36, 0, 0.5, 0.1);
  tube(b, V(-0.1, 1.8, 0), V(-0.35, 3.0, 0), 0.035, 0.015, M.dark); b.add(lit(new THREE.SphereGeometry(0.06, 6, 4), M.glow, -0.35, 3.02, 0));
  // 거포 두 문
  for (const s of [-1, 1]) {
    b.add(mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.4, 9), M.dark, -0.1, 1.05, s * 1.12));
    const G = new THREE.Group(); G.position.set(-0.05, 1.5, s * 1.18); G.rotation.z = 0.14; b.add(G);
    G.add(mesh(prism([[-1.05, -0.36], [-1.1, 0.3], [-0.6, 0.46], [0.7, 0.42], [0.95, 0.1], [0.8, -0.38]], 0.82, 0.07), M.plate));
    G.add(mesh(cyl(0.32, 0.28, 1.5, 10), M.frame, 1.55, 0, 0)); G.add(mesh(cyl(0.24, 0.24, 0.8, 10), M.dark, 2.6, 0, 0));
    for (const x of [1.1, 1.75, 2.2]) G.add(mesh(new THREE.TorusGeometry(0.34, 0.06, 4, 10).rotateY(Math.PI / 2), M.trim, x, 0, 0));
    G.add(mesh(cyl(0.3, 0.38, 0.42, 10), M.trim, 3.1, 0, 0)); G.add(lit(cyl(0.2, 0.2, 0.44, 8), M.glow, 3.11, 0, 0));
    G.add(lit(new THREE.BoxGeometry(0.9, 0.06, 0.86), M.glow, -0.1, 0.02, 0));
  }
  // 등 발사관: 비스듬한 상자에 구멍 여섯, 굴뚝 둘
  const P = new THREE.Group(); P.position.set(-1.05, 1.15, 0); P.rotation.z = 0.7; b.add(P); P.add(mesh(new THREE.BoxGeometry(0.9, 0.62, 1.25), M.plate2));
  for (let i = 0; i < 6; i++) { const z = ((i % 3) - 1) * 0.38, yy = i < 3 ? -0.15 : 0.15; P.add(mesh(cyl(0.13, 0.13, 0.16, 8), M.dark, 0.48, yy, z)); P.add(lit(cyl(0.08, 0.02, 0.2, 6), M.glow, 0.5, yy, z)); }
  for (const s of [-1, 1]) { tube(b, V(-1.6, 0.8, s * 0.7), V(-1.95, 1.9, s * 0.78), 0.2, 0.16, M.dark, 8); b.add(lit(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 7), M.glow, -1.96, 1.93, s * 0.78)); }
  return g;
}

/* ─────────────── 방패 보행기 「보루」 ─────────────── */
function rampart(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(LACQUER), y = 2.05 + bob(ph, 0.05), sw = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) : 0;
  for (const s of [-1, 1]) leg(g, ph, M, { hip: V(-0.1, y, s * 0.6), footZ: s * 0.8, footX: -0.1, off: s > 0 ? 0 : 0.5, stride: 1.6, duty: 0.64, lift: 0.32, w: 0.36, L1: 1.12, L2: 1.12, hock: [0.3, 0.18], foot: [1.3, 0.8, 0.18], armor: true });
  const b = new THREE.Group(); b.position.set(0, y, 0); b.rotation.set(sw * 0.02, 0, -0.05); g.add(b);
  b.add(mesh(hull([[oval(8, 0.55, 0.75), -0.3], [oval(8, 0.5, 0.65), 0.2]]), M.dark));
  // 몸통 = 성탑: 여덟 모 탑 + 금띠 두 줄 + 닫힌 성문
  b.add(mesh(hull([[oval(8, 0.85, 1.0), 0.15], [oval(8, 1.0, 1.2), 0.9], [oval(8, 0.95, 1.12), 1.75]]), M.plate));
  for (const [yy, r] of [[0.55, 1.0], [1.55, 1.03]] as const) b.add(mesh(new THREE.TorusGeometry(1, 0.05, 4, 8).rotateX(Math.PI / 2).rotateY(TAU / 16).scale(r, 1, r * 1.14), M.trim, 0, yy, 0));
  const door: P2[] = [[-0.36, 0], [0.36, 0], [0.36, 0.55], [0.2, 0.78], [-0.2, 0.78], [-0.36, 0.55]];
  b.add(mesh(facePlate(door, 0.12, 0.03), M.plate2, 1.0, 0.65, 0)); b.add(lit(new THREE.BoxGeometry(0.05, 0.62, 0.05), M.glow, 1.07, 1.0, 0));
  // 성가퀴 여덟 + 가운데 작은 포탑
  b.add(mesh(new THREE.CylinderGeometry(1.12, 1.0, 0.22, 8).scale(0.95, 1, 1.15), M.plate2, 0, 1.85, 0));
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * TAU / 8; const p = mesh(new THREE.BoxGeometry(0.2, 0.34, 0.42), M.plate, Math.cos(a) * 0.96, 2.1, Math.sin(a) * 1.16); p.rotation.y = -a; b.add(p); }
  b.add(mesh(hull([[oval(8, 0.55, 0.5), 1.95], [oval(8, 0.5, 0.45, 1.15), 2.4], [oval(8, 0.25, 0.22), 2.65]]), M.plate2)); lamp(b, M, 0.6, 2.28, 0, 0.42, 0.08);
  for (const s of [-1, 1]) { tube(b, V(0.4, 2.2, s * 0.32), V(1.6, 2.24, s * 0.32), 0.11, 0.1, M.dark, 8); b.add(mesh(cyl(0.15, 0.15, 0.2, 8), M.trim, 1.6, 2.24, s * 0.32)); }
  // 깃대와 갈라진 깃발
  tube(b, V(-0.6, 1.9, 0), V(-0.7, 3.7, 0), 0.04, 0.03, M.trim); b.add(mesh(prism([[0, 0], [0, 0.62], [-1.0, 0.5 + sw * 0.05], [-0.72, 0.3], [-1.05, 0.08 - sw * 0.05]], 0.04, 0.01), M.plate, -0.7, 3.0, 0));
  // 두 팔 = 성문 방패: 앞에서 살짝 벌어진 두 짝
  for (const s of [-1, 1]) {
    b.add(mesh(hull([[oval(7, 0.5, 0.42), -0.2], [oval(7, 0.55, 0.46), 0.15], [oval(7, 0.25, 0.22), 0.5]]), M.plate2, 0, 1.4, s * 1.42)); b.add(mesh(new THREE.TorusGeometry(0.5, 0.05, 4, 9).rotateX(Math.PI / 2), M.trim, 0, 1.36, s * 1.42));
    const el = V(0.3, 0.45, s * 1.6), H = V(1.1, 0.55, s * 1.12 + sw * 0.03); strut(b, V(0, 1.3, s * 1.42), el, seg(0.24), 0.4, M.frame, X); strut(b, el, H, seg(0.22), 0.38, M.frame, V(0, 1, 0));
    const D = new THREE.Group(); D.position.set(1.3, 0.3, s * 0.98); D.rotation.set(0, -s * 0.3, 0.05); b.add(D);
    const o: P2[] = [[-0.85, -1.75], [0.85, -1.75], [0.85, 1.0], [0.5, 1.4], [-0.5, 1.4], [-0.85, 1.0]], q = o.map(([z, yy]) => [z * 0.85, yy * 0.9] as P2);
    D.add(mesh(facePlate(o, 0.16, 0.04), M.trim)); D.add(mesh(facePlate(q, 0.14, 0.04), M.plate, 0.09, 0, 0));
    for (const yy of [-1.1, -0.2, 0.65]) D.add(mesh(new THREE.BoxGeometry(0.1, 0.14, 1.35), M.plate2, 0.18, yy, 0));
    for (const z of [-0.45, 0, 0.45]) for (const yy of [-1.1, 0.65]) D.add(mesh(new THREE.OctahedronGeometry(0.09, 0), M.trim, 0.25, yy, z));
    D.add(lit(new THREE.BoxGeometry(0.08, 0.1, 0.9), M.glow, 0.17, 0.98, 0));
  }
  return g;
}

/* ─────────────── 강화 기갑 「총독」 ─────────────── */
function governor(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats({ ...LACQUER, plate: 0x5a1d2a, plate2: 0x34202c }), hunger = kitMat(glowMat(0xb25cff, 3)), y = 2.3 + bob(ph, 0.06), sw = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) : 0;
  for (const s of [-1, 1]) leg(g, ph, M, { hip: V(0, y, s * 0.42), footZ: s * 0.55, footX: 0, off: s > 0 ? 0 : 0.5, stride: 1.8, duty: 0.62, lift: 0.38, w: 0.27, L1: 1.12, L2: 1.12, hock: [0.18, 0.06], foot: [1.05, 0.5, 0.16], armor: true });
  const b = new THREE.Group(); b.position.set(0, y, 0); b.rotation.set(sw * 0.02, sw * 0.05, -0.06); g.add(b);
  b.add(mesh(hull([[oval(6, 0.4, 0.5), -0.2], [oval(6, 0.32, 0.38), 0.35]]), M.dark));
  // 허리 갑옷 자락 넷
  for (const [x, z, ry] of [[0.38, 0.22, 0], [0.38, -0.22, 0], [0, 0.55, -1.4], [0, -0.55, 1.4]] as const) { const p = mesh(facePlate([[-0.2, 0.1], [0.2, 0.1], [0.24, -0.6], [0, -0.78], [-0.24, -0.6]], 0.08, 0.02), M.plate, x, 0, z); p.rotation.set(0, ry, 0.12); b.add(p); }
  b.add(mesh(hull([[oval(8, 0.42, 0.5, 1.1), 0.35], [oval(8, 0.62, 0.9, 1.1), 1.0], [oval(8, 0.52, 0.8), 1.45], [oval(8, 0.28, 0.35), 1.62]]), M.plate));
  b.add(mesh(prism([[0, 0.95], [0.14, 0.55], [0.1, 0.0], [-0.05, 0.0], [-0.05, 0.95]], 0.24, 0.03), M.trim, 0.56, 0.5, 0));
  // 굶주림: 갈라진 갑옷 틈의 보랏빛 (가슴·옆구리·무릎 위)
  for (const [x, yy, z, a, l] of [[0.6, 0.95, 0.38, 0.5, 0.6], [0.6, 0.8, -0.4, -0.7, 0.5], [0.3, 0.45, 0.42, 0.2, 0.42], [-0.1, 1.2, -0.84, 0.3, 0.5]] as const) { const c = lit(new THREE.OctahedronGeometry(0.5, 0).scale(0.16, l, 0.1), hunger, x, yy, z); c.rotation.x = a; b.add(c); }
  // 머리: 굳은 얼굴판 + 금관 다섯 가시
  b.add(mesh(hull([[oval(6, 0.2, 0.2), 1.55], [oval(6, 0.27, 0.24, 1.2), 1.82], [oval(6, 0.2, 0.2), 2.08]]), M.plate2, 0.1, 0, 0));
  for (const s of [-1, 1]) { const e = lit(new THREE.BoxGeometry(0.05, 0.05, 0.16), hunger, 0.41, 1.86, s * 0.1); e.rotation.x = s * 0.4; b.add(e); }
  b.add(mesh(new THREE.CylinderGeometry(0.29, 0.26, 0.12, 8), M.trim, 0.1, 2.08, 0));
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.75; const p = mesh(new THREE.ConeGeometry(0.075, 0.5 - Math.abs(i - 2) * 0.08, 4), M.trim, 0.1 + Math.cos(a) * 0.25, 2.32 - Math.abs(i - 2) * 0.03, Math.sin(a) * 0.25); p.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.25); b.add(p); }
  // 망토: 어깨 뒤에서 땅 가까이까지 세 폭, 걸음에 따라 펄럭인다. 안쪽 끝이 헤져 있다
  for (let i = 0; i < 3; i++) { const z = (i - 1) * 0.55; const p = mesh(facePlate([[-0.3, 0], [0.3, 0], [0.38, -2.3], [0.12, -2.65], [-0.08, -2.35], [-0.38, -2.7]], 0.07, 0.02), i === 1 ? M.plate2 : M.plate, -0.52, 1.45, z); p.rotation.set((1 - i) * 0.08, (1 - i) * 0.35, -0.2 - Math.sin((ph >= 0 && ph < 1 ? ph : 0) * TAU * 2 + i) * 0.04); b.add(p); }
  // 어깨: 금테 두른 세 겹 판
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const p = mesh(hull([[oval(7, 0.5 - i * 0.05, 0.4 - i * 0.04), 0], [oval(7, 0.36, 0.28), 0.22]]), i % 2 ? M.trim : M.plate, 0, 1.42 - i * 0.2, s * (1.08 + i * 0.07)); p.rotation.x = s * 0.35; b.add(p); }
  // 오른손 큰 칼 (어깨에 기대지 않고 앞으로 비껴 든다)
  const SR = V(0, 1.2, 1.1), HR = V(0.75 - sw * 0.12, 0.35, 1.3), er = joint(SR, HR, 0.75, 0.75, V(-0.6, -0.5, 0.8)); strut(b, SR, er, seg(0.19), 0.32, M.frame, X); strut(b, er, HR, seg(0.21), 0.36, M.plate2, X); b.add(mesh(new THREE.DodecahedronGeometry(0.21, 0), M.dark, HR.x, HR.y, HR.z));
  const B = new THREE.Group(); B.position.copy(HR); B.rotation.set(-0.18, 0, 0.62); b.add(B); B.add(mesh(cyl(0.06, 0.06, 0.7, 7), M.dark, -0.05, 0, 0)); B.add(mesh(new THREE.BoxGeometry(0.12, 0.75, 0.16), M.trim, 0.32, 0, 0));
  B.add(mesh(prism([[0.35, -0.22], [2.4, -0.2], [2.95, 0.1], [2.3, 0.17], [0.35, 0.2]], 0.1, 0.03), M.trim)); B.add(lit(prism([[0.45, -0.05], [2.2, -0.05], [2.4, 0], [0.45, 0.04]], 0.12, 0.005), hunger));
  // 왼손 쌍포
  const SL = V(0, 1.2, -1.1), HL = V(0.55 + sw * 0.12, 0.45, -1.32), el = joint(SL, HL, 0.72, 0.72, V(-0.6, -0.5, -0.8)); strut(b, SL, el, seg(0.19), 0.32, M.frame, X); strut(b, el, HL, seg(0.2), 0.34, M.plate2, X);
  const G = new THREE.Group(); G.position.copy(HL); b.add(G); G.add(mesh(hullX([[ngon(7, 0.24, 0.26), -0.45], [ngon(7, 0.34, 0.36), 0], [ngon(7, 0.28, 0.3), 0.7]]), M.plate));
  for (const yy of [-0.13, 0.13]) { tube(G, V(0.65, yy, 0), V(1.55, yy, 0), 0.11, 0.1, M.dark, 8); G.add(mesh(cyl(0.14, 0.14, 0.2, 8), M.trim, 1.55, yy, 0)); G.add(lit(cyl(0.07, 0.07, 0.22, 6), hunger, 1.55, yy, 0)); }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { en_juggernaut: juggernaut, ug_bulwark: rampart, un_governor: governor };
