/**
 * 5.5 심층족 전용 모양. 사람 몸이 아닌 땅속·심해 괴물.
 * - 오드라(굴의 어미): 흙빛 갑각 + 누런 빛. 굴 파는 벌레들.
 * - 크쉬르(매복 사냥꾼): 검붉은 갑각 + 주황빛. 큰 턱과 가시.
 * - 우르샤(심해 촉수): 검푸른 살 + 옅은 청록빛. 빨판 달린 촉수.
 * 앞이 +x, 위가 +y. 크기는 굽는 단계에서 병종 크기에 맞춘다.
 */
import * as THREE from 'three';
import { bumpy, chitin, gait, glowMat, limb, lit, mesh } from './frontierModels';

type Build = (ph: number) => THREE.Group;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const sphere = (sx: number, sy: number, sz: number, w = 20, h = 14) => new THREE.SphereGeometry(1, w, h).scale(sx, sy, sz);
const TAU = Math.PI * 2;
const keep = <T extends THREE.Material>(m: T): T => { m.userData.kit = true; return m; };
const fang = () => keep(new THREE.MeshStandardMaterial({ color: 0xe8dcb0, roughness: 0.5, metalness: 0.05 }));
const skin = (hex: number) => keep(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35, metalness: 0.05 }));

/** 다리 n 쌍 */
function legs(g: THREE.Object3D, ph: number, xs: number[], hipY: number, hipZ: number, reach: number, kneeUp: number, r: number, mat: THREE.Material, stride: number): void {
  xs.forEach((hx, i) => {
    for (const s of [-1, 1]) {
      const [dx, up] = gait(ph, i, s, stride, stride * 0.8);
      const hip = V(hx, hipY, s * hipZ), foot = V(hx * 1.3 + dx, up, s * reach);
      const knee = hip.clone().lerp(foot, 0.45).add(V(0, kneeUp, 0));
      limb(g, hip, knee, r, r * 0.85, mat, 5); limb(g, knee, foot, r * 0.85, r * 0.25, mat, 5);
    }
  });
}
/** 마디 몸통: 앞에서 뒤로 작아지는 둥근 마디 n 개 */
function body(g: THREE.Group, mats: THREE.Material[], x0: number, y: number, r0: number, n: number, step: number, shrink: number, wob = 0): void {
  for (let i = 0; i < n; i++) {
    const r = r0 * Math.pow(shrink, i);
    g.add(mesh(bumpy(sphere(r * 1.1, r * 0.8, r), 0.05, 3, 5 + i), mats[i % mats.length], x0 - i * step, y + r * 0.1, Math.sin(i * 1.3) * wob));
  }
}
/** 구부러진 촉수: 뿌리에서 끝까지 가늘어지는 마디, 안쪽에 빛 빨판 */
function tentacle(g: THREE.Group, pts: THREE.Vector3[], r0: number, mat: THREE.Material, sucker?: THREE.Material): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const t0 = i / (pts.length - 1), t1 = (i + 1) / (pts.length - 1);
    limb(g, pts[i], pts[i + 1], Math.max(0.02, r0 * (1 - t0 * 0.85)), Math.max(0.015, r0 * (1 - t1 * 0.85)), mat, 6);
    if (sucker && i % 2 === 0) g.add(lit(sphere(r0 * 0.3 * (1 - t0 * 0.7), r0 * 0.3 * (1 - t0 * 0.7), r0 * 0.3 * (1 - t0 * 0.7), 6, 4), sucker, pts[i].x, pts[i].y - r0 * 0.6 * (1 - t0), pts[i].z));
  }
}
const sw = (ph: number, k = 1, f = 1) => (ph >= 0 ? Math.sin(ph * TAU * f) * k : 0);

/* ───────────── 오드라: 흙빛 갑각, 누런 빛 ───────────── */
const ODR = { shell: 0x5a4630, plate: 0x3a2e22, soft: 0x8a6a48, glow: 0xd8c25a };

/** 굴벌레: 낮게 기는 마디 애벌레. 앞에 둥근 이빨 입, 등에 누런 숨구멍 */
const odrWorm: Build = (ph) => {
  const g = new THREE.Group(); const sh = chitin(ODR.shell), so = chitin(ODR.soft), gl = glowMat(ODR.glow, 2.4);
  const y = 0.32 + Math.abs(sw(ph, 0.03, 2));
  body(g, [sh, so], 0.45, y, 0.34, 5, 0.3, 0.85, ph >= 0 ? 0.05 : 0);
  g.add(lit(new THREE.CircleGeometry(0.16, 10).rotateY(Math.PI / 2), gl, 0.84, y, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; const f = mesh(new THREE.ConeGeometry(0.035, 0.16, 4).rotateZ(-Math.PI / 2), fang(), 0.84, y + Math.sin(a) * 0.17, Math.cos(a) * 0.17); g.add(f); }
  for (let i = 0; i < 4; i++) g.add(lit(sphere(0.05, 0.04, 0.05, 6, 4), gl, 0.15 - i * 0.3, y + 0.28 * Math.pow(0.85, i), 0));
  legs(g, ph, [0.35, -0.05, -0.45], 0.2, 0.2, 0.38, 0.1, 0.03, sh, 0.19);
  return g;
};

/** 산낭 포격충: 짧은 몸에 크게 부푼 누런 산주머니를 등에 지고, 앞으로 뻗은 대롱 주둥이 */
const odrSpitter: Build = (ph) => {
  const g = new THREE.Group(); const sh = chitin(ODR.plate), so = chitin(ODR.shell), gl = glowMat(ODR.glow, 2.2);
  const k = 1 + sw(ph, 0.06, 2);
  g.add(mesh(bumpy(sphere(0.5, 0.32, 0.38), 0.05, 3, 3), so, 0, 0.55, 0));
  g.add(lit(sphere(0.42 * k, 0.48 * k, 0.4 * k), gl, -0.25, 1.05, 0));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; limb(g, V(-0.25, 0.65, 0), V(-0.25 + Math.cos(a) * 0.38 * k, 1.2, Math.sin(a) * 0.38 * k), 0.04, 0.03, sh, 4); }
  g.add(mesh(sphere(0.24, 0.2, 0.22), sh, 0.5, 0.65, 0));
  limb(g, V(0.6, 0.7, 0), V(1.0, 0.95, 0), 0.08, 0.05, sh, 6);
  g.add(lit(sphere(0.06, 0.06, 0.06, 6, 4), gl, 1.02, 0.97, 0));
  legs(g, ph, [0.3, -0.2], 0.45, 0.22, 0.5, 0.15, 0.04, sh, 0.18);
  return g;
};

/** 굴착 거수: 넓적한 등딱지의 두더지 딱정벌레. 앞에 삽 같은 큰 앞발 둘, 머리엔 뿔 하나 */
const odrDigger: Build = (ph) => {
  const g = new THREE.Group(); const sh = chitin(ODR.plate), so = chitin(ODR.shell), gl = glowMat(ODR.glow, 2.2);
  const y = 0.95 + Math.abs(sw(ph, 0.04, 2));
  g.add(mesh(bumpy(sphere(1.3, 0.7, 1.0), 0.08, 4, 9), sh, -0.1, y, 0));
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.TorusGeometry(0.85 - i * 0.12, 0.05, 4, 16, Math.PI).rotateY(Math.PI / 2), so, -0.6 + i * 0.35, y + 0.15, 0));
  g.add(mesh(bumpy(sphere(0.5, 0.45, 0.55), 0.06, 3, 4), so, 1.1, y - 0.1, 0));
  g.add(mesh(new THREE.ConeGeometry(0.14, 0.7, 6).rotateZ(-0.6), fang(), 1.45, y + 0.35, 0));
  for (const s of [-1, 1]) {
    const dig = sw(ph, 0.25, 2) * s;
    limb(g, V(0.9, y - 0.2, s * 0.45), V(1.5 + dig * 0.3, 0.35, s * 0.7), 0.16, 0.12, sh, 6);
    g.add(mesh(new THREE.BoxGeometry(0.15, 0.45, 0.55).rotateZ(0.4), so, 1.62 + dig * 0.3, 0.3, s * 0.72));
    g.add(lit(sphere(0.07, 0.07, 0.07, 6, 4), gl, 1.4, y + 0.05, s * 0.28));
  }
  legs(g, ph, [0.1, -0.8], y - 0.3, 0.55, 1.15, 0.2, 0.13, sh, 0.55);
  return g;
};

/** 알집 운반자: 길쭉한 몸 위에 반투명 알 주머니 덩어리를 업은 짐꾼 벌레 */
const odrEggsac: Build = (ph) => {
  const g = new THREE.Group(); const sh = chitin(ODR.shell), gl = glowMat(ODR.glow, 1.6), egg = keep(new THREE.MeshStandardMaterial({ color: 0xe8d890, emissive: 0xd8c25a, emissiveIntensity: 0.5, transparent: true, opacity: 0.75, roughness: 0.3 }));
  const y = 0.8 + Math.abs(sw(ph, 0.04, 2));
  body(g, [sh], 0.7, y, 0.42, 4, 0.5, 0.9);
  const k = 1 + sw(ph, 0.05, 1);
  for (const [x, dy, z, r] of [[0, 0.55, 0.15, 0.38], [-0.45, 0.6, -0.2, 0.4], [-0.9, 0.5, 0.15, 0.34], [-0.3, 0.95, 0, 0.3], [0.3, 0.45, -0.25, 0.26]]) {
    g.add(lit(sphere(r * k, r * 0.9 * k, r * k, 10, 8), egg, x, y + dy, z));
    g.add(lit(sphere(r * 0.3, r * 0.3, r * 0.3, 6, 4), gl, x + r * 0.2, y + dy + r * 0.3, z));
  }
  legs(g, ph, [0.6, 0.0, -0.6], y - 0.15, 0.35, 0.85, 0.2, 0.06, sh, 0.62);
  return g;
};

/** 굴 입구: 땅에 뚫린 둥근 구멍, 가장자리에 들린 흙과 살 주름, 안쪽에서 누런 빛 */
const odrMouth: Build = (ph) => {
  const g = new THREE.Group(); const dirt = keep(new THREE.MeshStandardMaterial({ color: 0x5a4630, roughness: 0.95, flatShading: true })), fl = chitin(0x7a4a34), gl = glowMat(ODR.glow, 2.4);
  g.add(mesh(new THREE.TorusGeometry(1.1, 0.4, 8, 18).rotateX(Math.PI / 2).scale(1, 0.7, 1), dirt, 0, 0.28, 0));
  g.add(mesh(new THREE.TorusGeometry(0.85, 0.15, 6, 18).rotateX(Math.PI / 2), fl, 0, 0.45, 0));
  g.add(lit(new THREE.CircleGeometry(0.8, 16).rotateX(-Math.PI / 2), gl, 0, 0.2, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, r = 1.45 + (i % 3) * 0.1;
    g.add(mesh(new THREE.DodecahedronGeometry(0.22 + (i % 2) * 0.08, 0), dirt, Math.cos(a) * r, 0.25, Math.sin(a) * r));
  }
  for (let i = 0; i < 5; i++) { const a = i * 1.25 + (ph >= 0 ? ph * TAU * 0.2 : 0); limb(g, V(Math.cos(a) * 0.8, 0.45, Math.sin(a) * 0.8), V(Math.cos(a) * 0.55, 0.9 + (i % 2) * 0.2, Math.sin(a) * 0.55), 0.06, 0.02, fl, 4); }
  return g;
};

/* ───────────── 크쉬르: 검붉은 갑각, 주황빛 ───────────── */
const KSH = { shell: 0x3a1e18, plate: 0x24130f, band: 0x7a3424, glow: 0xff7a4a };

/** 송곳턱: 낮게 웅크린 사냥 벌레. 머리 양옆에 앞으로 굽은 큰 턱 둘 */
const kshJaw: Build = (ph) => {
  const g = new THREE.Group(); const sh = chitin(KSH.shell), bd = chitin(KSH.band), gl = glowMat(KSH.glow, 2.6);
  const y = 0.38 + Math.abs(sw(ph, 0.03, 2));
  body(g, [sh, bd], 0.1, y, 0.32, 3, 0.35, 0.85);
  g.add(mesh(sphere(0.26, 0.2, 0.26), sh, 0.45, y + 0.02, 0));
  const bite = sw(ph, 0.15, 2);
  for (const s of [-1, 1]) {
    const pts = [V(0.6, y, s * 0.15), V(0.85, y + 0.02, s * (0.28 + bite * 0.3)), V(1.05, y, s * 0.12)];
    limb(g, pts[0], pts[1], 0.05, 0.04, fang(), 5); limb(g, pts[1], pts[2], 0.04, 0.01, fang(), 5);
    g.add(lit(sphere(0.045, 0.045, 0.045, 6, 4), gl, 0.62, y + 0.12, s * 0.12));
  }
  legs(g, ph, [0.25, -0.1, -0.45], 0.24, 0.2, 0.42, 0.14, 0.03, sh, 0.19);
  return g;
};

/** 가시 투척꾼: 등에 고슴도치처럼 긴 주황 가시 다발, 앞다리 하나를 쳐들어 던질 채비 */
const kshThrower: Build = (ph) => {
  const g = new THREE.Group(); const sh = chitin(KSH.shell), bd = chitin(KSH.band), gl = glowMat(KSH.glow, 2.2);
  const y = 0.6 + Math.abs(sw(ph, 0.03, 2));
  g.add(mesh(bumpy(sphere(0.48, 0.36, 0.4), 0.05, 3, 2), sh, -0.05, y, 0));
  g.add(mesh(sphere(0.22, 0.2, 0.22), bd, 0.45, y + 0.05, 0));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI - Math.PI / 2, tilt = 0.6 + (i % 3) * 0.15;
    const q = mesh(new THREE.ConeGeometry(0.035, 0.7, 4), i % 2 ? fang() : gl, -0.15 + Math.sin(a) * 0.05, y + 0.45, Math.sin(a) * 0.25);
    q.rotation.set(Math.sin(a) * 0.5, 0, tilt); g.add(q);
  }
  limb(g, V(0.45, y, 0.18), V(0.7, y + 0.5 + sw(ph, 0.08, 1), 0.2), 0.05, 0.03, sh, 5);
  legs(g, ph, [0.2, -0.25], y - 0.1, 0.22, 0.5, 0.15, 0.04, sh, 0.18);
  return g;
};

/** 덫거미: 다리가 긴 납작한 거미. 등에 주황 눈 여럿, 배 끝에 실젖 */
const kshTrapper: Build = (ph) => {
  const g = new THREE.Group(); const sh = chitin(KSH.plate), bd = chitin(KSH.band), gl = glowMat(KSH.glow, 2.6);
  const y = 0.55 + Math.abs(sw(ph, 0.02, 2));
  g.add(mesh(bumpy(sphere(0.55, 0.38, 0.5), 0.05, 3, 6), bd, -0.4, y + 0.05, 0));
  g.add(mesh(sphere(0.34, 0.24, 0.32), sh, 0.25, y, 0));
  for (let i = 0; i < 6; i++) g.add(lit(sphere(0.045, 0.045, 0.045, 6, 4), gl, 0.48, y + 0.1 + (i % 2) * 0.06, (i - 2.5) * 0.06));
  g.add(lit(sphere(0.1, 0.08, 0.1, 6, 4), gl, -0.95, y, 0));
  legs(g, ph, [0.45, 0.2, -0.05, -0.3], y + 0.05, 0.2, 0.75, 0.4, 0.03, sh, 0.61);
  return g;
};

/** 대턱 거수: 앞이 거의 턱으로 된 육중한 괴수. 위아래로 벌어지는 큰 턱, 어깨에 가시 갑판 */
const kshMaw: Build = (ph) => {
  const g = new THREE.Group(); const sh = chitin(KSH.shell), pl = chitin(KSH.plate), gl = glowMat(KSH.glow, 2.4);
  const y = 1.05 + Math.abs(sw(ph, 0.05, 2));
  g.add(mesh(bumpy(sphere(1.2, 0.8, 0.9), 0.08, 4, 7), sh, -0.3, y, 0));
  const open = 0.25 + Math.abs(sw(ph, 0.2, 1));
  const top = new THREE.Group(); top.position.set(0.7, y + 0.1, 0); top.rotation.z = open; g.add(top);
  top.add(mesh(sphere(0.75, 0.3, 0.6), pl, 0.55, 0.05, 0));
  const bot = new THREE.Group(); bot.position.set(0.7, y - 0.1, 0); bot.rotation.z = -open * 0.6; g.add(bot);
  bot.add(mesh(sphere(0.7, 0.25, 0.55), pl, 0.5, -0.05, 0));
  for (let i = 0; i < 5; i++) {
    const z = (i - 2) * 0.22;
    top.add(mesh(new THREE.ConeGeometry(0.06, 0.3, 4).rotateX(Math.PI), fang(), 0.5 + Math.abs(z) * -0.3 + 0.4, -0.2, z));
    bot.add(mesh(new THREE.ConeGeometry(0.06, 0.25, 4), fang(), 0.85 - Math.abs(z) * 0.3, 0.15, z));
  }
  g.add(lit(sphere(0.35, 0.12, 0.3, 10, 6), gl, 1.1, y, 0));
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.ConeGeometry(0.1, 0.55, 5).rotateZ(0.5), pl, 0.1 - i * 0.35, y + 0.75 - i * 0.05, 0));
  legs(g, ph, [0.3, -0.85], y - 0.3, 0.55, 1.1, 0.2, 0.14, pl, 0.71);
  return g;
};

/* ───────────── 우르샤: 검푸른 살, 청록빛 ───────────── */
const URS = { skin: 0x1e3440, dark: 0x13222c, belly: 0x5a7a88, glow: 0x9fd8e8 };

/** 촉수 유생: 작은 문어. 둥근 머리 아래 짧은 촉수 여섯으로 기어 다닌다 */
const ursTendril: Build = (ph) => {
  const g = new THREE.Group(); const sk = skin(URS.skin), gl = glowMat(URS.glow, 2.4);
  const y = 0.55 + Math.abs(sw(ph, 0.04, 2));
  g.add(mesh(sphere(0.32, 0.36, 0.3), sk, -0.05, y + 0.1, 0));
  for (const z of [-1, 1]) g.add(lit(sphere(0.05, 0.06, 0.05, 6, 4), gl, 0.22, y + 0.12, z * 0.12));
  legs(g, ph, [0.2, -0.05, -0.3], y - 0.15, 0.12, 0.45, -0.1, 0.05, sk, 0.19);
  return g;
};

/** 묵액 사출충: 오징어. 원뿔 몸을 앞으로 기울이고 끝에서 청록 먹물을 뿜는다, 아래로 촉수 다리 */
const ursInker: Build = (ph) => {
  const g = new THREE.Group(); const sk = skin(URS.dark), bl = skin(URS.belly), gl = glowMat(URS.glow, 2.4);
  const y = 0.7 + Math.abs(sw(ph, 0.04, 2));
  const mantle = mesh(new THREE.ConeGeometry(0.32, 1.1, 10).rotateZ(Math.PI / 2 + 0.5), sk, -0.3, y + 0.35, 0); g.add(mantle);
  for (const s of [-1, 1]) g.add(mesh(sphere(0.25, 0.03, 0.18), bl, -0.75, y + 0.65, s * 0.2));
  g.add(mesh(sphere(0.25, 0.22, 0.25), bl, 0.2, y + 0.05, 0));
  for (const z of [-1, 1]) g.add(lit(sphere(0.06, 0.07, 0.06, 6, 4), gl, 0.36, y + 0.1, z * 0.16));
  g.add(lit(sphere(0.09, 0.09, 0.09, 6, 4), gl, 0.48, y, 0));
  legs(g, ph, [0.25, 0.0], y - 0.1, 0.15, 0.45, -0.1, 0.045, sk, 0.18);
  return g;
};

/** 늪 거수: 진흙 덮인 큰 몸통에서 굵은 촉수 넷이 땅을 짚고, 등에서 가는 촉수가 너울거린다 */
const ursBog: Build = (ph) => {
  const g = new THREE.Group(); const sk = skin(URS.skin), mud = keep(new THREE.MeshStandardMaterial({ color: 0x2e3a30, roughness: 0.9, flatShading: true })), gl = glowMat(URS.glow, 2.2);
  const y = 1.25 + Math.abs(sw(ph, 0.05, 2));
  g.add(mesh(bumpy(sphere(1.15, 0.85, 1.0), 0.12, 4, 3), mud, -0.1, y, 0));
  g.add(mesh(sphere(0.55, 0.45, 0.55), sk, 0.85, y - 0.05, 0));
  for (const z of [-1, 1]) g.add(lit(sphere(0.1, 0.12, 0.1, 8, 6), gl, 1.3, y + 0.05, z * 0.22));
  for (let i = 0; i < 3; i++) {
    const a = (i - 1) * 0.6, t = sw(ph, 0.2, 1) + i;
    tentacle(g, [V(-0.3, y + 0.6, Math.sin(a) * 0.4), V(-0.5, y + 1.2, Math.sin(a) * 0.6), V(-0.4 + Math.sin(t) * 0.2, y + 1.7, Math.sin(a) * 0.8), V(-0.1 + Math.sin(t) * 0.3, y + 1.9, Math.sin(a) * 0.9)], 0.12, sk, gl);
  }
  legs(g, ph, [0.5, -0.6], y - 0.4, 0.55, 1.1, 0.0, 0.17, sk, 0.55);
  return g;
};

/** 심해 감시안: 공중에 뜬 커다란 눈. 청록 홍채가 앞을 보고, 아래로 가는 촉수가 늘어진다 */
const ursEye: Build = (ph) => {
  const g = new THREE.Group(); const sk = skin(URS.dark), white = keep(new THREE.MeshStandardMaterial({ color: 0xd8e4e0, roughness: 0.25 })), gl = glowMat(URS.glow, 3), pupil = keep(new THREE.MeshStandardMaterial({ color: 0x050a0c, roughness: 0.2 }));
  const y = 1.5 + sw(ph, 0.08, 1);
  g.add(mesh(sphere(0.55, 0.55, 0.55), white, 0, y, 0));
  g.add(mesh(sphere(0.6, 0.6, 0.6, 20, 14), sk, -0.18, y, 0));
  g.add(lit(new THREE.CircleGeometry(0.26, 16).rotateY(Math.PI / 2), gl, 0.555, y, 0));
  g.add(mesh(new THREE.CircleGeometry(0.1, 12).rotateY(Math.PI / 2), pupil, 0.565, y, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, t = sw(ph, 0.15, 1) + i;
    tentacle(g, [V(-0.2 + Math.cos(a) * 0.25, y - 0.4, Math.sin(a) * 0.25), V(-0.3 + Math.cos(a) * 0.35, y - 0.8, Math.sin(a) * 0.35 + Math.sin(t) * 0.1), V(-0.4 + Math.cos(a) * 0.3, y - 1.2, Math.sin(a) * 0.3)], 0.06, sk);
  }
  return g;
};

/** 심연 촉수: 땅을 뚫고 솟은 거대한 촉수 하나. 안쪽 면에 청록 빨판이 줄지어 있다 */
const ursTentacle: Build = (ph) => {
  const g = new THREE.Group(); const sk = skin(URS.skin), gl = glowMat(URS.glow, 2.4), dirt = keep(new THREE.MeshStandardMaterial({ color: 0x2e3a30, roughness: 0.95, flatShading: true }));
  g.add(mesh(new THREE.TorusGeometry(0.9, 0.35, 6, 14).rotateX(Math.PI / 2).scale(1, 0.6, 1), dirt, 0, 0.2, 0));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 7; i++) { const t = i / 7, s = sw(ph, 0.35, 1) * t; pts.push(V(Math.sin(t * 2.2) * 1.2 + s, 0.1 + t * 4.2 - t * t * 0.8, Math.sin(t * 3 + s) * 0.3)); }
  tentacle(g, pts, 0.6, sk, gl);
  return g;
};

export const DEEP_MODELS: Record<string, Build> = {
  odr_worm: odrWorm, odr_spitter: odrSpitter, odr_digger: odrDigger, odr_eggsac: odrEggsac, odr_mouth: odrMouth,
  ksh_jaw: kshJaw, ksh_thrower: kshThrower, ksh_trapper: kshTrapper, ksh_maw: kshMaw,
  urs_tendril: ursTendril, urs_inker: ursInker, urs_bog: ursBog, urs_eye: ursEye, urs_tentacle: ursTentacle,
};
