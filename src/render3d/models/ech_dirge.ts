/**
 * 장송 거신 (에코, 4.76 고도화): 앞으로 굽은 거대한 두건 망령이 등에 종탑 틀을 지고 떠간다.
 * 해진 수의 자락과 어깨 망토가 아래로 갈수록 갈래갈래 찢겨 나부끼고, 두건 속 어둠에 두 눈과 촛불 관이 빛난다.
 * 등 위 아치에 매달린 큰 종과 멍에 양 끝 작은 종들이 흔들리며, 오른손엔 종 달린 지팡이, 왼손엔 흔들리는 향로.
 * 몸 둘레로 반투명 넋 줄기 셋과 넋 구슬 여섯이 맴돈다. 걸음 위상(ph)에 따라 모두 움직인다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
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

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** 두 점을 잇는 기둥 + 관절 공 */
function rod(p: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, m: THREE.Material, seg = 10): void {
  const d = new THREE.Vector3().subVectors(b, a);
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), seg), m);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  p.add(o);
  const j = new THREE.Mesh(new THREE.SphereGeometry(Math.max(r1, r2) * 1.05, seg, 8), m); j.position.copy(a); p.add(j);
}

/** 해진 천 자락: 위(0)에서 아래로 len 만큼 늘어지고, 아래로 갈수록 좁아지며 바깥(+z)으로 펄럭인다 */
function tatter(w: number, len: number, t: number, off: number, flare = 0.25): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, len, 2, 7).translate(0, -len / 2, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), d = -y / len;                        // d: 0 위 → 1 아래
    const notch = d > 0.85 && Math.abs(x) < w * 0.2 ? 0.12 * len : 0;       // 끝이 갈라진다
    p.setXYZ(i, x * (1 - d * 0.55) + Math.sin(t + d * 3 + off) * 0.06 * d, y + notch, d * d * flare * len + Math.sin(t * 1 + d * 4 + off) * 0.12 * d * len * 0.35);
  }
  g.computeVertexNormals(); return g;
}
/** 종 모양 (위 0 → 아래로 h) */
function bellGeo(r: number, h: number): THREE.BufferGeometry {
  const prof = [[0.02, 0], [0.42, -0.04], [0.55, -0.2], [0.58, -0.55], [0.68, -0.82], [0.92, -0.97], [1, -1.0], [0.9, -1.02]]
    .map(([x, y]) => new THREE.Vector2(x * r, y * h));
  return new THREE.LatheGeometry(prof, 20);
}

function build(ph: number): THREE.Group {
  const moving = ph >= 0 && ph < 3;
  const u = moving ? ph % 1 : 0.3;
  const t = u * TAU;
  // 넋 천(청록, 스스로 은은히) · 짙은 천 · 쇠 · 청동 종 · 녹청 · 눈·불(강조색) · 속불 · 넋 줄기
  const cloth = std({ color: 0x48706a, emissive: 0x48706a, emissiveIntensity: 0.4, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  const cloth2 = std({ color: 0x24403c, emissive: 0x24403c, emissiveIntensity: 0.3, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  const iron = std({ color: 0x2a2a2c, roughness: 0.4, metalness: 0.7 });
  const bronze = std({ color: 0x6a5a40, metalness: 0.85, roughness: 0.35, side: THREE.DoubleSide });
  const patina = std({ color: 0x5fa894, metalness: 0.3, roughness: 0.7, emissive: 0x1e4a40, emissiveIntensity: 0.4 });
  const voidM = std({ color: 0x030606, roughness: 1, metalness: 0 });
  const eye = accentGlow(0x9fe0d0, 3);
  const fire = std({ color: 0xd8fff4, emissive: 0xc8fff2, emissiveIntensity: 3.2, roughness: 0.4 });
  const wisp = std({ color: 0x7fd8c4, emissive: 0x9fe0d0, emissiveIntensity: 0.9, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });

  const root = new THREE.Group();
  const Y = 0.45 + (moving ? Math.sin(t) * 0.1 : 0);
  const body = grp(root, 0, Y, 0, 0, 0, -0.1);                               // 앞으로 살짝 굽은 몸

  // ── 수의: 아래로 갈수록 가늘어지는 옷자락 (아랫단은 들쭉날쭉)
  const robeP = [[0.12, -0.1], [0.32, 0.4], [0.58, 1.0], [0.8, 1.7], [0.98, 2.25], [0.95, 2.55], [0.62, 2.8], [0.3, 2.92]].map(([r, y]) => new THREE.Vector2(r, y));
  const robe = new THREE.LatheGeometry(robeP, 14);
  { const p = robe.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0.5) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, y - Math.abs(Math.sin(a * 3.5)) * 0.35); } }
    robe.computeVertexNormals(); }
  put(body, robe, cloth);
  // 어깨 망토: 넓게 덮고 끝이 해졌다
  const capeP = [[1.3, 1.8], [1.25, 2.25], [0.95, 2.65], [0.5, 2.9]].map(([r, y]) => new THREE.Vector2(r, y));
  const cape = new THREE.LatheGeometry(capeP, 16);
  { const p = cape.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 1.9) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, y - Math.abs(Math.sin(a * 4)) * 0.3); } }
    cape.computeVertexNormals(); }
  put(body, cape, cloth2);
  // 해진 자락: 옷자락 아랫단과 망토 끝에서 늘어져 펄럭인다
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + 0.2, r = 0.6;
    const o = grp(body, Math.cos(a) * r, 0.75, Math.sin(a) * r, 0, Math.PI / 2 - a, 0);
    put(o, tatter(0.5, 1.1 + (k % 3) * 0.3 + (Math.cos(a) < 0 ? 0.45 : 0), t, k * 1.3, 0.45), k % 2 ? cloth : cloth2);
  }
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU, r = 1.22;
    const o = grp(body, Math.cos(a) * r, 1.95, Math.sin(a) * r, 0, Math.PI / 2 - a, 0);
    put(o, tatter(0.5, 0.7 + (k % 2) * 0.3, t, k * 2.1, 0.15), cloth2);
  }

  // ── 두건: 앞으로 숙인 고깔, 트인 얼굴은 어둠, 두 눈 + 촛불 관
  rod(body, V(0.2, 2.6, 0), V(0.8, 2.75, 0), 0.5, 0.42, cloth2, 10);                                 // 앞으로 내민 목(두건 자락)
  const head = grp(body, 0.95, 2.75, 0, 0, 0, -0.4); head.scale.setScalar(1.15);
  put(head, new THREE.SphereGeometry(0.62, 14, 10), cloth);
  put(head, new THREE.ConeGeometry(0.5, 1.2, 10).rotateZ(Math.PI / 2 + 0.85), cloth, -0.42, 0.3, 0);   // 뒤로 늘어진 고깔
  put(head, new THREE.SphereGeometry(0.46, 12, 8).scale(0.7, 1, 1), voidM, 0.3, -0.05, 0);
  put(head, new THREE.TorusGeometry(0.5, 0.09, 6, 16).rotateY(Math.PI / 2).scale(1, 1.15, 1), cloth2, 0.42, -0.02, 0);  // 두건 테
  for (const z of [-1, 1]) put(head, new THREE.SphereGeometry(0.1, 8, 6).scale(0.8, 0.6, 1), eye, 0.6, 0.02, z * 0.17);
  // 촛불 관: 쇠 고리 + 가시 다섯, 끝마다 넋 불꽃
  const crown = grp(head, 0.05, 0.52, 0, 0, 0, 0.2);
  put(crown, new THREE.TorusGeometry(0.42, 0.04, 5, 20).rotateX(Math.PI / 2), iron);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + 0.3, cx = Math.cos(a) * 0.42, cz = Math.sin(a) * 0.42;
    put(crown, new THREE.CylinderGeometry(0.04, 0.05, 0.22, 6), patina, cx, 0.1, cz);
    const fl = 1 + (moving ? Math.sin(t * 2 + k * 1.9) * 0.25 : 0);
    put(crown, new THREE.ConeGeometry(0.06, 0.2 * fl, 6), fire, cx, 0.3 + 0.1 * fl, cz);
  }

  // ── 등의 종탑 틀: 어깨 멍에 + 아치, 꼭대기에 매단 큰 종
  const FX = -1.0, BY = 2.75;
  put(body, new THREE.BoxGeometry(0.22, 0.22, 3.6), iron, FX, BY, 0);
  for (const s of [-1, 1]) {
    put(body, new THREE.BoxGeometry(0.16, 1.7, 0.16), iron, FX, BY + 0.85, s * 0.95);
    put(body, new THREE.BoxGeometry(0.08, 1.2, 0.08), patina, FX + 0.1, BY + 0.85, s * 0.95);
    put(body, new THREE.OctahedronGeometry(0.16, 0), patina, FX, BY, s * 1.8);
    put(body, new THREE.ConeGeometry(0.09, 0.4, 4), iron, FX, BY + 0.2, s * 1.8);
  }
  put(body, new THREE.TorusGeometry(0.95, 0.09, 5, 18, Math.PI).rotateY(Math.PI / 2), iron, FX, BY + 1.7, 0);
  put(body, new THREE.TorusGeometry(0.95, 0.03, 4, 18, Math.PI).rotateY(Math.PI / 2), patina, FX + 0.1, BY + 1.7, 0);
  put(body, new THREE.OctahedronGeometry(0.16, 0), fire, FX, BY + 2.85, 0);
  // 큰 종: 아치 꼭대기에서 앞뒤로 흔들린다
  const big = grp(body, FX, BY + 2.55, 0, 0, 0, moving ? Math.sin(t) * 0.32 : 0.12);
  put(big, new THREE.CylinderGeometry(0.03, 0.03, 0.15, 6), iron, 0, -0.05, 0);
  put(big, bellGeo(0.8, 1.35), bronze, 0, -0.1, 0);
  put(big, new THREE.TorusGeometry(0.77, 0.05, 5, 24).rotateX(Math.PI / 2), patina, 0, -1.35, 0);
  put(big, new THREE.TorusGeometry(0.48, 0.025, 4, 24).rotateX(Math.PI / 2), eye, 0, -0.6, 0);      // 종 허리 넋 글자 띠
  const clap = grp(big, 0, -0.25, 0, 0, 0, moving ? -Math.sin(t) * 0.25 : 0);
  put(clap, new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), iron, 0, -0.5, 0);
  put(clap, new THREE.SphereGeometry(0.16, 10, 8), fire, 0, -1.05, 0);
  // 멍에 끝 작은 종 둘씩: 사슬에 매달려 엇갈려 흔들린다
  for (const s of [-1, 1]) for (const dz of [0, -0.45]) {
    const z = s * (1.75 + dz);
    const sb = grp(body, FX, BY - 0.1, z, 0, 0, moving ? Math.sin(t + s + dz * 3) * 0.45 : 0.1 * s);
    put(sb, new THREE.CylinderGeometry(0.015, 0.015, 0.55, 4), iron, 0, -0.27, 0);
    put(sb, bellGeo(0.22, 0.38), bronze, 0, -0.55, 0);
    put(sb, new THREE.TorusGeometry(0.21, 0.02, 4, 14).rotateX(Math.PI / 2), patina, 0, -0.93, 0);
    put(sb, new THREE.SphereGeometry(0.05, 6, 4), fire, 0, -0.9, 0);
  }
  // 아치 양옆 장송 깃발: 길게 늘어져 펄럭인다
  for (const s of [-1, 1]) {
    const o = grp(body, FX - 0.05, BY + 1.45, s * 0.95, 0, 0, 0);
    put(o, new THREE.BoxGeometry(0.05, 0.05, 0.5), iron, 0, 0, s * 0.2);
    const fg = grp(o, 0, 0, s * 0.35, 0, 0, 0);
    put(fg, tatter(0.4, 1.7, t, s * 2, 0.1).rotateY(Math.PI / 2), cloth2, 0, 0, 0, 0, 0, 0);
  }

  // ── 팔: 넓은 소매 + 앙상한 손. 오른손(+z) 종 지팡이, 왼손(-z) 흔들리는 향로
  for (const s of [-1, 1]) {
    const sway = moving ? Math.sin(t + (s > 0 ? 0 : Math.PI)) * 0.12 : 0;
    const sh = V(0.2, 2.4, s * 0.95), el = V(0.8 + sway, 1.7, s * 1.3), wr = V(1.3 + sway, 1.5, s * 1.05);
    rod(body, sh, el, 0.3, 0.22, cloth, 10);
    rod(body, el, wr, 0.16, 0.24, cloth, 10);
    put(body, new THREE.CylinderGeometry(0.34, 0.24, 0.35, 10, 1, true), cloth2, wr.x - 0.08, wr.y, wr.z, 0, 0, Math.PI / 2 + 0.3);   // 벌어진 소맷부리
    put(body, new THREE.SphereGeometry(0.13, 8, 6), iron, wr.x + 0.15, wr.y - 0.02, wr.z);
    for (let k = -1; k <= 1; k++) put(body, new THREE.ConeGeometry(0.035, 0.32, 4), iron, wr.x + 0.3, wr.y - 0.08, wr.z + k * 0.07, 0, 0, -Math.PI / 2 - 0.6);
    if (s > 0) {
      // 종 지팡이: 손을 지나 위아래로 길게, 꼭대기 갈고리에 작은 종
      const hx = wr.x + 0.22, hz = wr.z;
      put(body, new THREE.CylinderGeometry(0.05, 0.05, 3.6, 6), iron, hx, 1.75, hz);
      put(body, new THREE.TorusGeometry(0.3, 0.045, 5, 12, Math.PI * 1.2).rotateZ(-0.1), iron, hx + 0.28, 3.6, hz);
      put(body, new THREE.OctahedronGeometry(0.1, 0), patina, hx, 3.58, hz);
      const hb = grp(body, hx + 0.56, 3.5, hz, 0, 0, moving ? Math.sin(t * 2) * 0.4 : 0.2);
      put(hb, new THREE.CylinderGeometry(0.012, 0.012, 0.25, 4), iron, 0, -0.12, 0);
      put(hb, bellGeo(0.16, 0.26), bronze, 0, -0.25, 0);
      put(hb, new THREE.SphereGeometry(0.045, 6, 4), fire, 0, -0.5, 0);
    } else {
      // 향로: 사슬 끝 둥근 쇠 바구니, 속에 넋 불
      const cg = grp(body, wr.x + 0.25, wr.y - 0.05, wr.z, moving ? Math.sin(t + 1) * 0.35 : 0.1, 0, moving ? Math.cos(t) * 0.3 : 0);
      put(cg, new THREE.CylinderGeometry(0.012, 0.012, 0.7, 4), iron, 0, -0.35, 0);
      put(cg, new THREE.SphereGeometry(0.2, 10, 8, 0, TAU, Math.PI * 0.35, Math.PI * 0.65), iron, 0, -0.85, 0);
      put(cg, new THREE.TorusGeometry(0.19, 0.025, 4, 14).rotateX(Math.PI / 2), patina, 0, -0.8, 0);
      put(cg, new THREE.SphereGeometry(0.12, 8, 6), fire, 0, -0.82, 0);
      put(cg, new THREE.ConeGeometry(0.08, 0.3, 6), wisp, 0, -0.55, 0);
    }
  }

  // ── 넋 줄기 셋: 몸을 감아 오르는 반투명 나선 (3방향 대칭 → 1/3 바퀴씩)
  const wisps = grp(root, 0, Y, 0, 0, u * TAU / 3, 0, true);
  for (let k = 0; k < 3; k++) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const f = i / 16, a = (k / 3) * TAU + f * TAU * 1.1, r = 1.55 - f * 0.55;
      pts.push(V(Math.cos(a) * r, -0.2 + f * 2.6 + Math.sin(f * 9 + k) * 0.08, Math.sin(a) * r));
    }
    put(wisps, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.07, 5), wisp);
    const e = pts[16]; put(wisps, new THREE.SphereGeometry(0.11, 8, 6), wisp, e.x, e.y, e.z);
  }
  // 넋 구슬 여섯: 허리 높이에서 맴돈다 (1/6 바퀴)
  const souls = grp(root, 0, Y + 1.2, 0, 0, -u * TAU / 6, 0, true);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const yy = Math.sin(a * 2) * 0.25;
    put(souls, new THREE.SphereGeometry(0.09, 8, 6), fire, Math.cos(a) * 1.9, yy, Math.sin(a) * 1.9);
    put(souls, new THREE.SphereGeometry(0.18, 8, 6), wisp, Math.cos(a) * 1.9, yy, Math.sin(a) * 1.9);
    put(souls, new THREE.ConeGeometry(0.1, 0.45, 6).rotateX(Math.PI / 2), wisp, Math.cos(a - 0.15) * 1.9, yy, Math.sin(a - 0.15) * 1.9, 0, -a, 0);
  }
  // 바닥 빛 고리
  put(root, new THREE.RingGeometry(1.15, 1.3, 24).rotateX(-Math.PI / 2), eye, 0, 0.05, 0);
  return flatten(root);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { ech_dirge: build };
