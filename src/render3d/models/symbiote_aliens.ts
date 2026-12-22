/**
 * 아르케·셀린·베스파 병력: 5.65 외계 생물로 다시 지음 (네발짐승 모양은 ../beastArchive 에 보관).
 * 아르케 — 올리브빛 살, 이끼빛 껍질, 엄니와 산. 셀린 — 보랏빛 살, 포자 굴뚝과 창백한 칼날. 베스파 — 포도주빛 살, 독침과 빛나는 주머니.
 */
import * as THREE from 'three';
import { TAU, V, lit, mesh } from '../shapeKit';
import { alienMats, column, crest, flesh, hulk, plate, ringMaw, runner, scythe, strands, trap, tripod, vent, type AlienMats } from '../alienKit';

const arche = () => alienMats(0x333d26, 0x5c6a38, 0x7f7746, 0x4f4a2c, 0xe6dcb0, 0xc6f04a, 1.3);
const selin = () => alienMats(0x382a4e, 0x6a5688, 0x7c6790, 0x4d3f60, 0xe8dcec, 0xd08cff, 1.5);
const vespa = () => alienMats(0x26121c, 0x5a2a40, 0x773a50, 0x451e2e, 0xf0d8dc, 0xff78bc, 1.5);
const drop = (g: THREE.Object3D, x: number, y: number, z: number, r: number, m: AlienMats, sy = 1) => { const o = lit(new THREE.IcosahedronGeometry(1, 1).scale(r, r * sy, r), m.glow, x, y, z); g.add(o); };

/* ───────────── 아르케 ───────────── */
function swarmling(ph: number): THREE.Group {
  const m = arche(), A = runner(ph, m, { lite: true, arm: 0.8, bulk: 1.15, tail: 0.6 }), { h, k } = A; crest(h, k, m, 0, 0.18, 0);
  for (const s of [-1, 1]) scythe(h, [V(0.0, -0.05, s * 0.13), V(0.3, -0.1, s * 0.26), V(0.44, 0.16, s * 0.2)], 0.055, m.blade); drop(h, 0.16, -0.09, 0, k.n(0.05, 0.09, 0.03), m);
  for (let i = 0; i < 2; i++) plate(A.b, 0.06 - i * 0.24, 0.12, 0, 0.17, 0.17, 0.2 - i * 0.04, 0.2, m.shell); return A.g;
}
/** 산성 뿔벌레: 머리가 있어야 할 자리에 활처럼 휜 엄니 두 쌍, 그 사이에 떠 있는 산 방울 */
function hornbug(ph: number): THREE.Group {
  const m = arche(), A = column(ph, m, { tall: 0.8, fat: 1.05, tail: 0.8 }), { h, k, br } = A; drop(h, 0.42, 0.06, 0, k.n(0.15 + 0.012 * br, 0.29, 0.06), m);
  for (const s of [-1, 1]) { scythe(h, [V(-0.12, 0.02, s * 0.1), V(0.16, 0.42, s * 0.36), V(0.62, 0.5, s * 0.22), V(0.86, 0.26, s * 0.06)], 0.13, m.blade, m.blade, 0.55); scythe(h, [V(-0.1, -0.06, s * 0.1), V(0.2, -0.28, s * 0.32), V(0.58, -0.3, s * 0.2), V(0.76, -0.1, s * 0.05)], 0.1, m.blade, m.blade, 0.55); }
  plate(h, -0.1, 0.06, 0, 0.22, 0.2, 0.24, -0.1, m.shell, m.rim); for (let i = 0; i < 3; i++) vent(A.b, V(-0.2 - i * 0.03, 0.22 - i * 0.22, 0), V(-1, 0.5, 0), 0.2, 0.05, m); return A.g;
}
/** 운반수: 뭉툭한 기둥 다리로 걷는 살아 있는 그릇. 오목한 등에 새끼 넷이 웅크리고 있다 */
function carrier(ph: number): THREE.Group {
  const m = arche(), A = hulk(ph, m, { arm: 'club', y: 0.95, wide: 1.1, elbow: 0.75 }), { b, h, a, br } = A;
  const P = Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * TAU; return V(-0.2 + Math.cos(t) * 0.74, 0.46 + 0.05 * Math.cos(t * 3), Math.sin(t) * 0.6); }); flesh(b, P, Array.from({ length: 13 }, () => 0.15), m.rim, 6, 1); b.add(mesh(new THREE.CylinderGeometry(0.68, 0.5, 0.1, 12).scale(1.05, 1, 0.85), m.dark, -0.2, 0.42, 0));
  for (let i = 0; i < 8; i++) { const t = ((i + 0.5) / 8) * TAU, c = Math.cos(t), s = Math.sin(t); scythe(b, [V(-0.2 + c * 0.74, 0.44, s * 0.6), V(-0.2 + c * 0.98, 0.7, s * 0.82), V(-0.2 + c * 0.82, 1.02, s * 0.68)], 0.1, m.shell, m.blade, 0.6); }
  [[0.12, 0.2], [0.08, -0.22], [-0.44, 0.22], [-0.48, -0.16]].forEach(([x, z], i) => { const p = new THREE.Group(); p.position.set(x, 0.58 + 0.04 * Math.sin(a * 2 + i * 1.6) + 0.02 * br, z); p.rotation.set(0, [-0.4, 0.5, -1.0, 0.9][i], 0.25); b.add(p); flesh(p, [V(-0.18, -0.02, 0), V(-0.04, 0.12, 0), V(0.1, 0.16, 0)], [0.05, 0.13, 0.05], m.flesh, 6, 1); plate(p, 0.12, 0.16, 0, 0.16, 0.12, 0.12, -0.15, m.shell); p.add(lit(new THREE.BoxGeometry(0.14, 0.025, 0.17), m.glow, 0.18, 0.13, 0)); });
  plate(h, -0.12, 0.12, 0, 0.36, 0.34, 0.4, -0.3, m.shell, m.rim); ringMaw(h, 0.12, -0.08, A.k.n(0.14, 0.22, 0.11), m, 6); return A.g;
}
function mother(ph: number): THREE.Group {
  const m = arche(), A = hulk(ph, m, { wide: 1.1, elbow: 1.1 }), { b, h, k, br, a } = A;
  for (const [x, y, sx, sz, r] of [[-0.66, 0.16, 0.5, 0.54, 0.3], [-0.16, 0.24, 0.52, 0.68, 0.08], [0.36, 0.2, 0.5, 0.6, -0.24]] as const) plate(b, x, y, 0, sx, 0.46, sz, r, m.shell, m.rim);
  // 등에서 산을 뿜는 굴뚝 여섯, 입 둘레의 엄니 세 쌍
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) vent(b, V(0.12 - i * 0.42, 0.5 - i * 0.07, s * 0.3), V(-0.6, 1, s * 0.55), 0.55 - i * 0.06, 0.11 + 0.006 * br, m);
  ringMaw(h, 0.06, -0.06, k.n(0.2, 0.34, 0.15), m, 9); for (const s of [-1, 1]) for (const [y, l] of [[0.18, 0.8], [-0.06, 1.05], [-0.28, 0.75]] as const) scythe(h, [V(-0.1, y, s * 0.3), V(0.3, y - 0.08, s * (0.42 + l * 0.18)), V(0.3 + l * 0.5, y + 0.2, s * 0.3)], 0.12 * l, m.blade, m.blade, 0.7);
  strands(b, [V(0.2, -0.36, -0.2), V(0, -0.42, 0.14), V(-0.3, -0.42, -0.1), V(-0.55, -0.36, 0.16)], 0.36, 0.09, m.dark, a, br); return A.g;
}

/* ───────────── 셀린 ───────────── */
function broodling(ph: number): THREE.Group {
  const m = selin(), A = runner(ph, m, { lite: true, arm: 0.85, bulk: 0.9, tail: 1.2 }); crest(A.h, A.k, m, 0, 0.15, 0.3); scythe(A.h, [V(0.1, 0.1, 0), V(-0.2, 0.36, 0), V(-0.55, 0.4, 0)], 0.09, m.shell, m.blade); drop(A.b, -0.1, 0.17, 0, 0.06, m); return A.g;
}
/** 추적충: 짚는 낫 말고도 어깨 위에 칼날 두 쌍을 접고 달린다. 덮칠 때 모두 앞으로 펴진다 */
function stalker(ph: number): THREE.Group {
  const m = selin(), A = runner(ph, m, { arm: 1.1, tail: 1.5, bulk: 0.95 }), { b, h, k, br } = A; crest(h, k, m, 0.5, 0.16, 0.42);
  for (const s of [-1, 1]) for (const [x, l, z] of [[0.18, 1, 0.1], [-0.08, 0.8, 0.12]] as const) { const o = new THREE.Group(); o.position.set(x, 0.14, s * z); o.rotation.set(s * 0.35, 0, k.n(0.1 + br * 0.05, 0.5, -1.35)); b.add(o); flesh(o, [V(0, 0, 0), V(-0.04, 0.16 * l, 0), V(-0.14, 0.32 * l, 0)], [0.07, 0.05, 0.04], m.flesh, 5, 1); scythe(o, [V(-0.1, 0.3 * l, 0), V(-0.42 * l, 0.56 * l, 0), V(-0.95 * l, 0.5 * l, 0)], 0.09, m.shell, m.blade); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(lit(new THREE.SphereGeometry(1, 6, 4).scale(0.05, 0.02, 0.02), m.glow, 0.16 - i * 0.15, 0.04, s * 0.185)); return A.g;
}
/** 산성 분사충: 나팔처럼 벌어진 주둥이. 뿜기 앞서 목의 주머니가 부푼다 */
function spitter(ph: number): THREE.Group {
  const m = selin(), acid = { ...m, glow: alienMats(0, 0, 0, 0, 0, 0xb0e85a, 1.2).glow }, A = column(ph, m, { tall: 1.05, fat: 0.82, tail: 1.2, plates: 4 }), { h, k, br } = A, R = k.n(0.24 + 0.015 * br, 0.36, 0.2);
  const prof = [[0.06, -0.12], [0.1, 0.1], [0.14, 0.28], [R, 0.46], [R * 1.12, 0.5], [R * 0.86, 0.44], [0.08, 0.24]].map(([x, y]) => new THREE.Vector2(x, y)); h.add(mesh(new THREE.LatheGeometry(prof, 9).rotateZ(-Math.PI / 2), m.shell)); drop(h, 0.3, 0, 0, k.n(0.11, 0.18, 0.07), acid);
  for (let i = 0; i < 7; i++) { const t = (i / 7) * TAU, c = Math.cos(t), s = Math.sin(t); scythe(h, [V(0.38, c * R * 0.95, s * R * 0.95), V(0.54, c * R * 1.35, s * R * 1.35), V(0.76, c * R * 1.25, s * R * 1.25)], 0.055, m.rim, m.blade, 0.6); }
  for (const s of [-1, 1]) { const p = A.c[2]; A.g.add(mesh(new THREE.IcosahedronGeometry(k.n(0.13, 0.2, 0.1), 1), m.rim, p.x + 0.06, p.y - 0.06, s * 0.15)); drop(A.g, p.x + 0.12, p.y - 0.06, s * k.n(0.22, 0.29, 0.19), 0.06, acid); } return A.g;
}
/** 포자낭: 머리 없는 세 다리 화로. 몸 위로 굴뚝이 빽빽하고 빛 포자가 샌다 */
function sporeStack(ph: number): THREE.Group {
  const m = selin(), A = tripod(ph, m, { y: 1.15, span: 1.05, slim: 0.85, body: 0.72, spike: 0 }), { b, br, a } = A;
  for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU, c = Math.cos(t), s = Math.sin(t); vent(b, V(c * 0.36, 0.36, s * 0.36), V(c * 0.55, 1, s * 0.55), i % 2 ? 0.5 : 0.75, 0.14 + 0.012 * Math.sin(a + i) + 0.01 * br, m); plate(b, c * 0.5, -0.02, s * 0.5, 0.32, 0.3, 0.32, -0.95, m.shell, m.rim, -t); }
  vent(b, V(0, 0.4, 0), V(-0.05, 1, 0), 1.05, 0.22 + 0.015 * br, m); strands(b, Array.from({ length: 5 }, (_, i) => V(Math.cos(i * 1.26) * 0.4, -0.36, Math.sin(i * 1.26) * 0.4)), 0.42, 0.07, m.flesh, a, br); return A.g;
}
function behemoth(ph: number): THREE.Group {
  const m = selin(), A = hulk(ph, m, { wide: 1.05, elbow: 1.15 }), { b, h, k } = A;
  for (let i = 0; i < 5; i++) plate(b, 0.5 - i * 0.3, 0.2 - i * 0.045, 0, 0.44, 0.52 - i * 0.04, [0.6, 0.68, 0.66, 0.56, 0.44][i], -0.42 + i * 0.16, m.shell, m.rim);
  // 얼굴을 덮은 방패뿔: 세 갈래로 앞을 겨눈다
  scythe(h, [V(-0.3, 0.42, 0), V(0.2, 0.62, 0), V(0.8, 0.42, 0)], 0.17, m.shell, m.blade, 0.7); for (const s of [-1, 1]) { scythe(h, [V(-0.2, 0.14, s * 0.32), V(0.26, 0.2, s * 0.56), V(0.74, 0.0, s * 0.42)], 0.15, m.shell, m.blade, 0.7); h.add(lit(new THREE.BoxGeometry(0.03, 0.05, 0.18), m.glow, 0.18, 0.06, s * 0.13)); }
  h.add(mesh(new THREE.IcosahedronGeometry(0.28, 1).scale(0.8, 0.9, 1), m.dark)); trap(h, 0.05, k.n(0.1, 0.6, 0), 0.5, 0.3, m, 2); return A.g;
}

/* ───────────── 베스파 ───────────── */
/** 휘어 올라 앞을 겨누는 독침 꼬리 */
function sting(b: THREE.Object3D, at: THREE.Vector3, L: number, c: number, r: number, m: AlienMats): void {
  const p = [at, at.clone().add(V(-0.5 * L, 0.28 * L, 0)), at.clone().add(V((-0.56 + c * 0.35) * L, 0.92 * L, 0)), at.clone().add(V((-0.08 + c * 0.85) * L, (1.2 - Math.abs(c) * 0.3) * L, 0)), at.clone().add(V((0.26 + c) * L, (1.0 - c * 0.35) * L, 0))]; flesh(b, p, [r * 1.3, r * 1.1, r * 0.85, r * 0.7, r * 1.15], m.flesh, 7);
  const e = p[4], d = V(0.8 + c * 0.2, -0.4 - c * 0.5, 0).normalize(); plate(b, e.x, e.y, 0, r * 2, r * 1.5, r * 1.6, Math.atan2(d.y, d.x), m.shell); scythe(b, [e, e.clone().addScaledVector(d, 0.26 * L).add(V(0.02, 0.03, 0)), e.clone().addScaledVector(d, 0.56 * L)], r * 0.8, m.glow, m.glow, 0.7);
}
function larva(ph: number): THREE.Group {
  const m = vespa(), A = runner(ph, m, { lite: true, arm: 0.7, bulk: 1.05, tail: 0.1 }); trap(A.h, -0.04, A.k.n(0.22, 0.95, 0.02), 0.42, 0.22, m, 2); drop(A.h, 0.02, 0, 0, 0.08, m); plate(A.b, 0.12, 0.1, 0, 0.24, 0.18, 0.22, 0, m.shell); plate(A.b, -0.18, 0.12, 0, 0.18, 0.16, 0.18, 0.2, m.shell);
  scythe(A.b, [V(-0.5, 0.16, 0), V(-0.72, 0.4, 0), V(-0.56, 0.68, 0)], 0.07, m.flesh, m.glow, 0.7); return A.g;
}
function stinger(ph: number): THREE.Group {
  const m = vespa(), A = runner(ph, m, { arm: 0.75, bulk: 1.25, tail: 0.05, y: 0.6 }), { b, h, k, br, a } = A; sting(b, V(-0.42, 0.12, 0), 1.0, k.n(0.05 * Math.sin(a) + 0.05 * br, -0.35, 0.62), 0.11, m);
  h.add(lit(new THREE.BoxGeometry(0.05, 0.035, 0.24), m.glow, 0.13, 0.02, 0)); plate(h, -0.14, 0.02, 0, 0.26, 0.2, 0.24, -0.1, m.shell, m.rim); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) scythe(h, [V(-0.12, 0.06, s * 0.12), V(-0.3 - i * 0.04, 0.24 - i * 0.12, s * (0.3 + i * 0.05)), V(-0.62, 0.34 - i * 0.2, s * (0.4 + i * 0.07))], 0.05, m.shell, m.blade); return A.g;
}
function host(ph: number): THREE.Group {
  const m = vespa(), A = hulk(ph, m, { arm: 'club', y: 1.02 }), { b, h, k, br, a } = A;
  // 등뼈 껍질 아래 양옆으로 불룩한 주머니: 얇은 막 속에서 유충의 빛이 꿈틀거린다
  for (let i = 0; i < 4; i++) { plate(b, 0.42 - i * 0.36, 0.34 - i * 0.05, 0, 0.32, 0.34, 0.34, 0.06 + i * 0.06, m.shell, m.rim); scythe(b, [V(0.32 - i * 0.36, 0.62 - i * 0.05, 0), V(0.16 - i * 0.36, 0.86 - i * 0.05, 0), V(-0.1 - i * 0.36, 0.98 - i * 0.07, 0)], 0.09, m.shell, m.blade); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = 0.24 - i * 0.42, p = 1 + 0.06 * Math.sin(a * 2 + i * 2) + 0.05 * br, z = s * [0.48, 0.52, 0.42][i]; drop(b, x, 0.2, z, 0.2 * p, m, 1.15); for (const q of [-1, 1]) scythe(b, [V(x + q * 0.19, 0.44, z * 0.7), V(x + q * 0.2, 0.2, z * 1.48), V(x + q * 0.1, -0.1, z * 1.05)], 0.055, m.rim, m.rim, 0.8); }
  trap(h, -0.04, k.n(0.18, 0.85, 0.02), 0.72, 0.42, m, 3); drop(h, 0.0, 0, 0, 0.15, m); plate(h, -0.16, 0.16, 0, 0.32, 0.26, 0.34, -0.25, m.shell, m.rim); return A.g;
}
/** 기생 여왕: 높이 선 기둥 몸, 뒤로 펼친 침 부채와 늘어진 살 장막 */
function queen(ph: number): THREE.Group {
  const m = vespa(), A = column(ph, m, { tall: 1.55, fat: 1.05, tail: 1.5, plates: 7, lean: 1.1 }), { h, b, k, br, a, c } = A; crest(h, k, m, 0, 0.2, 0.5); drop(h, 0.16, -0.1, 0, k.n(0.07, 0.17, 0.04), m);
  for (let i = 0; i < 9; i++) { const t = (i / 8 - 0.5) * 2.7, l = 0.95 - Math.abs(t) * 0.2, cs = Math.cos(t), s = Math.sin(t); scythe(h, [V(-0.12, cs * 0.14, s * 0.14), V(-0.4, cs * (0.2 + l * 0.5), s * (0.2 + l * 0.5)), V(-0.34, cs * (0.2 + l), s * (0.2 + l))], 0.07, m.shell, i % 2 ? m.blade : m.glow, 0.6); }
  const p = c[2].clone().sub(b.position); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const w = 0.05 * Math.sin(a + i) + 0.03 * br; flesh(b, [V(p.x - 0.06 - i * 0.03, p.y - 0.04 - i * 0.16, s * 0.14), V(p.x - 0.24 - i * 0.05, p.y - 0.1 - i * 0.2, s * (0.52 + w)), V(p.x - 0.42 - i * 0.06, p.y - 0.62 - i * 0.18, s * (0.6 + w)), V(p.x - 0.62 - i * 0.05, p.y - 1.1 - i * 0.14, s * (0.44 - w))], [0.07, 0.12, 0.1, 0.005], i % 2 ? m.rim : m.flesh, 5); }
  for (let i = 0; i < 4; i++) drop(b, 0.26 - i * 0.02, -0.26 + i * 0.2, 0, 0.075 - i * 0.008, m); return A.g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  arc_swarmling: swarmling, arc_spawnling: swarmling, arc_hornbug: hornbug, arc_carrier: carrier, arc_mother: mother,
  sel_stalker: stalker, sel_spitter: spitter, sel_broodmother: sporeStack, sel_behemoth: behemoth, sel_broodling: broodling,
  ves_larva: larva, ves_stinger: stinger, ves_host: host, ves_queen: queen,
};
