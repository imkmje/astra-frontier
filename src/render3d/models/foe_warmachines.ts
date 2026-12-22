/**
 * 큰 적 다섯 다시 지음. 예전에는 넷이 같은 전차·장갑차를 부풀린 모양이었다.
 *  - un_bridgehead 강하 요새 「교두보」: 여섯 다리로 내려앉은 육각 요새. 둘레에 병력 문, 가운데 도는 쌍포탑.
 *  - un_ironwall 돌격 함선 「철벽」: 쐐기 뱃머리에 두꺼운 벽판을 두른 낮게 뜬 전함. 옆구리에 포문 여섯.
 *  - ug_hammer 강습 기갑 「망치」: 궤도 위에 선 상반신과 커다란 쇠망치 팔 둘. 감았다가 땅을 내리친다.
 *  - ug_hawkeye 저격 포대 「매의 눈」: 몸보다 훨씬 긴 포신과 큰 조준경, 버팀 다리 넷.
 *  - en_archon 성소 문지기 「아르콘」: 등에 돌문을 진 거대한 흑요석 거인. 문틈으로 불씨가 샌다.
 * 앞이 +x, 위가 +y. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { facePlate, hull, hullX, kitMat, lit, mesh, ngon, prism, step, tube, type P2 } from '../shapeKit';
import { strikeOf } from '../strike';
import { TAU, V, arm, bobOf, legs } from '../trooperKit';
import { mats } from './foe_walkers';
import { LACQ, UNION, track, turretAt } from './foe_vehicles';

const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cylX = (r0: number, r1: number, h: number, n: number) => new THREE.CylinderGeometry(r1, r0, h, n).rotateZ(-Math.PI / 2);
const sym = (p: P2[]): P2[] => [...p, ...p.slice().reverse().map(([a, b]) => [-a, b] as P2)];

/* ─────────────── 교두보: 떨어져 박힌 육각 요새 ─────────────── */
function bridgehead(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(UNION), six = (r: number) => ngon(6, r, r, Math.PI / 6);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6, c = Math.cos(a), s = Math.sin(a), [dx, up] = step(ph, (i % 2) * 0.5, 0.5, 0.16, 0.65), f = V(c * 4.1 + dx, up, s * 4.1), K = V(c * 3.3, 1.75 + up * 0.5, s * 3.3);
    const p = mesh(hull([[ngon(6, 0.75, 0.75), 0], [ngon(6, 0.6, 0.6), 0.22], [ngon(6, 0.25, 0.25), 0.42]]), M.dark, f.x, f.y, f.z); g.add(p);
    tube(g, V(c * 2.2, 1.35, s * 2.2), K, 0.3, 0.26, M.plate2, 6); tube(g, K, V(f.x, f.y + 0.35, f.z), 0.2, 0.17, M.trim, 7); tube(g, V(c * 2.3, 0.85, s * 2.3), V(f.x * 0.93, f.y + 0.5, f.z * 0.93), 0.1, 0.1, M.frame, 6);
  }
  // 아래: 그을린 열막이 접시와 식어 가는 분사구
  g.add(mesh(hull([[six(1.2), 0.42], [six(2.5), 0.8], [six(2.75), 1.15]]), M.dark)); g.add(lit(new THREE.CylinderGeometry(0.75, 0.95, 0.16, 12), M.glow, 0, 0.42, 0));
  g.add(mesh(hull([[six(2.75), 1.15], [six(2.95), 1.5], [six(2.6), 2.65], [six(2.35), 2.8]]), M.plate)); g.add(mesh(hull([[six(2.99), 1.44], [six(2.99), 1.62]]), M.trim));
  // 면마다: 병력 문(번갈아 열린 문 + 내린 비탈판) 또는 두꺼운 덧판
  for (let i = 0; i < 6; i++) {
    const F = new THREE.Group(); F.rotation.y = -(i + 0.5) * TAU / 6; g.add(F); const X = 2.42;
    if (i % 2 === 0) { F.add(mesh(facePlate(sym([[0.62, 1.55], [0.62, 2.4], [0.45, 2.55]]), 0.12, 0.02), M.frame, X + 0.12, 0, 0)); F.add(lit(facePlate(sym([[0.45, 1.62], [0.45, 2.3], [0.34, 2.4]]), 0.05, 0), M.glow, X + 0.2, 0, 0)); const r = mesh(box(1.5, 0.1, 1.0), M.plate2, X + 0.8, 1.05, 0); r.rotation.z = -0.62; F.add(r); for (const s of [-1, 1]) { const e = mesh(box(1.5, 0.14, 0.08), M.trim, X + 0.8, 1.09, s * 0.5); e.rotation.z = -0.62; F.add(e); } }
    else { const p = mesh(facePlate(sym([[0.85, 1.5], [1.0, 2.0], [0.75, 2.6]]), 0.2, 0.05), M.plate2, X + 0.14, 0, 0); p.rotation.z = 0.12; F.add(p); for (const s of [-1, 1]) F.add(mesh(box(0.1, 0.7, 0.12), M.trim, X + 0.0, 2.05, s * 0.5)); F.add(lit(box(0.06, 0.09, 0.7), M.glow, X - 0.02, 2.38, 0)); }
  }
  // 위: 단 하나 + 둘레의 작은 포 셋 + 신호탑
  g.add(mesh(hull([[six(2.0), 2.78], [six(1.75), 3.25]]), M.plate2)); g.add(lit(hull([[six(2.04), 2.84], [six(2.0), 2.92]]), M.glow));
  for (let i = 0; i < 3; i++) { const a = (i * 2 + 1.5) * TAU / 6; const t = new THREE.Group(); t.position.set(Math.cos(a) * 2.15, 2.8, Math.sin(a) * 2.15); t.rotation.y = -a; g.add(t); t.add(mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.26, 8), M.frame, 0, 0.12, 0)); for (const s of [-1, 1]) tube(t, V(0.1, 0.2, s * 0.09), V(0.75, 0.28, s * 0.09), 0.045, 0.04, M.dark, 6); }
  tube(g, V(-1.5, 3.2, 0.9), V(-1.5, 5.4, 0.9), 0.07, 0.04, M.frame); for (let i = 0; i < 3; i++) g.add(mesh(box(0.05, 0.05, 0.9 - i * 0.22), M.frame, -1.5, 4.2 + i * 0.4, 0.9)); g.add(lit(new THREE.SphereGeometry(0.1, 8, 6), M.glow, -1.5, 5.45, 0.9));
  // 도는 쌍포탑
  const T = turretAt(g, 0, 3.25, 3.6, 0.62);
  T.add(mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.2, 14), M.dark, 0, 0.08, 0)); T.add(mesh(hullX([[sym([[1.05, 0.15], [1.05, 0.65], [0.7, 1.05]]), -1.25], [sym([[1.2, 0.15], [1.2, 0.7], [0.85, 1.2]]), 0.1], [sym([[0.95, 0.2], [0.95, 0.6], [0.7, 0.85]]), 1.2]]), M.plate)); T.add(mesh(box(0.9, 0.35, 0.9), M.plate2, -0.55, 1.25, 0)); T.add(lit(box(0.05, 0.1, 0.6), M.glow, -0.09, 1.3, 0));
  for (const s of [-1, 1]) { T.add(mesh(cylX(0.32, 0.3, 0.7, 9), M.frame, 1.35, 0.62, s * 0.48)); tube(T, V(1.5, 0.62, s * 0.48), V(3.4, 0.62, s * 0.48), 0.17, 0.14, M.dark, 9); T.add(mesh(cylX(0.22, 0.22, 0.4, 9), M.trim, 3.4, 0.62, s * 0.48)); T.add(mesh(cylX(0.21, 0.21, 0.12, 9), M.trim, 2.4, 0.62, s * 0.48)); }
  return g;
}

/* ─────────────── 철벽: 낮게 뜬 돌격 전함 ─────────────── */
function ironwall(ph: number): THREE.Group {
  const root = new THREE.Group(), M = mats(LACQ), g = new THREE.Group(); g.position.y = 0.75 + (ph >= 0 && ph < 1 ? Math.sin(ph * TAU) * 0.05 : 0); root.add(g);
  const sec = (w: number, y0: number, y1: number, k = 0.72): P2[] => sym([[w * 0.55, y0], [w, y0 + (y1 - y0) * 0.45], [w * k, y1]]);
  g.add(mesh(hullX([[sec(0.35, 0.65, 1.25), 5.3], [sec(1.25, 0.2, 1.8), 3.4], [sec(1.75, 0, 2.1), 0.6], [sec(1.7, 0.05, 2.1), -3.0], [sec(1.3, 0.35, 1.9), -4.3]]), M.plate));
  // 뱃머리 벽판: 앞을 막는 V 자 두꺼운 방패 두 장 + 금빛 테
  for (const s of [-1, 1]) { const P = new THREE.Group(); P.position.set(4.15, 0.95, s * 1.05); P.rotation.y = s * -0.72; g.add(P); P.add(mesh(box(0.32, 2.5, 2.7), M.plate2)); P.add(mesh(box(0.4, 0.2, 2.8), M.trim, 0, 1.22, 0)); P.add(mesh(box(0.4, 0.2, 2.8), M.trim, 0, -1.2, 0)); for (const z of [-0.8, 0, 0.8]) P.add(mesh(box(0.42, 2.1, 0.16), M.frame, 0.02, 0, z)); P.add(lit(box(0.06, 0.12, 2.2), M.glow, 0.2, 0.55, 0)); }
  g.add(mesh(prism([[5.2, 0.4], [6.3, 0.75], [5.2, 1.5]], 0.35, 0.05), M.trim));
  // 옆구리 포문 여섯: 들창이 열려 짧은 포가 나와 있다
  for (const s of [-1, 1]) {
    g.add(mesh(box(6.0, 0.16, 0.22), M.trim, -0.9, 1.05, s * 1.76)); g.add(lit(box(5.6, 0.06, 0.1), M.glow, -0.9, 0.62, s * 1.66));
    for (let i = 0; i < 3; i++) { const x = 1.2 - i * 1.9; g.add(mesh(box(0.95, 0.62, 0.12), M.dark, x, 1.42, s * 1.6)); const l = mesh(box(0.95, 0.07, 0.55), M.plate2, x, 1.86, s * 1.8); l.rotation.x = s * 0.45; g.add(l); tube(g, V(x, 1.4, s * 1.4), V(x, 1.4, s * 2.35), 0.17, 0.14, M.frame, 8); g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 8).rotateX(Math.PI / 2), M.trim, x, 1.4, s * 2.3)); }
    // 뒤쪽 큰 추진기와 아래 부양판
    g.add(mesh(cylX(0.52, 0.62, 1.9, 10), M.frame, -4.2, 1.1, s * 1.35)); g.add(mesh(new THREE.TorusGeometry(0.62, 0.09, 5, 12).rotateY(Math.PI / 2), M.trim, -3.4, 1.1, s * 1.35)); g.add(lit(cylX(0.36, 0.42, 0.12, 10), M.glow, -5.18, 1.1, s * 1.35));
    for (const x of [2.2, -0.6, -3.2]) { g.add(mesh(hull([[ngon(8, 0.62, 0.42), -0.22], [ngon(8, 0.5, 0.34), 0.12]]), M.dark, x, 0, s * 1.05)); g.add(lit(hull([[ngon(8, 0.42, 0.26), -0.3], [ngon(8, 0.5, 0.32), -0.2]]), M.glow, x, 0, s * 1.05)); }
    g.add(mesh(prism([[-3.0, 0], [-4.7, 0], [-5.4, 1.5], [-4.6, 1.55]], 0.16, 0.03), M.plate2, 0, 1.9, s * 0.95));
  }
  // 갑판 위 함교
  g.add(mesh(hullX([[sym([[0.85, 2.0], [0.8, 2.8], [0.55, 3.05]]), -3.3], [sym([[0.95, 2.0], [0.85, 2.9], [0.6, 3.2]]), -1.9], [sym([[0.8, 2.0], [0.7, 2.55], [0.5, 2.7]]), -1.2]]), M.plate2)); g.add(lit(box(0.08, 0.16, 1.0), M.glow, -1.35, 2.82, 0)); tube(g, V(-2.7, 3.1, 0), V(-2.9, 4.7, 0), 0.06, 0.04, M.trim); g.add(mesh(prism([[0, 0], [0, 0.7], [-1.1, 0.55], [-0.8, 0.32], [-1.1, 0.06]], 0.04, 0.01), M.plate, -2.85, 3.85, 0));
  const T = turretAt(g, 1.3, 2.08, 3.4, 0.5);
  T.add(mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.2, 12), M.dark, 0, 0.06, 0)); T.add(mesh(hullX([[sym([[0.8, 0.15], [0.75, 0.75]]), -0.9], [sym([[0.95, 0.12], [0.8, 0.95]]), 0], [sym([[0.6, 0.2], [0.55, 0.7]]), 0.95]]), M.plate)); for (const s of [-1, 0, 1]) { tube(T, V(0.8, 0.5, s * 0.36), V(3.2, 0.5, s * 0.36), 0.14, 0.11, M.dark, 8); T.add(mesh(cylX(0.17, 0.17, 0.28, 8), M.trim, 3.2, 0.5, s * 0.36)); }
  root.userData = g.userData; return root;   // 포탑 표시는 안쪽 묶음에 적힌다
}

/* ─────────────── 망치: 땅을 내리치는 강습 기갑 ─────────────── */
function hammer(ph0: number): THREE.Group {
  const g = new THREE.Group(), M = mats(LACQ), k = strikeOf(ph0), ph = k.ph;
  for (const s of [-1, 1]) track(g, M, s * 1.05, 2.3, 0.5, 0.62, ph);
  g.add(mesh(hullX([[sym([[0.5, 0.5], [0.5, 0.9]]), 1.75], [sym([[0.72, 0.4], [0.72, 1.35]]), 0.9], [sym([[0.72, 0.4], [0.72, 1.4]]), -1.3], [sym([[0.6, 0.6], [0.6, 1.2]]), -1.7]]), M.plate)); g.add(mesh(new THREE.CylinderGeometry(0.6, 0.72, 0.3, 12), M.dark, -0.1, 1.5, 0));
  const B = new THREE.Group(); B.position.set(-0.1 + k.lunge * 0.25, 1.62, 0); B.rotation.z = k.n(-0.06, 0.22, -0.42); g.add(B);
  // 상반신: 넓은 어깨, 파묻힌 머리, 등 굴뚝
  B.add(mesh(hull([[ngon(8, 0.55, 0.6), 0], [ngon(8, 0.85, 1.05), 0.75], [ngon(8, 0.8, 1.1), 1.35], [ngon(8, 0.5, 0.6), 1.7]]), M.plate)); B.add(mesh(facePlate(sym([[0.35, 0.35], [0.6, 0.95], [0.3, 1.3]]), 0.16, 0.04), M.plate2, 0.86, 0, 0)); B.add(lit(new THREE.OctahedronGeometry(0.2, 0), M.glow, 0.98, 0.85, 0));
  B.add(mesh(hull([[ngon(6, 0.3, 0.27), 1.5], [ngon(6, 0.34, 0.3), 1.8], [ngon(6, 0.18, 0.18), 2.1]]), M.plate2, 0.35, 0, 0)); B.add(lit(box(0.06, 0.09, 0.36), M.glow, 0.66, 1.78, 0)); B.add(mesh(prism([[0.2, 0], [-0.35, 0.05], [-0.6, 0.5], [0.05, 0.32]], 0.07, 0.01), M.trim, 0.35, 2.02, 0));
  for (const s of [-1, 1]) { tube(B, V(-0.65, 0.7, s * 0.4), V(-0.95, 2.35, s * 0.45), 0.15, 0.13, M.dark, 8); B.add(lit(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8), M.glow, -0.96, 2.36, s * 0.45)); const p = mesh(hull([[ngon(6, 0.62, 0.42), 0], [ngon(6, 0.55, 0.4), 0.3], [ngon(6, 0.3, 0.2), 0.55]]), M.plate2, 0, 1.3, s * 1.3); p.rotation.x = s * 0.3; B.add(p); B.add(mesh(new THREE.TorusGeometry(0.45, 0.06, 4, 10).rotateX(Math.PI / 2).scale(1.25, 1, 0.85), M.trim, 0, 1.36, s * 1.32)); }
  // 망치 팔 둘: 팔뚝 끝이 통째로 쇠망치. 감으면 머리 위로, 치면 땅까지
  for (const s of [-1, 1]) {
    const S = V(0, 1.25, s * 1.32), sw = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) * s * 0.03 : 0;
    const H = k.v(V(1.15 + sw, 0.2, s * 1.4), V(-0.05, 2.75, s * 1.15), V(2.1, 0.38, s * 0.8), V(1.75, 1.9, s * 1.05)); arm(B, S, H, 1.15, 1.25, V(-0.4, -0.5, s * 0.9), 0.23, M.frame, M.plate, M.dark, 0.28);
    const A = new THREE.Group(); A.position.copy(H); A.rotation.z = k.n(-0.55, 1.4, -1.1, 0.2); B.add(A);
    A.add(mesh(cylX(0.3, 0.3, 0.45, 9), M.trim, 0.15, 0, 0)); A.add(mesh(hullX([[ngon(8, 0.42, 0.42), 0.3], [ngon(8, 0.6, 0.6), 0.48], [ngon(8, 0.6, 0.6), 1.05], [ngon(8, 0.5, 0.5), 1.2]]), M.plate2)); A.add(mesh(cylX(0.52, 0.52, 0.12, 8), M.trim, 1.22, 0, 0)); A.add(lit(cylX(0.61, 0.61, 0.09, 8), M.glow, 0.76, 0, 0)); tube(A, V(-0.35, 0.28, 0), V(0.45, 0.4, 0), 0.08, 0.08, M.trim, 6);
  }
  return g;
}

/* ─────────────── 매의 눈: 긴 저격포 ─────────────── */
function hawkeye(ph: number): THREE.Group {
  const g = new THREE.Group(), M = mats(LACQ), eye = kitMat(glowMat(0xffc65a, 3));
  for (const s of [-1, 1]) track(g, M, s * 0.85, 1.9, 0.32, 0.42, ph);
  g.add(mesh(hullX([[sym([[0.4, 0.4], [0.4, 0.7]]), 1.5], [sym([[0.62, 0.35], [0.62, 1.0]]), 0.7], [sym([[0.62, 0.35], [0.62, 1.05]]), -1.2], [sym([[0.4, 0.5], [0.4, 0.9]]), -1.5]]), M.plate));
  for (const s of [-1, 1]) for (const e of [-1, 1]) { const K = V(e * 1.5, 1.15, s * 1.55), f = V(e * 1.85, 0.0, s * 2.0); tube(g, V(e * 0.8, 0.8, s * 0.6), K, 0.13, 0.1, M.plate2, 6); tube(g, K, V(f.x, 0.22, f.z), 0.08, 0.07, M.trim, 6); g.add(mesh(new THREE.CylinderGeometry(0.16, 0.34, 0.2, 7), M.dark, f.x, 0.1, f.z)); }
  const T = turretAt(g, -0.15, 1.05, 6.0, 1.02);
  T.add(mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.2, 12), M.dark, 0, 0.06, 0)); for (const s of [-1, 1]) T.add(mesh(prism([[-0.75, 0.1], [0.55, 0.1], [0.35, 1.3], [-0.35, 1.45]], 0.16, 0.03), M.plate2, 0, 0, s * 0.5));
  const P = new THREE.Group(); P.position.set(0, 1.0, 0); T.add(P);
  // 포신: 위아래 두 줄 레일 사이로 빛이 흐른다
  P.add(mesh(hullX([[sym([[0.3, -0.35], [0.3, 0.35]]), -1.9], [sym([[0.38, -0.4], [0.38, 0.42]]), -0.4], [sym([[0.28, -0.26], [0.28, 0.3]]), 1.1]]), M.plate)); for (const e of [-1, 1]) P.add(mesh(hullX([[sym([[0.2, e * 0.2 - 0.09], [0.2, e * 0.2 + 0.09]]), 0.9], [sym([[0.12, e * 0.15 - 0.06], [0.12, e * 0.15 + 0.06]]), 5.7]]), M.dark)); P.add(lit(box(4.6, 0.07, 0.1), M.glow, 3.3, 0, 0));
  for (let i = 0; i < 5; i++) P.add(mesh(box(0.2, 0.62 - i * 0.05, 0.46 - i * 0.04), M.trim, 1.5 + i * 0.92, 0, 0)); P.add(mesh(box(0.42, 0.52, 0.42), M.frame, 5.75, 0, 0)); P.add(mesh(prism([[-1.9, -0.3], [-1.9, 0.3], [-2.9, 0.05], [-2.9, -0.75], [-2.6, -0.75]], 0.24, 0.04), M.plate2)); for (const s of [-1, 1]) { const f = mesh(prism([[-0.6, 0.2], [-1.7, 0.3], [-2.5, 1.15], [-1.5, 0.75]], 0.07, 0.01), M.trim, 0, 0, s * 0.34); f.rotation.x = s * 0.5; P.add(f); }
  // 매의 눈: 포 위 큰 조준경
  P.add(mesh(cylX(0.3, 0.42, 1.2, 12), M.plate2, 0.1, 0.82, 0)); P.add(mesh(new THREE.TorusGeometry(0.42, 0.07, 5, 14).rotateY(Math.PI / 2), M.trim, 0.72, 0.82, 0)); P.add(lit(new THREE.SphereGeometry(0.35, 12, 8).scale(0.45, 1, 1), eye, 0.7, 0.82, 0)); P.add(mesh(new THREE.SphereGeometry(0.13, 8, 6), M.dark, 0.85, 0.82, 0)); P.add(mesh(prism([[-0.1, 0], [0.95, 0.12], [0.85, 0.22], [-0.3, 0.16]], 0.85, 0.02), M.plate, 0, 1.16, 0)); P.add(mesh(box(0.3, 0.4, 0.2), M.frame, 0, 0.5, 0));
  return g;
}

/* ─────────────── 아르콘: 등에 문을 진 흑요석 거인 ─────────────── */
function archon(ph0: number): THREE.Group {
  const g = new THREE.Group(), k = strikeOf(ph0), ph = k.ph, st = (h: number, r: number) => kitMat(new THREE.MeshStandardMaterial({ color: h, roughness: r, metalness: 0.35, flatShading: true }));
  const A = st(0x2c2229, 0.25), B0 = st(0x46363f, 0.35), C = st(0x18121a, 0.15), gold = st(0xa8803a, 0.4), ember = glowMat(0xff8a3a, 2.6), hot = glowMat(0xffc070, 3);
  const hipY = 2.35 + bobOf(ph, 0.05) - k.on * 0.12;
  legs(g, ph, { hipY, hipZ: 0.52, footZ: 0.72, L1: 1.2, L2: 1.15, w: 0.3, stride: 1.15, duty: 0.66, lift: 0.3, split: k.on * 0.2, thigh: A, shin: B0, boot: C, knee: gold, boot3: [1.05, 0.62, 0.42] });
  const b = new THREE.Group(); b.position.y = hipY; b.rotation.set(0, k.n(0, 0.3, -0.35), k.n(-0.06, 0.14, -0.3)); g.add(b);
  b.add(mesh(hull([[ngon(6, 0.5, 0.62), -0.3], [ngon(6, 0.6, 0.72), 0.15], [ngon(6, 0.48, 0.55), 0.5]]), C)); b.add(lit(hull([[ngon(6, 0.42, 0.5), 0.45], [ngon(6, 0.44, 0.52), 0.6]]), ember)); for (const s of [-1, 0, 1]) b.add(mesh(facePlate(sym([[0.18, -0.95], [0.24, 0.1]]), 0.12, 0.03), s ? B0 : gold, 0.6, 0, s * 0.42));
  b.add(mesh(hull([[ngon(6, 0.55, 0.65), 0.58], [ngon(6, 0.85, 1.15), 1.25], [ngon(6, 0.8, 1.2), 1.8], [ngon(6, 0.4, 0.5), 2.2]]), A)); for (const s of [-1, 1]) { const p = mesh(prism([[0, 0], [0.55, 0.3], [0.5, 0.95], [0, 1.15]], 0.16, 0.04).rotateY(-Math.PI / 2 * s), B0, 0.86, 0.75, s * 0.1); p.rotation.z = -0.05; b.add(p); }
  b.add(lit(box(0.08, 1.1, 0.12), hot, 0.9, 1.3, 0)); b.add(lit(new THREE.OctahedronGeometry(0.26, 0), hot, 0.95, 1.45, 0));
  // 머리: 파묻힌 돌 투구, 외눈 틈, 떠 있는 왕관 조각
  b.add(mesh(hull([[ngon(6, 0.3, 0.28), 2.05], [ngon(6, 0.38, 0.34), 2.45], [ngon(6, 0.24, 0.24), 2.85]]), C, 0.2, 0, 0)); b.add(lit(box(0.06, 0.1, 0.42), hot, 0.55, 2.5, 0)); b.add(lit(box(0.06, 0.4, 0.07), hot, 0.55, 2.42, 0)); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.62 + Math.PI; b.add(mesh(new THREE.OctahedronGeometry(0.13, 0).scale(0.8, 2.6 - Math.abs(i - 2) * 0.5, 0.8), i === 2 ? gold : B0, 0.2 + Math.cos(a) * 0.55, 3.15, Math.sin(a) * 0.55)); }
  // 등의 문: 돌기둥 둘 + 상인방 + 살짝 벌어진 문짝 + 틈의 불씨
  const D = new THREE.Group(); D.position.set(-0.95, 0.5, 0); D.rotation.z = 0.1; b.add(D);
  for (const s of [-1, 1]) { D.add(mesh(hull([[ngon(4, 0.4, 0.34, Math.PI / 4), -0.6], [ngon(4, 0.32, 0.28, Math.PI / 4), 2.9], [ngon(4, 0.42, 0.36, Math.PI / 4), 3.1]]), B0, 0, 0, s * 1.65)); const l = new THREE.Group(); l.position.set(0, 0, s * 1.42); l.rotation.y = s * 0.24; D.add(l); l.add(mesh(box(0.18, 3.2, 1.3), A, 0, 1.2, -s * 0.66)); for (let i = 0; i < 3; i++) l.add(mesh(box(0.26, 0.12, 1.05), gold, 0, 0.2 + i * 1.0, -s * 0.66)); l.add(lit(box(0.24, 1.6, 0.06), ember, 0, 1.2, -s * 0.66)); }
  D.add(lit(box(0.06, 3.1, 0.5), hot, -0.12, 1.2, 0)); D.add(mesh(prism([[-2.2, 0], [2.2, 0], [1.7, 0.5], [0, 0.95], [-1.7, 0.5]], 0.62, 0.05).rotateY(Math.PI / 2), C, 0, 3.05, 0)); D.add(lit(new THREE.OctahedronGeometry(0.24, 0), ember, 0.36, 3.45, 0));
  // 어깨 덩이와 큰 팔: 오른손이 감았다 내리찍고, 왼손은 막는다
  for (const s of [-1, 1]) {
    const S = V(0.05, 1.75, s * 1.3); const p = mesh(hull([[ngon(5, 0.55, 0.45), -0.35], [ngon(5, 0.68, 0.55), 0.1], [ngon(5, 0.2, 0.18), 0.75]]), s > 0 ? B0 : A, S.x, S.y + 0.1, S.z * 1.05); p.rotation.x = s * 0.35; b.add(p);
    const sw = ph >= 0 && ph < 1 ? Math.sin(ph * TAU) * s * 0.25 : 0, r = V(0.75 - sw, 0.1, s * 1.6), H = s > 0 ? k.v(r, V(-0.1, 3.3, 1.5), V(2.0, -0.4, 0.5), V(1.6, 2.4, 1.2)) : k.v(r, V(0.9, 0.7, -1.4), V(0.3, 0.2, -1.7));
    arm(b, S, H, 1.15, 1.2, V(-0.5, -0.5, s * 0.8), 0.26, A, B0, C, 0.34); b.add(mesh(new THREE.DodecahedronGeometry(0.42, 0), C, H.x, H.y, H.z)); b.add(lit(new THREE.TorusGeometry(0.4, 0.05, 4, 6), ember, H.x, H.y, H.z)); for (let i = 0; i < 3; i++) b.add(mesh(new THREE.OctahedronGeometry(0.14, 0).scale(1.9, 0.9, 0.9), B0, H.x + 0.42, H.y - 0.12, H.z + (i - 1) * 0.26));
  }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { un_bridgehead: bridgehead, un_ironwall: ironwall, ug_hammer: hammer, ug_hawkeye: hawkeye, en_archon: archon };
