/**
 * 에코 망령 셋 (다시 지음): 투박한 원뿔 대신 얇은 천 여러 겹으로 된 키 크고 가는 넋 (공통 부품은 wraithKit).
 * - 곡하는 넋: 머리부터 등까지 반투명 상복 너울을 쓰고, 고개 숙여 두 손을 앞으로 내민 채 흐느낀다.
 * - 수확자: 띠가 길게 끌리는 날랜 넋. 두 손으로 든 긴 자루 끝에 앞으로 휜 낫, 날 안쪽이 넋빛으로 빛난다.
 * - 혼불 등롱: 끝이 갈고리로 휜 장대에 흔들리는 등을 매달고, 다른 손으로 길을 가리킨다.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { arm, echoPal, flatten, grp, hood, mantle, put, robe, rod, tube, V, wraithPhase } from '../wraithKit';

const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const iron = () => kit(new THREE.MeshStandardMaterial({ color: 0x1e2826, roughness: 0.5, metalness: 0.65 }));

/** 곡하는 넋 */
function mourner(ph: number): THREE.Group {
  const { moving, t, bob } = wraithPhase(ph);
  const P = echoPal();
  const veil = kit(new THREE.MeshStandardMaterial({ color: 0xeefcf8, emissive: 0xb8f0e4, emissiveIntensity: 0.6, roughness: 0.9, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
  const root = new THREE.Group();
  const b = grp(root, 0, 0.42 + bob, 0);
  const top = 1.38, hem = 0.82;
  robe(b, P, { top, hem, rSh: 0.17, rHem: 0.2, strips: 6, len: 0.95, trail: 0.42, seed: 1 }, t, moving);
  mantle(b, P.cloth2, top - 0.02, 0.27, 0.34, 0.82, 5, 0.4);
  hood(b, P, 0.05, top + 0.16, 0.17, -0.45, 0.6);
  // 상복 너울: 머리 위에서 어깨 아래까지 덮어 내린 반투명 천. 얼굴 앞도 덮어 두 눈빛만 비친다. 아랫단은 물결치며 해졌다
  const hr = 0.17, hx = 0.05, hy = top + 0.16;
  const vp = [[0.01, hr * 1.45], [hr * 0.75, hr * 1.3], [hr * 1.18, hr * 0.6], [hr * 1.3, -hr * 0.4], [hr * 1.55, -hr * 1.6], [hr * 1.9, -hr * 2.9]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const vg = new THREE.LatheGeometry(vp, 20, Math.PI / 2 + 0.75, Math.PI * 2 - 1.5);   // 얼굴 앞은 트였다
  const vq = vg.attributes.position as THREE.BufferAttribute;
  const tr = moving ? 0.2 : 0.05;
  for (let i = 0; i < vq.count; i++) {
    const x = vq.getX(i), y = vq.getY(i), z = vq.getZ(i), a = Math.atan2(z, x), lo = Math.max(0, -y / (hr * 2.9));
    const s2 = Math.sin(t + a * 3 - lo * 3);
    const cut = Math.pow(Math.abs(Math.sin(a * 4.5 + 0.7)), 1.5) * hr * 0.9 * lo * lo;   // 해진 아랫단
    vq.setXYZ(i, x * 0.92 - tr * lo * lo + s2 * 0.02 * lo, y + cut + tr * 0.3 * lo * lo, z + s2 * 0.025 * lo);
  }
  vg.computeVertexNormals();
  put(b, vg, veil, hx - 0.02, hy, 0);
  // 두 손: 고개 숙인 채 앞으로 내밀어 흐느낀다
  const sw = moving ? Math.sin(t) * 0.04 : 0;
  for (const s of [-1, 1]) {
    arm(b, P, V(0.0, top - 0.1, s * 0.16), V(0.2 + sw * s, top - 0.38, s * 0.25), V(0.42 + sw * s, top - 0.5, s * 0.2), 0.05,
      { dir: V(0.8, -0.2, s * 0.15), size: 0.13, curl: 0.35, spread: 1.4 });
  }
  return flatten(root);
}

/** 수확자 */
function reaper(ph: number): THREE.Group {
  const k = strikeOf(ph), { moving, t, bob } = wraithPhase(k.ph);
  const P = echoPal(), shaftM = iron();
  const blade = kit(new THREE.MeshStandardMaterial({ color: 0x9ab8b0, roughness: 0.3, metalness: 0.8 }));
  const root = new THREE.Group();
  const b = grp(root, k.on * 0.15 * k.lunge, 0.48 + bob, 0, 0, k.n(0, -0.45, 0.5), k.n(moving ? -0.08 : 0, 0.12, -0.26));    // 달릴 땐 앞으로 기운다
  const top = 1.5, hem = 0.92;
  robe(b, P, { top, hem, rSh: 0.19, rHem: 0.22, strips: 7, len: 1.05, trail: 0.6, seed: 2 }, t, moving);
  mantle(b, P.cloth2, top - 0.02, 0.3, 0.4, 0.82, 6, 1.1);
  hood(b, P, 0.04, top + 0.17, 0.18, -0.22, 0.6);
  // 낫: 몸 오른쪽(+z)에 비스듬히 세운 긴 자루, 꼭대기에서 앞으로 휘어 내려오는 날
  const z = 0.34, sw = moving ? Math.sin(t) * 0.03 : 0;
  const a = V(-0.3, 0.05, z), c = V(0.06 + sw, 2.45, z);
  // 공격: 낫을 통째로 어깨 뒤로 젖혔다가 앞으로 크게 거둔다 (손 자리를 축으로 돈다)
  const pv = k.v(V(-0.12, 1.25, z), V(-0.1, 1.45, z), V(0.36, 1.05, 0.12), V(0.3, 1.4, 0.3)), turn = k.n(0, 0.6, -1.3);
  const S = grp(b, pv.x, pv.y, pv.z, k.n(0, 0.25, -0.45), 0, turn), hold = (q: THREE.Vector3) => { S.updateMatrix(); return q.sub(V(-0.12, 1.25, z)).applyMatrix4(S.matrix); };
  const W = grp(S, 0.12, -1.25, -z);
  tube(W, [a, a.clone().lerp(c, 0.5).add(V(-0.05, 0, 0)), c], 0.028, shaftM, 10, 5);
  const head = grp(W, c.x, c.y, z, 0, 0, -0.25);
  put(head, new THREE.CylinderGeometry(0.045, 0.045, 0.12, 6).rotateZ(Math.PI / 2), shaftM, 0.02, 0, 0);
  const L = 0.82;
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.07); sh.quadraticCurveTo(L * 0.55, 0.24, L, -0.32); sh.quadraticCurveTo(L * 0.5, 0.02, 0, -0.06); sh.closePath();
  put(head, new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.012, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, -0.009), blade);
  const ed = new THREE.Shape();
  ed.moveTo(0.02, -0.035); ed.quadraticCurveTo(L * 0.5, 0.045, L * 0.97, -0.3); ed.quadraticCurveTo(L * 0.5, -0.02, 0.02, -0.075); ed.closePath();
  put(head, new THREE.ExtrudeGeometry(ed, { depth: 0.03, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.015), P.eye);
  // 두 손으로 자루를 쥔다 (오른손 위, 왼손 아래)
  const grip = (f: number) => a.clone().lerp(c, f);
  arm(b, P, V(0.0, top - 0.1, 0.2), k.v(V(0.12, top - 0.3, 0.32), V(-0.02, top - 0.12, 0.44), V(0.3, top - 0.2, 0.32)), hold(grip(0.62).add(V(0.02, 0, -0.04))), 0.05, { dir: V(0, 0, 1), up: V(1, 0, 0), size: 0.13, curl: 1.1 });
  arm(b, P, V(0.0, top - 0.1, -0.2), V(0.22, top - 0.55, -0.12), hold(grip(0.38).add(V(0.04, 0, -0.06))), 0.05, { dir: V(0.2, 0, 1), up: V(1, 0, 0), size: 0.13, curl: 1.1 });
  return flatten(root);
}

/** 혼불 등롱 */
function lantern(ph: number): THREE.Group {
  const { moving, t, bob } = wraithPhase(ph);
  const P = echoPal(), m = iron();
  const root = new THREE.Group();
  const b = grp(root, 0, 0.48 + bob, 0);
  const top = 1.45, hem = 0.88;
  robe(b, P, { top, hem, rSh: 0.19, rHem: 0.22, strips: 6, len: 1.0, trail: 0.32, seed: 3 }, t, moving);
  mantle(b, P.cloth2, top - 0.02, 0.3, 0.4, 0.82, 5, 2.2);
  hood(b, P, 0.05, top + 0.17, 0.18, -0.08, 0.75);
  // 장대: 왼쪽(-z)에 곧게 세우고, 꼭대기가 앞으로 갈고리처럼 휜다
  const z = -0.36;
  tube(b, [V(0.12, -0.05, z), V(0.16, 1.4, z), V(0.2, 2.5, z), V(0.32, 2.74, z), V(0.56, 2.8, z), V(0.72, 2.66, z)], 0.028, m, 18, 5);
  put(b, new THREE.OctahedronGeometry(0.06, 0), P.flame, 0.2, 2.52, z);
  // 등: 갈고리 끝에서 앞뒤로 흔들린다
  const sway = moving ? Math.sin(t) * 0.22 : 0.05;
  const lg = grp(b, 0.72, 2.62, z, moving ? Math.sin(t + 1) * 0.08 : 0, 0, sway);
  rod(lg, V(0, 0.04, 0), V(0, -0.2, 0), 0.008, 0.008, m, 4);
  put(lg, new THREE.ConeGeometry(0.15, 0.12, 6), m, 0, -0.22, 0);                            // 지붕
  put(lg, new THREE.CylinderGeometry(0.12, 0.12, 0.03, 6), m, 0, -0.55, 0);                 // 바닥
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; rod(lg, V(Math.cos(a) * 0.12, -0.27, Math.sin(a) * 0.12), V(Math.cos(a) * 0.12, -0.54, Math.sin(a) * 0.12), 0.01, 0.01, m, 3); }
  put(lg, new THREE.SphereGeometry(0.075, 10, 8).scale(1, 1.3, 1), P.flame, 0, -0.4, 0);    // 혼불
  put(lg, new THREE.SphereGeometry(0.2, 10, 8), P.soul, 0, -0.4, 0);                         // 불빛 번짐
  // 팔: 왼손은 장대를 쥐고, 오른손은 앞을 가리킨다
  arm(b, P, V(0.0, top - 0.1, -0.2), V(0.14, top - 0.35, -0.32), V(0.15, top - 0.2, z + 0.03), 0.05, { dir: V(0, 0, -1), up: V(1, 0, 0), size: 0.13, curl: 1.1 });
  const pt = moving ? Math.sin(t) * 0.04 : 0;
  arm(b, P, V(0.0, top - 0.1, 0.2), V(0.2, top - 0.3, 0.3), V(0.48 + pt, top - 0.22, 0.3), 0.05, { dir: V(1, 0.1, 0.1), size: 0.13, curl: 0.25, spread: 1.2 });
  return flatten(root);
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { ech_mourner: mourner, ech_reaper: reaper, ech_lantern: lantern };
