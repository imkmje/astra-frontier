/**
 * 플루비아 부대 (물결족, 7.0). 앞이 +x, 위가 +y. 맑은 물로 된 몸이 그릇을 몸통으로 삼는다.
 *  - pl_cup 잔          : 금 간 도자기 잔이 몸통. 접시를 방패로 들고, 물의 팔을 채찍처럼 뻗는다.
 *  - pl_jar 물동이       : 질그릇을 머리 위로 들어 앞으로 기울여 물덩이를 던진다.
 *  - pl_gate 수문        : 두 도자기 기둥이 번갈아 걷는다. 사이의 물 벽이 앞으로 밀려 나간다.
 *  - pl_cupBig 큰 잔     : 잔 셋을 가슴과 두 어깨에 두른 큰 물의 몸. 두 팔로 휩쓴다.
 *  - pl_jarBig 큰 물동이  : 항아리 셋을 등과 어깨에 인 큰 몸. 머리 위로 모은 큰 물덩이를 던진다.
 *  - pl_sea 하나의 바다   : 밀려오는 파도 위로 솟은 거인. 깨진 도자기 조각이 어깨를 돈다.
 * 자세가 바뀌어도 부품·꼭짓점 수는 늘 같다.
 */
import * as THREE from 'three';
import { TAU, V, joint, lit, mesh, step, tube } from '../shapeKit';
import { strikeOf } from '../strike';
import { bead, cup, drop, hoop, jar, lathe, shard, stream, waterMats, type WaterMats } from '../waterKit';

/** 물 다리 둘: 발에는 작은 굽그릇 */
function legs(g: THREE.Group, B: THREE.Group, m: WaterMats, ph: number, k: number, stride: number, lift: number, duty: number, hipY: number): void {
  const walk = ph >= 0 && ph < 1;
  for (const s of [-1, 1]) {
    const [dx, up] = step(ph, s > 0 ? 0 : 0.5, stride, lift, duty), ft = V(walk ? dx : s * 0.07 * k, up + 0.1 * k, s * 0.15 * k), hip = B.localToWorld(V(0, hipY, s * 0.1 * k)), kn = joint(hip, ft, 0.28 * k, 0.28 * k, V(1, 0, s * 0.15));
    stream(g, m, hip, kn, ft, 0.085 * k, 0.07 * k); const o = mesh(lathe([[0.13 * k, 0], [0.145 * k, 0.03 * k], [0.1 * k, 0.1 * k], [0.085 * k, 0.1 * k]], 12), m.glaze, ft.x + 0.02 * k, up, ft.z); o.rotation.z = walk ? -up * 0.9 : 0; g.add(o); g.add(mesh(hoop(0.14 * k, 0.014 * k, 14, 5), m.cobalt, ft.x + 0.02 * k, up + 0.03 * k, ft.z));
  }
}
/** 머리: 위로 말려 올라간 물방울. 속빛과 눈 자리의 두 점, 이마의 반짝임 */
function head(p: THREE.Object3D, m: WaterMats, x: number, y: number, r: number, yaw: number, lean: number): THREE.Group {
  const H = new THREE.Group(); H.position.set(x, y, 0); H.rotation.set(0, yaw, lean); p.add(H);
  const d = mesh(drop(r, r * 2.5), m.water); d.rotation.z = 0.16; H.add(d); H.add(lit(new THREE.SphereGeometry(r * 0.42, 9, 7), m.core, -r * 0.05, r * 0.9, 0)); for (const s of [-1, 1]) H.add(lit(new THREE.SphereGeometry(r * 0.1, 7, 5).scale(0.6, 1.3, 1), m.core, r * 0.9, r * 1.0, s * r * 0.34));
  H.add(mesh(hoop(r * 0.72, r * 0.07, 16, 5), m.glaze, 0, r * 0.1, 0)); bead(H, m, V(-r * 0.7, r * 2.3, 0), r * 0.16); return H;
}
/** 여러 마디로 이어지는 물 채찍: 손에서 to 까지 활처럼 휜다 */
function whip(g: THREE.Group, m: WaterMats, from: THREE.Vector3, to: THREE.Vector3, sag: number, r: number): void {
  let a = from; for (let i = 1; i <= 5; i++) { const q = i / 5, b = from.clone().lerp(to, q).add(V(0, Math.sin(q * Math.PI) * sag, 0)), ra = r * (1 - (i - 1) * 0.13), rb = r * (1 - i * 0.13); tube(g, a, b, ra, rb, m.water, 8); g.add(mesh(new THREE.SphereGeometry(rb * 1.05, 8, 6), m.water, b.x, b.y, b.z)); a = b; } bead(g, m, to, r * 0.75, 'foam');
}

/* ═════════════ 잔 ═════════════ */
function small(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph; const g = new THREE.Group(), m = waterMats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const B = new THREE.Group(); B.position.set(k.n(0, -0.1, 0.12), 0.52 + (walk ? Math.sin(a * 2) * 0.028 : 0) - 0.03 * k.on, 0); B.rotation.set(walk ? Math.sin(a) * 0.05 : 0, k.n(0, 0.45, -0.35), (walk ? -0.06 : 0) + k.n(0, 0.12, -0.16)); g.add(B); B.updateMatrixWorld(true);
  legs(g, B, m, ph, 1, 0.46, 0.14, 0.58, 0.04); cup(B, m, 0, 0, 0, 0.31, 0.46); B.add(mesh(new THREE.SphereGeometry(0.25, 14, 8).scale(1, 0.62, 1), m.water, 0, 0.5, 0)); head(B, m, 0.03, 0.56, 0.155, walk ? -Math.sin(a) * 0.1 : k.n(0, -0.35, 0.25), k.n(0, 0.1, -0.05)); B.add(mesh(hoop(0.335, 0.022, 18, 5), m.rope, 0, 0.3, 0));
  // 왼팔: 접시 방패
  const sl = B.localToWorld(V(0.02, 0.46, -0.24)), hl = B.localToWorld(V(0.3, 0.3 + k.n(0, 0.05, -0.04), -0.3)); stream(g, m, sl, joint(sl, hl, 0.19, 0.19, V(-0.2, -1, -0.8)), hl, 0.062, 0.05);
  const P = new THREE.Group(); P.position.copy(hl); P.rotation.set(0, k.n(0.3, 0.1, 0.6), -Math.PI / 2 + 0.1); g.add(P); P.add(mesh(lathe([[0, 0], [0.12, 0], [0.22, 0.04], [0.235, 0.06], [0.2, 0.05], [0.1, 0.02], [0, 0.02]], 18), m.glaze), mesh(hoop(0.228, 0.014, 20, 5), m.cobalt, 0, 0.055, 0), mesh(hoop(0.11, 0.01, 16, 4), m.cobalt, 0, 0.035, 0));
  // 오른팔: 물 채찍
  const sr = B.localToWorld(V(0.02, 0.46, 0.24)), hr = B.localToWorld(V(k.n(0.2, -0.2, 0.34), k.n(0.28, 0.72, 0.38), k.n(0.34, 0.36, 0.12))); stream(g, m, sr, joint(sr, hr, 0.2, 0.2, V(-0.2, -1, 0.8)), hr, 0.065, 0.055);
  whip(g, m, hr, V(hr.x + k.n(0.16, -0.42, 0.78), hr.y + k.n(-0.26, 0.26, -0.22), hr.z + k.n(0.04, 0.1, -0.16)), k.n(-0.03, 0.14, 0.12), 0.058); return g;
}

/* ═════════════ 물동이 ═════════════ */
function bearer(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph; const g = new THREE.Group(), m = waterMats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  const B = new THREE.Group(); B.position.set(k.n(0, -0.08, 0.1), 0.55 + (walk ? Math.sin(a * 2) * 0.024 : 0) - 0.04 * k.on, 0); B.rotation.set(walk ? Math.sin(a) * 0.04 : 0, 0, (walk ? -0.05 : 0) + k.n(0, 0.16, -0.24)); g.add(B); B.updateMatrixWorld(true);
  legs(g, B, m, ph, 1, 0.44, 0.13, 0.6, 0.02);
  // 몸: 잘록한 물의 몸에 도자기 치마 조각과 깃
  B.add(mesh(lathe([[0.02, -0.06], [0.17, 0], [0.2, 0.12], [0.15, 0.28], [0.2, 0.44], [0.17, 0.54], [0.06, 0.6]], 14), m.water)); B.add(lit(new THREE.SphereGeometry(0.075, 8, 6), m.core, 0, 0.34, 0)); B.add(mesh(lathe([[0.19, 0.4], [0.245, 0.47], [0.2, 0.56], [0.17, 0.55], [0.2, 0.47]], 16), m.clay), mesh(hoop(0.235, 0.02, 16, 5), m.rope, 0, 0.43, 0), mesh(hoop(0.2, 0.026, 16, 5), m.rope, 0, 0.1, 0));
  for (let i = 0; i < 5; i++) { const q = (i + 0.5) / 5 * TAU, o = shard(m, 0.19, 0.27, 0.025); o.position.set(Math.cos(q) * 0.21, -0.03, Math.sin(q) * 0.21); o.rotation.set(0, -q, 0.24, 'YXZ'); B.add(o); } head(B, m, 0.03, 0.57, 0.135, walk ? -Math.sin(a) * 0.06 : 0, k.n(0, 0.1, -0.05));
  // 질그릇: 어깨 뒤에 이고 있다가 머리 위로 들어 앞으로 쏟는다
  const J = new THREE.Group(); J.position.copy(B.localToWorld(V(k.n(-0.27, -0.2, 0.26), k.n(0.62, 0.86, 0.9), 0))); J.rotation.z = k.n(0.18, 0.5, -1.55) + (walk ? Math.sin(a * 2) * 0.03 : 0); g.add(J); jar(J, m, 0, -0.16, 0, 0.25, 0.5); J.updateMatrixWorld(true);
  for (const s of [-1, 1]) { const sh = B.localToWorld(V(0, 0.46, s * 0.2)), hd = J.localToWorld(V(0.06, 0, s * 0.25)), el = joint(sh, hd, 0.24, 0.24, V(0.2, -0.4, s)); stream(g, m, sh, el, hd, 0.055, 0.045); }
  // 쏟아지는 물덩이
  const o = J.localToWorld(V(0, k.n(0.3, 0.36, 0.62), 0)), r = k.n(0.06, 0.1, 0.2); bead(g, m, o, r); bead(g, m, V(o.x + k.n(0, 0, 0.17), o.y + k.n(0.02, 0.06, 0.1), o.z + 0.05), r * 0.55); bead(g, m, V(o.x - k.n(0, 0, 0.18), o.y + k.n(0.02, 0.02, 0.02), o.z - 0.05), r * 0.6, 'foam'); return g;
}

/* ═════════════ 수문 ═════════════ */
function gate(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph; const g = new THREE.Group(), m = waterMats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0, tops: THREE.Vector3[] = [], foot: number[] = [];
  for (const s of [-1, 1]) {
    const [dx, up] = step(ph, s > 0 ? 0 : 0.5, 0.42, 0.13, 0.66), P = new THREE.Group(); P.position.set((walk ? dx : 0) + k.n(0, -0.06, 0.05), up, s * 0.72); P.rotation.set(0, 0, (walk ? dx * 0.1 : 0) + k.n(0, 0.07, -0.07)); g.add(P); foot.push(P.position.x);
    P.add(mesh(lathe([[0.3, 0], [0.33, 0.05], [0.33, 0.16], [0.25, 0.22], [0.2, 0.34], [0.215, 1.1], [0.2, 1.72], [0.25, 1.84], [0.29, 1.9], [0.29, 2.02], [0.2, 2.08]], 16), m.glaze)); for (const [y, r] of [[0.1, 0.335], [0.42, 0.212], [1.1, 0.222], [1.66, 0.212], [1.96, 0.297]] as const) P.add(mesh(hoop(r, 0.022, 18, 5), m.cobalt, 0, y, 0));
    for (let i = 0; i < 3; i++) P.add(mesh(new THREE.SphereGeometry(0.05, 8, 6).scale(0.5, 1, 1), m.cobalt, 0.205, 0.66 + i * 0.3, 0)); tube(P, V(0.2, 1.5, 0.08), V(0.22, 1.16, -0.06), 0.012, 0.012, m.crack, 4); tube(P, V(0.22, 1.16, -0.06), V(0.215, 0.86, 0.05), 0.012, 0.008, m.crack, 4); P.add(mesh(hoop(0.23, 0.035, 16, 5), m.rope, 0, 1.3, 0), mesh(hoop(0.23, 0.035, 16, 5), m.rope, 0, 1.24, 0)); cup(P, m, 0, 2.06, 0, 0.21, 0.24);
    P.updateMatrixWorld(true); tops.push(P.localToWorld(V(0, 1.9, 0)));
  }
  // 들보: 두 기둥을 잇는 활 모양 도자기 띠
  const mid = tops[0].clone().lerp(tops[1], 0.5).add(V(0, 0.2, 0)); for (const t of tops) { const q = t.clone().lerp(mid, 0.55).add(V(0, 0.09, 0)); tube(g, t, q, 0.11, 0.1, m.glaze, 10); tube(g, q, mid, 0.1, 0.115, m.glaze, 10); } g.add(mesh(new THREE.SphereGeometry(0.17, 12, 8).scale(0.9, 0.9, 1.1), m.glaze, mid.x, mid.y, 0), mesh(new THREE.TorusGeometry(0.12, 0.025, 5, 16).rotateY(Math.PI / 2), m.cobalt, mid.x + 0.13, mid.y, 0)); bead(g, m, V(mid.x + 0.15, mid.y, 0), 0.07, 'core');
  // 물의 벽: 세로 물줄기 일곱이 들보에서 흘러내린다. 칠 때 가운데가 앞으로 밀려 나간다
  const out = k.n(0.05, -0.2, 0.86), cx = (foot[0] + foot[1]) / 2;
  for (let i = 0; i < 7; i++) { const u = (i - 3) / 3, z = u * 0.5, b = 1 - u * u, w = Math.sin(a * 2 + i * 1.3) * (walk ? 0.03 : 0.015), x0 = cx * 0.6, p = [V(x0, 1.96 + b * 0.16, z), V(x0 + out * b * 0.55 + w, 1.4, z), V(x0 + out * (0.35 + b * 0.65) - w, 0.78, z * (1 + 0.15 * k.on)), V(x0 + out * (0.3 + b * 0.55), 0.14, z * (1 + 0.2 * k.on))]; for (let j = 0; j < 3; j++) { tube(g, p[j], p[j + 1], 0.1, 0.105, m.water, 8); g.add(mesh(new THREE.SphereGeometry(0.108, 8, 6), m.water, p[j + 1].x, p[j + 1].y, p[j + 1].z)); } bead(g, m, p[3].clone().add(V(0.07, -0.04, 0.05)), 0.075, 'foam'); }
  bead(g, m, V(cx * 0.6 + out * 0.7, 1.18, 0), 0.13, 'core'); return g;
}

/* ═════════════ 큰 몸 ═════════════ */
/** 큰 물의 몸통: 어깨가 넓고 허리가 잘록하다 */
function torso(B: THREE.Object3D, m: WaterMats, K: number): void {
  B.add(mesh(lathe([[0.02, -0.1], [0.2, -0.05], [0.24, 0.08], [0.2, 0.22], [0.27, 0.42], [0.33, 0.58], [0.25, 0.72], [0.08, 0.78]].map(([r, y]) => [r * K, y * K] as [number, number]), 18).scale(0.88, 1, 1.1), m.water)); B.add(lit(new THREE.SphereGeometry(0.13 * K, 10, 8), m.core, 0, 0.46 * K, 0)); for (const [x, y, z] of [[0.16, 0.24, 0.09], [0.1, 0.1, -0.13], [-0.05, 0.3, 0.14]]) bead(B, m, V(x * K, y * K, z * K), 0.022 * K, 'gold');
}
function cupBig(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph; const g = new THREE.Group(), m = waterMats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0, K = 1.5;
  const B = new THREE.Group(); B.position.set(k.n(0, -0.16, 0.2), 0.84 + (walk ? Math.sin(a * 2) * 0.03 : 0) - 0.06 * k.on, 0); B.rotation.set(walk ? Math.sin(a) * 0.05 : 0, walk ? Math.sin(a) * 0.05 : k.n(0, 0.6, -0.5), (walk ? -0.07 : 0) + k.n(0, 0.1, -0.16)); g.add(B); B.updateMatrixWorld(true);
  legs(g, B, m, ph, K, 0.62, 0.17, 0.62, 0); torso(B, m, K); cup(B, m, 0, 0.16, 0, 0.47, 0.6, 'glaze', false); B.add(mesh(hoop(0.475, 0.035, 20, 5), m.rope, 0, 0.56, 0));
  for (const s of [-1, 1]) { const o = new THREE.Group(); o.position.set(0, 1.12, s * 0.5); o.rotation.x = s * (Math.PI - 0.5); B.add(o); cup(o, m, 0, -0.2, 0, 0.29, 0.34, 'glaze', false); } head(B, m, 0.05, 1.12, 0.215, walk ? -Math.sin(a) * 0.08 : k.n(0, -0.45, 0.35), 0); 
  // 등 뒤로 흐르는 물자락 셋
  for (let i = 0; i < 3; i++) { const z = (i - 1) * 0.24, f = Math.sin(a * 2 + i) * 0.06 + k.n(0, 0.1, -0.14); const p0 = V(-0.3, 1.02, z), p1 = V(-0.52 - f, 0.55, z * 1.2), p2 = V(-0.62 - f * 1.8, 0.05, z * 1.4); tube(B, p0, p1, 0.12, 0.1, m.water, 8); B.add(mesh(new THREE.SphereGeometry(0.103, 8, 6), m.water, p1.x, p1.y, p1.z)); tube(B, p1, p2, 0.1, 0.02, m.water, 8); }
  for (const s of [-1, 1]) { const sh = B.localToWorld(V(0.02, 0.98, s * 0.5)), hd = B.localToWorld(s > 0 ? V(k.n(0.34, -0.35, 0.75), k.n(0.42, 1.25, 0.34), k.n(0.66, 0.8, 0.0)) : V(k.n(0.34, 0.25, 0.5), k.n(0.42, 0.5, 0.5), k.n(-0.66, -0.55, -0.62))), el = joint(sh, hd, 0.44, 0.44, V(-0.3, -0.7, s)); stream(g, m, sh, el, hd, 0.13, 0.12); bead(g, m, hd, 0.19); for (let i = 0; i < 3; i++) bead(g, m, V(hd.x + 0.14, hd.y + 0.06 - i * 0.06, hd.z + (i - 1) * 0.11), 0.05, 'foam'); g.add(mesh(new THREE.TorusGeometry(0.135, 0.03, 6, 14), m.cobalt, el.x, el.y, el.z)); whip(g, m, hd, V(hd.x + k.n(0.05, s > 0 ? -0.5 : 0.1, s > 0 ? 0.72 : 0.2), hd.y + k.n(-0.3, 0.1, -0.16), hd.z + (s > 0 ? k.n(0.02, 0.3, -0.5) : 0)), 0.06, 0.1); }
  return g;
}
function jarBig(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph; const g = new THREE.Group(), m = waterMats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0, K = 1.42;
  const B = new THREE.Group(); B.position.set(k.n(0, -0.16, 0.16), 0.8 + (walk ? Math.sin(a * 2) * 0.026 : 0) - 0.05 * k.on, 0); B.rotation.set(walk ? Math.sin(a) * 0.04 : 0, 0, (walk ? -0.05 : 0) + k.n(0, 0.18, -0.26)); g.add(B); B.updateMatrixWorld(true);
  legs(g, B, m, ph, K, 0.56, 0.15, 0.64, 0); torso(B, m, K); head(B, m, 0.07, 1.06, 0.19, walk ? -Math.sin(a) * 0.06 : 0, 0);
  // 가슴의 질그릇 띠와 밧줄 멜빵
  B.add(mesh(lathe([[0.36, 0.42], [0.47, 0.6], [0.46, 0.78], [0.42, 0.78], [0.42, 0.6]], 18), m.clay), mesh(hoop(0.475, 0.03, 20, 5), m.rope, 0, 0.66, 0), mesh(hoop(0.33, 0.035, 18, 5), m.rope, 0, 0.18, 0)); for (let i = 0; i < 6; i++) { const q = (i + 0.5) / 6 * TAU, o = shard(m, 0.3, 0.4, 0.035); o.position.set(Math.cos(q) * 0.34, -0.03, Math.sin(q) * 0.36); o.rotation.set(0, -q, 0.26, 'YXZ'); B.add(o); }
  // 항아리 셋: 등에 큰 것 하나, 두 어깨에 하나씩. 던질 때 함께 앞으로 기운다
  const jars: THREE.Group[] = []; for (const [x, y, z, r, h] of [[-0.46, 0.5, 0, 0.36, 0.78], [-0.06, 0.96, -0.5, 0.25, 0.5], [-0.06, 0.96, 0.5, 0.25, 0.5]] as const) { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(z ? Math.sign(z) * 0.16 : 0, 0, k.n(z ? 0.08 : 0.26, 0.4, z ? -0.95 : -0.2)); B.add(o); jar(o, m, 0, 0, 0, r, h, z ? 'clay' : 'glaze'); jars.push(o); } B.updateMatrixWorld(true);
  // 머리 위의 큰 물덩이: 항아리에서 올라와 모였다가 던져진다
  const c = B.localToWorld(V(k.n(-0.1, -0.35, 0.85), k.n(1.6, 1.9, 1.5), 0)), r = k.n(0.2, 0.34, 0.37); g.add(mesh(new THREE.SphereGeometry(r, 14, 10), m.water, c.x, c.y, c.z)); bead(g, m, c, r * 0.45, 'core'); for (let i = 0; i < 4; i++) { const q = i / 4 * TAU + a; bead(g, m, V(c.x + Math.cos(q) * r * 1.3, c.y + Math.sin(q * 2) * 0.06, c.z + Math.sin(q) * r * 1.3), 0.055, i % 2 ? 'foam' : 'water'); }
  for (const o of jars) { const t = o.localToWorld(V(0, o === jars[0] ? 0.78 : 0.5, 0)), q = t.clone().lerp(c, 0.55).add(V(0, 0.1, 0)); tube(g, t, q, 0.07, 0.05, m.water, 7); tube(g, q, c, 0.05, 0.06, m.water, 7); }
  for (const s of [-1, 1]) { const sh = B.localToWorld(V(0.05, 0.9, s * 0.42)), hd = c.clone().add(V(0.02, -r * 0.7, s * r * 0.85)); stream(g, m, sh, joint(sh, hd, 0.46, 0.46, V(0.4, -0.5, s)), hd, 0.11, 0.09); }
  return g;
}

/* ═════════════ 하나의 바다 ═════════════ */
function sea(ph: number): THREE.Group {
  const k = strikeOf(ph); ph = k.ph; const g = new THREE.Group(), m = waterMats(), walk = ph >= 0 && ph < 1, a = walk ? ph * TAU : 0;
  // 파도 치마: 둘레가 물결치는 세 겹 고리. 발 대신 물이 밀고 나간다
  for (let j = 0; j < 3; j++) { const R = 1.7 - j * 0.36, h = 0.5 + j * 0.16, y = j * 0.3, geo = lathe([[R * 0.55, 0], [R * 0.98, 0], [R * 1.04, h * 0.3], [R * 0.95, h * 0.66], [R * 0.99, h], [R * 0.86, h * 1.04], [R * 0.74, h * 0.82], [R * 0.6, h * 0.9]], 40), p = geo.getAttribute('position'); for (let i = 0; i < p.count; i++) { const q = Math.atan2(p.getZ(i), p.getX(i)), w = 1 + 0.075 * Math.sin(q * 6 + a + j * 2), v = 1 + 0.3 * Math.sin(q * 5 - a * 2 + j); p.setXYZ(i, p.getX(i) * w, p.getY(i) * v, p.getZ(i) * w); } geo.computeVertexNormals(); g.add(mesh(geo, m.water, 0, y, 0)); const top = lathe([[R * 0.985, h * 0.93], [R * 1.005, h * 1.0], [R * 0.93, h * 1.06], [R * 0.85, h * 1.05], [R * 0.9, h * 0.99]], 40), t = top.getAttribute('position'); for (let i = 0; i < t.count; i++) { const q = Math.atan2(t.getZ(i), t.getX(i)), w = 1 + 0.075 * Math.sin(q * 6 + a + j * 2), v = 1 + 0.3 * Math.sin(q * 5 - a * 2 + j); t.setXYZ(i, t.getX(i) * w, t.getY(i) * v, t.getZ(i) * w); } top.computeVertexNormals(); g.add(mesh(top, m.foam, 0, y, 0)); }
  const B = new THREE.Group(); B.position.set(k.n(0, -0.25, 0.3), 0.9 + (walk ? Math.sin(a * 2) * 0.06 : 0), 0); B.rotation.set(walk ? Math.sin(a) * 0.05 : 0, k.n(0, 0.5, -0.45), (walk ? -0.08 : 0) + k.n(0, 0.16, -0.22)); g.add(B);
  B.add(mesh(lathe([[0.95, -0.6], [0.78, -0.2], [0.56, 0.25], [0.6, 0.7], [0.82, 1.15], [0.8, 1.5], [0.5, 1.78], [0.2, 1.9]], 20).scale(0.82, 1, 1.12), m.water)); B.add(lit(new THREE.SphereGeometry(0.3, 12, 9), m.core, 0, 1.12, 0)); B.add(lit(new THREE.SphereGeometry(0.13, 9, 7), m.gold, 0.3, 1.2, 0.05)); for (let i = 0; i < 8; i++) { const q = i * 2.4; bead(B, m, V(Math.cos(q) * 0.5, 0.1 + i * 0.19, Math.sin(q) * 0.6), 0.045, 'gold'); }
  head(B, m, 0.12, 1.78, 0.36, walk ? -Math.sin(a) * 0.06 : k.n(0, -0.35, 0.3), 0);
  // 어깨를 도는 도자기 조각
  const spin = walk ? ph * TAU / 7 : 0; for (let i = 0; i < 7; i++) { const q = i / 7 * TAU + spin + 0.3, o = shard(m, 0.42, 0.56, 0.05); o.position.set(Math.cos(q) * 1.15, 1.62 + Math.sin(i * 2.2) * 0.24 + Math.sin(a * 2 + i) * 0.03, Math.sin(q) * 1.25); o.rotation.set(0.2 * Math.sin(i), -q, 0.25 * Math.cos(i * 1.7), 'YXZ'); B.add(o); }
  B.updateMatrixWorld(true);
  for (const s of [-1, 1]) { const sh = B.localToWorld(V(0.05, 1.42, s * 0.84)), hd = B.localToWorld(s > 0 ? V(k.n(0.55, -0.55, 1.3), k.n(0.5, 1.95, 0.35), k.n(1.15, 1.3, 0.1)) : V(k.n(0.55, 0.5, 0.75), k.n(0.5, 0.75, 0.55), k.n(-1.15, -1, -1.05))), el = joint(sh, hd, 0.78, 0.78, V(-0.3, -0.5, s)); stream(g, m, sh, el, hd, 0.28, 0.22); bead(g, m, hd, 0.34); for (let i = 0; i < 4; i++) bead(g, m, V(hd.x + 0.26, hd.y + 0.1, hd.z + (i - 1.5) * 0.17), 0.09, 'foam'); whip(g, m, hd, V(hd.x + k.n(0.1, s > 0 ? -0.7 : 0.1, s > 0 ? 1.1 : 0.3), Math.max(0.25, hd.y + k.n(-0.6, 0.2, -0.3)), hd.z + (s > 0 ? k.n(0, 0.5, -0.8) : 0)), 0.14, 0.2); }
  return g;
}

export const MODELS: Record<string, (ph: number) => THREE.Group> = { pl_cup: small, pl_jar: bearer, pl_gate: gate, pl_cupBig: cupBig, pl_jarBig: jarBig, pl_sea: sea };
