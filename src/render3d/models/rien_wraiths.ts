/**
 * 리엔(잔향) 병력 다시 지음: 물방울·썰매·거꾸로 된 종 덩어리이던 것을 보랏빛 소리 망령으로.
 * 어스름 보라 수의가 해진 갈래로 흩어지고, 두건 속 어둠에 청록 눈, 소리굽쇠·울림 고리·파이프가 소리의 표시.
 *  - 잔향 척후병: 작은 넋불 망령. 어깨에서 넋불 혀가 뒤로 타오르고, 꼬리 셋이 회오리치며, 두 손에 굽쇠 소총.
 *  - 공명 전차: 큰 망령이 등에 거대한 소리굽쇠를 지고, 앞으로 모은 두 손 사이에 울림 구슬을 띄운다. 뒤로 긴 옷자락.
 *  - 합창 포대: 부채꼴로 선 오르간 파이프(입마다 빛나는 틈) 앞에 노래하는 두건 셋, 파이프 사이로 늘어진 넋 베일.
 *  - 진혼 거상: 종처럼 퍼진 수의의 거대한 망령. 두 팔을 벌려 지휘하고, 머리 뒤 조율 첨탑 다섯과 떠 있는 울림 고리.
 * 리엔 병력은 원래 기원 공통 모양(originModels 의 잔향 넋불·굽쇠·종)을 쓰던 것을 이 파일이 병종 id 로 덮는다.
 */
import * as THREE from 'three';
import { boneMat, clothMat, cyc, figure, glowMat, grp, hand, metalMat, put, ribbon, ring, rod, shell, sleeve, strips, coreWisp, hood, TAU, V, veilMat, veilLayers, voidMat, bob } from '../spectreKit';

const RI = { cloth: 0x584c98, emis: 0x6c5cc0, mantle: 0x352d62, memis: 0x483e88, lav: 0xc9b8ff, teal: 0x7ff2dc, metal: 0x4a4470 };
const mats = () => ({
  cloth: clothMat(RI.cloth, RI.emis, 0.24),
  mantle: clothMat(RI.mantle, RI.memis, 0.24),
  core: veilMat(RI.lav, 0.58, 1.7),
  dark: voidMat(0x05040a),
  eye: glowMat(RI.teal, 2.0),
  bone: boneMat(0xd6d0e4),
  tealGlow: glowMat(RI.teal, 2.4),
  lavGlow: glowMat(RI.lav, 2.2),
  metal: metalMat(RI.metal, 0.75, 0.35),
  /** 넋빛이 스민 은빛 파이프·굽쇠 */
  silver: (() => { const x = metalMat(0x9a90cc, 0.55, 0.3); x.emissive.setHex(0x5a4ea0); x.emissiveIntensity = 0.35; return x; })(),
  wisp: veilMat(RI.teal, 0.42, 1.4),
  /** 큰 병력 두 톤: 어두운 속 수의 · 밝은 겉 망토 · 아래로 갈수록 비치는 너울 셋 · 너울 끝 청록 테 */
  deep: clothMat(0x2c2552, 0x3c3278, 0.3),
  pale: clothMat(0x8c7ed6, 0x9c8ee6, 0.3),
  mid: clothMat(0x5a4c9e, 0x6a5cb8, 0.28),
  veilSet: [veilMat(0x9d8ff0, 0.55, 0.55), veilMat(0xa99cf5, 0.36, 0.7), veilMat(0xb8b0ff, 0.2, 0.9)],
  hem: glowMat(RI.teal, 1.7),
});

/** 잔향 척후병: 넋불 망령 */
function wisp(ph: number): THREE.Group {
  const m = mats(), u = cyc(ph), moving = ph >= 0;
  const L = 0.82;
  const f = figure({ ph, base: 0.85 + bob(ph) * 0.12, len: L, maxDrop: 0.55, rs: 0.15, rh: 0.17, hoodR: 0.15, ...m, nStrips: 3, stripLen: 0.95, backLong: 0.8, pinch: 0.8, twist: 1.6, lean: 0.22, trail: 0.3, jags: 5, seed: 2 });
  const { body, root } = f;
  // 날듯이 좌우로 흔들린다
  root.rotation.x = moving ? Math.sin(u * TAU * 2) * 0.07 : 0;
  // 넋불 혀: 어깨·두건 둘레에서 위로 솟아 뒤로 휘어 타오른다
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU + 0.6, r0 = 0.17, fl = moving ? Math.sin(u * TAU * 2 + k * 1.3) : Math.sin(k * 1.3);
    const c0 = V(Math.cos(a) * r0 - 0.03, L - 0.02, Math.sin(a) * r0);
    const len = 0.42 + 0.1 * ((k * 7) % 3) + 0.05 * fl;
    const cs = [c0, c0.clone().add(V(-0.08, len * 0.4, 0)), c0.clone().add(V(-0.22 - 0.03 * fl, len * 0.8, Math.sin(a) * 0.04)), c0.clone().add(V(-0.4, len, Math.sin(a) * 0.06))];
    put(body, ribbon(cs, [0.07, 0.06, 0.035, 0], V(-Math.sin(a), 0, Math.cos(a)), 0.4, V(Math.cos(a), 0, Math.sin(a))), m.wisp, 0, 0, 0, false);
  }
  // 굽쇠 소총: 두 손으로 앞으로 겨눈다. 두 갈래 사이에 청록 울림
  const g0 = V(0.0, L - 0.32, 0.06), g1 = V(0.62, L - 0.3, 0.02);
  rod(body, g0, g1, 0.022, 0.018, m.metal, 5);
  for (const s of [-1, 1]) {
    rod(body, V(0.6, L - 0.3, 0.02 + s * 0.02), V(0.66, L - 0.3, 0.02 + s * 0.055), 0.013, 0.013, m.metal, 4);
    rod(body, V(0.66, L - 0.3, 0.02 + s * 0.055), V(0.86, L - 0.3, 0.02 + s * 0.055), 0.012, 0.008, m.lavGlow, 4);
  }
  put(body, new THREE.SphereGeometry(0.035, 6, 4), m.tealGlow, 0.8, L - 0.3, 0.02, false);
  const sR = f.shoulder(1), sL = f.shoulder(-1);
  sleeve(body, sR, V(0.08, L - 0.3, 0.2), V(0.18, L - 0.33, 0.1), 0.04, m.cloth);
  hand(body, V(0.18, L - 0.33, 0.1), V(1, 0.1, -0.5), 0.1, m.bone, 0.2, 0.8);
  sleeve(body, sL, V(0.16, L - 0.24, -0.2), V(0.4, L - 0.33, -0.05), 0.04, m.cloth);
  hand(body, V(0.4, L - 0.33, -0.05), V(1, 0, 0.5), 0.1, m.bone, 0.2, 0.8);
  return root;
}

/** 몸(기운 묶음) 좌표 → 바깥 좌표 */
const toW = (body: THREE.Object3D, v: THREE.Vector3) => v.clone().applyAxisAngle(V(0, 0, 1), body.rotation.z).add(body.position);

/** 공명 전차: 소리굽쇠를 진 망령. 앞으로 쏠려 나아가고, 어깨에서 넓은 망토 자락이 뒤로 펄럭인다 */
function resonator(ph: number): THREE.Group {
  const m = mats(), u = cyc(ph), moving = ph >= 0;
  const L = 2.8;
  const f = figure({ ph, base: 1.2 + bob(ph) * 0.12, len: L, rs: 0.55, rh: 0.6, hoodR: 0.44, cloth: m.deep, mantle: m.mid, core: m.core, dark: m.dark, eye: m.eye,
    nStrips: 7, stripLen: 0.85, backLong: 0.3, pinch: 0.35, cover: 0.9, maxDrop: 0.8, lean: 0.42, trail: 0.2, mantleLen: 0.42, waist: 0.62, seg: 32, seed: 4,
    veils: { mats: m.veilSet, hem: m.hem, y0: L * 0.55, r0: 0.4, y1: L * 0.12, r1: 0.72, step: 0.32, spread: 0.14, jags: 9 } });
  const { body, root } = f;
  // 등에 진 소리굽쇠: 자루가 등에서 솟아 U 자로 갈라지고, 두 갈래 안쪽 날이 청록으로 빛난다
  const fork = grp(body, -0.5, L * 0.6, 0, 0, 0, 0.95);
  const fm = m.silver;
  rod(fork, V(0, 0, 0), V(0, 0.9, 0), 0.13, 0.11, fm, 10);
  const R = 0.62, yU = 1.45;
  put(fork, new THREE.TorusGeometry(R, 0.11, 8, 18, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2), fm, 0, yU, 0);
  for (const s of [-1, 1]) {
    const prong = new THREE.BoxGeometry(0.22, 1.95, 0.18).translate(0, 0.97, 0);
    const p = put(fork, prong, fm, 0, yU, s * R); p.rotation.x = -s * 0.03;
    put(fork, new THREE.BoxGeometry(0.06, 1.65, 0.04).translate(0, 0.97, 0), m.tealGlow, 0, yU + 0.05, s * (R - 0.1), false);
  }
  for (let k = 0; k < 2; k++) {
    const t = 0.5 - 0.5 * Math.cos((u + k * 0.5) * TAU); // 숨쉬듯 커졌다 작아진다 (끊김 없이 되풀이)
    const rr = put(fork, new THREE.TorusGeometry(0.3 + t * 0.45, 0.025, 3, 28), veilMat(RI.lav, 0.6, 2), 0, yU + 0.9 + t * 0.7, 0, false);
    rr.rotation.y = Math.PI / 2;
  }
  // 두 손 사이 울림 구슬 (포구)
  const orb = V(1.15, L * 0.52, 0);
  put(body, new THREE.SphereGeometry(0.22, 12, 8), m.tealGlow, orb.x, orb.y, orb.z, false);
  for (let k = 0; k < 2; k++) {
    const rr = put(body, new THREE.TorusGeometry(0.34 + k * 0.12, 0.02, 3, 24), m.lavGlow, orb.x, orb.y, orb.z, false);
    rr.rotation.set(0.6 + k * 0.9 + (moving ? u * TAU : 0), 0.4, 0);
  }
  for (const s of [-1, 1] as const) {
    const w = V(0.9, L * 0.5, s * 0.36);
    sleeve(body, f.shoulder(s), V(0.45, L * 0.64, s * 0.72), w, 0.14, m.mid);
    hand(body, w, V(0.4, 0.1, -s * 0.8), 0.34, m.bone, 0.7, 0.5);
  }
  // 망토 자락 셋: 어깨에서 뒤로 넓게 흐르며 물결친다 (위에서 보면 넓은 천, 끝은 해져 갈라진다)
  for (let k = 0; k < 3; k++) {
    const z0 = (k - 1) * 0.42, len = [3.5, 3.9, 3.3][k];
    const st = toW(body, V(-0.35, L * 0.86, z0 * 0.8));
    const cs: THREE.Vector3[] = [], hw: number[] = [];
    for (let j = 0; j <= 8; j++) {
      const t = j / 8;
      const wave = Math.sin((moving ? u * TAU : 0.7) * 1 + t * 5 + k * 1.3) * (moving ? 0.22 : 0.1) * t;
      cs.push(V(st.x - len * t, st.y - 2.0 * t * t - 0.25 * t + wave, st.z + z0 * 0.9 * t + Math.sin(t * 3 + k) * 0.05));
      hw.push(j === 8 ? 0.02 : 0.42 * (1 - 0.4 * t) * (j === 7 && k === 1 ? 0.6 : 1));
    }
    put(root, ribbon(cs, hw, V(0, 0, 1), 0.15, V(0, 1, 0)), k === 1 ? m.veilSet[0] : m.veilSet[1], 0, 0, 0, false);
    // 가장자리 빛: 가운데 줄을 따라 가는 청록 실
    put(root, ribbon(cs.map((c) => c.clone().add(V(0, 0.01, 0))), hw.map((h) => h * 0.06), V(0, 0, 1), 0, V(0, 1, 0)), m.hem, 0, 0, 0, false);
  }
  return root;
}

/** 오르간 파이프 하나: 아래 원뿔 발 + 가는 몸통 + 은빛 띠 둘 + 입(청록 빛 틈) + 위 빛 테 */
function pipe(p: THREE.Object3D, x: number, z: number, y0: number, h: number, r: number, m: ReturnType<typeof mats>): void {
  const prof = [[0.01, 0], [r * 0.3, 0.02 * h], [r * 0.85, 0.14 * h], [r, 0.2 * h], [r, 0.95 * h], [r * 1.22, h], [r * 1.1, h * 1.004]].map(([a, b]) => new THREE.Vector2(a, b));
  put(p, new THREE.LatheGeometry(prof, 16), m.silver, x, y0, z);
  for (const yy of [0.2, 0.7]) put(p, new THREE.TorusGeometry(r * 1.06, 0.016, 3, 14).rotateX(Math.PI / 2), m.pale, x, y0 + yy * h, z);
  put(p, new THREE.BoxGeometry(0.03, r * 0.9, r * 0.55), m.tealGlow, x + r * 0.98, y0 + 0.27 * h, z, false);
  put(p, new THREE.TorusGeometry(r * 1.2, 0.02, 3, 14).rotateX(Math.PI / 2), m.tealGlow, x, y0 + h, z, false);
  put(p, new THREE.CircleGeometry(r * 0.95, 16).rotateX(-Math.PI / 2), m.lavGlow, x, y0 + h * 0.99, z, false);
}

/** 합창 포대: 넋 오르간. 해진 천이 둥글게 흘러내리는 받침 위에 가는 은빛 파이프, 앞에 노래하는 두건 셋 */
function chorus(ph: number): THREE.Group {
  const m = mats(), u = cyc(ph), moving = ph >= 0;
  const root = new THREE.Group();
  const y = 1.3 + bob(ph) * 0.1;
  const base = grp(root, 0, y, 0);
  const sw = moving ? Math.sin(u * TAU) : 0;
  // 받침: 어두운 속 수의 + 겹겹이 흘러내리는 반투명 너울(끝에 청록 테) + 해진 갈래 + 속불
  put(base, shell({ prof: [[0.55, 0.85], [0.95, 0.6], [1.12, 0.2], [1.08, -0.2]], seg: 36, sx: 0.85, fold: 0.1, folds: 11, jag: 0.22, jags: 11, trail: moving ? 0.12 : 0.04, sway: sw * 0.05, seed: 3 }), m.deep);
  veilLayers(base, { mats: m.veilSet, hem: m.hem, y0: 0.85, r0: 0.6, y1: 0.0, r1: 1.2, step: 0.3, spread: 0.13, jags: 11, seg: 36, sz: 1, trail: moving ? 0.15 : 0.05, sway: sw * 0.06, seed: 5 });
  for (const s of strips({ n: 11, y: -0.15, r: 1.05, sx: 0.85, len: 0.9, backLong: 0.5, maxDrop: 0.65, pinch: 0.5, trail: 0.35, ph, seed: 6, cover: 0.62 })) put(base, s, m.deep);
  put(base, coreWisp(0.0, 0.8, 0.85, 0.2, 16), m.core, 0, 0, 0, false);
  // 파이프: 가운데가 높은 부채꼴, 앞으로 살짝 기운다
  const lean = grp(base, -0.25, 0.55, 0, 0, 0, -0.08);
  const H = [2.4, 3.2, 4.0, 4.7, 4.0, 3.2, 2.4], n = H.length;
  const at = (i: number) => { const a = ((i - (n - 1) / 2) / (n - 1)) * 2.0; return { x: -Math.cos(a) * 0.5 + 0.2, z: Math.sin(a) * 1.05, a }; };
  for (let i = 0; i < n; i++) { const q = at(i); pipe(lean, q.x, q.z, 0, H[i], 0.1 + 0.035 * (H[i] / 4.7), m); }
  // 파이프 사이로 늘어진 넋 베일 (윗자락은 파이프에 걸리고 아래로 해져 흐른다)
  for (let i = 0; i < n - 1; i++) {
    const q0 = at(i), q1 = at(i + 1), am = (q0.a + q1.a) / 2;
    const top = Math.min(H[i], H[i + 1]) * 0.7;
    const cx = (q0.x + q1.x) / 2 + 0.05, cz = (q0.z + q1.z) / 2;
    const cs = [V(cx, top, cz), V(cx - 0.05, top - 0.8, cz + sw * 0.04), V(cx - 0.15 - 0.1 * (moving ? 1 : 0), top - 1.6, cz + sw * 0.08), V(cx - 0.3, top - 2.1, cz + sw * 0.12)];
    put(lean, ribbon(cs, [0.2, 0.18, 0.12, 0], V(0, 0, 1).applyAxisAngle(V(0, 1, 0), -am * 0.5), 0.3, V(1, 0, 0)), m.veilSet[1], 0, 0, 0, false);
  }
  // 노래하는 두건 셋: 받침 앞에서 위를 보며 빛나는 입을 벌린다 (밝은 겉천)
  for (const z of [-0.6, 0, 0.6]) {
    const hy = z === 0 ? 1.2 : 1.0, hx = 0.72 - Math.abs(z) * 0.25;
    const h = grp(base, hx, hy, z, 0, -z * 0.5, 0.35);
    h.add(hood({ r: 0.24, cloth: m.pale, dark: m.dark, eye: m.eye, mouth: m.lavGlow, peak: 1.0 }));
    put(base, shell({ prof: [[0.09, hy - 0.12], [0.25, hy - 0.28], [0.3, hy - 0.7], [0.36, 0.3]], seg: 18, jag: 0.14, jags: 6, seed: z * 3 }), m.pale, hx, 0, z);
  }
  // 파이프 위로 퍼지는 소리 고리
  for (let k = 0; k < 2; k++) {
    const t = 0.5 - 0.5 * Math.cos((u + k * 0.5) * TAU);
    put(root, ring(0.6 + t * 1.1, 0.03, 32), veilMat(RI.teal, 0.6, 2), -0.6, y + 5.4 + t * 0.9, 0, false);
  }
  return root;
}

/** 진혼 거상: 가늘고 높은 지휘하는 거대 망령. 어두운 수의 위로 너울 세 겹이 흘러내려 갈래로 흩어진다 */
function requiem(ph: number): THREE.Group {
  const m = mats(), u = cyc(ph), moving = ph >= 0;
  const L = 4.3;
  const f = figure({ ph, base: 1.45 + bob(ph) * 0.1, len: L, rs: 0.62, rh: 0.78, hoodR: 0.5, cloth: m.deep, mantle: m.mid, core: m.core, dark: m.dark, eye: m.eye,
    nStrips: 10, stripLen: 1.2, maxDrop: 1.1, backLong: 0.6, pinch: 0.55, cover: 0.62, lean: 0.04, headTilt: 0.12, mantleLen: 0.3, trail: 0.12, waist: 0.6, seg: 36, seed: 7,
    veils: { mats: m.veilSet, hem: m.hem, y0: L * 0.6, r0: 0.42, y1: L * 0.16, r1: 0.95, step: 0.42, spread: 0.18, jags: 11, seg: 36 } });
  const { body, root } = f;
  // 종 추: 수의 속에서 아래로 내려온 빛 구슬
  const sw = moving ? Math.sin(u * TAU) * 0.15 : 0;
  rod(body, V(0, 1.2, 0), V(sw, -0.5, 0), 0.04, 0.04, m.silver, 5);
  put(body, new THREE.SphereGeometry(0.28, 14, 10), m.tealGlow, sw, -0.65, 0, false);
  // 두 팔을 벌려 지휘한다 (걸음마다 천천히 오르내림)
  const lift = moving ? Math.sin(u * TAU) * 0.15 : 0;
  for (const s of [-1, 1] as const) {
    const el = V(0.3, L * 0.8, s * 1.4), wr = V(0.6, L * 0.92 + lift * s, s * 2.35);
    sleeve(body, f.shoulder(s), el, wr, 0.15, m.mid);
    hand(body, wr, V(0.5, 0.6, s * 0.6), 0.4, m.bone, 1.0, 0.25);
  }
  // 머리 뒤 조율 첨탑 다섯 (부채꼴) + 끝의 청록 빛
  const crown = grp(body, -0.35, L + 0.4, 0, 0, 0, 0.18);
  for (let k = 0; k < 5; k++) {
    const a = (k - 2) * 0.34, h = 1.0 + (2 - Math.abs(k - 2)) * 0.32;
    const sp = grp(crown, 0, 0, 0, a, 0, 0);
    put(sp, new THREE.CylinderGeometry(0.02, 0.08, h, 6).translate(0, h / 2, 0), m.silver);
    put(sp, new THREE.OctahedronGeometry(0.1, 0).scale(0.7, 1.6, 0.7), m.tealGlow, 0, h + 0.08, 0, false);
  }
  // 떠 있는 울림 고리 (천천히 돈다)
  const halo = put(body, new THREE.TorusGeometry(0.95, 0.04, 4, 48), m.lavGlow, -0.35, L + 1.25, 0, false);
  halo.rotation.set(Math.PI / 2 - 0.25, 0, 0.15 + (moving ? Math.sin(u * TAU) * 0.05 : 0));
  return root;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { rie_wisp: wisp, rie_resonator: resonator, rie_chorus: chorus, rie_requiem: requiem };
