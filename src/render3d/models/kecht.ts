/**
 * 케흐트 부대 (심층족: 땅속 하나의 정신의 손발). 다른 심층족과 한 집안(갑각 · 여러 다리 · 몸에 박힌 발광)이되,
 * 케흐트 부대는 짙은 이끼빛 갑각 위로 바랜 뼈빛 껍질이 여러 겹 덮였고, 껍질 틈마다 연둣빛(새 살)이 새어 나온다.
 *  - kt_crab 껍질 갑각병: 낮고 넓은 등딱지(옆으로 넓다), 앞으로 크게 뻗은 집게팔 둘, 짧은 다리 여섯. 위에서 보면 넓은 타원 + 앞의 큰 집게 둘.
 *  - kt_thrower 허물 투척수: 가늘고 긴 몸을 사마귀처럼 세웠다. 등에 벗은 허물 묶음(빈 껍질 셋을 끈으로), 머리 위로 길게 뒤로 젖힌 던지는 팔.
 *    위에서 보면 앞뒤로 길고 좁은 몸 + 뒤로 뻗은 긴 팔.
 *  - kt_giant 겹껍질 거구: 보병의 1.7배. 웅크린 큰 몸에 지붕 기와처럼 겹친 껍질 세 겹, 앞으로 내민 굵은 팔 둘, 굵은 다리 넷.
 *    껍질을 한 겹 벗을 때마다(kt_giant_l1 · kt_giant_l2) 등 껍질이 한 겹씩 줄고 연둣빛 새 살 틈이 넓어진다. 팔·다리 폭은 그대로라 몸집 기준은 같다.
 *  - kt_husk_*: 허물(미끼). 병력 모양 그대로의 반투명한 빈 껍질. 등이 세로로 갈라져 있고 빛이 없다.
 * 앞이 +x, 위가 +y. ph: 0~1 걷기 위상, 음수·1 이상 = 서 있기. 자세가 바뀌어도 부품 수·꼭짓점 수는 늘 같다 (ph 는 위치·각도에만 쓴다).
 */
import * as THREE from 'three';
import { chitin, glowMat } from '../frontierModels';
import { kitMat, lit, mesh, prism, tube } from '../shapeKit';
import { TAU, V } from '../trooperKit';

type V3 = THREE.Vector3;
const UP = V(0, 1, 0);
/** 갑각(정점 색 명암·마디 줄무늬를 받는다) · 바랜 껍질판(각진 면) · 연둣빛 새 살 · 검은 마디 */
const shell = (hex: number) => kitMat(chitin(hex));
const plate = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7, metalness: 0.04, flatShading: true }));
const flesh = (hex: number) => kitMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.45, metalness: 0, emissive: hex, emissiveIntensity: 0.35 }));
const glow = (hex: number, k = 2.4) => kitMat(glowMat(hex, k));
const MOSS = 0x3c4424, MOSS2 = 0x58602e, BONE = 0xcfc49a, BONE2 = 0xa89c72, DARK = 0x1c1f12, LIME = 0xb8f060;
const mats = () => ({ sh: shell(MOSS), sh2: shell(MOSS2), pl: plate(BONE), pl2: plate(BONE2), dk: plate(DARK), fl: flesh(0x9ccc4a), gl: glow(LIME, 1.7) });
type Mats = ReturnType<typeof mats>;

const ell = (sx: number, sy: number, sz: number, w = 12, h = 8) => new THREE.SphereGeometry(1, w, h).scale(sx, sy, sz);
/** 위쪽 반구 껍질 */
const dome = (sx: number, sy: number, sz: number, w = 12, h = 5) => new THREE.SphereGeometry(1, w, h, 0, TAU, 0, Math.PI / 2).scale(sx, sy, sz);
const sw = (ph: number, k = 1, f = 1, o = 0) => (ph >= 0 && ph < 1 ? Math.sin(ph * TAU * f + o) * k : 0);

/** 밑동이 base 에 있고 dir 쪽으로 뻗은 가시·발톱 */
function spike(g: THREE.Object3D, base: V3, dir: V3, len: number, r: number, mat: THREE.Material, sides = 5, glowing = false): void {
  const geo = new THREE.ConeGeometry(r, len, sides).translate(0, len / 2, 0);
  const m = glowing ? lit(geo, mat) : mesh(geo, mat);
  m.position.copy(base); m.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  g.add(m);
}
/** 다리 하나: 엉덩이 → 무릎(위로 lift, 바깥으로 out) → 발끝. 무릎에 마디 공 */
function leg(g: THREE.Object3D, hip: V3, foot: V3, lift: number, out: number, r: number, mat: THREE.Material, knee: THREE.Material): void {
  const k = hip.clone().lerp(foot, 0.4).add(V(0, lift, Math.sign(foot.z || 1) * out));
  tube(g, hip, k, r, r * 0.85, mat, 6);
  tube(g, k, foot, r * 0.85, r * 0.25, mat, 6);
  g.add(mesh(ell(r * 1.05, r * 1.05, r * 1.05, 6, 4), knee, k.x, k.y, k.z));
}
/** 세발 걸음: 다리 쌍마다 번갈아 딛는다 [앞뒤, 들림] */
function gait(ph: number, i: number, s: number, stride: number, lift: number): [number, number] {
  if (ph < 0 || ph >= 1) return [0, 0];
  const p = (ph + ((i + (s > 0 ? 0 : 1)) % 2) * 0.5) * TAU;
  return [Math.sin(p) * stride, Math.max(0, Math.cos(p)) * lift];
}
/** 다리 쌍들: [엉덩이 x, 발 x, 엉덩이 높이, 엉덩이 폭, 발 폭] */
function legRows(g: THREE.Object3D, ph: number, rows: Array<[number, number, number, number, number]>, lift: number, out: number, r: number, m: Mats, stride: number, up0 = stride * 0.7): void {
  rows.forEach(([hx, fx, hy, hz, fz], i) => {
    for (const s of [-1, 1]) {
      const [dx, up] = gait(ph, i, s, stride, up0);
      leg(g, V(hx, hy, s * hz), V(fx + dx, up, s * fz), lift, out, r, m.sh, m.dk);
    }
  });
}
/** 겹친 껍질 한 장: 반구를 납작하게 눌러 가장자리를 조금 들고, 테두리에 바랜 띠 */
function scale(g: THREE.Object3D, at: V3, sx: number, sy: number, sz: number, tilt: number, body: THREE.Material, rim: THREE.Material): void {
  const d = mesh(dome(sx, sy, sz, 14, 5), body, at.x, at.y, at.z); d.rotation.z = tilt; g.add(d);
  const r = mesh(new THREE.TorusGeometry(1, 0.06, 4, 16).rotateX(Math.PI / 2).scale(sx, 1, sz), rim, at.x, at.y + 0.01, at.z); r.rotation.z = tilt; g.add(r);
}
/** 껍질 틈의 연둣빛 새 살 줄 (등 위 앞뒤로) */
function seam(g: THREE.Object3D, m: Mats, a: V3, b: V3, r: number): void {
  tube(g, a, b, r, r, m.gl, 5, true);
}
/** 가는 틈이 여럿 난 얼굴 가면: 사람이 아닌 얼굴. 매끈한 판 + 가로 틈 셋(빛) */
function slitFace(g: THREE.Object3D, m: Mats, at: V3, k: number): void {
  g.add(mesh(ell(0.16 * k, 0.2 * k, 0.2 * k, 10, 7), m.pl, at.x, at.y, at.z));
  for (let i = 0; i < 3; i++) g.add(lit(new THREE.BoxGeometry(0.03 * k, 0.018 * k, (0.2 - i * 0.04) * k), m.gl, at.x + 0.15 * k, at.y + (0.07 - i * 0.07) * k, at.z));
}

/* ─────────────── 껍질 갑각병 ─────────────── */
/** 큰 집게 한 짝: 어깨 → 팔꿈치 → 손목, 손목에 위·아래 집게날 (open: 벌림) */
function claw(g: THREE.Object3D, m: Mats, root: V3, s: number, reach: number, open: number, k: number): void {
  const elbow = V(root.x + 0.25 * k, root.y + 0.32 * k, s * (Math.abs(root.z) + 0.32 * k));
  const wrist = V(root.x + reach * k, root.y + 0.08 * k, s * (Math.abs(root.z) + 0.2 * k));
  tube(g, root, elbow, 0.09 * k, 0.08 * k, m.sh2, 7);
  tube(g, elbow, wrist, 0.08 * k, 0.07 * k, m.sh2, 7);
  g.add(mesh(ell(0.1 * k, 0.1 * k, 0.1 * k, 7, 5), m.dk, elbow.x, elbow.y, elbow.z));
  // 집게 손바닥: 두툼한 바랜 껍질
  const palm = mesh(ell(0.26 * k, 0.15 * k, 0.15 * k, 10, 7), m.pl, wrist.x + 0.12 * k, wrist.y, wrist.z); g.add(palm);
  // 집게날 둘: 위 날(큰 것)은 open 만큼 들린다
  const tip = V(wrist.x + 0.34 * k, wrist.y, wrist.z);
  const up = new THREE.Group(); up.position.copy(tip); up.rotation.z = open; g.add(up);
  up.add(mesh(prism([[0, 0.02], [0.38, 0.1], [0.5, 0.02], [0.36, -0.03], [0, -0.06]].map(([x, y]) => [x * k, y * k] as [number, number]), 0.1 * k, 0.015), m.pl2));
  const lo = new THREE.Group(); lo.position.copy(tip); lo.rotation.z = -open * 0.5 - 0.1; g.add(lo);
  lo.add(mesh(prism([[0, 0.04], [0.32, 0.0], [0.42, -0.08], [0.28, -0.08], [0, -0.04]].map(([x, y]) => [x * k, y * k] as [number, number]), 0.09 * k, 0.015), m.pl2));
  // 날 안쪽 연둣빛 줄
  g.add(lit(new THREE.BoxGeometry(0.16 * k, 0.02 * k, 0.03 * k), m.gl, tip.x + 0.05 * k, tip.y - 0.01 * k, tip.z));
}

function crab(ph: number): THREE.Group {
  const g = new THREE.Group(), m = mats();
  const y = 0.42 + Math.abs(sw(ph, 0.025, 2));
  // 배·몸통: 낮고 옆으로 넓다
  g.add(mesh(ell(0.55, 0.22, 0.72, 14, 8), m.sh, -0.05, y, 0));
  // 등딱지 세 겹 (뒤 → 앞으로 겹쳐 덮는다, 옆으로 넓게)
  scale(g, V(-0.22, y + 0.06, 0), 0.62, 0.34, 0.86, 0.06, m.sh, m.pl2);
  scale(g, V(0.02, y + 0.12, 0), 0.5, 0.3, 0.74, 0.04, m.sh2, m.pl);
  scale(g, V(0.22, y + 0.16, 0), 0.32, 0.22, 0.52, -0.05, m.sh, m.pl);
  // 껍질 틈의 새 살
  for (const s of [-1, 1]) seam(g, m, V(-0.35, y + 0.3, s * 0.42), V(0.1, y + 0.36, s * 0.46), 0.025);
  seam(g, m, V(-0.55, y + 0.22, 0), V(0.2, y + 0.4, 0), 0.03);
  // 등 가장자리 돌기 (옆으로 뻗어 폭을 키운다)
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) spike(g, V(-0.35 + i * 0.22, y + 0.06, s * (0.78 - i * 0.04)), V(-0.2, 0.35, s * 1), 0.2, 0.05, m.pl2, 4);
  // 얼굴: 앞쪽 낮게, 가는 틈 셋
  slitFace(g, m, V(0.5, y + 0.06, 0), 0.9);
  // 큰 집게팔 둘 (걸으면 번갈아 들썩인다)
  for (const s of [-1, 1]) {
    const open = 0.25 + Math.abs(sw(ph, 0.18, 1, s > 0 ? 0 : Math.PI));
    claw(g, m, V(0.38, y + 0.02, s * 0.34), s, 0.58, open, 1.4);
  }
  // 짧은 다리 여섯 (옆으로 벌어진다)
  legRows(g, ph, [[0.15, 0.32, y - 0.05, 0.42, 0.9], [-0.1, -0.08, y - 0.05, 0.48, 1.0], [-0.35, -0.55, y - 0.05, 0.42, 0.88]], 0.28, 0.12, 0.05, m, 0.187, 0.1);
  return g;
}

/* ─────────────── 허물 투척수 ─────────────── */
function thrower(ph: number): THREE.Group {
  const g = new THREE.Group(), m = mats();
  const y = 0.72 + Math.abs(sw(ph, 0.03, 2));
  // 길고 가는 배 (뒤로 길게, 마디 셋)
  for (let i = 0; i < 3; i++) g.add(mesh(ell(0.3 - i * 0.04, 0.17 - i * 0.02, 0.18 - i * 0.025, 10, 7), i % 2 ? m.sh2 : m.sh, -0.3 - i * 0.42, y + 0.06 - i * 0.04, 0));
  // 세운 앞가슴 (사마귀처럼 비스듬히 위로)
  const chest = mesh(ell(0.15, 0.42, 0.15, 10, 8), m.sh2, 0.16, y + 0.42, 0); chest.rotation.z = -0.4; g.add(chest);
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.TorusGeometry(0.15 - i * 0.01, 0.025, 4, 10).rotateX(Math.PI / 2), m.pl2, 0.08 + i * 0.1, y + 0.2 + i * 0.22, 0));
  // 머리: 길쭉한 가면 (틈 셋)
  slitFace(g, m, V(0.4, y + 0.86, 0), 0.85);
  spike(g, V(0.32, y + 0.98, 0), V(-1, 0.8, 0), 0.28, 0.04, m.pl2, 4); // 뒤로 뻗은 머리 볏
  // 등에 진 허물 묶음: 빈 껍질 셋을 끈으로 (바랜 뼈빛, 아랫면이 열린 반구)
  const pack = new THREE.Group(); pack.position.set(-0.45, y + 0.3, 0); pack.rotation.z = 0.35 + sw(ph, 0.04, 2); g.add(pack);
  for (let i = 0; i < 3; i++) {
    const h = mesh(dome(0.22 - i * 0.02, 0.16, 0.18, 10, 4), i === 1 ? m.pl2 : m.pl, -i * 0.14, 0.12 + i * 0.13, (i - 1) * 0.05);
    h.rotation.z = 0.5 - i * 0.2; pack.add(h);
  }
  pack.add(mesh(new THREE.TorusGeometry(0.2, 0.018, 4, 10).rotateY(Math.PI / 2), m.dk, -0.1, 0.24, 0));
  // 다리 넷: 가늘고 길다
  legRows(g, ph, [[0.02, 0.4, y - 0.02, 0.1, 0.48], [-0.5, -0.85, y - 0.02, 0.1, 0.5]], 0.45, 0.1, 0.035, m, 0.18);
  // 왼팔: 짧게 앞으로 (갈고리)
  const sh = V(0.24, y + 0.62, -0.1);
  tube(g, sh, V(0.48, y + 0.45, -0.2), 0.035, 0.03, m.sh2, 5);
  spike(g, V(0.48, y + 0.45, -0.2), V(0.6, -1, 0), 0.22, 0.035, m.pl2, 4);
  // 던지는 팔: 오른쪽 어깨에서 머리 위로 크게 젖혀 뒤로 길게 뻗는다 (두 마디 + 손에 굳은 껍질 덩이)
  const wind = 0.35 + sw(ph, 0.3, 1);
  const s0 = V(0.22, y + 0.66, 0.12);
  const el = V(0.05, y + 1.2, 0.22);
  const hand = V(-0.2 - wind * 0.6, y + 1.45 - wind * 0.15, 0.26);
  tube(g, s0, el, 0.045, 0.038, m.sh2, 6);
  tube(g, el, hand, 0.038, 0.03, m.sh2, 6);
  g.add(mesh(ell(0.05, 0.05, 0.05, 6, 4), m.dk, el.x, el.y, el.z));
  g.add(mesh(new THREE.IcosahedronGeometry(0.13, 0), m.pl, hand.x - 0.08, hand.y + 0.04, hand.z));
  g.add(lit(new THREE.IcosahedronGeometry(0.07, 0), m.gl, hand.x - 0.08, hand.y + 0.04, hand.z));
  return g;
}

/* ─────────────── 겹껍질 거구 ─────────────── */
/** 거구 재질: 짙은 이끼·갈색 갑각, 바랜 뼈빛 판 테두리. 연둣빛은 판 사이 틈과 드러난 새 살에만 은은하게 (빛이 모양을 덮지 않게) */
const giantMats = () => ({
  ...mats(),
  sh: shell(0x3e3620), sh2: shell(0x4a4826),
  fl: kitMat(new THREE.MeshStandardMaterial({ color: 0x86a64a, roughness: 0.6, metalness: 0, emissive: 0x5a8424, emissiveIntensity: 0.1 })),
  gl: glow(LIME, 0.8),
});
/** 등 껍질 판 하나: 등을 가로로 덮는 두꺼운 반원 통(앞 반지름 rf, 뒤 반지름 rb, 길이 len).
 *  뒤가 더 넓게 들려 뒤 판 위로 기와처럼 겹친다. 뒷가장자리에 바랜 뼈빛 테, 꼭대기에 작은 가시 */
function bandPlate(g: THREE.Object3D, m: Mats, x: number, y0: number, len: number, rf: number, rb: number, wz: number): void {
  const geo = new THREE.CylinderGeometry(rf, rb, len, 14, 1, false, Math.PI, Math.PI).rotateZ(-Math.PI / 2).scale(1, 1, wz);
  g.add(mesh(geo, m.sh2, x, y0, 0));
  // 판 밑면 두께 (안쪽 어두운 판): 겉판보다 조금 작아 가장자리 아래 그늘진 두께로 보인다
  g.add(mesh(new THREE.CylinderGeometry(rf * 0.9, rb * 0.9, len * 1.02, 12, 1, false, Math.PI, Math.PI).rotateZ(-Math.PI / 2).scale(1, 1, wz), m.dk, x - 0.02, y0 - 0.03, 0));
  // 들린 뒷가장자리 테
  g.add(mesh(new THREE.TorusGeometry(rb, 0.045, 5, 14, Math.PI).rotateY(Math.PI / 2).scale(1, 1, wz), m.pl2, x - len / 2, y0, 0));
  // 등줄기 가시
  spike(g, V(x - len * 0.15, y0 + (rf + rb) / 2 - 0.02, 0), V(-0.6, 1, 0), 0.26, 0.07, m.pl2, 4);
}
/** layers: 남은 바깥 껍질 수 (2 = 처음, 1 = 한 겹 벗음, 0 = 두 겹 벗음). 뒤 판부터 벗고, 그 자리에 판보다 낮은 연둣빛 새 살이 드러난다 */
function giantOf(layers: number) {
  return (ph: number): THREE.Group => {
    const g = new THREE.Group(), m = giantMats();
    const y = 0.95 + Math.abs(sw(ph, 0.04, 2));
    // 배·몸통: 낮고 긴 덩어리 (판 아래)
    g.add(mesh(ell(1.0, 0.42, 0.72, 16, 9), m.sh, -0.1, y - 0.02, 0));
    // 새 살 (뒤쪽 몸): 판보다 낮다. 판이 있으면 가려지고, 벗으면 드러난다. 주름 셋
    g.add(mesh(ell(0.62, 0.42, 0.6, 14, 8), m.fl, -0.4, y + 0.08, 0));
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.TorusGeometry(0.44 - i * 0.04, 0.03, 4, 12, Math.PI).rotateY(Math.PI / 2), m.fl, -0.2 - i * 0.24, y + 0.08, 0));
    // 등 껍질 판 셋 (앞 → 뒤). 앞 판은 늘 남는다. 판 간격(0.45)이 판 길이(0.56)보다 짧아 앞 판 뒷가장자리가 뒤 판 위에 얹힌다 → 옆에서 계단
    const plates = [
      { x: 0.32, rf: 0.52, rb: 0.7, keep: true },
      { x: -0.13, rf: 0.56, rb: 0.74, keep: false },
      { x: -0.58, rf: 0.5, rb: 0.66, keep: false },
    ];
    plates.forEach((p, i) => {
      // 뒤 판부터 벗는다: layers 2 = 셋 다, 1 = 뒤 판 벗음, 0 = 가운데 판까지 벗음
      const on = p.keep || (i === 2 ? layers >= 2 : layers >= 1);
      // 벗은 판은 아주 작게 접혀 몸 속으로 (부품 수를 지키려고 지우지 않는다)
      if (on) bandPlate(g, m, p.x, y + 0.02, 0.56, p.rf, p.rb, 1.18);
      else bandPlate(g, m, -0.1, y - 0.05, 0.05, 0.05, 0.05, 1);
      // 판 앞 틈: 어두운 홈 + 은은한 연둣빛 실선 (앞 판 아래로 들어간다)
      const gx = p.x + 0.3, gr = p.rf * 0.97;
      if (on && i > 0) {
        g.add(mesh(new THREE.TorusGeometry(gr, 0.06, 4, 14, Math.PI).rotateY(Math.PI / 2).scale(1, 1, 1.18), m.dk, gx, y + 0.02, 0));
        g.add(lit(new THREE.TorusGeometry(gr * 0.96, 0.018, 3, 14, Math.PI).rotateY(Math.PI / 2).scale(1, 1, 1.18), m.gl, gx - 0.01, y + 0.01, 0));
      } else {
        g.add(mesh(new THREE.TorusGeometry(0.05, 0.01, 4, 14, Math.PI).rotateY(Math.PI / 2), m.dk, -0.1, y - 0.05, 0));
        g.add(lit(new THREE.TorusGeometry(0.04, 0.005, 3, 14, Math.PI).rotateY(Math.PI / 2), m.gl, -0.1, y - 0.05, 0));
      }
    });
    // 꼬리 끝 판 (뒤 끝을 닫는 작은 판, 늘 남는다)
    g.add(mesh(dome(0.32, 0.3, 0.5, 10, 4).rotateZ(Math.PI / 2), m.sh, -1.02, y + 0.0, 0));
    // 머리: 앞 판 아래로 낮게 내민 머리판(바랜 뼈빛) + 짧은 더듬이 집게 둘 + 가는 틈 셋 (앞이 어딘지)
    g.add(mesh(ell(0.34, 0.24, 0.4, 12, 7), m.sh, 0.78, y - 0.1, 0));
    const hp = mesh(dome(0.32, 0.16, 0.42, 12, 4), m.pl2, 0.8, y - 0.02, 0); hp.rotation.z = -0.35; g.add(hp);
    for (let i = 0; i < 3; i++) g.add(lit(new THREE.BoxGeometry(0.03, 0.022, 0.24 - i * 0.05), m.gl, 1.1, y - 0.06 - i * 0.07, 0));
    for (const s of [-1, 1]) spike(g, V(1.02, y - 0.22, s * 0.16), V(1, -0.3, s * 0.25), 0.3, 0.05, m.pl2, 4);
    // 굵은 팔 둘: 앞으로 내밀어 땅을 짚는 몽둥이 팔. 주먹에 바랜 껍질 덩이와 가시
    const swing = sw(ph, 0.12, 1);
    for (const s of [-1, 1]) {
      const sh = V(0.45, y + 0.1, s * 0.62);
      const el = V(0.95, y - 0.05 + s * swing * 0.5, s * 0.85);
      const fist = V(1.45 + s * swing, 0.32, s * 0.78);
      tube(g, sh, el, 0.2, 0.17, m.sh2, 8);
      tube(g, el, fist, 0.17, 0.2, m.sh2, 8);
      g.add(mesh(ell(0.17, 0.17, 0.17, 8, 6), m.dk, el.x, el.y, el.z));
      // 어깨 판 (바랜 뼈빛 테두리 있는 갑각)
      const sp = mesh(dome(0.3, 0.2, 0.26, 10, 4), m.pl2, sh.x, sh.y + 0.08, sh.z); sp.rotation.x = s * 0.7; g.add(sp);
      g.add(mesh(ell(0.32, 0.26, 0.28, 10, 7), m.pl, fist.x, fist.y + 0.05, fist.z));
      for (let k = 0; k < 3; k++) spike(g, V(fist.x + 0.2, fist.y + 0.05 + (k - 1) * 0.12, fist.z), V(1, 0.1 * (k - 1), 0), 0.22, 0.06, m.pl2, 4);
    }
    // 굵은 다리 넷
    legRows(g, ph, [[0.2, 0.6, y - 0.1, 0.5, 1.0], [-0.7, -1.05, y - 0.1, 0.5, 0.95]], 0.4, 0.22, 0.2, m, 0.62, 0.22);
    return g;
  };
}
const giant = giantOf(2);

/* ─────────────── 허물 (빈 껍질) ─────────────── */
/** 병력 모양 그대로 지은 뒤 재질만 반투명한 바랜 껍질로 바꾸고, 등을 세로로 가른 검은 틈을 더한다 */
function huskOf(build: (ph: number) => THREE.Group, slitY: number, slitLen: number): (ph: number) => THREE.Group {
  return () => {
    const g = build(-1);
    const skin = kitMat(new THREE.MeshStandardMaterial({ color: 0xeeeadb, roughness: 0.85, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false, emissive: 0x9aa878, emissiveIntensity: 0.18 }));
    const rim = kitMat(new THREE.MeshStandardMaterial({ color: 0xc8c2a8, roughness: 0.8, metalness: 0, transparent: true, opacity: 0.6, depthWrite: false }));
    let i = 0;
    g.traverse((o) => {
      const me = o as THREE.Mesh;
      if (!me.isMesh) return;
      me.material = i++ % 4 === 0 ? rim : skin;
      me.castShadow = false;
    });
    // 등의 갈라진 틈 (벗고 나온 자리)
    const crack = kitMat(new THREE.MeshStandardMaterial({ color: 0x14160c, roughness: 0.9 }));
    g.add(mesh(new THREE.BoxGeometry(slitLen, 0.05, 0.07), crack, -slitLen * 0.15, slitY, 0));
    return g;
  };
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  kt_crab: crab,
  kt_thrower: thrower,
  kt_giant: giant,
  // 껍질을 벗은 거구 (units3d.look 이 ktLayers 를 보고 고른다)
  kt_giant_l1: giantOf(1),
  kt_giant_l2: giantOf(0),
  // 허물 (units3d.look 이 husk 모양을 보고 고른다)
  kt_husk_crab: huskOf(crab, 0.82, 0.8),
  kt_husk_small: huskOf(crab, 0.82, 0.8),
  kt_husk_thrower: huskOf(thrower, 1.3, 0.5),
  kt_husk_giant: huskOf(giant, 1.78, 1.2),
  kt_husk_wall: huskOf(giant, 1.78, 1.2),
};
