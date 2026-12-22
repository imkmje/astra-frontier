/**
 * 오연(종지기) 망령 병력 다시 지음: 원뿔 덩어리에 검은 점 두 개이던 것을
 * 키 크고 가는 두건 망령으로 — 바랜 잿빛 푸른 삼베 수의가 아래로 해진 갈래로 흩어지고, 두건 속 어둠에 흐린 금빛 눈.
 *  - 곡하는 그림자: 고개를 젖히고 우는 상복 곡꾼. 한 손은 두건을 움켜쥐고 한 손은 앞으로 뻗었다. 뒤로 긴 상복 너울.
 *  - 사슬 망령: 앞으로 숙인 넓은 어깨, 손목 족쇄에서 땅으로 끌리는 빛나는 쇠사슬, 목에 쇠고리.
 *  - 장송 기수: 긴 장대 끝 가로대에 찢어진 만장과 작은 청동 종을 단 기수.
 */
import * as THREE from 'three';
import { strikeOf } from '../strike';
import { boneMat, clothMat, cyc, figure, glowMat, grp, hand, metalMat, put, ribbon, rod, sleeve, TAU, V, veilMat, voidMat, bellGeo, bob } from '../spectreKit';

const OY = { cloth: 0x7c8794, mantle: 0x515a66, gold: 0xc8b27a, pale: 0xefe2b8, bronze: 0x6a5634 };
const mats = () => ({
  cloth: clothMat(OY.cloth, 0x8a9aac, 0.3),
  mantle: clothMat(OY.mantle, 0x5e6a7a, 0.26),
  core: veilMat(0xe0c88a, 0.6, 1.8),
  dark: voidMat(0x050608),
  eye: glowMat(0xffb43c, 1.7),
  bone: boneMat(),
});

/** 곡하는 그림자 */
function keener(ph: number): THREE.Group {
  const m = mats(), u = cyc(ph), moving = ph >= 0;
  const f = figure({ ph, base: 0.8 + bob(ph) * 0.07, len: 1.0, maxDrop: 0.5, rs: 0.18, rh: 0.24, hoodR: 0.17, ...m, mouth: glowMat(OY.gold, 2.2), nStrips: 5, stripLen: 0.6, lean: -0.04, headTilt: 0.32, peak: 1.3, seed: 1 });
  const { body } = f, L = 1.0;
  // 오른손(+z): 두건 옆을 움켜쥔다
  const sR = f.shoulder(1), eR = V(0.2, L - 0.32, 0.27), wR = V(0.2, L + 0.02, 0.16);
  sleeve(body, sR, eR, wR, 0.055, m.cloth);
  hand(body, wR, V(-0.1, 1, -0.4), 0.13, m.bone, 0.6, 0.7);
  // 왼손(-z): 앞으로 뻗어 울부짖는다 (걸을 때 살짝 흔들린다)
  const reach = moving ? Math.sin(u * TAU) * 0.04 : 0;
  const sL = f.shoulder(-1), eL = V(0.24, L - 0.28, -0.3), wL = V(0.5 + reach, L - 0.2, -0.3);
  sleeve(body, sL, eL, wL, 0.055, m.cloth);
  hand(body, wL, V(1, 0.15, -0.1), 0.15, m.bone, 0.9, 0.2);
  // 상복 너울: 두건 꼭대기에서 등 뒤로 길게 늘어져 끌린다
  const flow = moving ? 1 : 0.5, w = moving ? Math.sin(u * TAU + 1) : 0;
  const cs = [V(-0.05, L + 0.33, 0), V(-0.24, L + 0.1, 0), V(-0.38 - 0.08 * flow, L - 0.35, w * 0.04), V(-0.5 - 0.16 * flow, L - 0.85, w * 0.08), V(-0.62 - 0.26 * flow, L - 1.3, w * 0.12)];
  put(body, ribbon(cs, [0.12, 0.2, 0.22, 0.18, 0.0], V(0, 0, 1), 0.4, V(-1, 0, 0)), veilMat(0xc9ccd2, 0.45, 0.35), 0, 0, 0, false);
  return f.root;
}

/** 사슬 망령 */
function chain(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph;
  const m = mats(), u = cyc(ph), moving = ph >= 0;
  const cloth = clothMat(0x6e737a, 0x7a838c, 0.26), mantle = clothMat(0x4c5058, 0x5c626c, 0.24);
  const iron = metalMat(0x3a3630, 0.7, 0.45), link = glowMat(0xe6d39a, 1.6);
  const L = 1.15;
  const f = figure({ ph, base: 0.62 + bob(ph) * 0.06, len: L, maxDrop: 0.4, rs: 0.27, rh: 0.32, hoodR: 0.19, cloth, mantle, core: m.core, dark: m.dark, eye: glowMat(0xffc860, 1.9), nStrips: 6, stripLen: 0.5, lean: k.n(0.2, 0.02, 0.4), headTilt: -0.12, mantleLen: 0.42, peak: 0.9, seed: 3 });
  const { body } = f; body.position.x += k.on * 0.14 * k.lunge; body.rotation.y = k.n(0, -0.5, 0.45);
  // 목 쇠고리
  put(body, new THREE.TorusGeometry(0.16, 0.035, 4, 12).rotateX(Math.PI / 2), iron, 0.03, L + 0.05, 0);
  const swing = moving ? Math.sin(u * TAU) : 0;
  for (const s of [-1, 1] as const) {
    // 공격: 오른팔(+z)로 사슬을 머리 뒤로 돌렸다가 앞으로 채찍처럼 내리친다. 왼팔은 뒤로 빠진다
    const hit = s > 0, el0 = V(0.16, L - 0.4, s * 0.36), wr0 = V(0.36 + 0.03 * s * swing, L - 0.62, s * 0.38);
    const sh = f.shoulder(s), el = hit ? k.v(el0, V(-0.08, L + 0.02, 0.44), V(0.3, L - 0.2, 0.3)) : k.v(el0, V(0.24, L - 0.32, -0.34), V(0.02, L - 0.42, -0.4));
    const wr = hit ? k.v(wr0, V(-0.2, L + 0.36, 0.4), V(0.62, L - 0.36, 0.16), V(0.36, L + 0.34, 0.32)) : k.v(wr0, V(0.5, L - 0.36, -0.3), V(0.08, L - 0.72, -0.46));
    sleeve(body, sh, el, wr, 0.065, cloth);
    hand(body, wr, V(0.5, -1, 0), 0.15, m.bone, 0.5, 0.6);
    put(body, new THREE.TorusGeometry(0.075, 0.03, 4, 10).rotateZ(Math.PI / 2).rotateY(0.3), iron, wr.x - 0.03, wr.y + 0.03, wr.z);
    // 사슬: 손목 족쇄에서 땅으로 늘어졌다가 뒤로 끌린다 (몸 기울기와 무관하게 바깥 좌표로)
    body.updateMatrix(); const wrW = wr.clone().applyMatrix4(body.matrix);
    const drag = moving ? 0.1 * Math.sin(u * TAU + (s > 0 ? 0 : Math.PI)) : 0;
    const p0 = wrW, p1 = V(wrW.x - 0.15, 0.25, s * 0.46), p2 = V(-0.35 + drag, 0.05, s * 0.5), p3 = V(-0.95 + drag, 0.04, s * 0.42);
    const at = (x: number, y: number, z: number) => V(wrW.x + x, Math.max(0.05, wrW.y + y), wrW.z + z);
    const curve = new THREE.CatmullRomCurve3(!hit ? [p0, p1, p2, p3] : [p0, k.v(p1, at(-0.45, 0.25, 0.1), at(0.45, -0.02, -0.08), at(-0.1, 0.5, 0)), k.v(p2, at(-1.0, 0.1, 0.1), at(0.95, -0.3, -0.18), at(0.15, 1.0, 0)), k.v(p3, at(-1.4, -0.4, 0), at(1.4, -0.85, -0.25), at(0.75, 1.15, 0))]);
    const N = 15;
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N, p = curve.getPointAt(t), d = curve.getTangentAt(t);
      const l = put(f.root, new THREE.TorusGeometry(0.06, 0.018, 3, 6), link, p.x, p.y, p.z, false);
      l.quaternion.setFromUnitVectors(V(1, 0, 0), d);
      l.scale.set(1.4, 1, 1);
      l.rotateX(i % 2 ? Math.PI / 2 : 0);
    }
  }
  return f.root;
}

/** 장송 기수 */
function bearer(ph: number): THREE.Group {
  const m = mats(), u = cyc(ph), moving = ph >= 0;
  const wood = metalMat(0x3a2e22, 0.2, 0.8), bronze = metalMat(OY.bronze, 0.8, 0.4);
  const banner = clothMat(0xe4ddca, 0xc8b27a, 0.22);
  const L = 1.45;
  const f = figure({ ph, base: 0.75 + bob(ph) * 0.08, len: L, maxDrop: 0.62, backLong: 0.45, rs: 0.24, rh: 0.31, hoodR: 0.2, ...m, nStrips: 5, stripLen: 0.62, lean: 0.03, headTilt: 0.05, seed: 5 });
  const { body, root } = f;
  // 장대: 오른손(-z)에 쥐고 바깥 좌표로 곧게 선다
  const px = 0.34, pz = -0.42, top = 3.35;
  rod(root, V(px, 0.55, pz), V(px, top, pz), 0.035, 0.03, wood, 6);
  put(root, new THREE.ConeGeometry(0.06, 0.22, 6), bronze, px, top + 0.11, pz);
  // 가로대: 장대 끝에서 뒤(-x)로 뻗는다 → 만장이 몸 옆에 걸려 두건을 가리지 않는다
  const bd = V(-0.78, 0, -0.62).normalize(), at = (d: number, y: number) => V(px + bd.x * d, y, pz + bd.z * d);
  rod(root, V(px, top - 0.1, pz), at(0.72, top - 0.1), 0.025, 0.025, wood, 5);
  // 두 손이 장대를 쥔다
  const sR = f.shoulder(-1), wR = V(px - 0.03, L - 0.1, pz);
  sleeve(body, sR, V(0.2, L - 0.4, -0.36), wR, 0.06, m.cloth);
  hand(body, wR, V(0.2, 0.1, 1), 0.13, m.bone, 0.2, 0.9);
  const sL = f.shoulder(1), wL = V(px - 0.04, L - 0.5, pz + 0.08);
  sleeve(body, sL, V(0.22, L - 0.55, 0.12), wL, 0.06, m.cloth);
  hand(body, wL, V(0.1, -0.1, -1), 0.13, m.bone, 0.2, 0.9);
  // 만장: 가로대에서 길게 늘어진 흰 천, 아래가 세 갈래로 찢겼다. 걸으면 뒤로 나부낀다
  const fl = moving ? 1 : 0.35;
  for (let k = 0; k < 3; k++) {
    const d0 = 0.12 + k * 0.17, lenK = [1.75, 2.05, 1.6][k];
    const cs: THREE.Vector3[] = [], hw: number[] = [];
    for (let j = 0; j <= 7; j++) {
      const t = j / 7;
      const wave = Math.sin((moving ? u * TAU : 0.6) + t * 4 + k) * 0.07 * t;
      cs.push(at(d0, top - 0.12 - lenK * t).add(V(-(0.14 * t * t * lenK) * fl, 0, wave)));
      hw.push(j === 7 ? 0.01 : 0.085 * (1 - 0.35 * t * t));
    }
    put(root, ribbon(cs, hw, bd, 0.25, V(bd.z, 0, -bd.x)), banner);
  }
  // 금빛 테: 가로대 아래 띠
  const trim = put(root, new THREE.BoxGeometry(0.56, 0.06, 0.04), glowMat(OY.gold, 1.8), 0, 0, 0, false);
  trim.position.copy(at(0.38, top - 0.17)); trim.rotation.y = Math.atan2(-bd.z, bd.x);
  // 가로대 끝 작은 청동 종 + 속빛
  const sw = moving ? Math.sin(u * TAU * 2) * 0.25 : 0;
  const bp = at(0.7, top - 0.12), bell = grp(root, bp.x, bp.y, bp.z, 0, 0, sw);
  rod(bell, V(0, 0, 0), V(0, -0.12, 0), 0.008, 0.008, wood, 3);
  put(bell, bellGeo(0.11, 0.18, 10), bronze, 0, -0.12, 0);
  put(bell, new THREE.SphereGeometry(0.04, 6, 4), glowMat(OY.pale, 2.6), 0, -0.28, 0, false);
  return root;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { oy_keener: keener, oy_chain: chain, oy_bearer: bearer };
