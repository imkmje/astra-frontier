/**
 * 결 수호체 (이온 · 위상, 다시 지음): 이온이 벤 공간에서 떨어져 나온 무거운 단면 덩어리.
 * 예전에는 상자 판 여섯이 둥글게 서 있었다 → 앞을 반달처럼 감싸는 두꺼운 검은 방패판 다섯(판마다 가로로 썰려 위아래가 어긋나고,
 * 썰린 틈으로 청록 솔기가 샌다), 뒤를 막는 작은 판 둘, 가운데 위아래로 썰려 어긋난 검은 기둥 몸(틈마다 별빛 허공과 솔기 고리),
 * 양옆에서 앞으로 휘어 나온 넓은 위상 칼날 둘(넓게 쓸어 베는 평타), 옆으로 비껴 겹친 반투명 윤곽(접힌 공간), 발밑 떠 있는 조각들.
 * 위상 재질은 이온의 다른 병력과 같다: 빛을 먹는 무광 검은 면 · 청록 날 · 짙은 남빛 허공 · 흰 별빛.
 * 앞이 +x, 위가 +y. 떠 있는 기체라 ph 는 위아래 흔들림에만 쓴다 (부품 수는 늘 같다).
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { type P2, TAU, V, kitMat, lit, mesh, prism, seam, topPlate } from '../formKit';

const SEAM = 0x7fe9ff;
function mats() {
  return {
    /** 무광 검은 단면 */ body: kitMat(new THREE.MeshStandardMaterial({ color: 0x161b28, roughness: 0.86, metalness: 0.2, flatShading: true })),
    /** 판 겉 (조금 밝은 검정: 판 모서리가 읽히게) */ face: kitMat(new THREE.MeshStandardMaterial({ color: 0x232a3c, roughness: 0.7, metalness: 0.3, flatShading: true })),
    /** 청록 날·솔기 */ seam: kitMat(new THREE.MeshStandardMaterial({ color: SEAM, emissive: SEAM, emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.1, flatShading: true })),
    /** 틈 속 허공 */ hole: kitMat(new THREE.MeshStandardMaterial({ color: 0x03050c, emissive: 0x15265a, emissiveIntensity: 1.1, roughness: 1, metalness: 0 })),
    /** 별빛 */ star: kitMat(new THREE.MeshStandardMaterial({ color: 0xeafcff, emissive: 0xeafcff, emissiveIntensity: 2.2, roughness: 0.2 })),
    /** 어긋난 윤곽: 반투명 청록 한 겹 */ echo: kitMat(new THREE.MeshStandardMaterial({ color: 0x2a8fa6, emissive: SEAM, emissiveIntensity: 0.25, transparent: true, opacity: 0.16, depthWrite: false, roughness: 0.6 })),
    /** 가운데 핵 */ core: kitMat(new THREE.MeshStandardMaterial({ color: 0xbff6ff, emissive: 0xbff6ff, emissiveIntensity: 2.6, roughness: 0.3 })),
  };
}
type Mats = ReturnType<typeof mats>;

/** 방패판 윤곽 (앞에서 본 모양: z 옆, y 위). 아래가 뾰족하고 위 모서리가 깎였다. 높이 0~1 */
const PLATE: P2[] = [[0, -0.5], [0.3, -0.28], [0.34, 0.36], [0.2, 0.5], [-0.2, 0.5], [-0.34, 0.36], [-0.3, -0.28]];
/** 판 하나: 썰린 선 cut(높이 비율)에서 위아래 두 조각으로 나뉘어 어긋나고, 틈에 청록 솔기. 판 면은 +x(밖)을 본다 */
function plate(G: THREE.Group, M: Mats, w: number, h: number, t: number, cut: number, shift: number, echo: boolean): void {
  const lo = PLATE.filter(([, y]) => y < cut - 0.5).concat([[0.33, cut - 0.5], [-0.33, cut - 0.5]] as P2[]);
  const hi = PLATE.filter(([, y]) => y > cut - 0.5).concat([[-0.33, cut - 0.5], [0.33, cut - 0.5]] as P2[]);
  const sortRing = (pts: P2[]) => pts.slice().sort((a, b) => Math.atan2(a[1] - (cut - 0.5), a[0]) - Math.atan2(b[1] - (cut - 0.5), b[0]));
  const shape = (pts: P2[], dy: number) => sortRing(pts).map(([z, y]) => [z * w, (y + 0.5) * h + dy] as P2);
  const gap = h * 0.05;
  const a = mesh(prism(shape(lo, -gap / 2), t, 0.03).rotateY(Math.PI / 2), M.body); a.position.z = -shift; G.add(a);
  const b = mesh(prism(shape(hi, gap / 2), t, 0.03).rotateY(Math.PI / 2), M.face); b.position.set(-t * 0.25, 0, shift); G.add(b);
  // 썰린 틈: 허공 띠 + 솔기
  G.add(mesh(new THREE.BoxGeometry(t * 0.6, gap * 1.2, w * 0.62), M.hole, -t * 0.1, cut * h, 0));
  G.add(lit(new THREE.BoxGeometry(t * 1.05, gap * 0.35, w * 0.66), M.seam, 0, cut * h - gap * 0.1, 0));
  // 바깥 모서리 솔기 (위 조각 앞 테두리)
  const top = shape(hi, gap / 2);
  for (let i = 0; i + 1 < top.length; i++) {
    const [z0, y0] = top[i], [z1, y1] = top[i + 1];
    if (Math.min(y0, y1) < cut * h + gap) continue;
    seam(G, V(t * 0.52 - t * 0.25, y0, z0 + shift), V(t * 0.52 - t * 0.25, y1, z1 + shift), 0.022, M.seam);
  }
  if (echo) { const e = lit(prism(PLATE.map(([z, y]) => [z * w * 1.08, (y + 0.5) * h * 1.04] as P2), t * 0.6, 0).rotateY(Math.PI / 2), M.echo); e.position.set(0.05, -h * 0.02, w * 0.28); G.add(e); }
}

function warden(ph0: number): THREE.Group {
  const k = strikeOf(ph0), ph = k.ph;
  const g = new THREE.Group(), M = mats();
  const y = 0.62 + (ph >= 0 ? Math.sin(ph * TAU) * 0.06 : 0);
  // ── 가운데 몸: 세 조각으로 썰려 어긋난 검은 기둥 (육각), 틈마다 허공·솔기 고리·별
  const pieces: Array<[number, number, number, number]> = [[0.26, 0.4, 0.4, 0.0], [0.42, 0.36, 0.44, 0.07], [0.36, 0.2, 0.3, -0.06]];  // 아래 반지름, 위 반지름, 높이, 옆 어긋남
  let cy = y + 0.2;
  pieces.forEach(([r0, r1, h, dz], i) => {
    g.add(mesh(new THREE.CylinderGeometry(r1, r0, h, 6), i === 1 ? M.face : M.body, (i - 1) * 0.04, cy + h / 2, dz));
    cy += h;
    if (i < 2) {
      g.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 6), M.hole, 0, cy + 0.035, 0));
      g.add(lit(new THREE.TorusGeometry(0.3, 0.018, 3, 6).rotateX(Math.PI / 2), M.seam, 0, cy + 0.035, dz * 0.5));
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + i; g.add(lit(new THREE.OctahedronGeometry(0.03, 0), M.star, Math.cos(a) * 0.2, cy + 0.035, Math.sin(a) * 0.2)); }
      cy += 0.07;
    }
  });
  // 가슴 핵: 몸 가운데 조각 앞으로 비치는 별빛 눈
  g.add(lit(new THREE.OctahedronGeometry(0.09, 0).scale(0.6, 1.3, 1), M.core, 0.42, y + 0.82, 0.07));
  g.add(lit(new THREE.TorusGeometry(0.13, 0.016, 3, 6).rotateY(Math.PI / 2), M.seam, 0.41, y + 0.82, 0.07));
  // ── 앞 반달 방패판 다섯 + 뒤 작은 판 둘 (판마다 밖을 보고, 위가 살짝 안으로 기운다)
  const ring: Array<[number, number, number, number, boolean]> = [   // 각도, 반지름, 높이 배율, 썰린 높이, 반투명 윤곽
    [0, 0.78, 1.12, 0.56, true], [0.62, 0.76, 1.0, 0.46, false], [-0.62, 0.76, 1.0, 0.62, false], [1.22, 0.7, 0.86, 0.52, false], [-1.22, 0.7, 0.86, 0.4, false],
    [2.5, 0.56, 0.62, 0.5, false], [-2.5, 0.56, 0.62, 0.55, false],
  ];
  ring.forEach(([a, r, hk, cut, echo], i) => {
    const G = new THREE.Group(); G.position.set(Math.cos(a) * r, y - 0.05 + (1 - hk) * 0.4, Math.sin(a) * r); G.rotation.set(0, -a, 0.12); g.add(G);
    plate(G, M, i < 5 ? 0.62 : 0.5, 1.12 * hk, 0.17, cut, (i % 2 ? 1 : -1) * 0.03, echo);
  });
  // ── 넓게 쓸어 베는 위상 칼날 둘: 양 옆구리 판 뒤에서 나와 앞으로 휘어 모인다 (바깥 날은 밝게, 등은 검게)
  // 위에서 본 초승달: 옆구리 뿌리에서 바깥으로 부풀었다가 앞 가운데로 모인다. 바깥 날(밝음) 안쪽에 검은 등
  const bez = (p0: P2, p1: P2, p2: P2, t: number): P2 => [(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]];
  for (const s of [-1, 1]) {
    const outer: P2[] = [], inner: P2[] = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8; outer.push(bez([0.1, s * 0.92], [1.25, s * 1.35], [2.02, s * 0.3], t)); inner.push(bez([0.25, s * 0.74], [1.15, s * 1.0], [2.02, s * 0.3], t)); }
    const blade = outer.concat(inner.slice(0, 8).reverse());
    const spine = inner.slice(0, 8).map(([x, z]) => [x, z] as P2).concat(inner.slice(0, 7).reverse().map(([x, z]) => [x - 0.02, z * 0.86 + s * 0.05] as P2));
    const B = new THREE.Group(); B.position.y = y + 0.4; B.rotation.set(0, -s * k.n(0, 0.95, -0.5), -0.08);   // 양 칼날을 활짝 벌렸다가 가위처럼 모아 벤다
    g.add(B);
    B.add(lit(topPlate(s > 0 ? blade : blade.slice().reverse(), 0.035, 0), M.seam));
    B.add(mesh(topPlate(s > 0 ? spine.slice().reverse() : spine, 0.08, 0.01).translate(0, -0.02, 0), M.body));
    B.add(mesh(new THREE.OctahedronGeometry(0.13, 0).scale(1.5, 0.7, 0.8), M.face, 0.15, 0.02, s * 0.84));   // 칼날 뿌리 마디
  }
  // ── 발밑: 떠 있는 작은 단면 조각 셋 + 허공 원판
  for (let k = 0; k < 3; k++) {
    const a = k * TAU / 3 + 0.5;
    const o = mesh(new THREE.TetrahedronGeometry(0.12, 0), M.body, Math.cos(a) * 0.32, y - 0.32 + (k % 2) * 0.06, Math.sin(a) * 0.32); o.rotation.set(k, k * 2, 0.4); g.add(o);
    g.add(lit(new THREE.OctahedronGeometry(0.025, 0), M.star, Math.cos(a) * 0.32, y - 0.2 + (k % 2) * 0.06, Math.sin(a) * 0.32));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.1, 0.12, 6), M.body, 0, y + 0.13, 0));
  g.add(lit(new THREE.TorusGeometry(0.34, 0.016, 3, 6).rotateX(Math.PI / 2), M.seam, 0, y + 0.1, 0));
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { ion_warden: warden };
