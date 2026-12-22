/**
 * 카론 망령 셋 (다시 지음): 잿빛 수의를 입은 키 크고 가는 넋, 트인 앞섶 사이로 누런 갈비뼈와 보랏빛 넋이 비친다 (공통 부품은 wraithKit).
 * - 묶인 망자: 등을 굽혀 앞으로 갈퀴 손을 뻗는다. 목과 손목에 쇠고랑, 목 고랑에서 끊어진 사슬이 뒤로 끌린다.
 * - 뼈 투척자: 한 손으로 휜 갈비뼈 창을 머리 위로 쳐들고, 다른 손으로 겨눈다. 등에 갈비뼈 창 다발.
 * - 납골 거수: 몸집 큰 굽은 넋이 등에 뼈 창살 납골함을 지고 간다. 함 속엔 해골과 넋불, 사슬이 늘어진다. 길고 큰 갈퀴 팔.
 * (수행 망령 cha_wraith 는 묶인 망자를 조금 크게 그린다)
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { arm, chain, charonPal, flatten, grp, hood, mantle, put, robe, rod, tube, V, wraithPhase, type WraithPal } from '../wraithKit';

const kit = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const ironM = () => kit(new THREE.MeshStandardMaterial({ color: 0x5e5850, roughness: 0.6, metalness: 0.5 }));

/** 트인 앞섶 속 갈비뼈: 가슴 앞에서 양옆으로 휘어 돈다 */
function ribs(p: THREE.Object3D, P: WraithPal, x: number, y: number, r: number, n: number, step: number): void {
  rod(p, V(x - r * 0.35, y + step * 0.6, 0), V(x - r * 0.35, y - step * n, 0), r * 0.09, r * 0.07, P.bone, 5);   // 등뼈
  for (let i = 0; i < n; i++) {
    const rr = r * (1 - i * 0.08);
    const g = new THREE.TorusGeometry(rr, r * 0.055, 3, 8, Math.PI * 1.25).rotateZ(-Math.PI * 0.625).rotateX(Math.PI / 2);
    put(p, g.scale(0.8, 1, 1.05), P.bone, x - r * 0.35, y - i * step, 0, 0, 0, -0.25);
  }
  put(p, new THREE.SphereGeometry(r * 0.32, 8, 6), P.flame, x - r * 0.3, y - step * (n - 1) * 0.5, 0);   // 갈비뼈 속 넋불
}

/** 작은 해골 */
function skull(p: THREE.Object3D, P: WraithPal, x: number, y: number, z: number, s: number, yaw = 0): void {
  const g = grp(p, x, y, z, 0, yaw, 0);
  put(g, new THREE.SphereGeometry(s, 8, 6).scale(1, 0.92, 0.85), P.bone);
  put(g, new THREE.BoxGeometry(s * 0.7, s * 0.4, s * 0.9), P.bone, s * 0.45, -s * 0.65, 0);
  for (const k of [-1, 1]) put(g, new THREE.SphereGeometry(s * 0.24, 5, 3), P.hollow, s * 0.78, -s * 0.1, k * s * 0.34);
}

/** 쇠고랑 (목·손목) */
function shackle(p: THREE.Object3D, m: THREE.Material, c: THREE.Vector3, r: number, axis: THREE.Vector3): void {
  const o = put(p, new THREE.TorusGeometry(r, r * 0.22, 3, 10), m, c.x, c.y, c.z);
  o.quaternion.setFromUnitVectors(V(0, 0, 1), axis.clone().normalize());
}

/** 묶인 망자 */
function thrall(ph: number): THREE.Group {
  const k = strikeOf(ph), { moving, t, bob } = wraithPhase(k.ph);
  const P = charonPal(), iron = ironM();
  const root = new THREE.Group();
  const b = grp(root, k.on * 0.16 * k.lunge, 0.3 + bob + k.n(0, 0.1, -0.06), 0, 0, 0, k.n(-0.12, 0.14, -0.42));                   // 앞으로 굽은 몸
  const top = 1.08, hem = 0.62;
  robe(b, P, { top, hem, rSh: 0.18, rHem: 0.2, strips: 6, len: 0.62, trail: 0.4, open: 0.9, hunch: 0.08, seed: 4 }, t, moving);
  ribs(b, P, 0.14, top - 0.14, 0.12, 4, 0.065);
  mantle(b, P.cloth2, top - 0.02, 0.26, 0.28, 0.82, 5, 0.9);
  hood(b, P, 0.1, top + 0.12, 0.15, -0.35, 0.55);
  // 목 고랑 + 끊어진 사슬이 뒤로 끌린다
  shackle(b, iron, V(0.02, top + 0.0, 0), 0.13, V(0, 1, 0));
  const drag = moving ? Math.sin(t) * 0.05 : 0;
  chain(b, iron, V(-0.12, top - 0.02, 0.02), V(-0.62, 0.05 - 0.3 + drag, 0.08), 0.18, 12, 0.038);
  // 갈퀴 손 둘을 앞으로 뻗는다 (걸을 땐 엇갈려 허우적댄다)
  for (const s of [-1, 1]) {
    const sw = moving ? Math.sin(t + (s > 0 ? 0 : Math.PI)) * 0.08 : 0;
    const wr = k.v(V(0.46 + sw, top - 0.36 + sw * 0.4, s * 0.22), V(0.1, top + 0.34, s * 0.34), V(0.56, top - 0.5, s * 0.08), V(0.52, top + 0.2, s * 0.24));   // 두 팔을 쳐들었다가 할퀴어 내린다
    arm(b, P, V(0.0, top - 0.08, s * 0.15), k.v(V(0.22 + sw * 0.5, top - 0.3, s * 0.27), V(0.04, top + 0.06, s * 0.4), V(0.3, top - 0.3, s * 0.24)), wr, 0.045, { dir: k.v(V(1, -0.25, s * 0.1), V(0.4, 1, s * 0.2), V(0.7, -1, -s * 0.2)), size: 0.14 + 0.05 * k.on, curl: k.n(0.9, 0.2, 1.1), n: 3, spread: 1.4 });
    shackle(b, iron, wr.clone().add(V(-0.06, 0.01, 0)), 0.04, V(1, -0.2, 0));
  }
  return root;
}

/** 뼈 투척자 */
function bonecaster(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const { moving, t, bob } = wraithPhase(ph);
  const P = charonPal();
  const root = new THREE.Group();
  const b = grp(root, k.n(0, -0.12, 0.16), 0.36 + bob, 0); b.rotation.set(0, k.n(0, -0.45, 0.45), k.n(0, 0.14, -0.28));
  const top = 1.32, hem = 0.78;
  robe(b, P, { top, hem, rSh: 0.17, rHem: 0.19, strips: 6, len: 0.78, trail: 0.36, open: 0.7, seed: 5 }, t, moving);
  ribs(b, P, 0.13, top - 0.16, 0.11, 4, 0.065);
  mantle(b, P.cloth2, top - 0.02, 0.25, 0.32, 0.82, 6, 0.2);
  hood(b, P, 0.06, top + 0.15, 0.16, -0.15, 0.8);
  // 등의 갈비뼈 창 다발: 부챗살처럼 위로 솟는다
  for (let k = 0; k < 4; k++) {
    const z = (k - 1.5) * 0.08, lean = (k - 1.5) * 0.12;
    tube(b, [V(-0.18, top - 0.5, z), V(-0.28, top + 0.05, z + lean * 0.5), V(-0.3 + k * 0.02, top + 0.45 - Math.abs(k - 1.5) * 0.08, z + lean)], 0.022, P.bone, 8, 4, 0.8);
  }
  // 오른손(+z): 휜 갈비뼈 창을 머리 위로 쳐들었다 (걸을 땐 살짝 들썩)
  const lift = moving ? Math.sin(t) * 0.04 : 0;
  const wr = k.v(V(-0.04, top + 0.5 + lift, 0.24), V(-0.38, top + 0.34, 0.34), V(0.62, top - 0.12, 0.06), V(0.16, top + 0.52, 0.22)), el = k.v(V(-0.1, top + 0.18, 0.3), V(-0.3, top + 0.02, 0.36), V(0.32, top - 0.12, 0.2), V(-0.02, top + 0.22, 0.32));
  const left = 1 - 0.97 * k.n(0, 0, 1, 0), tilt = k.n(0, 0.35, -0.6), q = (x: number, y: number) => V(wr.x + (x * Math.cos(tilt) - y * Math.sin(tilt)) * left, wr.y + 0.1 + (x * Math.sin(tilt) + y * Math.cos(tilt)) * left, wr.z);   // 던지면 뼈창이 손을 떠난다
  arm(b, P, V(0.0, top - 0.1, 0.16), el, wr, 0.045, { dir: V(0.1, 1, 0), up: V(1, 0, 0), size: 0.13, curl: 1.2, n: 3 });
  tube(b, [q(-0.38, -0.04), q(0, 0.03), q(0.38, 0), q(0.64, -0.12)], 0.028 * left, P.bone, 14, 5, 0.85);
  { const e = q(-0.38, -0.04); put(b, new THREE.SphereGeometry(0.045 * left, 8, 6), P.bone, e.x, e.y, e.z); }
  // 왼손(-z): 앞으로 뻗어 겨눈다
  arm(b, P, V(0.0, top - 0.1, -0.16), V(0.2, top - 0.2, -0.28), V(0.44, top - 0.1, -0.24), 0.045, { dir: V(1, 0.1, 0), size: 0.13, curl: 0.25, n: 3, spread: 1.4 });
  return root;
}

/** 납골 거수 */
function ossuary(ph0: number): THREE.Group {
  const k = strikeOf(ph0), ph = k.ph;
  const { moving, t, bob } = wraithPhase(ph);
  const P = charonPal(), iron = ironM();
  const root = new THREE.Group();
  const b = grp(root, k.lunge * 0.15, 0.25 + bob, 0, 0, 0, k.n(-0.1, 0.16, -0.42));
  const top = 1.85, hem = 1.0;
  robe(b, P, { top, hem, rSh: 0.42, rHem: 0.44, strips: 8, len: 1.05, trail: 0.4, open: 0.8, hunch: 0.18, depth: 0.85, seed: 6 }, t, moving);
  ribs(b, P, 0.3, top - 0.3, 0.27, 5, 0.13);
  mantle(b, P.cloth2, top - 0.04, 0.52, 0.5, 0.85, 7, 0.3);
  hood(b, P, 0.32, top + 0.08, 0.26, -0.4, 0.5);
  // 등의 납골함: 뼈 창살 우리 속에 해골과 넋불
  const cg = grp(b, -0.46, top - 0.22, 0, 0, 0, 0.22);
  const R = 0.27, Hc = 0.52;
  for (const y of [0, Hc]) put(cg, new THREE.TorusGeometry(R * (y ? 0.7 : 1), 0.035, 4, 14).rotateX(Math.PI / 2), P.bone, 0, y, 0);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    tube(cg, [V(Math.cos(a) * R, 0, Math.sin(a) * R), V(Math.cos(a) * R * 1.12, Hc * 0.5, Math.sin(a) * R * 1.12), V(Math.cos(a) * R * 0.7, Hc, Math.sin(a) * R * 0.7)], 0.026, P.bone, 6, 4);
  }
  put(cg, new THREE.ConeGeometry(R * 0.78, 0.26, 7), P.cloth2, 0, Hc + 0.13, 0);                 // 덮개
  skull(cg, P, 0.02, Hc + 0.36, 0, 0.08, 0);                                                       // 꼭대기 해골
  put(cg, new THREE.SphereGeometry(0.12, 10, 8), P.flame, 0, Hc * 0.5, 0);                         // 넋불
  put(cg, new THREE.SphereGeometry(0.24, 10, 8), P.soul, 0, Hc * 0.5, 0);
  skull(cg, P, 0.08, 0.12, 0.12, 0.09, 0.5); skull(cg, P, -0.05, 0.1, -0.13, 0.08, -0.6);
  // 함을 묶은 사슬: 어깨 양쪽으로, 끝은 늘어진다
  for (const s of [-1, 1]) {
    chain(b, iron, V(-0.46, top + 0.3, s * 0.22), V(0.12, top - 0.04, s * 0.4), 0.06, 8, 0.034);
    const sw = moving ? Math.sin(t + s) * 0.06 : 0;
    chain(b, iron, V(-0.7, top - 0.05, s * 0.22), V(-0.8 + sw, top - 0.75, s * 0.28), 0.02, 9, 0.034);
  }
  // 길고 큰 갈퀴 팔: 앞으로 늘어뜨려 땅을 긁듯이
  for (const s of [-1, 1]) {
    const sw = moving ? Math.sin(t + (s > 0 ? 0 : Math.PI)) * 0.1 : 0;
    arm(b, P, V(0.08, top - 0.14, s * 0.38), k.v(V(0.4 + sw * 0.5, top - 0.55, s * 0.56), V(0.12, top + 0.3, s * 0.62), V(0.62, top - 0.4, s * 0.4)), k.v(V(0.74 + sw, top - 0.92, s * 0.5), V(-0.02, top + 0.85, s * 0.42), V(1.12, top - 1.15, s * 0.14), V(0.85, top + 0.45, s * 0.34)), 0.08, { dir: V(0.7, -0.7, 0), size: 0.28, curl: 0.8, n: 3, spread: 1.3 });
  }
  // 허리에 매단 해골 둘
  skull(b, P, 0.36, hem + 0.05, 0.22, 0.08, 0.3); skull(b, P, 0.38, hem - 0.04, -0.12, 0.075, -0.2);
  return root;
}

const big = (f: (ph: number) => THREE.Group, k: number) => (ph: number) => { const g = f(ph); g.scale.setScalar(k); const w = new THREE.Group(); w.add(g); return w; };
const fl = (f: (ph: number) => THREE.Group) => (ph: number) => flatten(f(ph));

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  cha_thrall: fl(thrall),
  cha_bonecaster: fl(bonecaster),
  cha_ossuary: fl(ossuary),
  cha_wraith: fl(big(thrall, 1.1)),
};
