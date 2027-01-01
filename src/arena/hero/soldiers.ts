/** 병사 설계: 영웅과 같은 틀로 짓고, scripts/models/bakeArenaTroops.mjs 가 가볍게 줄여 troops.bin 으로 굽는다 */
import { SNAP } from './hew';
import * as THREE from 'three';
import type { Act, Moves } from './actor';
import { ball, blade, M, ring, soft, spike, sweep, turn } from './bits';
import { sym, type Forge } from './forge';
import type { Design } from './index';
import { gripOf, Kit, PI } from './kit';
import type { Mats } from './velo';

/** 휘어진 방패 판: half(v) 는 높이 v(-1~1)에서의 반폭. 앞면이 +z */
function board(h: number, half: (v: number) => number, th: number, bend: number, dome = 0, nu = 14, nv = 22): THREE.BufferGeometry {
  const pos: number[] = [], ix: number[] = [], W = nu * 2 + 2;
  for (let j = 0; j <= nv; j++) { const v = j / nv * 2 - 1, w = half(v); for (let i = 0; i < W; i++) { const back = i > nu, u = (back ? W - 1 - i : i) / nu * 2 - 1, x = u * w; pos.push(x, v * h / 2, (back ? -th : 0) - bend * x * x + dome * (1 - u * u) * (1 - v * v)); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < W; i++) { const a = j * W + i, b = j * W + (i + 1) % W; ix.push(a, b, a + W, b, b + W, a + W); }
  for (const [r, f] of [[0, 1], [nv, 0]]) for (let i = 1; i < W - 1; i++) { const a = r * W; if (f) ix.push(a, a + i + 1, a + i); else ix.push(a, a + i, a + i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); const n = g.toNonIndexed(); n.computeVertexNormals(); return n;
}
/** 왼 팔뚝에 붙은 방패: 팔뚝을 가슴 앞에 들면 앞면이 적을 본다 (+y 가 앞면, +z 가 위) */
const onArm = (f: Forge, up = 0): THREE.Matrix4 => { const a = f.fig.at('lowerarm_l'), b = f.fig.at('hand_l'); return new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)).setPosition((a.x + b.x * 1.6) / 2.6, a.y + 0.105, a.z + up); };
const put = (m: THREE.Matrix4, at: [number, number, number], rot: [number, number, number] = [0, 0, 0]) => m.clone().multiply(M(at, rot));

/* ───────── 데이브레이크: 흰 판갑, 남색 속옷, 푸른 등불 ───────── */
function dawnSuit(f: Forge, m: Mats, heavy: boolean): { K: Kit; plate: THREE.Material; steel: THREE.Material; navy: THREE.Material; blue: THREE.Material; gold: THREE.Material; field: THREE.Material } {
  const plate = m({ color: 0xd6dfe8, kind: 'steel', metal: 0.4, rough: 0.36 }), field = m({ color: 0x2a62b8, kind: 'steel', metal: 0.45, rough: 0.34 }), steel = m({ color: 0x66768a, kind: 'steel', metal: 0.95, rough: 0.34 }), navy = m({ color: 0x1d2a40, kind: 'cloth', metal: 0.1, rough: 0.75 }), blue = m({ color: 0x4db8ff, kind: 'glow', glow: 3.4 }), gold = m({ color: 0xd0a24c, kind: 'steel', metal: 1, rough: 0.3 });
  f.suit(navy, navy); const K = new Kit(f), g = f.fig, T = { w: 0.011, h: 0.005, mat: heavy ? gold : steel }, P = { mat: plate, trim: T, th: 0.022 };
  K.chest({ ...P, th: 0.03, pec: 0.03 }); K.lames(2, P); K.spine(P); K.belt({ mat: steel, l: 0.045, h: 0.05 }); K.gorget(2, plate, steel, 0.1, 0.05); f.part(ball(0.026, 0.026, 0.014, 12), blue, 'spine_03', [0, g.at('spine_03').y + 0.1, 0.19]);
  const H = g.at('Head'); K.egg({ mat: plate, grow: 0.02 }); f.part(soft(0.17, 0.026, 0.05, 0.012), blue, 'Head', [0, H.y + 0.105, 0.138]); f.part(soft(0.2, 0.03, 0.07, 0.012), plate, 'Head', M([0, H.y + 0.138, 0.134], [0.25, 0, 0])); f.part(soft(0.1, 0.09, 0.05, 0.018), steel, 'Head', [0, H.y + 0.03, 0.14]);
  if (heavy) f.part(sweep([[0, H.y + 0.18, 0.12], [0, H.y + 0.31, 0.04], [0, H.y + 0.29, -0.12], [0, H.y + 0.14, -0.2]], [[0.008, 0.02], [0.014, 0.05], [0.014, 0.055], [0.006, 0.02]], { seg: 14, up: [1, 0, 0] }), m({ color: 0x4db8ff, kind: 'glow', glow: 0.9 }), 'Head'); else f.part(soft(0.02, 0.16, 0.02, 0.008), steel, 'Head', [0.12, H.y + 0.19, -0.03]);
  const k = f.mark(); K.shoulder(heavy ? 2 : 1, { ...P, mat: field, size: heavy ? 1.3 : 1.05, puff: heavy ? 0.065 : 0.05 }); K.upperArm({ mat: steel }); K.elbow({ mat: steel }); K.forearm({ ...P }); K.hand({ mat: steel }); if (heavy) K.tasset({ ...P, mat: field, n: 1, len: 0.26, w: 0.085 }); K.cuisse({ ...P, mat: heavy ? plate : field }); K.knee({ mat: heavy ? gold : steel }); K.greave({ ...P }); K.boot({ mat: plate, sole: navy, k: 1.08 }); f.part(ball(0.018, 0.018, 0.01, 10), blue, 'upperarm_l', [g.at('upperarm_l').x + 0.05, g.at('upperarm_l').y + 0.13, 0.03]); f.mirror(k);
  return { K, plate, steel, navy, blue, gold, field };
}
function dawnGuard(f: Forge, m: Mats): void {
  const { plate, steel, blue, gold, field } = dawnSuit(f, m, true), A = onArm(f, 0.02), half = (v: number) => 0.27 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, v), 4) * 0.55), 0.5) * (v < -0.3 ? 1 - ((-0.3 - v) / 0.7) ** 2 * 0.62 : 1);
  f.part(board(1.02, half, 0.03, 0.55), gold, 'lowerarm_l', A); f.part(board(0.95, (v) => half(v) - 0.024, 0.02, 0.55, 0.012), field, 'lowerarm_l', put(A, [0, 0, 0.018])); f.part(board(0.74, (v) => 0.028 * (1 - 0.6 * Math.abs(v)), 0.01, 0), blue, 'lowerarm_l', put(A, [0, 0, 0.034])); f.part(ring(0.1, 0.014, 26), gold, 'lowerarm_l', put(A, [0, 0.12, 0.028])); f.part(ball(0.055, 0.055, 0.03, 14), blue, 'lowerarm_l', put(A, [0, 0.12, 0.024])); for (const s of [1, -1]) f.part(soft(0.12, 0.03, 0.012, 0.004), plate, 'lowerarm_l', put(A, [s * 0.14, 0.3, 0.012], [0, s * 0.15, 0]));
  const h = gripOf(f); f.part(turn([[0.015, -0.1], [0.017, 0.08]], 8).rotateX(PI / 2), steel, 'hand_r', h); f.part(soft(0.16, 0.03, 0.03, 0.01), gold, 'hand_r', [h[0], h[1], h[2] + 0.09]); f.part(blade([[0.1, 0.034, 0.014], [0.6, 0.036, 0.013], [0.72, 0.02, 0.008], [0.8, 0.001, 0.001]], 0.3), plate, 'hand_r', h); f.part(soft(0.012, 0.03, 0.5, 0.004), blue, 'hand_r', [h[0], h[1], h[2] + 0.36]);
}
function dawnGunner(f: Forge, m: Mats): void {
  const { plate, steel, blue, navy } = dawnSuit(f, m, false), h = gripOf(f), at = (x: number, y: number, z: number): [number, number, number] => [h[0] + x, h[1] + y, h[2] + z];
  f.part(soft(0.055, 0.1, 0.42, 0.014), plate, 'hand_r', at(0, 0.055, 0.16)); f.part(soft(0.045, 0.085, 0.24, 0.014), steel, 'hand_r', at(0, 0.035, -0.17)); f.part(turn([[0.02, 0], [0.02, 0.5], [0.03, 0.51], [0.03, 0.58], [0.016, 0.58]], 10).rotateX(PI / 2), steel, 'hand_r', at(0, 0.065, 0.36)); f.part(soft(0.064, 0.024, 0.34, 0.006), blue, 'hand_r', at(0, 0.06, 0.2)); f.part(soft(0.03, 0.05, 0.16, 0.01), steel, 'hand_r', at(0, 0.13, 0.08)); f.part(soft(0.04, 0.13, 0.06, 0.012), steel, 'hand_r', M(at(0, -0.04, 0.2), [0.25, 0, 0])); f.part(ball(0.017, 0.017, 0.02, 10), blue, 'hand_r', at(0, 0.065, 0.94));
  f.part(soft(0.24, 0.3, 0.12, 0.03), plate, 'spine_03', [0, 1.33, -0.21]); f.part(soft(0.12, 0.2, 0.05, 0.014), steel, 'spine_03', [0, 1.33, -0.275]); for (const s of [1, -1]) f.part(soft(0.022, 0.18, 0.02, 0.006), blue, 'spine_03', [s * 0.095, 1.33, -0.27]); void navy;
}

/* ───────── 나이트폴: 검붉은 갑각, 검은 쇠, 붉은 눈 ───────── */
function duskSuit(f: Forge, m: Mats, heavy: boolean): { K: Kit; shell: THREE.Material; iron: THREE.Material; black: THREE.Material; red: THREE.Material; brass: THREE.Material } {
  const shell = m({ color: 0x8c1d24, kind: 'steel', metal: 0.5, rough: 0.36 }), iron = m({ color: 0x37302f, kind: 'steel', metal: 0.9, rough: 0.42 }), black = m({ color: 0x1a1416, kind: 'cloth', rough: 0.8 }), red = m({ color: 0xff4a2a, kind: 'glow', glow: 3.4 }), brass = m({ color: 0xb98436, kind: 'steel', metal: 1, rough: 0.34 });
  f.suit(black, black); const K = new Kit(f), g = f.fig, T = { w: 0.011, h: 0.005, mat: brass }, P = { mat: shell, trim: T, th: 0.022, hard: true };
  K.chest({ ...P, th: 0.03, pec: 0.018, ridge: 0.04, out: [[0, 0.6], [0.11, 0.6], [0.16, 0.5], [0.21, 0.35], [0.15, 0.25], [0, 0.16]] }); K.lames(2, P); K.spine(P); K.belt({ mat: iron, l: 0.045, h: 0.05 }); K.gorget(2, iron, brass, 0.1, 0.05); f.part(turn([[0, 0.02], [0.03, 0.012], [0.036, 0]], 4).rotateX(PI / 2), red, 'spine_03', [0, g.at('spine_03').y + 0.07, 0.205]);
  const H = g.at('Head'); K.egg({ mat: shell, grow: 0.018 }); for (const s of [1, -1]) { f.part(soft(0.07, 0.02, 0.04, 0.008), red, 'Head', M([s * 0.05, H.y + 0.105, 0.138], [0, s * 0.45, s * 0.35])); f.part(spike([[s * 0.09, H.y + 0.17, 0.02], [s * 0.19, H.y + 0.22, 0], [s * 0.23, H.y + 0.36, 0.04]], heavy ? 0.034 : 0.022, 0.8, 7), iron, 'Head'); } f.part(sweep([[0, H.y + 0.18, 0.14], [0, H.y + 0.06, 0.185], [0, H.y - 0.04, 0.14]], [[0.012, 0.012], [0.03, 0.02], [0.05, 0.012]], { seg: 8, up: [1, 0, 0] }), iron, 'Head');
  const k = f.mark(); K.shoulder(heavy ? 2 : 1, { ...P, size: heavy ? 1.3 : 1.05, puff: heavy ? 0.065 : 0.05 }); const u = g.at('upperarm_l'); for (let i = 0; i < (heavy ? 3 : 1); i++) f.part(spike([[u.x + 0.01 + i * 0.045, u.y + 0.11 - i * 0.012, 0], [u.x + 0.03 + i * 0.06, u.y + 0.19 - i * 0.02, -0.005], [u.x + 0.07 + i * 0.07, u.y + 0.27 - i * 0.04, -0.02]], 0.026, 0.9, 6), iron, 'upperarm_l'); K.upperArm({ mat: iron }); K.elbow({ mat: iron }); K.forearm({ ...P }); K.hand({ mat: iron }); if (heavy) K.tasset({ ...P, n: 1, len: 0.26, w: 0.085 }); K.cuisse(P); K.knee({ mat: brass }); K.greave({ ...P }); K.boot({ mat: iron, sole: black, k: 1.08 }); f.mirror(k);
  return { K, shell, iron, black, red, brass };
}
function duskGuard(f: Forge, m: Mats): void {
  const { shell, iron, red, brass } = duskSuit(f, m, true), A = onArm(f, 0.02), half = (v: number) => 0.3 * (v > 0.15 ? 1 - ((v - 0.15) / 0.85) ** 1.6 * 0.55 : 1 - ((0.15 - v) / 1.15) ** 1.4 * 0.96);
  f.part(board(0.98, half, 0.03, 0.45), brass, 'lowerarm_l', A); f.part(board(0.9, (v) => half(v) - 0.03, 0.02, 0.45, 0.03), shell, 'lowerarm_l', put(A, [0, 0.005, 0.018])); f.part(spike([[0, 0, 0], [0, 0.0, 0.07], [0, 0.0, 0.17]], 0.06, 1, 8), iron, 'lowerarm_l', put(A, [0, 0.08, 0.035])); f.part(ring(0.085, 0.013, 24), brass, 'lowerarm_l', put(A, [0, 0.08, 0.045])); for (const s of [1, -1]) { f.part(soft(0.13, 0.02, 0.012, 0.004), red, 'lowerarm_l', put(A, [s * 0.13, 0.22, 0.036], [0, s * 0.2, s * 0.5])); f.part(soft(0.11, 0.018, 0.012, 0.004), red, 'lowerarm_l', put(A, [s * 0.09, -0.1, 0.04], [0, s * 0.14, s * -0.7])); }
  const h = gripOf(f); f.part(turn([[0.016, -0.18], [0.018, 0.6]], 8).rotateX(PI / 2), iron, 'hand_r', h); const edge = new THREE.ExtrudeGeometry(new THREE.Shape(sym([[0, 0.1]]).slice(0, 0).concat([[0.02, -0.06], [0.1, -0.12], [0.2, -0.14], [0.235, 0], [0.2, 0.15], [0.1, 0.09], [0.02, 0.06]]).map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.012, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).translate(0, 0, -0.006);
  f.part(edge, shell, 'hand_r', new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)).setPosition(h[0], h[1], h[2] + 0.5)); f.part(spike([[h[0], h[1] + 0.02, h[2] + 0.5], [h[0], h[1] + 0.1, h[2] + 0.5], [h[0], h[1] + 0.17, h[2] + 0.44]], 0.03, 0.7, 6), iron, 'hand_r'); f.part(turn([[0.03, -0.06], [0.034, 0], [0.03, 0.06]], 8).rotateX(PI / 2), brass, 'hand_r', [h[0], h[1], h[2] + 0.5]);
}
function duskGunner(f: Forge, m: Mats): void {
  const { shell, iron, red, brass, black } = duskSuit(f, m, false), h = gripOf(f), at = (x: number, y: number, z: number): [number, number, number] => [h[0] + x, h[1] + y, h[2] + z];
  f.part(soft(0.06, 0.1, 0.36, 0.012), iron, 'hand_r', at(0, 0.055, 0.14)); f.part(soft(0.045, 0.08, 0.22, 0.012), shell, 'hand_r', at(0, 0.035, -0.17)); f.part(turn([[0.024, 0], [0.024, 0.26], [0.045, 0.34], [0.05, 0.36], [0.03, 0.36]], 10).rotateX(PI / 2), brass, 'hand_r', at(0, 0.06, 0.3)); f.part(turn([[0, -0.03], [0.075, -0.03], [0.075, 0.03], [0, 0.03]], 14).rotateX(PI / 2), brass, 'hand_r', at(0, -0.03, 0.2)); f.part(ball(0.03, 0.03, 0.03, 10), red, 'hand_r', at(0, 0.06, 0.63)); f.part(soft(0.068, 0.02, 0.22, 0.006), red, 'hand_r', at(0, 0.07, 0.16));
  for (const s of [1, -1]) f.part(spike([[h[0] + s * 0.03, h[1] + 0.06, h[2] + 0.4], [h[0] + s * 0.1, h[1] + 0.06, h[2] + 0.5], [h[0] + s * 0.09, h[1] + 0.06, h[2] + 0.68]], 0.018, 0.8, 6), iron, 'hand_r');
  for (const s of [1, -1]) { f.part(turn([[0, -0.15], [0.05, -0.13], [0.058, 0], [0.05, 0.13], [0, 0.15]], 10), shell, 'spine_03', [s * 0.07, 1.34, -0.2]); f.part(ring(0.058, 0.01, 18).rotateX(PI / 2), brass, 'spine_03', [s * 0.07, 1.4, -0.2]); f.part(ball(0.02, 0.02, 0.02, 8), red, 'spine_03', [s * 0.07, 1.5, -0.2]); } void black;
}

/** 공성병: 어깨에 얹은 큰 포. 자세를 낮춰 버티고 쏜다 */
function dawnSiege(f: Forge, m: Mats): void {
  const { plate, steel, blue, gold, field } = dawnSuit(f, m, true), y = 1.66, x = 0.25 /* 왼 어깨: 오른쪽을 보고 걷는 우리 편은 오른 어깨에 얹으면 포가 얼굴을 가린다 */, at = (dx: number, dy: number, z: number): [number, number, number] => [x + dx, y + dy, z];
  f.part(soft(0.2, 0.2, 0.62, 0.035), field, 'spine_03', at(0, 0, -0.08)); f.part(soft(0.23, 0.08, 0.36, 0.02), plate, 'spine_03', at(0, 0.09, -0.06)); f.part(turn([[0.06, 0], [0.06, 0.42], [0.075, 0.43], [0.085, 0.58], [0.065, 0.6], [0.05, 0.6], [0.05, 0.5], [0, 0.5]], 14).rotateX(PI / 2), steel, 'spine_03', at(0, 0, 0.2)); for (const z of [0.3, 0.42, 0.54]) f.part(ring(0.072, 0.009, 18), blue, 'spine_03', at(0, 0, z)); f.part(ball(0.05, 0.05, 0.02, 12), blue, 'spine_03', at(0, 0, 0.71)); f.part(turn([[0, -0.03], [0.09, -0.02], [0.09, 0.02], [0, 0.03]], 14).rotateX(PI / 2), gold, 'spine_03', at(0, 0, -0.4));
  f.part(soft(0.34, 0.4, 0.2, 0.04), plate, 'spine_03', [-0.04, 1.34, -0.25]); for (const q of [1, -1]) { f.part(turn([[0, -0.17], [0.05, -0.15], [0.055, 0.15], [0, 0.17]], 10), steel, 'spine_03', [-0.04 + q * 0.12, 1.36, -0.36]); f.part(ring(0.056, 0.008, 16).rotateX(PI / 2), blue, 'spine_03', [-0.04 + q * 0.12, 1.42, -0.36]); }
}
function duskSiege(f: Forge, m: Mats): void {
  const { shell, iron, red, brass } = duskSuit(f, m, true), y = 1.66, x = -0.25, at = (dx: number, dy: number, z: number): [number, number, number] => [x + dx, y + dy, z];
  f.part(turn([[0, -0.36], [0.1, -0.32], [0.12, -0.1], [0.1, 0.12], [0.085, 0.36], [0.13, 0.5], [0.14, 0.53], [0.1, 0.54], [0.07, 0.4], [0, 0.38]], 14).rotateX(PI / 2), iron, 'spine_03', at(0, 0.01, 0.06)); for (const z of [-0.1, 0.12, 0.34]) f.part(ring(z > 0.3 ? 0.1 : 0.12, 0.014, 20), brass, 'spine_03', at(0, 0.01, z)); f.part(ball(0.075, 0.075, 0.03, 12), red, 'spine_03', at(0, 0.01, 0.47)); f.part(soft(0.05, 0.03, 0.26, 0.008), red, 'spine_03', at(0, 0.13, 0)); for (const q of [1, -1]) f.part(spike([[x + q * 0.11, y + 0.02, 0.42], [x + q * 0.2, y + 0.04, 0.56], [x + q * 0.16, y + 0.05, 0.76]], 0.03, 0.8, 7), iron, 'spine_03');
  f.part(turn([[0, -0.2], [0.16, -0.18], [0.18, 0], [0.16, 0.18], [0, 0.2]], 12), shell, 'spine_03', [0.05, 1.36, -0.28]); f.part(ball(0.07, 0.09, 0.03, 12), red, 'spine_03', [0.05, 1.36, -0.455]); for (const q of [1, -1]) f.part(turn([[0.025, 0], [0.025, 0.34], [0.036, 0.36], [0.02, 0.36]], 8), iron, 'spine_03', [0.05 + q * 0.12, 1.5, -0.32]);
}
/** 카론의 망령: 뼈 껍질 속에 보랏빛만 남은 몸 */
function wraith(f: Forge, m: Mats): void {
  const bone = m({ color: 0xb9ae9e, kind: 'stone', rough: 0.72 }), dark = m({ color: 0x1c1428, kind: 'cloth', rough: 0.9 }), glow = m({ color: 0xa56bff, kind: 'glow', glow: 2.6 }), g = f.fig; f.suit(dark, dark); const K = new Kit(f), H = g.at('Head'), P = { mat: bone, th: 0.02, hard: true };
  K.egg({ mat: bone, grow: 0.006 }); for (const s of [1, -1]) { f.part(ball(0.026, 0.018, 0.02, 10), glow, 'Head', [s * 0.045, H.y + 0.1, 0.136]); f.part(spike([[s * 0.07, H.y + 0.2, -0.03], [s * 0.15, H.y + 0.33, -0.1], [s * 0.12, H.y + 0.5, -0.2]], 0.026, 0.8, 7), bone, 'Head'); }
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) f.part(sweep([[0, 1.45 - i * 0.075, 0.13], [s * 0.13, 1.44 - i * 0.075, 0.11], [s * 0.18, 1.47 - i * 0.075, -0.03], [s * 0.03, 1.5 - i * 0.075, -0.15]], [[0.014, 0.012], [0.018, 0.014], [0.016, 0.014], [0.01, 0.01]], { seg: 12 }), bone, i < 3 ? 'spine_03' : 'spine_02'); f.part(ball(0.05, 0.075, 0.04, 12), glow, 'spine_03', [0, 1.36, 0.1]);
  const k = f.mark(), h = g.at('hand_l'); K.shoulder(1, { ...P, size: 1.15, puff: 0.06 }); K.forearm(P); K.elbow({ mat: bone }); for (let i = 0; i < 4; i++) f.part(spike([[h.x + 0.1, h.y, h.z - 0.04 + i * 0.026], [h.x + 0.2, h.y - 0.01, h.z - 0.05 + i * 0.034], [h.x + 0.31, h.y - 0.05, h.z - 0.055 + i * 0.04]], 0.013, 0.8, 5), bone, 'hand_l'); K.cuisse(P); K.knee({ mat: bone }); K.greave(P); f.mirror(k);
}

/** 근접병의 두 칼질 (chop 자료는 끝과 처음이 이어져, 다 든 0.97 에서 내려치는 0 으로 넘어간다). 맞선 두 몸이 서로 파고들지 않게, 자료가 내딛는 만큼 몸을 도로 물린다. 허리를 깊이 접는 자료(slashA·slashB)는 투구가 방패 뒤로 파묻혀 쓰지 않는다: 머리를 든 채 어깨 위로 들어 내려치거나, 허리를 틀어 옆으로 후려친다 */
const near = (t: number, at: number, w: number) => Math.exp(-(((t - at) / w) ** 2)), up = (a: number, b: number, t: number) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const hew = (z: number): Act => ({ keys: [[0, 'shieldIdle', 0.1], [0.2 * z, 'chop', 0.62], [0.33 * z, 'chop', 0.8], [0.38 * z - SNAP, 'chop', 0.97], [0.38 * z, 'chop', 0], [0.38 * z + 0.1, 'chop', 0.17], [0.38 * z + 0.26, 'chop', 0.3], [0.38 * z + 0.58, 'shieldIdle', 0.4]], hit: 0.38 * z + 0.09,
  point: (t) => { const h = 0.38 * z + 0.09; return [0.85 * up(h - 0.05, h, t) * (1 - up(h + 0.14, h + 0.36, t)), 0.1 - 0.5 * up(h - 0.03, h + 0.09, t), 0]; }, sway: (t) => { const h = 0.38 * z + 0.09; return { fwd: -0.1 * near(t, h - 0.2, 0.12) - 0.14 * up(h - 0.1, h, t) * (1 - up(h + 0.12, h + 0.45, t)), pitch: -0.07 * near(t, h - 0.17, 0.1) + 0.12 * near(t, h + 0.05, 0.11) }; } });
const reap = (z: number): Act => { const h = 0.36 * z + 0.08, w = (t: number) => up(0.02, 0.22 * z, t) * (1 - up(h + 0.14, h + 0.42, t)), turn = (t: number) => -0.62 + 1.05 * up(h - 0.1, h + 0.1, t); return { keys: [[0, 'shieldIdle', 0.1], [0.22 * z, 'chop', 0.58], [0.36 * z - 0.02, 'chop', 0.8], [0.36 * z + 0.01 - SNAP, 'chop', 0.97], [0.36 * z + 0.01, 'chop', 0], [h, 'chop', 0.15], [h + 0.2, 'chop', 0.27], [h + 0.5, 'shieldIdle', 0.4]], hit: h,
  bend: (t) => ({ spine_02: [-0.12 * w(t), turn(t) * w(t), 0], Head: [-0.05 * w(t), -0.6 * turn(t) * w(t), 0] }), point: (t) => [0.9 * up(h - 0.12, h - 0.05, t) * (1 - up(h + 0.14, h + 0.36, t)), 0.02, -1.1 + 1.9 * up(h - 0.1, h + 0.1, t)],
  sway: (t) => ({ fwd: -0.08 * near(t, h - 0.18, 0.12) - 0.05 * up(h - 0.1, h, t) * (1 - up(h + 0.12, h + 0.42, t)) }) }; };
const MELEE: Moves = { idle: 'shieldIdle', run: 'jog', stride: 2.5, lean: 0.08, attacks: [hew(1), reap(1)], casts: {} };
const CHOP: Moves = { ...MELEE, attacks: [hew(1.12), reap(1.12)] };
const G: [number, number, number] = [-0.826, 1.418, -0.058];
const kick = (t: number) => Math.exp(-(((t - 0.17) / 0.05) ** 2)) + (t > 0.17 ? 0.5 * Math.exp(-(t - 0.17) * 9) : 0);
const RIFLE: Moves = {
  idle: 'idle', run: 'jog', stride: 2.5, lean: 0.08, grip: { at: [G[0], G[1] + 0.02, G[2] + 0.27], k: 0.96 }, point: { idle: [0.92, -0.12, 0.42], run: [0.92, 0.2, 0.7] },
  attacks: [{ keys: [[0, 'jab', 0.02], [0.14, 'jab', 0.06], [0.3, 'jab', 0.05], [0.8, 'jab', 0.02], [1.25, 'jab', 0.02]], hit: 0.16, two: 0.98, point: (t) => [1, 0.02 + kick(t) * 0.16, 0], sway: (t) => ({ fwd: -0.09 * kick(t), pitch: -0.05 * kick(t) }) }],
  casts: {},
};
const boom = (t: number) => Math.exp(-(((t - 0.36) / 0.06) ** 2)) + (t > 0.36 ? 0.7 * Math.exp(-(t - 0.36) * 5) : 0);
const SIEGE: Moves = {
  idle: 'idle', run: 'walk', stride: 1.75, lean: 0.06, heft: 0.8,
  attacks: [{ keys: [[0, 'idle', 0], [0.2, 'swordIdle', 0.1], [0.4, 'swordIdle', 0.2], [0.9, 'swordIdle', 0.5], [1.35, 'idle', 0.4]], hit: 0.34, whole: true, /* 자료의 자세는 가슴을 오른쪽 아래로 튼다: 어깨의 포가 땅이 아니라 앞을 보게 되돌린다 */ bend: (t) => { const w = up(0, 0.2, t) * (1 - up(0.95, 1.3, t)); return { spine_02: [-0.3 * w, 0.62 * w, 0], Head: [0.2 * w, -0.4 * w, 0] }; }, sway: (t) => ({ fwd: -0.24 * boom(t), pitch: 0.06 * Math.sin(PI * Math.min(1, t / 0.7)) - 0.22 * boom(t) }) }], casts: {},
};
const CLAW: Moves = { idle: 'zombieIdle', run: 'sprint', stride: 3.4, lean: 0.12, attacks: [{ keys: [[0, 'scratch', 0.26], [0.26, 'scratch', 0.47], [0.4, 'scratch', 0.6], [0.55, 'scratch', 0.72], [0.72, 'scratch', 1.05], [1.05, 'scratch', 1.62]], hit: 0.4, bend: (t) => { const w = up(0.2, 0.42, t) * (1 - up(0.7, 1, t)); return { spine_02: [-0.4 * w, 0, 0], Head: [-0.2 * w, 0, 0] }; }, sway: (t) => ({ fwd: 0.2 * up(0.24, 0.4, t) * (1 - up(0.55, 0.95, t)) }) }], casts: {} };
const stout = { bones: { upperarm: [0.98, 1.16], lowerarm: [0.98, 1.16], thigh: [0.92, 1.12], calf: [0.92, 1.12], Head: [1, 0.9], hand: [1.1, 1.1] } } as Design['frame'];
const lean = { bones: { upperarm: [1, 1.04], lowerarm: [1, 1.04], thigh: [0.96, 1.03], calf: [0.96, 1.03], Head: [1, 0.9] } } as Design['frame'];
const huge = { bones: { ...stout!.bones, clavicle: [1.12, 1.1], upperarm: [1.04, 1.36], lowerarm: [1, 1.36], spine_03: [1, 1.12], thigh: [0.92, 1.26], calf: [0.9, 1.26], Head: [1, 0.86] } } as Design['frame'];
/** 달리는 자료는 허리를 깊이 접는다. 투구가 어깨 사이로 파묻히지 않게 등을 펴고 고개를 든다 */ const UPRIGHT: Design['habit'] = { run: [0.38, 0.12] };
export const SOLDIERS: Record<string, Design> = {
  icl_siegeWalker: { frame: huge, habit: { hunch: -0.3 }, build: dawnSiege, moves: SIEGE, tall: 8.2, muzzle: { bone: 'spine_03', at: [0.25, 1.66, 0.85] } },
  ug_lancer: { frame: huge, habit: { hunch: -0.3 }, build: duskSiege, moves: SIEGE, tall: 8.2, muzzle: { bone: 'spine_03', at: [-0.25, 1.67, 0.7] } },
  cha_wraith: { frame: { bones: { upperarm: [1.12, 0.9], lowerarm: [1.16, 0.86], thigh: [1.04, 0.86], calf: [1.06, 0.84] }, hand: 'open' }, build: wraith, moves: CLAW, tall: 7 },
  lgn_bulwarkGuard: { frame: stout, habit: UPRIGHT, build: dawnGuard, moves: MELEE, tall: 6.4 },
  v07_shockRifleman: { frame: lean, habit: UPRIGHT, build: dawnGunner, moves: RIFLE, tall: 6.1, muzzle: { bone: 'hand_r', at: [G[0], G[1], G[2] + 0.96] } },
  ug_shield: { frame: stout, habit: UPRIGHT, build: duskGuard, moves: CHOP, tall: 6.4 },
  ug_guard: { frame: lean, habit: UPRIGHT, build: duskGunner, moves: RIFLE, tall: 6.1, muzzle: { bone: 'hand_r', at: [G[0], G[1], G[2] + 0.7] } },
};
