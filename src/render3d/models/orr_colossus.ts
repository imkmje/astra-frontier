/**
 * 시간 거상 (오르, 4.76 고도화): 다섯 조각으로 썰린 검은 모래시계 탑.
 * 허리 잘록한 목에서 금빛 모래빛이 흘러내리고, 가슴 앞 시계판의 금 바늘이 돌며, 바늘 축에서 해시계 바늘(창)이 앞으로 뻗는다.
 * 기운 시계 고리 셋이 서로 엇갈려 돌고, 양 어깨의 떠 있는 판은 반투명 잔상을 뒤로 끌며 오르내린다.
 * 발치엔 작은 판 여섯이 맴돌고, 그 아래 추가 좌우로 흔들린다. 걸음 위상(ph)에 따라 모두 움직인다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const SEAM = 0x7fe9ff;
const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const std = (o: THREE.MeshStandardMaterialParameters) => kit(new THREE.MeshStandardMaterial(o));
/** 강조색(사령관 색)으로 바뀌는 빛 */
const accentGlow = (hex: number, k = 2.6) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 });

/** 부품 하나 놓기 */
function put(p: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o;
}
/** 묶음(그룹) 하나 놓기 */
function grp(p: THREE.Object3D, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, decor = false): THREE.Group {
  const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); if (decor) o.userData.decor = true; p.add(o); return o;
}
/** 재질별로 한 덩어리로 합친다 (장식 표시는 따로 지킨다) → 굽기 전 부품 수를 줄인다 */
function flatten(root: THREE.Group): THREE.Group {
  root.updateMatrixWorld(true);
  const buckets = new Map<string, { mat: THREE.Material; decor: boolean; geos: THREE.BufferGeometry[] }>();
  const ids = new Map<THREE.Material, number>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    let decor = false;
    for (let q: THREE.Object3D | null = m; q; q = q.parent) if (q.userData.decor) { decor = true; break; }
    const mat = m.material as THREE.Material;
    if (!ids.has(mat)) ids.set(mat, ids.size);
    const key = `${ids.get(mat)}${decor ? 'd' : ''}`;
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()) as THREE.BufferGeometry;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.morphAttributes = {}; g.clearGroups();
    g.applyMatrix4(m.matrixWorld);
    const b = buckets.get(key) ?? { mat, decor, geos: [] };
    b.geos.push(g); buckets.set(key, b);
  });
  const out = new THREE.Group();
  for (const b of buckets.values()) {
    const me = new THREE.Mesh(b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false)!, b.mat);
    me.castShadow = true; me.receiveShadow = true;
    if (b.decor) me.userData.decor = true;
    out.add(me);
  }
  return out;
}

const hex = (rt: number, rb: number, h: number) => new THREE.CylinderGeometry(rt, rb, h, 6);

function build(ph: number): THREE.Group {
  const moving = ph >= 0 && ph < 3;
  const u = moving ? ph % 1 : 0.12;                 // 멈춘 자세도 고리가 살짝 돌아간 모습
  const t = u * TAU;
  // 재질: 무광 검은 면 · 청록 솔기 · 허공 · 별 · 금 장식 · 모래빛 · 잔상
  const body = std({ color: 0x171c2c, roughness: 0.86, metalness: 0.2, flatShading: true });
  const body2 = std({ color: 0x252d44, roughness: 0.7, metalness: 0.35, flatShading: true });
  const seam = std({ color: SEAM, emissive: SEAM, emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.1, flatShading: true });
  const hole = std({ color: 0x03050c, emissive: 0x15265a, emissiveIntensity: 1.1, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  const star = std({ color: 0xeafcff, emissive: 0xeafcff, emissiveIntensity: 2.2, roughness: 0.2 });
  const gold = std({ color: 0xd9a944, metalness: 0.9, roughness: 0.28, emissive: 0x5a3a08, emissiveIntensity: 0.55 });
  const sand = std({ color: 0xffd68a, emissive: 0xffc46a, emissiveIntensity: 2.8, roughness: 0.5 });
  const echo = std({ color: 0x2a8fa6, emissive: SEAM, emissiveIntensity: 0.3, transparent: true, opacity: 0.16, depthWrite: false, roughness: 0.6 });
  const echo2 = std({ color: 0x2a8fa6, emissive: SEAM, emissiveIntensity: 0.25, transparent: true, opacity: 0.08, depthWrite: false, roughness: 0.6 });
  const core = accentGlow(0xd0e2ff, 2.6);

  const root = new THREE.Group();
  const Y = 0.75 + (moving ? Math.sin(t) * 0.09 : 0);

  // ── 몸: 아래에서 위로 썰린 조각들 [위 반지름, 아래 반지름, 높이]. 0 이 나오면 모래시계 목(잘록한 허리)
  const stack: Array<[number, number, number] | 0> = [
    [1.0, 0.5, 0.7], [0.95, 1.0, 0.55], [0.34, 0.95, 0.7], 0, [0.95, 0.34, 0.7], [0.9, 0.95, 0.6], [0.55, 0.9, 0.5], [0.06, 0.55, 1.25],
  ];
  const gap = 0.12, neck = 0.75;
  let y = Y + 0.25;
  let chestY = 0, neckY = 0, topY = 0;
  stack.forEach((s, i) => {
    if (s === 0) {
      // 모래시계 목: 허공 기둥 + 모래 줄기 + 금 기둥 셋
      neckY = y + neck / 2;
      put(root, new THREE.CylinderGeometry(0.2, 0.2, neck, 6), hole, 0, neckY, 0);
      put(root, new THREE.CylinderGeometry(0.045, 0.06, neck + 0.1, 8), sand, 0, neckY, 0);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + Math.PI / 6;
        put(root, new THREE.CylinderGeometry(0.05, 0.05, neck + 0.5, 6), gold, Math.cos(a) * 0.72, neckY, Math.sin(a) * 0.72);
        put(root, new THREE.OctahedronGeometry(0.1, 0), gold, Math.cos(a) * 0.72, neckY, Math.sin(a) * 0.72);
      }
      // 떨어지는 모래 알갱이: 위상에 따라 아래로 흐른다 (한 바퀴 돌면 제자리 → 이음매 없이 반복)
      for (let k = 0; k < 6; k++) {
        const f = ((u * 2 + k / 6) % 1);
        put(root, new THREE.OctahedronGeometry(0.05, 0), sand, Math.sin(k * 2.1) * 0.06, y + neck - f * neck, Math.cos(k * 2.1) * 0.06);
      }
      y += neck; return;
    }
    const [rt, rb, h] = s;
    const cy = y + h / 2;
    const dz = (i % 2 ? 1 : -1) * 0.07, dx = ((i * 5) % 3 - 1) * 0.04;
    put(root, hex(rt, rb, h), i % 3 === 1 ? body2 : body, dx, cy, dz);
    // 금 테: 조각 윗면 가장자리
    if (rt > 0.3) put(root, new THREE.TorusGeometry(rt * 0.99, 0.03, 3, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 6), gold, dx, cy + h / 2, dz);
    // 면마다 세로 솔기 한 줄 (앞·뒤 번갈아)
    const ra = (rt + rb) / 2;
    if (ra > 0.45) for (const a of [Math.PI / 6 * 2 + i, Math.PI + i * 0.7]) {
      put(root, new THREE.BoxGeometry(0.03, h * 0.7, 0.03), seam, dx + Math.cos(a) * ra * 0.93, cy, dz + Math.sin(a) * ra * 0.93);
    }
    // 뒤로 끌리는 잔상 둘
    put(root, hex(rt * 1.02, rb * 1.02, h * 0.96), echo, dx - 0.7, cy + 0.05, dz);
    put(root, hex(rt, rb, h * 0.92), echo2, dx - 1.35, cy + 0.1, dz);
    if (i === 5) chestY = cy;
    y += h;
    // 조각 사이 틈: 허공 원판 + 솔기 고리 + 별
    if (i < stack.length - 1 && stack[i + 1] !== 0) {
      const r = Math.min(rt, (stack[i + 1] as [number, number, number])[1]);
      const gy = y + gap / 2;
      put(root, new THREE.CylinderGeometry(r * 0.72, r * 0.72, gap * 1.3, 6), hole, 0, gy, 0);
      put(root, new THREE.TorusGeometry(r * 0.82, Math.max(0.016, r * 0.045), 3, 6).rotateX(Math.PI / 2), seam, dx, gy - gap * 0.3, dz);
      for (let k = 0; k < 3; k++) { const a = i + k * 2.4; put(root, new THREE.OctahedronGeometry(0.035, 0), star, Math.cos(a) * r * 0.76, gy, Math.sin(a) * r * 0.76); }
      y += gap;
    }
  });
  topY = y;
  // 아래 조각 위에 쌓인 모래 (빛나는 낮은 원뿔) · 위 조각 아래의 모래 깔때기
  put(root, new THREE.ConeGeometry(0.42, 0.22, 8), sand, 0, neckY - neck / 2 + 0.1, 0);
  put(root, new THREE.ConeGeometry(0.3, 0.18, 8).rotateX(Math.PI), sand, 0, neckY + neck / 2 - 0.08, 0);

  // ── 가슴 시계판 (앞 +x): 허공 원판, 솔기 테, 금 눈금 12, 금 바늘 둘(돈다), 바늘 축에서 앞으로 뻗은 해시계 창
  const face = grp(root, 0.86, chestY, 0.07, 0, Math.PI / 2, 0);
  put(face, new THREE.CircleGeometry(0.5, 24), hole, 0, 0, 0.005);
  put(face, new THREE.TorusGeometry(0.52, 0.04, 4, 32), gold, 0, 0, 0.02);
  put(face, new THREE.TorusGeometry(0.42, 0.012, 3, 32), seam, 0, 0, 0.02);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU, big = k % 3 === 0;
    put(face, new THREE.BoxGeometry(big ? 0.12 : 0.06, 0.03, 0.03), big ? gold : star, Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0.03, 0, 0, a);
  }
  const hand = (len: number, w: number, ang: number, m: THREE.Material) => {
    const hg = grp(face, 0, 0, 0.05, 0, 0, ang);
    put(hg, new THREE.BoxGeometry(w, len, 0.025), m, 0, len / 2 - 0.05, 0);
    put(hg, new THREE.OctahedronGeometry(w * 1.3, 0).scale(1, 1.8, 0.5), m, 0, len - 0.02, 0);
  };
  hand(0.38, 0.045, -t, gold);              // 긴 바늘: 한 걸음 주기에 한 바퀴
  hand(0.26, 0.06, 1.1, gold);               // 짧은 바늘 (멈춰 있다)
  hand(0.42, 0.015, -t * 2 + 0.5, sand);    // 모래빛 초침
  put(face, new THREE.SphereGeometry(0.06, 10, 8), gold, 0, 0, 0.07);
  // 해시계 창(무기): 바늘 축에서 앞으로 뻗은 긴 금 바늘, 고리 셋, 끝에 빛
  put(root, new THREE.CylinderGeometry(0.03, 0.07, 1.5, 8).rotateZ(-Math.PI / 2), gold, 1.65, chestY, 0.07);
  for (const [x, r] of [[1.15, 0.13], [1.5, 0.1], [1.85, 0.07]] as const) put(root, new THREE.TorusGeometry(r, 0.018, 4, 16).rotateY(Math.PI / 2), seam, x, chestY, 0.07);
  put(root, new THREE.OctahedronGeometry(0.09, 0).scale(1.6, 1, 1), core, 2.45, chestY, 0.07);

  // ── 어깨: 떠 있는 큰 판 둘 (번갈아 오르내림) + 바깥 면 작은 시계 + 뒤로 끌리는 잔상
  for (const s of [-1, 1]) {
    const bob = moving ? Math.sin(t + (s > 0 ? 0 : Math.PI)) * 0.12 : 0;
    const sh = grp(root, -0.05, chestY + 0.15 + bob, s * 1.28, s * 0.22, 0, 0);
    put(sh, new THREE.CylinderGeometry(0.5, 0.5, 0.2, 6).rotateX(Math.PI / 2).scale(1.25, 1.7, 1), body2, 0, 0, 0);
    put(sh, new THREE.TorusGeometry(0.52, 0.035, 3, 6).scale(1.25, 1.7, 1), gold, 0, 0, s * 0.1);
    put(sh, new THREE.CircleGeometry(0.3, 20), hole, 0, 0, s * 0.11);
    put(sh, new THREE.TorusGeometry(0.3, 0.025, 3, 24), seam, 0, 0, s * 0.12);
    put(sh, new THREE.BoxGeometry(0.02, 0.24, 0.02), sand, 0, 0.1, s * 0.13, 0, 0, -t * s);
    // 판 가장자리 뾰족 장식(위·아래)
    put(sh, new THREE.ConeGeometry(0.1, 0.45, 6), body, 0, 1.05, 0);
    put(sh, new THREE.ConeGeometry(0.08, 0.35, 6).rotateX(Math.PI), body, 0, -1.0, 0);
    put(sh, new THREE.OctahedronGeometry(0.06, 0), star, 0, 1.3, 0);
    for (const [dx, m] of [[-0.55, echo], [-1.1, echo2]] as const) put(sh, new THREE.CylinderGeometry(0.5, 0.5, 0.18, 6).rotateX(Math.PI / 2).scale(1.25, 1.7, 1), m, dx, 0.06, 0);
  }

  // ── 시계 고리 셋: 엇갈려 돈다 (큰 눈금 4방향 대칭 → 1/4 바퀴씩 돌면 이음매 없음)
  const ring = (R: number, cy: number, tilt: number, spin: number, ticks: number, decor: boolean, tiltZ = 0) => {
    const o = grp(root, 0, cy, 0, Math.PI / 2 - tilt, 0, tiltZ, decor);
    const inner = grp(o, 0, 0, 0, 0, 0, spin);
    put(inner, new THREE.TorusGeometry(R, Math.max(0.02, R * 0.022), 3, 48), seam);
    put(inner, new THREE.TorusGeometry(R * 1.05, R * 0.01, 3, 48), gold);
    for (let k = 0; k < ticks; k++) {
      const a = (k / ticks) * TAU, big = k % (ticks / 4) === 0;
      put(inner, new THREE.BoxGeometry(big ? R * 0.2 : R * 0.08, R * 0.04, R * 0.04), big ? gold : seam, Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92, 0, 0, 0, a);
      if (big) put(inner, new THREE.OctahedronGeometry(R * 0.05, 0), sand, Math.cos(a) * R * 1.1, Math.sin(a) * R * 1.1, 0);
    }
  };
  ring(2.0, neckY, 0.22, u * TAU / 4, 16, true);
  ring(1.45, chestY + 0.9, -0.5, -u * TAU / 4, 12, true, 0.35);
  ring(0.75, topY - 0.55, 0.15, u * TAU / 2, 8, false);

  // ── 꼭대기: 작은 금 관 + 떠 있는 빛 별
  put(root, new THREE.OctahedronGeometry(0.16, 0), core, 0, topY + 0.35 + (moving ? Math.sin(t * 2) * 0.05 : 0), 0, 0, t / 2, 0);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + t / 4; put(root, new THREE.OctahedronGeometry(0.05, 0), star, Math.cos(a) * 0.32, topY + 0.35, Math.sin(a) * 0.32); }

  // ── 발치: 맴도는 작은 판 여섯 (6방향 대칭 → 1/6 바퀴) + 흔들리는 추
  const orbit = grp(root, 0, Y + 0.35, 0, 0, u * TAU / 6, 0, true);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const p = grp(orbit, Math.cos(a) * 1.55, (moving ? Math.sin(t * 2 + k) : Math.sin(k)) * 0.1, Math.sin(a) * 1.55, 0.35, -a, 0.25);
    put(p, new THREE.CylinderGeometry(0.2, 0.2, 0.05, 6), body2);
    put(p, new THREE.TorusGeometry(0.2, 0.014, 3, 6).rotateX(Math.PI / 2), seam, 0, 0.03, 0);
    put(p, new THREE.OctahedronGeometry(0.035, 0), sand, 0, 0.06, 0);
  }
  const pend = grp(root, 0, Y + 0.25, 0, moving ? Math.sin(t) * 0.35 : 0.15, 0, 0);
  put(pend, new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), gold, 0, -0.27, 0);
  put(pend, new THREE.OctahedronGeometry(0.17, 0).scale(1, 1.4, 0.45), gold, 0, -0.6, 0);
  put(pend, new THREE.OctahedronGeometry(0.08, 0).scale(1, 1.4, 0.6), sand, 0, -0.6, 0);
  // 바닥 빛 고리 (사령관 강조색)
  put(root, new THREE.RingGeometry(1.15, 1.3, 6).rotateX(-Math.PI / 2), core, 0, 0.05, 0);
  return flatten(root);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { orr_colossus: build };
