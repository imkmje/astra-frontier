/**
 * 결정 군체(2장)와 허기 무리(4장): 5.65 외계 생물로 다시 지음 (네발짐승 모양은 ../beastArchive 에 보관).
 * 결정 군체: 검은 껍질과 어두운 자줏빛 살. 결정은 꽂힌 장식이 아니라 몸의 일부다 — 진드기는 낫의 날, 포자충은 입속, 수호충은 껍질 틈, 모태는 왕관.
 *   뿌리는 껍질처럼 검고 끝으로 갈수록 보랏빛이 돈다. 결정은 이 무리만 쓴다.
 * 허기 무리: 바깥으로 드러난 뼈와 검은 살, 속이 빈 몸에서 새는 찬 빛.
 */
import * as THREE from 'three';
import { glowMat } from '../frontierModels';
import { TAU, V, hullX, kitMat, lit, mesh, ngon } from '../shapeKit';
import { hideMat, horn } from '../beastKit';
import { alienMats, column, crest, flesh, hulk, plate, ringMaw, runner, scythe, slither, strands, trap, tripod, type AlienMats } from '../alienKit';

const hive = () => { const m = alienMats(0x2c2036, 0x54406a, 0x744a6c, 0x43283f, 0xd9cbd6, 0xc890ff, 1.5); return { ...m, tip: kitMat(new THREE.MeshStandardMaterial({ color: 0x9a68dc, emissive: 0x5a28ac, emissiveIntensity: 0.55, roughness: 0.2, flatShading: true })), acid: kitMat(glowMat(0xa6ec4c, 1.3)), gold: hideMat(0xf0bf4a, 0.3, 0.7) }; };
const hunger = () => ({ ...alienMats(0x20243a, 0x3c4562, 0x3a3f5c, 0x1a1d30, 0xc4ced8, 0x8fc8ff, 1.7), orb: kitMat(glowMat(0x6fa8e8, 0.9)) });
/** 몸에서 자란 결정: 껍질빛 밑동에서 보랏빛 끝으로 */
const shard = (g: THREE.Object3D, at: THREE.Vector3, d: THREE.Vector3, len: number, w: number, m: AlienMats) => { const n = d.clone().normalize(); scythe(g, [at.clone().addScaledVector(n, -len * 0.15), at.clone().addScaledVector(n, len * 0.45).add(V(-len * 0.04, 0, 0)), at.clone().addScaledVector(n, len)], w, m.shell, m.tip, 0.62); };

/* ───────────── 결정 군체 ───────────── */
function mite(ph: number): THREE.Group {
  const m = hive(), A = runner(ph, m, { lite: true, arm: 1.05, tail: 0.1 }); crest(A.h, A.k, m, 0.3);
  // 등에서 부챗살로 솟은 결정 다섯: 멀리서도 이 윤곽으로 알아본다
  for (let i = 0; i < 5; i++) { const t = (i - 2) * 0.42; shard(A.b, V(-0.1 - Math.abs(t) * 0.05, 0.14, t * 0.16), V(-0.45, 1, t * 1.1), 0.74 - Math.abs(t) * 0.3, 0.12, m); } return A.g;
}
function spitter(ph: number): THREE.Group {
  const m = hive(), A = column(ph, m), { h, k, br } = A, op = k.n(0.58 + 0.08 * br, 1.1, 0.75);
  for (let i = 0; i < 5; i++) { const r = new THREE.Group(); r.rotation.x = ((i + 0.5) / 5) * TAU; h.add(r); const q = new THREE.Group(); q.position.y = 0.1; q.rotation.z = op - 0.2; r.add(q);
    q.add(mesh(hullX([[ngon(6, 0.1, 0.05), -0.1], [ngon(6, 0.17, 0.05), 0.22, 1, 0.05], [ngon(4, 0.02, 0.015), 0.64, 1, -0.05]]), i % 2 ? m.shell : m.rim)); for (const x of [0.12, 0.27, 0.41]) q.add(mesh(new THREE.ConeGeometry(0.035, 0.15, 4).rotateZ(Math.PI + 0.4), m.tip, x, -0.04, 0)); }
  h.add(lit(new THREE.IcosahedronGeometry(k.n(0.14 + 0.01 * br, 0.24, 0.07), 1), m.acid, 0.12, 0, 0));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) A.b.add(lit(new THREE.SphereGeometry(1, 6, 4).scale(0.03, 0.075, 0.03), m.acid, 0.19 - i * 0.01, -0.22 + i * 0.19, s * (0.18 - i * 0.02)));
  return A.g;
}
function carapace(ph: number): THREE.Group {
  const m = hive(), A = hulk(ph, m), { b, h, k, br } = A;
  // 두건 껍질 셋. 판과 판 사이 갈라진 틈으로 결정이 밀고 나온다
  for (const [x, y, sx, sy, sz, r] of [[-0.62, 0.16, 0.56, 0.4, 0.56, 0.28], [-0.12, 0.22, 0.58, 0.5, 0.68, 0.06], [0.38, 0.18, 0.56, 0.52, 0.62, -0.26]] as const) plate(b, x, y, 0, sx, sy, sz, r, m.shell, m.rim);
  for (const [x, y] of [[-0.86, 0.38], [-0.36, 0.56], [0.12, 0.6]] as const) for (const z of [-0.34, -0.12, 0.12, 0.34]) shard(b, V(x, y - z * z * 1.3, z), V(-0.8, 1, z * 2), 0.42 - Math.abs(z) * 0.4, 0.1, m);
  const op = k.n(0.09 + 0.02 * br, 0.24, 0.05); h.add(mesh(new THREE.IcosahedronGeometry(0.28, 1).scale(0.8, 1, 1), m.dark)); h.add(lit(new THREE.SphereGeometry(1, 8, 6).scale(0.1, 0.25, op), m.glow, 0.18, -0.04, 0));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) h.add(mesh(new THREE.ConeGeometry(0.035, 0.2, 4).rotateX(-s * Math.PI / 2).rotateY(-s * 0.5), m.blade, 0.24, 0.14 - i * 0.12, s * (op + 0.07)));
  strands(h, [V(0, -0.2, -0.22), V(0.06, -0.24, -0.07), V(0.06, -0.24, 0.08), V(0, -0.2, 0.23)], 0.5, 0.055, m.flesh, A.a, br); return A.g;
}
/** 그림자 날개: 목도 다리도 없는 가오리 몸. 앞뒤 두 쌍의 날개, 날개깃은 결정날 */
function wraith(): THREE.Group {
  const m = hive(), g = new THREE.Group(), skin = kitMat(new THREE.MeshStandardMaterial({ color: 0x5a3560, roughness: 0.6, side: THREE.DoubleSide, flatShading: true }));
  flesh(g, [V(1.7, 0.05, 0), V(0.9, 0.18, 0), V(-0.2, 0.15, 0), V(-1.4, 0, 0)], [0.12, 0.5, 0.55, 0.12], m.flesh, 8); plate(g, 0.75, 0.3, 0, 0.95, 0.42, 0.6, -0.1, m.shell, m.rim); plate(g, -0.35, 0.3, 0, 0.7, 0.36, 0.5, 0.08, m.shell, m.rim);
  g.add(lit(new THREE.BoxGeometry(0.5, 0.05, 0.62), m.glow, 1.45, -0.02, 0)); trap(g, 1.35, 0.3, 1.0, 0.34, m, 0);
  for (const s of [-1, 1]) for (const [x0, xe, zz, y, w] of [[0.7, -0.1, 5.2, 0.75, 1.5], [-0.6, -2.1, 3.0, -0.25, 1.0]] as const) {
    const r = V(x0, 0.2, s * 0.35), e = V(x0 + 0.35, y, s * zz * 0.5), t = V(xe, y * 0.4, s * zz), P: number[] = []; const lead = new THREE.CatmullRomCurve3([r, e, t]), n = 5;
    for (let i = 0; i < n; i++) { const a = lead.getPoint(i / n), c = lead.getPoint((i + 1) / n), back = (u: number, p: THREE.Vector3) => p.clone().add(V(-w * (1 - u * u * 0.85), -0.12, 0)), a2 = back(i / n, a), c2 = back((i + 1) / n, c), mid = a2.clone().lerp(c2, 0.5).add(V(0.22, 0.03, 0)); for (const v of [a, c, mid, a, mid, a2, c, c2, mid]) P.push(v.x, v.y, v.z); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.computeVertexNormals(); g.add(mesh(G, skin)); scythe(g, [r, e, t], 0.2, m.shell, m.tip, 0.5); scythe(g, [e, e.clone().add(V(0.45, 0.1, s * 0.25)), e.clone().add(V(0.8, -0.2, s * 0.4))], 0.13, m.shell, m.tip); }
  for (const z of [-0.5, 0, 0.5]) flesh(g, [V(-1.2, 0, z * 0.3), V(-2.2, 0.12, z), V(-3.3 + Math.abs(z) * 1.2, 0.45, z * 1.5)], [0.13, 0.07, 0.005], m.dark, 5); return g;
}
function hiveMother(ph: number): THREE.Group {
  const m = hive(), A = tripod(ph, m), { b, h, k } = A;
  // 껍질 꽃받침이 그대로 자라 결정 왕관이 된다
  for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU + 0.52; plate(b, Math.cos(t) * 0.42, 0.22, Math.sin(t) * 0.42, 0.44, 0.36, 0.44, -0.75, m.shell, m.rim, -t); b.add(lit(new THREE.SphereGeometry(1, 6, 4).scale(0.06, 0.15, 0.06), m.glow, Math.cos(t) * 0.74, -0.26, Math.sin(t) * 0.74)); }
  for (let i = 0; i < 9; i++) { const t = (i / 9) * TAU, c = Math.cos(t), s = Math.sin(t), l = i % 2 ? 1.0 : 1.5; scythe(b, [V(c * 0.42, 0.34, s * 0.42), V(c * 0.72, 0.42 + l * 0.5, s * 0.72), V(c * 0.42, 0.45 + l, s * 0.42)], 0.2, m.shell, m.tip, 0.6); } shard(b, V(0, 0.5, 0), V(0, 1, 0), 1.9, 0.27, m);
  ringMaw(h, -0.06, 0, k.n(0.25 + 0.01 * A.br, 0.4, 0.19), m, 9); strands(b, Array.from({ length: 6 }, (_, i) => V(Math.cos(i * 1.05) * 0.42, -0.42, Math.sin(i * 1.05) * 0.42)), 0.75, 0.08, m.flesh, A.a, A.br); return A.g;
}
function festKing(ph: number): THREE.Group {
  const m = hive(), A = runner(ph, m, { bulk: 1.75, arm: 1.3, tail: 0.7, y: 0.6 }), { b, h, k } = A; h.scale.setScalar(1.4); crest(h, k, m, 0.42, 0.19, 0.42);
  // 투구머리 위에 떠 있는 금빛 왕관과, 껍질에 늘어뜨린 금줄
  const C = new THREE.Group(); C.position.set(-0.08, 0.24 + 0.015 * A.br, 0); C.rotation.z = 0.14; h.add(C); C.add(mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.09, 10, 1), m.gold)); C.add(mesh(new THREE.TorusGeometry(0.19, 0.022, 5, 12).rotateX(Math.PI / 2), m.gold, 0, 0.05, 0));
  for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; C.add(mesh(new THREE.ConeGeometry(0.05, 0.2, 4), m.gold, Math.cos(t) * 0.17, 0.14, Math.sin(t) * 0.17)); C.add(lit(new THREE.OctahedronGeometry(0.034, 0), m.glow, Math.cos(t) * 0.18, 0.27, Math.sin(t) * 0.18)); }
  for (const [x, w] of [[-0.34, 0.27], [-0.06, 0.36]] as const) { plate(b, x, 0.12, 0, 0.3, 0.32, w, 0.12, m.shell, m.gold); for (const z of [-0.2, 0, 0.2]) shard(b, V(x - 0.1, 0.36 - Math.abs(z) * 0.4, z), V(-0.6, 1, z * 2.6), 0.5 - Math.abs(z), 0.09, m); }
  return A.g;
}

/* ───────────── 허기 무리 ───────────── */
type H = ReturnType<typeof hunger>;
/** 새장: 등뼈에서 솟아 빛 구슬을 감싸 쥔 갈비 */
function cage(b: THREE.Object3D, m: H, x: number, y: number, R: number, n: number, br: number): void {
  for (const [i, j, l, r] of [[0.32, 0.36, 0, 0.42], [-0.32, 0.4, 0.26, 0.38], [-0.28, 0.36, -0.3, 0.37], [0, 0.78, 0, 0.33]] as const) { b.add(lit(new THREE.IcosahedronGeometry(R * r * 0.62 * (1 + 0.05 * br), 1), m.glow, x + i * R, y + j * R, l * R)); b.add(mesh(new THREE.IcosahedronGeometry(R * r, 0), m.orb, x + i * R, y + j * R, l * R)); }
  for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * TAU, c = Math.cos(t), s = Math.sin(t); scythe(b, [V(x + c * R * 0.72, y - 0.12 * R, s * R * 0.72), V(x + c * R * 1.12, y + 0.55 * R, s * R * 1.12), V(x + c * R * 0.62, y + 1.25 * R, s * R * 0.62), V(x + c * R * 0.12, y + 1.42 * R, s * R * 0.12)], R * 0.13, m.blade, m.blade, 0.7); }
}
const ribs = (b: THREE.Object3D, m: AlienMats, xs: number[], w: number, y: number, r: number) => { for (const x of xs) for (const s of [-1, 1]) horn(b, [V(x, y + w * 0.8, s * w * 0.25), V(x + r, y + w * 0.3, s * w), V(x + r * 2, y - w * 0.4, s * w * 0.85), V(x + r * 3, y - w * 0.7, s * w * 0.3)], r, m.blade, 4); };
function leech(ph: number): THREE.Group {
  const m = hunger(), A = slither(ph, m, { rear: 0.86, len: 1.05 }); ringMaw(A.h, 0.08, 0, A.k.n(0.15, 0.24, 0.12), m, 6);
  for (let i = 1; i < 5; i++) { const p = A.c[i], r = 0.3 - i * 0.02; for (const s of [-1, 1]) scythe(A.g, [V(p.x - 0.04, p.y + (i > 2 ? 0.12 : 0.02), p.z + s * 0.08), V(p.x - 0.16, p.y + 0.1, p.z + s * r), V(p.x + 0.02, p.y - (i > 2 ? 0.02 : 0.1), p.z + s * (r + 0.06))], 0.045, m.blade); } return A.g;
}
/** 아가리 포식자: 몸통 앞절반이 통째로 턱이다 */
function gaper(ph: number): THREE.Group {
  const m = hunger(), A = runner(ph, m, { bulk: 1.35, arm: 0.95, tail: 1.1, y: 0.6 }), { h, b, k, br } = A, op = k.n(0.3 + 0.04 * br, 1.0, 0.02);
  h.add(lit(new THREE.SphereGeometry(1, 8, 6).scale(0.2, 0.16, 0.13), m.glow, 0.02, 0, 0));
  for (const s of [-1, 1]) { const j = new THREE.Group(); j.position.set(-0.1, 0.02, s * 0.08); j.rotation.y = -s * op; h.add(j); j.add(mesh(hullX([[ngon(6, 0.05, 0.16), -0.12], [ngon(6, 0.07, 0.27), 0.26, 1, 0.04], [ngon(6, 0.03, 0.06), 0.88, 1, 0.02]]), m.shell, 0, 0, s * 0.1)); for (let i = 0; i < 5; i++) for (const y of [-1, 1]) j.add(mesh(new THREE.ConeGeometry(0.026, 0.24, 4).rotateX(-s * Math.PI / 2 + y * 0.3), m.blade, 0.14 + i * 0.14, y * (0.17 - i * 0.026), 0)); }
  ribs(b, m, [0.1, -0.08, -0.26], 0.34, 0.02, 0.03); for (let i = 0; i < 5; i++) scythe(b, [V(0.2 - i * 0.16, 0.2, 0), V(0.06 - i * 0.16, 0.42 - i * 0.03, 0), V(-0.16 - i * 0.16, 0.54 - i * 0.05, 0)], 0.06, m.shell, m.blade); return A.g;
}
/** 흡열 촉수: 한쪽이 끊어진 뼈 고리가 찬 빛을 품고 떠다닌다. 고리에서 촉수가 늘어진다 */
function siphon(ph: number): THREE.Group {
  const m = hunger(), g = new THREE.Group(), a = ph >= 0 && ph < 1 ? ph * TAU : 0, b = new THREE.Group(); b.position.y = 1.6 + 0.06 * Math.sin(a); b.rotation.set(0.15 * Math.sin(a), 0, -0.25); g.add(b);
  b.add(lit(new THREE.IcosahedronGeometry(0.3 + 0.03 * Math.sin(a), 1), m.glow)); flesh(b, [V(0, 0.5, 0), V(0.1, 0.2, 0), V(-0.05, -0.4, 0)], [0.02, 0.15, 0.02], m.dark, 6);
  const P = Array.from({ length: 9 }, (_, i) => { const t = 0.5 + (i / 8) * 5.2; return V(Math.cos(t) * 0.78, Math.sin(t) * 0.14, Math.sin(t) * 0.78); }); flesh(b, P, [0.02, 0.13, 0.2, 0.22, 0.23, 0.22, 0.2, 0.13, 0.02], m.shell, 6, 2);
  for (let i = 1; i < 8; i++) { const p = P[i], o = p.clone().normalize(); scythe(b, [p, p.clone().addScaledVector(o, 0.2).add(V(0, 0.3, 0)), p.clone().addScaledVector(o, -0.1).add(V(0, 0.68, 0))], 0.09, m.blade); }
  strands(b, P.filter((_, i) => i > 0 && i < 8), 1.15, 0.09, m.flesh, a, 0); return g;
}
function brood(ph: number): THREE.Group {
  const m = hunger(), A = hulk(ph, m, { arm: 'club', y: 0.98 }); cage(A.b, m, -0.2, 0.42, 0.66, 7, A.br); ringMaw(A.h, 0.08, 0, A.k.n(0.2, 0.32, 0.15), m, 8); plate(A.b, 0.62, 0.22, 0, 0.36, 0.34, 0.42, -0.3, m.shell, m.rim); return A.g;
}
function abyss(ph: number): THREE.Group {
  const m = hunger(), A = tripod(ph, m, { spike: 1.3 }), { b, h, br } = A; cage(b, m, 0, 0.4, 0.78, 9, br); ringMaw(h, -0.04, -0.06, A.k.n(0.28, 0.44, 0.2), m, 10);
  // 산호처럼 갈라진 뿔이 입 둘레에서 앞으로 뻗는다
  for (const s of [-1, 1]) for (const [y, l] of [[0.2, 1.1], [-0.12, 0.85]] as const) { const p = [V(-0.2, y, s * 0.4), V(0.3, y + 0.24, s * (0.62 + l * 0.2)), V(0.42 + l * 0.5, y + 0.12, s * (0.6 + l * 0.12))]; flesh(h, p, [0.13, 0.08, 0.01], m.blade, 6); flesh(h, [p[1], p[1].clone().add(V(0.1, 0.34, s * 0.12)), p[1].clone().add(V(0.36, 0.56, s * 0.1))], [0.07, 0.045, 0.005], m.blade, 5); }
  strands(b, Array.from({ length: 8 }, (_, i) => V(Math.cos(i * 0.785) * 0.55, -0.36, Math.sin(i * 0.785) * 0.55)), 1.0, 0.1, m.flesh, A.a, br); return A.g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = {
  en_mite: mite, en_spitter: spitter, en_carapace: carapace, en_wraith: () => wraith(), en_hiveMother: hiveMother, en_festKing: festKing,
  en_leech: leech, en_maw: gaper, en_siphon: siphon, en_brood: brood, en_abyss: abyss,
};
